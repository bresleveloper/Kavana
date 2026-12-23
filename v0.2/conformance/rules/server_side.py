"""Runs a list of operations on the server side of the ready code and prints what each one gave.

It is the helper of check.mjs. Use: python server_side.py <the folder that holds kavana/> <a file of operations>

An operation is an object whose "do" names it, with its own arguments. The result of each one is printed, in the
same order, as one of these objects: {"value": ...}, {"refused": ...}, {"integrity": ...} or {"error": ...}.

The cases of the file of cases are read here, by this script, and not by check.mjs: a number in that file is the text of
a number, and the server must read it as Python reads it (9007199254740993 is an int here, and a float in the browser).
"""
import importlib.util
import json
import os
import re
import sqlite3
import sys
import threading
import time

api_folder, operations_file = sys.argv[1], sys.argv[2]
sys.path.insert(0, api_folder)

from kavana import db, rules  # noqa: E402

# the functions that a rule in words can be given, by name
WORDS = {
    'allow_all': lambda value: True,
    'deny_all': lambda value: False,
    'no_digits': lambda value: not any(character.isdigit() for character in str(value)),
    'returns_a_text': lambda value: 'yes',
    'returns_nothing': lambda value: None,
    'returns_one': lambda value: 1,
}

# what the database was asked, when the spy is on
asked = []
# the threads that opened a connection, when the spy is on
opened = []


class SpyCursor(sqlite3.Cursor):
    def execute(self, sql, parameters=(), /):
        asked.append({'sql': sql, 'params': list(parameters)})
        return super().execute(sql, parameters)

    def executemany(self, sql, seq_of_parameters, /):
        asked.append({'sql': sql, 'params': None})
        return super().executemany(sql, seq_of_parameters)

    def executescript(self, sql_script, /):
        asked.append({'sql': sql_script, 'params': None})
        return super().executescript(sql_script)


class SpyConnection(sqlite3.Connection):
    # A connection has its own execute, which does not go through cursor(), so both are watched.
    def cursor(self, factory=SpyCursor):
        return super().cursor(factory)

    def execute(self, sql, parameters=(), /):
        asked.append({'sql': sql, 'params': list(parameters)})
        return super().execute(sql, parameters)

    def executemany(self, sql, seq_of_parameters, /):
        asked.append({'sql': sql, 'params': None})
        return super().executemany(sql, seq_of_parameters)

    def executescript(self, sql_script, /):
        asked.append({'sql': sql_script, 'params': None})
        return super().executescript(sql_script)


def value_of(op):
    if 'nonFinite' in op:
        return float(op['nonFinite'])
    if 'bigInteger' in op:
        return 10 ** op['bigInteger']
    return op.get('value')


def check_value(op):
    return rules.check_value(op['entry'], value_of(op), op.get('table'))


# The file of cases is read once for each file, here, as Python reads JSON.
_files = {}


def check_case(op):
    if op['file'] not in _files:
        with open(op['file'], encoding='utf-8') as source:
            _files[op['file']] = json.load(source)
    case = _files[op['file']]['values'][op['index']]
    value = float(case['nonFinite']) if 'nonFinite' in case else case.get('value')
    return rules.check_value(case['entry'], value)


# The scan is the fixed patterns of _INJECTION in rules.py. check.mjs holds them to the ones of injection-patterns.json, and runs
# them here the way rules.py runs them.
def scan_pattern(op):
    """The one pattern of the scan as rules.py compiled it, and the names of its flags."""
    flags = [name for name in ('ASCII', 'DOTALL', 'IGNORECASE', 'MULTILINE', 'VERBOSE') if rules._INJECTION.flags & getattr(re, name)]
    return {'pattern': rules._INJECTION.pattern, 'flags': flags}


def scan_found(op):
    """For each text of op['texts']: whether the scan finds something in it."""
    return [rules._INJECTION.search(text) is not None for text in op['texts']]


def scan_times(op):
    """Runs the scan, and each pattern of op['patterns'] alone with the flags of the scan, on each text of a file of long texts
    (a name and the text), and gives the time of each run in milliseconds. The number 0 is the whole scan."""
    with open(op['file'], encoding='utf-8') as source:
        texts = json.load(source)
    compiled = [rules._INJECTION] + [re.compile(pattern, rules._INJECTION.flags) for pattern in op['patterns']]
    answers = []
    for name, text in texts.items():
        for number, pattern in enumerate(compiled):
            start = time.perf_counter()
            found = pattern.search(text) is not None
            answers.append({'name': name, 'pattern': number, 'found': found, 'ms': (time.perf_counter() - start) * 1000})
    return answers


def whole_matches(op):
    """For each pattern of op['patterns'] and each text of op['texts'], whether the whole text matches it, as rules.py
    matches a rule of a pattern, and the time in milliseconds."""
    answers = []
    for pattern in op['patterns']:
        for text in op['texts']:
            start = time.perf_counter()
            found = rules._whole(pattern, text)
            answers.append({'found': found, 'ms': (time.perf_counter() - start) * 1000})
    return answers


def record_words(op):
    function = WORDS[op['function']]
    return rules.in_words(op['key'])(function) is function


def clear_words(op):
    rules._words.clear()


def recorded(op):
    """What recorded() of rules.py gives, with the keys of each kind of rule in their order."""
    return {kind: sorted(functions) for kind, functions in rules.recorded().items()}


def declare_table(op):
    declared = db.table(op['name'])
    for text in op['columns']:
        declared.column(text)


def refused_facts(op):
    refused = rules.Refused(op['refused'])
    return {'status': refused.status, 'answer': refused.answer, 'is_exception': isinstance(refused, Exception)}


# The files of the units of a project, as a server would run them: a file is loaded from its place, as a module of its own, and then
# its function is called by name, or one of its names is read. Loading a file runs it, as importing it does: a table file declares
# its table and records the function of its rule in words.
units = {}


def load_unit(op):
    spec = importlib.util.spec_from_file_location(op['module'], op['path'])
    module = importlib.util.module_from_spec(spec)
    sys.modules[op['module']] = module
    units[op['module']] = module
    spec.loader.exec_module(module)
    return None


def call_unit(op):
    return getattr(units[op['module']], op['function'])(*op.get('args', []))


def unit_name(op):
    # A copy as it is now: a list that a function goes on adding to must not change in an answer after the answer was asked for.
    return json.loads(json.dumps(getattr(units[op['module']], op['name'])))


def set_environment(op):
    if op.get('value') is None:
        os.environ.pop(op['name'], None)
    else:
        os.environ[op['name']] = op['value']


def spy_on(op):
    real_connect = sqlite3.connect

    def connect(*args, **kwargs):
        kwargs['factory'] = SpyConnection
        opened.append(threading.get_ident())
        return real_connect(*args, **kwargs)

    sqlite3.connect = connect


def threads(op):
    """Starts op['count'] threads together. Each writes op['each'] rows into the table t, and after every write it reads
    back how many rows it wrote. Gives the list of the problems that the threads met: an empty list is none."""
    problems = []
    barrier = threading.Barrier(op['count'])

    def work(number):
        mine = 'thread ' + str(number) + ' row '
        try:
            barrier.wait(10)
            for step in range(op['each']):
                db.run('INSERT INTO "t" ("c") VALUES (?)', [mine + str(step)])
                found = db.rows('SELECT count(*) AS n FROM "t" WHERE "c" LIKE ?', [mine + '%'])[0]['n']
                if found != step + 1:
                    problems.append(mine + ': read ' + str(found) + ' rows after ' + str(step + 1) + ' writes')
        except Exception as problem:
            problems.append(mine + ': ' + type(problem).__name__ + ': ' + str(problem))
        finally:
            db.close()

    pool = [threading.Thread(target=work, args=(number,)) for number in range(op['count'])]
    for thread in pool:
        thread.start()
    for thread in pool:
        thread.join()
    return problems


HANDLERS = {
    'check_value': check_value,
    'check_case': check_case,
    'scan_pattern': scan_pattern,
    'scan_found': scan_found,
    'scan_times': scan_times,
    'whole_matches': whole_matches,
    'load': lambda op: rules.load(op['path']),
    'arrived': lambda op: rules.arrived(op['shape'], op.get('values')),
    'written': lambda op: rules.written(op['table'], op['row']),
    'in_words': record_words,
    'clear_words': clear_words,
    'recorded': recorded,
    'refused_facts': refused_facts,
    'table': declare_table,
    'create_all': lambda op: db.create_all(),
    'run': lambda op: db.run(op['sql'], op['values']),
    'rows': lambda op: db.rows(op['sql'], op['values']),
    'now': lambda op: db.now(),
    'close': lambda op: db.close(),
    'environment': set_environment,
    'chdir': lambda op: os.chdir(op['path']),
    'spy_on': spy_on,
    'spy_log': lambda op: asked,
    'spy_connections': lambda op: opened,
    'threads': threads,
    'unit': load_unit,
    'call': call_unit,
    'unit_name': unit_name,
}


def raw(op):
    """The statement on a connection of its own, which has no guard of db.py: only SQLite's constraints answer."""
    connection = sqlite3.connect(os.environ.get('KAVANA_DATABASE') or 'data.sqlite')
    try:
        with connection:
            return connection.execute(op['sql'], op['values']).rowcount
    finally:
        connection.close()


HANDLERS['raw'] = raw


def main():
    with open(operations_file, encoding='utf-8') as source:
        operations = json.load(source)
    results = []
    for op in operations:
        try:
            results.append({'value': HANDLERS[op['do']](op)})
        except rules.Refused as refused:
            results.append({'refused': {'status': refused.status, 'answer': refused.answer}})
        except sqlite3.IntegrityError as problem:
            results.append({'integrity': str(problem)})
        except Exception as problem:
            results.append({'error': type(problem).__name__ + ': ' + str(problem)})
    sys.stdout.write(json.dumps(results))


main()

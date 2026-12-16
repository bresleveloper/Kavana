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

# the functions that a rule in words or a scan can be given, by name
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


# The material of the guide (the five patterns about an injection attempt) is run here the way the guide says: the text is lowered
# (only the letters A to Z become a to z), and a pattern is searched anywhere in it, with the flags re.ASCII | re.DOTALL. The five patterns
# come with the operation: no file of the template holds them.
_LOWER = {code: code + 32 for code in range(ord('A'), ord('Z') + 1)}
_FLAGS = re.ASCII | re.DOTALL


def material_found(op):
    """For each text of op['texts'], the answer of each pattern of op['patterns']: a list of true and false."""
    compiled = [re.compile(pattern, _FLAGS) for pattern in op['patterns']]
    return [[pattern.search(text.translate(_LOWER)) is not None for pattern in compiled] for text in op['texts']]


def material_times(op):
    """Runs each pattern of op['patterns'] on each text of a file of long texts, and gives the time of each run in milliseconds.
    A text of the file is a name and the text."""
    with open(op['file'], encoding='utf-8') as source:
        texts = json.load(source)
    compiled = [re.compile(pattern, _FLAGS) for pattern in op['patterns']]
    answers = []
    for name, text in texts.items():
        lowered = text.translate(_LOWER)
        for number, pattern in enumerate(compiled, 1):
            start = time.perf_counter()
            found = pattern.search(lowered) is not None
            answers.append({'name': name, 'pattern': number, 'found': found, 'ms': (time.perf_counter() - start) * 1000})
    return answers


def record_words(op):
    function = WORDS[op['function']]
    return rules.in_words(op['key'])(function) is function


def clear_words(op):
    rules._words.clear()


def record_scan(op):
    function = WORDS[op['function']]
    return rules.scan(op['key'])(function) is function


def clear_scans(op):
    rules._scans.clear()


def recorded(op):
    """The keys under which a function of a rule in words and a function of a scan stand now."""
    return {'words': sorted(rules._words), 'scans': sorted(rules._scans)}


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
    'material_found': material_found,
    'material_times': material_times,
    'load': lambda op: rules.load(op['path']),
    'arrived': lambda op: rules.arrived(op['shape'], op.get('values')),
    'written': lambda op: rules.written(op['table'], op['row']),
    'in_words': record_words,
    'clear_words': clear_words,
    'scan': record_scan,
    'clear_scans': clear_scans,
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

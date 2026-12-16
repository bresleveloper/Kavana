"""Runs a list of operations on odata.py of the template, and prints what each one gave. It is the helper of check.mjs.

Use: python -I -B driver.py <the folder that holds kavana/> <a file of operations>

An operation is an object whose "do" names it. The results are printed as one JSON list, in the order of the operations, and each
result is an object: {"value": ...} when the operation ran, or {"error": "..."} when it did not. The driver reads nothing from the
network, writes only the database file that KAVANA_DATABASE names, and closes its connections when it ends, so that it prints no
warning under  python -W error -X dev.

The database is reached by two ways that never meet: odata.py goes through kavana/db.py, and every statement that db.py sends is
recorded (the text and the values, as sqlite3 got them); the driver itself (the seed, the dump of the tables) uses sqlite3 by its own
connection, which is never recorded.
"""
import ast
import base64
import contextlib
import importlib
import io
import json
import os
import sqlite3
import sys
import xml.etree.ElementTree as ElementTree

api_folder, operations_file = sys.argv[1], sys.argv[2]
sys.path.insert(0, api_folder)

from kavana import db, rules  # noqa: E402

REAL_CONNECT = sqlite3.connect
# What db.py sent to the database since the log was last read: {"sql": text, "params": list, "entry": whether a function of an entry sent it}.
LOG = []
# True while a function of an entry runs: what it sends is its own business and not the business of odata.py.
IN_ENTRY = [False]
TABLES = []


def _safe(value):
    """A value that JSON can hold: a number that is not finite, and what JSON has no form for, become a text (a wrong odata.py can send them)."""
    if isinstance(value, float) and (value != value or value in (float('inf'), float('-inf'))):
        return '<' + repr(value) + '>'
    if value is None or isinstance(value, (str, bool, int, float)):
        return value
    if isinstance(value, (list, tuple)):
        return [_safe(item) for item in value]
    if isinstance(value, dict):
        return {str(key): _safe(item) for key, item in value.items()}
    return '<' + type(value).__name__ + ' ' + repr(value)[:80] + '>'


def _shown(parameters):
    if isinstance(parameters, dict):
        return {'named': _safe(dict(parameters))}
    return _safe(list(parameters))


class SpyCursor(sqlite3.Cursor):
    def execute(self, sql, parameters=(), /):
        LOG.append({'sql': sql, 'params': _shown(parameters), 'entry': IN_ENTRY[0]})
        return super().execute(sql, parameters)

    def executemany(self, sql, seq_of_parameters, /):
        LOG.append({'sql': sql, 'params': None, 'entry': IN_ENTRY[0]})
        return super().executemany(sql, seq_of_parameters)

    def executescript(self, sql_script, /):
        LOG.append({'sql': sql_script, 'params': None, 'entry': IN_ENTRY[0]})
        return super().executescript(sql_script)


class SpyConnection(sqlite3.Connection):
    # A connection has its own execute, which does not go through cursor(), so both are watched.
    def cursor(self, factory=SpyCursor):
        return super().cursor(factory)

    def execute(self, sql, parameters=(), /):
        LOG.append({'sql': sql, 'params': _shown(parameters), 'entry': IN_ENTRY[0]})
        return super().execute(sql, parameters)

    def executemany(self, sql, seq_of_parameters, /):
        LOG.append({'sql': sql, 'params': None, 'entry': IN_ENTRY[0]})
        return super().executemany(sql, seq_of_parameters)

    def executescript(self, sql_script, /):
        LOG.append({'sql': sql_script, 'params': None, 'entry': IN_ENTRY[0]})
        return super().executescript(sql_script)


def _spy_connect(*arguments, **keywords):
    keywords['factory'] = SpyConnection
    return REAL_CONNECT(*arguments, **keywords)


sqlite3.connect = _spy_connect

# ------------------------------------------------------------------------------------------------ odata.py, if it is there
_odata = [None, None]


def get_odata():
    if _odata[0] is None and _odata[1] is None:
        try:
            _odata[0] = importlib.import_module('kavana.odata')
        except BaseException as problem:  # a missing file, a syntax error, anything: every case then says so
            _odata[1] = 'odata.py cannot be loaded: ' + type(problem).__name__ + ': ' + str(problem)
    if _odata[1] is not None:
        raise RuntimeError(_odata[1])
    return _odata[0]


# ------------------------------------------------------------------------------------------------ functions of rules and of entries
def _no_angle(value):
    return '<' not in value


def _not_forbidden(value):
    return value != 'forbidden'


SCANS = {'no_angle': _no_angle}
WORDS = {'not_forbidden': _not_forbidden}

CALLS = {}


def _read_top():
    return db.rows('SELECT MAX("stars") AS "top" FROM "Ratings"', [])[0]['top']


def _raises():
    raise RuntimeError('boom-secret-17')


def _exits():
    raise SystemExit(3)


def _counts():
    CALLS['counts'] = CALLS.get('counts', 0) + 1
    return CALLS['counts']


# The functions that an entry can be given, by name. Each gives what the server's own function would give back.
ENTRY_FUNCTIONS = {
    'top': _read_top,
    'mixed': lambda: [1, 2.5, 'x', None, True, {'k': 'é'}],
    'number': lambda: 42,
    'text': lambda: 'héllo ☃ \U0001f600',
    'none': lambda: None,
    'rows': lambda: [{'a': 1, 'b': 'x'}, {'a': 2, 'b': None}],
    'object': lambda: {'k': {'deep': [1, 2, {'z': False}]}},
    'bool': lambda: True,
    'float': lambda: 2.5,
    'empty': lambda: [],
    'raises': _raises,
    'exits': _exits,
    'set': lambda: {1, 2},
    'nan': lambda: float('nan'),
    'infinity': lambda: float('inf'),
    'bytes': lambda: b'x',
    'tuplekey': lambda: {(1, 2): 3},
    'counts': _counts,
    'secret': lambda: 'secret',
}


def _wrapped(function, name):
    def run():
        CALLS[name + '#calls'] = CALLS.get(name + '#calls', 0) + 1
        IN_ENTRY[0] = True
        try:
            return function()
        finally:
            IN_ENTRY[0] = False

    return run


# ------------------------------------------------------------------------------------------------ operations
def op_setup(op):
    """Declares the tables as the sample does (db.table, column, create_all), seeds them by a connection of its own, and records the
    functions of the scans and of the rules in words."""
    for table in op['tables']:
        declared = db.table(table['name'])
        for text in table['columns']:
            declared.column(text)
        TABLES.append(table['name'])
    db.create_all()
    real = REAL_CONNECT(os.environ['KAVANA_DATABASE'])
    try:
        for table in op['tables']:
            seed = table.get('seed')
            if seed:
                names = ', '.join(['rowid'] + ['"' + name + '"' for name in seed['columns']])
                marks = ', '.join(['?'] * (len(seed['columns']) + 1))
                real.executemany('INSERT INTO "' + table['name'] + '" (' + names + ') VALUES (' + marks + ')', seed['rows'])
        real.commit()
    finally:
        real.close()
    for key, name in op.get('scans', {}).items():
        rules.scan(key)(SCANS[name])
    for key, name in op.get('words', {}).items():
        rules.in_words(key)(WORDS[name])
    del LOG[:]
    return True


def op_entries(op):
    odata = get_odata()
    for name, function in op['map'].items():
        odata.entries[name] = _wrapped(ENTRY_FUNCTIONS[function], name)
    return sorted(odata.entries)


def op_calls(op):
    return dict(CALLS)


def op_dump(op):
    real = REAL_CONNECT(os.environ['KAVANA_DATABASE'])
    try:
        real.row_factory = sqlite3.Row
        dumped = {}
        for name in TABLES:
            dumped[name] = [dict(row) for row in real.execute('SELECT rowid AS "_id", * FROM "' + name + '" ORDER BY rowid')]
        return dumped
    finally:
        real.close()


def op_sqllog(op):
    taken = [dict(statement) for statement in LOG]
    del LOG[:]
    return taken


def op_load(op):
    odata = get_odata()
    try:
        odata.load()
    except BaseException as problem:
        return {'raised': type(problem).__name__, 'message': str(problem)}
    return {'raised': None}


def make_body(spec):
    if spec is None:
        return b''
    kind = spec['kind']
    if kind == 'text':
        return spec['text'].encode('utf-8')
    if kind == 'b64':
        return base64.b64decode(spec['b64'])
    if kind == 'repeat':
        return spec['prefix'].encode('utf-8') + spec['unit'].encode('utf-8') * spec['count'] + spec['suffix'].encode('utf-8')
    raise ValueError('a body of the kind ' + kind)


def element_to_dict(element):
    return {
        'tag': element.tag,
        'attrib': dict(element.attrib),
        'text': (element.text or '').strip(),
        'tail': (element.tail or '').strip(),
        'children': [element_to_dict(child) for child in element],
    }


def op_answer(op):
    odata = get_odata()
    body = make_body(op.get('body'))
    errors = io.StringIO()
    printed = io.StringIO()
    mark = len(LOG)
    result = None
    raised = None
    with contextlib.redirect_stderr(errors), contextlib.redirect_stdout(printed):
        try:
            result = odata.answer(op['method'], op['path'], op['query'], body)
        except BaseException as problem:
            raised = type(problem).__name__ + ': ' + str(problem)
    answered = {
        'stderr': errors.getvalue(),
        'stdout': printed.getvalue(),
        'sql': [dict(statement) for statement in LOG[mark:] if not statement['entry']],
    }
    if raised is not None:
        answered['raised'] = raised
        return answered
    if not (isinstance(result, tuple) and len(result) == 3):
        answered['badResult'] = 'answer gave ' + type(result).__name__ + ' and not a tuple of three'
        return answered
    status, headers, payload = result
    answered['statusType'] = type(status).__name__
    answered['status'] = status if type(status) is int else None
    answered['headersType'] = type(headers).__name__
    if isinstance(headers, dict):
        answered['headers'] = {key: value for key, value in headers.items() if isinstance(key, str) and isinstance(value, str)}
        answered['headersAllText'] = all(isinstance(key, str) and isinstance(value, str) for key, value in headers.items())
        answered['headerCount'] = len(headers)
    answered['bodyType'] = type(payload).__name__
    if isinstance(payload, bytes):
        answered['bodyLength'] = len(payload)
        try:
            answered['body'] = payload.decode('utf-8')
        except UnicodeDecodeError:
            answered['bodyNotUtf8'] = True
        if op.get('xml') and 'body' in answered:
            try:
                answered['xml'] = element_to_dict(ElementTree.fromstring(answered['body']))
            except ElementTree.ParseError as problem:
                answered['xmlError'] = str(problem)
    return answered


def op_follow(op):
    """Asks one question, and then follows the next link as it is written, until there is none. Gives every answer."""
    pages = []
    path, query = op['path'], op['query']
    for _ in range(op.get('limit', 40)):
        answered = op_answer({'method': 'GET', 'path': path, 'query': query, 'body': None})
        pages.append(answered)
        link = None
        if answered.get('status') == 200 and answered.get('body'):
            try:
                link = json.loads(answered['body']).get('@odata.nextLink')
            except ValueError:
                link = None
        if not link:
            break
        if not isinstance(link, str) or not link.startswith('/odata/'):
            pages.append({'badLink': str(link)})
            break
        path, _, query = link[len('/odata'):].partition('?')
    return pages


def put_file(path, spec):
    """Writes what a case brings for one of the two files: a text, the bytes that a text in base64 stands for ({"b64": ...}), or a folder in the
    place of the file ({"folder": true}). With None nothing is written, and the file is missing."""
    if spec is None:
        return
    if isinstance(spec, str):
        with open(path, 'w', encoding='utf-8') as written:
            written.write(spec)
    elif spec.get('folder'):
        os.makedirs(path, exist_ok=True)
    else:
        with open(path, 'wb') as written:
            written.write(base64.b64decode(spec['b64']))


def op_variant(op):
    """Loads a copy of odata.py that stands beside the files of rules and of entry.json that the case brings, and calls load() on it, and
    then the questions of the case."""
    import importlib.util
    import shutil
    base = os.path.join(os.path.dirname(os.environ['KAVANA_DATABASE']), 'variants', str(op['number']), 'kavana')
    os.makedirs(base, exist_ok=True)
    shutil.copyfile(op['source'], os.path.join(base, 'odata.py'))
    for name in ('rules', 'entry'):
        put_file(os.path.join(base, name + '.json'), op.get(name))
    module_name = 'kavana.odata_variant_' + str(op['number'])
    spec = importlib.util.spec_from_file_location(module_name, os.path.join(base, 'odata.py'))
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    outcome = {}
    try:
        module.load()
        outcome['raised'] = None
    except BaseException as problem:
        outcome['raised'] = type(problem).__name__
        outcome['message'] = str(problem)
        # an error that was made while another one was handled keeps that one, as its cause or its context, and a trace that prints the chain
        # holds the words of the first and the path of the file; `from None` leaves it out
        outcome['chained'] = problem.__cause__ is not None or (problem.__context__ is not None and not problem.__suppress_context__)
    outcome['answers'] = []
    for method, path, query in op.get('answers', []):
        with contextlib.redirect_stderr(io.StringIO()):
            try:
                status, headers, payload = module.answer(method, path, query, b'')
                outcome['answers'].append({'status': status, 'headers': headers, 'body': payload.decode('utf-8')})
            except BaseException as problem:
                outcome['answers'].append({'raised': type(problem).__name__ + ': ' + str(problem)})
    return outcome


# ------------------------------------------------------------------------------------------------ the structure, by ast
RAW_NAMES = ('rows', 'run')
REFLECTION = ('getattr', 'setattr', 'delattr', 'vars', 'eval', 'exec', 'compile', '__import__', 'globals', 'locals', 'dir')
CLASS_METHODS = ('__init__', '__add__', '__radd__')
# what Python 3.10 does not have, and the code is to run on it
NEWER_MODULES = ('tomllib',)
NEWER_ATTRIBUTES = ('UTC', 'StrEnum', 'Self', 'batched', 'sumprod')
NEWER_NAMES = ('ExceptionGroup', 'BaseExceptionGroup')


def analyze(source):
    """Reads a source with ast, as 15.1 of the design says, and tells where each of its three points is broken. Every list that is empty
    is a point that holds."""
    tree = ast.parse(source, feature_version=(3, 10))
    parents = {}
    for node in ast.walk(tree):
        for child in ast.iter_child_nodes(node):
            parents[child] = node

    def chain(node):
        names = []
        while node in parents:
            node = parents[node]
            if isinstance(node, ast.ClassDef):
                names.append(('class', node.name))
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                names.append(('def', node.name))
        return list(reversed(names))

    def innermost_def(node):
        for kind, name in reversed(chain(node)):
            if kind == 'def':
                return name
        return None

    def inside(node, kind, name):
        return (kind, name) in chain(node)

    found = {
        'dbPlaces': [],
        'dbBare': [],
        'sqliteUses': [],
        'sqlConstantCalls': 0,
        'sqlCallsInLoad': 0,
        'sqlBadCalls': [],
        'sqlAliases': [],
        'textAttr': None,
        'textReads': [],
        'reflection': [],
        'classMethods': [],
        'parsed310': True,
        'imports': [],
        'nonStdlib': [],
        'newer': [],
    }
    sqlite_names = {'sqlite3'}
    for node in ast.walk(tree):
        # what is imported: the standard library and the package kavana, nothing else; and nothing that came after Python 3.10
        if isinstance(node, ast.Import):
            for alias in node.names:
                top = alias.name.split('.')[0]
                found['imports'].append(alias.name)
                if top not in sys.stdlib_module_names and top != 'kavana':
                    found['nonStdlib'].append(alias.name)
                if top in NEWER_MODULES:
                    found['newer'].append(alias.name)
        if isinstance(node, ast.ImportFrom) and node.level == 0:
            top = (node.module or '').split('.')[0]
            found['imports'].append(node.module)
            if top not in sys.stdlib_module_names and top != 'kavana':
                found['nonStdlib'].append(node.module)
            if top in NEWER_MODULES:
                found['newer'].append(node.module)
        if isinstance(node, ast.ImportFrom) and node.level == 0:
            for alias in node.names:
                if alias.name in NEWER_ATTRIBUTES or alias.name in NEWER_NAMES:
                    found['newer'].append(alias.name)
        if isinstance(node, ast.Attribute) and node.attr in NEWER_ATTRIBUTES:
            found['newer'].append(node.attr)
        if isinstance(node, ast.Name) and node.id in NEWER_NAMES:
            found['newer'].append(node.id)
        # the syntax that 3.10 has not: except*, a match with no 3.10 form is fine, a type statement and the brackets of a generic
        if node.__class__.__name__ in ('TryStar', 'TypeAlias', 'TypeVar', 'ParamSpec', 'TypeVarTuple'):
            found['newer'].append(node.__class__.__name__)
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name == 'sqlite3':
                    sqlite_names.add(alias.asname or 'sqlite3')
                elif alias.name.endswith('.db') or alias.name == 'db':
                    found['dbBare'].append({'import': alias.name, 'line': node.lineno})
    for node in ast.walk(tree):
        # (1) the two functions of db.py are named in one function only
        if isinstance(node, ast.Attribute) and node.attr in RAW_NAMES:
            found['dbPlaces'].append({'attr': node.attr, 'function': innermost_def(node), 'line': node.lineno})
        if isinstance(node, ast.ImportFrom) and node.module and (node.module == 'db' or node.module.endswith('.db') or node.module == 'sqlite3'):
            found['dbBare'].append({'import': node.module, 'names': [alias.name for alias in node.names], 'line': node.lineno})
        if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id in sqlite_names:
            found['sqliteUses'].append(node.attr)
        if isinstance(node, ast.Name) and node.id in REFLECTION and isinstance(node.ctx, ast.Load):
            found['reflection'].append({'name': node.id, 'line': node.lineno})
        if isinstance(node, ast.Attribute) and node.attr in ('__dict__', '__class__', '__getattribute__'):
            found['reflection'].append({'name': node.attr, 'line': node.lineno})
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Call) and isinstance(node.func.func, ast.Name) and node.func.func.id == 'type':
            found['reflection'].append({'name': 'type(...)(...)', 'line': node.lineno})
        # (2) every call of Sql outside the class and outside load
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == 'Sql':
            if inside(node, 'class', 'Sql'):
                continue
            if inside(node, 'def', 'load'):
                found['sqlCallsInLoad'] += 1
                continue
            plain = len(node.args) == 1 and not node.keywords and isinstance(node.args[0], ast.Constant) and isinstance(node.args[0].value, str)
            if plain:
                found['sqlConstantCalls'] += 1
            else:
                found['sqlBadCalls'].append({'line': node.lineno})
    # the name Sql used in any way but a call, or the second argument of isinstance, outside the class and load
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and node.id == 'Sql' and not inside(node, 'class', 'Sql') and not inside(node, 'def', 'load'):
            parent = parents.get(node)
            is_call = isinstance(parent, ast.Call) and parent.func is node
            is_check = (isinstance(parent, ast.Call) and isinstance(parent.func, ast.Name) and parent.func.id == 'isinstance'
                        and len(parent.args) == 2 and parent.args[1] is node)
            if not (is_call or is_check):
                found['sqlAliases'].append({'line': node.lineno})
    # (3) the text of an Sql
    sql_class = None
    for node in ast.walk(tree):
        if isinstance(node, ast.ClassDef) and node.name == 'Sql':
            sql_class = node
    if sql_class is not None:
        for member in sql_class.body:
            if isinstance(member, (ast.FunctionDef, ast.AsyncFunctionDef)):
                found['classMethods'].append(member.name)
                if member.name == '__init__':
                    for inner in ast.walk(member):
                        if isinstance(inner, ast.Assign):
                            for target in inner.targets:
                                if isinstance(target, ast.Attribute) and isinstance(target.value, ast.Name) and target.value.id == 'self' and found['textAttr'] is None:
                                    found['textAttr'] = target.attr
    db_functions = sorted({place['function'] for place in found['dbPlaces'] if place['function'] is not None})
    attr = found['textAttr']
    if attr is not None:
        for node in ast.walk(tree):
            if isinstance(node, ast.Attribute) and node.attr == attr:
                function = innermost_def(node)
                in_class = inside(node, 'class', 'Sql')
                if in_class:
                    pass
                elif function is None or function not in db_functions:
                    found['textReads'].append({'where': str(function), 'line': node.lineno})
            if isinstance(node, ast.Constant) and node.value == attr and not inside(node, 'class', 'Sql'):
                found['textReads'].append({'where': 'the name of the attribute as a text', 'line': node.lineno})
    return found


def op_structure(op):
    with open(op['path'], encoding='utf-8') as source:
        return analyze(source.read())


def op_analyze(op):
    try:
        return analyze(op['source'])
    except SyntaxError as problem:
        return {'syntaxError': str(problem)}


def op_behaviors(op):
    """What the class Sql and the one function of the database do with what they must refuse."""
    odata = get_odata()
    sql_class = odata.Sql
    outcome = {}

    def attempt(name, function):
        before = len(LOG)
        try:
            value = function()
        except BaseException as problem:
            outcome[name] = {'raised': type(problem).__name__}
        else:
            outcome[name] = {'gave': type(value).__name__}
        outcome[name]['sent'] = len(LOG) - before

    class LookAlike:
        """Not an Sql, but it has what an Sql has: a slot that holds a text."""
        __slots__ = ('_sql',)

        def __init__(self, text):
            self._sql = text

    attempt('sql + sql', lambda: sql_class('SELECT ') + sql_class('1'))
    attempt('sql + a look-alike', lambda: sql_class('SELECT ') + LookAlike('1'))
    attempt('a look-alike + sql', lambda: LookAlike('SELECT ') + sql_class('1'))
    attempt('sql + str', lambda: sql_class('SELECT ') + 'x')
    attempt('str + sql', lambda: 'x' + sql_class('SELECT '))
    attempt('sql + None', lambda: sql_class('SELECT ') + None)
    attempt('sql + int', lambda: sql_class('SELECT ') + 1)
    attempt('sql + bytes', lambda: sql_class('SELECT ') + b'x')
    attempt('None + sql', lambda: None + sql_class('SELECT '))
    attempt('sql from a number', lambda: sql_class(5))
    attempt('sql from bytes', lambda: sql_class(b'x'))
    attempt('sql from nothing', lambda: sql_class(None))
    ask = getattr(odata, op['ask'])
    attempt('database with a text', lambda: ask('SELECT 1 AS "n"', []))
    attempt('database with None', lambda: ask(None, []))
    attempt('database with a number', lambda: ask(5, []))
    attempt('database with bytes', lambda: ask(b'SELECT 1', []))
    attempt('database with a look-alike of an Sql', lambda: ask(LookAlike('SELECT 1 AS "n"'), []))
    attempt('database with an Sql', lambda: ask(sql_class('SELECT 1 AS "n"'), []))
    outcome['database with an Sql gives'] = ask(sql_class('SELECT 1 AS "n"'), [])
    outcome['database with an Sql and a value gives'] = ask(sql_class('SELECT ? AS "n"'), [7])
    del LOG[:]
    # odata.entries is a dictionary that the server fills; load() and answer() leave that very dictionary where it is
    held = odata.entries
    outcome['entries is a dict'] = type(held) is dict
    odata.load()
    odata.answer('GET', '/', '', b'')
    outcome['entries is the same after load and answer'] = odata.entries is held
    outcome['the name of the class'] = sql_class.__name__
    outcome['the methods of the class'] = sorted(name for name, member in vars(sql_class).items() if callable(member))
    del LOG[:]
    return outcome


HANDLERS = {
    'setup': op_setup,
    'entries': op_entries,
    'calls': op_calls,
    'dump': op_dump,
    'sqllog': op_sqllog,
    'load': op_load,
    'follow': op_follow,
    'variant': op_variant,
    'structure': op_structure,
    'analyze': op_analyze,
    'behaviors': op_behaviors,
}


def main():
    with open(operations_file, encoding='utf-8') as source:
        operations = json.load(source)
    results = []
    try:
        for op in operations:
            try:
                if op['do'] == 'answer':
                    results.append({'value': op_answer(op)})
                else:
                    results.append({'value': HANDLERS[op['do']](op)})
            except BaseException as problem:
                results.append({'error': type(problem).__name__ + ': ' + str(problem)})
    finally:
        # The connection of this thread is closed, whatever happened: the driver ends with nothing open.
        db.close()
    sys.__stdout__.write(json.dumps(results))
    sys.__stdout__.flush()


main()

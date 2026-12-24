// Who does the work of each kind of agent (decision 39, part 1): the setting "agents" of kavana.json and what is wrong with
// it, a command line and how the tool reads it, the approval of this computer, the agent of the project (a Claude agent
// with its own model and effort), and the commands that show them.
// usage: node test4.mjs
// The functions of agents.js are tested as they are, with no project. The commands are tested through the tool: it is
// built into a folder of its own, with the pages of the agents next to it as they stand in the plugin, and named by
// KAVANA_TOOL (without it the tool of the plugin is used):
//   node build-cli.mjs <folder>/plugin/tool       and      copy ../plugin/agents to <folder>/plugin/agents
// This suite starts no agent and no program of any agent. Every run of the tool has KAVANA_HOME set to a folder of its own,
// so nothing is ever written into the home folder of the user.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, '..');
const tool = process.env.KAVANA_TOOL || path.join(root, '..', 'claude-plugin', 'tool', 'kavana.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kavana-test4-'));
// the folder that stands in place of the .kavana of the home folder, for this whole suite
const HOME = path.join(tmp, 'kavana-home');
process.env.KAVANA_HOME = HOME;
// The tool says when these two variables of Claude Code replace what the pages and kavana.json say. No check depends on the
// environment of whoever runs it: every tool that is spawned here starts without them, and the checks that need one set it.
delete process.env.CLAUDE_CODE_EFFORT_LEVEL;
delete process.env.CLAUDE_CODE_SUBAGENT_MODEL;
// the real home folder is never written to: what it held when this suite began is what it holds at the end
const realKavana = path.join(os.homedir(), '.kavana');
const realKavanaBefore = fs.existsSync(realKavana) ? JSON.stringify(fs.readdirSync(realKavana).map((f) => [f, fs.statSync(path.join(realKavana, f)).mtimeMs])) : null;

let failures = 0, passed = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL: ' + msg); } else { passed++; console.log('  ok: ' + msg); } }
// A check runs a function that answers true when all is well. Anything else is a failure, and a text is what was found.
// A function of agents.js that is not there yet throws, and that is a failure too, with the reason.
function check(msg, fn) {
  let r;
  try { r = fn(); } catch (e) { ok(false, msg + '   [' + String((e && e.message) || e).split('\n')[0] + ']'); return; }
  ok(r === true, msg + (r === true || r === false || r === undefined ? '' : ': ' + (typeof r === 'string' ? r : JSON.stringify(r))));
}
// a group: its own tally, so that a report can say how many of its checks failed
function group(title, fn) {
  console.log('\n=== ' + title);
  const p0 = passed, f0 = failures;
  try { fn(); } catch (e) { failures++; console.log('  FAIL: the group stopped: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')); }
  console.log('  -> ' + (passed - p0) + ' ok, ' + (failures - f0) + ' FAIL');
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// what two values are, when they differ: the first difference in words
const found = (got, want) => same(got, want) ? true : 'got ' + JSON.stringify(got) + '\n      want ' + JSON.stringify(want);
const sha = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const read = (p, f) => fs.readFileSync(path.join(p, f), 'utf8');
const write = (p, f, text) => { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), text); };
const fresh = (name) => { const to = path.join(tmp, name + '-' + Math.random().toString(36).slice(2, 7)); fs.mkdirSync(to, { recursive: true }); return to; };

// ---- the language core: oneLine and the table of the effort levels. agents.js uses oneLine, and loads after the cores.
vm.runInThisContext(['core1.js', 'core2.js'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\n;globalThis.K = { oneLine, EFFORT };', { filename: 'core-bundle.js' });
const K = globalThis.K;

// ---- agents.js: Node only. It is evaluated here as the built tool holds it: after the cores, with the modules of Node in
// scope. What it declares is looked at by name, and a name that is not there yet is undefined, so every check says so for itself.
const AGENTS_EXPORTS = [
  'AGENT_KINDS', 'AGENT_DEFAULTS', 'AGENT_MODELS', 'AGENT_EFFORTS', 'agentSettings',
  'COMMAND_TASK', 'splitCommandLine', 'knownAgent', 'commandArguments', 'startOfCommand', 'findProgram',
  'agentsHome', 'approvedFile', 'readApproved', 'approveCommandLines', 'commandLinesOf', 'notApproved', 'approvalStop', 'approvalSentence',
  'agentFileBase', 'projectAgent', 'fitsItsName', 'syncAgentFiles', 'projectAgentNote', 'agentPagesDir', 'pagesStop', 'changedStop',
  'agentsTable', 'subagentNote', 'faultsStop'
];
let AG = null, AG_PROBLEM = '';
try {
  const text = fs.readFileSync(path.join(dir, 'agents.js'), 'utf8');
  const body = text + '\n;return { ' + AGENTS_EXPORTS.map((n) => n + ': typeof ' + n + ' === "undefined" ? undefined : ' + n).join(', ') + ' };';
  AG = new Function('fs', 'path', 'crypto', 'os', 'oneLine', body)(fs, path, crypto, os, K.oneLine);
} catch (e) { AG_PROBLEM = e && e.code === 'ENOENT' ? 'ide-src/agents.js is not there' : 'agents.js does not load: ' + String(e && e.message).split('\n')[0]; }
const A = new Proxy({}, { get: (_, k) => { if (!AG) throw new Error(AG_PROBLEM); if (AG[k] === undefined) throw new Error('agents.js has no ' + String(k)); return AG[k]; } });

// ---- the tool, as a program
function envFor(extra) {
  const env = Object.assign({}, process.env, { KAVANA_HOME: HOME }, extra || {});
  Object.keys(env).forEach((k) => { if (env[k] === undefined) delete env[k]; });
  return env;
}
function run(project, args, extraEnv, input) {
  const r = spawnSync(process.execPath, [tool].concat(args, ['--dir', project, '--date', '2026-12-08']), { encoding: 'utf8', input: input, env: envFor(extraEnv) });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
function copyProject(name) {
  const to = path.join(tmp, name + '-' + Math.random().toString(36).slice(2, 7));
  fs.cpSync(path.join(root, '..', 'docs', 'examples', name), to, { recursive: true });
  return to;
}
// kavana.json of a project, written anew with these agents (and anything else)
function setAgents(project, agents, extra) {
  const s = Object.assign({ kavana: '0.1', source: 'src' }, agents === undefined ? {} : { agents: agents }, extra || {});
  fs.writeFileSync(path.join(project, 'kavana.json'), JSON.stringify(s, null, 2) + '\n');
}

const KINDS = ['reviewer', 'builder-1', 'builder-2', 'builder-3', 'planner-4', 'planner-5', 'checker'];
const PAGES = path.join(root, '..', 'claude-plugin', 'agents');
// the pages that the tool under test reads: they stand next to the folder of the tool (in the plugin that is plugin/agents again)
const TOOL_PAGES = (() => { try { return path.join(path.dirname(fs.realpathSync(path.resolve(tool))), '..', 'agents'); } catch (e) { return PAGES; } })();

// every message of section 2, letter for letter, as the design has it
const MSG = {
  list: '"agents" in kavana.json is a list of kinds, in braces: { "builder-1": ..., "checker": ... }.',
  noKind: (k) => '"agents" in kavana.json has no kind \'' + k + '\'. The kinds are: reviewer, builder-1, builder-2, builder-3, planner-4, planner-5, checker.',
  neither: (k) => 'The agent of \'' + k + '\' in kavana.json is neither a Claude agent nor a command line. Write { "model": "sonnet", "effort": "high" }, or the command line as you type it in a terminal, in quotes.',
  takes: (k) => 'The agent of \'' + k + '\' in kavana.json takes "model" and "effort", and at least one of them.',
  model: (m, k) => '\'' + m + '\' is not a model of a Claude agent (kavana.json, the agent of \'' + k + '\'). Write haiku, sonnet, opus or fable, or the full name of a Claude model. For another agent write its command line.',
  effort: (e, k) => '\'' + e + '\' is not an effort level (kavana.json, the agent of \'' + k + '\'). The levels are: low, medium, high, xhigh, max.',
  empty: (k) => 'The command line of \'' + k + '\' in kavana.json is empty.',
  sign: (k, s) => 'The command line of \'' + k + '\' in kavana.json holds \'' + s + '\'. The tool runs the line itself, with no shell, so a pipe, &&, a redirection and a variable do not work in it.',
  quote: (k) => 'The command line of \'' + k + '\' in kavana.json opens a quote and never closes it.',
  unknown: (a, k) => 'The tool does not know the agent \'' + a + '\' (kavana.json, the command line of \'' + k + '\'), so it cannot hand it the task. Write {task} in the line, in the place of the task. The tool knows: pi, also through "ollama launch pi".',
  twice: (k) => 'The command line of \'' + k + '\' in kavana.json names {task} twice.',
  known: (k) => 'The tool hands pi its task by itself: take {task} out of the command line of \'' + k + '\' in kavana.json.',
  minutes: '"agentMinutes" in kavana.json is a whole number from 1 to 60: the minutes that one run of a command-line agent may take.'
};

// =====================================================================================================================
// >>> group 1: the setting (sections 1 and 2)
group('1. the setting "agents" of kavana.json: what it says, and what is wrong with it', () => {
  const S = (agents, extra) => Object.assign({ kavana: '0.1', source: 'src' }, agents === undefined ? {} : { agents: agents }, extra || {});
  const faultsOf = (settings) => A.agentSettings(settings).faults;
  const exactly = (settings, want) => found(faultsOf(settings), want);
  const head = (page) => { const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(page); return m ? m[1] : ''; };
  const headLine = (page, key) => { const m = new RegExp('^' + key + ': *(.*?)\\r?$', 'm').exec(head(page)); return m ? m[1] : null; };

  check('there are seven kinds, in this order: ' + KINDS.join(', '), () => found(A.AGENT_KINDS, KINDS));
  check('a model is haiku, sonnet, opus or fable, and an effort is low, medium, high, xhigh or max', () => found(A.AGENT_MODELS, ['haiku', 'sonnet', 'opus', 'fable']) === true && found(A.AGENT_EFFORTS, ['low', 'medium', 'high', 'xhigh', 'max']));
  // the defaults come from one table in the code, and the table is held against the head of each of the seven pages
  KINDS.forEach((kind) => {
    check('the default of ' + kind + ' is what the head of its page says', () => {
      const page = fs.readFileSync(path.join(PAGES, 'kavana-' + kind + '.md'), 'utf8');
      if (headLine(page, 'name') !== 'kavana-' + kind) return 'the name line of its page is ' + headLine(page, 'name');
      return found(A.AGENT_DEFAULTS[kind], { model: headLine(page, 'model'), effort: headLine(page, 'effort') });
    });
  });
  check('the table has no other kind, and the builders and the planners are the effort levels of the tool', () => {
    if (!same(Object.keys(A.AGENT_DEFAULTS), KINDS)) return 'the keys: ' + Object.keys(A.AGENT_DEFAULTS).join(', ');
    const level = { 'builder-1': 1, 'builder-2': 2, 'builder-3': 3, 'planner-4': 4, 'planner-5': 5 };
    return Object.keys(level).every((k) => A.AGENT_DEFAULTS[k].model === K.EFFORT[level[k]].model.toLowerCase() && A.AGENT_DEFAULTS[k].effort === K.EFFORT[level[k]].effort) ? true : 'differs from EFFORT of the core';
  });

  // ---- what each kind is, and where that comes from
  check('with nothing written, every kind is the agent of the plugin, from the default, and a run may take 5 minutes', () => {
    const r = A.agentSettings(S(undefined));
    return r.faults.length === 0 && r.minutes === 5 && same(Object.keys(r.kinds), KINDS) && KINDS.every((k) => r.kinds[k].by === 'plugin' && r.kinds[k].from === 'the default' && r.kinds[k].model === A.AGENT_DEFAULTS[k].model && r.kinds[k].effort === A.AGENT_DEFAULTS[k].effort && r.kinds[k].who === 'Claude: ' + A.AGENT_DEFAULTS[k].model + ', effort ' + A.AGENT_DEFAULTS[k].effort) ? true : JSON.stringify(r);
  });
  check('an empty "agents" is no setting either', () => { const r = A.agentSettings(S({})); return r.faults.length === 0 && KINDS.every((k) => r.kinds[k].by === 'plugin' && r.kinds[k].from === 'the default'); });
  const EXAMPLE = { 'builder-1': 'ollama launch pi --model nemotron-3-super:cloud', 'builder-2': 'ollama launch pi --model kimi-k2.7-code:cloud', 'builder-3': 'ollama launch pi --model kimi-k2.7-code:cloud', checker: { model: 'sonnet', effort: 'high' } };
  check('the example of section 1: three command lines, a checker that equals its default, and three kinds not written', () => {
    const r = A.agentSettings(S(EXAMPLE));
    const k = r.kinds;
    return r.faults.length === 0
      && ['builder-1', 'builder-2', 'builder-3'].every((n) => k[n].by === 'command' && k[n].from === 'kavana.json' && k[n].line === EXAMPLE[n] && k[n].who === EXAMPLE[n])
      && k.checker.by === 'plugin' && k.checker.from === 'kavana.json' && k.checker.who === 'Claude: sonnet, effort high'
      && ['reviewer', 'planner-4', 'planner-5'].every((n) => k[n].by === 'plugin' && k[n].from === 'the default') ? true : JSON.stringify(k);
  });
  check('a model or an effort may be left out, and then it keeps the default of the kind', () => {
    const k = A.agentSettings(S({ checker: { model: 'haiku' }, reviewer: { effort: 'low' }, 'builder-3': { model: 'opus', effort: 'max' } })).kinds;
    return found([k.checker.by, k.checker.model, k.checker.effort, k.checker.who], ['project', 'haiku', 'high', 'Claude: haiku, effort high']) === true
      && found([k.reviewer.by, k.reviewer.model, k.reviewer.effort], ['project', 'opus', 'low']) === true
      && found([k['builder-3'].by, k['builder-3'].model, k['builder-3'].effort, k['builder-3'].from], ['project', 'opus', 'max', 'kavana.json']);
  });
  check('a setting that equals the default of its kind is the agent of the plugin, still from kavana.json', () => {
    const k = A.agentSettings(S({ reviewer: { model: 'opus' }, 'planner-4': { effort: 'medium' }, 'builder-1': { model: 'haiku', effort: 'low' } })).kinds;
    return ['reviewer', 'planner-4', 'builder-1'].every((n) => k[n].by === 'plugin' && k[n].from === 'kavana.json') ? true : JSON.stringify([k.reviewer, k['planner-4'], k['builder-1']]);
  });
  check('the full name of a Claude model is a model', () => {
    const r = A.agentSettings(S({ checker: { model: 'claude-sonnet-4-5-20250929', effort: 'low' }, reviewer: { model: 'claude-opus-4-6[1m]' } }));
    return r.faults.length === 0 && r.kinds.checker.by === 'project' && r.kinds.checker.model === 'claude-sonnet-4-5-20250929' && r.kinds.reviewer.model === 'claude-opus-4-6[1m]' ? true : JSON.stringify(r.faults);
  });

  // ---- command lines that are in order
  const GOOD = ['pi', 'pi --model nemotron', 'ollama launch pi --model kimi-k2.7-code:cloud', 'ollama launch pi', 'aider --yes {task}', 'aider --message={task}', 'tool "a b" {task}', '"C:\\Program Files\\tool\\tool.exe" run {task}', '  pi   --model   x  '];
  GOOD.forEach((line) => check('a command line in order has no fault: ' + JSON.stringify(line), () => exactly(S({ 'builder-1': line }), [])));

  // ---- every message of section 2: the words stand in MSG, at the top of this file
  [['a list', []], ['a list that holds kinds', ['builder-1']], ['a text', 'pi'], ['a number', 5], ['null', null], ['true', true]].forEach(([what, v]) =>
    check('"agents" is ' + what + ': one message, and no table', () => exactly(S(v), [MSG.list])));
  check('a key that is not a kind: its name is in the message, and the kinds are listed', () => exactly(S({ 'builder-9': 'pi' }), [MSG.noKind('builder-9')]));
  check('a kind written in capitals, or with a space, is not a kind', () => exactly(S({ Checker: 'pi', 'builder-1 ': 'pi' }), [MSG.noKind('Checker'), MSG.noKind('builder-1 ')]));
  check('a name that every object has is not a kind either, and is no reason for a trace', () => {
    const odd = JSON.parse('{"agents": {"constructor": "pi", "__proto__": 1, "toString": {}}}');   // as the tool reads kavana.json
    return exactly(odd, [MSG.noKind('constructor'), MSG.noKind('__proto__'), MSG.noKind('toString')]);
  });
  [['a number', 5], ['true', true], ['null', null], ['a list', []], ['a list of texts', ['pi']]].forEach(([what, v]) =>
    check('the value of a kind is ' + what + ': neither a Claude agent nor a command line', () => exactly(S({ checker: v }), [MSG.neither('checker')])));
  [['an empty object', {}], ['another key', { mode: 'x' }], ['another key next to model', { model: 'sonnet', speed: 1 }], ['another key next to both', { model: 'sonnet', effort: 'low', speed: 1 }]].forEach(([what, v]) =>
    check('an object with ' + what + ': it takes "model" and "effort", and at least one of them', () => exactly(S({ checker: v }), [MSG.takes('checker')])));
  check('a model that is not one: it is named, with the kind', () => exactly(S({ checker: { model: 'gpt' } }), [MSG.model('gpt', 'checker')]));
  check('a model that is not a text is shown as it is written', () => exactly(S({ 'planner-5': { model: 5 } }), [MSG.model('5', 'planner-5')]) === true && exactly(S({ 'planner-5': { model: null } }), [MSG.model('null', 'planner-5')]));
  check('a model in capitals, with a space, or that starts with something else than claude- is not a model', () =>
    exactly(S({ reviewer: { model: 'Sonnet' }, checker: { model: 'claude-opus 4' }, 'builder-1': { model: 'anthropic/claude-x' } }), [MSG.model('Sonnet', 'reviewer'), MSG.model('claude-opus 4', 'checker'), MSG.model('anthropic/claude-x', 'builder-1')]));
  check('a model with a line break in it does not add a line to the message, nor a line to a page', () => {
    const f = faultsOf(S({ checker: { model: 'claude-x\ntools: Bash' } }));
    return f.length === 1 && f[0].indexOf('\n') < 0 && f[0] === MSG.model('claude-x\\ntools: Bash', 'checker') ? true : JSON.stringify(f);
  });
  check('an effort that is not one: it is named, with the kind', () => exactly(S({ checker: { effort: 'huge' } }), [MSG.effort('huge', 'checker')]));
  check('an effort in capitals, or a number, is not one', () => exactly(S({ checker: { effort: 'High' }, reviewer: { effort: 3 } }), [MSG.effort('High', 'checker'), MSG.effort('3', 'reviewer')]));
  check('a bad model and a bad effort of one kind are both said, the model first', () => exactly(S({ checker: { model: 'gpt', effort: 'huge' } }), [MSG.model('gpt', 'checker'), MSG.effort('huge', 'checker')]));
  ['', '   ', '""', ' "" '].forEach((line) => check('an empty command line: ' + JSON.stringify(line), () => exactly(S({ 'builder-1': line }), [MSG.empty('builder-1')])));
  // a sign that cmd.exe or a shell would read: each one, where it stands, and the first one in the line is named
  [['a pipe', 'pi | tee x', '|'], ['an ampersand', 'pi & dir', '&'], ['two ampersands', 'pi && dir', '&'], ['a semicolon', 'pi; dir', ';'], ['a less-than sign', 'pi < in.txt', '<'], ['a greater-than sign', 'pi > out.txt', '>'],
    ['a backtick', 'pi `x`', '`'], ['a caret', 'pi ^x', '^'], ['a percent sign', 'pi %PATH%', '%'], ['a command in a dollar sign and a bracket', 'pi $(x)', '$('], ['a line break', 'pi\nx', '\\n'], ['a return', 'pi\rx', '\\r'],
    ['a pipe inside quotes', 'pi "a|b"', '|'], ['two different signs: the first is named', 'pi > a | b', '>']].forEach(([what, line, shown]) =>
    check('a command line with ' + what + ' is refused, and the sign is named', () => exactly(S({ 'builder-1': line }), [MSG.sign('builder-1', shown)])));
  check('a dollar sign alone is not refused: no shell reads it', () => exactly(S({ 'builder-1': 'pi $HOME' }), []));
  check('a double quote that is not closed', () => exactly(S({ 'builder-1': 'pi --model "kimi k2' }), [MSG.quote('builder-1')]));
  check('a quote that is closed, and an empty argument, are in order', () => exactly(S({ 'builder-1': 'pi --model "kimi k2" ""' }), []));
  check('an agent that the tool does not know, with no {task}: its name is the first word', () => exactly(S({ 'builder-2': 'aider --yes' }), [MSG.unknown('aider', 'builder-2')]));
  check('through ollama, the agent that the tool does not know is the one that ollama launches', () => exactly(S({ 'builder-2': 'ollama launch aider --model x' }), [MSG.unknown('aider', 'builder-2')]));
  check('ollama with something else than launch pi is an agent that the tool does not know: ollama', () => exactly(S({ 'builder-2': 'ollama run kimi' }), [MSG.unknown('ollama', 'builder-2')]));
  check('the name of the agent in a message is on one line, whatever it holds', () => { const f = faultsOf(S({ 'builder-2': '\u2028x' })); return f.length === 1 && !/[\n\r\u2028]/.test(f[0]) ? true : JSON.stringify(f); });
  check('{task} twice, in one argument or in two, is refused', () => exactly(S({ 'builder-2': 'aider {task} {task}', 'builder-3': 'aider --m={task}{task}' }), [MSG.twice('builder-2'), MSG.twice('builder-3')]));
  check('{task} in the line of an agent that the tool knows: pi, and pi through ollama', () => exactly(S({ 'builder-2': 'pi {task}', 'builder-3': 'ollama launch pi --model x -- {task}' }), [MSG.known('builder-2'), MSG.known('builder-3')]));
  check('{task} twice in the line of an agent that the tool knows is said once, as one thing to take out', () => exactly(S({ 'builder-2': 'pi {task} {task}' }), [MSG.known('builder-2')]));
  check('a command line says one thing, the first that is wrong: a sign comes before a quote that is not closed', () => exactly(S({ 'builder-1': 'aider "a|b' }), [MSG.sign('builder-1', '|')]));
  [['0', 0], ['61', 61], ['a part of a minute', 1.5], ['a text', '5'], ['null', null], ['true', true], ['a negative number', -1], ['a list', [5]]].forEach(([what, v]) =>
    check('"agentMinutes" is ' + what + ': one message', () => exactly(S(undefined, { agentMinutes: v }), [MSG.minutes])));
  [1, 5, 30, 60].forEach((n) => check('"agentMinutes" ' + n + ' is in order, and a run may take that long', () => { const r = A.agentSettings(S(undefined, { agentMinutes: n })); return r.faults.length === 0 && r.minutes === n ? true : JSON.stringify(r.faults) + ' ' + r.minutes; }));
  check('faults come in the order of the file: the kinds as they stand, then "agentMinutes"', () => exactly(S({ checker: 5, 'builder-9': 'pi', reviewer: { model: 'gpt' } }, { agentMinutes: 0 }), [MSG.neither('checker'), MSG.noKind('builder-9'), MSG.model('gpt', 'reviewer'), MSG.minutes]));
  check('a setting with nothing about agents has no fault', () => exactly({}, []) === true && exactly({ kavana: '0.1' }, []));
  check('the setting that is not in order still gives a table of kinds to work with: the kinds that are wrong keep their default', () => {
    const r = A.agentSettings(S({ checker: 5, 'builder-1': 'pi | x' }));
    return same(Object.keys(r.kinds), KINDS) && r.kinds.checker.by === 'plugin' && r.kinds['builder-1'].by === 'plugin' ? true : JSON.stringify(r.kinds);
  });
});
// <<< group 1

// =====================================================================================================================
// >>> group 2: a command line (section 3)
group('2. a command line: how the tool splits it, which agents it knows, the arguments, and how to start it', () => {
  const TASK = 'Read the file task/task.md in this folder and do exactly what it says.';
  const PI = ['-p', '--no-session', '--no-context-files', '--tools', 'read,write,edit,grep,find,ls'];
  const split = (line) => A.splitCommandLine(line);
  const argsOf = (line) => A.commandArguments(A.splitCommandLine(line).args, TASK);

  // ---- the split
  check('the task is always this one sentence', () => A.COMMAND_TASK === TASK);
  [['pi --model nemotron', ['pi', '--model', 'nemotron']], ['  pi    --model   x  ', ['pi', '--model', 'x']], ['tool "a b" c', ['tool', 'a b', 'c']], ['tool --m="a b" c', ['tool', '--m=a b', 'c']],
    ['x "" y', ['x', '', 'y']], ['a"b c"d e', ['ab cd', 'e']], ['"C:\\Program Files\\x\\x.exe" y', ['C:\\Program Files\\x\\x.exe', 'y']], ['a\\b c\\"d\\"e', ['a\\b', 'c\\d\\e']],
    ['\'a b\' c', ['\'a', 'b\'', 'c']], ['a\tb c', ['a\tb', 'c']], ['pi', ['pi']], ['', []], ['   ', []], ['ollama launch pi --model "kimi k2"', ['ollama', 'launch', 'pi', '--model', 'kimi k2']]].forEach(([line, want]) =>
    check('the line ' + JSON.stringify(line) + ' is split into ' + JSON.stringify(want), () => found(split(line).args, want) === true && split(line).open === false ? true : found(split(line), { args: want, open: false })));
  check('a double quote that is not closed is told, with what was read', () => found(split('pi "a b'), { args: ['pi', 'a b'], open: true }));
  check('a space is a space, and nothing else separates: no escape, no single quote, no tab', () => found(split('a\\ b').args, ['a\\', 'b']));

  // ---- the agents that the tool knows
  check('pi is known, and so is ollama launch pi; the first word of the line decides', () =>
    found(A.knownAgent(['pi', '--model', 'x']), { name: 'pi', via: 'pi', skip: 1 }) === true && found(A.knownAgent(['ollama', 'launch', 'pi', '--model', 'x']), { name: 'pi', via: 'ollama launch pi', skip: 3 }) === true && found(A.knownAgent(['pi']), { name: 'pi', via: 'pi', skip: 1 }));
  [['aider', ['aider', '{task}']], ['ollama launch aider', ['ollama', 'launch', 'aider']], ['ollama pi', ['ollama', 'pi']], ['ollama run pi', ['ollama', 'run', 'pi']], ['pi.cmd', ['pi.cmd']], ['PI in capitals', ['PI']], ['a path to pi', ['/usr/bin/pi']], ['nothing', []]].forEach(([what, args]) =>
    check('not known: ' + what, () => A.knownAgent(args) === null ? true : JSON.stringify(A.knownAgent(args))));

  // ---- the arguments, with the task in place
  check('pi: the tool adds what is needed to run with no screen, with file tools only and no shell, and the task is the last argument', () => found(argsOf('pi'), ['pi'].concat(PI, [TASK])));
  check('pi: what the line holds stays where it is, and the tool\'s arguments follow', () => found(argsOf('pi --model nemotron-3-super:cloud'), ['pi', '--model', 'nemotron-3-super:cloud'].concat(PI, [TASK])));
  check('ollama launch pi: the tool adds the -- that carries what comes after it to pi', () => found(argsOf('ollama launch pi --model kimi-k2.7-code:cloud'), ['ollama', 'launch', 'pi', '--model', 'kimi-k2.7-code:cloud', '--'].concat(PI, [TASK])));
  check('ollama launch pi with nothing else', () => found(argsOf('ollama launch pi'), ['ollama', 'launch', 'pi', '--'].concat(PI, [TASK])));
  check('ollama launch pi with a -- of the user: what the user wrote after it stays, and the tool\'s arguments follow', () =>
    found(argsOf('ollama launch pi --model x -- --thinking high'), ['ollama', 'launch', 'pi', '--model', 'x', '--', '--thinking', 'high'].concat(PI, [TASK])));
  check('ollama launch pi with a -- and nothing after it', () => found(argsOf('ollama launch pi --model x --'), ['ollama', 'launch', 'pi', '--model', 'x', '--'].concat(PI, [TASK])));
  [['-p', ['pi', '-p', '--no-session', '--no-context-files', '--tools', 'read,write,edit,grep,find,ls']],
    ['--no-session', ['pi', '--no-session', '-p', '--no-context-files', '--tools', 'read,write,edit,grep,find,ls']],
    ['--no-context-files', ['pi', '--no-context-files', '-p', '--no-session', '--tools', 'read,write,edit,grep,find,ls']],
    ['--tools read', ['pi', '--tools', 'read', '-p', '--no-session', '--no-context-files']],
    ['--tools=read,write', ['pi', '--tools=read,write', '-p', '--no-session', '--no-context-files']],
    ['-p --no-session --no-context-files --tools ls', ['pi', '-p', '--no-session', '--no-context-files', '--tools', 'ls']]].forEach(([flags, want]) =>
    check('a flag that the line already holds is not added again: pi ' + flags, () => found(argsOf('pi ' + flags), want.concat([TASK]))));
  check('after the -- of ollama launch pi the same holds: a flag that the user wrote there is not added again', () =>
    found(argsOf('ollama launch pi --model x -- --no-session'), ['ollama', 'launch', 'pi', '--model', 'x', '--', '--no-session', '-p', '--no-context-files', '--tools', 'read,write,edit,grep,find,ls', TASK]));
  check('before the -- the flags are ollama\'s, so the tool still adds its own after it', () =>
    found(argsOf('ollama launch pi -p'), ['ollama', 'launch', 'pi', '-p', '--'].concat(PI, [TASK])));
  check('another agent: {task} alone is the task', () => found(argsOf('aider --yes {task}'), ['aider', '--yes', TASK]));
  check('another agent: {task} inside an argument', () => found(argsOf('aider --message={task} --yes'), ['aider', '--message=' + TASK, '--yes']));
  check('another agent: a quoted part is one argument, the quotes are taken off, and the task is put in', () => found(argsOf('tool "a b" {task}'), ['tool', 'a b', TASK]));
  check('another agent: nothing is added to its arguments', () => found(argsOf('aider {task}'), ['aider', TASK]));

  // ---- how to start it: the program is found on the PATH, and on Windows a .cmd or .bat file goes through cmd.exe
  const WIN = (name) => ({ pi: 'C:\\Users\\dana\\AppData\\Roaming\\npm\\pi.cmd', ollama: 'C:\\Users\\dana\\AppData\\Local\\Programs\\Ollama\\ollama.exe', old: 'C:\\old\\old.BAT', tool: 'C:\\Program Files\\tool\\tool.exe' })[name] || null;
  const NIX = (name) => ({ pi: '/usr/local/bin/pi', ollama: '/usr/bin/ollama', odd: '/opt/odd/run.cmd' })[name] || null;
  check('Windows, a .cmd file (as pi is when npm installed it): through cmd.exe /d /s /v:off /c, every argument in double quotes, the arguments as they are', () =>
    found(A.startOfCommand(['pi', '-p', '--model', 'x y', TASK], 'win32', WIN),
      { program: 'cmd.exe', args: ['/d', '/s', '/v:off', '/c', '""C:\\Users\\dana\\AppData\\Roaming\\npm\\pi.cmd" "-p" "--model" "x y" "' + TASK + '""'], verbatim: true }));
  check('Windows, a .bat file, in capitals or not: the same way', () => { const s = A.startOfCommand(['old', 'x'], 'win32', WIN); return s.program === 'cmd.exe' && s.verbatim === true && s.args[4] === '""C:\\old\\old.BAT" "x""' ? true : JSON.stringify(s); });
  check('Windows, an .exe file: started directly, by the path that was found', () =>
    found(A.startOfCommand(['ollama', 'launch', 'pi', '--', '-p', TASK], 'win32', WIN), { program: 'C:\\Users\\dana\\AppData\\Local\\Programs\\Ollama\\ollama.exe', args: ['launch', 'pi', '--', '-p', TASK], verbatim: false }));
  check('Windows, an .exe file in a folder with a space in its name: started directly, with nothing quoted by the tool', () =>
    found(A.startOfCommand(['tool', 'a b'], 'win32', WIN), { program: 'C:\\Program Files\\tool\\tool.exe', args: ['a b'], verbatim: false }));
  check('Windows: an argument that ends in a backslash does not swallow the quote after it', () => {
    const s = A.startOfCommand(['pi', 'C:\\dir\\'], 'win32', WIN);
    return s.args[4] === '""C:\\Users\\dana\\AppData\\Roaming\\npm\\pi.cmd" "C:\\dir\\\\""' ? true : JSON.stringify(s.args[4]);
  });
  check('Windows: an empty argument stays an argument', () => A.startOfCommand(['pi', ''], 'win32', WIN).args[4] === '""C:\\Users\\dana\\AppData\\Roaming\\npm\\pi.cmd" """' ? true : JSON.stringify(A.startOfCommand(['pi', ''], 'win32', WIN).args[4]));
  check('another system: every program is started directly, by the path that was found, and no file is taken for a script of cmd.exe', () =>
    found(A.startOfCommand(['pi', '-p', TASK], 'linux', NIX), { program: '/usr/local/bin/pi', args: ['-p', TASK], verbatim: false }) === true
    && found(A.startOfCommand(['odd', 'x'], 'darwin', NIX), { program: '/opt/odd/run.cmd', args: ['x'], verbatim: false }));
  check('a program that is not on this computer is named, and nothing is started', () => found(A.startOfCommand(['nope', 'x'], 'win32', WIN), { missing: 'nope' }) === true && found(A.startOfCommand(['nope'], 'linux', NIX), { missing: 'nope' }));

  // ---- the lookup on the PATH, on both systems, with a list of files in place of a disk
  const has = (files) => { const set = new Set(files.map((f) => f.toLowerCase())); return (p) => set.has(p.toLowerCase()); };
  const onWin = has(['C:\\bin\\pi', 'C:\\bin\\pi.cmd', 'C:\\bin\\pi.ps1', 'C:\\Program Files\\Ollama\\ollama.exe', 'C:\\bin2\\pi.exe', 'C:\\bin\\run.bat', 'C:\\both\\pi.cmd', 'C:\\both\\pi.exe']);
  const WINENV = { PATH: 'C:\\nope;"C:\\Program Files\\Ollama";C:\\bin;C:\\bin2', PATHEXT: '.COM;.EXE;.BAT;.CMD' };
  check('Windows: the endings of PATHEXT, in its order; the file with no ending (a script for sh) is no program, and neither is .ps1', () => /^C:\\bin\\pi\.cmd$/i.test(A.findProgram('pi', 'win32', WINENV, onWin) || '') ? true : String(A.findProgram('pi', 'win32', WINENV, onWin)));
  check('Windows: a folder of the PATH in quotes, and an .exe', () => /^C:\\Program Files\\Ollama\\ollama\.exe$/i.test(A.findProgram('ollama', 'win32', WINENV, onWin) || '') ? true : String(A.findProgram('ollama', 'win32', WINENV, onWin)));
  check('Windows: a name that has its ending is found as it is written', () => /^C:\\bin\\pi\.cmd$/i.test(A.findProgram('pi.cmd', 'win32', WINENV, onWin) || '') && /^C:\\bin\\run\.bat$/i.test(A.findProgram('run.bat', 'win32', WINENV, onWin) || '') ? true : 'not found');
  check('Windows: the first folder of the PATH that has one wins, as the endings of PATHEXT come in their order', () => /^C:\\bin\\pi\.cmd$/i.test(A.findProgram('pi', 'win32', { PATH: 'C:\\bin;C:\\bin2', PATHEXT: '.COM;.EXE;.BAT;.CMD' }, onWin) || '') && /^C:\\bin2\\pi\.exe$/i.test(A.findProgram('pi', 'win32', { PATH: 'C:\\bin2;C:\\bin', PATHEXT: '.COM;.EXE;.BAT;.CMD' }, onWin) || '') ? true : 'wrong');
  check('Windows: in one folder the endings of PATHEXT come in their order: .exe before .cmd', () => /^C:\\both\\pi\.exe$/i.test(A.findProgram('pi', 'win32', { PATH: 'C:\\both', PATHEXT: '.COM;.EXE;.BAT;.CMD' }, onWin) || '') ? true : String(A.findProgram('pi', 'win32', { PATH: 'C:\\both', PATHEXT: '.COM;.EXE;.BAT;.CMD' }, onWin)));
  check('Windows: the variable may be called Path, and with no PATHEXT the usual endings are used', () => /^C:\\bin\\pi\.cmd$/i.test(A.findProgram('pi', 'win32', { Path: 'C:\\bin' }, onWin) || '') ? true : String(A.findProgram('pi', 'win32', { Path: 'C:\\bin' }, onWin)));
  check('Windows: a name with a folder is found only when it is a full path, as it is written', () =>
    /^C:\\bin\\pi\.cmd$/i.test(A.findProgram('C:\\bin\\pi.cmd', 'win32', WINENV, onWin) || '') && A.findProgram('bin\\pi.cmd', 'win32', WINENV, onWin) === null && A.findProgram('.\\pi.cmd', 'win32', WINENV, onWin) === null ? true : 'wrong');
  check('Windows: what is not there is null', () => A.findProgram('nothing', 'win32', WINENV, onWin) === null && A.findProgram('pi', 'win32', {}, onWin) === null);
  const onNix = has(['/usr/bin/pi', '/opt/bin/pi', '/opt/bin/pi.cmd', '/usr/bin/ollama']);
  check('another system: the folders of PATH, split by a colon, in order; no ending is added', () => A.findProgram('pi', 'linux', { PATH: '/nope:/opt/bin:/usr/bin' }, onNix) === '/opt/bin/pi' && A.findProgram('pi.cmd', 'linux', { PATH: '/opt/bin' }, onNix) === '/opt/bin/pi.cmd' ? true : String(A.findProgram('pi', 'linux', { PATH: '/nope:/opt/bin:/usr/bin' }, onNix)));
  check('another system: a full path is found as it is, and a name with a folder that is not a full path is not', () => A.findProgram('/usr/bin/ollama', 'linux', { PATH: '' }, onNix) === '/usr/bin/ollama' && A.findProgram('bin/pi', 'linux', { PATH: '/opt' }, onNix) === null && A.findProgram('./pi', 'linux', { PATH: '/opt/bin' }, onNix) === null ? true : 'wrong');
  check('another system: what is not there is null, and so is a PATH that is not there', () => A.findProgram('nothing', 'linux', { PATH: '/opt/bin' }, onNix) === null && A.findProgram('pi', 'linux', {}, onNix) === null);
});
// <<< group 2

// =====================================================================================================================
// >>> group 3: the approval of this computer (section 4)
group('3. the approval of this computer: a command line runs only when this computer approved exactly that line for exactly that folder', () => {
  // each check has a home folder of its own, in place of the .kavana of the home folder of the user
  const withHome = (fn) => { const old = process.env.KAVANA_HOME; const home = fresh('approval-home'); process.env.KAVANA_HOME = home; try { return fn(home); } finally { process.env.KAVANA_HOME = old; } };
  const L1 = 'ollama launch pi --model nemotron-3-super:cloud', L2 = 'ollama launch pi --model kimi-k2.7-code:cloud';
  const COMMANDS = [{ kind: 'builder-1', line: L1 }, { kind: 'builder-2', line: L2 }];
  const FOLDER = path.join(tmp, 'some', 'project'), OTHER = path.join(tmp, 'some', 'moved');
  const left = (home, commands, folder) => A.notApproved(commands, A.readApproved().map, folder);

  check('KAVANA_HOME names the folder in place of the .kavana of the home folder, and the file is approved.json in it', () => withHome((home) => A.agentsHome() === path.resolve(home) && A.approvedFile() === path.join(path.resolve(home), 'approved.json') ? true : A.agentsHome()));
  check('with no KAVANA_HOME the folder is .kavana in the home folder of the user (nothing is written to see this)', () => {
    const old = process.env.KAVANA_HOME; delete process.env.KAVANA_HOME;
    try { return A.agentsHome() === path.join(os.homedir(), '.kavana') ? true : A.agentsHome(); } finally { process.env.KAVANA_HOME = old; }
  });
  check('with nothing approved yet there is no file, and every line waits', () => withHome((home) => !fs.existsSync(path.join(home, 'approved.json')) && found(left(home, COMMANDS, FOLDER), COMMANDS)));
  check('the command lines of a project, in the order of the kinds', () => {
    const kinds = A.agentSettings({ agents: { checker: 'aider {task}', 'builder-2': L2, 'builder-1': L1, 'planner-4': { model: 'sonnet' } } }).kinds;
    return found(A.commandLinesOf(kinds), [{ kind: 'builder-1', line: L1 }, { kind: 'builder-2', line: L2 }, { kind: 'checker', line: 'aider {task}' }]);
  });
  check('a project with no command line has none', () => found(A.commandLinesOf(A.agentSettings({ agents: { checker: { model: 'haiku' } } }).kinds), []));
  check('approve writes the lines of the project, under the full path of its folder, into approved.json of that home folder', () => withHome((home) => {
    const r = A.approveCommandLines(FOLDER, COMMANDS.map((c) => c.line));
    const file = path.join(path.resolve(home), 'approved.json');
    return r.file === file && fs.existsSync(file) && found(JSON.parse(fs.readFileSync(file, 'utf8')), { [FOLDER]: [L1, L2] });
  }));
  check('the lines that were approved are approved, for that folder', () => withHome((home) => { A.approveCommandLines(FOLDER, [L1, L2]); return found(left(home, COMMANDS, FOLDER), []); }));
  check('a line that changed is not approved, not even by a space', () => withHome((home) => {
    A.approveCommandLines(FOLDER, [L1, L2]);
    return found(left(home, [{ kind: 'builder-1', line: L1 + ' ' }, COMMANDS[1]], FOLDER), [{ kind: 'builder-1', line: L1 + ' ' }]) === true
      && found(left(home, [{ kind: 'builder-1', line: L1.replace('nemotron', 'nemotro') }, COMMANDS[1]], FOLDER), [{ kind: 'builder-1', line: L1.replace('nemotron', 'nemotro') }]);
  }));
  check('a new line is not approved, and the lines that were are', () => withHome((home) => {
    A.approveCommandLines(FOLDER, [L1]);
    return found(left(home, COMMANDS, FOLDER), [COMMANDS[1]]);
  }));
  check('a project folder that moved is not approved: every line waits again', () => withHome((home) => { A.approveCommandLines(FOLDER, [L1, L2]); return found(left(home, COMMANDS, OTHER), COMMANDS); }));
  check('the approval of one folder is not the approval of another, and approving one leaves the other as it was', () => withHome((home) => {
    A.approveCommandLines(FOLDER, [L1, L2]); A.approveCommandLines(OTHER, ['aider {task}']);
    return found(left(home, COMMANDS, FOLDER), []) === true && found(left(home, [{ kind: 'checker', line: 'aider {task}' }], OTHER), []) === true && found(left(home, COMMANDS, OTHER), COMMANDS);
  }));
  check('to approve again is to replace: what the project does not hold any more is not approved any more', () => withHome((home) => {
    A.approveCommandLines(FOLDER, [L1, L2]); A.approveCommandLines(FOLDER, [L2]);
    return found(left(home, COMMANDS, FOLDER), [COMMANDS[0]]);
  }));
  check('the same line twice is written once', () => withHome((home) => { A.approveCommandLines(FOLDER, [L2, L2, L1]); return found(JSON.parse(fs.readFileSync(A.approvedFile(), 'utf8'))[FOLDER], [L2, L1]); }));
  check('a line is approved for the folder whatever kind holds it', () => withHome((home) => { A.approveCommandLines(FOLDER, [L1]); return found(left(home, [{ kind: 'builder-3', line: L1 }], FOLDER), []); }));
  check('a file that is not JSON is read as nothing approved, with the reason, and approving does not write over it', () => withHome((home) => {
    fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, 'approved.json'), '{ not json');
    const r = A.readApproved(); const w = A.approveCommandLines(FOLDER, [L1]);
    return typeof r.problem === 'string' && r.problem.length > 0 && Object.keys(r.map).length === 0 && typeof w.problem === 'string' && w.file === undefined && fs.readFileSync(path.join(home, 'approved.json'), 'utf8') === '{ not json' ? true : JSON.stringify([r, w]);
  }));
  check('a file of another shape is read as nothing approved too, and is not written over', () => withHome((home) => {
    fs.mkdirSync(home, { recursive: true });
    return ['[]', '{"x": 5}', '{"x": ["a", 1]}', 'null', '"text"'].every((s) => { fs.writeFileSync(path.join(home, 'approved.json'), s); const r = A.readApproved(); const w = A.approveCommandLines(FOLDER, [L1]); return typeof r.problem === 'string' && Object.keys(r.map).length === 0 && typeof w.problem === 'string' && fs.readFileSync(path.join(home, 'approved.json'), 'utf8') === s; }) ? true : 'a file was accepted or written over';
  }));
  check('a folder called constructor in the file is no prototype', () => withHome((home) => {
    fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, 'approved.json'), '{"constructor": ["x"]}');
    return found(A.notApproved([{ kind: 'builder-1', line: 'x' }], A.readApproved().map, 'toString'), [{ kind: 'builder-1', line: 'x' }]);
  }));
  check('the home folder is made when it is not there', () => withHome((home) => { fs.rmSync(home, { recursive: true, force: true }); A.approveCommandLines(FOLDER, [L1]); return fs.existsSync(path.join(home, 'approved.json')); }));
  check('no file of the writing stays behind in the home folder', () => withHome((home) => { A.approveCommandLines(FOLDER, [L1]); A.approveCommandLines(FOLDER, [L1, L2]); return found(fs.readdirSync(home), ['approved.json']); }));

  // ---- the words: the STOP of kavana next, and the sentence of kavana agents
  const APPROVE = 'node "/t/kavana.mjs" agents approve --dir "/p"', NEXT = 'node "/t/kavana.mjs" next --dir "/p"';
  check('the STOP, letter for letter', () => found(A.approvalStop(COMMANDS, APPROVE, NEXT), [
    'STOP: THIS PROJECT RUNS AGENTS BY COMMAND LINE, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.',
    '',
    'builder-1   ollama launch pi --model nemotron-3-super:cloud',
    'builder-2   ollama launch pi --model kimi-k2.7-code:cloud',
    '',
    'The tool would run each line on this computer, with the rights of the user, and hand it the brief of a unit.',
    'A line that runs a model in the cloud sends that brief to that service.',
    'Show the user these lines, word for word, and ask. Never approve them yourself. After a clear yes, run:',
    APPROVE,
    'and then:',
    NEXT]));
  check('in the STOP the kinds stand in a column of their own, whatever their names', () => {
    const lines = A.approvalStop([{ kind: 'reviewer', line: 'a {task}' }, { kind: 'planner-4', line: 'b {task}' }, { kind: 'checker', line: 'c {task}' }], APPROVE, NEXT);
    return found(lines.slice(2, 5), ['reviewer    a {task}', 'planner-4   b {task}', 'checker     c {task}']);
  });
  check('a line of the STOP is on one line, whatever the command line holds', () => { const lines = A.approvalStop([{ kind: 'builder-1', line: 'x\u2028y\tz' }], APPROVE, NEXT); return lines.length === 10 && !/[\n\u2028]/.test(lines[2]) && lines[2] === 'builder-1   x\\u2028y\\tz' ? true : JSON.stringify(lines[2]); });
  check('the sentence of kavana agents: approved', () => A.approvalSentence(true, APPROVE) === 'The command lines of this project are approved on this computer.' ? true : A.approvalSentence(true, APPROVE));
  check('the sentence of kavana agents: not approved yet, with the command', () => A.approvalSentence(false, APPROVE) === 'The command lines of this project are not approved on this computer yet. To approve them: ' + APPROVE ? true : A.approvalSentence(false, APPROVE));
});
// <<< group 3

// =====================================================================================================================
// >>> group 4: a Claude agent with a chosen model and effort: an agent of the project (section 9)
group('4. an agent of the project: its name, its text, the file, and what the tool does and does not write', () => {
  const page = (kind) => fs.readFileSync(path.join(PAGES, 'kavana-' + kind + '.md'), 'utf8');
  const kindsOf = (agents) => A.agentSettings({ kavana: '0.1', agents: agents }).kinds;
  const NEXT = 'node "/t/kavana.mjs" next --dir "/p"';
  const lineDiffs = (a, b) => { const x = a.split('\n'), y = b.split('\n'); const d = []; for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) d.push(i); return { d, same: x.length === y.length }; };
  // a project folder with the pages of the plugin in a folder of their own
  const world = () => { const project = fresh('agent-project'); const pages = fresh('agent-pages'); fs.cpSync(PAGES, pages, { recursive: true }); return { project, pages, agents: path.join(project, '.claude', 'agents') }; };
  const listing = (w) => fs.existsSync(w.agents) ? fs.readdirSync(w.agents).sort() : [];

  // ---- the name and the text
  check('the name has the kind, the model, the effort and six signs; every sign of the model outside a-z and 0-9 is a dash', () =>
    A.agentFileBase('checker', 'opus', 'low') === 'kavana-checker-opus-low' && A.agentFileBase('planner-4', 'claude-opus-4-6[1m]', 'xhigh') === 'kavana-planner-4-claude-opus-4-6-1m--xhigh' && A.agentFileBase('builder-1', 'claude-Opus.4_1', 'max') === 'kavana-builder-1-claude--pus-4-1-max' ? true : [A.agentFileBase('planner-4', 'claude-opus-4-6[1m]', 'xhigh'), A.agentFileBase('builder-1', 'claude-Opus.4_1', 'max')].join(' | '));
  KINDS.forEach((kind) => check('the agent of the project for ' + kind + ': only the name, model and effort lines of the head differ from the page, and the six signs fit', () => {
    const pg = page(kind), pa = A.projectAgent(kind, 'haiku', 'xhigh', pg);
    if (!pa || !/^kavana-.+-haiku-xhigh-[0-9a-f]{6}$/.test(pa.name) || pa.file !== pa.name + '.md' || pa.name.indexOf('kavana-' + kind + '-haiku-xhigh-') !== 0) return 'name ' + JSON.stringify(pa && pa.name);
    const df = lineDiffs(pg, pa.text);
    const x = pg.split('\n'), y = pa.text.split('\n');
    if (!df.same || df.d.length < 1 || df.d.length > 3 || !df.d.every((i) => /^(name|model|effort): /.test(y[i]) && /^(name|model|effort):/.test(x[i]))) return 'lines that differ: ' + df.d.join(',');
    if (y.indexOf('name: ' + pa.name) < 0 || y.indexOf('model: haiku') < 0 || y.indexOf('effort: xhigh') < 0) return 'the three lines are not as they should be';
    const t0 = pa.text.replace('name: ' + pa.name, 'name: kavana-' + kind + '-haiku-xhigh');
    return sha(t0).slice(0, 6) === pa.name.slice(-6) ? true : 'the six signs are ' + pa.name.slice(-6) + ' and the sha256 of the text with its name without them gives ' + sha(t0).slice(0, 6);
  }));
  check('everything after the head is the page, byte for byte', () => {
    const pg = page('builder-3'), pa = A.projectAgent('builder-3', 'opus', 'max', pg);
    const cut = (s) => s.slice(s.indexOf('\n---\n', 4) + 5);
    return cut(pa.text) === cut(pg) && cut(pg).length > 1000 ? true : 'the body differs';
  });
  check('a page that has Windows line ends keeps them, and its agent fits its name', () => {
    const pg = page('checker').replace(/\n/g, '\r\n'), pa = A.projectAgent('checker', 'opus', 'low', pg);
    return pa && pa.text.indexOf('\r\nmodel: opus\r\n') > 0 && pa.text.indexOf('\r\neffort: low\r\n') > 0 && pa.text.indexOf('\nname: ' + pa.name + '\r\n') > 0 && !/[^\r]\n/.test(pa.text) && A.fitsItsName(pa.name, pa.text) ? true : JSON.stringify(pa && pa.text.slice(0, 200));
  });
  check('the same page, model and effort give the same name; another page, model or effort gives another', () => {
    const pg = page('checker'), a = A.projectAgent('checker', 'opus', 'low', pg), b = A.projectAgent('checker', 'opus', 'low', pg);
    const names = [a, A.projectAgent('checker', 'opus', 'low', pg + 'More.\n'), A.projectAgent('checker', 'opus', 'medium', pg), A.projectAgent('checker', 'haiku', 'low', pg), A.projectAgent('reviewer', 'opus', 'low', page('reviewer'))].map((x) => x.name);
    return a.name === b.name && a.text === b.text && new Set(names).size === 5 && new Set(names.map((n) => n.slice(-6))).size === 5 ? true : names.join(' ');
  });
  check('a model with a name of its own goes into the head as it is written, and into the file name with dashes', () => {
    const pa = A.projectAgent('reviewer', 'claude-opus-4-6[1m]', 'high', page('reviewer'));
    return pa.text.split('\n').indexOf('model: claude-opus-4-6[1m]') > 0 && /^kavana-reviewer-claude-opus-4-6-1m--high-[0-9a-f]{6}$/.test(pa.name) && A.fitsItsName(pa.name, pa.text) ? true : pa.name;
  });
  check('a page that has no head, or no name, model or effort line in it, gives no agent', () => A.projectAgent('checker', 'opus', 'low', 'No head.\n') === null && A.projectAgent('checker', 'opus', 'low', '---\nname: x\nmodel: y\n---\nBody\n') === null && A.projectAgent('checker', 'opus', 'low', '---\nname: x\nmodel: y\neffort: z\nBody with no end of head\n') === null ? true : 'one was given');
  check('the lines of the body are not read as lines of the head', () => {
    const pg = '---\nname: kavana-checker\nmodel: sonnet\neffort: high\n---\nBody\nname: kept\nmodel: kept\neffort: kept\n', pa = A.projectAgent('checker', 'opus', 'low', pg);
    return pa.text.endsWith('---\nBody\nname: kept\nmodel: kept\neffort: kept\n') && pa.text.indexOf('\nmodel: opus\n') > 0 ? true : pa.text;
  });

  // ---- does a file fit its name
  check('a file that the tool wrote fits its name; a text that is changed anywhere does not', () => {
    const pa = A.projectAgent('planner-5', 'sonnet', 'medium', page('planner-5'));
    if (!A.fitsItsName(pa.name, pa.text)) return 'what the tool wrote does not fit';
    const edits = [pa.text + ' ', pa.text.slice(0, -1), pa.text.replace('model: sonnet', 'model: opus'), pa.text.replace('effort: medium', 'effort: low'), pa.text.replace('tools:', 'tools: Bash,'), pa.text.replace(/\n/, '\r\n'), pa.text.replace('You ', 'you '), pa.text.slice(0, pa.text.length - 40) + 'x' + pa.text.slice(pa.text.length - 39)];
    const bad = edits.map((e, i) => (e !== pa.text && A.fitsItsName(pa.name, e)) ? i : -1).filter((i) => i >= 0);
    return bad.length === 0 ? true : 'these still fit: ' + bad.join(',');
  });
  check('a file that was renamed, or whose name line says another name, does not fit', () => {
    const pa = A.projectAgent('checker', 'opus', 'low', page('checker')), other = pa.name.slice(0, -6) + (pa.name.slice(-6) === '000000' ? '111111' : '000000');
    return !A.fitsItsName(other, pa.text) && !A.fitsItsName(pa.name, pa.text.replace('name: ' + pa.name, 'name: ' + other)) && !A.fitsItsName(pa.name.replace('checker', 'reviewer'), pa.text) && !A.fitsItsName('checker', pa.text) && !A.fitsItsName('kavana-checker-opus-low-xyz', pa.text) && !A.fitsItsName(pa.name, 'x') && !A.fitsItsName(pa.name, '') ? true : 'one fits';
  });
  check('a page of the plugin as it is (no six signs in its name) is no agent of the project', () => !A.fitsItsName('kavana-checker', page('checker')) && !A.fitsItsName('kavana-checker-sonnet-high', page('checker')));

  // ---- the line under the agents of a step, and the words about the pages
  check('the line of a step that names an agent of the project, letter for letter', () => A.projectAgentNote('kavana-checker-opus-low-1a2b3c', 'opus', 'low') === 'kavana-checker-opus-low-1a2b3c is an agent of this project (kavana.json: opus, effort low). Start exactly this agent, and no other in its place.' ? true : A.projectAgentNote('kavana-checker-opus-low-1a2b3c', 'opus', 'low'));
  check('the pages are next to the folder of the tool: the folder agents of the plugin', () => A.agentPagesDir(path.join('/x', 'plugin', 'tool', 'kavana.mjs')) === path.join('/x', 'plugin', 'agents') ? true : A.agentPagesDir(path.join('/x', 'plugin', 'tool', 'kavana.mjs')));
  check('the words when the pages are not there, letter for letter, one line for each kind', () => found(A.pagesStop(['checker', 'builder-1'], '/x/plugin/agents'), [
    'STOP: THE PAGES OF THE AGENTS ARE NOT NEXT TO THE TOOL. Nothing was run.', '',
    'The pages of the agents are not next to the tool (/x/plugin/agents), so the tool cannot give \'checker\' the model and effort of kavana.json.',
    'The pages of the agents are not next to the tool (/x/plugin/agents), so the tool cannot give \'builder-1\' the model and effort of kavana.json.']));
  check('the STOP of a file that was changed by hand, letter for letter', () => found(A.changedStop(['.claude/agents/kavana-checker-opus-low-1a2b3c.md'], NEXT), [
    'STOP: AN AGENT FILE OF THIS PROJECT WAS CHANGED BY HAND. Nothing was run.', '',
    '.claude/agents/kavana-checker-opus-low-1a2b3c.md is not what the tool wrote there, and the tool does not write over it.',
    'Delete the file, or put it back as it was, and run again:', NEXT]));
  check('two files that were changed are both named, and the way out is said once', () => found(A.changedStop(['.claude/agents/a.md', '.claude/agents/b.md'], NEXT), [
    'STOP: AN AGENT FILE OF THIS PROJECT WAS CHANGED BY HAND. Nothing was run.', '',
    '.claude/agents/a.md is not what the tool wrote there, and the tool does not write over it.',
    '.claude/agents/b.md is not what the tool wrote there, and the tool does not write over it.',
    'Delete the file, or put it back as it was, and run again:', NEXT]));

  // ---- the files of a project
  check('an agent that is not the default is written once: the file is there, it fits its name, and the line says so', () => {
    const w = world(), kinds = kindsOf({ checker: { model: 'opus', effort: 'low' } });
    const r = A.syncAgentFiles(w.project, kinds, w.pages);
    const pa = A.projectAgent('checker', 'opus', 'low', fs.readFileSync(path.join(w.pages, 'kavana-checker.md'), 'utf8'));
    const rel = '.claude/agents/' + pa.file;
    return found(r.lines, ['written: ' + rel]) === true && fs.readFileSync(path.join(w.project, rel), 'utf8') === pa.text && found(listing(w), [pa.file]) === true
      && found(r.projects, { checker: { name: pa.name, model: 'opus', effort: 'low', file: rel } }) === true && !r.missing.length && !r.changed.length ? true : JSON.stringify(r);
  });
  check('and not again: a second time nothing is written, and the file is not touched', () => {
    const w = world(), kinds = kindsOf({ checker: { model: 'opus', effort: 'low' } });
    A.syncAgentFiles(w.project, kinds, w.pages);
    const f = path.join(w.agents, listing(w)[0]), before = fs.statSync(f).mtimeMs;
    const later = new Date(Date.now() - 100000); fs.utimesSync(f, later, later);
    const r = A.syncAgentFiles(w.project, kinds, w.pages);
    return found(r.lines, []) === true && fs.statSync(f).mtimeMs === later.getTime() && Object.keys(r.projects).join() === 'checker' ? true : JSON.stringify(r);
  });
  check('every kind that is not the default has its own file, in the order of the kinds, and the others have none', () => {
    const w = world(), kinds = kindsOf({ checker: { model: 'opus' }, reviewer: { effort: 'low' }, 'builder-2': { model: 'sonnet', effort: 'high' }, 'builder-1': 'aider {task}', 'planner-4': { model: 'opus', effort: 'medium' } });
    const r = A.syncAgentFiles(w.project, kinds, w.pages);
    return r.lines.length === 3 && r.lines.every((l) => /^written: \.claude\/agents\/kavana-[a-z0-9-]+-[0-9a-f]{6}\.md$/.test(l)) && /reviewer-opus-low-/.test(r.lines[0]) && /builder-2-sonnet-high-/.test(r.lines[1]) && /checker-opus-high-/.test(r.lines[2])
      && found(Object.keys(r.projects), ['reviewer', 'builder-2', 'checker']) === true && listing(w).length === 3 ? true : JSON.stringify(r.lines);
  });
  check('a kind whose setting equals its default writes nothing, and no folder is made', () => {
    const w = world(), r = A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'sonnet', effort: 'high' }, reviewer: { model: 'opus' }, 'planner-5': { effort: 'max' } }), w.pages);
    return found(r.lines, []) === true && found(r.projects, {}) === true && !fs.existsSync(path.join(w.project, '.claude')) ? true : JSON.stringify(r);
  });
  check('a project that writes nothing needs no page: nothing is read, written or said, whether the pages are there or not', () => {
    const w = world(), r = A.syncAgentFiles(w.project, kindsOf(undefined), path.join(w.pages, 'not-there'));
    return found(r.lines, []) === true && !r.missing.length && !r.changed.length && !fs.existsSync(path.join(w.project, '.claude')) ? true : JSON.stringify(r);
  });
  check('a file that was changed by hand is not written over: nothing is written, the file stays as it is, and the tool says which', () => {
    const w = world(), kinds = kindsOf({ checker: { model: 'opus', effort: 'low' }, reviewer: { model: 'haiku' } });
    A.syncAgentFiles(w.project, kinds, w.pages);
    const name = listing(w).find((f) => /checker/.test(f)), f = path.join(w.agents, name);
    fs.rmSync(path.join(w.agents, listing(w).find((x) => /reviewer/.test(x))));
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8') + 'A line by hand.\n');
    const mine = fs.readFileSync(f, 'utf8');
    const r = A.syncAgentFiles(w.project, kinds, w.pages);
    return found(r.changed, ['.claude/agents/' + name]) === true && found(r.lines, []) === true && fs.readFileSync(f, 'utf8') === mine && found(listing(w), [name]) ? true : JSON.stringify(r);
  });
  check('something that is not a file stands at the name of the agent file (a folder): it is not written over and not crashed on, it is said to be changed, and nothing else is written', () => {
    const w = world(), kinds = kindsOf({ checker: { model: 'opus', effort: 'low' }, reviewer: { model: 'haiku' } });
    const name = A.projectAgent('checker', 'opus', 'low', fs.readFileSync(path.join(PAGES, 'kavana-checker.md'), 'utf8')).file;
    fs.mkdirSync(path.join(w.agents, name), { recursive: true });
    const r = A.syncAgentFiles(w.project, kinds, w.pages);
    return found(r.changed, ['.claude/agents/' + name]) === true && found(r.lines, []) === true && found(listing(w), [name]) === true && fs.statSync(path.join(w.agents, name)).isDirectory() ? true : JSON.stringify(r);
  });
  check('a folder with the name of an old agent file is left alone, with no crash', () => {
    const w = world();
    fs.mkdirSync(path.join(w.agents, 'kavana-checker-opus-low-123456.md'), { recursive: true });
    const r = A.syncAgentFiles(w.project, kindsOf(undefined), w.pages);
    return found(r.lines, []) === true && found(r.changed, []) === true && fs.statSync(path.join(w.agents, 'kavana-checker-opus-low-123456.md')).isDirectory() ? true : JSON.stringify(r);
  });
  check('an old file is removed when its text fits its name, and the tool says so; the file that a kind needs now is written', () => {
    const w = world(), a = kindsOf({ checker: { model: 'opus', effort: 'low' } }), b = kindsOf({ checker: { model: 'haiku', effort: 'low' } });
    A.syncAgentFiles(w.project, a, w.pages);
    const old = listing(w)[0];
    const r = A.syncAgentFiles(w.project, b, w.pages), now = listing(w);
    return now.length === 1 && now[0] !== old && /^kavana-checker-haiku-low-[0-9a-f]{6}\.md$/.test(now[0]) && found(r.lines, ['written: .claude/agents/' + now[0], 'removed: .claude/agents/' + old]) === true ? true : JSON.stringify([r.lines, now]);
  });
  check('an old file goes too when the project says nothing any more, or says the default', () => {
    const w = world();
    A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'opus', effort: 'low' }, reviewer: { model: 'haiku' } }), w.pages);
    const both = listing(w);
    const r1 = A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'sonnet', effort: 'high' } }), w.pages);
    return found(r1.lines.slice().sort(), both.map((f) => 'removed: .claude/agents/' + f).sort()) === true && found(listing(w), []) ? true : JSON.stringify([r1.lines, listing(w)]);
  });
  check('an old file whose text does not fit its name is left alone, and is no stop: it is not needed', () => {
    const w = world();
    A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'opus', effort: 'low' } }), w.pages);
    const old = listing(w)[0], f = path.join(w.agents, old);
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('model: opus', 'model: haiku'));
    const r = A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'haiku', effort: 'low' } }), w.pages);
    return found(r.lines.length, 1) === true && /^written: /.test(r.lines[0]) && found(r.changed, []) === true && listing(w).length === 2 && listing(w).indexOf(old) >= 0 ? true : JSON.stringify([r, listing(w)]);
  });
  check('only a file named kavana-<one of the seven kinds>-...md is looked at: every other file stays', () => {
    const w = world();
    const keep = ['kavana-checker.md', 'kavana-checker-x.txt', 'kavana-checker.md.md', 'kavana-foo-opus-low-abcdef.md', 'mine.md', 'kavana-builder-opus-low-abcdef.md', 'kavana-builder-1.md', 'notes-kavana-checker-opus-low-abcdef.md'];
    keep.forEach((n) => write(w.agents, n, '---\nname: x\n---\n'));
    // a file of a kind that fits its name, made by the tool earlier, goes; one of another kind that only looks like it stays
    const pa = A.projectAgent('reviewer', 'haiku', 'low', page('reviewer')); write(w.agents, pa.file, pa.text);
    const r = A.syncAgentFiles(w.project, kindsOf(undefined), w.pages);
    return found(r.lines, ['removed: .claude/agents/' + pa.file]) === true && found(listing(w), keep.slice().sort()) ? true : JSON.stringify([r.lines, listing(w)]);
  });
  check('a file that the tool wrote for a kind that is gone from the project goes, though the pages are not there', () => {
    const w = world(); A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'opus', effort: 'low' } }), w.pages);
    const r = A.syncAgentFiles(w.project, kindsOf(undefined), path.join(w.pages, 'nowhere'));
    return r.lines.length === 1 && /^removed: /.test(r.lines[0]) && listing(w).length === 0 ? true : JSON.stringify([r.lines, listing(w)]);
  });
  check('pages that are not there, for a kind that needs one: nothing is written or removed, and the kinds are named', () => {
    const w = world(), nowhere = path.join(w.pages, 'nowhere');
    A.syncAgentFiles(w.project, kindsOf({ reviewer: { model: 'haiku' } }), w.pages);
    const before = listing(w);
    const r = A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'opus', effort: 'low' }, 'builder-3': { effort: 'low' } }), nowhere);
    return found(r.missing, ['builder-3', 'checker']) === true && found(r.lines, []) === true && found(listing(w), before) ? true : JSON.stringify(r);
  });
  check('a page that is there but has no head is the same: no agent can be made from it', () => {
    const w = world(); write(w.pages, 'kavana-checker.md', 'No head at all.\n');
    const r = A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'opus', effort: 'low' } }), w.pages);
    return found(r.missing, ['checker']) === true && !fs.existsSync(w.agents) ? true : JSON.stringify(r);
  });
  check('the folder .claude/agents is made when it is not there, and a file of it is written as the page has its line ends', () => {
    const w = world(); fs.writeFileSync(path.join(w.pages, 'kavana-checker.md'), page('checker').replace(/\n/g, '\r\n'));
    const r = A.syncAgentFiles(w.project, kindsOf({ checker: { model: 'opus', effort: 'low' } }), w.pages);
    const text = fs.readFileSync(path.join(w.project, r.projects.checker.file), 'utf8');
    return r.lines.length === 1 && text.indexOf('\r\nmodel: opus\r\n') > 0 && !/[^\r]\n/.test(text) && A.fitsItsName(r.projects.checker.name, text) ? true : JSON.stringify(r);
  });
});
// <<< group 4

// =====================================================================================================================
// >>> group 5: the table, the note about the variables of Claude Code, and the commands kavana agents and kavana agents approve
// (sections 4 and 8). The functions with no project first, then the tool as a program.
const slashed = (s) => String(s).replace(/\\/g, '/');
const toolCmd = (project, rest, toolFile) => 'node "' + slashed(fs.realpathSync(path.resolve(toolFile || tool))) + '" ' + rest + ' --dir "' + slashed(path.resolve(project)) + '"';
// a run of the tool with a home folder of its own, so that what one check approves is not seen by another
const runH = (home, project, args, extraEnv, input) => run(project, args, Object.assign({ KAVANA_HOME: home }, extraEnv || {}), input);
// the same, for a tool that stands somewhere else (the pages of the agents are next to the tool that was built for the tests)
function runTool(toolFile, project, args, extraEnv) {
  const r = spawnSync(process.execPath, [toolFile].concat(args, ['--dir', project, '--date', '2026-12-08']), { encoding: 'utf8', env: envFor(extraEnv) });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
const linesOf = (text) => text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
const bananaWith = (agents, extra) => { const p = copyProject('banana'); setAgents(p, agents, extra); return p; };
// every file of a folder, with its bytes: what a command left alone is what this holds before and after
function treeOf(p) {
  const got = {};
  const walk = (d, rel) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) { got[r + '/'] = ''; walk(path.join(d, e.name), r); } else got[r] = sha(fs.readFileSync(path.join(d, e.name)).toString('latin1'));
  });
  walk(p, '');
  return got;
}
const EXAMPLE_1 = { 'builder-1': 'ollama launch pi --model nemotron-3-super:cloud', 'builder-2': 'ollama launch pi --model kimi-k2.7-code:cloud', 'builder-3': 'ollama launch pi --model kimi-k2.7-code:cloud', checker: { model: 'sonnet', effort: 'high' } };
// the table of section 8, as the design shows it
const DESIGN_TABLE = [
  'kind        who does the work                                   from',
  'reviewer    Claude: opus, effort high                           the default',
  'builder-1   ollama launch pi --model nemotron-3-super:cloud     kavana.json',
  'builder-2   ollama launch pi --model kimi-k2.7-code:cloud       kavana.json',
  'builder-3   ollama launch pi --model kimi-k2.7-code:cloud       kavana.json',
  'planner-4   Claude: opus, effort medium                         the default',
  'planner-5   Claude: opus, effort max                            the default',
  'checker     Claude: sonnet, effort high                         kavana.json'];
const DEFAULT_TABLE = [
  'kind        who does the work                                   from',
  'reviewer    Claude: opus, effort high                           the default',
  'builder-1   Claude: haiku, effort low                           the default',
  'builder-2   Claude: haiku, effort high                          the default',
  'builder-3   Claude: sonnet, effort high                         the default',
  'planner-4   Claude: opus, effort medium                         the default',
  'planner-5   Claude: opus, effort max                            the default',
  'checker     Claude: sonnet, effort high                         the default'];
const SUBAGENT_LINE = (v) => 'FOR THE USER: CLAUDE_CODE_SUBAGENT_MODEL is set to ' + JSON.stringify(v) + ' in this session. Claude Code may run every Claude agent of this build on that model, whatever its page or kavana.json says.';

// the tool as a plugin has it: the pages of the agents stand next to the folder of the tool. Here they do not.
const lonely = path.join(fresh('lonely'), 'plugin', 'tool', 'kavana.mjs'); fs.mkdirSync(path.dirname(lonely), { recursive: true }); fs.copyFileSync(tool, lonely);
const lonelyPages = slashed(path.join(path.dirname(fs.realpathSync(path.resolve(lonely))), '..', 'agents'));

group('5. the table of kavana agents, kavana agents approve, and the words about the variables of Claude Code', () => {
  // ---- the functions with no project
  check('the table of the example of section 8, letter for letter', () => found(A.agentsTable(A.agentSettings({ agents: EXAMPLE_1 }).kinds), DESIGN_TABLE));
  check('with nothing written every kind is the default, and the columns stand where they stand in the design', () => found(A.agentsTable(A.agentSettings({}).kinds), DEFAULT_TABLE));
  check('a line that is longer than the column makes the column wider: five signs after the longest, and no other line moves', () => {
    const long = 'ollama launch pi --model kimi-k2.7-code:cloud --thinking high --provider somewhere-far-away', t = A.agentsTable(A.agentSettings({ agents: { checker: long } }).kinds);
    const width = (long.length + 5);
    return t.every((l) => l.length >= 12 + width) && t[0] === 'kind        ' + 'who does the work'.padEnd(width) + 'from' && t[7] === 'checker     ' + long.padEnd(width) + 'kavana.json' && t[1] === 'reviewer    ' + 'Claude: opus, effort high'.padEnd(width) + 'the default' ? true : JSON.stringify(t);
  });
  check('the table is made of the kinds in their order, and a Claude agent of the project reads like any other', () => {
    const t = A.agentsTable(A.agentSettings({ agents: { 'builder-2': { model: 'claude-opus-4-6[1m]', effort: 'xhigh' } } }).kinds);
    return t.length === 8 && t[3] === 'builder-2   ' + 'Claude: claude-opus-4-6[1m], effort xhigh'.padEnd(52) + 'kavana.json' ? true : JSON.stringify(t[3]);
  });
  check('a command line that holds a sign that ends a line does not break the table', () => {
    const t = A.agentsTable(A.agentSettings({ agents: { 'builder-1': 'tool\u2028x {task}' } }).kinds);
    return t.length === 8 && t.every((l) => !/[\u2028\n]/.test(l)) && /^builder-1   tool\\u2028x \{task\} +kavana\.json$/.test(t[2]) ? true : JSON.stringify(t[2]);
  });
  check('the line about CLAUDE_CODE_SUBAGENT_MODEL, letter for letter, with the value as the line about the effort level shows it', () =>
    A.subagentNote('opus') === SUBAGENT_LINE('opus') && A.subagentNote('claude-opus-4-6[1m]') === SUBAGENT_LINE('claude-opus-4-6[1m]') ? true : A.subagentNote('opus'));
  check('no line when the variable is not set, or is empty, or holds only spaces', () => A.subagentNote(undefined) === null && A.subagentNote('') === null && A.subagentNote('  ') === null && A.subagentNote(null) === null);
  check('the value stands on one line, whatever it holds', () => { const s = A.subagentNote('a\nb'); return s !== null && s.indexOf('\n') < 0 ? true : JSON.stringify(s); });
  check('the STOP of kavana next for a setting that is wrong, letter for letter', () => found(A.faultsStop([MSG.model('gpt', 'checker'), MSG.minutes], 'node "/t/kavana.mjs" next --dir "/p"'), [
    'STOP: kavana.json IS WRONG ABOUT THE AGENTS. Nothing was run.', '',
    MSG.model('gpt', 'checker'), MSG.minutes, '',
    'Tell the user what is wrong. Do not change kavana.json yourself: the user decides. When it is put right, run:',
    'node "/t/kavana.mjs" next --dir "/p"']));

  // ---- help and options
  const probe = copyProject('banana');
  check('kavana help lists agents and agents approve, right after next, and the lines are in the help as data too', () => {
    const L = linesOf(run(probe, ['help']).out), i = L.findIndex((l) => /^ {2}next \[--ok \| --failed \| --not-run "<what, and why>" \| --retry \| --go-on\] /.test(l));
    if (i < 0) return 'there is no line of next';
    if (!/^ {2}agents {30}\S/.test(L[i + 1]) || !/^ {2}agents approve {22}\S/.test(L[i + 2])) return JSON.stringify(L.slice(i, i + 4));
    const data = JSON.parse(run(probe, ['help', '--json']).out), j = data.findIndex((c) => c.usage === 'agents');
    return j > 0 && data[j - 1].usage.indexOf('next') === 0 && data[j + 1].usage === 'agents approve' && data.slice(j, j + 2).every((c) => c.does.length > 20 && c.does.length < 200 && c.does.indexOf('--') < 0) && L[i + 1].endsWith(data[j].does) && L[i + 2].endsWith(data[j + 1].does) ? true : JSON.stringify(data.slice(j - 1, j + 3));
  });
  check('an option that agents does not know is refused, with the usage of both lines', () => {
    const r = run(probe, ['agents', '--bogus']);
    return r.code === 1 && r.out === '' && /^kavana: unknown option --bogus for {2}kavana agents\. Nothing was done\.\nusage:\n {2}kavana agents {3}\S[^\n]*\n {2}kavana agents approve {3}\S[^\n]*\n {2}every command also takes {2}--dir <project folder>\n$/.test(r.err) ? true : JSON.stringify(r);
  });
  check('an option that agents approve does not know is refused, with its own usage', () => {
    const r = run(probe, ['agents', 'approve', '--bogus']);
    return r.code === 1 && r.out === '' && /^kavana: unknown option --bogus for {2}kavana agents approve\. Nothing was done\.\nusage:\n {2}kavana agents approve {3}\S[^\n]*\n {2}every command also takes {2}--dir <project folder>\n$/.test(r.err) ? true : JSON.stringify(r);
  });
  check('agents takes no other word than approve, and approve takes none: the usage, and nothing is done', () => {
    const before = treeOf(probe), home = fresh('home');
    const rs = [['agents', 'frobnicate'], ['agents', 'approve', 'now'], ['agents', 'list', 'approve']].map((a) => runH(home, probe, a));
    return rs.every((r) => r.code === 1 && r.out === '' && /^kavana: usage: kavana agents {3}\|   kavana agents approve\n$/.test(r.err)) && same(treeOf(probe), before) && !fs.existsSync(path.join(home, 'approved.json')) ? true : JSON.stringify(rs);
  });

  // ---- kavana agents, with nothing written: the table of defaults, and nothing else
  check('a project with nothing about agents: the table of the defaults, and nothing is written anywhere', () => {
    const p = copyProject('banana'), home = fresh('home'), before = treeOf(p);
    const r = runH(home, p, ['agents']);
    return r.code === 0 && r.err === '' && found(linesOf(r.out), DEFAULT_TABLE) === true && same(treeOf(p), before) && !fs.existsSync(path.join(home, 'approved.json')) ? true : JSON.stringify(r);
  });
  check('"agentMinutes" alone is no agent: the same table', () => { const r = runH(fresh('home'), bananaWith(undefined, { agentMinutes: 12 }), ['agents']); return r.code === 0 && found(linesOf(r.out), DEFAULT_TABLE); });
  check('an object that equals the default of its kind is shown as the agent of the plugin, from kavana.json, and writes no file', () => {
    const p = bananaWith({ checker: { model: 'sonnet', effort: 'high' }, reviewer: { effort: 'high' } }), r = runH(fresh('home'), p, ['agents']);
    const want = DEFAULT_TABLE.slice(); want[1] = want[1].replace('the default', 'kavana.json'); want[7] = want[7].replace('the default', 'kavana.json');
    return r.code === 0 && found(linesOf(r.out), want) === true && !fs.existsSync(path.join(p, '.claude', 'agents')) ? true : JSON.stringify(r);
  });

  // ---- the example of section 1: the table of section 8, and the approval
  const ex = bananaWith(EXAMPLE_1), exHome = fresh('home');
  const exFolder = slashed(fs.realpathSync.native(ex));
  const approveWord = toolCmd(ex, 'agents approve');
  check('before the lines are approved: the table, and the sentence with the command that approves', () => {
    const r = runH(exHome, ex, ['agents']);
    return r.code === 0 && r.err === '' && found(linesOf(r.out), DESIGN_TABLE.concat(['', 'The command lines of this project are not approved on this computer yet. To approve them: ' + approveWord]));
  });
  check('kavana agents approve says which lines it approved, for which folder, and writes approved.json of the home folder', () => {
    const r = runH(exHome, ex, ['agents', 'approve']);
    if (r.code !== 0 || r.err !== '') return JSON.stringify(r);
    const file = path.join(exHome, 'approved.json');
    return found(linesOf(r.out), ['Approved on this computer, for the project folder ' + exFolder + ':', '',
      'builder-1   ollama launch pi --model nemotron-3-super:cloud', 'builder-2   ollama launch pi --model kimi-k2.7-code:cloud', 'builder-3   ollama launch pi --model kimi-k2.7-code:cloud']) === true
      && found(JSON.parse(fs.readFileSync(file, 'utf8')), { [fs.realpathSync.native(ex)]: ['ollama launch pi --model nemotron-3-super:cloud', 'ollama launch pi --model kimi-k2.7-code:cloud'] });
  });
  check('after it: the table of the design, letter for letter, and the sentence that the lines are approved', () => {
    const r = runH(exHome, ex, ['agents']);
    return r.code === 0 && r.err === '' && found(linesOf(r.out), DESIGN_TABLE.concat(['', 'The command lines of this project are approved on this computer.']));
  });
  check('a line that was changed is not approved any more, and one more line is not approved either; put back, it is approved again', () => {
    const h = fresh('home'), p = bananaWith(EXAMPLE_1);
    runH(h, p, ['agents', 'approve']);
    const sentence = 'The command lines of this project are not approved on this computer yet. To approve them: ' + toolCmd(p, 'agents approve');
    setAgents(p, Object.assign({}, EXAMPLE_1, { 'builder-1': EXAMPLE_1['builder-1'] + ' ' }));
    const changed = runH(h, p, ['agents']);
    setAgents(p, Object.assign({}, EXAMPLE_1, { 'planner-5': 'aider {task}' }));
    const more = runH(h, p, ['agents']);
    setAgents(p, EXAMPLE_1);
    const back = runH(h, p, ['agents']);
    return linesOf(changed.out).pop() === sentence && linesOf(more.out).pop() === sentence && linesOf(back.out).pop() === 'The command lines of this project are approved on this computer.' ? true : JSON.stringify([changed.out.slice(-160), more.out.slice(-160), back.out.slice(-100)]);
  });
  check('another folder is not approved, though its kavana.json is the same word for word; approving it leaves the first one as it was', () => {
    const h = fresh('home'), a = bananaWith(EXAMPLE_1), b = bananaWith(EXAMPLE_1);
    runH(h, a, ['agents', 'approve']);
    const rb = runH(h, b, ['agents']), ra = runH(h, a, ['agents']);
    const saidB = linesOf(rb.out).pop(), saidA = linesOf(ra.out).pop();
    runH(h, b, ['agents', 'approve']);
    const both = JSON.parse(fs.readFileSync(path.join(h, 'approved.json'), 'utf8'));
    return /not approved on this computer yet/.test(saidB) && /are approved on this computer\.$/.test(saidA) && same(Object.keys(both).sort(), [fs.realpathSync.native(a), fs.realpathSync.native(b)].sort()) && /are approved on this computer\.$/.test(linesOf(runH(h, a, ['agents']).out).pop()) ? true : JSON.stringify([saidA, saidB, Object.keys(both)]);
  });
  check('the approval of another home folder is no approval: it is the home folder of this run that counts', () => {
    const r = runH(fresh('other-home'), ex, ['agents']);
    return /not approved on this computer yet/.test(linesOf(r.out).pop()) ? true : r.out.slice(-200);
  });
  check('a project with only Claude agents has no sentence about approval: the table ends the output', () => {
    const r = runH(fresh('home'), bananaWith({ checker: { model: 'opus', effort: 'low' } }), ['agents']);
    return r.code === 0 && linesOf(r.out).length === 10 && /^written: /.test(r.out) && !/approved/.test(r.out) ? true : r.out;
  });
  check('approve with no command line in the project says so, and writes nothing', () => {
    const h = fresh('home'), p = bananaWith({ checker: { model: 'opus', effort: 'low' } }), plain = copyProject('banana');
    const rs = [runH(h, p, ['agents', 'approve']), runH(h, plain, ['agents', 'approve'])];
    return rs.every((r) => r.code === 0 && r.err === '' && r.out === 'This project has no command line to approve: no kind of agent in kavana.json runs by a command line. Nothing was written.\n') && !fs.existsSync(path.join(h, 'approved.json')) ? true : JSON.stringify(rs);
  });
  check('a setting that is wrong approves nothing: the faults are printed, and nothing is written', () => {
    const h = fresh('home'), p = bananaWith({ 'builder-1': 'pi | tee x', 'builder-2': 'pi' }), r = runH(h, p, ['agents', 'approve']);
    return r.code === 1 && found(linesOf(r.out), [MSG.sign('builder-1', '|')]) === true && !fs.existsSync(path.join(h, 'approved.json')) ? true : JSON.stringify(r);
  });
  check('an approved.json that cannot be used is not written over: one line, the file as it was, and nothing is approved', () => {
    const h = fresh('home'), p = bananaWith(EXAMPLE_1); fs.mkdirSync(h, { recursive: true }); fs.writeFileSync(path.join(h, 'approved.json'), '{ nope');
    const r = runH(h, p, ['agents', 'approve']), t = runH(h, p, ['agents']);
    return r.code === 1 && r.out === '' && /^kavana: .*approved\.json cannot be used \(it is not valid JSON\), and the tool does not write over it\. Delete the file, or put it right, and run the command again\. Nothing was approved\.\n$/.test(r.err.replace(/\\/g, '/'))
      && fs.readFileSync(path.join(h, 'approved.json'), 'utf8') === '{ nope' && /not approved on this computer yet/.test(linesOf(t.out).pop()) ? true : JSON.stringify([r, t.out.slice(-120)]);
  });

  // ---- the variables of Claude Code, in kavana agents
  check('when CLAUDE_CODE_EFFORT_LEVEL is set, kavana agents says what the steps of kavana next say, in the same words', () => {
    const p = copyProject('banana'), h = fresh('home'), env = { CLAUDE_CODE_EFFORT_LEVEL: 'high' };
    const a = runH(h, p, ['agents'], env), n = runH(h, p, ['next'], env);
    const line = linesOf(n.out).find((l) => l.indexOf('FOR THE USER: CLAUDE_CODE_EFFORT_LEVEL') === 0);
    return !!line && found(linesOf(a.out), DEFAULT_TABLE.concat(['', line])) === true ? true : JSON.stringify(a.out.slice(-300));
  });
  check('when CLAUDE_CODE_SUBAGENT_MODEL is set, kavana agents says so, letter for letter, under the table', () => {
    const a = runH(fresh('home'), copyProject('banana'), ['agents'], { CLAUDE_CODE_SUBAGENT_MODEL: 'opus' });
    return found(linesOf(a.out), DEFAULT_TABLE.concat(['', SUBAGENT_LINE('opus')]));
  });
  check('when both are set: the effort level first, then the model of the agents; and after the sentence about approval', () => {
    const q = bananaWith(EXAMPLE_1), h = fresh('home'), env = { CLAUDE_CODE_EFFORT_LEVEL: 'low', CLAUDE_CODE_SUBAGENT_MODEL: 'haiku' };
    runH(h, q, ['agents', 'approve']);
    const a = linesOf(runH(h, q, ['agents'], env).out), i = a.indexOf('The command lines of this project are approved on this computer.');
    return i === 9 && a[10] === '' && a[11].indexOf('FOR THE USER: CLAUDE_CODE_EFFORT_LEVEL is set to "low"') === 0 && a[12] === SUBAGENT_LINE('haiku') && a.length === 13 ? true : JSON.stringify(a.slice(8));
  });
  check('a variable that is empty says nothing', () => {
    const a = runH(fresh('home'), copyProject('banana'), ['agents'], { CLAUDE_CODE_SUBAGENT_MODEL: '', CLAUDE_CODE_EFFORT_LEVEL: '' });
    return found(linesOf(a.out), DEFAULT_TABLE);
  });

  // ---- a setting that is wrong: the faults stand in place of the table
  check('a setting that is wrong: its messages stand in place of the table, one line each, exit 1, nothing is written', () => {
    const p = bananaWith({ checker: { model: 'gpt' }, 'builder-9': 'pi' }, { agentMinutes: 99 }), before = treeOf(p);
    const r = runH(fresh('home'), p, ['agents']);
    return r.code === 1 && r.err === '' && found(linesOf(r.out), [MSG.model('gpt', 'checker'), MSG.noKind('builder-9'), MSG.minutes]) === true && same(treeOf(p), before) ? true : JSON.stringify(r);
  });

  // ---- the files of the agents of the project, before the table
  check('kavana agents writes the file of an agent of the project before its table, and says so', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' } }), h = fresh('home');
    const page = fs.readFileSync(path.join(TOOL_PAGES, 'kavana-checker.md'), 'utf8'), pa = A.projectAgent('checker', 'opus', 'low', page);
    const r = runH(h, p, ['agents']), file = path.join(p, '.claude', 'agents', pa.file);
    const want = DEFAULT_TABLE.slice(); want[7] = 'checker     ' + 'Claude: opus, effort low'.padEnd(52) + 'kavana.json';
    return r.code === 0 && found(linesOf(r.out), ['written: .claude/agents/' + pa.file, ''].concat(want)) === true && fs.readFileSync(file, 'utf8') === pa.text ? true : JSON.stringify(r);
  });
  check('and not again: the second time there is only the table', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' } }), h = fresh('home');
    runH(h, p, ['agents']);
    const r = runH(h, p, ['agents']);
    return r.code === 0 && linesOf(r.out).length === 8 && r.out.indexOf('written:') < 0 ? true : r.out;
  });
  check('a file that was changed by hand: the words of section 9 stand in place of the table, the file stays, exit 1', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' } }), h = fresh('home');
    runH(h, p, ['agents']);
    const name = fs.readdirSync(path.join(p, '.claude', 'agents'))[0], f = path.join(p, '.claude', 'agents', name);
    fs.appendFileSync(f, '\nBy hand.\n');
    const mine = fs.readFileSync(f, 'utf8'), r = runH(h, p, ['agents']);
    return r.code === 1 && found(linesOf(r.out), A.changedStop(['.claude/agents/' + name], toolCmd(p, 'agents'))) === true && fs.readFileSync(f, 'utf8') === mine ? true : JSON.stringify(r);
  });
  check('pages that are not next to the tool: a kind that needs one is named in place of the table, and nothing is written', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, 'builder-3': { effort: 'low' } }), before = treeOf(p);
    const r = runTool(lonely, p, ['agents']);
    return r.code === 1 && found(linesOf(r.out), ['builder-3', 'checker'].map((k) => 'The pages of the agents are not next to the tool (' + lonelyPages + '), so the tool cannot give \'' + k + '\' the model and effort of kavana.json.')) === true && same(treeOf(p), before) ? true : JSON.stringify(r);
  });
  check('and where no kind needs a page the tool does not look for one', () => { const r = runTool(lonely, bananaWith({ checker: { model: 'sonnet' } }), ['agents']), want = DEFAULT_TABLE.slice(); want[7] = want[7].replace('the default', 'kavana.json'); return r.code === 0 && found(linesOf(r.out), want); });
});
// <<< group 5

// =====================================================================================================================
// >>> group 6: kavana check and kavana next: the faults of the setting, the files of the agents of the project, the approval of
// this computer, and the steps that name the agent of the project (sections 2, 4, 8 and 9)
group('6. kavana check and kavana next: the faults, the files of the agents of the project, the approval, and the steps', () => {
  const pageOf = (kind) => fs.readFileSync(path.join(TOOL_PAGES, 'kavana-' + kind + '.md'), 'utf8');
  const made = (kind, model, effort) => A.projectAgent(kind, model, effort, pageOf(kind));
  const norm = (text, project) => text.split(slashed(path.resolve(project))).join('<P>');
  const NOTE_OF = (a) => a.name + ' is an agent of this project (kavana.json: ' + a.model + ', effort ' + a.effort + '). Start exactly this agent, and no other in its place.';
  const L1 = 'ollama launch pi --model nemotron-3-super:cloud', L2 = 'ollama launch pi --model kimi-k2.7-code:cloud';
  const TWO_LINES = { 'builder-1': L1, 'builder-2': L2 };

  // ---- kavana check: the faults of the setting above everything else it prints, and the exit code of an error
  const clean = run(copyProject('banana'), ['check']);
  check('a project with nothing about agents is checked as before: exit 0, and the last line counts the units', () => clean.code === 0 && /^6 units · 0 errors · 0 warnings · 0 waiting for review$/.test(linesOf(clean.out).pop()) && clean.err === '' ? true : JSON.stringify(clean));
  const SIGNS = [['a pipe', 'pi | tee x', '|'], ['an ampersand', 'pi & dir', '&'], ['a semicolon', 'pi; dir', ';'], ['a less-than sign', 'pi < in.txt', '<'], ['a greater-than sign', 'pi > out.txt', '>'], ['a backtick', 'pi `x`', '`'],
    ['a caret', 'pi ^x', '^'], ['a percent sign', 'pi %PATH%', '%'], ['$(', 'pi $(x)', '$('], ['a line break', 'pi\nx', '\\n']];
  const CASES = [
    ['"agents" is a list', [], null, [MSG.list]],
    ['a key that is not a kind', { 'builder-9': 'pi' }, null, [MSG.noKind('builder-9')]],
    ['a value that is neither', { checker: 5 }, null, [MSG.neither('checker')]],
    ['an object with neither key', { checker: {} }, null, [MSG.takes('checker')]],
    ['an object with another key', { checker: { speed: 1 } }, null, [MSG.takes('checker')]],
    ['a model that is not one', { checker: { model: 'gpt' } }, null, [MSG.model('gpt', 'checker')]],
    ['an effort that is not one', { checker: { effort: 'huge' } }, null, [MSG.effort('huge', 'checker')]],
    ['an empty command line', { 'builder-1': '' }, null, [MSG.empty('builder-1')]],
    ['a quote that is not closed', { 'builder-1': 'pi --model "kimi k2' }, null, [MSG.quote('builder-1')]],
    ['an agent that the tool does not know', { 'builder-2': 'aider --yes' }, null, [MSG.unknown('aider', 'builder-2')]],
    ['{task} twice', { 'builder-2': 'aider {task} {task}' }, null, [MSG.twice('builder-2')]],
    ['{task} in the line of pi', { 'builder-2': 'pi {task}' }, null, [MSG.known('builder-2')]],
    ['"agentMinutes" 0', undefined, { agentMinutes: 0 }, [MSG.minutes]],
    ['"agentMinutes" a text', undefined, { agentMinutes: '5' }, [MSG.minutes]],
    ['three faults, in the order of the file', { checker: 7, 'builder-9': 'pi' }, { agentMinutes: 99 }, [MSG.neither('checker'), MSG.noKind('builder-9'), MSG.minutes]]
  ].concat(SIGNS.map(([what, line, shown]) => ['a command line with ' + what, { 'builder-1': line }, null, [MSG.sign('builder-1', shown)]]));
  CASES.forEach(([what, agents, extra, msgs]) => check('kavana check, from a real kavana.json, ' + what + ': the message above the rest, exit 1', () => {
    const r = runH(fresh('home'), bananaWith(agents, extra), ['check']);
    return r.code === 1 && r.err === '' ? found(linesOf(r.out), msgs.concat(linesOf(clean.out))) : 'exit ' + r.code + '; ' + JSON.stringify((r.err + r.out).slice(0, 240));
  }));
  check('kavana check --json keeps its output as it was: the messages go to the error output, and the exit code is 1', () => {
    const asJson = run(copyProject('banana'), ['check', '--json']), r = runH(fresh('home'), bananaWith({ checker: { model: 'gpt' } }, { agentMinutes: 0 }), ['check', '--json']);
    return r.code === 1 && r.out === asJson.out && JSON.parse(r.out) !== null && found(linesOf(r.err), [MSG.model('gpt', 'checker'), MSG.minutes]) === true ? true : JSON.stringify([r.code, r.out.slice(0, 80), r.err]);
  });
  check('a setting that is in order has no effect on kavana check', () => {
    const r = runH(fresh('home'), bananaWith(Object.assign({ checker: { model: 'opus', effort: 'low' } }, TWO_LINES), { agentMinutes: 7 }), ['check']);
    return r.code === 0 && r.out === clean.out && r.err === '' ? true : JSON.stringify(r);
  });

  // ---- kavana next: what it does before its first step, in this order
  check('a setting that is wrong: the STOP of section 2, letter for letter, and nothing else is done', () => {
    const p = bananaWith({ checker: { model: 'gpt' } }, { agentMinutes: 99 }), before = treeOf(p), h = fresh('home');
    const r = runH(h, p, ['next']);
    return r.code === 0 && r.err === '' && found(linesOf(r.out), ['STOP: kavana.json IS WRONG ABOUT THE AGENTS. Nothing was run.', '', MSG.model('gpt', 'checker'), MSG.minutes, '',
      'Tell the user what is wrong. Do not change kavana.json yourself: the user decides. When it is put right, run:', toolCmd(p, 'next')]) === true && same(treeOf(p), before) && !fs.existsSync(path.join(h, 'approved.json')) ? true : JSON.stringify(r);
  });
  check('it comes before everything: before the errors of the source, the files of the agents and the approval', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, 'builder-1': L1, 'builder-9': 'pi' }); fs.writeFileSync(path.join(p, 'src', 'banana.kav'), fs.readFileSync(path.join(p, 'src', 'banana.kav'), 'utf8').replace('return banana', 'return bananna'));
    const before = treeOf(p), r = runH(fresh('home'), p, ['next']);
    return r.code === 0 && linesOf(r.out)[0] === 'STOP: kavana.json IS WRONG ABOUT THE AGENTS. Nothing was run.' && linesOf(r.out)[2] === MSG.noKind('builder-9') && r.out.indexOf('K110') < 0 && r.out.indexOf('written:') < 0 && same(treeOf(p), before) ? true : r.out.slice(0, 300);
  });
  check('the project of the example of section 4: the STOP for lines that this computer has not approved, letter for letter, and nothing else is done', () => {
    const p = bananaWith(TWO_LINES), before = treeOf(p), h = fresh('home');
    const r = runH(h, p, ['next']);
    return r.code === 0 && r.err === '' && found(linesOf(r.out), [
      'STOP: THIS PROJECT RUNS AGENTS BY COMMAND LINE, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.', '',
      'builder-1   ollama launch pi --model nemotron-3-super:cloud', 'builder-2   ollama launch pi --model kimi-k2.7-code:cloud', '',
      'The tool would run each line on this computer, with the rights of the user, and hand it the brief of a unit.',
      'A line that runs a model in the cloud sends that brief to that service.',
      'Show the user these lines, word for word, and ask. Never approve them yourself. After a clear yes, run:',
      toolCmd(p, 'agents approve'), 'and then:', toolCmd(p, 'next')]) === true && same(treeOf(p), before) && !fs.existsSync(path.join(h, 'approved.json')) ? true : JSON.stringify(r);
  });
  check('every command line of the project is in the STOP, in the order of the kinds, and a line that was approved before is in it too while another is not', () => {
    const p = bananaWith({ checker: 'aider {task}', 'builder-3': L2, 'builder-1': L1 }), h = fresh('home');
    runH(h, p, ['agents', 'approve']);
    setAgents(p, { checker: 'aider {task}', 'builder-3': L2, 'builder-1': L1, 'planner-4': 'aider --other {task}' });
    const r = linesOf(runH(h, p, ['next']).out);
    return found(r.slice(2, 6), ['builder-1   ' + L1, 'builder-3   ' + L2, 'planner-4   aider --other {task}', 'checker     aider {task}']);
  });
  check('a line that was approved, then changed, is not approved: the STOP again; the folder moved: the STOP again; another home folder: the STOP again', () => {
    const h = fresh('home'), p = bananaWith(TWO_LINES);
    runH(h, p, ['agents', 'approve']);
    const stops = (r) => r.code === 0 && r.out.indexOf('STOP: THIS PROJECT RUNS AGENTS BY COMMAND LINE, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.\n') === 0;
    setAgents(p, { 'builder-1': L1 + ' --thinking high', 'builder-2': L2 });
    const changed = runH(h, p, ['next']);
    setAgents(p, TWO_LINES);
    const moved = path.join(tmp, 'moved-' + Math.random().toString(36).slice(2, 7)); fs.cpSync(p, moved, { recursive: true });
    const other = runH(fresh('other-home'), p, ['next']), elsewhere = runH(h, moved, ['next']);
    return stops(changed) && stops(other) && stops(elsewhere) ? true : JSON.stringify([changed.out.slice(0, 90), other.out.slice(0, 90), elsewhere.out.slice(0, 90)]);
  });
  // PART 2 REPLACES THIS: the run of a command line is not built yet, so a project whose command lines are approved stops here, with one line.
  check('PART 2 REPLACES THIS: with the lines approved, kavana next stops with one line that says that the run of a command line is not built yet', () => {
    const h = fresh('home'), p = bananaWith(TWO_LINES);
    runH(h, p, ['agents', 'approve']);
    const before = treeOf(p), r = runH(h, p, ['next']);
    return r.code === 0 && r.err === '' && r.out === 'STOP: THE RUN OF A COMMAND LINE IS NOT BUILT YET.\n' && same(treeOf(p), before) ? true : JSON.stringify(r);
  });

  // ---- the files of the agents of the project: written before the first step, once
  check('kavana next writes the file of each agent of the project before the first step, says so, and does not write it again', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, reviewer: { model: 'haiku' } }), h = fresh('home');
    const rv = made('reviewer', 'haiku', 'high'), ck = made('checker', 'opus', 'low');
    const r1 = runH(h, p, ['next']), r2 = runH(h, p, ['next']);
    const want = ['written: .claude/agents/' + rv.file, 'written: .claude/agents/' + ck.file, ''];
    return found(linesOf(r1.out).slice(0, 4), want.concat([linesOf(r1.out)[3]])) === true && /^STEP: REVIEW/.test(linesOf(r1.out)[3]) && r2.out.indexOf('written:') < 0 && /^STEP: REVIEW/.test(r2.out)
      && fs.readFileSync(path.join(p, '.claude', 'agents', rv.file), 'utf8') === rv.text && fs.readFileSync(path.join(p, '.claude', 'agents', ck.file), 'utf8') === ck.text && found(fs.readdirSync(path.join(p, '.claude', 'agents')).sort(), [ck.file, rv.file].sort()) === true ? true : r1.out.slice(0, 300);
  });
  check('a kind whose setting equals its default writes nothing, and no folder .claude/agents is made', () => {
    const p = bananaWith({ checker: { model: 'sonnet', effort: 'high' }, reviewer: { model: 'opus' } }), r = runH(fresh('home'), p, ['next']);
    return /^STEP: REVIEW/.test(r.out) && !fs.existsSync(path.join(p, '.claude', 'agents')) ? true : r.out.slice(0, 200);
  });
  check('a file that was written for a setting that is gone is removed, and the tool says so', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, reviewer: { model: 'haiku' } }), h = fresh('home');
    const rv = made('reviewer', 'haiku', 'high'), ck = made('checker', 'opus', 'low');
    runH(h, p, ['next']);
    setAgents(p, undefined);
    const r = linesOf(runH(h, p, ['next']).out);
    return found(r.slice(0, 3), ['removed: .claude/agents/' + ck.file, 'removed: .claude/agents/' + rv.file, '']) === true && /^STEP: REVIEW/.test(r[3]) && found(fs.readdirSync(path.join(p, '.claude', 'agents')), []) === true ? true : r.slice(0, 5).join(' | ');
  });
  check('a file that was changed by hand: the STOP of section 9, letter for letter; the file stays, nothing is run, and it is the same STOP the next time', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' } }), h = fresh('home');
    runH(h, p, ['next']);
    const ck = made('checker', 'opus', 'low'), f = path.join(p, '.claude', 'agents', ck.file);
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('Read', 'Reed'));
    const mine = fs.readFileSync(f, 'utf8'), before = treeOf(p);
    const r = runH(h, p, ['next']), again = runH(h, p, ['next']);
    return r.code === 0 && found(linesOf(r.out), [
      'STOP: AN AGENT FILE OF THIS PROJECT WAS CHANGED BY HAND. Nothing was run.', '',
      '.claude/agents/' + ck.file + ' is not what the tool wrote there, and the tool does not write over it.',
      'Delete the file, or put it back as it was, and run again:', toolCmd(p, 'next')]) === true && again.out === r.out && fs.readFileSync(f, 'utf8') === mine && same(treeOf(p), before) ? true : JSON.stringify(r);
  });
  check('and when the file is deleted, the tool writes it again and goes on', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' } }), h = fresh('home');
    runH(h, p, ['next']);
    const ck = made('checker', 'opus', 'low'), f = path.join(p, '.claude', 'agents', ck.file);
    fs.appendFileSync(f, 'x'); fs.rmSync(f);
    const r = linesOf(runH(h, p, ['next']).out);
    return r[0] === 'written: .claude/agents/' + ck.file && r[1] === '' && /^STEP: REVIEW/.test(r[2]) ? true : r.slice(0, 4).join(' | ');
  });
  check('the order: a file that was changed by hand comes before the approval of command lines', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, 'builder-1': L1 }), h = fresh('home');
    runH(h, p, ['next']);   // writes the file, and stops for the approval
    const ck = made('checker', 'opus', 'low'), f = path.join(p, '.claude', 'agents', ck.file);
    fs.appendFileSync(f, 'By hand.\n');
    const r = linesOf(runH(h, p, ['next']).out);
    return r[0] === 'STOP: AN AGENT FILE OF THIS PROJECT WAS CHANGED BY HAND. Nothing was run.' && r.join('\n').indexOf('COMMAND LINE') < 0 ? true : r.slice(0, 4).join(' | ');
  });
  check('the order: the files are written first, and then the approval stops: the lines that say what was written stand above the STOP', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, 'builder-1': L1 }), h = fresh('home'), ck = made('checker', 'opus', 'low');
    const r = linesOf(runH(h, p, ['next']).out);
    return r[0] === 'written: .claude/agents/' + ck.file && r[1] === '' && r[2] === 'STOP: THIS PROJECT RUNS AGENTS BY COMMAND LINE, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.' && fs.existsSync(path.join(p, '.claude', 'agents', ck.file)) ? true : r.slice(0, 4).join(' | ');
  });
  // a step that fails after the files were written still says what was written: the answer of the reviewer cannot be written into a source that is read-only
  check('what the tool wrote of the agent files is said even when the step then fails because a file of the source cannot be written', () => {
    if (process.getuid && process.getuid() === 0) return true;   // a user that may write into any file cannot be refused
    const p = bananaWith({ reviewer: { model: 'haiku' } }), h = fresh('home'), src = path.join(p, 'src', 'banana.kav');
    write(p, 'src/banana.kav', read(p, 'src/banana.kav').replace('        intent: "The banana jumps. The longer the press, the higher the jump.",\n', ''));
    runH(h, p, ['next']);
    const rv = made('reviewer', 'haiku', 'high');
    fs.rmSync(path.join(p, '.claude', 'agents', rv.file));
    write(p, '.kavana/review-answer.json', JSON.stringify({ source: /"source": "([0-9a-f]{8})"/.exec(read(p, '.kavana/review-request.md'))[1], verdict: 'ready', summary: 'ok', descriptions: [{ id: 'd1', intent: 'The banana jumps, and a longer press gives a higher jump.' }], findings: [], units: {} }));
    fs.chmodSync(src, 0o444);
    let r;
    try { r = runH(h, p, ['next']); } finally { fs.chmodSync(src, 0o644); }
    return r.code === 1 && r.out === 'written: .claude/agents/' + rv.file + '\n\n' && /^kavana: the file banana\.kav cannot be written: /.test(r.err) && fs.existsSync(path.join(p, '.claude', 'agents', rv.file)) ? true : JSON.stringify(r);
  });
  check('the pages of the agents are not next to the tool: the STOP names each kind that needs one, and nothing is written; a kind that needs none is no reason', () => {
    const p = bananaWith({ checker: { model: 'opus', effort: 'low' }, 'builder-3': { effort: 'low' } }), before = treeOf(p);
    const r = runTool(lonely, p, ['next']);
    const none = runTool(lonely, bananaWith({ checker: { model: 'sonnet' } }), ['next']);
    return r.code === 0 && found(linesOf(r.out), ['STOP: THE PAGES OF THE AGENTS ARE NOT NEXT TO THE TOOL. Nothing was run.', ''].concat(['builder-3', 'checker'].map((k) => 'The pages of the agents are not next to the tool (' + lonelyPages + '), so the tool cannot give \'' + k + '\' the model and effort of kavana.json.'))) === true
      && same(treeOf(p), before) && /^STEP: REVIEW/.test(none.out) ? true : JSON.stringify([r.out.slice(0, 300), none.out.slice(0, 80)]);
  });

  // ---- a project with nothing about agents prints what it printed before
  const REVIEW_TEXT = (p) => ['STEP: REVIEW   (stage 2: the whole project, before anything is built)',
    'Start the agent kavana-reviewer. Give it exactly these two lines and nothing else:', '',
    'request: ' + slashed(path.resolve(p)) + '/.kavana/review-request.md', 'answer: ' + slashed(path.resolve(p)) + '/.kavana/review-answer.json', '',
    'It writes its answer into that file and replies with the word done. If it replies with a JSON object instead, save that object, word for word, into the answer file. Do not read the request or the answer yourself. Then run:',
    toolCmd(p, 'next')];
  check('nothing about agents: the first step is what it was, word for word, and nothing of this decision is in it', () => {
    const p = copyProject('banana'), r = runH(fresh('home'), p, ['next']);
    return r.code === 0 && r.err === '' ? found(linesOf(r.out), REVIEW_TEXT(p)) : JSON.stringify(r);
  });
  check('"agentMinutes" alone, and an empty "agents", change nothing either', () => {
    const a = bananaWith(undefined, { agentMinutes: 9 }), b = bananaWith({}), ra = runH(fresh('home'), a, ['next']), rb = runH(fresh('home'), b, ['next']);
    return found(linesOf(ra.out), REVIEW_TEXT(a)) === true && found(linesOf(rb.out), REVIEW_TEXT(b)) === true && !fs.existsSync(path.join(a, '.claude', 'agents')) && !fs.existsSync(path.join(b, '.claude', 'agents')) ? true : 'differs';
  });
  check('with nothing about agents no file is written, no home folder is made, and no home folder is read', () => {
    const p = copyProject('banana'), h = path.join(fresh('home-parent'), 'not-made-yet');
    const r = runH(h, p, ['next']);
    return r.code === 0 && !fs.existsSync(h) && !fs.existsSync(path.join(p, '.claude', 'agents')) ? true : JSON.stringify(r);
  });

  // ---- the steps name the agent of the project
  const UNITS = { site: { effort: 3 }, 'page:Home': { effort: 2 }, 'page:About': { effort: 1 }, 'interface:I_ArrowControl': { effort: 1 }, 'webpart:Banana': { effort: 4 }, 'webpart:Arrows': { effort: 3 } };
  const answerReview = (p) => write(p, '.kavana/review-answer.json', JSON.stringify({ source: /"source": "([0-9a-f]{8})"/.exec(read(p, '.kavana/review-request.md'))[1], verdict: 'ready', summary: 'Ready.', descriptions: [], findings: [], units: UNITS }));
  const insertBefore = (L, start, add) => { const i = L.findIndex((l) => l.indexOf(start) === 0); return i < 0 ? L.concat(['(no line that starts with ' + start + ')']) : L.slice(0, i).concat(add, L.slice(i)); };
  const AGENTS_OF_THE_STEPS = { reviewer: { model: 'haiku', effort: 'xhigh' }, 'builder-1': { effort: 'medium' }, 'planner-4': { model: 'sonnet' } };
  check('the REVIEW step names the agent of the project where it names the agent of the plugin, and adds the line under it; every other line is what it was', () => {
    const p0 = copyProject('banana'), p1 = bananaWith(AGENTS_OF_THE_STEPS), h = fresh('home');
    const r0 = runH(h, p0, ['next']), r1 = runH(h, p1, ['next']);
    const rv = made('reviewer', 'haiku', 'xhigh'), b1 = made('builder-1', 'haiku', 'medium'), p4 = made('planner-4', 'sonnet', 'medium');
    const L0 = linesOf(norm(r0.out, p0)), i = L0.findIndex((l) => l.indexOf('Start the agent kavana-reviewer. ') === 0);
    const want = ['written: .claude/agents/' + rv.file, 'written: .claude/agents/' + b1.file, 'written: .claude/agents/' + p4.file, ''].concat(L0.slice(0, i), [L0[i].replace('kavana-reviewer', rv.name)], L0.slice(i + 1, i + 5), [NOTE_OF(rv), ''], L0.slice(i + 5));
    return found(linesOf(norm(r1.out, p1)), want);
  });
  // the two projects go on to the build: the same answer of the reviewer
  const b0 = copyProject('banana'), b1p = bananaWith(AGENTS_OF_THE_STEPS), bh = fresh('home');
  runH(bh, b0, ['next']); runH(bh, b1p, ['next']); answerReview(b0); answerReview(b1p);
  // The frame comes first: the unit site alone, planned first. Its plan, its report and FRAME.md are written here as its
  // agents would write them, and the step that follows is the one of all other units.
  const fileOf = (text, key) => (new RegExp('^' + key + ': +(.+)$', 'm').exec(text) || [])[1];
  const pastFrame = (p, env) => {
    const plan = fileOf(runH(bh, p, ['next']).out, 'plan');
    if (plan) fs.writeFileSync(plan, 'Make the frame.\n');
    const report = fileOf(runH(bh, p, ['next']).out, 'report');
    if (report) fs.writeFileSync(report, 'FILES\n');
    write(p, 'app/FRAME.md', '# The frame\n\n## Commands\n\nbuild: npm --prefix app/web run build\n');
    return runH(bh, p, ['next'], env);
  };
  const build0 = pastFrame(b0), build1 = pastFrame(b1p, { CLAUDE_CODE_SUBAGENT_MODEL: 'opus' });
  check('the BUILD step names the agent of the project in the entries of its units, and adds one line for each such agent under the list; the rest is what it was', () => {
    const b1a = made('builder-1', 'haiku', 'medium'), p4a = made('planner-4', 'sonnet', 'medium');
    const byKind = { 'builder-1': b1a, 'planner-4': p4a };
    const L0 = linesOf(norm(build0.out, b0)), out = [], notes = [];
    L0.forEach((l) => { const m = /^(\d+)\. kavana-((?:builder-[123])|(?:planner-[45])) {8}(.+)$/.exec(l); if (m && byKind[m[2]]) { out.push(m[1] + '. ' + byKind[m[2]].name + '        ' + m[3]); if (notes.indexOf(byKind[m[2]]) < 0) notes.push(byKind[m[2]]); } else out.push(l); });
    if (notes.length !== 2) return 'the baseline has these entries: ' + L0.filter((l) => /^\d+\. kavana-/.test(l)).join(' | ');
    const want = insertBefore(out, 'Each agent answers with a short report.', notes.map(NOTE_OF).concat(['']));
    want.splice(want.findIndex((l) => l.indexOf('STEP: BUILD') === 0) + 1, 0, SUBAGENT_LINE('opus'));   // this call had CLAUDE_CODE_SUBAGENT_MODEL in its environment
    return found(linesOf(norm(build1.out, b1p)), want);
  });
  check('the builders that are the agents of the plugin keep their names, and the unit of a planner is still planned first', () => {
    const L = linesOf(build1.out).filter((l) => /^\d+\. kavana-/.test(l));
    return L.length === 5 && L.filter((l) => /kavana-builder-[23]\b/.test(l)).length === 2 && L.filter((l) => /kavana-builder-1-haiku-medium-[0-9a-f]{6} {8}/.test(l)).length === 2 && L.filter((l) => /kavana-planner-4-sonnet-medium-[0-9a-f]{6} {8}webpart:Banana$/.test(l)).length === 1 ? true : L.join(' | ');
  });
  check('CLAUDE_CODE_SUBAGENT_MODEL: the steps say so right under their first line, after the line about the effort level, and in a project with no agents too', () => {
    const p = copyProject('banana'), h = fresh('home');
    const both = linesOf(runH(h, p, ['next'], { CLAUDE_CODE_SUBAGENT_MODEL: 'opus', CLAUDE_CODE_EFFORT_LEVEL: 'high' }).out), just = linesOf(runH(h, p, ['next'], { CLAUDE_CODE_SUBAGENT_MODEL: 'opus' }).out);
    const off = linesOf(runH(h, p, ['next'], { CLAUDE_CODE_SUBAGENT_MODEL: '' }).out);
    return /^STEP: REVIEW/.test(both[0]) && both[1].indexOf('FOR THE USER: CLAUDE_CODE_EFFORT_LEVEL is set to "high"') === 0 && both[2] === SUBAGENT_LINE('opus') && just[1] === SUBAGENT_LINE('opus') && just[2].indexOf('Start the agent kavana-reviewer.') === 0
      && found(off, REVIEW_TEXT(p)) === true ? true : JSON.stringify([both.slice(0, 3), just.slice(0, 3)]);
  });

  // ---- the step CHECK, with a project that is built already: the site that real agents built in phase 1
  const BUILT = path.join(root, 'conformance', 'build', 'banana-phase1');
  const BANANA_VUE = 'app/web/src/webparts/Banana.vue', ARROWS_VUE = 'app/web/src/webparts/Arrows.vue';
  // The project is brought to the step CHECK: one clause of the banana changes, its builder is given, the code is changed, the technology is built.
  // pad: the code of the banana is long, and the arrows were changed by hand, so that the check needs more than one sheet.
  function atCheck(agents, o) {
    o = o || {};
    const p = path.join(tmp, 'built-' + Math.random().toString(36).slice(2, 7));
    fs.cpSync(BUILT, p, { recursive: true, filter: (src) => !/[\\/](node_modules|dist)$/.test(src) });
    if (agents) setAgents(p, agents);
    // the page of the frame, with the commands of the technology, as the builder of the site writes it
    write(p, 'app/FRAME.md', '# The frame\n\n## Commands\n\nbuild: npm --prefix app/web run build\n');
    const h = fresh('home'), step = (args, env) => runH(h, p, args, env);
    step(['record']);
    const banana0 = read(p, BANANA_VUE), arrows0 = read(p, ARROWS_VUE);
    if (o.pad) write(p, ARROWS_VUE, arrows0.replace('up: false', 'up: true'));
    step(['decide', 'webpart:Banana/on:pressDown', 'It takes a little longer.']);
    let build = step(['next']);
    if (/^STEP: REVIEW/.test(build.out)) {
      write(p, '.kavana/review-answer.json', JSON.stringify({ source: /"source": "([0-9a-f]{8})"/.exec(read(p, '.kavana/review-request.md'))[1], about: 'changes', verdict: 'ready', summary: 'Fine.', descriptions: [], findings: [], units: {} }));
      build = step(['next']);
    }
    const m = /\d+\. (kavana-\S+) {8}webpart:Banana\n(brief: [^\n]+)\n(frame: [^\n]+)\n(project: [^\n]+)\n((?:report|plan): [^\n]+)\n/.exec(build.out);
    if (!m || m[5].indexOf('report: ') !== 0) return { p: p, failed: 'the builder of the banana was not asked for: ' + build.out.slice(0, 300) };
    const padding = o.pad ? '// padding of the test, so that the sheet is long\n'.repeat(1500) : '';
    write(p, BANANA_VUE, banana0.replace('], 700)', '], 900)').replace('// kavana:clause on:pressDown\n', '// kavana:clause on:pressDown\n' + padding));
    fs.writeFileSync(m[5].slice('report: '.length), 'FILES\n' + BANANA_VUE + '\n');
    const tech = step(['next']);
    if (!/^STEP: THE BUILD OF THE TECHNOLOGY/.test(tech.out)) return { p: p, failed: 'the build of the technology was not asked for: ' + tech.out.slice(0, 300) };
    return { p: p, build: build, check: step(['next', '--ok'], o.env) };
  }
  const BUILDERS_AND_CHECKER = { 'builder-1': { effort: 'medium' }, 'builder-2': { effort: 'low' }, 'builder-3': { effort: 'low' }, checker: { model: 'opus', effort: 'low' } };
  const base1 = atCheck(undefined), with1 = atCheck(BUILDERS_AND_CHECKER, { env: { CLAUDE_CODE_SUBAGENT_MODEL: 'haiku' } });
  check('the step CHECK with one sheet names the agent of the project and adds the line under the sheet; every other line is what it was', () => {
    if (base1.failed || with1.failed) return base1.failed || with1.failed;
    const ck = made('checker', 'opus', 'low'), L0 = linesOf(norm(base1.check.out, base1.p));
    if (!/^STEP: CHECK/.test(L0[0]) || L0[1].indexOf('Start the agent kavana-checker. Give it exactly this line and nothing else:') !== 0) return L0.slice(0, 4).join(' | ');
    const want = insertBefore(L0, 'If it answers with the word passed', [NOTE_OF(ck), '']);
    want[1] = want[1].replace('kavana-checker', ck.name);
    want.splice(want.findIndex((l) => l.indexOf('STEP: CHECK') === 0) + 1, 0, SUBAGENT_LINE('haiku'));
    return found(linesOf(norm(with1.check.out, with1.p)), want);
  });
  check('the step BUILD of that project names the agent of the project too', () => {
    if (base1.failed || with1.failed) return base1.failed || with1.failed;
    const e = linesOf(with1.build.out).filter((l) => /^\d+\. kavana-/.test(l)), eb = linesOf(base1.build.out).filter((l) => /^\d+\. kavana-/.test(l));
    return e.length === eb.length && e.length >= 1 && e.every((l) => /^\d+\. kavana-builder-[123]-(haiku|sonnet)-(medium|low)-[0-9a-f]{6} {8}\S/.test(l) || /^\d+\. kavana-planner/.test(l)) && /is an agent of this project \(kavana\.json: (haiku|sonnet), effort (medium|low)\)\. Start exactly this agent, and no other in its place\.\n/.test(with1.build.out) ? true : e.join(' | ');
  });
  const base2 = atCheck(undefined, { pad: true }), with2 = atCheck({ checker: { model: 'opus', effort: 'low' } }, { pad: true });
  check('the step CHECK with more than one sheet names the agent of the project in its sentence and in every entry, and adds the line under the list', () => {
    if (base2.failed || with2.failed) return base2.failed || with2.failed;
    const ck = made('checker', 'opus', 'low'), L0 = linesOf(norm(base2.check.out, base2.p));
    if (!/^Start 2 kavana-checker agents at the same time: /.test(L0[1])) return L0.slice(0, 6).join(' | ');
    const want = insertBefore(L0.map((l) => /^Start \d+ kavana-checker agents /.test(l) ? l.replace('kavana-checker', ck.name) : /^\d+\. kavana-checker$/.test(l) ? l.replace('kavana-checker', ck.name) : l), 'If all of them answer', [NOTE_OF(ck), '']);
    return found(linesOf(norm(with2.check.out, with2.p)), want);
  });
});
// <<< group 6

fs.rmSync(tmp, { recursive: true, force: true });
{
  const after = fs.existsSync(realKavana) ? JSON.stringify(fs.readdirSync(realKavana).map((f) => [f, fs.statSync(path.join(realKavana, f)).mtimeMs])) : null;
  ok(after === realKavanaBefore, 'nothing was written into the real home folder of the user (' + realKavana + ')');
}
console.log('\n' + (failures ? failures + ' FAILURE(S)' : 'ALL PASSED') + '   (' + passed + ' ok)');
process.exit(failures ? 1 : 0);

/* =====================================================================
   Who does the work of each kind of agent (decision 39): the setting "agents" of kavana.json, a command line and how the tool
   reads it, the approval of this computer, and the agent of the project (a Claude agent with its own model and effort).
   Node only: the IDE does not load this file. build-cli.mjs puts it between core4.js and cli.js, so it sees fs, path, crypto and os,
   and oneLine of the core. The functions have no side effect unless their comment says that they read or write a file.
   ===================================================================== */

// ---------------------------------------------------------------- 1. the setting
// A build has seven kinds of agent. Each is one fixed Claude agent of the plugin until kavana.json says who does its work.
const AGENT_KINDS = ['reviewer', 'builder-1', 'builder-2', 'builder-3', 'planner-4', 'planner-5', 'checker'];
// The default of each kind: the model and the effort at the head of its page, plugin/agents/kavana-<kind>.md. This is the one
// table of them in the code, and a test holds it against the seven pages.
const AGENT_DEFAULTS = {
  reviewer: { model: 'opus', effort: 'high' },
  'builder-1': { model: 'haiku', effort: 'low' },
  'builder-2': { model: 'haiku', effort: 'high' },
  'builder-3': { model: 'sonnet', effort: 'high' },
  'planner-4': { model: 'opus', effort: 'medium' },
  'planner-5': { model: 'opus', effort: 'max' },
  checker: { model: 'sonnet', effort: 'high' }
};
const AGENT_MODELS = ['haiku', 'sonnet', 'opus', 'fable'];
const AGENT_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
// how long one run of a command-line agent may take, when kavana.json says nothing: minutes
const AGENT_MINUTES_DEFAULT = 5;
// the full name of a Claude model starts with claude-. It is written into a page of an agent and into the name of a file, so it holds
// letters, digits, and . _ - [ ] (the last two for a name such as claude-opus-4-6[1m]) and nothing that could end its line.
const CLAUDE_MODEL_NAME = /^claude-[A-Za-z0-9][A-Za-z0-9._\[\]-]*$/;
const agentHas = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
const isModelName = function (m) { return typeof m === 'string' && (AGENT_MODELS.indexOf(m) >= 0 || CLAUDE_MODEL_NAME.test(m)); };
// a value of kavana.json as a message shows it: a text as it is (on one line), anything else as JSON
const shownValue = function (v) { return oneLine(typeof v === 'string' ? v : JSON.stringify(v)); };

// What does the work of a kind that is a Claude agent: the agent of the plugin when its model and effort are those of the kind, and
// an agent of the project when either is another one.
function claudeAgent(kind, model, effort, from) {
  const d = AGENT_DEFAULTS[kind];
  return { kind: kind, from: from, by: model === d.model && effort === d.effort ? 'plugin' : 'project', model: model, effort: effort, who: 'Claude: ' + model + ', effort ' + effort };
}
// What does the work of a kind that is a command line
function commandAgent(kind, line) {
  return { kind: kind, from: 'kavana.json', by: 'command', line: line, who: oneLine(line) };
}

// ---------------------------------------------------------------- 2. what is wrong with the setting
// The signs that a shell or cmd.exe would read in a command line: the tool runs the line itself and never gives it to a shell, so a
// line that holds one of them does not do what its writer thinks. null when the line holds none; else the first one, as the message shows it.
function forbiddenSign(line) {
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if ('|&;<>`^%'.indexOf(c) >= 0) return c;
    if (c === '$' && line[i + 1] === '(') return '$(';
    if (c === '\n') return '\\n';
    if (c === '\r') return '\\r';
  }
  return null;
}
// A command line, as arguments: the line is split by spaces, a part in double quotes is one argument and the quotes are taken off,
// and nothing else is special. open: a double quote was opened and never closed.
function splitCommandLine(line) {
  const args = []; let cur = '', started = false, open = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { open = !open; started = true; }
    else if (c === ' ' && !open) { if (started) { args.push(cur); cur = ''; started = false; } }
    else { cur += c; started = true; }
  }
  if (started) args.push(cur);
  return { args: args, open: open };
}
// The agent that the tool knows: pi, written as pi or as ollama launch pi. null for every other line.
function knownAgent(args) {
  if (args[0] === 'pi') return { name: 'pi', via: 'pi', skip: 1 };
  if (args[0] === 'ollama' && args[1] === 'launch' && args[2] === 'pi') return { name: 'pi', via: 'ollama launch pi', skip: 3 };
  return null;
}
// how many times the arguments name {task}
function taskPlaces(args) {
  let n = 0;
  args.forEach(function (a) { n += a.split('{task}').length - 1; });
  return n;
}
// The name of an agent that the tool does not know, as a message names it: the first word of the line, and through ollama launch the
// agent that ollama launches.
function unknownAgentName(args) {
  return oneLine(args[0] === 'ollama' && args[1] === 'launch' && typeof args[2] === 'string' && args[2] !== '' && args[2][0] !== '-' ? args[2] : args[0]);
}
// What is wrong with the command line of one kind, in one message, or null. The first thing that is wrong is said: the next one cannot be
// told before it is put right (the agent of a line is not known while a quote stands open).
function commandLineFault(kind, line) {
  const k = '\'' + kind + '\'';
  if (!line.trim()) return 'The command line of ' + k + ' in kavana.json is empty.';
  const sign = forbiddenSign(line);
  if (sign !== null) return 'The command line of ' + k + ' in kavana.json holds \'' + sign + '\'. The tool runs the line itself, with no shell, so a pipe, &&, a redirection and a variable do not work in it.';
  const sp = splitCommandLine(line);
  if (sp.open) return 'The command line of ' + k + ' in kavana.json opens a quote and never closes it.';
  if (!sp.args.length || sp.args[0] === '') return 'The command line of ' + k + ' in kavana.json is empty.';
  const known = knownAgent(sp.args), places = taskPlaces(sp.args);
  if (known) return places ? 'The tool hands ' + known.name + ' its task by itself: take {task} out of the command line of ' + k + ' in kavana.json.' : null;
  if (!places) return 'The tool does not know the agent \'' + unknownAgentName(sp.args) + '\' (kavana.json, the command line of ' + k + '), so it cannot hand it the task. Write {task} in the line, in the place of the task. The tool knows: pi, also through "ollama launch pi".';
  if (places > 1) return 'The command line of ' + k + ' in kavana.json names {task} twice.';
  return null;
}
// What the setting of kavana.json says: the faults (messages, one for each thing that is wrong, in the order of the file), what does
// the work of each kind, and the minutes that a run of a command-line agent may take. settings is the object of kavana.json. The
// faults are faults of kavana.json and have no K number. A kind that is wrong keeps its default in kinds.
function agentSettings(settings) {
  const g = settings !== null && typeof settings === 'object' ? settings : {};
  const faults = [], kinds = {};
  AGENT_KINDS.forEach(function (k) { kinds[k] = claudeAgent(k, AGENT_DEFAULTS[k].model, AGENT_DEFAULTS[k].effort, 'the default'); });
  if (agentHas(g, 'agents')) {
    const a = g.agents;
    if (a === null || typeof a !== 'object' || Array.isArray(a)) faults.push('"agents" in kavana.json is a list of kinds, in braces: { "builder-1": ..., "checker": ... }.');
    else Object.keys(a).forEach(function (kind) {
      if (AGENT_KINDS.indexOf(kind) < 0) { faults.push('"agents" in kavana.json has no kind \'' + oneLine(kind) + '\'. The kinds are: ' + AGENT_KINDS.join(', ') + '.'); return; }
      const v = a[kind], k = '\'' + kind + '\'';
      if (typeof v === 'string') {
        const bad = commandLineFault(kind, v);
        if (bad) faults.push(bad); else kinds[kind] = commandAgent(kind, v);
      } else if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        const keys = Object.keys(v), before = faults.length, d = AGENT_DEFAULTS[kind];
        if (!keys.length || keys.some(function (x) { return x !== 'model' && x !== 'effort'; })) faults.push('The agent of ' + k + ' in kavana.json takes "model" and "effort", and at least one of them.');
        if (agentHas(v, 'model') && !isModelName(v.model)) faults.push('\'' + shownValue(v.model) + '\' is not a model of a Claude agent (kavana.json, the agent of ' + k + '). Write haiku, sonnet, opus or fable, or the full name of a Claude model. For another agent write its command line.');
        if (agentHas(v, 'effort') && AGENT_EFFORTS.indexOf(v.effort) < 0) faults.push('\'' + shownValue(v.effort) + '\' is not an effort level (kavana.json, the agent of ' + k + '). The levels are: ' + AGENT_EFFORTS.join(', ') + '.');
        if (faults.length === before) kinds[kind] = claudeAgent(kind, agentHas(v, 'model') ? v.model : d.model, agentHas(v, 'effort') ? v.effort : d.effort, 'kavana.json');
      } else faults.push('The agent of ' + k + ' in kavana.json is neither a Claude agent nor a command line. Write { "model": "sonnet", "effort": "high" }, or the command line as you type it in a terminal, in quotes.');
    });
  }
  let minutes = AGENT_MINUTES_DEFAULT;
  if (agentHas(g, 'agentMinutes')) {
    const m = g.agentMinutes;
    if (typeof m === 'number' && Number.isInteger(m) && m >= 1 && m <= 60) minutes = m;
    else faults.push('"agentMinutes" in kavana.json is a whole number from 1 to 60: the minutes that one run of a command-line agent may take.');
  }
  return { faults: faults, kinds: kinds, minutes: minutes };
}

// ---------------------------------------------------------------- 3. a command line
// The task that every command-line agent is given: one sentence. What it has to do stands in the file that the sentence names.
const COMMAND_TASK = 'Read the file task/task.md in this folder and do exactly what it says.';
// The flags that the tool adds to pi, to run with no screen and with file tools only: no shell
const PI_FLAGS = [['-p'], ['--no-session'], ['--no-context-files'], ['--tools', 'read,write,edit,grep,find,ls']];
// The arguments of a command line, with the task in place, program first. args: the line as splitCommandLine gave it, and the line is
// in order (agentSettings has no fault for it).
// An agent that the tool knows (pi) is given its flags and then the task as its last argument. Through ollama launch pi these come
// after a --: where the line has one, what the user wrote after it stays and the tool's arguments follow it. A flag that the line
// already holds (after that --, for ollama: before it the flags are ollama's) is not added again.
// Any other agent is given the task where its line says {task}, alone or inside an argument.
function commandArguments(args, task) {
  const known = knownAgent(args);
  if (!known) return args.map(function (a) { return a.split('{task}').join(task); });
  const rest = args.slice(known.skip);
  const dashes = known.via === 'pi' ? -1 : rest.indexOf('--');
  const before = known.via === 'pi' ? [] : (dashes < 0 ? rest : rest.slice(0, dashes));
  const after = known.via === 'pi' ? rest : (dashes < 0 ? [] : rest.slice(dashes + 1));
  const held = function (flag) { return after.some(function (a) { return a === flag || a.indexOf(flag + '=') === 0; }); };
  let add = [];
  PI_FLAGS.forEach(function (f) { if (!held(f[0])) add = add.concat(f); });
  const prefix = args.slice(0, known.skip);
  return known.via === 'pi' ? prefix.concat(after, add, [task]) : prefix.concat(before, ['--'], after, add, [task]);
}
// An argument as cmd.exe is given it: in double quotes. The arguments hold no double quote (the split took them off), and a backslash
// before the closing quote is doubled, so that the program that is started does not read it as the end of a quote.
function windowsQuoted(arg) {
  return '"' + String(arg).replace(/(\\+)$/, '$1$1') + '"';
}
// How to start a command, on a system. argv: the arguments of the command, program first. platform: process.platform, as a value, so
// that both systems can be tested on any machine. find(name): the full path of the program on that system's PATH, or null.
// Returns { missing: <the program> } when the program is not there; else what to start: program, its args, and verbatim (true when
// the arguments are given to the system as they stand, which is the form that cmd.exe needs).
// On Windows a program that is a .cmd or .bat file (pi is one when npm installed it) is started through cmd.exe /d /s /v:off /c, with
// every argument in double quotes. The line holds no sign that cmd.exe would read inside quotes (agentSettings refuses them), and the
// task holds none. Any other program is started directly, by the path that was found.
function startOfCommand(argv, platform, find) {
  const found = find(argv[0]);
  if (!found) return { missing: argv[0] };
  if (platform === 'win32' && /\.(cmd|bat)$/i.test(found)) {
    return { program: 'cmd.exe', args: ['/d', '/s', '/v:off', '/c', '"' + [found].concat(argv.slice(1)).map(windowsQuoted).join(' ') + '"'], verbatim: true };
  }
  return { program: found, args: argv.slice(1), verbatim: false };
}
// The program of a command line on the PATH of a system: the full path of the file, or null. platform and env are values (process.platform
// and process.env on this machine), and exists(path) says whether a path is a file that can be started, so that both systems can be
// tested on any machine. On Windows the endings of PATHEXT are tried in their order, and a file that has none of them is no program.
// A name that holds a folder is looked for as it is written when it is a full path, and is not found otherwise.
function findProgram(name, platform, env, exists) {
  const win = platform === 'win32', P = win ? path.win32 : path.posix;
  if (typeof name !== 'string' || !name) return null;
  let exts = [''];
  if (win) exts = String(env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
  const own = win && exts.some(function (e) { return name.toLowerCase().slice(-e.length) === e.toLowerCase(); });
  const candidates = function (base) { return (!win || own ? [base] : []).concat(win ? exts.map(function (e) { return base + e; }) : []); };
  if (name.indexOf('/') >= 0 || (win && name.indexOf('\\') >= 0)) {
    if (!P.isAbsolute(name)) return null;
    return candidates(name).find(function (c) { return exists(c); }) || null;
  }
  const list = String(win ? (env.PATH !== undefined ? env.PATH : env.Path) || '' : env.PATH || '');
  const dirs = list.split(win ? ';' : ':').map(function (d) { return d.replace(/^"(.*)"$/, '$1'); }).filter(Boolean);
  for (const d of dirs) {
    const hit = candidates(P.join(d, name)).find(function (c) { return exists(c); });
    if (hit) return hit;
  }
  return null;
}

// ---------------------------------------------------------------- 4. the approval of this computer
// A command line comes from a file of the project, and a project may arrive by a pull. So the tool runs a command line only when this
// computer approved exactly that line for exactly that project folder. The approvals stand in approved.json, in the folder .kavana of
// the home folder of the user, or in the folder that KAVANA_HOME names (every test sets it). The file maps the full path of a project
// folder to the lines that were approved for it.
function agentsHome() { return process.env.KAVANA_HOME ? path.resolve(process.env.KAVANA_HOME) : path.join(os.homedir(), '.kavana'); }
function approvedFile() { return path.join(agentsHome(), 'approved.json'); }
// What this computer approved: { map } (folder -> list of lines, nothing else), and problem, one reason, when the file cannot be
// trusted: then map is empty and nothing is approved. Reads the file.
function readApproved() {
  const map = Object.create(null), file = approvedFile();
  if (!fs.existsSync(file)) return { map: map };
  let v;
  try { v = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { map: map, problem: 'it is not valid JSON' }; }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return { map: map, problem: 'it does not hold an object that maps folders to lists of lines' };
  const keys = Object.keys(v);
  for (const k of keys) {
    if (!Array.isArray(v[k]) || v[k].some(function (x) { return typeof x !== 'string'; })) return { map: Object.create(null), problem: 'the entry of ' + oneLine(k) + ' is not a list of texts' };
  }
  keys.forEach(function (k) { map[k] = v[k]; });
  return { map: map };
}
// Approve these lines for this folder: they replace what was approved for the folder, and the other folders are as they were.
// Writes the file, whole under another name and then renamed. A file that cannot be trusted is not written over: { problem }.
// Else { file }.
function approveCommandLines(folder, lines) {
  const got = readApproved();
  if (got.problem) return { problem: got.problem };
  const unique = [];
  lines.forEach(function (l) { if (unique.indexOf(l) < 0) unique.push(l); });
  const all = Object.create(null);
  Object.keys(got.map).forEach(function (k) { all[k] = got.map[k]; });
  all[folder] = unique;
  const file = approvedFile(), part = file + '.' + process.pid + '.tmp';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(part, JSON.stringify(all, null, 2) + '\n', 'utf8');
  fs.renameSync(part, file);
  return { file: file };
}
// "commands" of kavana.json, the checks of a project of existing code, are run by the session on this computer, and may arrive by a
// pull too. They have an entry of their own, so that an approval of the one never approves the other: the exact list, in its order.
function checksKey(folder) { return 'checks of ' + folder; }
function checksApproved(folder, list) {
  const map = readApproved().map, key = checksKey(folder);
  return !list.length || (agentHas(map, key) && map[key].length === 1 && map[key][0] === JSON.stringify(list));
}
// the code of a list, so that only the list that the user was shown can be approved
function checksCode(list) { return agentSha(JSON.stringify(list)).slice(0, 12); }
// a command as it is; one with a line break or another hidden character as JSON shows it
function shownCheck(x) { return oneLine(x) === x && !/[^\x20-\x7e\u05d0-\u05ea]/.test(x) ? x : JSON.stringify(x).replace(/[^\x20-\x7e]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }); }
// The command lines of a project, in the order of the kinds: [{ kind, line }]. kinds: what agentSettings gave.
function commandLinesOf(kinds) {
  return AGENT_KINDS.filter(function (k) { return kinds[k] && kinds[k].by === 'command'; }).map(function (k) { return { kind: k, line: kinds[k].line }; });
}
// The command lines that this computer has not approved for this folder: a line that changed, a new line, and every line of a folder that moved
function notApproved(commands, map, folder) {
  const ok = agentHas(map, folder) ? map[folder] : [];
  return commands.filter(function (c) { return ok.indexOf(c.line) < 0; });
}
// the name of a kind, in a column of 12
const kindColumn = function (kind) { return kind + ' '.repeat(Math.max(1, 12 - kind.length)); };
// What kavana next prints when a project has command lines that this computer has not approved. commands: all the command lines of the
// project. approveCommand and nextCommand: the two commands, as the other steps print a command.
function approvalStop(commands, approveCommand, nextCommand) {
  return ['STOP: THIS PROJECT RUNS AGENTS BY COMMAND LINE, AND THIS COMPUTER HAS NOT APPROVED THEM. Nothing was run.', '']
    .concat(commands.map(function (c) { return kindColumn(c.kind) + oneLine(c.line); }), [
      '',
      'The tool would run each line on this computer, with the rights of the user, and hand it the brief of a unit.',
      'A line that runs a model in the cloud sends that brief to that service.',
      'Show the user these lines, word for word, and ask. Never approve them yourself. After a clear yes, run:',
      approveCommand,
      'and then:',
      nextCommand]);
}
// the sentence under the table of kavana agents, for a project that has command lines
function approvalSentence(approved, approveCommand) {
  return approved ? 'The command lines of this project are approved on this computer.' : 'The command lines of this project are not approved on this computer yet. To approve them: ' + approveCommand;
}

// ---------------------------------------------------------------- 9. a Claude agent with a chosen model and effort (the files)
// The head of the page of an agent sets its model and its effort, and Claude Code finds an agent of the project, a file in
// .claude/agents/ of the folder that the session was opened in, a few seconds after it is written. So a kind whose model or effort is
// not that of its page gets an agent of the project: the page of the plugin, with three lines of its head changed.
// where the pages of the agents are: next to the folder of the tool, in the plugin
function agentPagesDir(toolFile) { return path.join(path.dirname(toolFile), '..', 'agents'); }
// The name of the agent of a kind with this model and effort, before its six signs. Every sign of the model outside a-z and 0-9 is a dash.
function agentFileBase(kind, model, effort) { return 'kavana-' + kind + '-' + String(model).replace(/[^a-z0-9]/g, '-') + '-' + effort; }
const agentSha = function (text) { return crypto.createHash('sha256').update(text, 'utf8').digest('hex'); };
// Where the head of a page ends: the index after its closing --- line, or -1 when the text has no head. The head is the lines between
// the first line, ---, and the next line that is only ---.
function pageHeadEnd(text) {
  const open = /^---[ \t]*\r?\n/.exec(text);
  if (!open) return -1;
  const close = /^---[ \t]*\r?$/m.exec(text.slice(open[0].length));
  return close ? open[0].length + close.index + close[0].length : -1;
}
// A page with some lines of its head changed: values maps name, model or effort to the new value. Only the head is read, every other
// byte stays, and so do the line ends. null when the head is not there, or has no such line.
function pageWithHead(text, values) {
  const end = pageHeadEnd(text);
  if (end < 0) return null;
  let head = text.slice(0, end);
  for (const key of Object.keys(values)) {
    const line = new RegExp('^' + key + ':[^\\r\\n]*', 'm');
    if (!line.test(head)) return null;
    head = head.replace(line, function () { return key + ': ' + values[key]; });
  }
  return head + text.slice(end);
}
// The agent of the project for a kind, with this model and effort, made from the page of the plugin: { kind, model, effort, name, file,
// text }, or null when the page has no head with these three lines. The six signs of the name are the first six of the sha256 of the text
// as it is when its name line holds the name without them: a file whose text fits its name is exactly what the tool wrote, and a new
// page of the plugin gives a new name.
function projectAgent(kind, model, effort, page) {
  const base = agentFileBase(kind, model, effort);
  const without = pageWithHead(page, { name: base, model: model, effort: effort });
  if (without === null) return null;
  const name = base + '-' + agentSha(without).slice(0, 6);
  return { kind: kind, model: model, effort: effort, name: name, file: name + '.md', text: pageWithHead(without, { name: name }) };
}
// The files of the agents of a project that the tool may have written: kavana-<one of the seven kinds>-...md
const OLD_AGENT_FILE = /^kavana-(?:reviewer|builder-1|builder-2|builder-3|planner-4|planner-5|checker)-.+\.md$/;
// Does this text fit this name (a file name without .md)? Its name line holds that name, and the first six signs of the sha256 of
// the text, with its name line holding the name without the six signs, are the last six signs of the name.
function fitsItsName(base, text) {
  const m = /^(kavana-(?:reviewer|builder-1|builder-2|builder-3|planner-4|planner-5|checker)-.+)-([0-9a-f]{6})$/.exec(String(base));
  if (!m || typeof text !== 'string') return false;
  const end = pageHeadEnd(text);
  if (end < 0) return false;
  const line = /^name:[^\r\n]*/m.exec(text.slice(0, end));
  if (!line || line[0] !== 'name: ' + base) return false;
  const without = pageWithHead(text, { name: m[1] });
  return without !== null && agentSha(without).slice(0, 6) === m[2];
}
// the line that a step prints under its agents, for an agent of the project
function projectAgentNote(name, model, effort) {
  return name + ' is an agent of this project (kavana.json: ' + model + ', effort ' + effort + '). Start exactly this agent, and no other in its place.';
}
// What the tool says when the page of a kind is not where it has to be
function pagesMessage(kind, pagesDir) {
  return 'The pages of the agents are not next to the tool (' + String(pagesDir).replace(/\\/g, '/') + '), so the tool cannot give \'' + kind + '\' the model and effort of kavana.json.';
}
function pagesStop(kinds, pagesDir) {
  return ['STOP: THE PAGES OF THE AGENTS ARE NOT NEXT TO THE TOOL. Nothing was run.', ''].concat(kinds.map(function (k) { return pagesMessage(k, pagesDir); }));
}
// What the tool says when a file that it would write is there, and is not what it wrote. files: their paths from the folder of the project.
// again: the command to run after the file was put right.
function changedStop(files, again) {
  return ['STOP: AN AGENT FILE OF THIS PROJECT WAS CHANGED BY HAND. Nothing was run.', '']
    .concat(files.map(function (f) { return f + ' is not what the tool wrote there, and the tool does not write over it.'; }), ['Delete the file, or put it back as it was, and run again:', again]);
}
// Makes the files of the agents of a project what its kinds need. kinds: what agentSettings gave. pagesDir: where the pages are.
// For each kind that is an agent of the project: the file is not there, and it is written; it is there and fits its name, and nothing is
// done; it is there and does not, and nothing is run (changed). A file that no kind needs now is removed when its text fits its name,
// and left alone when it does not. The tool never writes over a file, and it does nothing at all while a page is missing or a file was
// changed: then missing (the kinds whose page is not there) or changed (the paths of the files) are not empty and lines is.
// Returns { lines: ['written: <path>', 'removed: <path>'], missing, changed, projects } where projects maps each kind that has an
// agent of the project to { name, model, effort, file }, and paths are from the folder of the project. Reads and writes files.
// guard: when it is given, it is asked about everything that is to be written or removed, before the first of them (a folder
// ends in a separator), and it ends the command when one may not be: kavana agents in a project of existing code (R14).
function syncAgentFiles(root, kinds, pagesDir, guard) {
  const dir = path.join(root, '.claude', 'agents'), rel = function (f) { return '.claude/agents/' + f; };
  const res = { lines: [], missing: [], changed: [], projects: {} };
  // what stands at a path, without following a link: null when nothing does. Only a plain file can be what the tool wrote.
  const stand = function (p) { try { return fs.lstatSync(p); } catch (e) { return null; } };
  const isDir = stand(dir) && stand(dir).isDirectory();
  const there = isDir ? fs.readdirSync(dir).filter(function (f) { return OLD_AGENT_FILE.test(f) && stand(path.join(dir, f)).isFile(); }).sort() : [];
  const needed = [];
  AGENT_KINDS.filter(function (k) { return kinds[k] && kinds[k].by === 'project'; }).forEach(function (k) {
    let page = null;
    try { page = fs.readFileSync(path.join(pagesDir, 'kavana-' + k + '.md'), 'utf8'); } catch (e) { page = null; }
    const pa = page === null ? null : projectAgent(k, kinds[k].model, kinds[k].effort, page);
    if (!pa) { res.missing.push(k); return; }
    needed.push(pa);
    res.projects[k] = { name: pa.name, model: pa.model, effort: pa.effort, file: rel(pa.file) };
    // whatever stands at this name and is not a file of the tool (a folder, a link, a text that does not fit) is not written over
    if (stand(path.join(dir, pa.file)) && there.indexOf(pa.file) < 0) res.changed.push(rel(pa.file));
    else if (there.indexOf(pa.file) >= 0 && !fitsItsName(pa.name, fs.readFileSync(path.join(dir, pa.file), 'utf8'))) res.changed.push(rel(pa.file));
  });
  if (res.missing.length || res.changed.length) return res;
  const make = needed.filter(function (pa) { return !stand(path.join(dir, pa.file)); });
  const drop = there.filter(function (f) { return !needed.some(function (pa) { return pa.file === f; }) && fitsItsName(f.slice(0, -3), fs.readFileSync(path.join(dir, f), 'utf8')); });
  if (guard && (make.length || drop.length)) guard([dir + path.sep].concat(make.map(function (pa) { return path.join(dir, pa.file); }), drop.map(function (f) { return path.join(dir, f); })));
  make.forEach(function (pa) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, pa.file), pa.text, { encoding: 'utf8', flag: 'wx' });
    res.lines.push('written: ' + rel(pa.file));
  });
  drop.forEach(function (f) {
    fs.rmSync(path.join(dir, f), { force: true });
    res.lines.push('removed: ' + rel(f));
  });
  return res;
}

// ---------------------------------------------------------------- what kavana agents prints (section 8)
const agentSlash = function (p) { return String(p).replace(/\\/g, '/'); };
// The table of the kinds (section 8): one line for the head and one for each kind. The kind stands in a column of 12 signs, the
// column of who does the work is 52 signs wide or five signs wider than its longest line, and the last column is where it comes from.
function agentsTable(kinds) {
  const rows = [['kind', 'who does the work', 'from']].concat(AGENT_KINDS.map(function (k) { return [k, kinds[k].who, kinds[k].from]; }));
  const width = Math.max(52, rows.reduce(function (n, r) { return Math.max(n, r[1].length); }, 0) + 5);
  return rows.map(function (r) { return kindColumn(r[0]) + r[1] + ' '.repeat(width - r[1].length) + r[2]; });
}
// The line that the steps that start Claude agents, and kavana agents, print when CLAUDE_CODE_SUBAGENT_MODEL is set (section 8), or null
// when it is not set or is empty. value: the value of the variable in this session. It stands as the line about the effort level
// shows its value: in quotes, on one line.
function subagentNote(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  return 'FOR THE USER: CLAUDE_CODE_SUBAGENT_MODEL is set to ' + oneLine(JSON.stringify(value)) + ' in this session. Claude Code may run every Claude agent of this build on that model, whatever its page or kavana.json says.';
}
// What kavana next prints when kavana.json is wrong about the agents (section 2). again: the command that runs kavana next.
function faultsStop(faults, again) {
  return ['STOP: kavana.json IS WRONG ABOUT THE AGENTS. Nothing was run.', ''].concat(faults, ['', 'Tell the user what is wrong. Do not change kavana.json yourself: the user decides. When it is put right, run:', again]);
}
// What kavana agents prints, as lines (sections 8 and 9). Reads the files of the project and may write the files of its agents.
// info: root (the folder of the project), settings (the object of kavana.json), toolFile (this tool), folder (the folder of the project
// as the approval knows it), commands: { agents, approve } as the steps print a command, effort (the line about the effort level, or
// null), subagent (the value of CLAUDE_CODE_SUBAGENT_MODEL). Returns { lines, failed }: failed when what is wrong stands in place of
// the table: the faults of kavana.json, the pages of the agents that are not there, a file that was changed by hand.
function agentsOutput(info) {
  const set = agentSettings(info.settings);
  if (set.faults.length) return { lines: set.faults, failed: true };
  const pagesDir = agentPagesDir(info.toolFile);
  const files = syncAgentFiles(info.root, set.kinds, pagesDir, info.guard);
  if (files.missing.length) return { lines: files.missing.map(function (k) { return pagesMessage(k, pagesDir); }), failed: true };
  if (files.changed.length) return { lines: changedStop(files.changed, info.commands.agents), failed: true };
  let lines = files.lines.length ? files.lines.concat(['']) : [];
  lines = lines.concat(agentsTable(set.kinds));
  const commands = commandLinesOf(set.kinds);
  if (commands.length) lines.push('', approvalSentence(notApproved(commands, readApproved().map, info.folder).length === 0, info.commands.approve));
  const notes = [info.effort, subagentNote(info.subagent)].filter(function (x) { return !!x; });
  if (notes.length) lines = lines.concat([''], notes);
  return { lines: lines, failed: false };
}
// What kavana agents approve does (section 4): approves the command lines of the project for its folder, and says which. Writes
// approved.json. Returns { lines, failed }, or { problem, file } when approved.json cannot be used and nothing was written.
function approveOutput(info) {
  const set = agentSettings(info.settings);
  if (set.faults.length) return { lines: set.faults, failed: true };
  const commands = commandLinesOf(set.kinds);
  if (!commands.length) return { lines: ['This project has no command line to approve: no kind of agent in kavana.json runs by a command line. Nothing was written.'], failed: false };
  const done = approveCommandLines(info.folder, commands.map(function (c) { return c.line; }));
  if (done.problem) return { problem: done.problem, file: approvedFile() };
  return { lines: ['Approved on this computer, for the project folder ' + agentSlash(info.folder) + ':', ''].concat(commands.map(function (c) { return kindColumn(c.kind) + oneLine(c.line); })), failed: false };
}

// ---------------------------------------------------------------- what kavana next does before its first step (sections 2, 4 and 9)
// Sections 2, 4 and 9, in this order: the faults of the setting stop it; then the files of the agents of the project are written
// and removed (a page that is missing, or a file that was changed by hand, stops it); then command lines that this computer has not
// approved stop it; then the command lines that were approved run (not built yet).
// info: root, settings, toolFile, folder (the folder of the project as the approval knows it), commands: { next, approve }.
// Returns { stop: lines } when kavana next stops here, else { lines, projects, commands, minutes }: lines say what was written and
// removed, and end with an empty line (no line when nothing was done); projects: the agent of the project of each kind that has
// one, { name, model, effort }, for the steps; commands: the command lines of the project; minutes: "agentMinutes".
function beforeNext(info) {
  const set = agentSettings(info.settings);
  if (set.faults.length) return { stop: faultsStop(set.faults, info.commands.next) };
  const pagesDir = agentPagesDir(info.toolFile);
  const files = syncAgentFiles(info.root, set.kinds, pagesDir);
  if (files.missing.length) return { stop: pagesStop(files.missing, pagesDir) };
  if (files.changed.length) return { stop: changedStop(files.changed, info.commands.next) };
  const lines = files.lines.length ? files.lines.concat(['']) : [];
  const commands = commandLinesOf(set.kinds);
  if (commands.length && notApproved(commands, readApproved().map, info.folder).length) return { stop: lines.concat(approvalStop(commands, info.commands.approve, info.commands.next)) };
  const here = { lines: lines, projects: files.projects, commands: commands, minutes: set.minutes };
  if (commands.length) {
    const run = runCommandLineAgents({ root: info.root, folder: info.folder, kinds: set.kinds, commands: commands, minutes: set.minutes, projects: files.projects, toolFile: info.toolFile });
    if (run && run.stop) return { stop: lines.concat(run.stop) };
  }
  return here;
}
// PART 2 REPLACES THIS
// The run of the command lines of the project, once this computer approved them. It is not built yet: kavana next stops here, with
// one line. Part 2 builds it. It returns { stop: lines } to stop kavana next, or nothing to let it go on to its step.
function runCommandLineAgents(info) {
  return { stop: ['STOP: THE RUN OF A COMMAND LINE IS NOT BUILT YET.'] };
}

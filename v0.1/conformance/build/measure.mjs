// Takes the numbers of one session out of its raw log, and leaves the local folder names behind.
//
//   node measure.mjs <log.jsonl> <folder for the results> <project folder>
//
// The log is what `claude -p --output-format stream-json --verbose` printed. Three files are written:
//   run.json               time, turns, list price by model, every agent that was started, and the steps of the main agent
//   agent-reports.md       what each agent was given, and what it answered
//   answer-to-the-user.md  what the user got at the end
import fs from 'node:fs';
import path from 'node:path';

// The sentence the user said is not in the log when it came on standard input, so it is given here.
const [logFile, outDir, projectDir, said] = process.argv.slice(2);
if (!logFile || !outDir || !projectDir) { console.error('usage: node measure.mjs <log.jsonl> <folder for the results> <project folder> ["<what the user said>"]'); process.exit(1); }
const events = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);

// local folder names stay out of what is kept
const slash = (s) => String(s).replace(/\\\\/g, '/').replace(/\\/g, '/');
const project = slash(path.resolve(projectDir));
const init = events.find((e) => e.type === 'system' && e.subtype === 'init') || {};
const pluginRoot = (() => {
  for (const e of events) {
    const c = e.message && Array.isArray(e.message.content) ? e.message.content : [];
    for (const b of c) { const m = b.type === 'text' && /Base directory for this skill: (.+?)[\\/]skills[\\/]kavana\s/.exec(b.text + ' '); if (m) return slash(m[1]); }
  }
  return null;
})();
const home = slash(process.env.USERPROFILE || process.env.HOME || '');
const account = home.split('/').filter(Boolean).pop() || '';
const clean = (s) => {
  let t = slash(s);
  const swap = (from, to) => { if (!from) return; t = t.split(from).join(to); const low = from.charAt(0).toLowerCase() + from.slice(1); t = t.split(low).join(to); const msys = '/' + from.charAt(0).toLowerCase() + from.slice(2); t = t.split(msys).join(to); };
  if (pluginRoot) { swap('node "' + pluginRoot + '/tool/kavana.mjs"', 'kavana'); swap(pluginRoot, '<plugin>'); }
  swap(' --dir "' + project + '"', ''); swap('cd "' + project + '" && ', ''); swap(project, '<project>');
  if (home) swap(home, '~');
  // a listing of files (`ls -l`) names the account that owns each file, and that name is the last part of the home folder
  if (account) t = t.replace(new RegExp('(^|[^\\w.-])' + account.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])', 'gi'), '$1<user>');
  // Claude Code keeps a memory folder per project, and names it after the full path of the project
  t = t.replace(/~\/\.claude\/projects\/[^\/\s"']+(\/memory\/[^\s"']*)?/g, (m, memory) => '~/.claude/projects/<a project>' + (memory ? '/memory/<a memory file>' : ''));
  return t;
};
const oneLine = (s, n) => { const t = clean(s).replace(/\s*\n\s*/g, ' / ').trim(); return t.length > n ? t.slice(0, n) + ' …' : t; };
const textOf = (content) => typeof content === 'string' ? content : Array.isArray(content) ? content.map((c) => c.type === 'text' ? c.text : '').join('\n') : '';
const base = (p) => slash(p || '').split('/').pop();

// A session whose agents run in the background has several result lines: one for each time the main agent was woken.
// The last one carries the price of the whole session. The time is the time on the clock, from the first line of the
// log to the last, because the main agent waits between its turns while the agents work.
const allResults = events.filter((e) => e.type === 'result');
const result = allResults[allResults.length - 1] || {};
const stamp = (e) => e.timestamp || e.written_at || null;
const stamps = events.map(stamp).filter(Boolean);
const onTheClock = stamps.length > 1 ? Math.round((Date.parse(stamps[stamps.length - 1]) - Date.parse(stamps[0])) / 1000) : null;
// An agent that ran in the background: its numbers come in a notification, and its answer is its own last message.
const notices = {}; const lastWords = {};
events.forEach((e) => {
  if (e.type === 'system' && e.subtype === 'task_notification' && e.tool_use_id) notices[e.tool_use_id] = e;
  if (e.type === 'assistant' && e.parent_tool_use_id) { const tx = textOf(e.message && e.message.content); if (tx.trim()) lastWords[e.parent_tool_use_id] = tx; }
});
const uses = {};       // tool_use id -> { name, input, parent }
const results = {};    // tool_use id -> { text, error, detail }
events.forEach((e) => {
  const c = e.message && Array.isArray(e.message.content) ? e.message.content : [];
  c.forEach((b) => {
    if (b.type === 'tool_use') uses[b.id] = { name: b.name, input: b.input || {}, parent: e.parent_tool_use_id || null, at: stamp(e) };
    if (b.type === 'tool_result') results[b.tool_use_id] = { text: textOf(b.content), error: !!b.is_error, detail: e.tool_use_result || null, at: stamp(e) };
  });
});

// every agent that was started, with what it read and wrote
const isAgent = (u) => u.name === 'Agent' || u.name === 'Task';
const agents = []; const reports = [];
Object.keys(uses).forEach((id) => {
  const u = uses[id]; if (!isAgent(u)) return;
  const r = results[id] || {}; const d = r.detail && typeof r.detail === 'object' ? r.detail : {};
  const files = {};
  Object.keys(uses).forEach((k) => { const x = uses[k]; if (x.parent !== id) return; const f = x.input.file_path || x.input.path || x.input.pattern; if (f && /^(Read|Write|Edit|Glob|Grep)$/.test(x.name)) files[x.name + ' ' + base(f)] = 1; });
  const note = notices[id] || null, n = note && note.usage ? note.usage : {};
  const toolUses = d.totalToolUseCount != null ? d.totalToolUseCount : n.tool_uses != null ? n.tool_uses : Object.keys(uses).filter((k) => uses[k].parent === id).length;
  const seconds = d.totalDurationMs != null ? Math.round(d.totalDurationMs / 1000) : n.duration_ms != null ? Math.round(n.duration_ms / 1000) : (u.at && r.at ? Math.round((Date.parse(r.at) - Date.parse(u.at)) / 1000) : null);
  const a = { agent: u.input.subagent_type || 'general-purpose', task: u.input.description || '', seconds: seconds, tokens: d.totalTokens != null ? d.totalTokens : n.total_tokens != null ? n.total_tokens : null, toolUses: toolUses, files: Object.keys(files).sort() };
  if (d.isAsync) a.inTheBackground = true;
  if (r.error || (note && note.status && note.status !== 'completed')) a.failed = true;
  agents.push(Object.assign({ id: id }, a));
  reports.push('## ' + a.agent + ' — ' + a.task + '\n\n**It was given:**\n\n```\n' + clean(u.input.prompt || '').trim() + '\n```\n\n**It answered:**\n\n```\n' + clean(d.isAsync ? (lastWords[id] || '(the log holds no answer of this agent)') : textOf(Array.isArray(d.content) ? d.content : r.text)).trim() + '\n```\n');
});

// the steps of the main agent, in order; `at` is seconds from the first line of the log that carries a time
const t0 = stamps.length ? Date.parse(stamps[0]) : null;
const when = (iso) => t0 !== null && iso ? Math.round((Date.parse(iso) - t0) / 1000) : null;
const steps = [];
events.forEach((e) => {
  if (e.parent_tool_use_id) return;
  const c = e.message && Array.isArray(e.message.content) ? e.message.content : [];
  if (e.type !== 'assistant') return;
  c.forEach((b) => {
    if (b.type === 'text' && b.text.trim()) steps.push({ at: when(stamp(e)), say: oneLine(b.text, 400) });
    if (b.type !== 'tool_use') return;
    const r = results[b.id] || {};
    const took = r.at && stamp(e) ? Math.round((Date.parse(r.at) - Date.parse(stamp(e))) / 1000) : null;
    if (b.name === 'Skill') steps.push({ at: when(stamp(e)), skill: b.input.skill });
    else if (isAgent({ name: b.name })) { const a = agents.find((x) => x.id === b.id); steps.push({ at: when(stamp(e)), agent: a.agent, task: a.task, seconds: a.seconds, tokens: a.tokens, toolUses: a.toolUses }); }
    else if (b.name === 'Bash' || b.name === 'PowerShell') { const s = { at: when(stamp(e)), run: oneLine(b.input.command || '', 200), seconds: took, result: oneLine((r.text || '').split('\n').filter((x) => x.trim()).slice(0, 2).join('\n'), 240) }; if (r.error) s.failed = true; steps.push(s); }
    else { const s = { at: when(stamp(e)), tool: b.name, on: clean(b.input.file_path || b.input.path || b.input.pattern || '') }; if (r.error) s.failed = true; steps.push(s); }
  });
});

const models = {};
Object.keys(result.modelUsage || {}).forEach((m) => {
  const x = result.modelUsage[m];
  models[m.replace(/\[.*\]$/, '')] = { outputTokens: x.outputTokens, inputTokens: x.inputTokens, cacheReadTokens: x.cacheReadInputTokens, cacheWriteTokens: x.cacheCreationInputTokens, listPriceUsd: Math.round(x.costUSD * 100) / 100 };
});
const userSaid = (() => { const e = events.find((x) => x.type === 'user' && !x.parent_tool_use_id && !x.isSynthetic && x.message && (typeof x.message.content === 'string' || (x.message.content || []).some((c) => c.type === 'text'))); return e ? textOf(e.message.content).trim() : ''; })();
// How the build itself ended is not how the session ended: a session can end normally with the build stopped.
// The last answer of `kavana next` tells: DONE, a STOP, or a step that was never finished.
const lastNext = steps.filter((s) => s.run && /\bkavana(\.mjs"?)? next\b/.test(s.run)).pop();
const build = !lastNext ? 'the session never ran kavana next'
  : /^DONE: the build is recorded/.test(lastNext.result) ? 'recorded'
  : /^STOP/.test(lastNext.result) ? 'stopped by the tool: ' + lastNext.result.split(' / ')[0]
  : 'not finished: the last step the tool gave was "' + lastNext.result.split(' / ')[0].replace(/\s{2,}.*$/, '') + '"';
const run = {
  how: 'claude -p --plugin-dir <plugin> --model sonnet --no-session-persistence --setting-sources project --permission-mode acceptEdits, the sentence below on standard input, in the project folder, started without the variables that a session of Claude Code hands down (see README.md)',
  claudeCode: init.claude_code_version || null,
  userSaid: said || userSaid || null,
  seconds: onTheClock !== null ? onTheClock : result.duration_ms != null ? Math.round(result.duration_ms / 1000) : null,
  turns: allResults.length ? allResults.reduce((sum, x) => sum + (x.num_turns || 0), 0) : null,
  listPriceUsd: result.total_cost_usd != null ? Math.round(result.total_cost_usd * 100) / 100 : null,
  ended: result.subtype || 'the log has no result line: the session was cut off',
  build: build,
  models: models,
  agents: agents.map((a) => { const x = Object.assign({}, a); delete x.id; return x; }),
  steps: steps
};
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'run.json'), JSON.stringify(run, null, 1) + '\n');
fs.writeFileSync(path.join(outDir, 'agent-reports.md'), '# What each agent was given, and what it answered\n\n' + (reports.join('\n') || 'No agent was started.\n'));
fs.writeFileSync(path.join(outDir, 'answer-to-the-user.md'), clean(result.result || '(the session ended without an answer)').trim() + '\n');
const leak = [path.join(outDir, 'run.json'), path.join(outDir, 'agent-reports.md'), path.join(outDir, 'answer-to-the-user.md')].filter((f) => { const low = slash(fs.readFileSync(f, 'utf8')).toLowerCase(); return (home && low.indexOf(home.toLowerCase()) >= 0) || (account.length > 2 && new RegExp('(^|[^\\w.-])' + account.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])').test(low)); });
console.log(run.seconds + ' s · ' + run.turns + ' turns · ' + run.listPriceUsd + ' USD · ' + agents.length + ' agents · ' + steps.length + ' steps · build ' + build + (leak.length ? '   WARNING: a local folder name is left in ' + leak.map(base).join(', ') : ''));
Object.keys(models).forEach((m) => console.log('  ' + m + '   ' + models[m].listPriceUsd + ' USD   ' + models[m].outputTokens + ' output tokens'));
agents.forEach((a) => console.log('  ' + a.agent + '   ' + a.seconds + ' s   ' + a.tokens + ' tokens   ' + a.toolUses + ' tool uses   ' + a.task));

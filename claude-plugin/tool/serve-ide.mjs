#!/usr/bin/env node
// Serves the two pages that `kavana ide` wrote, to this machine only. Written by hand, no dependency.
//   node serve-ide.mjs <folder> [--minutes 60] [--detach]
// It listens on 127.0.0.1, on a free port, and the address holds a random key. It answers GET and HEAD of the two pages,
// and 404 with no body to everything else. It ends by itself after --minutes with no page asked for. With --detach the
// server runs in a process of its own: this one prints its lines and ends, and whatever ran it goes on.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PAGES = ['after-review.html', 'before-review.html'];
function fail(msg) { console.error('serve-ide: ' + msg); process.exit(1); }
// a reader of the two lines that goes away is no reason to stop
process.stdout.on('error', () => {});

const args = process.argv.slice(2);
const detach = args.indexOf('--detach') >= 0;
if (detach) args.splice(args.indexOf('--detach'), 1);
let minutes = 60;
const at = args.indexOf('--minutes');
if (at >= 0) minutes = Number(args.splice(at, 2)[1]);
if (args.length !== 1 || !(minutes > 0)) fail('usage: node serve-ide.mjs <folder> [--minutes 60] [--detach]');
const folder = path.resolve(args[0]);
for (const name of PAGES) {
  const file = path.join(folder, name);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail('there is no file ' + file + '. Run  kavana ide  first.');
}

const key = crypto.randomBytes(16).toString('hex');
const pages = new Map(PAGES.map((name) => ['/' + key + '/' + name, path.join(folder, name)]));
let port = 0, idle = null;
function quit() {
  server.close(() => process.exit(0));
  server.closeIdleConnections();
  setTimeout(() => process.exit(0), 5000).unref();   // a download that never ends does not keep the server
}
function wait() { clearTimeout(idle); idle = setTimeout(quit, Math.min(minutes * 60000, 2147483647)); }

const server = http.createServer((req, res) => {
  const host = req.headers.host, file = pages.get(req.url.split('?')[0]);   // ?lite opens the editor that works offline
  let body = null;
  if (file && (req.method === 'GET' || req.method === 'HEAD') && (host === '127.0.0.1:' + port || host === 'localhost:' + port)) {
    try { body = fs.readFileSync(file); } catch (e) { body = null; }   // read at each request: kavana ide may have written it again
  }
  if (body === null) { res.writeHead(404, { 'content-length': 0 }); res.end(); return; }
  wait();
  res.on('finish', wait);
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
  res.end(req.method === 'HEAD' ? undefined : body);
});
server.on('error', (e) => fail('it cannot listen on this machine: ' + e.message));
function listen() {
  server.listen(0, '127.0.0.1', () => {
    port = server.address().port;
    const link = 'http://127.0.0.1:' + port + '/' + key + '/';
    const lines = [
      'after the review:   ' + link + 'after-review.html',
      'before the review:  ' + link + 'before-review.html',
      'stops by itself after ' + minutes + (minutes === 1 ? ' minute' : ' minutes') + ' without a visit. To stop it now: ' +
        (process.platform === 'win32' ? 'taskkill /PID ' + process.pid + ' /F' : 'kill ' + process.pid)
    ];
    const ssh = process.env.SSH_CONNECTION;   // client address, client port, server address, server port
    if (ssh) {
      let user = '';
      try { user = os.userInfo().username; } catch (e) { user = process.env.USER || process.env.USERNAME || ''; }
      lines.push('You are on a remote machine. On your own computer run this line, leave it open, and then open the links there:',
        'ssh -N -L ' + port + ':127.0.0.1:' + port + ' ' + (user || '<user>') + '@' + (ssh.trim().split(/\s+/)[2] || '<server address>'));
    }
    process.stdout.write(lines.join('\n') + '\n');
    wait();
  });
}
// The server in a process of its own, with no input and no error output. It writes its lines once: three, and two more
// over ssh. When it ends first, or has not written them in 10 seconds, it is stopped and this ends with a failure.
function letGo() {
  const want = process.env.SSH_CONNECTION ? 5 : 3;
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), folder, '--minutes', String(minutes)], { detached: true, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  let out = '', told = false;
  const late = setTimeout(() => child.kill('SIGKILL'), 10000);
  child.on('error', (e) => fail('it cannot start the server: ' + e.message));
  child.on('close', () => { if (!told) fail('the server did not start.'); });
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (text) => {
    out += text;
    if (told || out.split('\n').length <= want) return;
    told = true;
    clearTimeout(late);
    process.stdout.write(out);
    child.stdout.destroy();
    child.unref();
  });
}
if (detach) letGo(); else listen();

// Smoke test for server/mystery-server.js (spec: .kiro/specs/daemon-server/).
// Starts the server on a random free port above 20000 with MYSTERY_AI=test, checks / and /ws, then stops it.
import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(ROOT, 'server', 'mystery-server.js');

function freePort() {
  const port = 20001 + Math.floor(Math.random() * 40000);   // 20001..60000, far from the live hub's ports
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(freePort()));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(port)));
  });
}

// Spawn the server and wait for its "listening" log line. Retries on a new port if the child dies first.
async function start(tries = 3) {
  const port = await freePort();
  const env = { ...process.env, PORT: String(port), MYSTERY_AI: 'test', TTS: 'off' };
  delete env.OPENAI_API_KEY;
  const child = spawn(process.execPath, [SERVER], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = '';
  child.stderr.on('data', (d) => (err += d));
  const ok = await new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), 10000);
    child.stdout.on('data', (d) => { if (String(d).includes('DAEMON mystery on 127.0.0.1:' + port)) { clearTimeout(t); resolve(true); } });
    child.once('exit', () => { clearTimeout(t); resolve(false); });
  });
  if (ok) return { child, port };
  child.kill('SIGKILL');
  if (tries > 1) return start(tries - 1);
  throw new Error('server did not start: ' + err.slice(0, 800));
}

function get(port, p) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: p }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

test('mystery-server stands alone: serves web/ at / and accepts the game on /ws', async (t) => {
  const { child, port } = await start();
  t.after(() => new Promise((resolve) => { if (child.exitCode !== null) return resolve(); child.once('exit', resolve); child.kill('SIGTERM'); }));

  await t.test('GET / returns the DAEMON page', async () => {
    const r = await get(port, '/');
    assert.strictEqual(r.status, 200);
    assert.match(r.headers['content-type'], /^text\/html/);
    assert.match(r.body.toString(), /<title>[^<]*DAEMON[^<]*<\/title>/);
  });

  await t.test('static files carry a matching Content-Length', async () => {
    const r = await get(port, '/style.css');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(+r.headers['content-length'], r.body.length);
  });

  await t.test('a path outside web/ is not served', async () => {
    for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json']) {
      const r = await get(port, p);
      assert.notStrictEqual(r.status, 200, p);
      assert.ok(!r.body.toString().includes('daemon-listening-station'), p);
    }
  });

  await t.test('/ws accepts a connection and says hello', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    try {
      const msg = await new Promise((resolve, reject) => {
        ws.once('message', (d) => resolve(JSON.parse(d)));
        ws.once('error', reject);
      });
      assert.strictEqual(msg.type, 'hello');
      assert.ok(msg.minds, 'hello carries the minds');
    } finally { ws.close(); }
  });

  await t.test('the Serenade /heart/ws endpoint is gone', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/heart/ws`);
    const opened = await new Promise((resolve) => { ws.once('open', () => resolve(true)); ws.once('error', () => resolve(false)); });
    if (opened) ws.close();
    assert.strictEqual(opened, false);
  });
});

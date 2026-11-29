import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';

// Exercise the real Next proxy and rewrite, not a mocked browser route.
// A local recorder proves rejected requests never reach the backend.
test('public corrections never acquire a service credential or reach storage', async t => {
  const manifest = JSON.parse(await readFile('.next/routes-manifest.json', 'utf8'));
  const rules = Array.isArray(manifest.rewrites) ? manifest.rewrites
    : Object.values(manifest.rewrites).flat();
  const destination = rules.find(rule => rule.source === '/api/:path*').destination;
  assert.match(destination, /^http:\/\/127\.0\.0\.1:8765\//,
    'Build this test against the disposable local backend, never a deployment');
  const received = [];
  const backend = createServer((request, response) => {
    received.push({ method: request.method, path: request.url, authorization: request.headers.authorization });
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ local_test_backend: true }));
  });
  await new Promise((resolve, reject) => {
    backend.once('error', reject);
    backend.listen(8765, '127.0.0.1', resolve);
  });
  t.after(() => new Promise(resolve => backend.close(resolve)));
  const server = spawn(process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '4318'], {
      env: { ...process.env, VALUATE_OVERRIDE_TOKEN: 'LOCAL_TEST_SERVICE_CREDENTIAL' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  let logs = '', exited = false;
  server.stdout.on('data', data => { logs += data; });
  server.stderr.on('data', data => { logs += data; });
  server.on('exit', () => { exited = true; });
  t.after(async () => {
    if (!exited) {
      const stopped = new Promise(resolve => server.once('exit', resolve));
      server.kill(); await stopped;
    }
  });
  const base = 'http://127.0.0.1:4318';
  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    if (exited) throw new Error(`Local Next server exited: ${logs}`);
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* startup */ }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.ok(ready, 'Local Next server did not start');

  for (const suffix of ['', '/', '?visitor=anonymous', '/unexpected']) {
    const response = await fetch(`${base}/api/company/MSFT/override${suffix}`, {
      method: 'PUT', redirect: 'follow',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ field_path: 'income_statement.revenue', value: '1' }),
    });
    assert.equal(response.status, 403);
    assert.match((await response.json()).detail, /authenticated maintainer access/);
    assert.match(response.headers.get('cache-control'), /no-store/);
  }
  // Even a forged caller header must not turn the website into a write gateway.
  const forged = await fetch(`${base}/api/company/MSFT/override`, {
    method: 'PUT', headers: { Authorization: 'Bearer FORGED_CALLER_CREDENTIAL' }, body: '{}',
  });
  assert.equal(forged.status, 403);
  assert.deepEqual(received, [], 'A public correction reached the backend');

  const read = await fetch(`${base}/api/company/MSFT`);
  assert.equal(read.status, 200);
  assert.equal((await read.json()).local_test_backend, true);
  assert.deepEqual(received, [{ method: 'GET', path: '/company/MSFT', authorization: undefined }]);
});

// Integration tests: the page with the Python server on and off, and the server's own guard rails.
// The server runs on its own port (API_PORT), started from server/.venv. Without it, these tests skip.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSites, startServer, launch, useServer, watchErrors, WEB, BUS, API, SHOTS } from './harness.mjs';

let stopSites, stopServer, browser;
before(async () => { stopSites = await startSites(); stopServer = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); stopServer?.(); stopSites?.(); });
// Skips the test when server/.venv is missing.
const noServer = t => { if (stopServer) return false; t.skip('server/.venv is not installed'); return true; };

test('integration: with the server on, the page asks it for the day plan and shows the answer', async t => {
  if (noServer(t)) return;
  const context = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  await useServer(context, API);
  const page = await context.newPage();
  const errors = watchErrors(page);
  try {
    const answered = page.waitForResponse(r => r.url() === `${API}/api/simulate` && r.request().method() === 'POST', { timeout: 30000 });
    await page.goto(`${WEB}/#simulation`);
    const res = await answered;
    assert.equal(res.status(), 200);
    assert.equal(res.headers()['access-control-allow-origin'], WEB, 'the server allows our page by name');
    const day = await res.json();
    assert.ok(Number.isFinite(day.waitAvg) && day.fleet > 0);
    await page.getByRole('heading', { name: /people each get their time/ }).waitFor({ timeout: 30000 });
    assert.deepEqual(errors.filter(e => !/WebGL|GPU stall|GL Driver/.test(e)), []);
  } finally { await context.close(); }
});

test('integration: the server and the browser model give the same day, for several builds', async t => {
  if (noServer(t)) return;
  const context = await browser.newContext();
  await useServer(context, null);
  const page = await context.newPage();
  try {
    await page.goto(`${WEB}/agent-manifest.json`);
    const builds = [{ people: 50000, levels: 1, gates: 6 }, { people: 100000, levels: 2, gates: 10 }, { people: 200000, levels: 4, gates: 20, booked: false }, { people: 300000, levels: 6, gates: 30 }];
    for (const b of builds) {
      const browserDay = await page.evaluate(async a => (await import('/src/engine.js')).simulate(a), b);
      const serverDay = await (await fetch(`${API}/api/simulate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
      for (const k of ['waitAvg', 'waitMax', 'finishHour', 'doorToDoor', 'galleryPerHour', 'fleet', 'freeView']) {
        assert.ok(Math.abs(serverDay[k] - browserDay[k]) <= 1e-6 * Math.max(1, Math.abs(browserDay[k])), `${JSON.stringify(b)} ${k}: server ${serverDay[k]}, browser ${browserDay[k]}`);
      }
      assert.ok(Math.abs(serverDay.queuePeak - browserDay.queuePeak) <= 1.01, `${JSON.stringify(b)} queuePeak`);
    }
  } finally { await context.close(); }
});

test('integration: with the server off, the page falls back to the browser model and still works', async () => {
  const context = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  // Port 9 has nothing on it: every call to the "server" fails at once.
  await useServer(context, 'http://127.0.0.1:9');
  const page = await context.newPage();
  const errors = watchErrors(page);
  try {
    await page.goto(`${WEB}/#simulation`);
    await page.getByRole('heading', { name: /people each get their time/ }).waitFor({ timeout: 30000 });
    await page.goto(`${WEB}/#queue`);
    await page.locator('.vq h3:has-text("Quietest hours") + .row button').first().click();
    await page.locator('.pass').waitFor();
    // The only errors are the failed calls to the missing server, which the page expects.
    assert.deepEqual(errors.filter(e => !/WebGL|GPU stall|GL Driver|127\.0\.0\.1:9|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e)), []);
    await page.screenshot({ path: `${SHOTS}integration-server-off.png` });
  } finally { await context.close(); }
});

test('integration: the server answers only our two sites, and its AI gateway is off without a key', async t => {
  if (noServer(t)) return;
  const ask = origin => fetch(`${API}/api/simulate`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } });
  for (const ours of [WEB, BUS]) assert.equal((await ask(ours)).headers.get('access-control-allow-origin'), ours);
  assert.equal((await ask('https://someone-else.example')).headers.get('access-control-allow-origin'), null);
  const gw = await fetch(`${API}/ai/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', origin: WEB }, body: JSON.stringify({ model: 'x', messages: [{ role: 'user', content: 'hi' }] }) });
  assert.equal(gw.status, 503, 'no AI key on the server: the gateway says so and sends nothing on');
  assert.match(await gw.text(), /not switched on/);
  const health = await (await fetch(`${API}/api/health`)).json();
  assert.deepEqual(health, { ok: true, ai: false });
});

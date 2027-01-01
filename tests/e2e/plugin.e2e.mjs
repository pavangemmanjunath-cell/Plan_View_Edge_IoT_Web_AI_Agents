// The EqualView button on another website, such as a travel agent's: one line of script adds it,
// and one click opens EqualView's agents in their own window, in panel mode, on EqualView's address.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { startSites, launch, useServer, watchErrors, scriptModel, openWithKey, ask, chatShows, WEB, SHOTS } from './harness.mjs';

let stopSites, browser, travel;
const TRAVEL_PAGE = label => `<!doctype html><meta charset="utf-8"><title>Sunrise Travels</title><h1>Sunrise Travels</h1><p>Festival tours.</p><script src="${WEB}/embed.js" defer data-label="${label}"></script>`;
before(async () => {
  stopSites = await startSites(); browser = await launch();
  travel = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(TRAVEL_PAGE('Plan the festival visit')); });
  await new Promise(r => travel.listen(9911, '127.0.0.1', r));
});
after(async () => { await browser?.close(); stopSites?.(); travel?.close(); });
const real = errors => errors.filter(e => !/WebGL|GPU stall|GL Driver|127\.0\.0\.1:8000|Failed to load resource/.test(e));
// A stand-in travel agent's site, served by this test on its own port. It is on this computer too,
// because Chrome stops a public page from loading scripts from this computer. Online, EqualView has
// a public https address, and any site can load the button.
const TRAVEL = 'http://127.0.0.1:9911';

test('plugin: a travel agent adds one line, and a click opens EqualView\'s agents in panel mode', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await useServer(context, null);
  try {
    const page = await context.newPage();
    await page.goto(`${TRAVEL}/`);
    const button = page.locator('[data-equalview-button] a');
    await button.waitFor({ timeout: 15000 });
    assert.match(await button.innerText(), /Plan the festival visit/);
    assert.equal(await page.evaluate(() => typeof window.EqualView.open), 'function');
    await page.screenshot({ path: `${SHOTS}plugin-travel-site.png` });
    const [panel] = await Promise.all([context.waitForEvent('page'), button.click()]);
    await panel.waitForLoadState();
    const errors = watchErrors(panel);
    assert.equal(new URL(panel.url()).origin, WEB, 'the agents open on EqualView\'s own address');
    assert.match(panel.url(), /\?panel=1#assistant$/);
    await panel.locator('#ns-key').waitFor({ state: 'visible', timeout: 30000 });
    assert.ok(await panel.locator('html.panel').count(), 'panel mode is on');
    assert.ok(await panel.locator('body > header').isHidden(), 'only the chat shows');
    assert.ok(await panel.locator('.tabs').isHidden());
    assert.ok(await panel.getByRole('button', { name: 'Connect with Otari (US)' }).isVisible());
    assert.ok(await panel.getByRole('link', { name: /Open the full site/ }).isVisible());
    assert.equal(await panel.evaluate(() => window.opener), null, 'the agents cannot reach the travel site');
    await panel.screenshot({ path: `${SHOTS}plugin-panel.png` });
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('plugin: the plugin page gives the line with this site\'s own address, and shows the button', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  try {
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { window.__csp = []; addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
    await page.goto(`${WEB}/plugin.html`);
    assert.equal(await page.locator('#snippet').innerText(), `<script src="${WEB}/embed.js" defer></script>`);
    assert.equal(await page.locator('#link').innerText(), `${WEB}/?panel=1#assistant`);
    await page.locator('[data-equalview-button] a').waitFor();
    assert.deepEqual(await page.evaluate(() => window.__csp), []);
    await page.screenshot({ path: `${SHOTS}plugin-page.png`, fullPage: true });
    await page.goto(WEB);
    assert.equal(await page.getByRole('link', { name: 'Put these agents on your website' }).getAttribute('href'), 'plugin.html');
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('plugin: in panel mode the agents still work: the queue agent books a pass after the visitor says yes', async () => {
  const context = await browser.newContext({ viewport: { width: 480, height: 860 } });
  await useServer(context, null);
  await scriptModel(context, {
    coordinator: ({ ask: text, results }) => results.length ? { say: `Coordinator: ${results.at(-1).text}` } : { call: { name: 'virtual_queue_agent', args: { request: text } } },
    queue: ({ results }) => {
      if (results.length === 0) return { call: { name: 'find_visit_times', args: { people: 4 } } };
      if (results.length === 1) { const t = results[0].json.quietestTimes[0]; return { call: { name: 'book_visit_time', args: { date: t.date, hour: t.hour, people: 4 } } }; }
      const r = results[1].json;
      return { say: r?.ok ? `Booked pass ${r.pass} for ${r.podTime}.` : `Not booked: ${results[1].text}` };
    },
  });
  try {
    const page = await context.newPage();
    await openWithKey(page, `${WEB}/?panel=1#assistant`);
    assert.ok(await page.locator('body > header').isHidden());
    await ask(page, 'We are 4 people. Book the quietest hour.');
    const dialog = page.locator('dialog.assistant-review');
    await dialog.waitFor({ state: 'visible', timeout: 60000 });
    await page.screenshot({ path: `${SHOTS}plugin-panel-confirm.png` });
    await dialog.getByRole('button', { name: 'Take this time' }).click();
    await chatShows(page, /Booked pass [A-Z0-9]{5}/);
  } finally { await context.close(); }
});

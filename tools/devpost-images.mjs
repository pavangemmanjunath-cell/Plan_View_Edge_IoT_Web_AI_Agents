// Makes the Devpost gallery: 16 images at 3:2 (1800 x 1200), from the running sites, in docs/DEVPOST/images.
// Run: node tools/devpost-images.mjs   (it starts the two sites if they are not running)
// A script stands in for the AI model in the two chat pictures, as in the tests, so no key is needed.
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startSites, launch, useServer, scriptModel, openWithKey, ask, WEB, BUS } from '../tests/e2e/harness.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), dir = `${root}docs/DEVPOST/`, out = `${dir}images/`;
mkdirSync(out, { recursive: true });
const VIEW = { viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1.2 }; // 1800 x 1200, 3:2
const stop = await startSites(), browser = await launch();
const made = [];
const shot = async (page, name) => { const path = `${out}${name}.png`; await page.screenshot({ path }); made.push(`${name}.png  ${(statSync(path).size / 1e6).toFixed(1)} MB`); };
const fresh = async (url, script) => {
  const context = await browser.newContext(VIEW); await useServer(context, null);
  const log = script ? await scriptModel(context, script) : null;
  const page = await context.newPage();
  if (script) await openWithKey(page, url); else await page.goto(url);
  return { context, page, log };
};
const top = async (page, selector, offset = 0) => page.evaluate(([s, o]) => { const e = document.querySelector(s); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, [selector, offset]);
const settle = ms => new Promise(r => setTimeout(r, ms));

try {
  // EqualView: the Simulation desktop, with a story chapter over the 3D view.
  let { context, page } = await fresh(WEB);
  await page.locator('.stage .view .story').waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: '30×' }).click(); await settle(6000);
  await page.locator('.chapters button', { hasText: 'The 1 lakh test' }).click(); await settle(1500);
  await top(page, '.tabs'); await settle(500);
  await shot(page, '02-simulation-desktop-story-over-live-3d');
  await page.locator('.chapters button', { hasText: 'Sun and wind' }).click();
  await top(page, '.desk', 10); await settle(800);
  await shot(page, '03-simulation-desktop-control-desk');
  await context.close();

  // Day planner.
  ({ context, page } = await fresh(`${WEB}/#simulation`));
  await page.getByRole('heading', { name: /people each get their time/ }).waitFor({ timeout: 30000 });
  await top(page, '.plan', 10); await settle(800);
  await shot(page, '04-day-planner-one-lakh-visitors');
  await context.close();

  // Virtual queue: a family books a free pass.
  ({ context, page } = await fresh(`${WEB}/#queue`));
  await page.getByRole('heading', { name: 'Choose your hour, then travel' }).waitFor({ timeout: 30000 });
  await page.locator('.vq h3:has-text("Quietest hours") + .row button').first().click();
  await page.locator('.pass').waitFor(); await page.locator('.pass input[type=number]').fill('30');
  await top(page, '.pass', 80); await settle(500);
  await shot(page, '05-virtual-queue-free-pass-and-leave-time');
  await context.close();

  // Control room: sun and wind first.
  ({ context, page } = await fresh(`${WEB}/#control`));
  await page.getByRole('heading', { name: /Sun and wind come first/ }).waitFor({ timeout: 30000 });
  await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => /Sun and wind come first/.test(x.textContent)); scrollTo(0, h.getBoundingClientRect().top + scrollY - 20); }); await settle(800);
  await shot(page, '06-control-room-sun-and-wind-power-the-pods');
  await context.close();

  // The agents at work.
  ({ context, page } = await fresh(`${WEB}/#agents`));
  await page.getByRole('heading', { name: /Seven agents on this site/ }).waitFor({ timeout: 30000 });
  await page.locator('.amap .asks button').first().click(); await settle(2500);
  await top(page, '.amap', 10); await settle(500);
  await shot(page, '07-seven-agents-and-one-partner-at-work');
  await context.close();

  // The queue agent asks before it books.
  let log; // eslint-disable-line no-unused-vars
  ({ context, page, log } = await fresh(`${WEB}/#queue`, {
    coordinator: ({ ask: text, results }) => results.length ? { say: `Coordinator: ${results.at(-1).text}` } : { call: { name: 'virtual_queue_agent', args: { request: text } } },
    queue: ({ results }) => {
      if (results.length === 0) return { call: { name: 'find_visit_times', args: { people: 4 } } };
      if (results.length === 1) { const t = results[0].json.quietestTimes[0]; return { call: { name: 'book_visit_time', args: { date: t.date, hour: t.hour, people: 4 } } }; }
      return { say: 'Done.' };
    },
  }));
  await ask(page, 'We are 4 people. Book the quietest hour.');
  await page.locator('dialog.assistant-review').waitFor({ state: 'visible', timeout: 60000 }); await settle(500);
  await shot(page, '08-agent-asks-before-it-books-a-pass');
  await context.close();

  // EqualView asks the visitor before it contacts the bus desk.
  ({ context, page } = await fresh(`${WEB}/#busdesk`, {
    coordinator: ({ results }) => results.length ? { say: `Bus desk answered: ${results.at(-1).text.slice(0, 300)}` } : { call: { name: 'arrival_bus_desk', args: { request: 'Space the buses so no hour brings more than 4000 people.' } } },
    bus: ({ results }) => results.length === 0 ? { call: { name: 'get_arrivals', args: {} } } : results.length === 1 ? { call: { name: 'propose_spacing', args: { maxPeoplePerHour: 4000 } } } : { say: `The busiest hour after spacing brings ${results[1].json.busiestHourAfter.peopleArriving} people. ${results[1].json.busesHeld} buses wait at their start, ${results[1].json.averageHoldMinutes} minutes on average.` },
  }));
  await ask(page, 'Will the festival buses bring more than 4000 people an hour? Ask the bus desk to space them out.');
  const card = page.locator('#ns-msgs .ns-consent').last();
  await card.waitFor({ state: 'visible', timeout: 60000 }); await card.scrollIntoViewIfNeeded(); await settle(500);
  await shot(page, '09-agent-asks-before-contacting-the-bus-desk');
  await context.close();

  // The Arrival Bus Desk tab in EqualView.
  ({ context, page } = await fresh(`${WEB}/#busdesk`));
  await page.frameLocator('.busframe').locator('#t-clock').waitFor({ timeout: 30000 });
  await page.frameLocator('.busframe').locator('#time').fill('500'); await settle(800);
  await top(page, '.tabs'); await settle(300);
  await shot(page, '10-arrival-bus-desk-tab-inside-equalview');
  await context.close();

  // The bus desk on its own site: the planned day, then the spaced day.
  ({ context, page } = await fresh(BUS));
  await page.locator('#t-clock').waitFor({ timeout: 30000 });
  await page.locator('#time').fill('500'); await settle(800);
  await shot(page, '11-bus-desk-planned-timetable-crowd-at-gate');
  await page.getByRole('button', { name: 'Space the buses', exact: true }).click();
  await page.locator('#time').fill('501'); await settle(800);
  await top(page, '.sim', 20); await settle(300);
  await shot(page, '12-bus-desk-spaced-buses-no-crowd');
  await context.close();

  // Pod records.
  ({ context, page } = await fresh(`${WEB}/#pods`));
  await page.getByRole('heading', { name: /pods have run today/ }).waitFor({ timeout: 60000 }).catch(() => {});
  await settle(1500); await top(page, '.tabs'); await settle(300);
  await shot(page, '13-pod-records-and-3d-view');
  await context.close();

  // Architecture, the checker's result and the cover, from local HTML.
  const local = async (file, name) => { const c = await browser.newContext({ viewport: { width: 1800, height: 1200 } }); const p = await c.newPage(); await p.goto(pathToFileURL(file).href); await settle(400); await shot(p, name); await c.close(); };
  await local(`${dir}source/architecture.html`, '14-architecture-two-agentic-websites');
  await local(`${dir}source/architecture-neuro-san.html`, '16-architecture-neuro-san-view');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const lines = f => readFileSync(`${root}test-results/${f}`, 'utf8').split('\n').filter(l => /^(PASS|WARN|INFO|FAIL) |^Result/.test(l)).map(l => `<div class="${l.slice(0, 4)}">${esc(l.replace(/ \(§[^)]*\)$/, ''))}</div>`).join('');
  writeFileSync(`${dir}source/conformance.html`, `<!doctype html><meta charset="utf-8"><style>body{margin:0;width:1800px;height:1200px;background:#10292b;color:#e6f1ef;font:17px/1.42 Consolas,monospace;padding:34px 44px;box-sizing:border-box}h1{font:700 34px "Segoe UI",sans-serif;margin:0 0 6px;color:#fff}p{font:20px "Segoe UI",sans-serif;margin:0 0 18px;color:#b9d6d1}.cols{display:grid;grid-template-columns:1fr 1fr;gap:36px}h2{font:700 22px "Segoe UI",sans-serif;color:#f4b52e;margin:0 0 8px}.PASS{color:#8fe3a8}.WARN{color:#f4b52e}.INFO{color:#9cc3ff}.FAIL{color:#ff8a80}.Resu{color:#fff;font-weight:700;margin-top:10px;white-space:normal}</style><h1>The challenge's own conformance checker: Stage 1 PASS on both sites</h1><p>node conformance/check_site.mjs &lt;site&gt; --local-site --scripted-only. Run locally, so S2 (https) warns, and P2 (a real model) waits for a key.</p><div class="cols"><div><h2>EqualView</h2>${lines('conf-8080.txt')}</div><div><h2>Arrival Bus Desk</h2>${lines('conf-8081.txt')}</div></div>`);
  await local(`${dir}source/conformance.html`, '15-challenge-checker-stage-1-pass');
  await local(`${dir}source/cover.html`, '01-equalview-cover');
  // The one-page PDF for the judges' file upload.
  { const c = await browser.newContext(); const p = await c.newPage(); await p.goto(pathToFileURL(`${dir}source/one-pager.html`).href); await settle(600); await p.pdf({ path: `${dir}EqualView-one-pager.pdf`, format: 'A4', printBackground: true }); await c.close(); made.push(`EqualView-one-pager.pdf  ${(statSync(`${dir}EqualView-one-pager.pdf`).size / 1e6).toFixed(1)} MB`); }
} finally { await browser.close(); stop?.(); }
console.log(made.sort().join('\n'));

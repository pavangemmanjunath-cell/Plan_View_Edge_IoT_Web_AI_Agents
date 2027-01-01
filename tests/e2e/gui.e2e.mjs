// GUI tests in a real browser: what a visitor sees and clicks on both websites, without any AI model.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSites, launch, useServer, watchErrors, WEB, BUS, SHOTS } from './harness.mjs';

let stopSites, browser;
before(async () => { stopSites = await startSites(); browser = await launch(); });
after(async () => { await browser?.close(); stopSites?.(); });

async function open(url, viewport = { width: 1400, height: 950 }) {
  const context = await browser.newContext({ viewport });
  await useServer(context, null);
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto(url);
  return { context, page, errors };
}
// Errors that are not ours: the GPU driver's notes in headless Chrome.
const real = errors => errors.filter(e => !/WebGL|GPU stall|GL Driver/.test(e));

test('gui: EqualView says it is a simulation, links its manifest, and runs the 3D view', async () => {
  const { context, page, errors } = await open(WEB);
  try {
    assert.match(await page.title(), /EqualView/);
    assert.match(await page.locator('header').innerText(), /simulation, not connected to any real place/i);
    assert.equal(await page.locator('link[rel="agent-manifest"]').getAttribute('href'), 'agent-manifest.json');
    const canvas = page.locator('.stage .view canvas');
    await canvas.waitFor({ state: 'visible', timeout: 30000 });
    const box = await canvas.boundingBox();
    assert.ok(box.width > 300 && box.height > 300, `3D view is ${box.width}x${box.height}`);
    // The simulation moves: speed it up and the numbers above the 3D view change.
    const hud = page.locator('.hud');
    await page.getByRole('button', { name: '30×' }).click();
    const first = await hud.innerText();
    await page.waitForFunction(t => document.querySelector('.hud').innerText !== t, first, { timeout: 20000 });
    await page.screenshot({ path: `${SHOTS}gui-equalview.png` });
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('gui: the entry page is the simulation desktop: the story plays, and its controls change the simulation', async () => {
  const { context, page, errors } = await open(WEB);
  try {
    assert.equal((await page.locator('.tabs a[aria-current]').innerText()).trim(), 'Simulation desktop');
    const story = page.locator('.stage .view .story');
    await story.waitFor({ timeout: 30000 });
    assert.match(await story.innerText(), /1 of 10/i);
    // The chapter buttons move the story, and the caption says numbers the page worked out.
    await page.locator('.chapters button', { hasText: 'The 1 lakh test' }).click();
    await page.waitForFunction(() => /8 of 10/i.test(document.querySelector('.story').innerText));
    assert.match(await story.innerText(), /average wait is .+\. With them, .+/);
    assert.equal(await page.getByRole('button', { name: 'Play the story' }).count(), 1, 'choosing a chapter pauses the story');
    await page.locator('.chapters button', { hasText: 'Sun and wind' }).click();
    assert.match(await story.innerText(), /Sun and wind cover \d+%/);
    await page.screenshot({ path: `${SHOTS}gui-desktop-story.png` });
    // The desk: a power cut drill and its way back, and a level stopped and run again.
    const desk = page.locator('.desk');
    await desk.getByRole('button', { name: 'Power cut drill' }).click();
    await desk.getByRole('button', { name: /grid back/ }).waitFor();
    assert.match(await desk.locator('.card').filter({ hasText: 'Sun and wind, now' }).innerText(), /standby/);
    await desk.getByRole('button', { name: /grid back/ }).click();
    await desk.getByRole('button', { name: 'Power cut drill' }).waitFor();
    const level = desk.locator('.lv > div').first();
    await level.waitFor({ timeout: 30000 });
    await level.getByRole('button', { name: 'Stop' }).click();
    await page.waitForFunction(() => /Stopped/.test(document.querySelector('.desk .lv > div').innerText), null, { timeout: 15000 });
    await level.getByRole('button', { name: 'Run' }).click();
    await page.waitForFunction(() => /Running/.test(document.querySelector('.desk .lv > div').innerText), null, { timeout: 15000 });
    // A bigger day changes the numbers on the desk.
    const facts = desk.locator('.facts.small');
    const before = await facts.innerText();
    await desk.getByRole('button', { name: /300,000/ }).click();
    await page.waitForFunction(t => document.querySelector('.desk .facts.small').innerText !== t, before);
    await desk.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}gui-desktop-controls.png` });
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('gui: EqualView has an Arrival Bus Desk tab that shows the bus desk from its own site, and links both ways', async () => {
  const { context, page, errors } = await open(`${WEB}/#busdesk`);
  try {
    const frame = page.frameLocator('.busframe');
    await frame.locator('#t-clock').waitFor({ timeout: 30000 });
    assert.equal(new URL(await page.locator('.busframe').getAttribute('src')).origin, new URL(BUS).origin, 'the bus desk stays on its own site');
    assert.match(await frame.locator('#head').innerText(), /7,000 people arrive/);
    await frame.getByRole('button', { name: 'Space the buses', exact: true }).click();
    await frame.locator('#msg').filter({ hasText: /buses are held/ }).waitFor();
    assert.match(await page.locator('.busdesk a.btn').getAttribute('href'), new RegExp(`^${BUS}/`));
    await page.getByRole('button', { name: 'When do the buses bring the most people?' }).click();
    assert.match(await page.locator('.busdesk [role=status]').innerText(), /Press Send|Connect an AI model/);
    await page.screenshot({ path: `${SHOTS}gui-busdesk-tab.png` });
    const bus = await context.newPage();
    await bus.goto(BUS);
    assert.equal(await bus.locator('[data-equalview]').getAttribute('href'), `${WEB}/#busdesk`);
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('gui: every tab opens its own view', async () => {
  const { context, page } = await open(WEB);
  try {
    const tabs = page.locator('.tabs a');
    await tabs.first().waitFor({ timeout: 30000 });
    const list = await tabs.evaluateAll(a => a.map(x => [x.textContent.trim(), x.getAttribute('href')]));
    assert.ok(list.length >= 5, JSON.stringify(list));
    for (const [name, href] of list) {
      const tab = page.locator(`.tabs a[href="${href}"]`);
      await tab.click();
      await page.waitForFunction(h => location.hash === h, href);
      if (href !== '#assistant') await page.waitForFunction(h => document.querySelector(`.tabs a[href="${h}"]`)?.getAttribute('aria-current'), href, { timeout: 10000 }).catch(() => assert.fail(name));
      await page.screenshot({ path: `${SHOTS}gui-tab-${href.slice(1)}.png` });
    }
  } finally { await context.close(); }
});

test('gui: a family books a pass with the buttons, staff check it at the gate, and it can be cancelled', async () => {
  const { context, page, errors } = await open(`${WEB}/#queue`);
  try {
    await page.getByRole('heading', { name: 'Choose your hour, then travel' }).waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'More people' }).click();
    assert.equal(await page.locator('#vqn').innerText(), '5');
    await page.locator('.vq h3:has-text("Quietest hours") + .row button').first().click();
    const pass = page.locator('.pass');
    await pass.waitFor();
    const code = (await pass.locator('b').first().innerText()).trim();
    assert.match(code, /^[A-Z0-9]{5}$/);
    assert.match(await pass.innerText(), /5 people/);
    // When to leave home: a short trip can be made, a very long one cannot.
    await pass.locator('input[type=number]').fill('30');
    assert.match(await pass.innerText(), /Leave by \d\d:\d\d/);
    await page.screenshot({ path: `${SHOTS}gui-pass.png` });
    // The gate knows the pass and gives a clear answer, never an error.
    await page.locator('#gt').fill(code);
    await page.getByRole('button', { name: 'Check pass' }).click();
    const answer = await page.locator('.vq [role=status]').last().innerText();
    assert.match(answer, /Let them in|Do not send them up/);
    assert.doesNotMatch(answer, /wrong|no such/i);
    // A made-up code is refused at the gate, with times offered instead.
    await page.locator('#gt').fill('QQQQQ');
    await page.getByRole('button', { name: 'Check pass' }).click();
    assert.match(await page.locator('.vq [role=status]').last().innerText(), /Do not send them up/);
    await pass.getByRole('button', { name: 'Cancel' }).click();
    await page.locator('.pass').waitFor({ state: 'detached' });
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('gui: the chat panel lets a visitor connect Otari, OpenRouter or their own key', async () => {
  const { context, page } = await open(WEB);
  try {
    await page.locator('#ns-key').waitFor({ state: 'visible', timeout: 30000 });
    for (const name of ['Connect with Otari (US)', 'Connect with Otari (EU)', 'Connect with OpenRouter', 'Save and start']) {
      assert.ok(await page.getByRole('button', { name }).isVisible(), name);
    }
    assert.match(await page.locator('#assistant-status').innerText(), /connect an AI model/i);
    assert.match(await page.locator('.assistant-note').innerText(), /You confirm every change/);
  } finally { await context.close(); }
});

test('gui: no script is blocked by the security policy, and nothing breaks without the server', async () => {
  const { context, page, errors } = await open(WEB);
  try {
    await page.addInitScript(() => { window.__csp = []; addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
    await page.reload();
    await page.locator('.stage .view canvas').waitFor({ timeout: 30000 });
    await page.waitForTimeout(3000);
    assert.deepEqual(await page.evaluate(() => window.__csp), []);
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('gui: on a phone, the page fits the screen and the chat is reachable', async () => {
  const { context, page } = await open(WEB, { width: 390, height: 844 });
  try {
    await page.locator('.stage .view canvas').waitFor({ timeout: 30000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, `the page is ${overflow}px wider than the phone`);
    await page.locator('.tabs a', { hasText: 'Ask the agents' }).click();
    await page.locator('#ns-key').scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#ns-key').isVisible());
    await page.screenshot({ path: `${SHOTS}gui-phone.png` });
  } finally { await context.close(); }
});

test('gui: the bus desk opens on a simulated day: the clock runs, the crowd forms, and spacing ends it', async () => {
  const { context, page, errors } = await open(BUS);
  try {
    const clockNow = page.locator('#t-clock');
    await clockNow.waitFor({ timeout: 30000 });
    const first = await clockNow.innerText();
    await page.waitForFunction(t => document.querySelector('#t-clock').textContent !== t, first, { timeout: 20000 });
    // The busy morning of the planned timetable: people wait at the gate.
    await page.locator('#time').fill('500');
    await page.waitForFunction(() => document.querySelector('#t-clock').textContent === '08:20');
    assert.ok(+(await page.locator('#t-gate').innerText()).replace(/,/g, '') > 1000, 'a crowd waits at 08:20');
    assert.match(await page.locator('#simsum').innerText(), /Planned timetable: at \d\d:\d\d, [\d,]+ people wait/);
    await page.getByRole('button', { name: 'Space the buses', exact: true }).click();
    await page.locator('#time').fill('501');
    await page.waitForFunction(() => document.querySelector('#t-clock').textContent === '08:21');
    assert.ok(+(await page.locator('#t-gate').innerText()).replace(/,/g, '') < 200, 'at most a busload or two at the gate once the buses are spaced');
    assert.ok(parseInt(await page.locator('#t-wait').innerText(), 10) <= 5, 'and they get in within minutes');
    assert.ok(+(await page.locator('#t-held').innerText()) > 0, 'buses wait at their start instead');
    assert.match(await page.locator('#simsum').innerText(), /Spaced timetable: at worst/);
    // The chat sits beside the simulation, with questions ready to ask.
    assert.ok(await page.getByRole('button', { name: 'When do the most people arrive?' }).isVisible());
    await page.screenshot({ path: `${SHOTS}gui-bus-sim.png` });
    await page.getByRole('button', { name: 'Planned timetable' }).click();
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

test('gui: the bus desk spaces its buses to the limit and goes back to the plan', async () => {
  const { context, page, errors } = await open(BUS);
  try {
    const heading = page.locator('#head');
    await heading.waitFor({ timeout: 30000 });
    assert.match(await heading.innerText(), /7,000 people arrive.*serve 4,000/);
    await page.getByLabel('Most people an hour the site can serve').fill('4000');
    await page.getByRole('button', { name: 'Space the buses', exact: true }).click();
    await page.waitForFunction(() => !/7,000 people arrive/.test(document.querySelector('#head').innerText));
    const spaced = await heading.innerText();
    const numbers = (spaced.match(/\d[\d,]*/g) || []).map(n => +n.replace(/,/g, '')).filter(n => n >= 1000);
    assert.ok(numbers.length && numbers.every(n => n <= 4000), spaced);
    await page.screenshot({ path: `${SHOTS}gui-bus-spaced.png` });
    await page.getByRole('button', { name: 'Planned timetable' }).click();
    await page.waitForFunction(() => /7,000 people arrive/.test(document.querySelector('#head').innerText));
    assert.deepEqual(real(errors), []);
  } finally { await context.close(); }
});

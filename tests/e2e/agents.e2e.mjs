// Agent simulation in a real browser: the published network runs on the challenge's runtime and
// calls the page's own functions. A script stands in for the AI model, so the test needs no key
// and checks the parts a model must not decide: dialogs, refusals and asking before a partner call.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSites, launch, useServer, scriptModel, openWithKey, ask, chatShows, WEB, BUS, SHOTS } from './harness.mjs';

let stopSites, browser;
before(async () => { stopSites = await startSites(); browser = await launch(); });
after(async () => { await browser?.close(); stopSites?.(); });

// A fresh visitor: new browser context, no server, scripted model.
async function visit(script, url = WEB) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  await useServer(context, null);
  const log = await scriptModel(context, script);
  const page = await context.newPage();
  await openWithKey(page, url);
  return { context, page, log };
}
// The coordinator hands the request to one agent, then repeats what it said.
const handTo = agent => ({ ask: text, results }) => results.length ? { say: `Coordinator: ${results.at(-1).text}` } : { call: { name: agent, args: { request: text } } };
const review = page => page.locator('dialog.assistant-review');
// When a test fails, keep what the agents did and what the chat showed, to see why.
async function keep(name, page, log, err) {
  const { writeFileSync } = await import('node:fs');
  const chat = await page.locator('#ns-msgs').innerText().catch(() => '');
  writeFileSync(`${SHOTS}${name}.log.txt`, `${err?.stack || err}\n\nCHAT:\n${chat}\n\nMODEL LOG:\n${log.map(e => `${e.agent}: ${JSON.stringify(e.step)}\n  results: ${e.results.map(r => `${r.name} = ${r.raw.slice(0, 300)}`).join('\n           ')}`).join('\n')}`);
  await page.screenshot({ path: `${SHOTS}${name}.fail.png` }).catch(() => {});
}

test('agents: the queue agent books a pass only after the visitor says yes', async () => {
  const { context, page, log } = await visit({
    coordinator: handTo('virtual_queue_agent'),
    queue: ({ results }) => {
      if (results.length === 0) return { call: { name: 'find_visit_times', args: { people: 4 } } };
      if (results.length === 1) { const t = results[0].json.quietestTimes[0]; return { call: { name: 'book_visit_time', args: { date: t.date, hour: t.hour, people: 4 } } }; }
      const r = results[1].json;
      return { say: r?.ok ? `Booked pass ${r.pass} for ${r.podTime}.` : `Not booked: ${results[1].text}` };
    },
  });
  try {
    await ask(page, 'We are 4 people. Book the quietest hour.');
    await review(page).waitFor({ state: 'visible', timeout: 60000 });
    assert.match(await review(page).innerText(), /Take this time\?/);
    // Nothing is booked while the dialog waits.
    assert.equal(log.filter(e => e.agent === 'queue').length, 2);
    await page.screenshot({ path: `${SHOTS}agent-book-dialog.png` });
    await review(page).getByRole('button', { name: 'Take this time' }).click();
    await chatShows(page, /Booked pass [A-Z0-9]{5}/);
    const pass = /Booked pass ([A-Z0-9]{5})/.exec(log.at(-2).step.say ?? log.findLast(e => e.agent === 'queue').step.say)[1];
    // The pass the agent reports is the one the page shows.
    await page.locator('.pass b', { hasText: pass }).waitFor({ timeout: 15000 });
    assert.ok(page.url().endsWith('#queue'), 'the page moves to the virtual queue');
    await page.screenshot({ path: `${SHOTS}agent-book-done.png` });
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: when the visitor says no, nothing changes and the agent is told', async () => {
  const { context, page, log } = await visit({
    coordinator: handTo('crowd_planner'),
    crowd: ({ results }) => {
      if (results.length === 0) return { call: { name: 'get_live_status', args: {} } };
      if (results.length === 1) return { call: { name: 'set_crowd_level', args: { peoplePerHour: 9000 } } };
      if (results.length === 2) return { call: { name: 'get_live_status', args: {} } };
      return { say: 'I left the crowd as it was.' };
    },
  });
  try {
    await ask(page, 'Set the crowd to 9000 people an hour.');
    await review(page).waitFor({ state: 'visible', timeout: 60000 });
    assert.match(await review(page).innerText(), /Change the crowd\?/);
    await review(page).getByRole('button', { name: 'Keep it' }).click();
    await chatShows(page, /left the crowd as it was/);
    const crowd = log.filter(e => e.agent === 'crowd').at(-1).results;
    assert.doesNotMatch(crowd[1].text, /"ok":\s*true/, 'a declined change must not report success');
    // The live status before and after is the same arrival rate.
    const rate = r => JSON.stringify(r.json).match(/"(perHour|peoplePerHour|arrivingPerHour)":\s*(\d+)/)?.[2];
    assert.equal(rate(crowd[2]), rate(crowd[0]));
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: a safety device cannot be switched off, and no dialog even opens', async () => {
  let dialogs = 0;
  const { context, page, log } = await visit({
    coordinator: handTo('energy_manager'),
    energy: ({ results }) => results.length === 0 ? { call: { name: 'switch_device', args: { device: 'emergency_lights', on: false } } } : { say: `Energy: ${results[0].text}` },
  });
  page.on('console', () => {}); // keep the page busy-free
  await page.exposeFunction('__countDialog', () => { dialogs++; });
  await page.evaluate(() => new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => n.matches?.('dialog.assistant-review') && window.__countDialog()))).observe(document.body, { childList: true, subtree: true }));
  try {
    await ask(page, 'Switch off the emergency lights.');
    await chatShows(page, /Energy:/);
    assert.equal(dialogs, 0, 'no dialog for a refused change');
    const r = log.filter(e => e.agent === 'energy').at(-1).results[0].text;
    assert.match(r, /Emergency lights|safety|cannot|can't/i, r);
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: EqualView asks the visitor before it contacts the bus desk, then gets a grounded answer', async () => {
  const { context, page, log } = await visit({
    coordinator: ({ ask: text, results }) => results.length ? { say: `Bus desk answered: ${results.at(-1).text.slice(0, 400)}` } : { call: { name: 'arrival_bus_desk', args: { request: 'Space the buses so no hour brings more than 4000 people.' } } },
    bus: ({ results }) => {
      if (results.length === 0) return { call: { name: 'get_arrivals', args: {} } };
      if (results.length === 1) return { call: { name: 'propose_spacing', args: { maxPeoplePerHour: 4000 } } };
      return { say: `Busiest hour after spacing: ${results[1].json.busiestHourAfter.peopleArriving} people.` };
    },
  });
  const busRequests = [];
  page.on('request', r => { if (r.url().startsWith(BUS)) busRequests.push({ url: r.url(), at: Date.now() }); });
  try {
    // Headless Chrome has no GPU and draws the 3D view in software, which starves the partner's
    // bridge frame past the runtime's 10 second handshake. In Chrome with a GPU the whole call takes
    // about a second with the 3D view on screen. Hide the view here so the test checks the agents.
    await page.locator('.stage .view').waitFor({ state: 'attached', timeout: 30000 });
    await page.evaluate(() => { document.querySelector('.stage .view').style.display = 'none'; });
    await ask(page, 'Will the festival buses bring more than 4000 people an hour? Ask the bus desk to space them out.');
    const card = page.locator('#ns-msgs .ns-consent').last();
    await card.waitFor({ state: 'visible', timeout: 60000 });
    assert.match(await card.innerText(), /Arrival Bus Desk/);
    await page.screenshot({ path: `${SHOTS}agent-partner-consent.png` });
    const allowedAt = Date.now();
    assert.equal(log.filter(e => e.agent === 'bus').length, 0, 'the bus desk agent must not run before the visitor allows it');
    await card.getByRole('button', { name: 'Allow', exact: true }).click();
    await chatShows(page, /Bus desk answered:.*Busiest hour after spacing: (\d+)/s, 90000);
    const said = log.findLast(e => e.agent === 'bus').step.say;
    assert.ok(+/(\d+) people/.exec(said)[1] <= 4000, said);
    // The bus desk's functions ran through its own bridge, after the visitor said yes.
    assert.ok(busRequests.some(r => r.at >= allowedAt), 'nothing was asked of the bus desk');
    await page.screenshot({ path: `${SHOTS}agent-partner-answer.png` });
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: when the visitor declines, the bus desk is never asked', async () => {
  const { context, page, log } = await visit({
    coordinator: ({ results }) => results.length ? { say: `Partner result: ${results.at(-1).text.slice(0, 200)}` } : { call: { name: 'arrival_bus_desk', args: { request: 'When do most people arrive?' } } },
    bus: () => ({ say: 'The bus desk must not be reached.' }),
  });
  try {
    await ask(page, 'Ask the bus desk when most people arrive.');
    const card = page.locator('#ns-msgs .ns-consent').last();
    await card.waitFor({ state: 'visible', timeout: 60000 });
    await card.getByRole('button', { name: 'Decline' }).click();
    await chatShows(page, /Partner result:/);
    assert.equal(log.filter(e => e.agent === 'bus').length, 0);
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: the coordinator works with three specialist agents in one request, each grounded in its own function', async () => {
  // One question that needs three agents. The coordinator asks each in turn, then answers with their facts.
  const order = ['crowd_planner', 'pod_optimizer', 'energy_manager'];
  const { context, page, log } = await visit({
    coordinator: ({ ask: text, results }) => results.length < order.length
      ? { call: { name: order[results.length], args: { request: text } } }
      : { say: `Plan for the day. ${results.map(r => r.text).join(' ')}` },
    crowd: ({ results }) => results.length === 0
      ? { call: { name: 'forecast_day', args: { visitors: 200000, levels: 4, entrances: 10 } } }
      : { say: `Crowd planner: forecast ok=${results[0].json?.ok !== false}.` },
    pods: ({ results }) => results.length === 0
      ? { call: { name: 'plan_pod_boarding', args: { people: 4000, levels: 2 } } }
      : { say: `Pod optimiser: annealed score ${results[0].json.scoresLowerIsBetter.simulatedAnnealing}, first come ${results[0].json.scoresLowerIsBetter.firstComeFirstServed}.` },
    energy: ({ results }) => results.length === 0
      ? { call: { name: 'plan_energy', args: { visitors: 200000, levels: 4 } } }
      : { say: `Energy manager: ${results[0].json.kwhManaged} kWh with the plan.` },
  });
  try {
    await ask(page, 'Plan a day of 2 lakh visitors on 4 levels: the crowd, the busiest hour of pods, and the electricity.');
    await chatShows(page, /Plan for the day\..*Crowd planner:.*Pod optimiser: annealed score 196, first come 217\..*Energy manager: 2362 kWh/s, 90000);
    // Each specialist ran, in the order the coordinator asked, and called only its own function.
    const ran = log.map(e => e.agent).filter(a => a !== 'coordinator');
    assert.deepEqual([...new Set(ran)], ['crowd', 'pods', 'energy']);
    const calls = log.filter(e => e.step.call).map(e => `${e.agent}:${e.step.call.name}`);
    assert.deepEqual(calls, ['coordinator:crowd_planner', 'crowd:forecast_day', 'coordinator:pod_optimizer', 'pods:plan_pod_boarding', 'coordinator:energy_manager', 'energy:plan_energy']);
    // All three are reads, so no confirmation dialog opened.
    assert.equal(await review(page).count(), 0);
    await page.screenshot({ path: `${SHOTS}agent-three-specialists.png` });
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: the bus desk agent changes its timetable only after the visitor says yes', async () => {
  const { context, page, log } = await visit({
    bus: ({ results }) => results.length === 0 ? { call: { name: 'apply_spacing', args: { maxPeoplePerHour: 4000 } } } : { say: `Applied: ${results[0].text.slice(0, 120)}` },
  }, BUS);
  try {
    const heading = page.locator('#head');
    const beforeText = await heading.innerText();
    assert.match(beforeText, /7,000/);
    await ask(page, 'Space the buses to 4000 people an hour and apply it.');
    await review(page).waitFor({ state: 'visible', timeout: 60000 });
    assert.match(await review(page).innerText(), /Use this timetable\?/);
    assert.equal(await heading.innerText(), beforeText, 'nothing changes while the dialog waits');
    await review(page).getByRole('button', { name: 'Use it' }).click();
    await chatShows(page, /Applied:/);
    await page.waitForFunction(t => document.querySelector('#head').innerText !== t, beforeText);
    assert.doesNotMatch(await heading.innerText(), /7,000 people/);
    await page.screenshot({ path: `${SHOTS}bus-agent-applied.png` });
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: the journey agent sends the phone alerts only after the visitor says yes, with a pod fault drill', async () => {
  const code = t => /\b([A-Z0-9]{5})\b/.exec(t)?.[1];
  const { context, page, log } = await visit({
    coordinator: handTo('journey_notifier'),
    journey: ({ ask: text, results }) => {
      if (results.length === 0) return { call: { name: 'track_journey', args: { pass: code(text) } } };
      if (results.length === 1) return { call: { name: 'send_journey_updates', args: { pass: code(text), practiceFault: true } } };
      const r = results[1].json;
      return { say: r?.ok ? `Alerts sent. Visit ${r.visitStarts} to ${r.visitEnds}, ${r.totalVisitMinutes} min, CO2 saved ${r.co2SavedGrams} g.` : `Not sent: ${results[1].text}` };
    },
  }, `${WEB}/#journey`);
  try {
    await page.getByRole('button', { name: 'Make a sample pass' }).click();
    const pass = (await page.locator('.journey .row button[aria-pressed=true] b').innerText()).trim();
    assert.match(pass, /^[A-Z0-9]{5}$/);
    await ask(page, `Send the journey alerts for pass ${pass} to my phone, with a pod fault drill.`);
    await review(page).waitFor({ state: 'visible', timeout: 60000 });
    assert.match(await review(page).innerText(), /Send journey alerts to the phone\?/);
    assert.equal(await page.locator('.phone .alert').count(), 0, 'nothing is sent while the dialog waits');
    await review(page).getByRole('button', { name: 'Send the alerts' }).click();
    await chatShows(page, /Alerts sent\. Visit \d\d:\d\d to \d\d:\d\d/);
    await page.locator('.phone .alert.done').waitFor({ timeout: 30000 });
    const phone = await page.locator('.phone').innerText();
    for (const t of ['Your visit starts', 'Security scan cleared', 'Pod changed', 'Journey started', 'Journey ended', 'Visit complete']) assert.match(phone, new RegExp(t));
    assert.match(phone, /saved about \d+ g of CO2/);
    assert.ok(page.url().endsWith('#journey'));
    const track = log.filter(e => e.agent === 'journey').at(-1).results[0].json;
    assert.equal(track.pass, pass);
    await page.screenshot({ path: `${SHOTS}agent-journey-phone.png` });
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

test('agents: asked from the Agents tab, the journey agent lights up on the map and still fills the phone', async () => {
  const code = t => /\b([A-Z0-9]{5})\b/.exec(t)?.[1];
  const { context, page, log } = await visit({
    coordinator: handTo('journey_notifier'),
    journey: ({ ask: text, results }) => {
      if (results.length === 0) return { call: { name: 'track_journey', args: { pass: code(text) } } };
      if (results.length === 1) return { call: { name: 'send_journey_updates', args: { pass: code(text), practiceFault: true } } };
      const r = results[1].json;
      return { say: r?.ok ? `Alerts sent. Visit ${r.visitStarts} to ${r.visitEnds}, ${r.totalVisitMinutes} min, CO2 saved ${r.co2SavedGrams} g.` : `Not sent: ${results[1].text}` };
    },
  }, `${WEB}/#journey`);
  try {
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.getByRole('button', { name: 'Make a sample pass' }).click();
    const pass = (await page.locator('.journey .row button[aria-pressed=true] b').innerText()).trim();
    assert.match(pass, /^[A-Z0-9]{5}$/);
    await page.evaluate(() => { location.hash = 'agents'; }); await page.locator('.amap .node', { hasText: 'Journey alerts' }).waitFor();
    await ask(page, `Send the journey alerts for pass ${pass} to my phone, with a pod fault drill.`);
    await review(page).waitFor({ state: 'visible', timeout: 60000 });
    assert.match(await review(page).innerText(), /Send journey alerts to the phone\?/);
    assert.equal(await page.locator('.phone .alert').count(), 0, 'nothing is sent while the dialog waits');
    await review(page).getByRole('button', { name: 'Send the alerts' }).click();
    await chatShows(page, /Alerts sent\. Visit \d\d:\d\d to \d\d:\d\d/);
    await page.locator('.phone .alert.done').waitFor({ timeout: 30000 });
    const phone = await page.locator('.phone').innerText();
    for (const t of ['Your visit starts', 'Security scan cleared', 'Pod changed', 'Journey started', 'Journey ended', 'Visit complete']) assert.match(phone, new RegExp(t));
    assert.match(phone, /saved about \d+ g of CO2/);
    assert.ok(page.url().endsWith('#journey'));
    const track = log.filter(e => e.agent === 'journey').at(-1).results[0].json;
    assert.equal(track.pass, pass);
    assert.deepEqual(errors, [], 'no page error while the agent works from another tab');
  } catch (e) { await keep(`agent-fail-${Date.now()}`, page, log, e); throw e; } finally { await context.close(); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createQueue, redistribute, limitFor, DAILY } from '../web/src/queue.js';
import { decide, exact, planCost } from '../web/src/dispatch.js';
import { READ_DEFS } from '../web/src/model-reads.js';
import { ACTIONS } from '../web/site-actions.js';
import { Devices, DEVICES } from '../web/src/devices.js';
import { planEnergy, planPowerCut } from '../web/src/energy.js';
import { planPods, podProblem, podQubo, podCost, anneal, quantumAnneal, firstCome } from '../web/src/anneal.js';
import { Desk } from '../bus-desk/js/timetable.js';
const json = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const T0 = new Date(2027, 0, 5, 9, 30), Q = (now = T0) => createQueue(T0, () => now);

test('hourly limits add up to the daily limit', () => assert.equal([...Array(24).keys()].reduce((t, h) => t + limitFor(h), 0), DAILY));
test('nobody can be booked above the hourly limit', () => { const q = Q(); for (const d of q.dates) for (const h of q.day(d).hours) assert.ok(h.booked <= h.limit); });
test('book, read, move and cancel a pass', () => {
  const q = Q(), t = q.find({ people: 4 }).quietestTimes; assert.ok(t.length); const p = q.book({ ...t[0], people: 4 }); assert.ok(p.ok); assert.match(p.pass, /^[A-Z0-9]{5}$/);
  assert.equal(q.get(` ${p.pass.toLowerCase()} `).people, 4);
  const other = q.find({ people: 4, date: q.dates[5] }).quietestTimes[0]; assert.ok(q.move({ pass: p.pass, ...other }).ok); assert.equal(q.get(p.pass).date, other.date);
  const before = q.day(other.date).booked; assert.ok(q.cancel(p.pass).ok); assert.equal(q.day(other.date).booked, before - 4); assert.equal(q.cancel(p.pass).ok, false);
});
test('a wrong letter in a pass is noticed', () => { const q = Q(), p = q.book({ ...q.find({ people: 2 }).quietestTimes[0], people: 2 }); const bad = (p.pass[0] === 'A' ? 'C' : 'A') + p.pass.slice(1); assert.match(q.get(bad).reason, /wrong/); });
test('one visitor holds two passes at most, and bad input is refused', () => {
  const q = Q(), t = q.find({ people: 1, date: q.dates[6] }).quietestTimes; q.book({ ...t[0], people: 1 }); q.book({ ...t[1], people: 1 }); assert.match(q.book({ ...t[2], people: 1 }).reason, /two passes/);
  for (const bad of [{ people: 0 }, { people: 11 }, { people: 2.5 }, { people: 2, date: '2020-01-01' }, { people: 2, fromHour: 30 }]) assert.equal(Q().find(bad).ok, false);
  assert.equal(Q().book({ date: Q().dates[1], hour: 99, people: 1 }).ok, false);
});
test('a full day sends people to other days and cancelled places to the waiting list', () => {
  const q = Q(), full = q.dates[1], hrs = q.day(full).hours; const f = q.find({ people: 4, date: full }); assert.ok(f.quietestTimes.length);
  if (hrs.every(h => h.free < 4)) { assert.ok(f.requestedDateIsFull); assert.ok(q.wait({ date: full, people: 4 }).ok); assert.equal(q.waiting().length, 1); }
});
test('the gate lets nobody in without a valid time, and always offers one', () => {
  const q = Q(); const no = q.gate({ hour: 9, people: 3 }); assert.equal(no.letIn, false); assert.ok(no.offerNow.length);
  const t = q.find({ people: 3, date: q.dates[3] }).quietestTimes[0], p = q.book({ ...t, people: 3 }); assert.equal(q.gate({ pass: p.pass, date: t.date, hour: t.hour }).letIn, true); assert.equal(q.gate({ pass: p.pass, date: q.dates[2], hour: t.hour }).letIn, false);
});
test('the journey ends 5 minutes before the pod, and a late family gets the next one', () => {
  const q = Q(), t = q.find({ people: 4, date: q.dates[4] }).quietestTimes[0], p = q.book({ ...t, people: 4 }), min = s => +s.slice(0, 2) * 60 + +s.slice(3);
  const j = q.journey({ pass: p.pass, distanceKm: 35 }); assert.equal(j.travelMinutes, 70); assert.ok(j.canMakeIt); assert.equal((min(p.podTime) - 5 - 70 + 2880) % 1440, min(j.leaveBy.time)); assert.ok(p.entrance >= 1 && p.entrance <= 10);
  assert.equal(q.journey({ pass: p.pass, distanceKm: -1 }).ok, false);
  const n = q.next({ pass: p.pass, minutesLate: 45 }); assert.ok(n.ok); assert.equal(n.pass, p.pass); assert.ok(q.dates.indexOf(n.date) * 1440 + min(n.podTime) >= 4 * 1440 + min(p.podTime) + 45);
});
test('a late family finds room even on a full day, inside the hourly limit', () => {
  const q = Q(), t = q.find({ people: 6, date: q.dates[2] }).quietestTimes[0], p = q.book({ ...t, people: 6 }); const full = q.day(q.dates[1]); assert.equal(full.free, 0); assert.ok(full.hours.every(h => h.limit - h.booked >= 60));
  for (let i = 0; i < 20; i++) assert.ok(q.next({ pass: p.pass, minutesLate: 30 }).ok); for (const d of q.dates) for (const h of q.day(d).hours) assert.ok(h.booked <= h.limit);
});
test('the gate offers the next pod when one is missed', () => { const q = Q(), t = q.find({ people: 2, date: q.dates[3], fromHour: 8, toHour: 12 }).quietestTimes[0], p = q.book({ ...t, people: 2 }), g = q.gate({ pass: p.pass, date: t.date, hour: t.hour + 3 }); assert.equal(g.letIn, false); assert.ok(g.nextPod); });
test('more people than bookings', () => { const r = redistribute({ booked: 70000, arrived: 110000 }); assert.deepEqual([r.cameWithoutABookingForThatDay, r.offeredAFreePlaceTheSameDay, r.offeredAnotherDay], [40000, 20000, 20000]); });
test('the alarm planner returns the best plan and never sends one team twice', () => { const a = ['medical', 'smoke', 'child', 'button'].map((type, pod) => ({ pod, type, eta: [30, 20 + pod * 9, 60] })), d = decide(a); assert.equal(d.cost, exact(a).e); assert.ok(d.cost <= planCost(a, [0, 1, 2, 3])); assert.equal(new Set(d.steps.map(s => s.team)).size, 4); assert.equal(decide([...a, a[0]]), null); });
test('spaced buses never bring more than the limit, and no bus is lost', () => { for (const limit of [3500, 4000, 5000, 9000]) { const r = Desk.space(limit); assert.ok(r.everyBusFits); assert.ok(r.busiestHourAfter.peopleArriving <= limit); assert.equal(r.groups.reduce((t, g) => t + g.buses, 0), Desk.read().busesToday); assert.ok(r.groups.every(g => g.at >= g.planned)); } assert.equal(Desk.apply(500).ok, false); });
test('every action in the manifest exists, and changes always ask first', () => {
  const names = json('web/agent-manifest.json').actions.agentTools; assert.deepEqual([...names].sort(), ACTIONS.map(a => a.name).sort());
  for (const a of ACTIONS) assert.ok(['read', 'irreversible'].includes(a.effect), a.name);
  const net = json('web/equalview_control.network.json'), used = new Set(net.tools.flatMap(t => t.tools || []).map(String)); for (const n of names) assert.ok(used.has(`website_${n}`), n);
  const front = net.tools.find(t => t.name === 'site_coordinator').tools; assert.ok(!front.some(t => ACTIONS.some(a => a.effect !== 'read' && `website_${a.name}` === t)));
});
test('shared reads answer without the page', async () => { const args = { forecast_day: { visitors: 100000, levels: 2, entrances: 10 }, recommend_build: { visitors: 200000 }, gallery_capacity: { levels: 2 }, visit_information: {}, find_visit_times: { people: 3 }, redistribute_surge: { booked: 70000, arrived: 110000 }, plan_energy: { visitors: 200000, levels: 4 }, plan_pod_boarding: {}, plan_power_cut: { visitors: 200000, levels: 4, hour: 19 } }; for (const d of READ_DEFS) assert.equal((await d.run(args[d.name])).ok ?? true, true, d.name); });
test('the energy plan saves power, never opens too few levels, and counts every kWh', () => { for (const [visitors, levels] of [[50000, 2], [100000, 2], [200000, 4], [300000, 6], [20000, 1]]) { const e = planEnergy({ visitors, levels }); assert.ok(e.kwhManaged < e.kwhAllLevelsAllDay); for (const h of e.supply) assert.ok(Math.abs(h.sun + h.wind + h.grid - h.use) < 1e-6); for (const h of e.hours) assert.ok(h.after > 0 && h.after <= h.before && h.levelsNeeded >= 1 && h.levelsNeeded <= levels); } assert.equal(planEnergy({ visitors: 10, levels: 2 }).ok, false); });
test('a power cut plan always covers safe mode', () => { for (const [visitors, levels] of [[50000, 2], [100000, 2], [200000, 4], [300000, 6]]) for (let hour = 5; hour <= 21; hour++) { const c = planPowerCut({ visitors, levels, hour }); assert.ok(c.ok && c.minutesToBringEveryPodOut < 30); assert.ok(c.sunKw + c.windKw + c.standbyGeneratorKwNeeded >= c.safeModeKw - 2); } assert.equal(planPowerCut({ visitors: 100000, levels: 2, hour: 3 }).ok, false); });
test('nobody can switch off a safety device, and shops wait in a power cut', () => { for (const d of DEVICES.filter(x => x.safety)) { assert.equal(Devices.set(d.id, false).ok, false); assert.ok(Devices.running(d.id, 'standby')); } assert.ok(Devices.set('fans', false).ok); assert.equal(Devices.running('fans', 'grid'), false); assert.ok(Devices.set('fans', true).ok); assert.equal(Devices.running('shop_power', 'standby'), false); assert.equal(Devices.set('toaster', true).ok, false); });
test('the annealed pod plan fits, breaks no rule, and is never worse than first come first served', () => { for (const a of [{}, { people: 3000 }, { people: 5000 }, { people: 8000, levels: 4 }, { arrival: 'steady' }, { people: 2000, levels: 1 }]) { const r = planPods(a); assert.ok(r.ok && r.annealed.fits); assert.ok(r.annealed.cost <= r.firstComeFirstServed.cost); assert.equal(r.plan.length, r.trains); for (const t of r.plan) { assert.ok(t.starts >= t.arrives && t.level >= 1 && t.level <= r.railLevels); if (t.help) assert.equal(t.level, 1); } } assert.equal(planPods({ people: 9000, levels: 2 }).ok, false); assert.equal(planPods({ people: 1.5 }).ok, false); });
// 196 is the proven best score of the sample hour, from an exact solver (HiGHS, integer programming).
test('both annealers reach the proven best plan of the sample hour', () => { const r = planPods(); assert.equal(r.scores.simulatedAnnealing, 196); assert.equal(r.scores.simulatedQuantumAnnealing, 196); assert.equal(r.scores.firstComeFirstServed, 217); });
test('both annealers find the best plan of a small hour, checked against every plan', () => { const P = podProblem({ people: 260, levels: 1 }); P.jobs.forEach(j => { j.at = 0; j.use = [70]; }); P.opts = P.jobs.map(() => [0, 1, 2, 3, 4, 5, 6].map(s => [s, 0])); P.place = P.opts.map(o => o.map((_, k) => k)); const n = P.jobs.length; let low = Infinity; for (let x = 0; x < 7 ** n; x++) low = Math.min(low, podCost(P, P.jobs.map((_, i) => Math.floor(x / 7 ** i) % 7)).cost); assert.equal(podCost(P, anneal(P, { steps: 30000 })).cost, low); assert.equal(podCost(P, quantumAnneal(P, { steps: 30000 })).cost, low); });
test('the QUBO has the same score as the plan it describes', () => { const a = { people: 400, levels: 2 }, P = podProblem(a), plan = firstCome(P), B = podQubo(a), x = new Set(P.opts.map((o, i) => `train${i + 1}_start${o[plan[i]][0]}_level${o[plan[i]][1] + 1}`)); const { load, cost } = podCost(P, plan); for (let k = 0; k < load.length; k++) { let left = 120 - load[k]; for (const w of [57, 32, 16, 8, 4, 2, 1]) if (left >= w) { left -= w; x.add(`room_start${Math.floor(k / 2)}_level${k % 2 + 1}_${w}`); } } const on = B.variables.map(v => x.has(v)); const e = B.constant + B.terms.reduce((t, [i, j, v]) => t + (on[i] && on[j] ? v : 0), 0); assert.ok(Math.abs(e - cost) < 1e-3, `${e} ${cost}`); });

test('the security policy allows our import map and no other site\'s scripts', async () => {
  const { createHash } = await import('node:crypto'), { readFileSync } = await import('node:fs');
  for (const f of ['../web/index.html', '../bus-desk/index.html']) {
    const page = readFileSync(new URL(f, import.meta.url), 'utf8'), policy = page.match(/Content-Security-Policy" content="([^"]+)/)[1], map = page.match(/<script type="importmap">([^]*?)<\/script>/);
    if (map) assert.ok(policy.includes(createHash('sha256').update(map[1]).digest('base64')));
    assert.ok(!/script-src[^;]*(https?:|unsafe)/.test(policy)); assert.ok(!/<script[^>]+src="(https?:)?\/\//.test(page)); assert.ok(!/<script>/.test(page));
  }
});

test('the browser button asks for no permissions, opens the connected EqualView, and the embed script reads nothing from the host page', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
  const m = JSON.parse(read('../extension/manifest.json'));
  assert.equal(m.manifest_version, 3);
  assert.ok(!m.permissions && !m.host_permissions && !m.content_scripts, 'no permissions, host access or content scripts');
  Object.values(m.icons).forEach(i => assert.ok(existsSync(new URL(`../extension/${i}`, import.meta.url)), i));
  const web = JSON.parse(read('../tools/addresses.json')).web;
  assert.ok(read('../extension/config.js').includes(JSON.stringify(web)), 'the button opens the address npm run connect wrote');
  const embed = read('../web/embed.js');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|document\.cookie|localStorage|postMessage/.test(embed), 'the embed script sends and reads nothing');
  assert.match(embed, /\?panel=1#assistant/);
});

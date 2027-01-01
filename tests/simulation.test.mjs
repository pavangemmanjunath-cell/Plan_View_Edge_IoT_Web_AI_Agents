// Simulation tests: many random days, visitors and alarms, with a fixed seed so a failure can be repeated.
// Each test checks rules that must hold whatever the numbers are, not one example answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, limitFor, DAILY } from '../web/src/queue.js';
import { simulate } from '../web/src/engine.js';
import { decide, exact, planCost, TYPES } from '../web/src/dispatch.js';
import { planEnergy, planPowerCut } from '../web/src/energy.js';
import { Desk, GROUPS, gateDay, DAY } from '../bus-desk/js/timetable.js';

// A small seeded random generator (mulberry32), so every run sees the same "random" cases.
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SEED = Number(process.env.SIM_SEED || 20270111);
const pick = (r, list) => list[Math.floor(r() * list.length)];
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const T0 = new Date(2027, 0, 5, 9, 30);

// Checks that one queue state keeps every limit.
function assertQueueLimits(q, where) {
  for (const d of q.dates) {
    const day = q.day(d);
    let total = 0;
    for (const h of day.hours) {
      assert.ok(h.booked >= 0, `${where}: ${d} ${h.hour}:00 has ${h.booked} booked`);
      assert.ok(h.booked <= h.limit, `${where}: ${d} ${h.hour}:00 has ${h.booked} of ${h.limit}`);
      assert.equal(h.limit, limitFor(h.hour));
      total += h.booked;
    }
    assert.ok(total <= DAILY, `${where}: ${d} has ${total} booked, over the daily limit`);
  }
}

test('simulation: 3,000 random queue actions never break an hourly limit or throw', () => {
  const r = rng(SEED);
  const q = createQueue(T0, () => T0);
  const passes = [];
  let ok = 0, refused = 0;
  for (let i = 0; i < 3000; i++) {
    const people = r() < 0.08 ? pick(r, [0, -1, 11, 2.5, 100]) : int(r, 1, 10);
    const date = r() < 0.05 ? '2020-01-01' : pick(r, q.dates);
    const hour = r() < 0.05 ? pick(r, [-1, 24, 99, 3.5]) : int(r, 0, 23);
    const pass = passes.length && r() < 0.9 ? pick(r, passes) : pick(r, ['', 'ZZZZZ', 'abcde', '12345678']);
    const op = pick(r, ['find', 'book', 'book', 'move', 'cancel', 'next', 'wait', 'gate', 'journey', 'get']);
    let res;
    assert.doesNotThrow(() => {
      if (op === 'find') res = q.find({ people, date });
      else if (op === 'book') {
        const t = q.find({ people: Math.max(1, Math.min(10, Math.round(people) || 1)), date }).quietestTimes || [];
        res = q.book(t.length && r() < 0.8 ? { ...pick(r, t), people } : { date, hour, people });
        if (res.ok) passes.push(res.pass);
      } else if (op === 'move') res = q.move({ pass, date, hour });
      else if (op === 'cancel') res = q.cancel(pass);
      else if (op === 'next') res = q.next({ pass, minutesLate: int(r, 0, 600) });
      else if (op === 'wait') res = q.wait({ date, people });
      else if (op === 'gate') res = q.gate({ pass: r() < 0.5 ? pass : undefined, date, hour: int(r, 0, 23), people: int(r, 1, 10) });
      else if (op === 'journey') res = q.journey({ pass, distanceKm: int(r, -10, 3500) });
      else res = q.get(pass);
    }, `action ${i} (${op}) threw`);
    assert.equal(typeof res, 'object', `action ${i} (${op}) returned nothing`);
    if (res.ok === false) {
      refused++;
      assert.equal(typeof res.reason, 'string', `action ${i} (${op}) refused without a reason`);
      assert.ok(res.reason.length > 0);
    } else ok++;
    if (i % 50 === 0) assertQueueLimits(q, `after action ${i}`);
  }
  assertQueueLimits(q, 'at the end');
  // The sweep must have exercised both paths, or it proves little.
  assert.ok(ok > 300 && refused > 100, `ok ${ok}, refused ${refused}`);
});

test('simulation: a refused queue action changes nothing', () => {
  const q = createQueue(T0, () => T0);
  const snapshot = () => JSON.stringify(q.dates.map(d => q.day(d).hours.map(h => h.booked)));
  const before = snapshot();
  for (const bad of [
    () => q.book({ date: q.dates[2], hour: 99, people: 2 }),
    () => q.book({ date: '2020-01-01', hour: 10, people: 2 }),
    () => q.book({ date: q.dates[2], hour: 10, people: 0 }),
    () => q.book({ date: q.dates[2], hour: 10, people: 11 }),
    () => q.move({ pass: 'ZZZZZ', date: q.dates[3], hour: 10 }),
    () => q.cancel('ZZZZZ'),
    () => q.next({ pass: 'ZZZZZ', minutesLate: 30 }),
  ]) { const r = bad(); assert.equal(r.ok, false); assert.equal(snapshot(), before, r.reason); }
});

test('simulation: 80 random day builds give sane, finite results, and booking never makes waits worse', () => {
  const r = rng(SEED + 1);
  const keys = ['waitAvg', 'waitP95', 'waitMax', 'finishHour', 'doorToDoor', 'galleryPerHour', 'fleet', 'queuePeak', 'freeView'];
  for (let i = 0; i < 80; i++) {
    const a = { people: int(r, 1000, 500000), levels: int(r, 1, 6), gates: int(r, 2, 60), seats: pick(r, [4, 5, 6]) };
    const withBooking = simulate({ ...a, booked: true }), walkIn = simulate({ ...a, booked: false });
    for (const res of [withBooking, walkIn]) {
      for (const k of keys) assert.ok(Number.isFinite(res[k]) && res[k] >= 0, `${JSON.stringify(a)}: ${k} = ${res[k]}`);
      assert.ok(res.waitAvg <= res.waitP95 + 1e-9 && res.waitP95 <= res.waitMax + 1e-9, `${JSON.stringify(a)}: waits out of order`);
      // A build too small for the crowd runs past midnight: that is how the model says "too small".
      assert.ok(res.served <= a.people, `${JSON.stringify(a)}: served more people than came`);
    }
    assert.ok(withBooking.waitAvg <= walkIn.waitAvg + 1e-6, `${JSON.stringify(a)}: booked ${withBooking.waitAvg} > walk-in ${walkIn.waitAvg}`);
  }
});

test('simulation: the same inputs always give the same day', () => {
  const a = { people: 150000, levels: 3, gates: 14, booked: true };
  assert.deepEqual(simulate(a), simulate(a));
});

test('simulation: bus spacing for every limit from 2,000 to 10,000 keeps every bus and never runs early', () => {
  const plan = Desk.read();
  for (let limit = 2000; limit <= 10000; limit += 250) {
    const s = Desk.space(limit);
    assert.equal(s.ok, true, `limit ${limit}`);
    // Every bus either gets a slot or is counted as without one: none disappears.
    assert.equal(s.groups.reduce((t, g) => t + g.buses, 0) + s.busesWithoutASlot, plan.busesToday, `limit ${limit}: buses lost`);
    assert.ok(s.groups.every(g => g.at >= g.planned), `limit ${limit}: a bus leaves before its planned time`);
    assert.ok(s.busiestHourAfter.peopleArriving <= limit, `limit ${limit}: peak ${s.busiestHourAfter.peopleArriving}`);
    if (!s.everyBusFits) {
      assert.ok(s.busesWithoutASlot > 0, `limit ${limit}: does not fit, but no bus is left over`);
      const applied = Desk.apply(limit);
      assert.equal(applied.ok, false, `limit ${limit}: a plan that leaves buses behind was applied`);
      assert.match(applied.reason, /no slot/);
    }
    assert.ok(s.busiestHourAfter.peopleArriving <= s.busiestHourBefore.peopleArriving, `limit ${limit}: spacing made the peak worse`);
  }
  // Applying a plan and going back gives the planned day again.
  assert.ok(Desk.apply(4000).ok);
  assert.ok(Desk.reset().ok);
  assert.deepEqual(Desk.read(), plan);
});

test('simulation: 400 random alarm drills get the best plan, with each team sent once', () => {
  const r = rng(SEED + 2), types = Object.keys(TYPES);
  for (let i = 0; i < 400; i++) {
    const n = int(r, 1, 3);
    const alarms = Array.from({ length: n }, (_, pod) => ({ pod, type: pick(r, types), eta: [int(r, 5, 120), int(r, 5, 120), int(r, 5, 120)] }));
    const d = decide(alarms);
    assert.ok(d, `drill ${i}`);
    assert.equal(d.cost, exact(alarms).e, `drill ${i}: not the best plan`);
    assert.equal(d.steps.length, n);
    assert.equal(new Set(d.steps.map(s => s.team)).size, n, `drill ${i}: one team sent twice`);
    assert.ok(d.steps.every(s => s.lift >= 0 && s.lift <= 2 && s.team >= 0 && s.team <= 3));
    // No plan in the first 50 is better than the chosen one.
    for (let c = 0; c < Math.min(50, 12 ** n); c++) {
      const plan = []; let x = c; for (let k = 0; k < n; k++) { plan.push(x % 12); x = Math.floor(x / 12); }
      assert.ok(planCost(alarms, plan) >= d.cost - 1e-9, `drill ${i}: plan ${plan} beats the chosen one`);
    }
  }
  assert.equal(decide([]), null);
});

test('simulation: energy plans count every kWh, and power cut plans cover safe mode, for random days', () => {
  const r = rng(SEED + 3);
  for (let i = 0; i < 40; i++) {
    const visitors = int(r, 20000, 300000), levels = int(r, 1, 6);
    const e = planEnergy({ visitors, levels });
    assert.ok(e.kwhManaged <= e.kwhAllLevelsAllDay + 1e-6, `${visitors}/${levels}: managed uses more than all levels`);
    for (const h of e.supply) assert.ok(Math.abs(h.sun + h.wind + h.grid - h.use) < 1e-6, `${visitors}/${levels}: hour does not add up`);
    const c = planPowerCut({ visitors, levels, hour: int(r, 5, 21) });
    assert.ok(c.ok, `${visitors}/${levels}: power cut plan refused`);
    assert.ok(c.minutesToBringEveryPodOut < 30, `${visitors}/${levels}: ${c.minutesToBringEveryPodOut} minutes to bring pods out`);
    assert.ok(c.sunKw + c.windKw + c.standbyGeneratorKwNeeded >= c.safeModeKw - 2, `${visitors}/${levels}: safe mode not covered`);
  }
});

test('simulation: the bus desk gate day keeps every bus and person, and spacing ends the crowd at the gate', () => {
  for (let limit = 2500; limit <= 10000; limit += 250) {
    const planned = gateDay(GROUPS, limit);
    assert.equal(planned.buses.length, 653);
    assert.ok(planned.buses.every(b => b.depart < b.arrive && b.heldFrom === b.depart), 'a planned bus is never held');
    assert.equal(planned.waiting.length, DAY.to - DAY.from + 1);
    assert.ok(planned.waiting.every(w => Number.isFinite(w) && w >= 0));
    const s = Desk.space(limit);
    if (!s.everyBusFits) continue;
    const spaced = gateDay(s.groups, limit);
    assert.equal(spaced.buses.length, 653, `${limit}: no bus is lost`);
    assert.ok(spaced.buses.every(b => b.heldFrom <= b.depart), `${limit}: a bus is held only before it leaves`);
    assert.ok(spaced.worst.waitMinutes <= 5, `${limit}: the spaced day keeps the gate wait short, got ${spaced.worst.waitMinutes} min`);
    assert.ok(spaced.worst.peopleWaiting <= planned.worst.peopleWaiting, `${limit}: spacing never makes the crowd bigger`);
  }
  assert.equal(gateDay(GROUPS, 0).ok, false);
});

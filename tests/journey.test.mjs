// The journey agent's functions: one family's visit from the security scan to the exit pod, and its phone alerts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from '../web/src/queue.js';
import { planJourney, alertsFor, co2For, createJourneys, JOURNEY } from '../web/src/journey.js';

const T0 = new Date(2027, 0, 5, 9, 30);
const booked = () => {
  const q = createQueue(T0, () => T0), d = q.dates[2], t = q.find({ date: d, people: 4 }).quietestTimes[0];
  const p = q.book({ date: t.date, hour: t.hour, people: 4 });
  assert.ok(p.ok, p.reason);
  return { q, p };
};
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

test('journey: the stages run in order from the scan to the exit pod, and the times add up', () => {
  const { q, p } = booked();
  for (const levels of [1, 2, 3, 6]) {
    const j = planJourney(q.get(p.pass), { levels, seats: 4, freeViewSeconds: 120 });
    assert.equal(j.ok, true);
    assert.ok(j.level >= 1 && j.level <= levels);
    assert.deepEqual(j.stages.map(s => s.stage), ['Arrive', 'Security scan cleared', 'Journey starts', 'At the gallery', 'Journey ends', 'Visit complete']);
    const at = j.stages.map(s => mins(s.at));
    for (let i = 1; i < at.length; i++) assert.ok((at[i] - at[i - 1] + 1440) % 1440 >= 0 && (at[i] - at[i - 1] + 1440) % 1440 < 120, `${levels} levels: stage ${i} goes back in time`);
    assert.equal(j.journeyStarts, p.podTime);
    assert.equal(j.visitStarts, j.stages[0].at);
    assert.equal(j.visitEnds, j.stages.at(-1).at);
    assert.ok(j.totalVisitMinutes > j.minutesInPod && j.minutesInPod > 0);
    assert.ok(Math.abs(((mins(j.visitEnds) - mins(j.visitStarts) + 1440) % 1440) - j.totalVisitMinutes) <= 1);
    assert.match(j.pod, /^P-\d{3}$/);
  }
});

test('journey: the electric pod saves CO2 against a diesel shuttle, more for more people', () => {
  let last = -1;
  for (const people of [1, 2, 4, 8]) {
    const c = co2For({ level: 2, people, seats: 4 });
    assert.ok(c.podGrams >= 0 && c.dieselShuttleGrams > c.podGrams, `${people} people`);
    assert.equal(c.savedGrams, c.dieselShuttleGrams - c.podGrams);
    assert.ok(c.savedGrams > last); last = c.savedGrams;
    assert.match(c.note, /Assumed values/);
  }
  assert.ok(co2For({ level: 6, people: 4, seats: 4 }).rideKm > co2For({ level: 1, people: 4, seats: 4 }).rideKm);
});

test('journey: a bad pass is refused with a reason and changes nothing', () => {
  const { q } = booked(), J = createJourneys(q);
  for (const bad of ['', 'ZZZZZ', 'not a code']) {
    const r = J.start({ pass: bad });
    assert.equal(r.ok, false); assert.equal(typeof r.reason, 'string');
  }
  assert.equal(J.feeds.size, 0);
  const { q: q2, p } = booked(); q2.cancel(p.pass);
  assert.match(createJourneys(q2).track(p.pass).reason, /cancelled/);
});

test('journey: the phone gets every alert in order, and a fault drill moves the family to a spare pod', async () => {
  const { q, p } = booked(), J = createJourneys(q), saved = JOURNEY.alertEverySeconds;
  JOURNEY.alertEverySeconds = 0.001;
  try {
    const plain = J.track(p.pass);
    const r = J.start({ pass: p.pass });
    assert.equal(r.ok, true); assert.equal(r.podFault, null); assert.match(r.simulated, /simulated phone/);
    assert.deepEqual(r.alerts.map(a => a.replace(/^\S+ /, '')), ['Your visit starts', 'Security scan cleared', 'Journey started', 'Journey ended', 'Visit complete']);
    const d = J.start({ pass: p.pass, practiceFault: true });
    assert.equal(d.podFault.pod, plain.pod);
    assert.notEqual(d.pod, plain.pod);
    assert.ok(d.alerts.some(a => / Pod changed$/.test(a)));
    assert.equal(alertsFor(J.track(p.pass)).filter(a => a.kind === 'warn').length, 1);
    await new Promise(res => setTimeout(res, 100));
    assert.equal(J.feeds.get(p.pass).alerts.length, 6);
    assert.match(J.feeds.get(p.pass).alerts.at(-1).text, /saved about \d+ g of CO2/);
    // Without the drill the pod is its own again.
    assert.equal(J.start({ pass: p.pass }).pod, plain.pod);
    J.stop(); assert.equal(J.feeds.size, 0);
  } finally { JOURNEY.alertEverySeconds = saved; J.stop(); }
});

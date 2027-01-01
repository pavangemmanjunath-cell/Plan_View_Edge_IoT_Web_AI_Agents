// The numbers that README.md, release-notes/, ARCHITECTURE.md and benchmarks/README.md quote must still be what the code gives.
// If a model changes on purpose, update the documents and these values together.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { redistribute } from '../web/src/queue.js';
import { planPods } from '../web/src/anneal.js';
import { planEnergy } from '../web/src/energy.js';
import { Desk, GROUPS, gateDay } from '../bus-desk/js/timetable.js';

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('documented: one daily limit, 110,000 people for 90,000 places', () => {
  const r = redistribute({ booked: 70000, arrived: 110000, dailyLimit: 90000 });
  assert.deepEqual([r.aboveLimit, r.cameWithoutABookingForThatDay, r.offeredAFreePlaceTheSameDay, r.offeredAnotherDay], [20000, 40000, 20000, 20000]);
});

test('documented: bus spacing to 4,000 an hour, and the gate before and after', () => {
  const s = Desk.space(4000);
  assert.deepEqual([s.busiestHourBefore.peopleArriving, s.busiestHourAfter.peopleArriving, s.busesHeld, s.averageHoldMinutes, s.longestHoldMinutes], [7000, 4000, 358, 45, 90]);
  assert.deepEqual(gateDay(GROUPS, 4000).worst, { at: '08:29', peopleWaiting: 5000, waitMinutes: 75 });
  assert.deepEqual(gateDay(s.groups, 4000).worst, { at: '17:15', peopleWaiting: 133, waitMinutes: 2 });
});

test('documented: the pod plan of the sample hour', () => {
  const r = planPods({ people: 4000, levels: 2, arrival: 'buses' });
  assert.deepEqual(r.scores, { firstComeFirstServed: 217, simulatedAnnealing: 196, simulatedQuantumAnnealing: 196 });
  assert.deepEqual([r.firstComeFirstServed.trainsWaitingTenMinutesOrMore, r.firstComeFirstServed.averageWaitMinutes], [40, 5.7]);
  assert.deepEqual([r.annealed.trainsWaitingTenMinutesOrMore, r.annealed.averageWaitMinutes, r.annealed.fits], [35, 5.4, true]);
});

test('documented: energy for 200,000 visitors on 4 levels', () => {
  const e = planEnergy({ visitors: 200000, levels: 4 });
  assert.deepEqual([e.kwhAllLevelsAllDay, e.kwhManaged, e.savedPercent, e.coveredBySunAndWind], [3143, 2362, 25, '68%']);
});

test('the committed bus-spacing benchmark results match the code', () => {
  for (const b of json('../benchmarks/results/bus-spacing.json').results) {
    const s = Desk.space(b.limitPeoplePerHour);
    assert.equal(s.busesHeld, b.busesHeld, `limit ${b.limitPeoplePerHour}`);
    assert.equal(s.busiestHourAfter.peopleArriving, b.busiestHourAfter, `limit ${b.limitPeoplePerHour}`);
    assert.equal(gateDay(s.groups, b.limitPeoplePerHour).worst.waitMinutes, b.gateAfter.waitMinutes, `limit ${b.limitPeoplePerHour}`);
  }
});

test('the committed pod benchmark never reports an annealed score below the exact optimum', () => {
  const exact = json('../benchmarks/results/exact-optimum.json').results;
  json('../benchmarks/results/pod-planner.json').results.forEach((r, i) => {
    const best = exact[i].optimumScore;
    assert.deepEqual(exact[i].case, r.case);
    assert.ok(r.simulatedAnnealing.summary.best >= best && r.simulatedQuantumAnnealing.summary.best >= best, JSON.stringify(r.case));
    assert.ok(r.firstComeFirstServed.score >= best, JSON.stringify(r.case));
  });
});

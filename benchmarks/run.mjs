// Benchmarks for EqualView's planning models, on synthetic (simulated) problems only.
//
//   npm run bench
//
// Writes benchmarks/results/pod-planner.json, bus-spacing.json and pod-instances.json.
// The scores are deterministic: every random choice uses a fixed seed. Only the timings depend on the computer.
// The exact optimum of each pod problem is computed separately by exact_optimum.py, from pod-instances.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { POD, podProblem, firstCome, anneal, quantumAnneal, judge } from '../web/src/anneal.js';
import { Desk, GROUPS, gateDay } from '../bus-desk/js/timetable.js';

const OUT = fileURLToPath(new URL('./results/', import.meta.url));
const CAP = POD.bays * POD.slot; // pod-minutes one rail level can take in one five-minute slot
const SLOTS = POD.slots + POD.spill;

// The pod problems: one busy hour, people arriving in bus waves or steadily, on 1 to 4 rail levels.
const CASES = [
  { people: 2000, levels: 1, arrival: 'buses' },
  { people: 4000, levels: 2, arrival: 'buses' },
  { people: 4000, levels: 2, arrival: 'steady' },
  { people: 6000, levels: 3, arrival: 'buses' },
  { people: 8000, levels: 4, arrival: 'buses' },
];
const SEEDS = [1, 2, 3, 4, 5];
const STEPS = { annealing: 400000, quantum: 600000 }; // the same step counts the website uses

const environment = {
  date: new Date().toLocaleDateString('en-CA'),
  node: process.version,
  platform: `${os.platform()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model.trim() || 'unknown',
};

// Runs one planner and keeps what the website reports, plus the time it took.
function measure(P, plan, ms) {
  const { score, averageWaitMinutes, longestWaitMinutes, trainsWaitingTenMinutesOrMore, fullestLevelPercent, fits } = judge(P, plan);
  return { score, averageWaitMinutes, longestWaitMinutes, trainsWaitingTenMinutesOrMore, fullestLevelPercent, fits, ms: Math.round(ms) };
}
function timed(run) {
  const t = performance.now();
  const plan = run();
  return [plan, performance.now() - t];
}
const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const spread = runs => {
  const s = runs.map(r => r.score);
  return { best: Math.min(...s), median: median(s), worst: Math.max(...s), allFit: runs.every(r => r.fits), medianMs: median(runs.map(r => r.ms)) };
};

const pods = [], instances = [];
for (const c of CASES) {
  const P = podProblem(c);
  const [fcfs, fcfsMs] = timed(() => firstCome(P));
  const runs = { annealing: [], quantum: [] };
  for (const seed of SEEDS) {
    const [a, aMs] = timed(() => anneal(P, { steps: STEPS.annealing, seed }));
    runs.annealing.push({ seed, ...measure(P, a, aMs) });
    const [q, qMs] = timed(() => quantumAnneal(P, { steps: STEPS.quantum, seed }));
    runs.quantum.push({ seed, ...measure(P, q, qMs) });
  }
  pods.push({
    case: c,
    trains: P.jobs.length,
    choices: P.opts.reduce((t, o) => t + o.length, 0),
    firstComeFirstServed: measure(P, fcfs, fcfsMs),
    simulatedAnnealing: { summary: spread(runs.annealing), runs: runs.annealing },
    simulatedQuantumAnnealing: { summary: spread(runs.quantum), runs: runs.quantum },
  });
  instances.push({ case: c, capacity: CAP, slots: SLOTS, levels: P.levels, jobs: P.jobs.map(j => ({ arrives: j.at, use: j.use })), options: P.opts });
  console.log(`pods ${c.people} people, ${c.levels} level(s), ${c.arrival}: done`);
}

// Bus spacing: the made-up festival day, spaced to each hourly limit. "Gate" is the longest queue at the site gate.
const buses = [];
for (let limit = 2500; limit <= 10000; limit += 500) {
  const spaced = Desk.space(limit);
  const before = gateDay(GROUPS, limit).worst;
  const after = gateDay(spaced.groups, limit).worst;
  buses.push({
    limitPeoplePerHour: limit,
    everyBusFits: spaced.everyBusFits,
    busiestHourBefore: spaced.busiestHourBefore.peopleArriving,
    busiestHourAfter: spaced.busiestHourAfter.peopleArriving,
    busesHeld: spaced.busesHeld,
    averageHoldMinutes: spaced.averageHoldMinutes,
    longestHoldMinutes: spaced.longestHoldMinutes,
    gateBefore: { peopleWaiting: before.peopleWaiting, waitMinutes: before.waitMinutes },
    gateAfter: { peopleWaiting: after.peopleWaiting, waitMinutes: after.waitMinutes },
  });
}

const note = 'Synthetic problems from a simulation. Not measurements of any real place, bus company or crowd.';
mkdirSync(OUT, { recursive: true });
writeFileSync(OUT + 'pod-planner.json', JSON.stringify({ note, environment, seeds: SEEDS, steps: STEPS, results: pods }, null, 2) + '\n');
writeFileSync(OUT + 'bus-spacing.json', JSON.stringify({ note, environment, results: buses }, null, 2) + '\n');
writeFileSync(OUT + 'pod-instances.json', JSON.stringify({ note, instances }) + '\n');

console.log('\nPod planner: score = sum of squared waits in five-minute slots, lower is better');
console.log('| People | Levels | Arrival | Trains | First come | Annealing best/median/worst | Quantum-style best/median/worst |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
for (const r of pods) {
  const a = r.simulatedAnnealing.summary, q = r.simulatedQuantumAnnealing.summary;
  console.log(`| ${r.case.people} | ${r.case.levels} | ${r.case.arrival} | ${r.trains} | ${r.firstComeFirstServed.score} | ${a.best} / ${a.median} / ${a.worst} | ${q.best} / ${q.median} / ${q.worst} |`);
}
console.log('\nBus spacing on the made-up festival day');
console.log('| Limit an hour | Busiest hour before -> after | Gate wait before -> after (min) | Buses held | Average hold (min) |');
console.log('| --- | --- | --- | --- | --- |');
for (const b of buses) console.log(`| ${b.limitPeoplePerHour} | ${b.busiestHourBefore} -> ${b.busiestHourAfter} | ${b.gateBefore.waitMinutes} -> ${b.gateAfter.waitMinutes} | ${b.busesHeld} | ${b.averageHoldMinutes} |`);
console.log(`\nWritten to ${OUT}`);

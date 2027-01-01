// Which pods leave when, and on which level: one busy hour planned as a whole.
// A train is ten pods, one from each entrance. Each train gets one five-minute start and one rail level.
// Three planners solve the same problem: first come first served, simulated annealing, and simulated quantum annealing.
// The quantum method is imitated on an ordinary computer (path-integral Monte Carlo). No quantum computer is used.
import { freeSeconds, DEFAULTS } from './engine.js';
export const POD = { train: 10, slot: 5, slots: 12, spill: 6, latest: 6, bays: 24, swap: 0.2, helpShare: 5 }; // minutes; every fifth train carries elders or wheelchairs and uses level 1
const H = POD.slots + POD.spill, CAP = POD.bays * POD.slot, OVER = 30; // pod-minutes the viewing bays of one level hold in one slot; price of going above
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// The sample hour. "buses" brings people in three waves, "steady" spreads them.
export function podProblem({ people = 4000, levels = 2, seats = 4, arrival = 'buses' } = {}) {
  const perTrain = POD.train * seats * DEFAULTS.fill, n = Math.max(1, Math.round(people / perTrain)), mix = DEFAULTS.mix, r = rng(7);
  const free = freeSeconds({ perHour: people, levels, seats, mix }) / 60, view = [free, 2, 5, 10], jobs = [], opts = [];
  const kinds = Array.from({ length: n }, (_, i) => { const u = (i * 0.618034) % 1; return u < mix[0] ? 0 : u < mix[0] + mix[1] ? 1 : u < mix[0] + mix[1] + mix[2] ? 2 : 3; });
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, at = arrival === 'steady' ? Math.floor(u * POD.slots) : [0, 4, 8][Math.floor(u * 3)] + (r() < 0.35 ? 1 : 0), left = POD.train * (view[kinds[i]] + POD.swap), use = [Math.min(left, POD.train * POD.slot)]; if (left > use[0]) use.push(left - use[0]);
    jobs.push({ at, kind: kinds[i], use: use.map(Math.round), help: i % POD.helpShare === 2 });
    const o = []; for (let s = at; s <= Math.min(H - 2, at + POD.latest); s++) for (let l = 0; l < (jobs[i].help ? 1 : levels); l++) o.push([s, l]); opts.push(o);
  }
  const place = opts.map(o => { const q = []; o.forEach(([s, l], k) => { q[s * levels + l] = k; }); return q; });
  return { people, levels, seats, arrival, perTrain, freeMinutes: free, jobs, opts, place };
}
const waitCost = (j, s) => (s - j.at) ** 2; // squared, so nobody is left waiting to help the average
const over = v => v > CAP ? OVER * ((v - CAP) / 10) ** 2 : 0;
export function podCost(P, plan) { const load = new Float64Array(H * P.levels); let c = 0; plan.forEach((k, i) => { const [s, l] = P.opts[i][k]; c += waitCost(P.jobs[i], s); P.jobs[i].use.forEach((u, d) => { load[(s + d) * P.levels + l] += u; }); }); for (const v of load) c += over(v); return { cost: c, load, fits: load.every(v => v <= CAP) }; }

// First come, first served: every train takes the first start where a level has room.
export function firstCome(P) {
  const load = new Float64Array(H * P.levels), plan = new Array(P.jobs.length);
  [...P.jobs.keys()].sort((a, b) => P.jobs[a].at - P.jobs[b].at || a - b).forEach(i => { const j = P.jobs[i], fit = ([s, l]) => j.use.every((u, d) => load[(s + d) * P.levels + l] + u <= CAP); let k = P.opts[i].findIndex(fit); if (k < 0) k = P.opts[i].length - 1; plan[i] = k; const [s, l] = P.opts[i][k]; j.use.forEach((u, d) => { load[(s + d) * P.levels + l] += u; }); });
  return plan;
}
// One step moves a train to another start or level, or lets two trains change places. Returns the change in cost.
function shift(P, load, i, a, b) {
  const j = P.jobs[i], [s0, l0] = P.opts[i][a], [s1, l1] = P.opts[i][b], L = P.levels; let c = waitCost(j, s1) - waitCost(j, s0);
  j.use.forEach((u, d) => { const k = (s0 + d) * L + l0; c -= over(load[k]); load[k] -= u; c += over(load[k]); }); j.use.forEach((u, d) => { const k = (s1 + d) * L + l1; c -= over(load[k]); load[k] += u; c += over(load[k]); }); return c;
}
function propose(P, plan, r) {
  const n = P.jobs.length, i = Math.floor(r() * n), a = plan[i], m = P.opts[i].length;
  if (r() < 0.6) { const j = Math.floor(r() * n), [s, l] = P.opts[i][a], [t, k] = P.opts[j][plan[j]]; if (i === j || (s === t && l === k)) return null; const b = P.place[i][t * P.levels + k], c = P.place[j][s * P.levels + l]; return b === undefined || c === undefined ? null : [[i, a, b], [j, plan[j], c]]; }
  if (m < 2) return null; let b = Math.floor(r() * (m - 1)); if (b >= a) b++; return [[i, a, b]];
}
const START = 6, END = 0.25;
// Heat, then cool slowly. Early on, worse plans are accepted, so the search can climb out of a dead end.
export function anneal(P, { steps = 400000, seed = 1 } = {}) {
  const r = rng(seed), plan = firstCome(P); let { cost, load } = podCost(P, plan), best = plan.slice(), low = cost, T = START;
  for (let t = 0; t < steps; t++) {
    if (t % 256 === 0) T = START * (END / START) ** (t / steps); const m = propose(P, plan, r); if (!m) continue; let d = 0; for (const [i, a, b] of m) d += shift(P, load, i, a, b);
    if (d <= 0 || r() < Math.exp(-d / T)) { for (const [i, , b] of m) plan[i] = b; cost += d; if (cost < low - 1e-6 && load.every(v => v <= CAP)) { low = cost; best = plan.slice(); } } else for (const [i, a, b] of m) shift(P, load, i, b, a);
  }
  return best;
}
// Several copies of the plan are held together by a "quantum" field. As the field fades, the copies agree on one plan.
export function quantumAnneal(P, { steps = 600000, copies = 20, seed = 1, field = 1.5, heat = 0.03 } = {}) {
  const r = rng(seed), n = P.jobs.length, reps = Array.from({ length: copies }, () => { const plan = firstCome(P); return { plan, ...podCost(P, plan) }; }); let best = reps[0].plan.slice(), low = reps[0].cost, J = 0;
  for (let t = 0; t < steps; t++) {
    if (t % 256 === 0) J = -heat / 2 * Math.log(Math.tanh(Math.max(1e-3, field * (1 - t / steps)) / (copies * heat)));
    const c = Math.floor(t / n) % copies, x = reps[c], up = reps[(c + 1) % copies].plan, dn = reps[(c + copies - 1) % copies].plan, m = propose(P, x.plan, r); if (!m) continue; let d = 0, pull = 0;
    for (const [i, a, b] of m) { d += shift(P, x.load, i, a, b); pull += (up[i] === a) + (dn[i] === a) - (up[i] === b) - (dn[i] === b); } const e = d / copies + 2 * J * pull;
    if (e <= 0 || r() < Math.exp(-e / heat)) { for (const [i, , b] of m) x.plan[i] = b; x.cost += d; if (x.cost < low - 1e-6 && x.load.every(v => v <= CAP)) { low = x.cost; best = x.plan.slice(); } } else for (const [i, a, b] of m) shift(P, x.load, i, b, a);
  }
  return best;
}

const MOST = 9000, clockOf = s => `${String(9 + Math.floor(s * 5 / 60)).padStart(2, '0')}:${String(s * 5 % 60).padStart(2, '0')}`;
export function judge(P, plan) {
  const { cost, load, fits } = podCost(P, plan), waits = plan.map((k, i) => (P.opts[i][k][0] - P.jobs[i].at) * POD.slot), n = waits.length, perSlot = Array.from({ length: H }, (_, s) => Array.from({ length: P.levels }, (_, l) => load[s * P.levels + l]));
  return { score: Math.round(waits.reduce((t, w) => t + (w / POD.slot) ** 2, 0)), averageWaitMinutes: Math.round(waits.reduce((a, b) => a + b, 0) / n * 10) / 10, longestWaitMinutes: Math.max(...waits), trainsWaitingTenMinutesOrMore: waits.filter(w => w >= 10).length, fullestLevelPercent: Math.round(Math.max(...load) / CAP * 100), fits, cost, perSlot };
}
const memo = new Map();
// The full answer for the page, the agents and other sites. The same question always gets the same plan.
export function planPods({ people = 4000, levels = 2, seats = 4, arrival = 'buses' } = {}) {
  if (!Number.isInteger(people) || people < 200 || people > MOST || !Number.isInteger(levels) || levels < 1 || levels > 6 || ![4, 5, 6].includes(seats) || !['buses', 'steady'].includes(arrival)) return { ok: false, reason: `Give 200 to ${MOST} people in the hour, 1 to 6 levels, 4 to 6 seats, and buses or steady.` };
  const key = [people, levels, seats, arrival].join(); if (memo.has(key)) return memo.get(key);
  const P = podProblem({ people, levels, seats, arrival }), queue = firstCome(P), first = judge(P, queue);
  if (!first.fits) return { ok: false, reason: `${people} people in one hour do not fit on ${levels} ${levels === 1 ? 'level' : 'levels'}, whatever the plan. Send fewer people or open more levels.` };
  const now = judge(P, P.jobs.map((j, i) => P.opts[i].findIndex(o => o[0] === j.at && o[1] === (j.help ? 0 : i % levels)))), a = anneal(P), q = quantumAnneal(P), ja = judge(P, a), jq = judge(P, q), quantum = jq.cost <= ja.cost, plan = quantum ? q : a, best = quantum ? jq : ja;
  const out = { ok: true, simulated: true, people, railLevels: levels, seatsPerPod: seats, arrival, trains: P.jobs.length, podsInATrain: POD.train, sendEveryoneAtOnce: now, firstComeFirstServed: first, annealed: best, scores: { firstComeFirstServed: first.score, simulatedAnnealing: ja.score, simulatedQuantumAnnealing: jq.score }, usedMethod: quantum ? 'simulated quantum annealing' : 'simulated annealing', yesNoChoices: P.opts.reduce((t, o) => t + o.length, 0), plan: plan.map((k, i) => ({ train: i + 1, arrives: P.jobs[i].at, starts: P.opts[i][k][0], level: P.opts[i][k][1] + 1, view: P.jobs[i].kind, help: P.jobs[i].help })) };
  if (memo.size > 30) memo.clear(); memo.set(key, out); return out;
}
// What the agents and other sites get: short, without the drawing data.
export function podAdvice(args) {
  const r = planPods(args); if (!r.ok) return r; const cut = ({ perSlot, cost, fits, score, ...x }) => ({ ...x, everyLevelHasRoom: fits });
  return { ok: true, model: 'A sample hour from a simulation, not a measurement.', people: r.people, railLevels: r.railLevels, arrival: r.arrival, trains: r.trains, podsInATrain: r.podsInATrain, sendEveryoneAtOnce: cut(r.sendEveryoneAtOnce), firstComeFirstServed: cut(r.firstComeFirstServed), annealedPlan: cut(r.annealed), scoresLowerIsBetter: r.scores, usedMethod: r.usedMethod, yesNoChoices: r.yesNoChoices, firstStarts: r.plan.filter(x => x.starts < 3).slice(0, 6).map(x => ({ train: x.train, arrives: clockOf(x.arrives), starts: clockOf(x.starts), level: x.level })), rules: 'No level above its viewing bays. Trains with elders or wheelchairs use level 1. No ticket goes first: waiting costs the same for everyone.', hardware: 'Both annealers run on the visitor\'s own computer. No quantum computer is used, and no quantum speed-up is claimed.' };
}
// The same problem as a QUBO (yes or no variables, pairwise costs), the form that quantum annealers accept.
// x[train, option] = 1 when that option is chosen. Extra yes-or-no variables hold the free room of every level and start.
export function podQubo({ people = 4000, levels = 2, seats = 4, arrival = 'buses' } = {}, once = 200, room = 2) {
  const P = podProblem({ people, levels, seats, arrival }), names = [], Q = new Map(), add = (i, j, v) => { if (!v) return; const k = i <= j ? `${i},${j}` : `${j},${i}`; Q.set(k, (Q.get(k) || 0) + v); }, cells = Array.from({ length: H * levels }, () => []); let constant = 0;
  P.opts.forEach((o, i) => { const ids = o.map(([s, l]) => { const id = names.push(`train${i + 1}_start${s}_level${l + 1}`) - 1; add(id, id, waitCost(P.jobs[i], s) - once); P.jobs[i].use.forEach((u, d) => cells[(s + d) * levels + l].push([id, u])); return id; }); constant += once; for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) add(ids[a], ids[b], 2 * once); });
  cells.forEach((c, k) => { if (!c.length) return; const t = [...c, ...[1, 2, 4, 8, 16, 32, CAP - 63].map(w => [names.push(`room_start${Math.floor(k / levels)}_level${k % levels + 1}_${w}`) - 1, w])]; constant += room * CAP * CAP; for (let a = 0; a < t.length; a++) { add(t[a][0], t[a][0], room * (t[a][1] ** 2 - 2 * CAP * t[a][1])); for (let b = a + 1; b < t.length; b++) add(t[a][0], t[b][0], 2 * room * t[a][1] * t[b][1]); } });
  return { variables: names, constant, terms: [...Q].map(([k, v]) => [...k.split(',').map(Number), Math.round(v * 1e6) / 1e6]) };
}

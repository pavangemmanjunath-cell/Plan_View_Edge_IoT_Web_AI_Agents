// Several alarms at once: which lift should each pod use, and which response team should meet it?
// One choice per alarm (3 lifts x 4 teams). Every possible plan is compared, so the answer is the best one. Mirrored in server/app/dispatch.py.
export const LIFT_NAMES = ['north', 'east', 'south'], TEAM_NAMES = ['Medical A', 'Medical B', 'Security', 'Stewards'];
export const TYPES = { medical: ['Medical help', 5], smoke: ['Smoke', 8], child: ['Child in distress', 3], button: ['Safety button', 4], standing: ['Someone standing', 2] };
const TEAM_TIME = [[20, 45, 70], [70, 45, 20], [40, 25, 40], [30, 30, 30]]; // seconds from each team's post to each lift
const FIT = { medical: [0, 0, 60, 40], smoke: [30, 30, 0, 20], child: [10, 10, 20, 0], button: [0, 0, 10, 5], standing: [30, 30, 20, 0] }; // delay for sending the wrong skill
export function planCost(alarms, plan) {
  let e = 0; const lifts = {}, teams = {};
  alarms.forEach((a, i) => { const lift = plan[i] % 3, team = Math.floor(plan[i] / 3), w = TYPES[a.type][1]; e += w * (Math.max(a.eta[lift], TEAM_TIME[team][lift]) + FIT[a.type][team] + 25 * (lifts[lift] || 0)); e += 400 * (teams[team] || 0); lifts[lift] = (lifts[lift] || 0) + 1; teams[team] = (teams[team] || 0) + 1; });
  return e;
}
export function exact(alarms) { const n = alarms.length, best = { e: Infinity, plan: null }; for (let c = 0; c < 12 ** n; c++) { const plan = []; let q = c; for (let i = 0; i < n; i++) { plan.push(q % 12); q = Math.floor(q / 12); } const e = planCost(alarms, plan); if (e < best.e) { best.e = e; best.plan = plan; } } return best; }
export const MAX_ALARMS = 4; // 12^4 = 20,736 plans, few enough to check every one
export function decide(alarms) {
  if (!alarms.length || alarms.length > MAX_ALARMS) return null; const x = exact(alarms);
  return { steps: alarms.map((a, i) => ({ pod: a.pod, type: a.type, lift: x.plan[i] % 3, team: Math.floor(x.plan[i] / 3), seconds: Math.round(Math.max(a.eta[x.plan[i] % 3], TEAM_TIME[Math.floor(x.plan[i] / 3)][x.plan[i] % 3])) })), cost: x.e, options: 12 ** alarms.length };
}

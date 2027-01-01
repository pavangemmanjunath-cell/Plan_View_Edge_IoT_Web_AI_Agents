// A made-up festival day for a bus company that brings visitors to a hill site. No real operator, route or booking.
const SEATS = 50, SLOT = 30;
const ROUTES = [['Railway station', [[330, 24], [420, 60], [480, 74], [600, 66], [720, 30], [960, 58], [1080, 40]]], ['City bus stand', [[360, 30], [420, 52], [480, 70], [600, 58], [780, 28], [960, 62], [1080, 34]]], ['Highway car park', [[390, 20], [480, 56], [600, 62], [660, 30], [960, 48], [1020, 30]]]];
export const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const minutes = t => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t); return m ? m[1] * 60 + +m[2] : null; };
export const GROUPS = ROUTES.flatMap(([from, g]) => g.map(([at, buses]) => ({ from, at, buses: Math.round(buses * 0.7) }))).sort((a, b) => a.at - b.at);
const LAST = 1230;
export function arrivals(groups = GROUPS) { const m = new Map(); for (let t = 330; t <= LAST; t += SLOT) m.set(t, 0); groups.forEach(g => m.set(g.at, (m.get(g.at) || 0) + g.buses)); return [...m].map(([at, buses]) => ({ at, buses, people: buses * SEATS })); }
const peak = a => { let best = { at: 0, perHour: 0 }; a.forEach((s, i) => { const v = s.people + (a[i + 1] ? a[i + 1].people : 0); if (v > best.perHour) best = { at: s.at, perHour: v }; }); return best; };
export const Desk = {
  groups: GROUPS, limit: null, subs: new Set(),
  read() { return Desk.report(GROUPS); },
  report(groups) { const a = arrivals(groups), p = peak(a); return { ok: true, simulated: 'Made-up festival day', seatsPerBus: SEATS, busesToday: a.reduce((s, x) => s + x.buses, 0), peopleToday: a.reduce((s, x) => s + x.people, 0), busiestHour: { from: clock(p.at), peopleArriving: p.perHour }, arrivalsEach30Minutes: a.filter(x => x.buses).map(x => ({ time: clock(x.at), buses: x.buses, people: x.people })) }; },
  // Hold buses at their start, first come first served, so that no hour brings more people than the place can serve.
  space(limit) {
    if (!Number.isInteger(limit) || limit < 500 || limit > 50000) return { ok: false, reason: 'The limit must be from 500 to 50000 people an hour.' };
    const cap = Math.floor(limit / 2 / SEATS), out = [], queue = []; let moved = 0, held = 0, worst = 0;
    for (let t = 330; t <= LAST; t += SLOT) { GROUPS.filter(g => g.at === t).forEach(g => queue.push({ ...g })); let room = cap; while (room && queue.length) { const g = queue[0], n = Math.min(room, g.buses), wait = t - g.at; out.push({ from: g.from, at: t, buses: n, planned: g.at }); if (wait) { moved += n; held += n * wait; worst = Math.max(worst, wait); } g.buses -= n; room -= n; if (!g.buses) queue.shift(); } }
    const left = queue.reduce((s, g) => s + g.buses, 0), before = Desk.report(GROUPS).busiestHour, r = Desk.report(out);
    return { ok: true, simulated: r.simulated, limitPeoplePerHour: limit, everyBusFits: !left, busesWithoutASlot: left, busiestHourBefore: before, busiestHourAfter: r.busiestHour, busesHeld: moved, averageHoldMinutes: moved ? Math.round(held / moved) : 0, longestHoldMinutes: worst, note: 'Passengers wait at the start of the route, not in a crowd at the site. This is a proposal. The bus desk applies it on its own page.', groups: out };
  },
  propose(limit) { const { groups, ...r } = Desk.space(limit); return r; },
  apply(limit) { const r = Desk.space(limit); if (!r.ok) return r; if (!r.everyBusFits) return { ok: false, reason: `${r.busesWithoutASlot} buses would have no slot. Use a higher limit.` }; Desk.groups = r.groups; Desk.limit = limit; Desk.subs.forEach(f => f()); const { groups, ...x } = r; return { ...x, applied: true }; },
  reset() { Desk.groups = GROUPS; Desk.limit = null; Desk.subs.forEach(f => f()); return { ok: true, timetable: 'as planned' }; },
};

// The simulated day at the gate, minute by minute. Each bus of a half-hour group reaches the gate
// spread over that half hour, after its route's travel time. The gate lets in `limit` people an hour;
// everyone else waits there. Buses held at their start wait in their own bay, not at the gate.
export const TRAVEL = { 'Railway station': 40, 'City bus stand': 30, 'Highway car park': 25 };
export const DAY = { from: 300, to: 1290 };
export function gateDay(groups = GROUPS, limit = 4000) {
  if (!(limit > 0)) return { ok: false, reason: 'The gate must let some people in.' };
  const buses = [], perMinute = limit / 60, coming = new Map();
  groups.forEach(g => { for (let k = 0; k < g.buses; k++) { const arrive = g.at + Math.floor(k * SLOT / g.buses), depart = arrive - TRAVEL[g.from], held = g.planned === undefined ? 0 : g.at - g.planned; buses.push({ from: g.from, depart, arrive, heldFrom: depart - held }); coming.set(arrive, (coming.get(arrive) || 0) + SEATS); } });
  const waiting = []; let line = 0, worst = { at: DAY.from, people: 0 };
  for (let t = DAY.from; t <= DAY.to; t++) { line = Math.max(0, line + (coming.get(t) || 0) - perMinute); waiting.push(Math.round(line)); if (line > worst.people) worst = { at: t, people: Math.round(line) }; }
  return { ok: true, simulated: 'Made-up festival day', limitPeoplePerHour: limit, buses, waiting, worst: { at: clock(worst.at), peopleWaiting: worst.people, waitMinutes: Math.round(worst.people / perMinute) } };
}

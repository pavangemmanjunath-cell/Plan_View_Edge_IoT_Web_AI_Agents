// Virtual queue. One hourly limit, passes for people and not for agents, and an answer for everyone who comes without a pass.
// Example limits: 4,000 an hour in 18 open hours, 3,000 in 6 closed hours, so 90,000 a day. A real site sets its own.
const ABC = 'ACDEFHJKMNPRTUVWXY34679', DAYS = 7, CLOSED = [23, 0, 1, 2, 13, 14]; // no letters that look alike, and 23 of them, a prime, so one wrong letter is always noticed; closed hours are assumed
export const DAILY = 90000, limitFor = h => (CLOSED.includes(h) ? 3000 : 4000);
const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const KEEP = 0.02, ENTRANCES = 10, EARLY = 5, SPEED = 35; // share of each hour kept for late families; minutes to be there early; km an hour on hill roads (assumed)
export const roomFor = h => Math.round(limitFor(h) * (1 - KEEP));
export const hourName = h => `${pad(h)}:00 to ${pad((h + 1) % 24)}:00`;
const check = s => ABC[[...s].reduce((t, c, i) => t + ABC.indexOf(c) * (i + 2), 0) % ABC.length];
const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export function createQueue(today = new Date(), clock = () => new Date()) {
  const dates = Array.from({ length: DAYS }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() + i); return iso(d); });
  const busy = [1.3, 1.3, 0.97, 0.9, 0.84, 0.76, 0.66]; // sample bookings already made by other people
  const taken = dates.map((_, d) => Array.from({ length: 24 }, (_, h) => Math.round(roomFor(h) * Math.min(1, busy[d] * (h >= 4 && h <= 11 ? 1.12 : h >= 16 && h <= 19 ? 1.02 : 0.86 + 0.04 * ((h * 7 + d * 3) % 4))))));
  const passes = new Map(), waiting = [], subs = new Set(); let serial = 0;
  const free = (d, h) => Math.max(0, roomFor(h) - taken[d][h]), spare = (d, h) => limitFor(h) - taken[d][h], start0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime(), nowMin = () => Math.floor((clock().getTime() - start0) / 60000), stamp = m => { const d = new Date(start0 + m * 60000); return { date: iso(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; }, day = date => dates.indexOf(date), changed = () => subs.forEach(f => f());
  const code = () => { let s, x = (Date.now() ^ (++serial * 7919)) >>> 0; do { s = 'Q'; for (let i = 0; i < 4; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; s += ABC[(x >>> 13) % ABC.length]; } s = s.slice(1); s += check(s); } while (passes.has(s)); return s; };
  const mine = () => [...passes.values()].filter(p => p.status === 'valid');
  const absolute = p => day(p.date) * 1440 + p.hour * 60 + p.minute, seat = p => { const n = taken[day(p.date)][p.hour]; p.minute = Math.floor(n / 40) % 12 * 5; p.entrance = 1 + Math.floor(n / 4) % ENTRANCES; };
  const show = p => ({ pass: p.code, date: p.date, time: hourName(p.hour), hour: p.hour, podTime: stamp(absolute(p)).time, beThereAt: stamp(absolute(p) - EARLY).time, entrance: p.entrance, people: p.people, status: p.status });
  const past = (d, h) => d * 1440 + h * 60 <= nowMin();
  const Q = {
    dates, subs,
    day(date) { const d = day(date); if (d < 0) return { ok: false, reason: `Dates from ${dates[0]} to ${dates[DAYS - 1]} are open.` }; const hours = taken[d].map((t, h) => ({ hour: h, limit: limitFor(h), booked: t, free: past(d, h) ? 0 : free(d, h) })); return { ok: true, simulated: true, date, dailyLimit: DAILY, booked: taken[d].reduce((a, b) => a + b, 0), free: hours.reduce((a, b) => a + b.free, 0), hours }; },
    find({ people, date, fromHour = 0, toHour = 23 }) {
      if (!whole(people, 1, 10)) return { ok: false, reason: 'One pass is for 1 to 10 people. A bigger group takes more than one.' };
      if (date !== undefined && day(date) < 0) return Q.day(date); if (!whole(fromHour, 0, 23) || !whole(toHour, 0, 23)) return { ok: false, reason: 'Hours go from 0 to 23.' };
      const start = date === undefined ? 0 : day(date), fits = (d, h) => !past(d, h) && free(d, h) >= people, out = [];
      for (let d = start; d < DAYS && out.length < 5; d++) { const hs = [...Array(24).keys()].filter(h => (fromHour <= toHour ? h >= fromHour && h <= toHour : h >= fromHour || h <= toHour) && fits(d, h)).sort((a, b) => free(d, b) / limitFor(b) - free(d, a) / limitFor(a)); hs.slice(0, d === start ? 3 : 2).forEach(h => out.length < 5 && out.push({ date: dates[d], hour: h, time: hourName(h), freePlaces: free(d, h) })); }
      return { ok: true, simulated: true, today: dates[0], openDates: [dates[0], dates[DAYS - 1]], people, requestedDateIsFull: date !== undefined && !out.some(x => x.date === date), quietestTimes: out };
    },
    checkBook({ date, hour, people }) {
      const f = Q.find({ people, date }); if (!f.ok) return f; if (!whole(hour, 0, 23)) return { ok: false, reason: 'Give an hour from 0 to 23.' };
      if (mine().length >= 2) return { ok: false, reason: 'One visitor may hold two passes at a time. This keeps places away from resellers. Cancel one first.' };
      const d = day(date); if (past(d, hour) || free(d, hour) < people) return { ok: false, reason: `${date}, ${hourName(hour)} has no room for ${people}.`, tryInstead: f.quietestTimes.slice(0, 3) }; return { ok: true };
    },
    book(a) { const c = Q.checkBook(a); if (!c.ok) return c; const p = { code: code(), date: a.date, hour: a.hour, people: a.people, status: 'valid' }; seat(p); passes.set(p.code, p); taken[day(p.date)][p.hour] += p.people; changed(); return { ok: true, simulated: 'No real place is booked.', ...show(p) }; },
    get(raw) { const c = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const p = passes.get(c); if (p) return { ok: true, ...show(p) }; const typo = c.length === 5 && [...c].every(x => ABC.includes(x)) && check(c.slice(0, 4)) !== c[4]; return { ok: false, reason: typo ? 'One letter of this code is wrong. Read it again.' : 'There is no pass with this code.' }; },
    checkMove({ pass, date, hour }) { const g = Q.get(pass); if (!g.ok) return g; if (g.status !== 'valid') return { ok: false, reason: `This pass is ${g.status}.` }; if (day(date) < 0) return Q.day(date); if (!whole(hour, 0, 23)) return { ok: false, reason: 'Give an hour from 0 to 23.' }; if (g.date === date && g.hour === hour) return { ok: false, reason: 'The pass is already for this time.' }; if (past(day(date), hour) || free(day(date), hour) < g.people) return { ok: false, reason: `${date}, ${hourName(hour)} has no room for ${g.people}.`, tryInstead: Q.find({ people: g.people, date }).quietestTimes.slice(0, 3) }; return { ok: true, from: `${g.date}, ${g.time}`, to: `${date}, ${hourName(hour)}`, people: g.people }; },
    move(a) { const c = Q.checkMove(a); if (!c.ok) return c; const p = passes.get(Q.get(a.pass).pass); Q.release(p); Object.assign(p, { date: a.date, hour: a.hour }); seat(p); taken[day(p.date)][p.hour] += p.people; Q.serve(); changed(); return { ok: true, ...show(p) }; },
    release(p) { taken[day(p.date)][p.hour] -= p.people; },
    cancel(raw) { const g = Q.get(raw); if (!g.ok) return g; if (g.status !== 'valid') return { ok: false, reason: `This pass is ${g.status}.` }; const p = passes.get(g.pass); p.status = 'cancelled'; Q.release(p); const given = Q.serve(); changed(); return { ok: true, ...show(p), placesGoTo: given.length ? `${given.length} waiting ${given.length === 1 ? 'family' : 'families'}` : 'the waiting list first, never straight back to an agent' }; },
    wait({ date, people }) { if (day(date) < 0) return Q.day(date); if (!whole(people, 1, 10)) return { ok: false, reason: 'One request is for 1 to 10 people.' }; if (waiting.length >= 2) return { ok: false, reason: 'You already have two requests waiting.' }; const w = { date, people, at: waiting.length + 1 }; waiting.push(w); Q.serve(); changed(); return { ok: true, waitingFor: date, people, note: 'The first cancelled places go to the waiting list, in order.' }; },
    serve() { const done = []; for (const w of waiting.slice()) { const h = [...Array(24).keys()].find(k => !past(day(w.date), k) && free(day(w.date), k) >= w.people); if (h === undefined) continue; const p = { code: code(), date: w.date, hour: h, people: w.people, status: 'valid', fromWaiting: true }; seat(p); passes.set(p.code, p); taken[day(w.date)][h] += w.people; waiting.splice(waiting.indexOf(w), 1); done.push(p); } return done; },
    // When to leave home, from the distance alone. The distance is not stored.
    journey({ pass, distanceKm }) {
      const g = Q.get(pass); if (!g.ok) return g; if (g.status !== 'valid') return { ok: false, reason: `This pass is ${g.status}.` }; if (!Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 3000) return { ok: false, reason: 'Give the distance in km, from 0 to 3000.' };
      const drive = Math.ceil(distanceKm / SPEED * 60 * 1.15 / 5) * 5, pod = absolute(passes.get(g.pass)), leave = pod - EARLY - drive, late = nowMin() - leave;
      return { ok: true, ...g, travelMinutes: drive, assumes: `${SPEED} km an hour on the road and 15% extra time. Long trips also need rest stops.`, leaveBy: stamp(leave), leaveByMinute: leave, canMakeIt: late <= 0, ...(late > 0 ? { minutesLate: late, whatToDo: 'Take the next pod for this many minutes late.' } : {}) };
    },
    // Late or missed: the same pass moves to the next pod with room. A small share of every hour is kept for this.
    checkNext({ pass, minutesLate }) {
      const g = Q.get(pass); if (!g.ok) return g; if (g.status !== 'valid') return { ok: false, reason: `This pass is ${g.status}.` }; if (!whole(minutesLate, 1, 2880)) return { ok: false, reason: 'Say how late, from 1 minute to 2 days.' };
      const p = passes.get(g.pass), from = Math.max(absolute(p), nowMin() - 1) + minutesLate;
      for (let m = Math.ceil(from / 5) * 5; m < DAYS * 1440; m += 5) { const d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, same = p.date === dates[d] && p.hour === h; if (spare(d, h) >= (same ? 0 : p.people)) return { ok: true, pass: p.code, people: p.people, was: { date: g.date, podTime: g.podTime }, next: stamp(m), minute: m }; }
      return { ok: false, reason: 'No later pod has room in the open days.' };
    },
    next(a) { const c = Q.checkNext(a); if (!c.ok) return c; const p = passes.get(c.pass); Q.release(p); Object.assign(p, { date: dates[Math.floor(c.minute / 1440)], hour: Math.floor(c.minute / 60) % 24, minute: c.minute % 60 }); taken[day(p.date)][p.hour] += p.people; Q.serve(); changed(); return { ok: true, was: c.was, ...show(p) }; },
    // At the base camp. Nobody passes without a valid time, and nobody is turned away without a new one.
    gate({ pass, date = dates[0], hour, people }) {
      if (day(date) < 0) return Q.day(date); if (!whole(hour, 0, 23)) return { ok: false, reason: 'Give an hour from 0 to 23.' };
      const g = pass ? Q.get(pass) : { ok: false, reason: 'No pass.' }, size = g.ok ? g.people : people || 1, next = () => Q.find({ people: size, date }).quietestTimes.slice(0, 3);
      if (g.ok && g.status === 'valid' && g.date === date && Math.abs(g.hour - hour) <= 1) return { ok: true, letIn: true, goTo: `Entrance ${g.entrance}, straight to the pod at ${g.podTime}`, ...g };
      if (g.ok && g.status === 'valid' && g.date === date && hour > g.hour) { const n = Q.checkNext({ pass: g.pass, minutesLate: (hour - g.hour) * 60 }); if (n.ok) return { ok: true, letIn: false, why: `The pod left at ${g.podTime}.`, nextPod: n.next, offerNow: next(), say: 'Move the pass to the next pod. The family does not lose its visit.' }; }
      return { ok: true, letIn: false, why: !g.ok ? g.reason : g.status !== 'valid' ? `This pass is ${g.status}.` : `This pass is for ${g.date}, ${g.time}.`, offerNow: next(), say: 'Offer one of these times before the family leaves the base camp.' };
    },
    mine: () => [...passes.values()].map(p => ({ ...show(p), fromWaiting: !!p.fromWaiting })), waiting: () => waiting.map(w => ({ ...w })),
  };
  return Q;
}
// What one hourly limit would have meant for one day. Plain arithmetic.
export function redistribute({ booked, arrived, dailyLimit = DAILY }) {
  if (![booked, arrived, dailyLimit].every(v => whole(v, 0, 1000000)) || !dailyLimit || booked > dailyLimit) return { ok: false, reason: 'Give whole numbers, with bookings not above the daily limit.' };
  const without = Math.max(0, arrived - booked), sameDay = Math.min(without, dailyLimit - booked);
  return { ok: true, assumes: 'Every booking is used that day, the limit is kept, and people are told before they leave the base camp.', booked, arrived, dailyLimit, aboveLimit: Math.max(0, arrived - dailyLimit), cameWithoutABookingForThatDay: without, offeredAFreePlaceTheSameDay: sameDay, offeredAnotherDay: without - sameDay };
}

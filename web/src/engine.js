// Day simulation: every pod is followed from entrance to viewing bay to exit.
// Deterministic (no random numbers) and mirrored in server/app/engine.py.
export const TIERS = [
  { id: 'open', name: 'Open visit', price: 0, minutes: 1 },
  { id: 'plus', name: '₹200 ticket', price: 200, minutes: 2 },
  { id: 'extended', name: '₹1,000 ticket', price: 1000, minutes: 5 },
  { id: 'reserved', name: 'VIP pod', price: 0, minutes: 10 },
];
export const DEFAULTS = {
  people: 100000, levels: 2, gates: 10, seats: 4, bays: 24, berths: 2, fill: 0.92,
  mix: [0.85, 0.10, 0.04, 0.01], swap: 12, board: 25, open: 5.5, close: 22,
  pauses: [[13, 13.5], [18, 18.5]], booked: true, bonus: true,
};
// Ride time in seconds at 1 m/s to and from the gallery, per level (from paths.js).
export const TRAVEL_IN = [161, 257, 325, 366, 379, 365];
export const TRAVEL_OUT = [126, 217, 280, 316, 324, 305];
// Assumed walk-in arrivals, share per hour from 04:00.
const WALKIN = [4, 8, 11, 12, 12, 11, 9, 7, 5, 3, 3, 3, 4, 4, 3, 1];

function walkInTime(u) {
  const total = WALKIN.reduce((a, b) => a + b, 0);
  let need = u * total;
  for (let i = 0; i < WALKIN.length; i++) {
    if (need <= WALKIN[i]) return (4 + i + need / WALKIN[i]) * 3600;
    need -= WALKIN[i];
  }
  return (4 + WALKIN.length) * 3600;
}
// Quiet-time bonus: the longest free view, 60 to 120 s, that still clears arrivals with 10% to spare.
export function freeSeconds({ perHour, levels, seats, mix, bays = 24, fill = 0.92, swap = 12 }) {
  const allowed = levels * bays * seats * fill * 3600 / (1.1 * Math.max(1, perHour)) - swap, paid = mix[1] * 120 + mix[2] * 300 + mix[3] * 600;
  return mix[0] > 0 ? Math.max(60, Math.min(120, Math.floor((allowed - paid) / mix[0] / 5 + 1e-9) * 5)) : 60;
}
const minIndex = a => { let k = 0; for (let i = 1; i < a.length; i++) if (a[i] < a[k]) k = i; return k; };

export function simulate(input = {}) {
  const p = { ...DEFAULTS, ...input };
  const perPod = p.seats * p.fill, n = Math.ceil(p.people / perPod);
  const openS = p.open * 3600, closeS = p.close * 3600;
  const pauses = p.pauses.map(([a, b]) => [a * 3600, b * 3600]);
  const avg = t => t.slice(0, p.levels).reduce((a, b) => a + b, 0) / p.levels;
  const tin = avg(TRAVEL_IN), tout = avg(TRAVEL_OUT);
  const gate = new Array(p.gates * p.berths).fill(openS - p.board - tin);
  const bay = new Array(p.levels * p.bays).fill(openS);
  const credit = [0, 0, 0, 0], waits = new Float64Array(n), counts = [0, 0, 0, 0];
  const slot = 600, slots = 6 * 40, arr = new Float64Array(slots), gone = new Float64Array(slots);
  let sum = 0, finish = 0, byClose = 0, busy = 0, freeTime = 0, freePods = 0;
  const total = WALKIN.reduce((a, b) => a + b, 0), rate = at => p.booked ? p.people * 3600 / (closeS - openS - 1800) : p.people * WALKIN[Math.min(15, Math.max(0, Math.floor(at / 3600) - 4))] / total;
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const at = p.booked ? openS - 900 + u * (closeS - openS - 1800) : walkInTime(u);
    let c = 0;
    for (let i = 0; i < 4; i++) { credit[i] += p.mix[i]; if (credit[i] > credit[c] + 1e-9) c = i; }
    credit[c] -= 1; counts[c] += perPod;
    const g = minIndex(gate), start = Math.max(at, gate[g]);
    gate[g] = start + p.board;
    const b = minIndex(bay);
    let view = Math.max(start + p.board + tin, bay[b]);
    for (const [a, z] of pauses) if (view >= a && view < z) view = z;
    const wait = Math.max(0, view - at - p.board - tin);
    let dwell = TIERS[c].minutes * 60;
    if (c === 0) { if (p.bonus && wait < 120) dwell = freeSeconds({ ...p, perHour: rate(at) }); freeTime += dwell; freePods++; }
    bay[b] = view + dwell + p.swap; busy += dwell;
    waits[k] = wait; sum += wait;
    if (view + dwell > finish) finish = view + dwell;
    if (view + dwell <= closeS) byClose += perPod;
    arr[Math.min(slots - 1, Math.floor(at / slot))] += perPod;
    gone[Math.min(slots - 1, Math.floor((at + wait) / slot))] += perPod;
  }
  const line = []; let q = 0, peak = 0;
  for (let i = 0; i < slots; i++) { q += arr[i] - gone[i]; const v = Math.max(0, Math.round(q)); line.push(v); if (v > peak) peak = v; }
  const sorted = Array.from(waits).sort((a, b) => a - b);
  const meanDwell = TIERS.reduce((s, t, i) => s + t.minutes * 60 * p.mix[i], 0);
  const bays = p.levels * p.bays, podsPerHour = bays * 3600 / (meanDwell + p.swap);
  return {
    fleet: Math.ceil(podsPerHour * (p.board + tin + meanDwell + p.swap + tout) / 3600), podsPerHour,
    params: p, pods: n, bays, waitAvg: sum / n / 60, waitP95: sorted[Math.floor(n * 0.95)] / 60,
    waitMax: sorted[n - 1] / 60, finishHour: finish / 3600, served: Math.min(p.people, Math.round(byClose)),
    doorToDoor: (sum / n + p.board + tin + busy / n + tout) / 60, rideMinutes: (tin + tout) / 60,
    galleryPerHour: bays * perPod * 3600 / (meanDwell + p.swap),
    gatesPerHour: p.gates * p.berths * perPod * 3600 / p.board,
    queue: line, queuePeak: peak, counts: counts.map(Math.round),
    freeView: freePods ? freeTime / freePods : 0,
    timeShare: TIERS.map((t, i) => i ? t.minutes * 60 * counts[i] / perPod / busy : freeTime / busy),
    ticketIncome: TIERS.reduce((s, t, i) => s + t.price * p.people * p.mix[i], 0),
  };
}

// Smallest build that finishes before closing with an average wait of 20 minutes or less.
export function fit(base) {
  for (const seats of [4, 5, 6]) for (let levels = 1; levels <= 6; levels++) for (const gates of [10, 15, 20, 25, 30]) {
    const r = simulate({ ...base, seats, levels, gates });
    if (r.finishHour <= r.params.close && r.waitAvg <= 20) return { seats, levels, gates };
  }
  return { seats: 6, levels: 6, gates: 30 };
}

// Staff on duty per shift. Ratios are planning assumptions, shown on the page.
export const ROLES = [
  { id: 'host', name: 'Entrance hosts', why: '1 per 2 entrances', n: p => Math.ceil(p.gates / 2) },
  { id: 'access', name: 'Access helpers (elders, wheelchairs, prams)', why: '1 per 5 entrances', n: p => Math.ceil(p.gates / 5) },
  { id: 'gallery', name: 'Gallery stewards', why: '2 per level', n: p => p.levels * 2 },
  { id: 'exit', name: 'Quick-exit and medical team', why: '3 lifts per level share 2, plus a room of 4', n: p => p.levels * 2 + 4 },
  { id: 'secure', name: 'Security officers (first check and re-check yard)', why: '1 per level rail, plus 4 in the yard', n: p => p.levels + 4 },
  { id: 'rail', name: 'Rail technicians', why: '1 per 2 levels, at least 2', n: p => Math.max(2, Math.ceil(p.levels / 2)) },
  { id: 'offer', name: 'Water, food and donation stores', why: '2 per level, plus 2', n: p => p.levels * 2 + 2 },
  { id: 'control', name: 'Control room', why: 'always 3', n: () => 3 },
];
export const staffPlan = p => ROLES.map(r => ({ id: r.id, name: r.name, why: r.why, perShift: r.n(p) }));

// How many bays can really see through one doorway, on one row.
export function sightline({ door, depth, distance, pitch = 3.05, seats = 4, hours = 15.5 }) {
  const width = door * distance / depth, bays = Math.floor(width / pitch);
  return { width, bays, perDay: Math.round(bays * seats * 0.92 * 3600 / 72 * hours) };
}

// Can a pod stop before it reaches the one in front, even if that one stops dead?
export const SAFETY = { speed: 1, brake: 2, reaction: 0.3, clear: 1.1 };
export function braking({ speed, brake, reaction, clear } = SAFETY) { const stop = speed * reaction + speed * speed / (2 * brake); return { stop, factor: clear / stop }; }

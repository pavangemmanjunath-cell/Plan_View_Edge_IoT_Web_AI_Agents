// Rail geometry in metres. The viewpoint is at the origin and faces east (+z). North is +x, south is -x.
// Pods come in from the north-east and move north -> east -> south, which is clockwise seen from above.
// Curves below are worked out for x < 0 and mirrored once, in resample().
export const G = { arc: 62 * Math.PI / 180, slots: 24, rFront: 15.4, rBack: 18.1, rIn: 21, rOut: 11, lift: 3.4, lane: 2.2, ds: 0.5, side: 46 };
const pol = (r, a) => [r * Math.sin(a), r * Math.cos(a)];
export const polar = (r, a) => [-r * Math.sin(a), r * Math.cos(a)];
export const levelY = l => 1 + G.lift * l;
const helixR = l => l ? 14.8 - G.lane * (l - 1) : 17;
export const laneX = l => G.side - helixR(l);
export const bayAngle = b => -G.arc + (b + 0.5) * 2 * G.arc / G.slots;
export const bayR = b => b % 2 ? G.rFront : G.rBack;
export const bayY = (l, b) => levelY(l) + (b % 2 ? 0 : 0.7);
export const gateX = (g, n) => { const p = Math.min(5, 87 / (n - 1)); return 1.5 + (g - (n - 1) / 2) * p; };
export const collectorZ = l => 57 + 1.45 * l;
export const GATE_Z = 69;

function resample(pts, marks = {}) {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const len = s[s.length - 1], n = Math.floor(len / G.ds), out = []; let j = 1;
  for (let i = 0; i <= n + 1; i++) { const t = Math.min(len, i * G.ds); while (j < s.length - 1 && s[j] < t) j++; const f = (t - s[j - 1]) / ((s[j] - s[j - 1]) || 1); out.push(pts[j].map((v, k) => pts[j - 1][k] + (v - pts[j - 1][k]) * f)); }
  for (const q of out) q[0] = -q[0];
  const m = {}; for (const k in marks) m[k] = s[marks[k]];
  return { pts: out, len, m };
}
export function at(path, s, out) {
  const t = Math.max(0, Math.min(path.len, s)) / G.ds, i = Math.min(path.pts.length - 2, Math.floor(t)), f = t - i, a = path.pts[i], b = path.pts[i + 1];
  out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f; out[2] = a[2] + (b[2] - a[2]) * f;
  out[3] = Math.atan2(b[0] - a[0], b[2] - a[2]); return out;
}
const line = (p, a, b, n = 12) => { for (let i = 1; i <= n; i++) p.push(a.map((v, k) => v + (b[k] - v) * i / n)); };
const bez = (p, a, b, c, d, n = 40) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; p.push(a.map((v, k) => u * u * u * v + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])); } };
const corner = (p, a, b, c, n = 10) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; p.push(a.map((v, k) => u * u * v + 2 * u * t * b[k] + t * t * c[k])); } };

// Entrance side: collector -> first check -> water -> flower and material collection -> spiral climb -> money offering (north) -> gallery outer rail.
export function inbound(l) {
  const x = -laneX(l), zc = collectorZ(l), y0 = 0.35, r = helixR(l), top = y0 + G.lift * l, y = levelY(l), p = [[x + 3, y0, zc]];
  corner(p, p[0], [x, y0, zc], [x, y0, zc - 3]); line(p, p[p.length - 1], [x, y0, 50]);
  const scan = p.length - 1; line(p, [x, y0, 50], [x, y0, 45]); const water0 = p.length - 1; line(p, [x, y0, 45], [x, y0, 37]); const goods0 = p.length - 1; line(p, [x, y0, 37], [x, y0, 28.5]); const goods1 = p.length - 1; line(p, [x, y0, 28.5], [x, y0, 28], 2);
  for (let i = 1; i <= l * 48; i++) { const a = -i / 48 * 2 * Math.PI; p.push([-G.side + r * Math.cos(a), y0 + G.lift * i / 48, 28 + r * Math.sin(a)]); }
  const offer0 = p.length - 1; line(p, [x, top, 28], [x, y, 8]); const offer1 = p.length - 1;
  const [ax, az] = pol(G.rIn, -G.arc), c = Math.cos(G.arc), s = Math.sin(G.arc);
  bez(p, [x, y, 8], [x, y, -6], [ax - c * 12, y, az - s * 12], [ax, y, az]);
  const arc = p.length - 1;
  for (let i = 1; i <= 72; i++) { const [q, z] = pol(G.rIn, -G.arc + i / 72 * 2 * G.arc); p.push([q, y, z]); }
  return resample(p, { arc, scan, water0, goods0, goods1, offer0, offer1 });
}
// A pod that fails the first check drops below the plaza and comes up in the re-check yard, away from the crowd.
export function recheck(l) {
  const x = -laneX(l), p = [[x, 0.35, 50]]; bez(p, p[0], [x, -1, 47], [x - 2, -3.4, 46], [-46, -3.2, 46.5]); bez(p, p[p.length - 1], [-54, -3.2, 46.5], [-56, 0.35, 45.5], [-62 - l * 1.2, 0.35, 45.5]); return resample(p);
}
// Exit side: gallery inner rail -> spiral down -> blessed food (south-east) -> way out.
export function outbound(l) {
  const x = laneX(l), y0 = 0.35, r = helixR(l), top = y0 + G.lift * l, y = levelY(l), yi = y - 0.8, p = [], m = {};
  for (let i = 0; i <= 72; i++) { const [q, z] = pol(G.rOut, -G.arc + i / 72 * 2 * G.arc); p.push([q, yi, z]); }
  m.arcEnd = p.length - 1;
  const [ax, az] = pol(G.rOut, G.arc), c = Math.cos(G.arc), s = Math.sin(G.arc);
  bez(p, [ax, yi, az], [ax + c * 12, yi, az - s * 12], [x, yi, -8], [x, yi, 8]);
  line(p, [x, yi, 8], [x, top, 28]);
  for (let i = 1; i <= l * 48; i++) { const a = Math.PI + i / 48 * -2 * Math.PI; p.push([G.side + r * Math.cos(a), top - G.lift * i / 48, 28 + r * Math.sin(a)]); }
  m.food0 = p.length - 1; const ze = 53.5 - 1.6 * l;
  line(p, [x, y0, 28], [x, y0, ze - 3]); corner(p, [x, y0, ze - 3], [x, y0, ze], [x + 3, y0, ze]); m.food1 = p.length - 1;
  line(p, [x + 3, y0, ze], [65, y0, ze]);
  return resample(p, m);
}

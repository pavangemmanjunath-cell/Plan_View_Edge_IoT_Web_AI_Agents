// The simulated day on the first screen: buses leave three places, travel to the site gate, and the
// people they bring wait there until the gate can let them in. Every number comes from gateDay().
import { Desk, GROUPS, gateDay, clock, TRAVEL, DAY } from './timetable.js';

const $ = q => document.querySelector(q), n = v => Math.round(v).toLocaleString('en-IN');
const FROM = Object.keys(TRAVEL), SPEEDS = { slow: 3, normal: 10, fast: 30 }; // simulated minutes a second
const canvas = $('#sim'), ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let day = null, t = DAY.from + 30, playing = !still, speed = SPEEDS.normal, last = 0, shown = -1, W = 0, H = 0;

const limit = () => Desk.limit || Math.round(Number($('#cap').value)) || 4000;

// Work the day out again whenever the timetable or the limit changes.
function rebuild() {
  day = gateDay(Desk.groups, limit());
  if (!day.ok) return;
  const planned = gateDay(GROUPS, limit()), w = day.worst, p = planned.worst;
  const line = Desk.limit
    ? `Spaced timetable: at worst ${n(w.peopleWaiting)} people wait at the gate, about ${w.waitMinutes} min. As planned it was ${n(p.peopleWaiting)} people, about ${p.waitMinutes} min, at ${p.at}.`
    : `Planned timetable: at ${w.at}, ${n(w.peopleWaiting)} people wait at the gate, about ${w.waitMinutes} min. Space the buses to see the difference.`;
  $('#simsum').textContent = line;
  canvas.setAttribute('aria-label', `Simulated day at the gate. ${line}`);
  shown = -1;
}

// Where each place's road runs: from the place on the left to the gate on the right.
function road(i) {
  const y = H * (0.2 + i * 0.3), gx = W * 0.64, gy = H * 0.5;
  return [[96, y], [W * 0.4, y], [gx, gy]];
}
function along(path, f) {
  const seg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])), total = seg.reduce((a, b) => a + b, 0);
  let d = Math.max(0, Math.min(1, f)) * total;
  for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const k = d / seg[i], a = path[i], b = path[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } d -= seg[i]; }
  return path[path.length - 1];
}

function size() {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw() {
  if (!day || !day.ok || !W) return;
  const now = Math.floor(t), waiting = day.waiting[Math.min(day.waiting.length - 1, Math.max(0, now - DAY.from))] || 0, perMinute = limit() / 60;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#e4f1ec'; ctx.fillRect(0, 0, W, H);
  // Roads and the places buses leave from.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  FROM.forEach((name, i) => {
    const p = road(i);
    ctx.strokeStyle = '#b9cbc6'; ctx.lineWidth = 14; ctx.beginPath(); p.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 10]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#10292b'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'left'; ctx.fillText(name, 8, p[0][1] - 14);
    ctx.font = '12px system-ui'; ctx.fillStyle = '#476264'; ctx.fillText(`${TRAVEL[name]} min away`, 8, p[0][1] + 24);
  });
  // Buses held at their start, waiting in their own bay.
  const bay = FROM.map(() => 0);
  day.buses.forEach(b => { if (b.heldFrom <= t && t < b.depart) bay[FROM.indexOf(b.from)]++; });
  bay.forEach((c, i) => { if (!c) return; const [x, y] = road(i)[0]; ctx.fillStyle = '#e0a21b'; for (let k = 0; k < Math.min(c, 12); k++) ctx.fillRect(x - 6 + (k % 6) * 9, y - 4 + Math.floor(k / 6) * 7 - 2, 7, 5); ctx.fillStyle = '#7a5200'; ctx.font = '600 12px system-ui'; ctx.fillText(`${c} held here`, x + 52, y - 8); });
  // Buses on the road.
  let onRoad = 0;
  day.buses.forEach((b, k) => {
    if (b.depart > t || b.arrive <= t) return; onRoad++;
    const [x, y] = along(road(FROM.indexOf(b.from)), (t - b.depart) / (b.arrive - b.depart)), dy = ((k % 3) - 1) * 3;
    ctx.fillStyle = '#176f70'; ctx.fillRect(x - 7, y - 3.5 + dy, 14, 7); ctx.fillStyle = '#cfe9e4'; ctx.fillRect(x - 5, y - 2 + dy, 9, 2);
  });
  // The gate, and the people waiting behind it. One dot is one busload: 50 people.
  const gx = W * 0.64 + 10;
  ctx.fillStyle = '#10292b'; ctx.fillRect(gx, H * 0.18, 6, H * 0.64);
  ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Site gate', gx + 3, H * 0.13);
  ctx.font = '12px system-ui'; ctx.fillStyle = '#476264'; ctx.fillText(`${n(limit())} an hour`, gx + 3, H * 0.92);
  const cols = Math.max(4, Math.floor((W - gx - 30) / 11)), rows = Math.floor(H * 0.64 / 11), dots = Math.ceil(waiting / 50), most = cols * rows;
  for (let d = 0; d < Math.min(dots, most); d++) {
    const mins = d * 50 / perMinute;
    ctx.fillStyle = mins < 15 ? '#2f7f7a' : mins < 45 ? '#e0a21b' : '#c0392b';
    ctx.beginPath(); ctx.arc(gx + 20 + (d % cols) * 11, H * 0.2 + Math.floor(d / cols) * 11, 4, 0, 7); ctx.fill();
  }
  if (dots > most) { ctx.fillStyle = '#c0392b'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'right'; ctx.fillText(`+${n((dots - most) * 50)} more`, W - 10, H * 0.92); }
  if (now !== shown) {
    shown = now;
    $('#t-clock').textContent = clock(Math.min(now, 1439));
    $('#t-road').textContent = n(onRoad);
    $('#t-gate').textContent = n(waiting);
    $('#t-wait').textContent = `${Math.round(waiting / perMinute)} min`;
    $('#t-held').textContent = n(bay.reduce((a, b) => a + b, 0));
    $('#time').value = now;
  }
}

function frame(ms) {
  const dt = last ? Math.min(0.25, (ms - last) / 1000) : 0; last = ms;
  if (playing) { t += dt * speed; if (t >= DAY.to) { t = DAY.to; setPlaying(false); } }
  draw();
  requestAnimationFrame(frame);
}

function setPlaying(on) {
  playing = on;
  $('#play').textContent = on ? 'Pause' : t >= DAY.to ? 'Play the day again' : 'Play the day';
  $('#play').setAttribute('aria-pressed', String(on));
}

$('#play').addEventListener('click', () => { if (!playing && t >= DAY.to) t = DAY.from; setPlaying(!playing); });
document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => {
  speed = SPEEDS[b.dataset.speed];
  document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
const slider = $('#time'); slider.min = DAY.from; slider.max = DAY.to;
slider.addEventListener('input', () => { t = Number(slider.value); shown = -1; setPlaying(false); });
$('#cap').addEventListener('input', () => { if (!Desk.limit) rebuild(); });
Desk.subs.add(rebuild);
addEventListener('resize', () => { size(); shown = -1; });
size(); rebuild(); setPlaying(playing); requestAnimationFrame(frame);

// Ready-made questions for the chat: each fills the message box, and the visitor presses Send.
document.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => {
  const box = document.querySelector('#ns-input');
  if (!box || box.disabled) { $('#assistant-status').textContent = 'Connect an AI model below first, then ask.'; document.querySelector('.assistant-settings')?.setAttribute('open', ''); return; }
  box.value = b.dataset.ask; box.dispatchEvent(new Event('input', { bubbles: true })); box.focus();
}));

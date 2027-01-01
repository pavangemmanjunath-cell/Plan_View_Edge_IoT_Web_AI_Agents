import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, createPortal } from 'react-dom/client';
import { Ops as Site } from './ops.js';
import { simulate, fit, staffPlan, sightline, braking, SAFETY, TIERS, DEFAULTS } from './engine.js';
import { createScene, TIER_COLORS } from './scene.js';
import { AGENTS, respond } from './agents.js';
import { ITEMS, TOUR_TIMES, append, verify, dayMoney } from './ledger.js';
import { post, SERVER } from './api.js';
import { useServer } from './use-server.js';
import { html, Seg, Slide, n0, clock, mins, ms } from './ui.js';
import { Control } from './control.js';
import { Pods } from './pods.js';
import { QueuePage } from './queuepage.js';
import { AgentsPage } from './agentsmap.js';
import { Desktop } from './desktop.js';
import { BusDeskPage } from './busdesk.js';
import { JourneyPage } from './journeypage.js';
const PRESETS = [[50000, 2, 10], [100000, 2, 10], [200000, 4, 20], [300000, 6, 30]].map(([people, levels, gates]) => ({ people, levels, gates, seats: 4 }));
const LAKH = { 50000: 'quiet day', 100000: '1 lakh', 200000: '2 lakh', 300000: '3 lakh' };
const START = { ...PRESETS[1], plus: 10, extended: 4, reserved: 1, booked: true, bonus: true };
const toParams = s => ({ people: s.people, levels: s.levels, gates: s.gates, seats: s.seats, booked: s.booked, bonus: s.bonus, mix: [1 - (s.plus + s.extended + s.reserved) / 100, s.plus / 100, s.extended / 100, s.reserved / 100] });

let fireNow = () => {};
function Stage({ s, set, say, view, onStats, onScene, onPick }) {
  const cv = useRef(), lb = useRef(), sc = useRef(), [stats, setStats] = useState(null), [speed, setSpeed] = useState(10), [cam, setCam] = useState('overview'), [err, setErr] = useState('');
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, [run, setRun] = useState(!still);
  useEffect(() => { try { sc.current = createScene(cv.current, lb.current, { onStats: v => { setStats(v); onStats(v); }, onRideEnd: () => setCam('overview'), onPick }); onScene(sc.current); if (typeof window !== 'undefined') window.__scene = sc.current; } catch (e) { setErr('This device could not start 3D graphics. All the results below still work.'); } return () => sc.current && sc.current.destroy(); }, []);
  useEffect(() => { if (sc.current) { sc.current.build({ levels: s.levels, gates: s.gates, seats: s.seats, mix: toParams(s).mix }); setCam(c => c === 'ride' ? 'overview' : c); } }, [s.levels, s.gates, s.seats, s.plus, s.extended, s.reserved]);
  useEffect(() => { sc.current && sc.current.setSpeed(speed); }, [speed]);
  useEffect(() => { sc.current && sc.current.setPaused(!run); }, [run]);
  const camNow = useRef('overview'); camNow.current = cam;
  const go = v => { setCam(v); sc.current && sc.current.view(v); };
  const fire = ev => {
    let info = {}; const S = sc.current;
    if (S && ev === 'unwell') { info = S.emergency() || {}; go('gallery'); }
    if (S && ev === 'screen') { info = S.screen() || {}; go('check'); }
    if (S && ev === 'stand') { info = S.standUp() || {}; setCam(''); }
    if (S && ev === 'fault') { S.closeLevel(s.levels - 1, true); go('overview'); }
    if (S && ev === 'ceremony') S.hold(true);
    say(ev, info, a => { if (a.set) set(a.set); if (a.reopen !== undefined && S) S.closeLevel(a.reopen, false); if (a.release && S) S.hold(false); if (a.seated && S) { S.resume(); setTimeout(() => camNow.current === '' && go('overview'), 2500); } });
  };
  fireNow = fire;
  const ride = stats && stats.ride;
  return html`<section className="stage" aria-label="3D simulation" hidden=${view === 'queue' || view === 'journey' || view === 'agents' || view === 'busdesk'}>
    <div className="view"><canvas ref=${cv} aria-label="3D model of a visitor site with pods moving on rails"></canvas><div className="labels" ref=${lb} aria-hidden="true"></div>
      ${err && html`<p className="err">${err}</p>`}
      ${stats && html`<dl className="hud"><div><dt>pods viewing now</dt><dd>${stats.viewing}</dd></div><div><dt>pods riding</dt><dd>${stats.moving + stats.boarding}</dd></div><div><dt>time in the simulation</dt><dd>${stats.time}</dd></div><div><dt>visits finished</dt><dd>${n0(stats.served)}</dd></div></dl>`}
      ${ride && html`<p className="ride">${ride.phase === 'viewing' ? `Your time at the viewpoint: ${ride.left} s left` : ride.phase === 'outbound' ? 'Leaving the gallery' : 'You are in the pod, on the way to the gallery'}</p>`}
      <div className="zoom"><button aria-label="Zoom in" onClick=${() => sc.current && sc.current.zoom(0.82)}>+</button><button aria-label="Zoom out" onClick=${() => sc.current && sc.current.zoom(1.2)}>−</button></div>
    </div>
    <div className="bar">
      <${Seg} label="Camera" value=${cam} onChange=${go} options=${[['overview', 'Whole site'], ['gates', 'Entrances'], ['check', 'First check'], ['water', 'Water cart'], ['gallery', 'Gallery'], ['viewpoint', 'Viewpoint'], ['food', 'Food'], ['top', 'Plan'], ['ride', 'Ride a pod']]} />
      <div className="row"><button className="solid" onClick=${() => setRun(!run)}>${run ? 'Pause' : 'Play'}</button><${Seg} label="Speed" value=${speed} onChange=${setSpeed} options=${[[1, 'Real time'], [10, '10×'], [30, '30×']]} /></div>
      <p className="key">${TIERS.map((t, i) => html`<span key=${t.id}><i style=${{ background: TIER_COLORS[i] }}></i>${t.name}, ${i ? t.minutes : '1 to 2'} min</span>`)}<span><i style=${{ background: '#ffd21f' }}></i>Sent to re-check</span><span><i style=${{ background: '#ff2222' }}></i>Quick exit</span></p>
    </div>
  </section>`;
}
let feedState; // set by App, read by Ops
function Ops() {
  const fire = ev => { document.querySelector('.stage').scrollIntoView({ behavior: 'smooth' }); fireNow(ev); };
  return html`<section className="band"><div className="two"><div><h2>Test the safety rules</h2><p>These fixed rules work without any AI model. They act on small things themselves and stop for a person on big ones.</p>
    <div className="events">${[['stand', 'Someone stands up'], ['screen', 'Suspicious item'], ['unwell', 'Baby crying or visitor unwell'], ['surge', '5,000 extra visitors'], ['fault', 'Rail fault'], ['ceremony', 'Ceremony begins'], ['offline', 'Central link lost']].map(([k, t]) => html`<button key=${k} onClick=${() => fire(k)}>${t}</button>`)}</div>
    <ul className="team">${AGENTS.map(([a, d]) => html`<li key=${a}><b>${a}</b> ${d}</li>`)}</ul></div>
    <${Log} /></div></section>`;
}
function Log() {
  const { log, asks, answer } = feedState;
  return html`<div className="log" aria-live="polite">${asks.map(a => html`<div className="ask" key=${a.id}><p>${a.text}</p><button className="solid" onClick=${() => answer(a, true)}>Yes</button><button onClick=${() => answer(a, false)}>Not yet</button></div>`)}
      <ol>${log.map(l => html`<li key=${l.id}><b>${l.who}</b> ${l.text}</li>`)}</ol></div>`;
}

function QueueChart({ a, b }) {
  const ref = useRef(), [w, setW] = useState(700); useEffect(() => { const ro = new ResizeObserver(e => setW(Math.max(280, e[0].contentRect.width))); ro.observe(ref.current); return () => ro.disconnect(); }, []);
  const h = 290, l = 8, top = 34, bot = 28, x0 = 4, x1 = 26, peak = Math.max(...a.queue, ...b.queue, 1), X = v => l + (v - x0) / (x1 - x0) * (w - l * 2), Y = v => h - bot - v / peak * (h - top - bot);
  const path = q => q.map((v, i) => [i / 6, v]).filter(([t]) => t >= x0 && t <= x1).map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const pk = q => { const m = Math.max(...q); return [q.indexOf(m) / 6, m]; }, [bt, bm] = pk(b.queue), [at, am] = pk(a.queue);
  return html`<svg ref=${ref} className="chart" height=${h} width="100%" role="img" aria-label=${`Visitors waiting through the day. Without booking the queue peaks at ${n0(bm)}, with booking at ${n0(am)}.`}>
    ${[6, 10, 14, 18, 22].map(t => html`<g key=${t}><line x1=${X(t)} x2=${X(t)} y1=${top} y2=${h - bot} className="grid" /><text x=${X(t)} y=${h - 8} textAnchor="middle">${String(t).padStart(2, '0')}:00</text></g>`)}
    <path d=${`${path(b.queue)}L${X(x1)} ${Y(0)}L${X(x0)} ${Y(0)}Z`} className="walkin" /><path d=${path(a.queue)} className="booked" /><line x1=${l} x2=${w - l} y1=${Y(0)} y2=${Y(0)} className="axis" />
    <text x=${Math.min(w - 8, X(bt) + 8)} y=${Y(bm) - 10} className="big" textAnchor=${w < 500 ? 'start' : 'middle'}>No booking: ${n0(bm)} waiting</text>
    <text x=${w - 10} y=${Y(am) - 12} textAnchor="end" className="big hot">Booked times: ${n0(am)}</text></svg>`;
}

const SAFE = braking();
const HAZARDS = [['Someone stands or leans out', 'Two different sensors, seat and posture', 'Level brakes together, voice message, steward confirms'], ['Belt opened while moving', 'Belt switch', 'Same stop, belt must close before restart'], ['Pod too close ahead', 'Wheel counter and radar', 'Zone stops without waiting for a server'], ['Rolling back on the climb', 'Direction sensor', 'Mechanical catch holds the pod'], ['Power cut', 'Voltage monitor', 'Brakes close by spring, standby power drives pods to the next quick exit'], ['Fire or smoke', 'Smoke and heat sensors', 'Climb stops, gallery empties by lifts, stairs and the side path']];
function Safe() {
  return html`<section className="band safe"><div className="two"><div><h2>Every pod can stop in half the gap in front of it</h2><p>At walking speed a pod needs ${SAFE.stop.toFixed(2)} m to stop. The rail always keeps ${SAFETY.clear.toFixed(1)} m clear.</p>
    <div className="gap"><i className="podbox"></i><span className="run"><b style=${{ width: `${SAFE.stop / SAFETY.clear * 100}%` }}>stops here</b></span><i className="podbox"></i></div><p className="num">${SAFE.factor.toFixed(1)}×</p><p>braking safety factor, with 0.3 s reaction and 2 m/s² braking.</p><p className="note">Calculated, not tested. A certified ride engineer must set the final limits.</p></div>
    <div className="haz">${HAZARDS.map(([a, b, c]) => html`<div key=${a}><h3>${a}</h3><p><b>Sensed by</b> ${b.toLowerCase()}</p><p><b>Response</b> ${c.toLowerCase()}</p></div>`)}</div></div></section>`;
}
const SEED = [['A-1001', '05:42', 'plus', 4], ['A-1001', '05:42', 'food', 2], ['A-1002', '05:44', 'open', 3], ['A-1002', '05:44', 'donation', 100], ['A-1003', '05:47', 'extended', 2], ['A-1003', '05:47', 'tour', 1], ['A-1004', '05:51', 'open', 4], ['A-1004', '05:51', 'lamp', 1]];
function Money({ r, report }) {
  const [rows, setRows] = useState([]), [visit, setVisit] = useState('open'), [size, setSize] = useState(4), [time, setTime] = useState(''), [extra, setExtra] = useState({}), [give, setGive] = useState(0), [ticket, setTicket] = useState(null), [bad, setBad] = useState(null), no = useRef(1005), m = dayMoney(r), top = Math.max(1, ...m.rows.map(x => x.amount));
  useEffect(() => { (async () => { let x = []; for (const [o, t, i, q] of SEED) x = await append(x, o, t, i, q); setRows(x); })(); }, []);
  const lines = [[visit, size], ...['food', 'guide', 'lamp', 'book', 'cloth'].filter(k => extra[k]).map(k => [k, extra[k]]), ...(time ? [['tour', 1]] : []), ...(give > 0 ? [['donation', give]] : [])], total = lines.reduce((s, [i, q]) => s + ITEMS[i][1] * q, 0);
  const buy = async () => { const order = `A-${no.current++}`, d = new Date(), at = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; let x = rows; for (const [i, q] of lines) x = await append(x, order, at, i, q); setRows(x); setTicket({ order, lines, total, time, at }); setBad(null); post('/api/ledger/sale', { order, time: at, lines: lines.map(([item, qty]) => ({ item, qty })) }, () => null); };
  const check = async () => { const b = await verify(rows); setBad(b); report({ ok: !b, bad: b, rows: rows.length, total: rows.reduce((s, x) => s + x.amount, 0) }); };
  const cheat = () => { const i = Math.min(4, rows.length - 1); setRows(rows.map((x, k) => k === i ? { ...x, amount: 200 } : x)); setBad(null); };
  const step = (k, d) => setExtra(e => ({ ...e, [k]: Math.max(0, Math.min(9, (e[k] || 0) + d)) }));
  return html`<section className="band money"><h2>Every rupee is on one open record</h2><p>Buy on the phone, at the entrance or from the pod seat. Shop goods are chosen on screen and handed over at the way out, so nobody carries bags past the viewpoint.</p>
    <div className="two"><form className="shop" onSubmit=${e => { e.preventDefault(); buy(); }}><h3>Buy on the spot</h3>
      <div className="line"><span>Visit</span><${Seg} label="Visit" value=${visit} onChange=${setVisit} options=${[['open', 'Free, 1 min'], ['plus', '₹200, 2 min'], ['extended', '₹1,000, 5 min']]} /></div>
      <${Slide} id="family" label="People" value=${size} min=${1} max=${6} onChange=${setSize} />
      ${['food', 'guide', 'lamp', 'book', 'cloth'].map(k => html`<div className="line" key=${k}><span>${ITEMS[k][0]}, ₹${ITEMS[k][1]}</span><span className="step"><button type="button" aria-label=${`Fewer: ${ITEMS[k][0]}`} onClick=${() => step(k, -1)}>−</button><output>${extra[k] || 0}</output><button type="button" aria-label=${`More: ${ITEMS[k][0]}`} onClick=${() => step(k, 1)}>+</button></span></div>`)}
      <label className="line" htmlFor="tour"><span>Live video tour, ₹300</span><select id="tour" value=${time} onChange=${e => setTime(e.target.value)}><option value="">None</option>${TOUR_TIMES.map(x => html`<option key=${x}>${x}</option>`)}</select></label>
      <label className="line" htmlFor="give"><span>Donation, ₹</span><input id="give" type="number" min="0" max="100000" step="1" inputMode="numeric" value=${give} onChange=${e => setGive(Math.max(0, Math.min(100000, Math.floor(+e.target.value || 0))))} /></label>
      <button className="solid">Get a sample ticket, ₹${n0(total)}</button><p className="note">Demonstration only. No payment is taken. Prices other than the visit tickets, and the tour times, are examples.</p></form>
    <div>${ticket ? html`<div className="ticket"><h3>${ticket.order}<small> sample ticket</small></h3>${ticket.lines.map(([i, q]) => html`<p key=${i}><span>${ITEMS[i][0]}${i === 'donation' ? '' : ` × ${q}`}</span><b>₹${n0(ITEMS[i][1] * q)}</b></p>`)}${ticket.time && html`<p><span>Video tour at</span><b>${ticket.time}</b></p>`}<p className="sum"><span>Total</span><b>₹${n0(ticket.total)}</b></p></div>` : ''}
      <h3>Today's record</h3><div className="book"><table><thead><tr><th>No.</th><th>Order</th><th>Item</th><th>₹</th><th>Seal</th></tr></thead><tbody>${rows.slice().reverse().map(x => html`<tr key=${x.n} className=${bad === x.n ? 'broken' : ''}><td>${x.n}</td><td>${x.order}</td><td>${ITEMS[x.item][0]}</td><td>${n0(x.amount)}</td><td>${x.hash.slice(0, 6)}</td></tr>`)}</tbody></table></div>
      <div className="row"><button className="solid" type="button" onClick=${check}>Close the day</button><button type="button" onClick=${cheat}>Try to change a record</button></div>
      <p aria-live="polite"><b>${bad === null ? '' : bad ? `Record ${bad} was changed. The day stays open and the auditor is told.` : 'All records match. Ready for the auditor to publish.'}</b></p></div></div>
    <h3 className="dayh">A full day at ${n0(r.params.people)} visitors: ₹${(m.total / 1e6).toFixed(1)} million</h3><div className="bars wide">${m.rows.map(x => html`<div key=${x.name}><p><b>${x.name}</b><span>₹${(x.amount / 1e6).toFixed(2)} million</span></p><div className="track"><i style=${{ width: `${x.amount / top * 100}%` }}></i></div></div>`)}</div><p className="note">Tickets follow the mix set above. The rest assumes 40% of pods donate ₹100, 30% take a ₹50 food pack, 8% buy ₹250 of shop goods and 2% book a ₹300 video tour.</p></section>`;
}
function Sight() {
  const [door, setDoor] = useState(1.2), [depth, setDepth] = useState(2.5), [distance, setDist] = useState(14), v = sightline({ door, depth, distance });
  return html`<section className="band sight"><div className="two"><div><h2>The doorway decides whether this works</h2><p>Pods cannot give everyone a minute if only a few pods can see in. Enter the real doorway of any hall, shrine or museum room to find out.</p>
    <${Slide} id="door" label="Doorway width" value=${door} min=${0.8} max=${12} step=${0.1} unit=" m" onChange=${setDoor} /><${Slide} id="depth" label="What people come to see, behind the doorway" value=${depth} min=${0.5} max=${8} step=${0.1} unit=" m" onChange=${setDepth} /><${Slide} id="dist" label="Pod to viewpoint" value=${distance} min=${5} max=${30} step=${1} unit=" m" onChange=${setDist} /></div>
    <div className="answer"><p className="num">${v.bays}</p><p>${v.bays === 1 ? 'pod' : 'pods'} per row can see it at the same time.</p><p>That is about <b>${n0(v.perDay)}</b> one-minute visits a day for one row, with 4-seat pods and 15.5 viewing hours.</p><p className="note">Starting values are examples, not measurements of any place. If the doorway is narrow, the choices are an open-fronted hall, a larger opening if the people in charge agree, or shorter visits. Upper rows also need enough height in the opening.</p></div></div></section>`;
}

const STAGES = [
  ['Book', 'Families choose an hour in the virtual queue and get a five-letter pass. It also carries any food or guide order, so every rupee is on one record.'],
  ['Board', 'Ten to thirty entrances in the north-east, two pods each. Low floor, seat belts, room for a wheelchair, pram or elder.'],
  ['First check', 'A sensor arch scans the moving pod at ground level. A doubtful pod drops below the plaza to the re-check yard and never climbs.'],
  ['Water', 'A small water cart travels beside the pod. Refillable cups, no plastic bottles.'],
  ['Recycling', 'Packaging and anything not allowed inside goes into the collection cart here, for sorting and recycling.'],
  ['Donation, if wished', 'A cart with a QR code and a sealed box comes alongside. Giving never changes the wait or the view.'],
  ['View', 'The pod turns to the viewpoint and stops: 1 minute free and up to 2 on quiet days, 2 at ₹200, 5 at ₹1,000, 10 for VIP.'],
  ['Food', 'Sealed food is loaded by cart near the way out for those who ordered it. Nobody needs to hand it over.'],
  ['Leave', 'Families step off to the south, away from people arriving, and collect any shop orders. The empty pod goes to whichever entrance is short.'],
];
const PLACES = [['North-west', 'Medical room and help desk', 'Always open'], ['North', 'Donation cart', 'Only if wished, from the seat'], ['North-east', 'Entrances and water', 'People arrive here'], ['West', 'The monument', 'Untouched, no rail behind it'], ['Centre', 'Open court', 'No rails, no machines, no noise'], ['East', 'Viewing gallery', 'Every pod faces the monument'], ['South-west', 'Rail depot and power', 'Away from visitors'], ['South', 'Pods leave the gallery', 'One direction, all day'], ['South-east', 'Food and way out', 'People leave here']];
const SENSORS = [
  ['First check arch', 'Metal detection, trace-vapour sampling, radar imaging of bags, under-pod camera', 'Clear, or send to re-check. A person makes the decision.'],
  ['Pod', 'Five cameras (cabin and all four sides), safety button, seat pressure, belt and door switches, posture sensor, smoke, speaker', 'Will not move unbelted. Stops the level if anyone stands or leans out. Leaves at the next quick exit on a call for help.'],
  ['Rail', 'Wheel counters, vibration, position beacons, obstacle radar', 'Keeps a safe gap and stops the zone without asking the centre.'],
  ['Entrances and plaza', 'Overhead depth counters, no face recognition', 'Counts people, warns at crowd-density limits.'],
  ['Carts', 'Water level and quality, fill weight, food seal and temperature', 'Calls for a refill, blocks a broken seal.'],
];

function App({ boot }) {
  const [s, setS] = useState({ ...START, ...(boot || {}) }), [log, setLog] = useState([{ id: 0, who: 'Coordinator', text: 'All agents running. Trigger an event to see how they respond.' }]), [asks, setAsks] = useState([]), id = useRef(1), [busy, setBusy] = useState(false), [scene, setScene] = useState(null), [stats, setStats] = useState(null), [unit, setUnit] = useState(null);
  const here = () => { const h = location.hash.slice(1); if (h === 'assistant' && self.eqView) return self.eqView; return self.eqView = ['simulation', 'control', 'pods', 'queue', 'journey', 'agents', 'busdesk'].includes(h) ? h : 'desktop'; }, [view, setView] = useState(here);
  useEffect(() => { const f = () => setView(here()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const openPod = u => { setUnit(u); location.hash = 'pods'; };
  const set = p => setS(o => ({ ...o, ...p })), params = toParams(s);
  useEffect(() => { try { window.claude?.hot?.snapshot(() => s); } catch (e) { /* page opened outside the viewer */ } }, [s]);
  const local = useMemo(() => simulate(params), [s]), r = useServer('/api/simulate', params, local), other = useMemo(() => simulate({ ...params, booked: !s.booked }), [s]), booked = s.booked ? r : other, walk = s.booked ? other : r;
  const three = useMemo(() => PRESETS.slice(1).map(p => [simulate({ ...p, booked: true }), simulate({ ...p, booked: false })]), []);
  const push = rows => setLog(l => [...rows.map(x => ({ ...x, id: id.current++ })), ...l].slice(0, 24));
  const say = async (ev, info, done) => { const o = await post('/api/agents/event', { event: ev, params, info }, () => respond(ev, params, info)); push(o.log); setAsks(q => [...o.ask.map(a => ({ ...a, id: id.current++, done })), ...q].slice(0, 3)); };
  Site.params = params; Site.push = push;
  feedState = { log, asks, answer: (a, yes) => { setAsks(q => q.filter(x => x !== a)); push([{ who: 'Human', text: yes ? `Yes: ${a.text}` : `Not yet: ${a.text}` }]); if (a.ticket) post('/api/agents/decide', { ticket: a.ticket, role: a.role, yes }, () => null); if (yes) a.done(a); else setTimeout(() => setAsks(q => [a, ...q].slice(0, 3)), 15000); } };
  const paid = s.plus + s.extended + s.reserved, share = 1 - r.timeShare[0], late = r.finishHour > DEFAULTS.close, staff = staffPlan(params), perShift = staff.reduce((t, x) => t + x.perShift, 0), flagged = r.pods * 0.01;
  const sim = view === 'simulation';
  return html`<${React.Fragment}>
    <nav className="tabs scroll" aria-label="Pages">${[['desktop', 'Simulation desktop'], ['simulation', 'Day planner'], ['queue', 'Virtual queue'], ['journey', 'My journey'], ['agents', 'Agents'], ['control', 'Control room'], ['pods', 'Pod records'], ['busdesk', 'Arrival Bus Desk'], ['assistant', 'Ask the agents']].map(([k, t]) => html`<a key=${k} href=${`#${k}`} aria-current=${view === k ? 'page' : undefined}>${t}</a>`)}</nav>
    <${Stage} s=${s} set=${set} say=${say} view=${view} onStats=${v => { Site.stats = v; Site.prune(); setStats(v); }} onScene=${v => { Site.scene = v; setScene(v); }} onPick=${openPod} />
    ${view === 'desktop' && html`<${Desktop} s=${s} set=${set} r=${r} walk=${walk} booked=${booked} stats=${stats} scene=${scene} presets=${PRESETS} names=${LAKH} fire=${ev => fireNow(ev)} Log=${Log} />`}
    ${view === 'queue' && html`<${QueuePage} />`}
    ${view === 'journey' && html`<${JourneyPage} />`}
    ${view === 'agents' && html`<${AgentsPage} />`}
    ${view === 'busdesk' && html`<${BusDeskPage} />`}
    ${createPortal(html`<${React.Fragment}>
    ${view === 'control' && scene && html`<${Control} scene=${scene} stats=${stats} s=${s} openPod=${openPod} /><section className="band"><h2>Record of decisions</h2><${Log} /></section>`}
    ${view === 'pods' && html`<${Pods} scene=${scene} s=${s} unit=${unit} setUnit=${setUnit} toStage=${() => document.querySelector('.stage').scrollIntoView({ behavior: 'smooth' })} />`}
    ${sim && html`<${React.Fragment}>
    <${Ops} />
    <section className="band plan"><h2>${late ? `This build cannot serve ${n0(s.people)} people by 22:00` : `${n0(s.people)} people each get their time, and the last visit ends at ${clock(r.finishHour)}`}</h2>
      <div className="two"><div className="ctrl">
        <${Seg} label="Visitors in a day" value=${s.people} onChange=${v => set(PRESETS.find(p => p.people === v))} options=${PRESETS.map(p => [p.people, `${n0(p.people)} (${LAKH[p.people]})`])} />
        <${Slide} id="gates" label="Entrances" value=${s.gates} min=${10} max=${30} onChange=${v => set({ gates: v })} /><${Slide} id="levels" label="Rail levels" value=${s.levels} min=${1} max=${6} onChange=${v => set({ levels: v })} />
        <div className="line"><span>Seats per pod</span><${Seg} label="Seats per pod" value=${s.seats} onChange=${v => set({ seats: v })} options=${[[4, '4'], [5, '5'], [6, '6']]} /></div>
        <div className="line"><span>Arrival</span><${Seg} label="Arrival" value=${s.booked} onChange=${v => set({ booked: v })} options=${[[true, 'Booked times'], [false, 'Walk-in']]} /></div>
        <div className="line"><span>Longer free view when quiet</span><${Seg} label="Longer free view when quiet" value=${s.bonus} onChange=${v => set({ bonus: v })} options=${[[true, 'On'], [false, 'Off']]} /></div>
        <${Slide} id="plus" label="₹200 ticket, 2 min" value=${s.plus} min=${0} max=${30} unit="%" onChange=${v => set({ plus: v })} /><${Slide} id="extended" label="₹1,000 ticket, 5 min" value=${s.extended} min=${0} max=${20} unit="%" onChange=${v => set({ extended: v })} /><${Slide} id="reserved" label="VIP pod, 10 min" value=${s.reserved} min=${0} max=${10} unit="%" onChange=${v => set({ reserved: v })} />
        <button className="solid" disabled=${busy} onClick=${() => { setBusy(true); setTimeout(() => { const b = fit({ ...params, booked: true }); set({ ...b, booked: true }); setBusy(false); }, 30); }}>${busy ? 'Working it out' : 'Size the build for me'}</button></div>
      <dl className="facts"><div className=${r.waitAvg > 60 ? 'bad' : ''}><dt>Average wait</dt><dd>${mins(r.waitAvg)}</dd></div><div><dt>Longest wait</dt><dd>${mins(r.waitMax)}</dd></div><div><dt>Entrance to way out</dt><dd>${mins(r.doorToDoor)}</dd></div><div className=${late ? 'bad' : ''}><dt>Last visit ends</dt><dd>${clock(r.finishHour)}</dd></div><div><dt>Gallery can serve</dt><dd>${n0(r.galleryPerHour)}<small> an hour</small></dd></div><div><dt>Pods needed</dt><dd>${n0(r.fleet)}</dd></div><div><dt>Average free view</dt><dd>${ms(r.freeView)}<small> min</small></dd></div><div><dt>Ticket income</dt><dd>₹${(r.ticketIncome / 1e6).toFixed(1)}<small> million a day</small></dd></div></dl></div>
      <p className="fair">${paid ? `${paid}% of visitors hold a ticket or VIP pod and use ${Math.round(share * 100)}% of all viewing time. Tickets buy a longer look, never a shorter queue.` : 'Everyone gets the same time.'}</p>${SERVER && html`<p className="note">${r === local ? 'Results from this browser. The Python server is not answering.' : 'Results from the Python server.'}</p>`}</section>

    <section className="band queue"><h2>Booked times cut the average wait from ${mins(walk.waitAvg)} to ${mins(booked.waitAvg)}</h2><p>Same building, same pods, same ${n0(s.people)} people. Only the arrival pattern changes.</p><${QueueChart} a=${booked} b=${walk} /><p className="note">Visitors waiting, by time of day. Open 05:30 to 22:00 with two assumed 30-minute ceremony pauses. The walk-in pattern is an assumed morning rush, not a measured one.</p></section>

    <section className="band three"><h2>One design, three crowd sizes</h2><div className="cols">${three.map(([a, b], i) => html`<article key=${i}><h3>${n0(a.params.people)}<small> ${LAKH[a.params.people]} in a day</small></h3><div className="stack">${Array.from({ length: a.params.levels }, (_, k) => html`<i key=${k}></i>`)}</div><p><b>${a.params.levels} levels, ${a.params.gates} entrances</b></p><p>${a.bays} viewing bays and about ${n0(a.fleet)} pods</p><p>All visits done by <b>${clock(a.finishHour)}</b></p><p>Average wait <b>${mins(a.waitAvg)}</b> booked, ${mins(b.waitAvg)} walk-in</p><button onClick=${() => { set({ ...PRESETS[i + 1] }); document.querySelector('.stage').scrollIntoView({ behavior: 'smooth' }); }}>See it in 3D</button></article>`)}</div></section>

    <section className="band steps"><h2>What happens to one family</h2><ol>${STAGES.map(([t, d]) => html`<li key=${t}><h3>${t}</h3><p>${d}</p></li>`)}</ol></section>

    <section className="band places"><div className="two"><div><h2>People arrive on one side and leave on the other</h2><p>Pods go one way round, so the way in and the way out never cross. A crush often starts where two streams meet.</p><p>The centre stays open. Rails, power and noise stay out of it.</p><p className="note">Every site has its own customs, layout and rules. The people who look after the place should decide the plan before anything is drawn for real.</p></div>
      <div className="grid9">${PLACES.map(([d, w, y]) => html`<div key=${d} className=${d === 'Centre' ? 'mid' : ''}><small>${d}</small><b>${w}</b><span>${y}</span></div>`)}</div></div></section>

    <section className="band sense"><h2>Sensors decide in the pod, not in a distant data centre</h2><div className="scroll"><table className="stackt"><thead><tr><th>Where</th><th>Senses</th><th>What the local edge computer does</th></tr></thead><tbody>${SENSORS.map(x => html`<tr key=${x[0]}>${x.map((c, i) => html`<td key=${i} data-l=${['Where', 'Senses', 'Does'][i]}>${c}</td>`)}</tr>`)}</tbody></table></div>
      <p>If one pod in a hundred is flagged, about ${n0(flagged)} pods a day need a second look, or ${n0(flagged / 16.5)} an hour. At 8 minutes each that keeps ${Math.ceil(flagged / 16.5 * 8 / 60)} re-check ${Math.ceil(flagged / 16.5 * 8 / 60) === 1 ? 'bay' : 'bays'} busy, so false alarms matter as much as detection.</p><p className="note">No sensor finds everything. This supports trained officers and police procedure and does not replace them. The 1% rate and 8 minutes are assumptions.</p></section>

    <section className="band staff"><div className="two"><div><h2>${perShift} people per shift keep it human</h2><p>Two shifts cover the day, so plan for about ${perShift * 2} people plus reserves. The rails move people. The team looks after them.</p><p className="note">Ratios are planning assumptions to test in a pilot.</p></div><div className="bars">${staff.map(x => html`<div key=${x.id}><p><b>${x.name}</b><span>${x.perShift}, ${x.why}</span></p><div className="track"><i style=${{ width: `${x.perShift / Math.max(...staff.map(q => q.perShift)) * 100}%` }}></i></div></div>`)}</div></div></section>

    <${Safe} />
    <${Money} r=${r} report=${i => say('accounts', i, () => {})} />
    <${Sight} />
    <section className="band next"><h2>What this version brings together, and what could come next</h2><div className="two"><div><h3>Built into this version</h3><ul><li><b>Quiet-time bonus.</b> Spare capacity goes back to free visitors as a longer look.</li><li><b>Fairness meter.</b> It shows how much viewing time each ticket type uses.</li><li><b>Drop-down security siding.</b> A doubtful pod leaves below ground before it can climb.</li><li><b>Joint alarm planning.</b> Lifts and teams are assigned together, not one by one.</li><li><b>One hourly limit.</b> The virtual queue, the buses and the gallery agents all work to the same number.</li><li><b>Energy agent.</b> It rests quiet levels, recovers braking energy and uses sun and wind first.</li><li><b>Open money record.</b> A changed sale is visible to everyone.</li></ul></div><div><h3>Ideas to add next</h3><ul><li><b>Visits without sight or sound.</b> Bell and chant felt through the seat, audio description, sign-language screen.</li><li><b>Lost family alert.</b> One QR code links a family, so a child boarding alone is noticed at the entrance.</li><li><b>Heat and rain mode.</b> Boarding moves to shaded entrances when the heat index is high.</li><li><b>Live weather.</b> The energy agent could plan water pumping and pod washing for the sunniest hours.</li></ul></div></div></section>
    </${React.Fragment}>`}
    </${React.Fragment}>`, document.getElementById('rest'))}
  </${React.Fragment}>`;
}
export function mount(el, boot) { createRoot(el).render(html`<${App} boot=${boot} />`); }

// The simulation desktop: the entry page. A story that plays like the film on the live 3D view,
// and a control desk below it. Every number comes from the same functions the agents call.
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom/client';
import { html, Seg, Slide, n0, clock, mins, ms } from './ui.js';
import { Ops } from './ops.js';
import { simulate } from './engine.js';
import { planEnergy } from './energy.js';
import { planPods } from './anneal.js';
import { limitFor } from './queue.js';

const STEP = 10000; // milliseconds each story chapter stays on screen
const day = d => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const hourOf = t => (t && /^\d\d:/.test(t) ? +t.slice(0, 2) : 12);
const once = f => { let v; return () => (v === undefined ? (v = f()) : v); };
// Heavy figures are worked out only when a chapter needs them, and only once.
const lakh = once(() => { const p = { people: 100000, levels: 2, gates: 10, seats: 4 }; return { booked: simulate({ ...p, booked: true }), walk: simulate({ ...p, booked: false }) }; });
const podPlan = once(() => planPods());

// The chapters follow the film's story. Each one moves the camera and says one or two things,
// with the numbers in bold. The film's scene about a real place is left out on purpose.
const CHAPTERS = [
  { id: 'dawn', title: 'Dawn', cam: 'gates', say: d => html`<p>Dawn. A family has travelled all night.</p><p>So have <b>${n0(d.s.people)}</b> other people today.</p>` },
  { id: 'numbers', title: 'Three numbers', cam: 'overview', say: d => html`<p>The booking desk allows <b>${n0(limitFor(10))}</b> people an hour. The gallery can serve <b>${n0(d.r.galleryPerHour)}</b>.</p><p>Without booked times, <b>${n0(d.walk.queuePeak)}</b> people stand waiting at the worst moment.</p>` },
  { id: 'framework', title: 'Each site, its own agents', cam: 'top', card: 'framework', say: () => html`<p>Each organisation keeps its own website and publishes its own agents.</p><p>They run in your browser, on the AI model you choose. One site asks another <b>only when you say yes</b>.</p>` },
  { id: 'pod', title: 'The pod', cam: 'ride', say: () => html`<p>A pod is a small electric cabin for one family, on a rail.</p><p>You board at your time. The scan happens in your seat. <b>No standing in line.</b></p>` },
  { id: 'queue', title: 'The virtual queue', cam: 'gates', link: ['#queue', 'Open the virtual queue'], say: () => { const t = (Ops.queue.find({ people: 4 }).quietestTimes || [])[0]; return t ? html`<p>At home, the family opens the virtual queue.</p><p>Quietest hour: <b>${t.time.slice(0, 5)}</b> on ${day(t.date)}, with <b>${n0(t.freePlaces)}</b> places free. A pod time, and the time to leave home.</p>` : html`<p>At home, the family opens the virtual queue and gets a quiet hour.</p>`; } },
  { id: 'plan', title: 'Agents plan', cam: 'top', link: ['#agents', 'Watch the agents work'], say: () => { const p = podPlan(); return p.ok ? html`<p>The coordinator asks the pod optimiser. It calls a function on the page and brings back a real plan.</p><p>First come, first served: trains wait <b>${p.firstComeFirstServed.averageWaitMinutes} min</b> on average. The annealed plan: <b>${p.annealed.averageWaitMinutes} min</b>.</p>` : html`<p>The coordinator asks the pod optimiser, which calls a function on the page.</p>`; } },
  { id: 'green', title: 'Sun and wind', cam: 'overview', say: d => html`<p>Pods need power all day. Sun and wind cover <b>${d.e.coveredBySunAndWind}</b> of it, so less comes from the grid.</p><p>The energy agent rests the empty levels and saves <b>${d.e.savedPercent}%</b>.</p>` },
  { id: 'lakh', title: 'The 1 lakh test', cam: 'overview', say: () => { const l = lakh(); return html`<p>Now, the test. <b>1,00,000</b> people, in our simulation.</p><p>Without booked times the average wait is <b>${mins(l.walk.waitAvg)}</b>. With them, <b>${mins(l.booked.waitAvg)}</b>.</p>`; } },
  { id: 'other', title: 'Any site can ask', cam: 'overview', say: () => html`<p>A museum. A monument. A stadium. A festival.</p><p>Any agentic website can call EqualView's <b>nine open functions</b>.</p>` },
  { id: 'end', title: 'One safe number', cam: 'overview', link: ['#assistant', 'Ask the agents'], say: () => html`<p className="big">EqualView.</p><p>Many websites. <b>One safe number.</b></p>` },
];

function Framework() {
  return html`<div className="frame" aria-hidden="true"><div><b>EqualView</b><span>7 agents, 31 functions</span></div><i>asks only after you say yes</i><div><b>Arrival Bus Desk</b><span>1 agent, its own site</span></div></div>`;
}

// The story: captions over the 3D view, and its buttons on the desk.
function Story({ s, r, walk, scene }) {
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(!still), [box, setBox] = useState(null);
  const e = useMemo(() => planEnergy({ visitors: s.people, levels: s.levels, seats: s.seats }), [s.people, s.levels, s.seats]);
  const ch = CHAPTERS[at];
  useEffect(() => { setBox(document.querySelector('.stage .view')); }, []);
  // Each chapter moves the camera. Playing moves on to the next chapter, and stops at the end.
  useEffect(() => { if (scene) scene.view(ch.cam); }, [at, scene]);
  useEffect(() => { if (!playing) return; const t = setTimeout(() => (at < CHAPTERS.length - 1 ? setAt(at + 1) : setPlaying(false)), STEP); return () => clearTimeout(t); }, [at, playing]);
  // Taking the 3D view in hand stops the story, so it never fights the visitor.
  useEffect(() => { const c = box && box.querySelector('canvas'); if (!c) return; const stop = () => setPlaying(false); c.addEventListener('pointerdown', stop); c.addEventListener('wheel', stop, { passive: true }); return () => { c.removeEventListener('pointerdown', stop); c.removeEventListener('wheel', stop); }; }, [box]);
  const go = i => { setAt(Math.max(0, Math.min(CHAPTERS.length - 1, i))); };
  const d = { s, r, walk, e };
  return html`<${React.Fragment}>
    ${box && createPortal(html`<div className="story" key=${ch.id} aria-live="polite"><p className="kicker">${at + 1} of ${CHAPTERS.length} · ${ch.title}</p>${ch.say(d)}${ch.card === 'framework' && html`<${Framework} />`}${playing && html`<u className="tick" style=${{ animationDuration: `${STEP}ms` }}></u>`}</div>`, box)}
    <div className="player"><div className="row">
        <button type="button" aria-label="Previous chapter" onClick=${() => go(at - 1)} disabled=${at === 0}>◀</button>
        <button type="button" className="solid" onClick=${() => { if (!playing && at === CHAPTERS.length - 1) setAt(0); setPlaying(!playing); }}>${playing ? 'Pause the story' : at === CHAPTERS.length - 1 ? 'Play again' : 'Play the story'}</button>
        <button type="button" aria-label="Next chapter" onClick=${() => go(at + 1)} disabled=${at === CHAPTERS.length - 1}>▶</button>
        ${ch.link && html`<a className="btn" href=${ch.link[0]}>${ch.link[1]}</a>`}</div>
      <ol className="chapters" aria-label="Story chapters">${CHAPTERS.map((c, i) => html`<li key=${c.id}><button type="button" aria-current=${i === at ? 'step' : undefined} onClick=${() => { go(i); setPlaying(false); }}>${i + 1}. ${c.title}</button></li>`)}</ol></div>
  </${React.Fragment}>`;
}

// Electricity for the hour the simulation shows now: sun and wind first, the grid for the rest.
function EnergyNow({ s, stats }) {
  const e = useMemo(() => planEnergy({ visitors: s.people, levels: s.levels, seats: s.seats }), [s.people, s.levels, s.seats]);
  const h = hourOf(stats && stats.time), now = e.supply.find(x => x.hour === h) || { hour: h, use: 0, sun: 0, wind: 0, grid: 0 }, top = Math.max(...e.supply.map(x => x.use), 1);
  const [msg, setMsg] = useState(''), act = r => setMsg(r.ok ? (r.now || r.note || 'Done.') : r.reason);
  const bar = (k, v, label) => html`<div className="ebar ${k}"><span>${label}</span><i><u style=${{ width: `${v / top * 100}%` }}></u></i><b>${n0(v)} kW</b></div>`;
  return html`<article className="card"><h3>Sun and wind, now</h3>
    <p className="note">At ${String(h).padStart(2, '0')}:00 the rails and pods use <b>${n0(now.use)} kW</b>. Power: <b>${Ops.power === 'grid' ? 'grid' : 'standby (drill)'}</b>.</p>
    ${bar('s', now.sun, 'Sun')}${bar('w', now.wind, 'Wind')}${bar('g', now.grid, 'Grid')}
    <p>Over the whole day, sun and wind cover <b>${e.coveredBySunAndWind}</b>. Resting empty levels saves <b>${e.savedPercent}%</b>.</p>
    <div className="row"><button type="button" onClick=${() => act(Ops.restLevels())}>Rest quiet levels</button>${Ops.power === 'grid' ? html`<button type="button" onClick=${() => act(Ops.cutPower())}>Power cut drill</button>` : html`<button type="button" className="solid" onClick=${() => act(Ops.restorePower())}>Everyone seated: grid back</button>`}</div>
    <p role="status" className="note">${msg}</p></article>`;
}

function Levels({ stats }) {
  const levels = (stats && stats.levels) || [];
  return html`<article className="card"><h3>Rail levels</h3>
    ${levels.length ? html`<div className="lv">${levels.map((l, i) => html`<div key=${i} className=${l.stop ? 'off' : ''}><p><b>Level ${i + 1}</b><span>${l.stop ? 'Stopped' : l.closed ? 'Closed to new pods' : l.speed < 1 ? 'Half speed' : 'Running'}, ${l.pods} pods</span></p><${Seg} label=${`Level ${i + 1} movement`} value=${l.stop ? 'stop' : l.speed < 1 ? 'half' : 'run'} onChange=${v => Ops.setLevel({ level: i + 1, movement: v })} options=${[['run', 'Run'], ['half', 'Half'], ['stop', 'Stop']]} /></div>`)}</div>` : html`<p>The 3D view is starting.</p>`}
    <p className="note">Restart a stopped level only when everyone is seated.</p></article>`;
}

/**
 * The entry page below the 3D view: the story player and the control desk.
 * :param presets: The day sizes the page offers, with their names.
 * :param fire: Starts one of the page's safety events, as the Day planner's buttons do.
 * :param Log: The agents' log with the questions waiting for a person.
 */
export function Desktop({ s, set, r, walk, booked, stats, scene, presets, names, fire, Log }) {
  const [, redraw] = useState(0), c = Ops.params ? Ops.capacity() : null;
  useEffect(() => { Ops.active = true; Ops.apply(); return Ops.subscribe(() => redraw(x => x + 1)); }, []);
  const late = r.finishHour > 22, drill = async list => { const x = await Ops.raise(list); if (!x.ok) Ops.note('Safety', x.reason); };
  return html`<section className="band desk" aria-labelledby="desk-h">
    <div className="head"><div><h2 id="desk-h">Simulation desktop</h2><p>Watch the story, or take the controls. Every number here comes from the same functions the agents call. A simulation, not a real place.</p></div></div>
    <${Story} s=${s} r=${r} walk=${walk} scene=${scene} />
    <div className="cards">
      <article className="card"><h3>Crowd and build</h3>
        <${Seg} label="Visitors in a day" value=${s.people} onChange=${v => set(presets.find(p => p.people === v))} options=${presets.map(p => [p.people, `${n0(p.people)} (${names[p.people]})`])} />
        <div className="line"><span>Arrival</span><${Seg} label="Arrival" value=${s.booked} onChange=${v => set({ booked: v })} options=${[[true, 'Booked times'], [false, 'Walk-in']]} /></div>
        <${Slide} id="dlevels" label="Rail levels" value=${s.levels} min=${1} max=${6} onChange=${v => set({ levels: v })} />
        <${Slide} id="dgates" label="Entrances" value=${s.gates} min=${10} max=${30} onChange=${v => set({ gates: v })} />
        ${c && html`<${Slide} id="dcrowd" label="People arriving now, each hour" value=${Ops.crowd} min=${0.05} max=${1.3} step=${0.01} show=${n0(c.perHour)} onChange=${v => { Ops.crowd = v; Ops.changed(); }} />`}
        <dl className="facts small"><div className=${r.waitAvg > 60 ? 'bad' : ''}><dt>Average wait</dt><dd>${mins(r.waitAvg)}</dd></div><div><dt>Walk-in would be</dt><dd>${mins((s.booked ? walk : booked).waitAvg)}</dd></div><div className=${late ? 'bad' : ''}><dt>Last visit ends</dt><dd>${clock(r.finishHour)}</dd></div><div><dt>Free view now</dt><dd>${c ? ms(c.free) : '–'}<small> min</small></dd></div></dl></article>
      <${EnergyNow} s=${s} stats=${stats} />
      <${Levels} stats=${stats} />
      <article className="card"><h3>Safety drills and the agents' log</h3>
        <div className="row">${[['stand', 'Someone stands up'], ['unwell', 'Visitor unwell'], ['fault', 'Rail fault']].map(([k, t]) => html`<button type="button" key=${k} onClick=${() => fire(k)}>${t}</button>`)}<button type="button" onClick=${() => drill([['medical'], ['smoke'], ['child']])}>Three alarms at once</button></div>
        <${Log} /></article>
    </div></section>`;
}

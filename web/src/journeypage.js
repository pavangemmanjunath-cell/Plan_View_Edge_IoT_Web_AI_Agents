// The "My journey" tab: one family's visit from the security scan to the exit pod, and a sample phone that shows its alerts.
// The buttons here and the AI agent (journey_notifier) call the same functions in journey.js. A simulation: no real phone.
import React, { useEffect, useState } from 'react';
import { html, n0 } from './ui.js';
import { Ops } from './ops.js';
import { JOURNEY } from './journey.js';
export function JourneyPage() {
  const J = Ops.journeys, Q = Ops.queue, [, redraw] = useState(0), [code, setCode] = useState(''), [drill, setDrill] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { const f = () => redraw(x => x + 1); J.subs.add(f); Q.subs.add(f); return () => { J.subs.delete(f); Q.subs.delete(f); }; }, []);
  const mine = Q.mine(), feeds = [...J.feeds.values()], [chosen, setChosen] = useState(null), pass = chosen || feeds.at(-1)?.pass || mine[0]?.pass || '';
  const j = pass ? J.track(pass) : null, feed = pass ? J.feeds.get(pass) : null;
  const sample = () => { const d = Q.dates[2], f = Q.find({ date: d, people: 4 }), t = f.ok && f.quietestTimes[0]; const r = t ? Q.book({ date: t.date, hour: t.hour, people: 4 }) : { ok: false, reason: f.reason || 'No free hour.' }; if (r.ok) { setChosen(r.pass); setMsg(`Sample pass ${r.pass} made.`); } else setMsg(r.reason); };
  const send = p => { const r = J.start({ pass: p, practiceFault: drill }); if (r.ok) { setChosen(r.pass); setMsg(''); } else setMsg(r.reason); };
  return html`<section className="band journey"><h2>My journey: from the security scan to the exit pod</h2>
    <p>The journey agent follows one family through the visit and sends each stage to the phone: the visit starts, the scan clears, the pod leaves, any pod fault, the pod arrives back, and the visit ends with the whole time and the CO2 the electric pod saved. This is a simulation: the phone below is a drawing and no real message is sent.</p>
    <div className="row">${mine.map(p => html`<button type="button" key=${p.pass} aria-pressed=${p.pass === pass} onClick=${() => setChosen(p.pass)}><b>${p.pass}</b> ${p.podTime}</button>`)}
      ${mine.length < 2 && html`<button type="button" onClick=${sample}>Make a sample pass</button>`}</div>
    <form className="find" onSubmit=${e => { e.preventDefault(); const g = Q.get(code); if (g.ok) { setChosen(g.pass); setMsg(''); } else setMsg(g.reason); }}><label htmlFor="jcode">Pass code</label><input id="jcode" value=${code} maxLength="8" autoComplete="off" onChange=${e => setCode(e.target.value)} /><button>Show the journey</button></form>
    <p role="status"><b>${msg}</b></p>
    ${j && !j.ok && html`<p>${j.reason}</p>`}
    ${j && j.ok && html`<div className="jgrid">
      <div>
        <div className="jfacts">
          <p><small>Visit starts</small><b>${j.visitStarts}</b></p><p><small>Visit ends</small><b>${j.visitEnds}</b></p>
          <p><small>Whole visit</small><b>${j.totalVisitMinutes} min</b></p><p><small>In the pod</small><b>${j.minutesInPod} min</b></p>
          <p><small>Pod, level</small><b>${j.pod}, ${j.level}</b></p><p><small>CO2 saved</small><b>${n0(j.co2.savedGrams)} g</b></p></div>
        <table className="jtable"><caption>Pass ${j.pass}, ${j.date}, ${j.people} people, entrance ${j.entrance}</caption><thead><tr><th scope="col">Time</th><th scope="col">Stage</th><th scope="col">What happens</th></tr></thead>
          <tbody>${j.stages.map((s, i) => html`<tr key=${i} className=${s.stage === 'Pod changed' ? 'warn' : ''}><td>${s.at}</td><th scope="row">${s.stage}</th><td>${s.detail}</td></tr>`)}</tbody></table>
        <p className="note">The pod runs on electricity: about ${j.co2.podKwh} kWh for ${j.co2.rideKm} km, ${n0(j.co2.podGrams)} g of CO2 for the part that comes from the grid, against ${n0(j.co2.dieselShuttleGrams)} g for ${j.people} people in a diesel shuttle (${JOURNEY.dieselShuttleKgPerPersonKm * 1000} g a person a km). ${j.co2.note}</p>
        <label className="drill"><input type="checkbox" checked=${drill} onChange=${e => setDrill(e.target.checked)} /> Practise a pod fault: the pod reports a fault and the family moves to a spare pod</label>
        <div className="row"><button type="button" className="solid" onClick=${() => send(j.pass)}>Send the journey alerts to the phone</button>${feeds.length ? html`<button type="button" onClick=${() => { J.stop(); setMsg('The phone is cleared.'); }}>Clear the phone</button>` : ''}</div>
      </div>
      <${Phone} feed=${feed} />
    </div>`}
    ${!j && html`<p>Make a sample pass, or type a pass code, to see its journey. You can also ask the agents: "Send the journey alerts for pass ABCDE to my phone".</p>`}
  </section>`;
}
function Phone({ feed }) {
  return html`<figure className="phone" aria-label="Sample phone with journey alerts"><div className="notch"></div><div className="screen"><p className="bar"><span>EqualView</span><span>sample phone</span></p>
    <div className="alerts" role="log" aria-live="polite">${feed ? feed.alerts.map((a, i) => html`<article key=${i} className=${`alert ${a.kind}`}><p><b>${a.title}</b><time>${a.at}</time></p><p>${a.text}</p></article>`) : html`<p className="empty">No alerts yet. Send the journey alerts to see them here.</p>`}
      ${feed && feed.alerts.length < feed.total ? html`<p className="empty">More alerts on the way…</p>` : ''}</div></div>
    <figcaption>A drawing of a phone. No real phone or message.</figcaption></figure>`;
}

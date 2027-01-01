// The Arrival Bus Desk tab. The bus desk stays its own website, run by the bus company, with its own
// agent: this tab shows its live timetable from its own address, and EqualView's agents ask it only
// after the visitor says yes. Its address is the partner that agent-manifest.json allows.
import React, { useEffect, useState } from 'react';
import { html } from './ui.js';

let peer = null;
const busAddress = async () => {
  if (peer) return peer;
  try { const m = await (await fetch('agent-manifest.json')).json(); peer = (m.allowed_peers || [])[0] || null; } catch { peer = null; }
  return peer;
};

const ASKS = [
  ['When do the buses bring the most people?', 'Ask the Arrival Bus Desk when its buses bring the most people today, and whether that is more than our gallery can serve.'],
  ['Can the buses fit 4,000 an hour?', 'Ask the Arrival Bus Desk to work out a timetable that brings at most 4000 people an hour, and tell me how long buses would be held.'],
];

// Put a question in EqualView's chat box. The visitor reads it and presses Send.
function askChat(text, say) {
  const box = document.querySelector('#ns-input');
  if (!box || box.disabled) { say('Connect an AI model in the chat panel first, then ask.'); document.querySelector('#assistant')?.scrollIntoView({ behavior: 'smooth' }); return; }
  box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })); box.focus();
  say('The question is in the chat box. Press Send. The chat asks you before it contacts the bus desk.');
}

export function BusDeskPage() {
  const [bus, setBus] = useState(peer), [note, say] = useState('');
  useEffect(() => { busAddress().then(setBus); }, []);
  return html`<section className="band busdesk" aria-labelledby="bus-h">
    <h2 id="bus-h">Arrival Bus Desk</h2>
    <p>The bus company runs its own website with its own agent. EqualView does not copy its timetable. EqualView's agents ask the bus desk, at its own address, and only after you say yes. Both are simulations.</p>
    <div className="row asks">${ASKS.map(([label, text]) => html`<button key=${label} type="button" onClick=${() => askChat(text, say)}>${label}</button>`)}
      ${bus && html`<a className="btn" href=${`${bus}/`} target="_blank" rel="noopener">Open the bus desk and its own agent ↗</a>`}</div>
    <p role="status" className="note">${note}</p>
    ${bus ? html`<iframe className="busframe" src=${`${bus}/live.html`} title="Arrival Bus Desk: the simulated day and its timetable, from the bus desk's own website" loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms"></iframe><p className="note">Shown from ${new URL(bus).host}. Changes you make here stay on the bus desk's page.</p>` : html`<p>The bus desk's address is not set. Run <code>npm run connect</code>.</p>`}
  </section>`;
}

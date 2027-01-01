import React from 'react';
import htm from 'htm';
export const html = htm.bind(React.createElement);
export const n0 = v => Math.round(v).toLocaleString('en-US');
export const clock = h => { const m = Math.round(h * 60), d = m >= 1440 ? ' next day' : ''; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}${d}`; };
export const mins = m => m < 1 ? 'under 1 min' : m < 90 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`;
export const ms = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function Seg({ label, options, value, onChange }) {
  return html`<div className="seg" role="group" aria-label=${label}>${options.map(([v, t]) => html`<button type="button" key=${v} aria-pressed=${v === value} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
}
export function Slide({ id, label, value, min, max, step = 1, unit = '', show, onChange }) {
  return html`<label className="slide" htmlFor=${id}><span>${label}</span><output>${show || value}${unit}</output><input id=${id} type="range" min=${min} max=${max} step=${step} value=${value} onChange=${e => onChange(+e.target.value)} /></label>`;
}

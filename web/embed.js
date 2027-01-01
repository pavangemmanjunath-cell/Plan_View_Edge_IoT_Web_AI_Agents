/*
 * EqualView agent button for any website, such as a travel agent's.
 *
 * Paste one line into your page:
 *   <script src="https://<EqualView address>/embed.js" defer></script>
 * Optional attributes on that script tag:
 *   data-label="Plan the visit with AI agents"   the button's words
 *   data-position="left"                           bottom-left instead of bottom-right
 *
 * A click opens EqualView's agents in a small window of their own, on EqualView's own address.
 * Nothing from your page is sent to EqualView, and EqualView's agents cannot read or change your
 * page. The visitor connects their own AI model there, and confirms every change. A simulation.
 * Concept and design (c) 2026 Pavan Manjunath. Apache 2.0.
 */
(() => {
  const me = document.currentScript;
  if (!me || window.__equalviewButton) return;
  window.__equalviewButton = true;
  const base = new URL('./', me.src);
  const panel = new URL('./?panel=1#assistant', base).href;
  const label = me.dataset.label || 'Plan the visit with AI agents';
  const left = me.dataset.position === 'left';

  // Open the agents in their own window. If the browser blocks it, use a new tab.
  function openAgents(event) {
    if (event) event.preventDefault();
    const w = Math.min(480, screen.availWidth), h = Math.min(860, screen.availHeight - 40);
    const x = left ? 20 : Math.max(0, screen.availWidth - w - 20);
    const win = window.open(panel, 'equalview-agents', `popup=yes,width=${w},height=${h},left=${x},top=20,noopener=no`);
    if (win) { try { win.opener = null; } catch { /* another origin */ } win.focus(); } else window.open(panel, '_blank', 'noopener');
  }

  // The button lives in a shadow root, so neither page's styles reach the other.
  const host = document.createElement('div');
  host.setAttribute('data-equalview-button', '');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    a{position:fixed;${left ? 'left' : 'right'}:20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;gap:10px;
      font:600 16px/1.2 system-ui,"Segoe UI",sans-serif;color:#fff;background:#8e1b30;border:2px solid #f4b52e;border-radius:999px;
      padding:12px 18px 12px 12px;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:calc(100vw - 40px)}
    a:hover{background:#6f1526}a:focus-visible{outline:3px solid #176f70;outline-offset:3px}
    i{flex:none;width:30px;height:30px;border-radius:50%;background:#f4b52e;display:grid;place-items:center}
    svg{width:18px;height:18px;stroke:#2b1214;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
    small{display:block;font-weight:400;font-size:12px;opacity:.85}
    @media (prefers-reduced-motion:no-preference){a{transition:transform .15s}a:hover{transform:translateY(-2px)}}
  </style><a href="${panel}" target="_blank" rel="noopener" aria-label="${label.replace(/"/g, '&quot;')}, opens EqualView in a new window"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 10h8M8 13h5"/></svg></i><span>${label.replace(/</g, '&lt;')}<small>EqualView agents · a simulation</small></span></a>`;
  root.querySelector('a').addEventListener('click', openAgents);
  const add = () => document.body.appendChild(host);
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  // Other scripts on the page can open the agents too: window.EqualView.open()
  window.EqualView = Object.freeze({ open: () => openAgents() });
})();

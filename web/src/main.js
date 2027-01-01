import { mount } from './app.js';
// The agents start first. The 3D view is heavy, so it follows once they are ready, or after 4 seconds.
let done = false; const go = () => { if (done) return; done = true; mount(document.getElementById('app')); };
addEventListener('agents-ready', () => setTimeout(go, 50), { once: true }); setTimeout(go, 4000);

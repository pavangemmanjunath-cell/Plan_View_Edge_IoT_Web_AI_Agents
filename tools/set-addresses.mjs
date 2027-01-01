// Connects the three parts: npm run connect -- <EqualView address> <bus desk address> [<server address>] [--site-pays | --own-key]
// --site-pays  visitors chat without a key, through the AI gateway of the Python server, which holds AI_KEY
// --own-key    each visitor connects their own AI model (the default)
// With only a flag, the addresses stay as they are. "npm run connect -- --local" goes back to this computer.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), at = p => root + p, read = p => readFileSync(at(p), 'utf8'), json = (p, v) => writeFileSync(at(p), JSON.stringify(v, null, 2) + '\n');
const LOCAL = ['http://127.0.0.1:8080', 'http://localhost:8081', 'http://127.0.0.1:8000'], OTARI = 'https://api.otari.ai/api/v1';
const clean = u => { const x = new URL(u); if (x.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(x.hostname)) throw new Error(`${u} must start with https://`); return x.href.replace(/\/(index\.html)?$/, ''); };
const flags = process.argv.slice(2).filter(a => a.startsWith('--')), given = process.argv.slice(2).filter(a => !a.startsWith('--')), old = JSON.parse(read('tools/addresses.json'));
const bad = flags.find(f => !['--site-pays', '--own-key', '--local'].includes(f));
if (bad || given.length === 1 || given.length > 3 || (!given.length && !flags.length)) { console.error('Usage: npm run connect -- <EqualView address> <bus desk address> [<server address>] [--site-pays | --own-key]\n   or: npm run connect -- --local'); process.exit(2); }
const [web, bus, api = null] = flags.includes('--local') ? LOCAL : given.length ? given.map(clean) : [old.web, old.bus, old.api], sitePays = flags.includes('--site-pays') || (!given.length && !flags.includes('--own-key') && !flags.includes('--local') && old.sitePays);
if (sitePays && !api) { console.error('--site-pays needs the address of the Python server.'); process.exit(2); }
if (new URL(web).origin === new URL(bus).origin) { console.error('The two sites need different addresses.'); process.exit(2); }
const hocon = 'web/equalview_control.hocon'; writeFileSync(at(hocon), read(hocon).split(`${old.bus}/arrival_bus_desk`).join(`${bus}/arrival_bus_desk`));
for (const f of ['web/agent-manifest.json', 'bus-desk/agent-manifest.json']) {
  const m = JSON.parse(read(f)); if (f.startsWith('web')) m.allowed_peers = [new URL(bus).origin, ...(m.allowed_peers || []).filter(o => o !== new URL(old.bus).origin && o !== new URL(bus).origin)];
  m.llm_router = { base_url: sitePays ? `${api}/ai/v1` : OTARI, ...(sitePays ? { publisher_funded: true } : {}), mock: false, byok_router: OTARI }; m.deployment.direct_byok = true; json(f, m);
}
writeFileSync(at('web/config.js'), `// Written by tools/set-addresses.mjs. The address of the Python server, or null to work without one.\nwindow.EQUALVIEW_API = ${JSON.stringify(api)};\n`);
if (existsSync(at('render.yaml'))) writeFileSync(at('render.yaml'), read('render.yaml').replace(/(key: EQUALVIEW_ORIGINS\s+value: )\S+/, `$1${new URL(web).origin},${new URL(bus).origin}`));
// Only EqualView may show the bus desk's live page inside its own page.
for (const f of ['bus-desk/_headers', 'bus-desk/vercel.json', 'render.yaml']) if (existsSync(at(f))) writeFileSync(at(f), read(f).replace(/frame-ancestors 'self' [^"\n]+/g, `frame-ancestors 'self' ${new URL(web).origin}`));
{ const f = 'bus-desk/index.html'; writeFileSync(at(f), read(f).replace(/href="[^"]*" data-equalview/, `href="${web}/#busdesk" data-equalview`)); }
if (existsSync(at('extension/config.js'))) writeFileSync(at('extension/config.js'), `// Written by tools/set-addresses.mjs. The EqualView address the button opens.\nexport const EQUALVIEW = ${JSON.stringify(web)};\n`);
writeFileSync(at('tools/addresses.json'), JSON.stringify({ web, bus, api, sitePays }) + '\n'); await import('./build.mjs');
console.log(`\nEqualView: ${web}\nBus desk:  ${bus}\nServer:    ${api || 'none'}\nAI model:  ${sitePays ? 'paid for by this site, through the server' : "each visitor's own"}`);

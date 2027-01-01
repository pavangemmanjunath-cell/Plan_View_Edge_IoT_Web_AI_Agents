// Starts everything on this computer: both websites and the Python server. Stop with Ctrl+C. Add --open to open the browser.
// The two websites use two host names on purpose: a browser then keeps the visitor's key away from the partner site.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), win = process.platform === 'win32', all = [];
const run = (cmd, args, cwd = root) => { const p = spawn(cmd, args, { cwd, stdio: 'inherit' }); p.on('error', e => console.error(`${cmd}: ${e.message}`)); all.push(p); return p; };
const site = (dir, port, name, host = '127.0.0.1') => run(process.execPath, [`${root}tools/agentify/scripts/serve_site.mjs`, root + dir, '--host', host, '--port', port, '--open-as', name]);
// A browser tries "localhost" on IPv6 (::1) first. Answer there too, or each request waits about a
// second for the IPv4 retry, and the bus desk's bridge misses the runtime's 10 second handshake.
site('web', '8080', '127.0.0.1'); site('bus-desk', '8081', 'localhost'); site('bus-desk', '8081', 'localhost', '::1');
const own = `${root}server/.venv/${win ? 'Scripts/python.exe' : 'bin/python'}`, python = [own, 'python3', 'python'].find(p => (p !== own || existsSync(p)) && spawnSync(p, ['-c', 'import uvicorn, fastapi, httpx']).status === 0);
if (python) run(python, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000', '--no-access-log', ...(existsSync(`${root}server/.env`) ? ['--env-file', '.env'] : [])], `${root}server`);
else console.log('The Python server is not installed, so the websites run alone. On Windows, start.bat installs it.');
console.log('\nEqualView   http://127.0.0.1:8080\nBus desk    http://localhost:8081\nServer      http://127.0.0.1:8000/docs\nStop with Ctrl+C.\n');
if (process.argv.includes('--open')) setTimeout(() => spawn(...(win ? ['cmd', ['/c', 'start', '', 'http://127.0.0.1:8080']] : [process.platform === 'darwin' ? 'open' : 'xdg-open', ['http://127.0.0.1:8080']]), { stdio: 'ignore' }).on('error', () => {}), 1500);
const stop = () => { all.forEach(p => p.kill()); process.exit(); }; process.on('SIGINT', stop); process.on('SIGTERM', stop); process.on('SIGHUP', stop);

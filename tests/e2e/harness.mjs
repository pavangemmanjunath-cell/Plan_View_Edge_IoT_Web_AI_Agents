// Shared parts of the browser tests (Playwright): start the two sites and the Python server,
// open a browser, and stand in for the AI model with a script, so the tests need no key and
// give the same answer every time.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// The partner address is built into the network file, so the sites use their usual addresses.
export const WEB = 'http://127.0.0.1:8080';
export const BUS = 'http://localhost:8081';
// Our own server runs on its own port, so another program on 8000 can't answer in its place.
export const API_PORT = Number(process.env.E2E_API_PORT || 8765);
export const API = `http://127.0.0.1:${API_PORT}`;
export const SHOTS = `${ROOT}test-results/`;
mkdirSync(SHOTS, { recursive: true });

const isUp = async (url) => { try { return (await fetch(url, { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } };
async function waitUp(url, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await isUp(url)) return; await new Promise(r => setTimeout(r, 250)); }
  throw new Error(`${url} did not answer within ${ms} ms`);
}

/**
 * Serve both websites, unless they already run (for example from npm start).
 * :return: A function that stops what this call started.
 */
export async function startSites() {
  const started = [];
  const serve = (dir, port, name, host = '127.0.0.1') => started.push(spawn(process.execPath, [`${ROOT}tools/agentify/scripts/serve_site.mjs`, `${ROOT}${dir}`, '--host', host, '--port', port, '--open-as', name], { stdio: 'ignore' }));
  if (!(await isUp(`${WEB}/agent-manifest.json`))) serve('web', '8080', '127.0.0.1');
  // "localhost" is tried on IPv6 first, so the bus desk answers on both loopback addresses, as npm start does.
  if (!(await isUp('http://127.0.0.1:8081/agent-manifest.json'))) serve('bus-desk', '8081', 'localhost');
  if (!(await isUp('http://[::1]:8081/agent-manifest.json'))) serve('bus-desk', '8081', 'localhost', '::1');
  await waitUp(`${WEB}/agent-manifest.json`);
  await waitUp(`${BUS}/agent-manifest.json`);
  return () => started.forEach(p => p.kill());
}

/**
 * Start the Python server on API_PORT, with server/.venv. Returns null when it is not installed.
 * :return: A function that stops it, or null.
 */
export async function startServer() {
  const python = [`${ROOT}server/.venv/Scripts/python.exe`, `${ROOT}server/.venv/bin/python`].find(existsSync);
  if (!python) return null;
  const p = spawn(python, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(API_PORT), '--no-access-log'], { cwd: `${ROOT}server`, stdio: 'ignore' });
  await waitUp(`${API}/api/health`);
  return () => p.kill();
}

/**
 * Open Chromium: Playwright's own when installed, else the Chrome on this computer.
 */
export async function launch() {
  try { return await chromium.launch(); } catch { return chromium.launch({ channel: 'chrome' }); }
}

/**
 * Point the page at a server address, or at none, by replacing config.js.
 * :param api: The server's address, or null for the page to work without one.
 */
export async function useServer(context, api) {
  await context.route(`${WEB}/config.js`, route => route.fulfill({ contentType: 'text/javascript', body: `window.EQUALVIEW_API = ${JSON.stringify(api)};\n` }));
}

/**
 * Collect what goes wrong on a page: script errors, console errors and blocked content.
 */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(`page error: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(p => p.text || '').join('') : JSON.stringify(c ?? '');
const parse = t => { try { return JSON.parse(t); } catch { const m = /\{[^]*\}/.exec(t); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } } };
// The runtime wraps a page function's answer as { action, status, result } and another agent's
// answer as { cruse, text }. Give the script what the function or agent itself returned.
const jsonOf = t => { const o = parse(t); if (o && typeof o === 'object' && 'status' in o && 'result' in o) return o.result; if (o && typeof o === 'object' && 'cruse' in o) return parse(o.text) ?? { text: o.text }; return o; };
const sayOf = t => { const o = parse(t); return o && typeof o === 'object' && 'cruse' in o ? String(o.text) : t; };

/**
 * Say which agent a model request comes from, by the tools it offers.
 */
export function agentOf(tools) {
  const has = n => tools.some(t => t === n || t.endsWith(n));
  if (has('virtual_queue_agent')) return 'coordinator';
  if (has('get_arrivals')) return 'bus';
  if (has('track_journey')) return 'journey';
  if (has('find_visit_times')) return 'queue';
  if (has('set_crowd_level')) return 'crowd';
  if (has('switch_device')) return 'energy';
  if (has('raise_test_alarms')) return 'safety';
  if (has('plan_pod_boarding')) return 'pods';
  if (has('visit_information')) return 'helper';
  return 'unknown';
}

// One streamed answer, as an OpenAI-compatible router sends it.
function sse(step, tools) {
  const model = 'e2e-scripted-model', lines = [];
  const send = o => lines.push(`data: ${JSON.stringify({ id: 'e2e', object: 'chat.completion.chunk', model, ...o })}\n\n`);
  if (step.call) {
    const name = tools.find(t => t === step.call.name) || tools.find(t => t.endsWith(step.call.name));
    if (!name) throw new Error(`The scripted model wanted ${step.call.name}, but the agent offers only ${tools.join(', ')}`);
    send({ choices: [{ index: 0, delta: { role: 'assistant', tool_calls: [{ index: 0, id: `call_${Math.random().toString(36).slice(2, 10)}`, type: 'function', function: { name, arguments: JSON.stringify(step.call.args || {}) } }] }, finish_reason: null }] });
    send({ choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] });
  } else {
    send({ choices: [{ index: 0, delta: { role: 'assistant', content: step.say ?? 'Done.' }, finish_reason: null }] });
    send({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] });
  }
  lines.push('data: [DONE]\n\n');
  return lines.join('');
}

/**
 * Stand in for the AI model. Each agent gets a function that sees the visitor's request and
 * the tool results so far, and returns the next step: { call: { name, args } } or { say }.
 *
 * :param context: The Playwright browser context.
 * :param script: { coordinator, queue, bus, ... }: one function for each agent the test uses.
 * :return: The log of every model request: agent, tools offered, results seen, step taken.
 */
export async function scriptModel(context, script) {
  const log = [];
  // Any other call to the router, such as its model list, gets an empty answer: the tests stay offline.
  if (!process.env.E2E_NO_STUB) await context.route(/^https:\/\/(eu\.)?api\.otari\.ai\//, route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: CORS })
    : route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"object":"list","data":[]}' }));
  await context.route(/^https:\/\/(eu\.)?api\.otari\.ai\/api\/v1\/chat\/completions/, async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const body = req.postDataJSON(), tools = (body.tools || []).map(t => t.function.name), agent = agentOf(tools);
    let last = -1; body.messages.forEach((m, i) => { if (m.role === 'user') last = i; });
    const after = body.messages.slice(last + 1), names = new Map();
    after.filter(m => m.role === 'assistant').forEach(m => (m.tool_calls || []).forEach(c => names.set(c.id, c.function.name)));
    const results = after.filter(m => m.role === 'tool').map(m => { const raw = textOf(m.content); return { name: names.get(m.tool_call_id) || m.name, raw, text: sayOf(raw), json: jsonOf(raw) }; });
    const ask = textOf(body.messages[last]?.content);
    const entry = { agent, tools, ask, results, at: Date.now(), auth: req.headers().authorization || '' };
    let step;
    try { step = (script[agent] || (() => ({ say: `No script for ${agent}.` })))({ ask, results, tools }); }
    catch (e) { step = { say: `Script error: ${e.message}` }; }
    entry.step = step; log.push(entry);
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: sse(step, tools) });
  });
  return log;
}

/**
 * Open a page, wait for the agents, and connect a stand-in Otari key as a visitor would.
 */
export async function openWithKey(page, url) {
  await page.goto(url);
  await page.locator('#ns-key').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('#ns-key').fill(`otk_e2e_${'x'.repeat(40)}`);
  await page.locator('#ns-apply').click();
  // The chat is ready when its welcome message shows and the message box takes input.
  await page.locator('#ns-msgs .ns-msg').first().waitFor({ state: 'visible', timeout: 30000 });
  await page.waitForFunction(() => { const i = document.querySelector('#ns-input'); return i && !i.disabled; }, null, { timeout: 30000 });
}

/**
 * Send one chat message. If the chat was not ready and dropped it, send it once more.
 * Never send it twice while it shows: a second message steers the agent and stops its turn.
 */
export async function ask(page, text) {
  const shown = () => page.evaluate(t => (document.querySelector('#ns-msgs')?.innerText || '').includes(t), text);
  for (let i = 0; i < 3; i++) {
    await page.locator('#ns-input').fill(text);
    await page.locator('#ns-input').press('Enter');
    for (let w = 0; w < 20; w++) { if (await shown()) return; await page.waitForTimeout(250); }
  }
  throw new Error(`The chat did not take the message: ${text}`);
}

/**
 * Wait until the chat shows a message that matches.
 */
export async function chatShows(page, pattern, timeout = 60000) {
  await page.locator('#ns-msgs').getByText(pattern).last().waitFor({ state: 'visible', timeout });
}

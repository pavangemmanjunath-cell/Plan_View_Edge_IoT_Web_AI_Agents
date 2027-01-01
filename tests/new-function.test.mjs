// The adoption helper: "npm run new-function" must add a function in every place the framework needs,
// so that the copy still builds and keeps the project's rules, or refuse and change nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { addFunction } from '../tools/new-function.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const copy = () => { const dir = mkdtempSync(join(tmpdir(), 'eqv-new-')); cpSync(join(ROOT, 'web'), join(dir, 'web'), { recursive: true }); return dir + '/'; };
const files = root => ['web/site-actions.js', 'web/agent-manifest.json', 'web/equalview_control.hocon', 'web/site.js'].map(f => readFileSync(root + f, 'utf8'));

test('new-function adds a function that changes the site in every place, and the copy still builds', async () => {
  const root = copy();
  try {
    const r = addFunction({ root, name: 'check_parking', agent: 'visitor_helper', change: true });
    assert.equal(r.ok, true, r.reason);
    assert.equal(r.changed.length, 4);
    execFileSync(process.execPath, [`${ROOT}tools/agentify/scripts/build_network.mjs`, `${root}web/equalview_control.hocon`, '--manifest', `${root}web/agent-manifest.json`], { stdio: 'pipe' });
    const { ACTIONS } = await import(pathToFileURL(`${root}web/site-actions.js`).href);
    const a = ACTIONS.find(x => x.name === 'check_parking');
    assert.equal(a.effect, 'irreversible');
    const out = await a.execute({});
    assert.equal(out.ok, false); assert.match(out.reason, /not written yet/);
    const manifest = JSON.parse(readFileSync(`${root}web/agent-manifest.json`, 'utf8'));
    assert.deepEqual([...manifest.actions.agentTools].sort(), ACTIONS.map(x => x.name).sort());
    const net = JSON.parse(readFileSync(`${root}web/equalview_control.network.json`, 'utf8'));
    assert.ok(net.tools.find(t => t.name === 'visitor_helper').tools.includes('website_check_parking'));
    assert.ok(!net.tools.find(t => t.name === 'site_coordinator').tools.includes('website_check_parking'));
    const site = readFileSync(`${root}web/site.js`, 'utf8');
    assert.match(site, /"check_parking": \{title:/);
    assert.match(site, /if \(action === "check_parking"\) return/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('new-function refuses a bad name, a taken name, an unknown agent and a change on the coordinator, and changes nothing', () => {
  const root = copy();
  try {
    const before = files(root);
    for (const [args, why] of [
      [{ name: 'Bad-Name', agent: 'visitor_helper' }, /snake_case/],
      [{ name: 'track_journey', agent: 'journey_notifier' }, /already exists/],
      [{ name: 'check_parking', agent: 'nobody_here' }, /no agent called/],
      [{ name: 'check_parking', agent: 'site_coordinator', change: true }, /coordinator only reads/],
      [{ name: 'check_parking' }, /--agent/],
    ]) {
      const r = addFunction({ root, ...args });
      assert.equal(r.ok, false); assert.match(r.reason, why);
    }
    assert.deepEqual(files(root), before);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// Adds a new agent function to EqualView in every place it must go, so a new site can adopt the framework quickly.
// npm run new-function -- <name> --agent <agent> [--change] [--root <folder>]
//   <name>     the function's name in snake_case, such as check_parking
//   --agent    the agent that may call it, such as visitor_helper (it must exist in web/equalview_control.hocon)
//   --change   the function changes the site: it gets effect "irreversible", a dialog and dialog details
//   --root     the project folder (for tests); the default is this project
// It writes a stub that refuses with { ok: false, reason } until you write its rules in web/src/.
// Then: write the rules, fill in the description and input schema, npm run build, npm test.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILES = { actions: 'web/site-actions.js', manifest: 'web/agent-manifest.json', hocon: 'web/equalview_control.hocon', site: 'web/site.js' };

/**
 * Add one function. Returns { ok: true, changed: [...], next: [...] }, or { ok: false, reason } and changes nothing.
 * :param root: The project folder, ending in a slash.
 * :param name: The function's name, snake_case.
 * :param agent: The agent that may call it.
 * :param change: True when the function changes the site.
 */
export function addFunction({ root, name, agent, change = false }) {
  if (!/^[a-z][a-z0-9_]{2,40}$/.test(name || '')) return { ok: false, reason: 'Give the name in snake_case: small letters, digits and _, 3 to 41 characters.' };
  if (!/^[a-z][a-z0-9_]{2,60}$/.test(agent || '')) return { ok: false, reason: 'Give the agent with --agent, such as --agent visitor_helper.' };
  const read = f => readFileSync(root + FILES[f], 'utf8'), text = { actions: read('actions'), manifest: read('manifest'), hocon: read('hocon'), site: read('site') };
  const manifest = JSON.parse(text.manifest);
  if (manifest.actions.agentTools.includes(name) || text.actions.includes(`name: '${name}'`)) return { ok: false, reason: `${name} already exists.` };
  const at = text.hocon.indexOf(`"name": "${agent}"`);
  if (at < 0) return { ok: false, reason: `There is no agent called ${agent} in ${FILES.hocon}.` };
  if (change && agent === 'site_coordinator') return { ok: false, reason: 'The coordinator only reads. Give a function that changes the site to a specialist agent.' };
  const tools = text.hocon.indexOf('"tools": [', at), end = tools < 0 ? -1 : text.hocon.indexOf(']', tools);
  if (tools < 0 || end < 0 || text.hocon.slice(at, tools).includes('"name": "', 10)) return { ok: false, reason: `Could not find the tools list of ${agent}.` };
  const close = text.actions.indexOf('\n];\n');
  if (close < 0) return { ok: false, reason: `Could not find the end of ACTIONS in ${FILES.actions}.` };

  const effect = change ? 'irreversible' : 'read';
  const stub = `  { name: '${name}', effect: '${effect}', description: 'TODO: what it does and what it returns, in plain words.${change ? ' The browser asks the visitor to confirm.' : ' Changes nothing.'} A simulation.', inputSchema: obj({}), execute: () => ({ ok: false, reason: '${name} is not written yet. Put its rules in web/src/ and call them here.' }) },`;
  text.actions = text.actions.slice(0, close) + '\n' + stub + text.actions.slice(close);
  manifest.actions.agentTools.push(name);
  text.manifest = JSON.stringify(manifest, null, 2) + '\n';
  const list = text.hocon.slice(tools, end);
  text.hocon = text.hocon.slice(0, end) + (list.trim().endsWith('[') ? '' : ', ') + `"website_${name}"` + text.hocon.slice(end);
  const changed = ['actions', 'manifest', 'hocon'];
  if (change) {
    const d = text.site.indexOf('static DIALOGS = {\n'), r = text.site.indexOf('static reviewDetails(action, args) {\n');
    if (d < 0 || r < 0) return { ok: false, reason: `Could not find DIALOGS and reviewDetails in ${FILES.site}.` };
    const title = name.replaceAll('_', ' ');
    text.site = text.site.replace('static DIALOGS = {\n', `static DIALOGS = {\n    "${name}": {title: "TODO: ${title}?", sentence: "TODO: what changes, and that it is a simulation.", confirm: "TODO: do it", decline: "Don't"},\n`);
    text.site = text.site.replace('static reviewDetails(action, args) {\n', `static reviewDetails(action, args) {\n    if (action === "${name}") return Object.fromEntries(Object.entries(args || {}).map(([k, v]) => [k, String(v)])); // TODO: show what will change\n`);
    changed.push('site');
  }
  for (const f of changed) writeFileSync(root + FILES[f], text[f]);
  return { ok: true, changed: changed.map(f => FILES[f]), next: [
    `Write the rules in web/src/ (a refusal returns { ok: false, reason } and changes nothing).`,
    `Fill in the description, the input schema and execute of ${name} in ${FILES.actions}.`,
    `Tell ${agent} when to use website_${name} in its instructions in ${FILES.hocon}.`,
    ...(change ? [`Write the dialog words and details for ${name} in ${FILES.site}.`] : []),
    'npm run build, then npm test.'] };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2), flag = f => { const i = argv.indexOf(f); return i < 0 ? undefined : argv[i + 1]; };
  const name = argv.find((a, i) => !a.startsWith('--') && !['--agent', '--root'].includes(argv[i - 1]));
  const root = flag('--root') ? flag('--root').replace(/[\\/]?$/, '/') : fileURLToPath(new URL('..', import.meta.url));
  const r = addFunction({ root, name, agent: flag('--agent'), change: argv.includes('--change') });
  if (!r.ok) { console.error(`${r.reason}\nUsage: npm run new-function -- <name> --agent <agent> [--change]`); process.exit(2); }
  console.log(`Added ${name} to:\n${r.changed.map(f => `  - ${f}`).join('\n')}\nNext:\n${r.next.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}`);
}

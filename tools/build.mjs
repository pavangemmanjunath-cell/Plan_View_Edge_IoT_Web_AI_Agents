// Rebuilds the public agent files of both sites. Run it after any change to a .hocon file or an agent-manifest.json.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), check = process.argv.includes('--check') ? ['--check'] : [];
for (const [dir, net] of [['web', 'equalview_control'], ['bus-desk', 'arrival_bus_desk']]) execFileSync(process.execPath, [`${root}tools/agentify/scripts/build_network.mjs`, `${root}${dir}/${net}.hocon`, '--manifest', `${root}${dir}/agent-manifest.json`, ...check], { stdio: 'inherit' });

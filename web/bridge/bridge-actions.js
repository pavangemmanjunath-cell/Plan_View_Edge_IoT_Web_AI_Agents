// What EqualView shares with every other agent site: the crowd model, as four reads.
// They run in a hidden frame on this site's origin and see nothing a visitor did on the page.
// They return only what the public page shows, so any site may call them.
import { READ_DEFS } from '../src/model-reads.js';
export const registerActions = actions => READ_DEFS.forEach(d => actions.register({ name: d.name, description: d.description, effect: 'read', availability: 'bridge', callerOrigins: ['*'], inputSchema: d.inputSchema, execute: a => d.run(a) }));

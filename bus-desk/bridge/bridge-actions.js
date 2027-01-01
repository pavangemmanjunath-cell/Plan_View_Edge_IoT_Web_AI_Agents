// What the bus desk shares with every other agent site: two reads. Only this page can change the timetable.
import { READS } from '../js/defs.js';
export const registerActions = actions => READS.forEach(d => actions.register({ name: d.name, description: d.description, effect: 'read', availability: 'bridge', callerOrigins: ['*'], inputSchema: d.inputSchema, execute: a => d.run(a) }));

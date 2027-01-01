// The functions this page's agent may call. The page's own buttons use the same Desk.
import { Desk } from './js/timetable.js';
import { READS } from './js/defs.js';
export function registerActions(actions) {
  READS.forEach(d => actions.register({ name: d.name, description: d.description, effect: 'read', inputSchema: d.inputSchema, execute: a => d.run(a) }));
  actions.register({ name: 'apply_spacing', description: 'Use the spaced timetable on this page. The browser asks the visitor to confirm.', effect: 'irreversible', inputSchema: READS[1].inputSchema, execute: a => Desk.apply(a.maxPeoplePerHour) });
  actions.register({ name: 'reset_timetable', description: 'Go back to the planned timetable on this page. The browser asks the visitor to confirm.', effect: 'irreversible', inputSchema: READS[0].inputSchema, execute: () => Desk.reset() });
}

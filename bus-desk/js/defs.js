import { Desk } from './timetable.js';
export const READS = [
  { name: 'get_arrivals', description: 'Read how many buses and people arrive each half hour today, and the busiest hour. Changes nothing.', inputSchema: { type: 'object', additionalProperties: false, properties: {} }, run: () => Desk.read() },
  { name: 'propose_spacing', description: 'Work out a timetable that brings at most this many people in any hour, by holding buses at their start. Returns the busiest hour before and after, buses held and hold times. It is a proposal and moves nothing.', inputSchema: { type: 'object', additionalProperties: false, required: ['maxPeoplePerHour'], properties: { maxPeoplePerHour: { type: 'integer', minimum: 0, maximum: 1000000, description: 'Most people the site can serve in an hour.' } } }, run: a => Desk.propose(a.maxPeoplePerHour) },
];

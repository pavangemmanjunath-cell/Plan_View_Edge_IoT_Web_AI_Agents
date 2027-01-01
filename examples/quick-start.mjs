// Quick start: EqualView's planning models in Node, with no browser, no server and no AI key.
//
//   npm run example          (or: node examples/quick-start.mjs)
//
// These are the same functions the website's buttons and AI agents call. Every number is from a simulation
// with example values, not a measurement of a real place. The output is the same on every run.
import { redistribute } from '../web/src/queue.js';
import { planPods } from '../web/src/anneal.js';
import { planEnergy } from '../web/src/energy.js';
import { Desk, GROUPS, gateDay } from '../bus-desk/js/timetable.js';

const n = x => x.toLocaleString('en-US');
const title = text => console.log(`\n${text}\n${'-'.repeat(text.length)}`);

// 1. One daily limit: what happens to people who come without a booking for that day.
title('1. One daily limit (virtual queue)');
const day = redistribute({ booked: 70000, arrived: 110000, dailyLimit: 90000 });
console.log(`${n(day.arrived)} people came for ${n(day.dailyLimit)} places, ${n(day.booked)} of them booked.`);
console.log(`Came without a booking: ${n(day.cameWithoutABookingForThatDay)}. Offered a free place the same day: ${n(day.offeredAFreePlaceTheSameDay)}. Offered another day: ${n(day.offeredAnotherDay)}.`);

// 2. The bus desk: hold buses at their start so the gate never gets more than 4,000 people an hour.
title('2. Bus spacing (Arrival Bus Desk)');
const limit = 4000, spaced = Desk.space(limit);
const before = gateDay(GROUPS, limit).worst, after = gateDay(spaced.groups, limit).worst;
console.log(`Busiest hour: ${n(spaced.busiestHourBefore.peopleArriving)} people arriving, spaced to ${n(spaced.busiestHourAfter.peopleArriving)}.`);
console.log(`Longest queue at the gate: ${n(before.peopleWaiting)} people for about ${before.waitMinutes} min, spaced: ${n(after.peopleWaiting)} people for about ${after.waitMinutes} min.`);
console.log(`Cost of spacing: ${spaced.busesHeld} buses wait at their start, ${spaced.averageHoldMinutes} min on average, ${spaced.longestHoldMinutes} min at most.`);

// 3. The pod optimiser: one busy hour, first come first served against two annealers.
title('3. Pod plan for one busy hour (pod optimiser)');
const pods = planPods({ people: 4000, levels: 2, arrival: 'buses' });
console.log(`${pods.trains} trains of ${pods.podsInATrain} pods, ${n(pods.yesNoChoices)} possible start-and-level choices.`);
console.log('Score = sum of squared waits, lower is better:', pods.scores);
const fc = pods.firstComeFirstServed, best = pods.annealed;
console.log(`First come first served: ${fc.trainsWaitingTenMinutesOrMore} trains wait 10 min or more, average wait ${fc.averageWaitMinutes} min.`);
console.log(`Plan used (${pods.usedMethod}): ${best.trainsWaitingTenMinutesOrMore} trains wait 10 min or more, average wait ${best.averageWaitMinutes} min. Every level has room: ${best.fits}.`);

// 4. Energy for a day of 2 lakh (200,000) visitors on 4 rail levels.
title('4. Energy plan (energy manager)');
const energy = planEnergy({ visitors: 200000, levels: 4 });
console.log(`All levels running all day: ${n(energy.kwhAllLevelsAllDay)} kWh. Managed: ${n(energy.kwhManaged)} kWh (${energy.savedPercent}% less).`);
console.log(`Covered by sun and wind: ${energy.coveredBySunAndWind}. ${energy.estimate}`);

// 5. A refusal: a function that cannot do what is asked says why and changes nothing.
title('5. A refusal');
console.log(planPods({ people: 9000, levels: 1 }));

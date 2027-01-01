// One family's visit, from the security scan to leaving the exit pod, and the alerts its phone gets.
// A simulation with assumed values. No real phone is contacted: the phone is drawn on the "My journey" tab.
// The AI agent (journey_notifier) and the tab's buttons call the same functions, so there is one set of rules.
import { TRAVEL_IN, TRAVEL_OUT } from './engine.js';
import { ENERGY } from './energy.js';

// Assumed values. The diesel shuttle is what a family would ride up the same climb without the electric pods.
export const JOURNEY = { earlyMinutes: 5, scanMinutes: 3, exitWalkMinutes: 4, fleet: 199, dieselShuttleKgPerPersonKm: 0.08, alertEverySeconds: 1.5 };

const two = n => String(n).padStart(2, '0');
const clock = s => `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}`;
const seconds = t => { const [h, m] = String(t).split(':').map(Number); return h * 3600 + m * 60; };
const hash = s => [...s].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 7);
const podName = n => `P-${String(n).padStart(3, '0')}`;

/** Electricity of one pod trip to a level and back, in kWh, with braking energy recovered (as in energy.js). */
export function podTripKwh(level, seats = 4) {
  const K = ENERGY, g = 9.81, full = K.podKg + seats * 0.92 * K.personKg, h = K.firstM + K.stepM * (level - 1);
  const joules = full * g * K.roll * K.loopM / K.drive + full * g * h / K.drive - full * g * h * K.recover;
  return joules / 3.6e6;
}

/** CO2 of the family's ride by electric pod, against a diesel shuttle for the same distance. */
export function co2For({ level, people, seats = 4 }) {
  const km = (TRAVEL_IN[level - 1] + TRAVEL_OUT[level - 1]) / 1000; // the pods run at 1 m/s
  const podKwh = podTripKwh(level, seats) / (seats * 0.92) * people;
  const podG = podKwh * ENERGY.gridCo2 * (1 - ENERGY.sunShare) * 1000, dieselG = km * JOURNEY.dieselShuttleKgPerPersonKm * people * 1000;
  return { rideKm: Math.round(km * 100) / 100, podKwh: Math.round(podKwh * 1000) / 1000, podGrams: Math.round(podG), dieselShuttleGrams: Math.round(dieselG), savedGrams: Math.round(dieselG - podG),
    note: `Electric pod with ${Math.round(ENERGY.sunShare * 100)}% sun and wind and ${ENERGY.gridCo2} kg CO2 per grid kWh, against ${JOURNEY.dieselShuttleKgPerPersonKm} kg per person-km by diesel shuttle. Assumed values.` };
}

/**
 * The journey of a valid pass: every stage with its time, the pod and level, how long the visit takes, and the CO2 saved.
 * :param pass: The pass, as the queue's get() returns it.
 * :param ctx: { levels, seats, freeViewSeconds, faulty }: the build and the crowd rule now, and pods with a fault.
 */
export function planJourney(pass, { levels = 2, seats = 4, freeViewSeconds = 120, faulty = new Set() } = {}) {
  if (!pass || !pass.ok) return { ok: false, reason: pass?.reason || 'There is no pass with this code.' };
  if (pass.status !== 'valid') return { ok: false, reason: `This pass is ${pass.status}.` };
  const level = 1 + (pass.entrance - 1) % levels, first = 1 + hash(pass.pass) % JOURNEY.fleet;
  let pod = podName(first), fault = null;
  if (faulty.has(pod)) { const spare = podName(1 + first % JOURNEY.fleet); fault = { pod, issue: 'brake sensor reported a fault at its self-check', replacementPod: spare, safe: 'The pod stopped itself before anyone boarded.' }; pod = spare; }
  const arrive = seconds(pass.podTime) - JOURNEY.earlyMinutes * 60, scanned = arrive + JOURNEY.scanMinutes * 60, leaves = seconds(pass.podTime);
  const gallery = leaves + TRAVEL_IN[level - 1], viewEnds = gallery + freeViewSeconds, exitPod = viewEnds + TRAVEL_OUT[level - 1], out = exitPod + JOURNEY.exitWalkMinutes * 60;
  const stages = [
    { at: clock(arrive), stage: 'Arrive', detail: `Entrance ${pass.entrance}. Show pass ${pass.pass}.` },
    { at: clock(scanned), stage: 'Security scan cleared', detail: 'The check arch cleared the family. A person decides any second look.' },
    ...(fault ? [{ at: clock(scanned), stage: 'Pod changed', detail: `${fault.pod}: ${fault.issue}. You take ${fault.replacementPod} instead, at the same time.` }] : []),
    { at: clock(leaves), stage: 'Journey starts', detail: `Pod ${pod} leaves for the gallery on level ${level}.` },
    { at: clock(gallery), stage: 'At the gallery', detail: `Your viewing time: ${freeViewSeconds} seconds.` },
    { at: clock(exitPod), stage: 'Journey ends', detail: `You leave pod ${pod} at the way out.` },
    { at: clock(out), stage: 'Visit complete', detail: 'You are outside. Thank you for visiting.' },
  ];
  return { ok: true, simulated: 'A simulation. No real pod or phone.', pass: pass.pass, date: pass.date, people: pass.people, entrance: pass.entrance, level, pod, podFault: fault,
    visitStarts: clock(arrive), journeyStarts: clock(leaves), journeyEnds: clock(exitPod), visitEnds: clock(out),
    totalVisitMinutes: Math.round((out - arrive) / 60), minutesInPod: Math.round((exitPod - leaves) / 60), stages, co2: co2For({ level, people: pass.people, seats }) };
}

/** The alerts a phone gets for a journey, in order. */
export function alertsFor(j) {
  const a = [{ at: j.visitStarts, title: 'Your visit starts', text: `Pass ${j.pass}, ${j.people} people. Entrance ${j.entrance}. Pod ${j.pod} at ${j.journeyStarts}.`, kind: 'info' }];
  a.push({ at: j.stages[1].at, title: 'Security scan cleared', text: 'Walk to the platform. Your pod is ready.', kind: 'info' });
  if (j.podFault) a.push({ at: j.stages[1].at, title: 'Pod changed', text: `${j.podFault.pod} has a fault (${j.podFault.issue}). ${j.podFault.safe} You take ${j.podFault.replacementPod}, same time.`, kind: 'warn' });
  a.push({ at: j.journeyStarts, title: 'Journey started', text: `Pod ${j.pod} is on its way to level ${j.level}. Stay seated with your belt on.`, kind: 'info' });
  a.push({ at: j.journeyEnds, title: 'Journey ended', text: `You left pod ${j.pod}. Time in the pod: ${j.minutesInPod} min.`, kind: 'info' });
  a.push({ at: j.visitEnds, title: 'Visit complete', text: `Whole visit: ${j.totalVisitMinutes} min, ${j.visitStarts} to ${j.visitEnds}. The electric pod saved about ${j.co2.savedGrams} g of CO2 against a diesel shuttle.`, kind: 'done' });
  return a;
}

/**
 * The phone feeds of this page. Alerts arrive one after another, faster than real time.
 * :param queue: The virtual queue, for passes.
 * :param context: A function that returns { levels, seats, freeViewSeconds } now.
 */
export function createJourneys(queue, context = () => ({})) {
  const feeds = new Map(), faulty = new Set(), subs = new Set(), timers = [];
  const changed = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  const J = {
    subs, feeds,
    track(passCode) { return planJourney(queue.get(passCode), { ...context(), faulty }); },
    /** The site would refuse when the pass is not valid; the dialog shows the rest. */
    check({ pass, practiceFault = false }) {
      const j = J.track(pass);
      if (!j.ok) return j;
      return { ok: true, pass: j.pass, pod: j.pod, visit: `${j.visitStarts} to ${j.visitEnds}`, practiceFault: !!practiceFault };
    },
    /** Start the phone alerts for a pass. practiceFault adds a drill: the pod reports a fault and the family moves to a spare pod. */
    start({ pass, practiceFault = false }) {
      const c = J.check({ pass, practiceFault });
      if (!c.ok) return c;
      const own = podName(1 + hash(c.pass) % JOURNEY.fleet);
      if (practiceFault) faulty.add(own); else faulty.delete(own);
      const j = J.track(pass), alerts = alertsFor(j), feed = { pass: j.pass, journey: j, alerts: [], total: alerts.length };
      feeds.set(j.pass, feed);
      alerts.forEach((a, i) => timers.push(setTimeout(() => { feed.alerts.push(a); changed(); }, i * JOURNEY.alertEverySeconds * 1000)));
      changed();
      return { ok: true, simulated: 'Alerts go to the simulated phone on the "My journey" tab. No real phone or message.', pass: j.pass, pod: j.pod, podFault: j.podFault,
        alerts: alerts.map(a => `${a.at} ${a.title}`), visitStarts: j.visitStarts, visitEnds: j.visitEnds, totalVisitMinutes: j.totalVisitMinutes, co2SavedGrams: j.co2.savedGrams };
    },
    stop() { timers.splice(0).forEach(clearTimeout); feeds.clear(); faulty.clear(); changed(); },
  };
  return J;
}

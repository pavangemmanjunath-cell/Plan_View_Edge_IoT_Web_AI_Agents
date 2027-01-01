// One place that runs the site: the control room, and the AI agents, both go through these functions.
// Every function returns plain data. A refusal is {ok: false, reason} and changes nothing.
import { freeSeconds, simulate, TIERS } from './engine.js';
import { Reads } from './model-reads.js';
import { createQueue } from './queue.js';
import { decide, MAX_ALARMS, LIFT_NAMES, TEAM_NAMES, TYPES } from './dispatch.js';
import { usageNow } from './energy.js';
import { Devices } from './devices.js';
import { createJourneys } from './journey.js';
import { post } from './api.js';
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

export const Ops = {
  queue: createQueue(),
  forecast: a => Reads.forecast(a, Ops.params ? Ops.params.mix : undefined), recommend: Reads.recommend, capacityFor: Reads.capacityFor, visitInfo: Reads.visitInfo,
  scene: null, params: null, stats: null, push: () => {},
  crowd: 0.4, mode: 'auto', manual: 90, alarms: [], plan: null, active: false, subs: new Set(), version: 0,
  subscribe(f) { Ops.subs.add(f); return () => Ops.subs.delete(f); },
  changed() { Ops.version++; Ops.apply(); Ops.subs.forEach(f => f()); },
  note(who, text) { Ops.push([{ who, text }]); },

  capacity() {
    const p = Ops.params, max = simulate({ ...p, people: 1000 }).galleryPerHour, lv = Ops.stats ? Ops.stats.levels : [], open = Math.max(1, lv.filter(l => !l.closed).length || p.levels);
    const perHour = Math.round(max * Ops.crowd / 50) * 50, best = freeSeconds({ perHour, levels: open, seats: p.seats, mix: p.mix }), free = Ops.mode === 'manual' ? Ops.manual : best, perPod = p.seats * 0.92;
    const cap = open * 24 * perPod * 3600 / (free * p.mix[0] + 120 * p.mix[1] + 300 * p.mix[2] + 600 * p.mix[3] + 12);
    const need = Array.from({ length: p.levels }, (_, i) => i + 1).find(l => freeSeconds({ perHour, levels: l, seats: p.seats, mix: p.mix }) >= 120) || p.levels;
    return { max, perHour, free, cap, over: perHour - cap, open, need, perPod };
  },
  apply() { if (!Ops.scene || !Ops.active) return; const c = Ops.capacity(); Ops.scene.setFree(c.free); Ops.scene.setFlow(Math.min(c.perHour, c.cap) / c.perPod); },
  prune() { const seen = Ops.scene ? new Set(Ops.scene.alarms()) : new Set(), next = Ops.alarms.filter(a => seen.has(a.pod)); if (next.length !== Ops.alarms.length) { Ops.alarms = next; Ops.changed(); } },

  status() {
    if (!Ops.params) return { ok: false, reason: 'The page is still loading.' };
    const c = Ops.capacity(), st = Ops.stats, p = Ops.params;
    return { ok: true, simulation: true, timeInSimulation: st ? st.time : 'not running', power: { source: Ops.power, podsAndGalleryUseKw: Ops.usingKw() }, build: { railLevels: p.levels, entrances: p.gates, seatsPerPod: p.seats },
      crowd: { arrivingPerHour: c.perHour, galleryCanServePerHour: Math.round(c.cap), aboveCapacityPerHour: Math.max(0, Math.round(c.over)), freeViewSeconds: c.free, whoSetsFreeView: Ops.mode === 'manual' ? 'a person' : 'the crowd rule' },
      pods: st ? { viewing: st.viewing, riding: st.moving, boarding: st.boarding, inRecheckYard: st.recheck || 0 } : null,
      levels: st ? st.levels.map((l, i) => ({ level: i + 1, movement: l.stop ? 'stopped' : l.speed < 1 ? 'half speed' : 'running', openToNewPods: !l.closed, pods: l.pods })) : [],
      openAlarms: Ops.alarms.map(a => ({ pod: a.pod, type: TYPES[a.type][0], level: a.level, beingHandled: !!a.sent })), levelsNeededNow: c.need };
  },
  findPod(query) {
    if (!Ops.scene) return { ok: false, reason: 'Pod records need the 3D view, which this device could not start.' };
    const id = Ops.scene.find(String(query)); if (!id) return { ok: false, reason: `No pod or ticket has the number ${query}.` };
    const p = Ops.scene.pod(id);
    return { ok: true, simulated: true, pod: id, level: p.level, now: p.now ? { where: p.now.phase, ticket: p.now.ticket, visitors: p.now.people, visit: TIERS[p.now.tier].name, alarm: p.now.alarm ? TYPES[p.now.alarm][0] : 'none' } : 'empty, waiting for its next family', tripsFinished: p.trips, visitorsCarried: p.people, kilometres: round(p.km), seatsFilledPercent: Math.round(p.fill * 100), brakePercent: p.brake, motorPercent: p.motor, eventsToday: p.events,
      lastTrips: p.history.slice(0, 5).map(t => ({ trip: t.n, ticket: t.ticket, bought: t.online ? 'online' : 'on the spot', visitors: t.people, note: t.note || (t.done ? 'normal' : 'now') })) };
  },
  show({ view, pod }) {
    if (!Ops.scene) return { ok: false, reason: 'The 3D view could not start on this device.' };
    if (pod) { const id = Ops.scene.find(pod); if (!id) return { ok: false, reason: `No pod or ticket has the number ${pod}.` }; if (!Ops.scene.follow(id)) return { ok: false, reason: `Pod ${id} is parked, so there is nothing to show.` }; return { ok: true, showing: `pod ${id}` }; }
    if (!view) return { ok: false, reason: 'Give a view or a pod number.' }; Ops.scene.view(view); return { ok: true, showing: view };
  },
  setCrowd(perHour) {
    if (!Ops.params) return { ok: false, reason: 'The page is still loading.' };
    const { max } = Ops.capacity(), limit = Math.floor(max * 1.3 / 50) * 50; if (!Number.isFinite(perHour) || perHour < 300 || perHour > limit) return { ok: false, reason: `This build accepts a crowd level from 300 to ${limit} people an hour.` };
    Ops.crowd = perHour / max; Ops.active = true; Ops.changed(); return { ok: true, ...Ops.status().crowd };
  },
  setFree(seconds) {
    if (!Ops.params) return { ok: false, reason: 'The page is still loading.' };
    if (!Number.isFinite(seconds) || seconds < 60 || seconds > 120) return { ok: false, reason: 'Free viewing time must be from 60 to 120 seconds.' };
    Ops.mode = 'manual'; Ops.manual = seconds; Ops.active = true; Ops.changed(); return { ok: true, ...Ops.status().crowd };
  },
  checkLevel({ level, movement, openToNewPods }) {
    if (!Ops.scene || !Ops.stats) return { ok: false, reason: 'The rails are not running on this device.' };
    if (!Ops.stats.levels[level - 1]) return { ok: false, reason: `There are ${Ops.stats.levels.length} rail levels.` };
    if (movement === undefined && openToNewPods === undefined) return { ok: false, reason: 'Say how the level should move, or whether it takes new pods.' };
    return { ok: true, pods: Ops.stats.levels[level - 1].pods };
  },
  setLevel(a, who = 'Admin') {
    const c = Ops.checkLevel(a); if (!c.ok) return c; const v = {}, said = [];
    if (a.movement !== undefined) { if (a.movement === 'stop') v.stop = true; else { v.stop = false; v.speed = a.movement === 'half' ? 0.5 : 1; } said.push({ run: 'full speed', half: 'half speed', stop: 'stopped' }[a.movement]); }
    if (a.openToNewPods !== undefined) { v.closed = !a.openToNewPods; said.push(a.openToNewPods ? 'open for new pods' : 'closed for new pods'); }
    Ops.scene.setLevel(a.level - 1, v); if (Ops.stats) { const l = Ops.stats.levels[a.level - 1]; if (v.stop !== undefined) l.stop = v.stop; if (v.speed) l.speed = v.speed; if (v.closed !== undefined) l.closed = v.closed; }
    Ops.note(who, `Level ${a.level}: ${said.join(', ')}.`); Ops.changed(); return { ok: true, level: a.level, now: said };
  },

  checkRest() {
    if (!Ops.scene || !Ops.stats) return { ok: false, reason: 'The rails are not running on this device.' };
    const { need } = Ops.capacity(), lv = Ops.stats.levels, rest = lv.map((l, i) => i + 1).filter(n => n > need && !lv[n - 1].closed);
    return rest.length ? { ok: true, levelsNeeded: need, rest } : { ok: false, reason: `All ${need} levels are in use for this crowd.` };
  },
  restLevels(who = 'Admin') { const c = Ops.checkRest(); if (!c.ok) return c; c.rest.forEach(level => Ops.setLevel({ level, openToNewPods: false }, who)); return { ok: true, resting: c.rest, note: 'Pods already on these levels finish their visit first.' }; },

  usingKw() { const c = Ops.capacity(); return usageNow({ perHour: Math.min(c.perHour, c.cap), open: c.open, levels: Ops.params.levels, seats: Ops.params.seats }); },
  devices: () => Devices.list(Ops.power),
  checkDevice: (id, on) => Devices.check(id, on),
  setDevice(id, on, who = 'Admin') { const c = Devices.set(id, on); if (!c.ok) return c; Ops.note(who, `${c.name}: ${on ? 'on' : 'off'}.`); Ops.changed(); return { ok: true, device: c.name, now: on ? 'on' : 'off', kwNow: Ops.devices().kwNow }; },
  power: 'grid',
  checkCut() { if (!Ops.scene || !Ops.stats) return { ok: false, reason: 'The rails are not running on this device.' }; return Ops.power === 'grid' ? { ok: true, levels: Ops.stats.levels.length, pods: Ops.stats.levels.reduce((t, l) => t + l.pods, 0) } : { ok: false, reason: 'The site is already on standby power.' }; },
  cutPower() { const c = Ops.checkCut(); if (!c.ok) return c; Ops.power = 'standby'; Ops.note('Energy agent', 'Grid power is gone. Sun, wind and the standby generator feed lights, lifts, sensors and pods.'); for (let l = 1; l <= c.levels; l++) Ops.setLevel({ level: l, movement: 'half', openToNewPods: false }, 'Edge computer'); return { ok: true, drill: true, power: 'standby', now: 'Every level is at half speed, takes no new pods and brings families to the way out.' }; },
  checkBack() { return Ops.power === 'standby' ? { ok: true, levels: Ops.stats.levels.length } : { ok: false, reason: 'Grid power is already on.' }; },
  restorePower(who = 'Admin') { const c = Ops.checkBack(); if (!c.ok) return c; Ops.power = 'grid'; for (let l = 1; l <= c.levels; l++) Ops.setLevel({ level: l, movement: 'run', openToNewPods: true }, who); return { ok: true, power: 'grid', now: 'Every level runs again.' }; },

  async raise(list, who = 'Safety') {
    if (!Ops.scene) return { ok: false, reason: 'Alarms need the 3D view, which this device could not start.' };
    if (Ops.alarms.filter(a => !a.sent).length + list.length > MAX_ALARMS) return { ok: false, reason: `Handle the open alarms first. The planner takes ${MAX_ALARMS} at a time.` };
    const got = list.map(([t, u]) => { const i = Ops.scene.press(t, u); return i && { ...i, type: t }; }).filter(Boolean); if (!got.length) return { ok: false, reason: 'That pod is boarding, already leaving or already has an alarm.' };
    Ops.alarms = [...Ops.alarms, ...got]; got.forEach(a => Ops.note(who, `${TYPES[a.type][0]} in pod ${a.pod}, level ${a.level}. Camera is on the wall.`)); Ops.plan = null;
    if (Ops.mode !== 'manual') { await Ops.makePlan(); if (Ops.mode === 'auto') Ops.runPlan('Auto planner'); }
    Ops.changed(); return { ok: true, alarms: got.map(a => ({ pod: a.pod, type: TYPES[a.type][0], level: a.level })) };
  },
  async makePlan() {
    const open = Ops.alarms.filter(a => !a.sent); if (!open.length) return { ok: false, reason: 'No alarm is waiting for a plan.' };
    const p = await post('/api/control/dispatch', { alarms: open.map(a => ({ pod: 0, type: a.type, eta: a.eta })) }, () => decide(open)); Ops.plan = { ...p, id: ++Ops.version, steps: p.steps.map((x, i) => ({ ...x, pod: open[i].pod })) }; Ops.changed(); return Ops.describePlan();
  },
  describePlan() { const p = Ops.plan; if (!p) return { ok: false, reason: 'There is no plan yet.' }; return { ok: true, planId: p.id, steps: p.steps.map(x => ({ pod: x.pod, alarm: TYPES[x.type][0], lift: LIFT_NAMES[x.lift], team: TEAM_NAMES[x.team], secondsUntilBothThere: x.seconds })), method: 'Compared every possible plan and took the best', plansCompared: p.options, running: !!p.sent }; },
  checkPlan(id) { if (!Ops.plan || Ops.plan.id !== id) return { ok: false, reason: 'That plan is out of date. Make a new plan first.' }; if (Ops.plan.sent) return { ok: false, reason: 'That plan is already running.' }; return Ops.describePlan(); },
  runPlan(who = 'Admin') {
    const p = Ops.plan; if (!p || p.sent) return { ok: false, reason: 'There is no waiting plan.' };
    p.steps.forEach(x => { Ops.scene.send(x.pod, x.lift); const a = Ops.alarms.find(q => q.pod === x.pod); if (a) a.sent = true; Ops.note(who, `Pod ${x.pod} goes to the ${LIFT_NAMES[x.lift]} lift. ${TEAM_NAMES[x.team]} meets it. Both there in about ${x.seconds} seconds.`); });
    Ops.plan = { ...p, sent: true }; Ops.changed(); return { ok: true, started: p.steps.length };
  },
};
// Phone alerts for a family's journey, from the security scan to the exit pod (src/journey.js).
Ops.journeys = createJourneys(Ops.queue, () => ({ levels: Ops.params?.levels || 2, seats: Ops.params?.seats || 4, freeViewSeconds: Ops.params ? Ops.capacity().free : 120 }));

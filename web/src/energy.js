// Energy for one day of pods: an estimate from simple physics and stated assumptions, not a measurement.
// Four ideas: rest levels nobody needs, fill the lowest level first, recover energy on the way down, use sun and wind first.
import { simulate } from './engine.js';
export const ENERGY = { podKg: 450, personKg: 65, roll: 0.01, loopM: 320, firstM: 3, stepM: 3.4, drive: 0.8, recover: 0.55, levelKw: 12, podKw: 0.08, sunHours: 4.5, panel: 0.8, sunShare: 0.7, wind: 0.25, safeKw: 0.35, gridCo2: 0.7 };
// Share of the day's visitors in each hour from 05:00 to 21:00. An assumed festival pattern.
const SHAPE = [3, 6, 8, 9, 9, 8, 7, 5, 3, 4, 5, 7, 8, 8, 5, 3, 2], SUM = SHAPE.reduce((a, b) => a + b, 0);
const r0 = Math.round;
// Average power of 1 kW of panels in each hour: a half sine from 06:00 to 18:00 that adds up to a day's full-sun hours.
const sunAt = h => { const f = x => Math.max(0, Math.sin((x + 0.5 - 6) / 12 * Math.PI)); let t = 0; for (let i = 6; i < 18; i++) t += f(i); return h < 6 || h >= 18 ? 0 : ENERGY.sunHours * ENERGY.panel * f(h) / t; };
export function planEnergy({ visitors, levels, seats = 4 }) {
  const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  if (!whole(visitors, 1000, 500000) || !whole(levels, 1, 6) || !whole(seats, 4, 6)) return { ok: false, reason: 'Give 1000 to 500000 visitors, 1 to 6 levels and 4 to 6 seats.' };
  const K = ENERGY, one = simulate({ people: 1000, levels: 1, seats }).galleryPerHour, sim = simulate({ people: visitors, levels, seats }), pods = sim.fleet / levels, fixed = K.levelKw + K.podKw * pods, perPod = seats * 0.92, full = K.podKg + perPod * K.personKg, g = 9.81;
  const up = l => K.firstM + K.stepM * l, roll = full * g * K.roll * K.loopM / K.drive, climb = h => full * g * h / K.drive, back = h => full * g * h * K.recover, kwh = j => j / 3.6e6;
  const hours = SHAPE.map((w, i) => {
    const people = visitors * w / SUM, need = Math.min(levels, Math.max(1, Math.ceil(people / one))), trips = people / perPod, avg = n => Array.from({ length: n }, (_, l) => l).reduce((t, l) => t + up(l), 0) / n;
    // lowest levels first: each open level takes up to its hourly limit
    let left = people, move = 0; for (let l = 0; l < need; l++) { const p = l === need - 1 ? left : Math.min(left, one); move += p / perPod * (roll + climb(up(l)) - back(up(l))); left -= p; }
    return { hour: 5 + i, people: r0(people), levelsNeeded: need, before: levels * fixed + kwh(trips * (roll + climb(avg(levels)))), after: need * fixed + kwh(move) };
  });
  const sum = (k, f = () => true) => hours.filter(f).reduce((t, h) => t + h[k], 0), before = sum('before'), after = sum('after'), late = visitors > levels * one * 16.5;
  const sunKw = after * K.sunShare / K.sunHours / K.panel, windKw = after * (1 - K.sunShare) / 24; // wind as average output
  const supply = hours.map(h => { const sun = sunKw * sunAt(h.hour), green = sun + windKw, use = h.after; return { hour: h.hour, use, sun: Math.min(use, sun), wind: Math.min(Math.max(0, use - sun), windKw), grid: Math.max(0, use - green), spare: Math.max(0, green - use) }; });
  const total = k => supply.reduce((t, h) => t + h[k], 0), fromGrid = total('grid'), spare = total('spare');
  const busiest = [...hours].sort((a, b) => b.people - a.people).slice(0, 6).map(h => h.hour).sort((a, b) => a - b), rush = sum('after', h => busiest.includes(h.hour));
  return { ok: true, estimate: 'From simple physics and assumed values. Not a measurement of any real system.', visitors, railLevels: levels, kwhAllLevelsAllDay: r0(before), kwhManaged: r0(after), savedKwh: r0(before - after), savedPercent: r0((1 - after / before) * 100), wattHoursPerVisitor: r0(after / visitors * 1000),
    solarKw: r0(after * K.sunShare / K.sunHours / K.panel), windKw: r0(after * (1 - K.sunShare) / 24 / K.wind), sunAndWindShare: `${r0(K.sunShare * 100)}% sun and ${r0(100 - K.sunShare * 100)}% wind over the day`, rushHours: { hours: busiest.map(h => `${String(h).padStart(2, '0')}:00`), shareOfElectricity: `${r0(rush / after * 100)}%`, shareFromSunAndWindThen: `${r0(100 - supply.filter(x => busiest.includes(x.hour)).reduce((t, x) => t + x.grid, 0) / rush * 100)}%` }, coveredBySunAndWind: `${r0((1 - fromGrid / after) * 100)}%`, fromGridKwh: r0(fromGrid), spareToGridKwh: r0(spare),
    co2KgPerDay: { allLevelsOnGridPower: r0(before * K.gridCo2), planOnGridPower: r0(after * K.gridCo2), planOnSunAndWind: r0(fromGrid * K.gridCo2), saved: r0((before - fromGrid) * K.gridCo2), note: `Assumes ${K.gridCo2} kg of CO2 for each kWh from the grid. It counts running the site, not making the panels and turbines. Spare power sent to the grid is not counted as a saving.` },
    levelsByHour: hours.map(h => ({ hour: `${String(h.hour).padStart(2, '0')}:00`, levelsNeeded: h.levelsNeeded })), ideas: ['Rest levels nobody needs', 'Fill the lowest level first', 'Recover braking energy on the way down', 'Use sun and wind first', 'Move flexible work, such as pumping water and washing pods, to the sunny hours'], ...(late ? { warning: 'This build cannot serve so many visitors in one day.' } : {}), hours, supply };
}
// The grid fails at a given hour. What still runs, on what, and for how long?
export function planPowerCut({ visitors, levels, seats = 4, hour }) {
  const e = planEnergy({ visitors, levels, seats }); if (!e.ok) return e; if (!Number.isInteger(hour) || hour < 5 || hour > 21) return { ok: false, reason: 'Give an hour from 5 to 21, when the site is open.' };
  const K = ENERGY, out = Math.ceil(K.loopM / 0.5 / 60) + 1, sim = simulate({ people: visitors, levels, seats }), now = e.hours[hour - 5], sun = e.solarKw * sunAt(hour), wind = e.windKw * K.wind;
  const safe = levels * K.levelKw * K.safeKw + sim.fleet * K.podKw, green = sun + wind;
  return { ok: true, estimate: e.estimate, hour: `${String(hour).padStart(2, '0')}:00`, peopleArrivingThatHour: now.people, sunKw: r0(sun), windKw: r0(wind), safeModeKw: r0(safe), standbyGeneratorKwNeeded: r0(Math.max(0, safe - green)), sunAndWindAreEnough: green >= safe, minutesToBringEveryPodOut: out,
    steps: [
      { when: 'At once', who: 'Pod brakes', does: 'Springs close the brakes. No pod rolls back on the climb.' },
      { when: 'Within a second', who: 'Edge computer on each level', does: 'Keeps running on its own backup supply and needs no internet. It stops new pods.' },
      { when: 'Within 10 seconds', who: 'Sun, wind and standby generator', does: 'Feed lights, lifts, sensors, speakers and pods. Shops and screens stay off.' },
      { when: `Within ${out} minutes`, who: 'Safety agent and staff', does: 'Pods go to the way out at half speed. A person approves each restart.' },
      { when: 'Meanwhile', who: 'Virtual queue and bus desk agents', does: 'Hold new arrivals at home and at the bus stop, and move passes to later pods.' }] };
}
// Electricity in use at this moment, from the crowd and the levels that are open.
export function usageNow({ perHour, open, levels, seats = 4 }) {
  const K = ENERGY, g = 9.81, perPod = seats * 0.92, full = K.podKg + perPod * K.personKg, h = Array.from({ length: open }, (_, l) => K.firstM + K.stepM * l).reduce((a, b) => a + b, 0) / open, trip = full * g * (K.roll * K.loopM / K.drive + h / K.drive - h * K.recover), pods = simulate({ people: 1000, levels, seats }).fleet / levels;
  return r0(open * (K.levelKw + K.podKw * pods) + perHour / perPod * trip / 3.6e6);
}

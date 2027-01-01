// Devices on the site, in groups. An admin or an agent can switch them, but nobody can switch off what keeps people safe.
export const DEVICES = [
  { id: 'pod_brakes', name: 'Pod brakes', where: 'every pod', kw: 0, safety: true },
  { id: 'edge_computers', name: 'Edge computers', where: 'every level', kw: 1.2, safety: true },
  { id: 'exit_lifts', name: 'Quick-exit lifts', where: 'every level', kw: 6, safety: true },
  { id: 'emergency_lights', name: 'Emergency lights', where: 'whole site', kw: 1.5, safety: true },
  { id: 'cabin_cameras', name: 'Cabin cameras', where: 'every pod', kw: 1.8, safety: true },
  { id: 'gate_scanners', name: 'Pass scanners', where: 'entrances', kw: 0.8 },
  { id: 'gallery_lights', name: 'Gallery lights', where: 'gallery', kw: 7 },
  { id: 'fans', name: 'Fans and fresh air', where: 'gallery and entrances', kw: 9 },
  { id: 'water_carts', name: 'Water carts', where: 'east rail', kw: 2.5 },
  { id: 'info_screens', name: 'Information screens', where: 'entrances', kw: 3 },
  { id: 'shop_power', name: 'Shop and food counter', where: 'way out', kw: 8 },
  { id: 'water_pumps', name: 'Water pumps', where: 'south-west', kw: 11 },
];
const byId = id => DEVICES.find(d => d.id === id);
// In a power cut these wait for the grid. The tanks are full, so people still get water, air and light.
const WAITS = ['info_screens', 'shop_power', 'water_pumps'];
export const Devices = {
  want: Object.fromEntries(DEVICES.map(d => [d.id, true])),
  running(id, power) { return Devices.want[id] && !(power === 'standby' && WAITS.includes(id)); },
  list(power = 'grid') { const devices = DEVICES.map(d => ({ id: d.id, name: d.name, where: d.where, running: Devices.running(d.id, power), kw: d.kw, canSwitchOff: !d.safety, ...(Devices.want[d.id] && !Devices.running(d.id, power) ? { waiting: 'for grid power' } : {}) })); return { ok: true, simulated: true, power, kwNow: Math.round(devices.reduce((t, d) => t + (d.running ? d.kw : 0), 0) * 10) / 10, devices }; },
  check(id, on) { const d = byId(id); if (!d) return { ok: false, reason: 'There is no such device.' }; if (!on && d.safety) return { ok: false, reason: `${d.name} keep people safe, so nobody can switch them off here.` }; if (Devices.want[id] === on) return { ok: false, reason: `${d.name}: already ${on ? 'on' : 'off'}.` }; return { ok: true, name: d.name, where: d.where, kw: d.kw }; },
  set(id, on) { const c = Devices.check(id, on); if (c.ok) Devices.want[id] = on; return c; },
};

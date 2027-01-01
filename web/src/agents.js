// Agent team. Rules decide; nothing here is a language model. Low-risk steps run at once,
// anything that changes capacity waits for a named human in the control room.
import { simulate } from './engine.js';
const f = n => Math.round(n).toLocaleString('en-US');
export const AGENTS = [
  ['Flow', 'forecasts the queue and spots surges'], ['Boarding', 'opens entrances and fills empty seats'], ['Rail', 'keeps pods apart, closes and reopens levels'],
  ['Security', 'reads the first check and sends doubtful pods to the re-check yard'], ['Safety', 'pulls pods out and calls the medical team'], ['Staff', 'moves people to where they are needed'], ['Events', 'protects closing times and ceremonies'], ['Coordinator', 'settles conflicts and asks the human'],
];
export function respond(event, p, info = {}) {
  const r = simulate(p), log = [], ask = []; const say = (who, text) => log.push({ who, text });
  if (event === 'surge') {
    const extra = 5000, mins = extra / r.galleryPerHour * 60;
    say('Flow', `${f(extra)} extra visitors at the gates. At ${f(r.galleryPerHour)} an hour that adds ${Math.ceil(mins)} minutes to the queue.`);
    say('Boarding', p.gates < 30 ? 'Spare entrances are ready. Single riders are filling empty seats.' : 'All 30 entrances are already open. Single riders are filling empty seats.');
    if (p.levels < 6 || p.gates < 30) { const next = { levels: Math.min(6, p.levels + 1), gates: Math.min(30, p.gates + 5) }, n = simulate({ ...p, ...next }); say('Coordinator', `Opening level ${next.levels} with ${next.gates} entrances clears it in ${Math.ceil(extra / n.galleryPerHour * 60)} minutes. Needs a person to approve.`); ask.push({ text: `Open level ${next.levels} and ${next.gates} entrances?`, set: next }); }
    else say('Coordinator', 'The build is at full size. Later booking slots are being offered to people who have not left home.');
    say('Staff', 'Two hosts move from the way out to the entrances.');
  }
  if (event === 'unwell') {
    say('Safety', info.pod ? `Pod ${info.pod} on level ${info.level} asked for help. The ${info.lift} lift gets it to the ground in about ${info.seconds} seconds.` : 'No pod is in the gallery right now.');
    say('Rail', 'Its bay is held. Every other pod keeps moving.'); say('Staff', 'Medical team is walking to the lift. A family rebooking is ready at no charge.');
  }
  if (event === 'stand') {
    say('Safety', info.pod ? `Seat and posture sensors in pod ${info.pod} show someone standing. Level ${info.level} is braking gently, all pods together.` : 'No pod is on the climb right now.');
    say('Rail', 'Stopping distance at 1 m/s is 0.55 m and the clear gap is 1.1 m, so no pod can touch the next.'); say('Boarding', 'Voice message in the family\'s language: "Please sit down and close your belt. We will move when everyone is seated."'); say('Staff', 'A steward walks along the side path to the pod.');
    if (info.pod) ask.push({ text: 'Steward: is everyone seated and belted?', seated: true });
  }
  if (event === 'accounts') {
    say('Accounts', info.ok ? `${info.rows} sales checked. Every record links to the one before it, and the total is ₹${f(info.total)}.` : `Record ${info.bad} has been changed after it was written. The day cannot be closed.`);
    say('Coordinator', info.ok ? 'Two people sign the day: one from the site office, one outside auditor.' : 'Site office and auditor are both alerted. Nobody can switch this alert off alone.');
    ask.push(info.ok ? { text: 'Auditor: publish today\'s accounts?', publish: true } : { text: 'Auditor: open an investigation?', investigate: true });
  }
  if (event === 'screen') {
    say('Security', info.pod ? `First check is unsure about pod ${info.pod}. It drops below the plaza and reaches the re-check yard in about ${info.seconds} seconds, before it can climb.` : 'No pod is near the first check right now.');
    say('Rail', 'The siding points are set for that pod only. The pods behind keep their spacing.'); say('Staff', 'Two trained officers are at the yard. The family is told politely that this is a routine second look.');
    say('Coordinator', 'Only a security officer can clear or hold the pod. Software never decides that a person is a threat.'); ask.push({ text: 'Security officer: belongings checked and clear?', clear: true });
  }
  if (event === 'fault') {
    const l = p.levels; say('Rail', `Fault on level ${l}. No new pods go there and the pods on it finish their visit and leave.`);
    say('Flow', l > 1 ? `Capacity falls from ${f(r.galleryPerHour)} to ${f(r.galleryPerHour * (l - 1) / l)} an hour.` : 'This is the only level, so visits stop. Waiting visitors are told now.');
    say('Coordinator', 'Only a rail technician can clear the level.'); ask.push({ text: `Technician: is level ${l} safe to reopen?`, reopen: l - 1 });
  }
  if (event === 'ceremony') {
    say('Events', 'Closing for a ceremony. No new pod leaves an entrance. Pods already in the gallery finish their time.');
    say('Flow', `A 30-minute pause holds back about ${f(r.galleryPerHour / 2)} visits. Booked slots already allow for it.`); say('Coordinator', 'Only the event host ends the pause.'); ask.push({ text: 'Event host: is the ceremony over?', release: true });
  }
  if (event === 'offline') {
    say('Rail', 'Central link lost. Each level keeps its own spacing, doors and stops on its local edge computer.');
    say('Boarding', 'Entrances check signed QR tickets offline and store the scans.'); say('Coordinator', 'No new levels or price changes until the link is back. Safety does not depend on the link.'); ask.push({ text: 'Control room: restore the central link?', online: true });
  }
  return { log, ask };
}

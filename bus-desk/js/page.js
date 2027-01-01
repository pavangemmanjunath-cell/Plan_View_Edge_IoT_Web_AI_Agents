import { Desk, arrivals, clock } from './timetable.js';
const $ = q => document.querySelector(q), n = v => v.toLocaleString('en-IN');
function draw() {
  const a = arrivals(Desk.groups), cap = Desk.limit || Number($('#cap').value) || 4000, r = Desk.report(Desk.groups).busiestHour, top = 4200;
  $('#head').textContent = r.peopleArriving > cap ? `${n(r.peopleArriving)} people arrive in the hour from ${r.from}. The site can serve ${n(cap)}.` : `No hour brings more than ${n(r.peopleArriving)} people. The site can serve ${n(cap)}.`;
  $('#chart').innerHTML = a.map((s, i) => `<i class="${s.people > cap / 2 ? 'over' : ''}" style="height:${Math.min(100, s.people / top * 100)}%" title="${clock(s.at)}: ${s.buses} buses, ${n(s.people)} people">${i % 4 ? '' : `<span>${clock(s.at)}</span>`}</i>`).join('') + `<b style="bottom:${Math.min(98, cap / 2 / top * 100)}%">${n(Math.round(cap / 2))} in half an hour</b>`;
  $('#chart').setAttribute('aria-label', a.filter(s => s.buses).map(s => `${clock(s.at)}: ${s.people} people`).join(', '));
}
$('#f').addEventListener('submit', e => { e.preventDefault(); const r = Desk.apply(Math.round(Number($('#cap').value))); $('#msg').textContent = r.ok ? `${r.busesHeld} buses are held for ${r.averageHoldMinutes} minutes on average, at most ${r.longestHoldMinutes}.` : r.reason; });
$('#cap').addEventListener('input', () => { if (!Desk.limit) draw(); });
$('#reset').addEventListener('click', () => { Desk.reset(); $('#msg').textContent = 'This is the planned timetable.'; });
Desk.subs.add(() => { if (Desk.limit) $('#cap').value = Desk.limit; draw(); }); draw();

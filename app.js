import { extract, byPerson, recap, nudge } from './lib/core.js';
import { makeStore, download, esc, uid } from './lib/store.js';
import { toCSV } from './lib/csv.js';
import { today } from './lib/dates.js';
const $ = s => document.querySelector(s);
const store = makeStore('meetingledger.v1', { items: [], meetings: [], me: '' });
let S = store.load(), draft = [];
const save = () => { store.save(S); render(); };
$('#date').value = today();
const row = (c, i, mode) => `<tr class="${c.done ? 'done' : ''}">${mode === 'ledger' ? `<td><input type="checkbox" data-done="${c.id}" ${c.done ? 'checked' : ''} style="width:auto"></td>` : ''}
  <td><input data-${mode}="${mode === 'rev' ? i : c.id}" data-k="owner" value="${esc(c.owner)}"></td><td style="width:50%"><input data-${mode}="${mode === 'rev' ? i : c.id}" data-k="task" value="${esc(c.task)}"></td>
  <td><input type="date" data-${mode}="${mode === 'rev' ? i : c.id}" data-k="due" value="${c.due || ''}"></td>${mode === 'ledger' ? `<td class="muted">${esc(c.meeting || '')}</td>` : `<td class="muted" title="${esc(c.text)}">line ${c.line}</td>`}<td><button class="small" data-${mode}del="${mode === 'rev' ? i : c.id}">×</button></td></tr>`;
function render() {
  const t = today(), open = S.items.filter(c => !c.done), od = open.filter(c => c.due && c.due < t);
  $('#stats').innerHTML = [['Open commitments', open.length], ['Overdue', od.length], ['Due this week', open.filter(c => c.due && c.due >= t && c.due <= new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10)).length], ['Meetings logged', S.meetings.length]].map(([k, v]) => `<div class="card stat"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
  $('#revList').innerHTML = draft.length ? `<table><tr><th>Owner</th><th>Task</th><th>Due</th><th>Source</th><th></th></tr>${draft.map((c, i) => row(c, i, 'rev')).join('')}</table>` : '<div class="empty">No commitments found. Add them by hand below.</div>';
  const owners = [...new Set(S.items.map(c => c.owner))].sort(), fo = $('#fOwner').value;
  $('#fOwner').innerHTML = `<option value="">Everyone</option>${owners.map(o => `<option ${o === fo ? 'selected' : ''}>${esc(o)}</option>`).join('')}`;
  const st = $('#fState').value, list = S.items.filter(c => (!fo || c.owner === fo) && (st === 'all' || (!c.done && (st === 'open' || (c.due && c.due < t))))).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  $('#ledList').innerHTML = list.length ? `<table><tr><th></th><th>Owner</th><th>Task</th><th>Due</th><th>Meeting</th><th></th></tr>${list.map(c => row(c, 0, 'ledger')).join('')}</table>` : '<div class="empty">Nothing here.</div>';
  $('#people').innerHTML = byPerson(S.items, t).map(g => `<div class="card" style="margin-bottom:10px"><div class="row"><strong class="auto">${esc(g.owner)}</strong><span class="auto muted">${g.open} open${g.overdue ? `, <span class="pill bad">${g.overdue} overdue</span>` : ''}</span><span></span>${g.open ? `<button class="auto small" data-nudge="${esc(g.owner)}">Copy nudge</button>` : ''}</div><ul>${g.list.filter(c => !c.done).map(c => `<li>${esc(c.task)}${c.due ? ` <span class="muted">· ${c.due}</span>` : ''}</li>`).join('')}</ul></div>`).join('') || '<div class="card empty">No people yet.</div>';
  $('#me').value = S.me || '';
}
$('#extract').onclick = () => { draft = extract($('#notes').value, $('#date').value || today()); $('#review').classList.remove('hide'); render(); };
$('#sample').onclick = async () => { $('#notes').value = await (await fetch('samples/notes.txt')).text(); $('#title').value = 'Weekly ops sync'; $('#extract').click(); };
$('#addRow').onclick = () => { draft.push({ owner: '', task: '', due: null, line: 0, text: '' }); render(); };
$('#copyRecap').onclick = () => navigator.clipboard?.writeText(recap({ title: $('#title').value, date: $('#date').value }, draft));
$('#save').onclick = () => { const mt = $('#title').value || 'Meeting ' + $('#date').value; S.meetings.push({ id: uid(), title: mt, date: $('#date').value, notes: $('#notes').value }); S.items.push(...draft.filter(c => c.task).map(c => ({ ...c, id: uid(), meeting: mt, meetingDate: $('#date').value, done: false }))); draft = []; $('#notes').value = ''; $('#review').classList.add('hide'); save(); document.querySelector('[data-t=ledger]').click(); };
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.rev !== undefined) { draft[+d.rev][d.k] = e.target.value || (d.k === 'due' ? null : ''); }
  if (d.ledger) { const c = S.items.find(x => x.id === d.ledger); c[d.k] = e.target.value || (d.k === 'due' ? null : ''); save(); }
  if (d.done) { const c = S.items.find(x => x.id === d.done); c.done = e.target.checked; c.doneOn = c.done ? today() : null; save(); }
  if (e.target.id === 'fOwner' || e.target.id === 'fState') render();
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.t) { document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); ['add', 'ledger', 'people', 'data'].forEach(s => $('#' + s).classList.toggle('hide', s !== d.t)); render(); }
  if (d.revdel !== undefined) { draft.splice(+d.revdel, 1); render(); }
  if (d.ledgerdel) { S.items = S.items.filter(c => c.id !== d.ledgerdel); save(); }
  if (d.nudge) { navigator.clipboard?.writeText(nudge(d.nudge, S.items, today(), S.me)); b.textContent = 'Copied'; }
});
$('#saveMe').onclick = () => { S.me = $('#me').value; save(); };
$('#csv').onclick = () => download('commitments.csv', toCSV(S.items, ['owner', 'task', 'due', 'done', 'doneOn', 'meeting', 'meetingDate']), 'text/csv');
$('#json').onclick = () => download('meetingledger-backup.json', JSON.stringify(S, null, 2), 'application/json');
$('#restore').onchange = async e => { try { const v = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(v.items)) throw 0; S = v; save(); } catch { alert('Not a MeetingLedger backup.'); } };
$('#wipe').onclick = () => { if (confirm('Delete everything?')) { S = { items: [], meetings: [], me: S.me }; save(); } };
render();

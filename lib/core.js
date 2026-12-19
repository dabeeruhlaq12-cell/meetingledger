// MeetingLedger: find "who promised what by when" in notes or transcripts.
import { addDays, toDay, fromDay, isISO } from './dates.js';

const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const dow = d => new Date(toDay(d) * 864e5).getUTCDay();
const lastOfMonth = d => { const [y, m] = d.split('-').map(Number); return fromDay(Date.UTC(y, m, 0) / 864e5); };

/** Resolve a due-date phrase relative to the meeting date. Returns {date, phrase} or null. */
export function parseDue(text, meeting) {
  const t = text.toLowerCase(); let m;
  if ((m = t.match(/\b(\d{4}-\d{2}-\d{2})\b/)) && isISO(m[1])) return { date: m[1], phrase: m[1] };
  if (/\b(eod|end of (the )?day|today|tonight)\b/.test(t)) return { date: meeting, phrase: 'today' };
  if (/\btomorrow\b/.test(t)) return { date: addDays(meeting, 1), phrase: 'tomorrow' };
  if ((m = t.match(/\b(?:end of|by)\s+(?:the\s+)?(?:this\s+)?(week|eow)\b|\beow\b/))) { const d = dow(meeting); return { date: addDays(meeting, (5 - d + 7) % 7), phrase: 'end of week' }; }
  if (/\bnext week\b/.test(t)) { const d = dow(meeting); return { date: addDays(meeting, ((5 - d + 7) % 7) + 7), phrase: 'next week' }; }
  if (/\b(end of (the )?month|eom|month[- ]end)\b/.test(t)) return { date: lastOfMonth(meeting), phrase: 'end of month' };
  if ((m = t.match(/\bin\s+(\d+|a|one|two|three)\s+(day|week|month)s?\b/))) { const n = { a: 1, one: 1, two: 2, three: 3 }[m[1]] ?? +m[1]; return { date: addDays(meeting, n * { day: 1, week: 7, month: 30 }[m[2]]), phrase: m[0] }; }
  if ((m = t.match(/\b(next\s+)?(mon|tues|wednes|thurs|fri|satur|sun)(day)?\b/))) {
    const target = WD.findIndex(w => w.startsWith(m[2])); let k = (target - dow(meeting) + 7) % 7; if (k === 0) k = 7; if (m[1]) k += k < 7 ? 7 : 0;
    return { date: addDays(meeting, k), phrase: m[0] };
  }
  if ((m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/))) {
    const day = +(m[1] || m[4]), mon = MON.indexOf(m[2] || m[3]) + 1; let y = +meeting.slice(0, 4);
    let d = `${y}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`; if (isISO(d) && d < meeting) d = `${y + 1}${d.slice(4)}`;
    if (isISO(d)) return { date: d, phrase: m[0] };
  }
  if ((m = t.match(/\bby\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/))) {
    let [y, mo] = meeting.split('-').map(Number); if (+m[1] < +meeting.slice(8)) { mo++; if (mo > 12) { mo = 1; y++; } }
    const d = `${y}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`; if (isISO(d)) return { date: d, phrase: m[0] };
  }
  return null;
}

const NAME = "([A-Z][a-zA-Z'’-]+(?:\\s[A-Z][a-zA-Z'’-]+)?)";
const PATTERNS = [
  // explicit action-item markers
  { re: new RegExp(`^\\s*(?:[-*•]\\s*)?(?:\\[ \\]\\s*|action(?:\\s+item)?s?\\s*[:\\-]\\s*|ai\\s*[:\\-]\\s*|todo\\s*[:\\-]\\s*)(?:@?${NAME}\\s*(?:[:\\-–]|to|will)\\s+)?(.+)$`, 'i'), owner: 1, task: 2 },
  { re: new RegExp(`^\\s*(?:[-*•]\\s*)?@${NAME}\\s*[:\\-–]?\\s*(.+)$`), owner: 1, task: 2 },
  // "Ravi will send the deck", "Ravi to send the deck", "Ravi is going to send"
  { re: new RegExp(`\\b${NAME}\\s+(?:will|shall|is going to|agreed to|to|needs to|has to|promised to|owns)\\s+(?!be\\b|have\\b)(.+)$`), owner: 1, task: 2 },
];
const FIRST_PERSON = /\b(?:i'll|i will|i'm going to|i am going to|i can|let me|i'll take|i shall)\s+(.+)$/i;
const WE = /\b(?:we'll|we will|we need to|we should|let's)\s+(.+)$/i;
const NOT_NAMES = new Set(['I', 'We', 'You', 'They', 'It', 'This', 'That', 'The', 'Then', 'There', 'He', 'She', 'Next', 'Action', 'Todo', 'Also', 'And', 'But', 'So', 'If', 'When', 'Meeting', 'Notes', 'Attendees', 'Agenda', 'Decision', 'Decisions']);

function cleanTask(s) { return s.replace(/\s+(?:by|before|on|due)\s+(?:the\s+)?(?:eod|end of (?:the )?(?:day|week|month)|eow|eom|tomorrow|today|tonight|next week|(?:next\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?(?:\s+\w+)?|\w+\s+\d{1,2}(?:st|nd|rd|th)?)\b.*$/i, '').replace(/[.;,!]+$/, '').trim(); }

/**
 * Extract commitments. Lines like "Name: text" are treated as transcript turns,
 * so "I'll …" belongs to the speaker. Returns [{owner, task, due, phrase, line, text}].
 */
export function extract(notes, meeting) {
  const out = []; const lines = String(notes).replace(/\r/g, '').split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trim(); if (!line || /^(attendees|agenda|date)\s*:/i.test(line)) return;
    const turn = line.match(/^(?:\[?[\d:]+\]?\s*)?([A-Z][a-zA-Z'’-]+(?:\s[A-Z][a-zA-Z'’-]+)?)\s*:\s+(.+)$/);
    const speaker = turn && !NOT_NAMES.has(turn[1]) && !/^action/i.test(turn[1]) ? turn[1] : null;
    const body = speaker ? turn[2] : line;
    for (const sent of body.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
      let owner = null, task = null, m;
      for (const p of PATTERNS) { if ((m = sent.match(p.re))) { const o = m[p.owner]; if (o && NOT_NAMES.has(o.split(' ')[0])) continue; owner = o || null; task = m[p.task]; break; } }
      if (!task && (m = sent.match(FIRST_PERSON)) && speaker) { owner = speaker; task = m[1]; }
      if (!task && (m = sent.match(WE)) && /\b(by|before|due|tomorrow|next|end of|eod|eow)\b/i.test(sent)) { owner = 'Team'; task = m[1]; }
      if (!task) continue;
      if (/^(think|see|wait|hope|maybe|probably)\b/i.test(task)) continue;
      const due = parseDue(sent, meeting); let t = cleanTask(task.split(/,?\s+but\s+/i)[0]);
      if (due?.phrase) t = t.replace(new RegExp('\\s+(?:by|on|before|in|due)?\\s*' + due.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'i'), '').trim();
      if (t.length < 4) continue;
      out.push({ owner: owner || 'Unassigned', task: t.charAt(0).toUpperCase() + t.slice(1), due: due?.date || null, phrase: due?.phrase || null, line: i + 1, text: line });
    }
  });
  const seen = new Set(); return out.filter(c => { const k = (c.owner + c.task).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

export function byPerson(items, today) {
  const m = new Map();
  for (const c of items) { if (!m.has(c.owner)) m.set(c.owner, []); m.get(c.owner).push(c); }
  return [...m].map(([owner, list]) => ({ owner, open: list.filter(c => !c.done).length, overdue: list.filter(c => !c.done && c.due && c.due < today).length, list: list.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')) })).sort((a, b) => b.overdue - a.overdue || b.open - a.open);
}

export function recap(meeting, items) {
  const L = [`Recap: ${meeting.title || 'Meeting'} (${meeting.date})`, '', 'Action items:'];
  for (const g of byPerson(items, meeting.date)) { L.push(`${g.owner}:`); for (const c of g.list) L.push(`  - ${c.task}${c.due ? ` (by ${c.due})` : ''}${c.done ? ' ✓' : ''}`); }
  L.push('', 'Reply if anything here is wrong or missing.'); return L.join('\n');
}

export function nudge(owner, items, today, sender = '') {
  const open = items.filter(c => c.owner === owner && !c.done);
  const fmt = c => `- ${c.task}${c.due ? ` (${c.due < today ? 'was due ' : 'due '}${c.due})` : ''}`;
  return `Hi ${owner.split(' ')[0]},\n\nQuick check-in on what you picked up in our meetings:\n${open.map(fmt).join('\n')}\n\nAny blockers I can help with?${sender ? '\n\n' + sender : ''}`;
}

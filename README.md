# MeetingLedger

**Every promise made in a meeting, tracked until it's done.** Paste meeting notes or a transcript. MeetingLedger pulls out who committed to what and by when, lets you check them, and keeps a running ledger across all your meetings, with per-person nudges.

## What it understands

- **Transcripts.** In `Name: text` turns from Zoom, Meet, Teams, Otter and similar, "I'll send it Friday" is assigned to the speaker.
- **Notes.** `Ravi will…`, `Ravi to…`, `@Ravi …`, `Action: Ravi - …`, `AI: …`, `TODO:`, `- [ ] Ravi: …`
- **Team items.** "We need to finalise the budget by end of month" becomes owner *Team*.
- **Due dates relative to the meeting date.** today/EOD, tomorrow, by Friday, next Tuesday, end of week, next week, end of month, in 2 weeks, by the 5th, Jan 4, 20 March, and ISO dates.
- **Skips opinions** ("I think costs will go up") and questions.

## Then

- **Review.** Edit owner, task or due date before saving. Copy a recap to send to attendees.
- **Ledger.** Filter by person and by open or overdue. Tick items done.
- **People.** Open and overdue counts per person, plus a one-click **nudge** message listing what they owe.
- CSV export and JSON backup. All data stays in your browser.

## Run it

```bash
git clone https://github.com/dabeeruhlaq12-cell/meetingledger && cd meetingledger
python3 -m http.server 8000   # open http://localhost:8000 → "Try sample notes"
npm test
```

## Licence

Source-available. All rights reserved. See [LICENSE](LICENSE).

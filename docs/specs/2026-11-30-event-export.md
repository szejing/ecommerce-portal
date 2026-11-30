# Event CSV export

Agreed in the event-export chat on 2026-11-30.

- Offer export on desktop and mobile from the Events listing.
- Open a separate modal; do not inherit listing search, status, or pagination.
- Optional event start-date bounds, inclusive in each event's timezone. Blank bounds are unrestricted.
- Status defaults to All; support draft, published, and cancelled.
- Sort by event start, newest first by default, with oldest first available.
- Export every matching event, one row per Event, without ticket or participant rows.
- CSV columns, in order: Name, Status, Start, End, Timezone, Venue, Sales Start, Sales End.
- Dates use `yyyy-MM-dd HH:mm:ss` in each event's timezone. Missing values are blank.
- Reject reversed date bounds. Show no matches without downloading an empty file.
- Preserve the modal for retries after errors; close after a successful download.

The existing Event glossary term remains unchanged. No new architectural decision is needed.

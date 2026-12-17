# 4. Past seasons Tracker does not serve

- Status: accepted
- Date: 2026-12-17

## Context

On a first sync the bookmarklet asks Tracker for every past season the database lacks, one request every 300 ms. On the live site, the oldest seasons answer with an empty list, but a run of later past seasons fails in the browser with a network error, every time and on repeated syncs, while the profile, history and match requests of the same sync succeed. Those seasons hold data for the player (the all-time peak names one of them), so Tracker withholds them from the page rather than having nothing to show.

Before this decision, every sync asked for those seasons again and warned that they could not be read, so the warning banner never cleared and each sync sent a burst of requests that could not succeed.

## Decision

A past season that fails is treated as one Tracker does not serve:

- `/sync/plan` leaves out a season whose latest failure is less than 7 days old (`seasonsToAsk` in `src/core/sync/seasons.ts`). After that it is asked for once more, so a season Tracker starts serving again is picked up within a week.
- A sync warns about a failed season only the first time it fails. A season that failed at an earlier sync is not warned about again (`syncWarnings` in `src/core/sync/health.ts`, with the requests that failed at earlier syncs).
- Nothing tries to get round the failure: no other address, no other client, no faster retry.

## Consequences

- The seasons panel and the career arc show only the seasons Tracker serves. The current season and Tracker's daily history are unaffected.
- A sync sends no season requests in the six days after a failure, and few after that.
- A season that fails for a passing reason (a dropped connection) also waits a week. Its data is still there at the next try.

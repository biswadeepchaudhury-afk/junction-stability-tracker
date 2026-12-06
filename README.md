# Junction Stability Tracker (public snapshot)

A static, read-only snapshot of serviceability, order-stage timings, rosters and attendance for the live Junction stores, with data up to 5 Dec 2026.

This public copy has been anonymised:

- Staff names and employee IDs are replaced by codes (`Staff 0001`, `Staff 0002`, …).
- Gender has been removed.
- Internal data-source details have been removed.

Store-level figures are unchanged.

## Run locally

Any static file server works, for example:

```
python3 -m http.server -d .
```

Then open http://localhost:8000.

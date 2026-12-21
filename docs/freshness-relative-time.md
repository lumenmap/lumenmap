# Freshness relative time labels

The dashboard freshness indicator shows a compact relative label
(`12m ago`) beside the data-source line so staleness is easy to scan.
Absolute UTC remains available on hover/focus (`title`) and in
screen-reader text.

## Visible vs accessible time

| Surface | Content |
| --- | --- |
| Visible label | Compact relative phrase (`<1m ago`, `12m ago`, `3h 5m ago`, `2d ago`) |
| Tooltip (`title`) | Absolute UTC, e.g. `Data through 2026-06-15 11:48 UTC` |
| Screen readers | Both the relative label and the absolute UTC timestamp |

Relative labels use UTC-based elapsed time. The UI does not convert
timestamps into the viewer's local timezone.

## Update cadence

Relative labels recompute on a bounded interval of 30 seconds
(`RELATIVE_TIME_UPDATE_MS`). The visible span uses `tabular-nums`,
`whitespace-nowrap`, and a reserved minimum width so minute ticks do not
shift surrounding layout.

Server render and the first client paint show the absolute UTC timestamp
only. Relative labels appear after mount, once a client clock is
available. That split avoids hydration mismatches on SSR paths.

## Mobile truncation

These rules apply below the Tailwind `sm` breakpoint (640px) and whenever
the header row is narrower than the full freshness sentence:

1. The relative label stays fully visible (`shrink-0`, `whitespace-nowrap`).
   Compact units keep it short enough for a phone header.
2. The data-source prefix truncates with an ellipsis (`min-w-0 truncate`)
   rather than wrapping the relative label onto a second line.
3. Absolute UTC is not inlined on narrow viewports. It stays in the
   tooltip and in the screen-reader text, because hover tooltips are
   unreliable on touch devices.
4. The `cached` chip, when present, stays beside the truncated prefix and
   does not replace the relative label.

On `sm` and wider, the source prefix and relative label sit on one line
without truncation unless the header itself overflows.

## Tests

- Unit tests in `lib/relative-time.test.ts` cover `<1m` and `>24h` buckets
  against a frozen clock.
- Fixture renders freeze time with `tests/fixtures/clock.ts`.

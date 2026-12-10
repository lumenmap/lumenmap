# Saved Filter Presets

LumenMap allows storing named multi-select category and protocol-tag filter combinations locally in `localStorage` under `lumenmap:filter-presets:v1`.

- **Maximum count:** Up to `20` presets (`MAX_FILTER_PRESETS`) per browser profile.
- **URL sharing:** Applying a preset writes a validated `preset=<id>` slug to the query string when URL-safe (`/^[a-zA-Z0-9_-]{1,48}$/`).
- **Resilience:** Malformed JSON or unsupported schema versions are ignored safely on load so corrupt storage never breaks dashboard rendering.

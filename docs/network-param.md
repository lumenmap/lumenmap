# Network URL parameter

The dashboard accepts a `network` query parameter so shared links open the
same Stellar network the author was viewing.

| Param | Values | Default |
| --- | --- | --- |
| `network` | `mainnet`, `testnet` | `mainnet` (omitted from the URL) |

## Behavior

- `?network=testnet` selects testnet and shows a persistent banner. The banner
  includes the word **Testnet**, an icon, and a sentence that the charts are
  not mainnet. Color is not the only signal.
- Invalid values such as `?network=futurenet` fall back to mainnet and show a
  toast.
- Conflicting repeats such as `?network=mainnet&network=testnet` are refused.
  The view stays on mainnet instead of mixing networks.
- Activity payloads whose `metricProvenance.*.coverage.network` values do not
  all match the selected network are refused rather than rendered together.

## Fixture mode

Fixture responses can simulate testnet provenance. When the dashboard is on
testnet and the payload is fixture data, the banner also shows
**Fixture testnet pack** so local screenshots are not mistaken for live
testnet Hubble data.

See also the README section **Network toggle (mainnet / testnet)**.

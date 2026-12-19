# OpenBar integration notes

## Upstream project

- Repository: https://github.com/margbug01/OpenBar
- License: MIT (upstream `LICENSE`, copyright 2026 margbug01).
- Implementation: native Go + MyGo desktop application.
- Upstream local API: opt-in HTTP API and MCP endpoint, default address `127.0.0.1:19836`.

## What Phoenix can reuse conceptually

OpenBar is a useful reference for charting and analysis capabilities, including chart types, timeframes, drawing tools, technical indicators, Pine Script compatibility, strategy backtesting, watchlist screening, replay, volume profile and crypto order-book depth. The exact available features and market feeds are version-dependent; consult the upstream README and changelog before implementation.

Its MCP tool list includes chart state and bars, plus analysis tools such as footprint (requires the relevant footprint chart state), derivatives and liquidation-related analytics for supported crypto derivatives. These tools do not constitute a broker execution API.

## Why we are not embedding its source into the web app

OpenBar is a native desktop application, not a React component library or browser SDK. Copying its Go application into this Vite frontend would not make it run in a Chromebook browser and would create a second, separate desktop product.

The local API is explicitly loopback-only. The upstream implementation rejects requests with an `Origin` header and rejects non-loopback Host headers. A normal browser fetch from the deployed Phoenix Charts site therefore cannot call it directly. A cloud backend also cannot reach the user's local `127.0.0.1`.

## Proposed integration boundary

1. Phoenix Charts remains the primary browser application and owns user accounts, cloud persistence, the trading journal and account-level risk rules.
2. OpenBar remains an optional local desktop analysis companion on a compatible operating system.
3. A separate, authenticated local connector or MCP client may bridge selected, read-only OpenBar data to Phoenix Charts after a secure transport and Chromebook/Linux compatibility test.
4. Any data imported from OpenBar must retain symbol, timeframe, timestamp, source and freshness metadata.
5. No OpenBar data or replay/paper-trading result may be represented as a live broker fill.
6. Broker connection and order execution remain a separate project track. OpenBar explicitly does not provide live broker orders.

## First integration scope (not yet implemented)

- Read chart state.
- Read recent OHLCV bars.
- Import chart notes and snapshots only after defining consent and storage behavior.
- Later evaluate footprint/derivatives MCP tools for supported crypto symbols.

## Validation checklist

- [ ] Confirm target Chromebook can run the OpenBar binary or a supported Linux build.
- [ ] Enable the upstream local API explicitly and verify its bound address.
- [ ] Test the documented MCP Streamable HTTP transport with a local MCP client.
- [ ] Design a local connector that does not weaken the upstream loopback / Origin protections.
- [ ] Authenticate and authorize the connector before exposing data to Phoenix.
- [ ] Test disconnect, stale data, malformed payloads and permission revocation.
- [ ] Keep the integration read-only until the data contract and security review pass.

## License and attribution

OpenBar is distributed under the MIT License. If Phoenix Charts later copies or adapts any OpenBar source, include the complete upstream copyright and MIT permission notice with those portions. This integration note does not copy OpenBar source code.

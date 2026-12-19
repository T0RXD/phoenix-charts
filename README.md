# PHOENIX CHARTS

Browser-based multi-market analysis terminal for Phoenix Academy.

> **Hosting direction:** Coolify is the selected target for Phoenix Web, Phoenix API and Wickline. The current branch still contains Vercel-oriented API handlers; the migration is planned, not yet deployed. See [the Coolify migration roadmap](docs/COOLIFY-MIGRATION-PLAN.md) for phases, architecture, security and acceptance criteria.

## Current implementation — v0.2.0

This branch replaces the generated demo-candle chart with a real-data architecture:

- **Chart engine:** [OpenAlgo Charts 2.7.5](https://github.com/marketcalls/openalgo-charts), installed as an npm dependency under Apache-2.0.
- **Crypto market data:** read-only public Bitunix USDT perpetual futures API through a same-origin Vercel function. No API key is required for public tickers and klines.
- **Metals, indices and FX:** read-only MetaTrader 5 bridge for a logged-in broker terminal. The bridge is designed for a Windows VPS/host where MT5 is installed.
- **Market catalogue:** XAUUSD, NAS100, US30, major FX pairs, BTCUSDT, ETHUSDT, SOLUSDT and XRPUSDT.
- **Data integrity:** chart candles are never generated locally. If a provider is unavailable or a symbol is unsupported, the UI shows a disconnected/error state instead of substituting demo prices.
- **Security:** MT5 credentials stay in the MT5 terminal. The bridge uses a bearer token and exposes read-only health, symbols, tick and bar endpoints. No order-placement endpoint exists.

**Important status:** the code and provider adapters are committed on the `feat/live-multi-market-data` branch. The Bitunix public feed can be used after deployment. The MT5 feed remains inactive until a Windows MT5 terminal is running, broker symbol names are verified, the bridge is deployed behind HTTPS and its two server-side environment variables are configured. No live connection or end-to-end test has been claimed yet.

## Market coverage and data semantics

| Instruments | Provider | Data |
|---|---|---|
| XAUUSD | NYS Markets MT5 terminal | Broker bid/ask/last and OHLC bars; bar volume is MT5 tick volume |
| NAS100 | NYS Markets MT5 terminal | Broker CFD quote and OHLC bars; symbol alias may need mapping |
| US30 | NYS Markets MT5 terminal | Broker CFD quote and OHLC bars; symbol alias may need mapping |
| Forex | NYS Markets MT5 terminal | Broker quote and OHLC bars |
| Crypto | Bitunix Futures public API | USDT perpetual futures ticker and OHLC bars |

The exact NASDAQ/US30 symbol names are broker-specific. The bridge defaults to `NAS100` and `US30`, but these must be checked in the NYS Markets MT5 Market Watch and overridden in the bridge environment if necessary.

MT5 CFD tick volume is not centralized exchange volume. Bitunix perpetual-futures volume is specific to Bitunix and must not be represented as consolidated crypto-market volume. The current UI does not yet expose genuine Time & Sales, full depth, or a validated footprint feed. Those require a separate trades/order-book ingestion and reconciliation stage.

## Run the web app

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Current API deployment (transition state)

The current Bitunix and MT5 handlers use the Vercel Functions request contract. They are not yet a persistent Coolify API service. The crypto endpoints are:

- `GET /api/markets/bitunix?action=ticker&symbol=BTCUSDT`
- `GET /api/markets/bitunix?action=candles&symbol=BTCUSDT&interval=15m&limit=500`
- `GET /api/markets/bitunix?action=pairs`

Only public read endpoints are used. The current catalogue uses Bitunix USDT perpetual symbols.

## Enable XAUUSD, NAS100, US30 and Forex via MT5

See [MT5 bridge setup](bridge/mt5/README.md).

The bridge must run on the same Windows machine/VPS as the MetaTrader 5 terminal, with the NYS Markets account logged in and the requested symbols available in Market Watch.

Until Phase 3 of the Coolify migration is complete, set these **server-side Vercel environment variables** for the existing deployment:

- `MT5_BRIDGE_URL`: public HTTPS base URL of the secured bridge, without a trailing slash.
- `MT5_BRIDGE_TOKEN`: same high-entropy token configured as `PHOENIX_MT5_TOKEN` on the bridge host.

Never use `VITE_` prefixes for the bridge token. Never commit real credentials or tokens.

## API routes

- `/api/markets/bitunix`: public read-only Bitunix Futures proxy.
- `/api/markets/mt5`: authenticated server-side proxy to the MT5 bridge.

The MT5 bridge offers only `/health`, `/symbols`, `/tick` and `/bars`. It deliberately has no trade execution endpoint.

## Upstream components and attribution

- [OpenAlgo Charts](https://github.com/marketcalls/openalgo-charts) — Apache License 2.0. The npm package is used as a dependency; upstream source is not copied into this repository.
- [OpenBar](https://github.com/margbug01/OpenBar) — optional native analysis companion, not bundled into the web build.
- [Bitunix Scanner](https://github.com/T0RXD/bitunix-scanner-paper) — source project for existing scanner and order-flow research. This branch connects the public Bitunix futures market-data API; it does not import the scanner's trading bot or enable real orders.

## Still required before calling the platform production-ready

- [ ] Configure and verify a running NYS Markets MT5 terminal and its exact broker symbols.
- [ ] Deploy the MT5 bridge on a secured Windows VPS/host with HTTPS.
- [ ] Configure Vercel environment variables and verify end-to-end MT5 quotes/bars.
- [ ] Run the production build and browser smoke tests against the deployed branch.
- [ ] Add robust WebSocket trade/depth ingestion for true crypto footprint and order flow.
- [ ] Add a provider with genuine tick/depth data for any CFD instruments where the broker exposes it.
- [ ] Implement Screener, Order Flow, Strategy Lab, Journal, Risk Manager and account sync as separate tested modules.
- [ ] Validate market-data licensing before redistributing quotes to other Phoenix Academy users.

## Deployment status and target

**Current:** the web app and API handlers are Vercel-oriented; the MT5 terminal/bridge must run separately on a Windows host.

**Target:** Coolify will host Phoenix Web, a persistent Phoenix API service and Wickline as an independent application. The Windows MT5 terminal remains outside Coolify and connects through a secured read-only bridge. Do not treat the migration as complete until the [Coolify migration roadmap](docs/COOLIFY-MIGRATION-PLAN.md) acceptance criteria pass.

## Order Flow module integration

The Phoenix workspace now exposes **Order Flow** as an embedded upstream terminal at `https://order-flow.zadescoxp.com/`. This is a remote integration, not a copied or forked build of the upstream source. The standalone link is provided as a fallback if the upstream host disallows framing.

Upstream source: [zadescoxp/order-flow-screener](https://github.com/zadescoxp/order-flow-screener)  
Pinned upstream release reviewed: **v2.8.0**, commit `d65197f1289ac7e05703a6774fb2d1674d2d5426`.  
License: Apache-2.0.

The upstream terminal provides a normalized order-flow engine, live exchange adapters, footprint Bid × Ask / Delta / Volume, session profile, VWAP, CVD, order book, OBI, Time & Sales, depth, absorption/iceberg markers, alerts, replay/recording, liquidations, open interest, funding and cross-venue views. It uses public exchange feeds through Siebly SDKs for crypto markets.

### Important instrument and data distinctions

- **Crypto:** the upstream app streams exchange-specific spot and perpetual markets across supported venues. These are not consolidated all-market volume unless the selected venue aggregate explicitly says so.
- **Gold/silver:** the upstream app's XAU/XAG order flow is from USDT perpetual contracts on crypto venues. It is not the NYS Markets XAUUSD CFD feed.
- **US Perp:** its US market covers listed stock/ETF and related perpetual contracts. It is not the NAS100 index CFD or US30 Dow index CFD.
- **Forex:** the upstream app uses Finnhub/OANDA-namespace ticks. Its documentation describes a derived quote-book proxy for OBI/depth; this is not a consolidated interbank Level 2 book. It requires a Finnhub API key in the upstream app's own deployment.
- **NYS Markets:** the embedded upstream app does not consume Phoenix's MT5 bridge. The Phoenix chart/MT5 module remains the route for broker-specific XAUUSD, NAS100, US30 and FX CFD data.

The embedded terminal runs independently and does not currently share Phoenix's selected symbol, timeframe, MT5 login, Bitunix connection state, journal, scanner or risk settings. Do not interpret its order-flow values as Phoenix broker execution signals without checking the venue and contract.

### Next integration stage

To make the upstream engine native to Phoenix rather than remotely embedded, it must be ported into a separately versioned Next.js workspace or refactored into a framework-neutral engine package. Its Next.js session/store, adapter lifecycle, exchange SDK chunks, Finnhub configuration, styles and server routes must be integrated and tested as a unit. The current Vite application does not load the upstream TypeScript modules directly.


## Coolify deployment

The repository now includes a Docker Compose deployment scaffold for Phoenix Web, Phoenix API and Wickline. See [Coolify deployment runbook](docs/COOLIFY-DEPLOYMENT.md) and [migration plan](docs/COOLIFY-MIGRATION-PLAN.md). The stack is not deployed yet; a Linux VPS, Coolify connection, domain, secrets and MT5 Windows bridge are still required. Keep Wickline private until access control is configured.

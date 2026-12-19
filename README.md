# PHOENIX CHARTS

Browser-based trading workspace for Phoenix Academy. The project is designed to run on desktop and Chromebook browsers.

## Current status — v0.1.0

This is the initial application scaffold:
- React + Vite frontend.
- Lightweight Charts candlestick visualization.
- Responsive dark interface with Phoenix Academy visual identity.
- Initial workspace navigation for Chart, Order Flow, Screener, Trading Journal, Strategy Lab, Risk Manager, Accounts and Settings.
- Clear disconnected states for broker and market-data integrations.

**Important:** the candlesticks currently use generated illustrative demo data. They are not live quotes, historical market data, or a trading signal. No broker is connected and no orders can be placed.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

Production build:

```bash
npm run build
npm run preview
```

## OpenBar upstream integration

Phoenix Charts now tracks [OpenBar](https://github.com/margbug01/OpenBar) as an optional native analysis companion and technical reference. OpenBar is MIT-licensed, written in Go + MyGo, and targets native desktop operating systems; it is not a React/browser charting package that can be embedded directly in this Vite app.

The upstream project exposes an opt-in local HTTP/MCP API on `127.0.0.1:19836` for chart state, OHLCV bars, snapshots, drawings, alerts and notes. Its API guard rejects requests carrying a browser `Origin` header. Therefore a hosted Phoenix web page cannot simply fetch that local API. A secure local connector / MCP client and a supported Chromebook runtime must be validated before enabling data exchange.

**Integration decision:** retain Phoenix Charts as the browser-first product; use OpenBar as a separately installed optional companion where the user's OS supports it. Do not bundle OpenBar's desktop source into the React build or imply that it supplies live broker execution. OpenBar itself documents analysis-only behavior and no live brokerage orders.

See [the OpenBar integration notes](integrations/openbar/README.md). Preserve the upstream MIT copyright and license notice if any OpenBar source is later copied or adapted.

## Planned architecture

1. **Web terminal:** charting, watchlists, indicators and drawing tools.
2. **Market data adapters:** provider-specific quote and candle ingestion, with timestamps and source metadata.
3. **Order Flow:** footprint, DOM, heatmap, time & sales, CVD, volume profile and imbalance analysis, only where the selected feed supplies the required data.
4. **Account adapters:** start with a verified MT5 bridge for the user's NYS Markets account; add other supported account connections independently.
5. **Trading journal:** account-isolated trade history plus a consolidated journal, screenshots, tags, notes and performance statistics.
6. **Risk engine:** configurable account rules and pre-trade checks. Never assume prop-firm limits; load and verify each account's actual rules.
7. **Backend:** Python service for MT5 connectivity, ingestion and risk services. A browser on Chromebook cannot host the Windows MT5 terminal itself; a separately hosted compatible MT5 terminal/bridge may be required.
8. **Deployment:** frontend can be deployed to Vercel; persistent Python services and MT5 connectivity require a suitable separate runtime.

## Engineering principles

- No fabricated prices, order-book depth, broker connectivity or account rules.
- Show data source, connection state and freshness.
- Keep demo data visibly labelled.
- Begin with read-only data and manual trade journaling. Execution/automation must be separately validated against broker and prop-firm terms before use.
- Keep credentials out of the frontend and Git history; use server-side secrets.

## Roadmap

- [ ] Validate chart UI and responsive behavior.\n- [ ] Design and test a secure OpenBar local connector (MCP/HTTP) on a supported Chromebook/Linux environment.
- [ ] Define market-data provider interface and data contracts.
- [ ] Verify NYS Markets MT5 access method and permitted integration.
- [ ] Implement secure Python bridge and read-only account sync.
- [ ] Build journal schema and account-level performance.
- [ ] Research and implement Order Flow using a feed with genuine tick/depth data.
- [ ] Add SNIPER RXD study tools and rule-based risk checks.
- [ ] Add automated tests, CI and deployment configuration.

## License

Not yet selected.
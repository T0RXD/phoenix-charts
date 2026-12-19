import { useCallback, useEffect, useRef, useState } from "react";
import { createWidget } from "openalgo-charts/widget";
import "openalgo-charts/indicators";
import "openalgo-charts/profile";
import {
  Activity, BarChart3, BookOpen, CandlestickChart, ChevronDown, CircleHelp,
  Crosshair, Layers3, Menu, Plus, Search, Settings2, ShieldCheck,
  SlidersHorizontal, Sparkles, Wallet, Wifi, WifiOff, RefreshCw
} from "lucide-react";
import { MARKET_CATALOG, getMarketBars, getMarketQuote } from "./lib/marketData.js";

const nav = [
  { section: "WORKSPACE", items: [["Chart", CandlestickChart], ["Order Flow", Activity], ["Screener", SlidersHorizontal]] },
  { section: "ANALYSIS", items: [["Trading Journal", BookOpen], ["Strategy Lab", Layers3], ["Risk Manager", ShieldCheck]] },
  { section: "SYSTEM", items: [["Accounts", Wallet], ["OpenBar", BarChart3], ["Settings", Settings2]] },
];
const WATCHLIST = ["XAUUSD", "NAS100", "US30", "EURUSD", "GBPUSD", "BTCUSDT", "ETHUSDT", "SOLUSDT"];
const TIMEFRAMES = ["1m", "5m", "15m", "30m", "1H", "4H", "1D"];

function MarketChart({ symbol, timeframe, onStatus, onQuote, onWidgetReady }) {
  const host = useRef(null);
  useEffect(() => {
    if (!host.current) return undefined;
    let cancelled = false;
    let firstLoad = true;
    let timer;
    let widget;
    try {
      const widgetInterval = ({ "1H": "1h", "4H": "4h", "1D": "1d" })[timeframe] || timeframe;
      widget = createWidget(host.current, {
        symbol, interval: widgetInterval, chartType: "candlestick", theme: "dark",
        topbar: false, rail: true, statusline: true, indicators: true,
        mobile: "auto", persist: false,
      });
      onWidgetReady(widget);
    } catch (error) {
      onStatus({ connected: false, error: error.message || "Chart engine failed to initialize" });
      return undefined;
    }

    const refresh = async () => {
      try {
        const [history, quote] = await Promise.all([
          getMarketBars(symbol, timeframe, 500),
          getMarketQuote(symbol),
        ]);
        if (cancelled) return;
        if (!history.bars.length) throw new Error("The provider returned no historical candles");
        widget.series.setData(history.bars);
        if (firstLoad) {
          widget.chart.fitContent();
          firstLoad = false;
        }
        onQuote(quote);
        onStatus({
          connected: true,
          source: history.source,
          marketType: history.marketType,
          receivedAt: history.receivedAt,
          volumeType: history.volumeType || "provider volume",
        });
      } catch (error) {
        if (!cancelled) onStatus({ connected: false, error: error.message || "Market data unavailable" });
      }
    };

    refresh();
    timer = window.setInterval(refresh, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      onWidgetReady(null);
      widget?.destroy();
    };
  }, [symbol, timeframe, onStatus, onQuote, onWidgetReady]);

  return <div className="chart-canvas" ref={host} />;
}

export default function App() {
  const [active, setActive] = useState("Chart");
  const [symbol, setSymbol] = useState("XAUUSD");
  const [timeframe, setTimeframe] = useState("15m");
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState({ connected: false, error: "Waiting for market data" });
  const [quote, setQuote] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [chartWidget, setChartWidget] = useState(null);
  const title = active === "Chart" ? "Market workspace" : active;
  const market = MARKET_CATALOG[symbol];

  const handleStatus = useCallback((next) => {
    setStatus(next);
    if (next.connected) setLastRefresh(new Date().toLocaleTimeString());
  }, []);
  const handleQuote = useCallback((next) => setQuote(next), []);
  const handleWidgetReady = useCallback((widget) => setChartWidget(widget), []);
  const connectedLabel = status.connected ? "Live market feed" : "Feed unavailable";

  return <div className="app-shell">
    <aside className={menuOpen ? "sidebar open" : "sidebar"}>
      <div className="brand"><div className="brand-mark">P</div><div><strong>PHOENIX</strong><small>CHARTS <span>LIVE DATA</span></small></div><button className="mobile-close" onClick={() => setMenuOpen(false)}>×</button></div>
      <button className="workspace-select"><div className="workspace-avatar">PA</div><span><b>Phoenix Academy</b><small>Personal workspace</small></span><ChevronDown size={15}/></button>
      {nav.map(group => <div className="nav-group" key={group.section}><p>{group.section}</p>{group.items.map(([name, Icon]) => <button key={name} className={active === name ? "nav-item selected" : "nav-item"} onClick={() => { setActive(name); setMenuOpen(false); }}><Icon size={17}/><span>{name}</span>{name === "Order Flow" && <em>LIVE</em>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="status-line"><span className={status.connected ? "status-dot online" : "status-dot"}/>{status.connected ? "Market feed connected" : "Waiting for data bridge"}</div><div className="user-card"><div className="user-avatar">PA</div><span><b>Phoenix Academy</b><small>Trading workspace</small></span><Settings2 size={16}/></div></div>
    </aside>

    <main className="main">
      <header className="topbar"><div className="top-left"><button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)}><Menu size={19}/></button><span className="breadcrumb">Workspace</span><span className="crumb-sep">/</span><b>{title}</b></div><div className="top-actions"><div className={status.connected ? "connection connected" : "connection"}>{status.connected ? <Wifi size={14}/> : <WifiOff size={14}/>} {connectedLabel}</div><button className="icon-btn" onClick={() => window.location.reload()} title="Refresh"><RefreshCw size={16}/></button><button className="icon-btn"><Search size={17}/></button><button className="help-btn"><CircleHelp size={16}/> Help</button><div className="top-avatar">PA</div></div></header>
      <section className="content">
        <div className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> PHOENIX MULTI-MARKET TERMINAL</div><h1>{title}</h1><p>Real market data · Transparent sources · No fabricated prices.</p></div><button className="primary-btn" onClick={() => setActive("Chart")}><Plus size={16}/> New workspace</button></div>
        {active === "Order Flow" ? <div className="orderflow-module">
          <div className="orderflow-banner"><div><div className="eyebrow"><Activity size={13}/> PHOENIX ORDER FLOW · UPSTREAM v2.8.0</div><h2>Order Flow Terminal</h2><p>Footprint · Bid × Ask · Delta · CVD · Order Book · Time & Sales · Liquidity · Open Interest · Liquidations</p></div><a className="secondary-btn" href="https://order-flow.zadescoxp.com/" target="_blank" rel="noreferrer">Open standalone ↗</a></div>
          <div className="orderflow-source-note"><b>Data-source note:</b> this is the upstream Order Flow application embedded in Phoenix, not a feed merged with the NYS MT5 or Bitunix connectors. Its gold instruments are exchange-listed XAUUSDT perpetuals; US Perp covers selected stock/ETF perpetuals, not the NAS100 or US30 cash/CFD indices. Forex uses Finnhub ticks and a derived quote-book proxy, not a consolidated FX Level 2 book. If the embedded page is blocked by the upstream host, use Open standalone.</div>
          <iframe className="orderflow-frame" src="https://order-flow.zadescoxp.com/" title="Order Flow Screener by zadescoxp" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
          <div className="orderflow-attribution">Integrated as an external module · Source: <a href="https://github.com/zadescoxp/order-flow-screener" target="_blank" rel="noreferrer">zadescoxp/order-flow-screener</a> · Apache-2.0 · Upstream release v2.8.0</div>
        </div> : active === "Chart" ? <>
          <div className="market-strip">
            <div className="symbol-select"><span className="gold-icon">{market?.assetClass === "crypto" ? "₿" : market?.assetClass === "forex" ? "FX" : market?.assetClass === "indices" ? "IDX" : "Au"}</span><div><b>{symbol}</b><small>{market?.label} · {market?.marketType}</small></div><ChevronDown size={15}/></div>
            <div className="market-price"><strong>{Number.isFinite(quote?.last) ? quote.last.toLocaleString("en-US", { maximumFractionDigits: 5 }) : "—"}</strong><small>{quote?.source || "Waiting for quote"}</small></div>
            <div className="market-change"><span className={status.connected ? "neutral-pill live-pill" : "neutral-pill"}>{status.connected ? "REAL DATA" : "NO DATA"}</span><small>{status.connected ? `Updated ${lastRefresh || "—"}` : status.error}</small></div>
            <div className="market-meta"><span>DATA SOURCE</span><b>{status.source || (market?.provider === "bitunix" ? "Bitunix Futures" : "NYS MT5 bridge")}</b></div>
          </div>
          <div className="chart-layout">
            <div className="chart-panel">
              <div className="chart-toolbar"><div className="chart-tabs"><button className="tab-active">Chart</button><button onClick={() => setActive("Order Flow")}>Order Flow</button><button onClick={() => setActive("Trading Journal")}>Journal</button></div><div className="tool-actions"><button className="tool-btn" title="Indicators" onClick={() => chartWidget?.openIndicatorPicker()}><BarChart3 size={16}/></button><button className="tool-btn" title="Objects and drawings" onClick={() => chartWidget?.openObjects()}><Crosshair size={16}/></button><button className="tool-btn" title="Chart settings" onClick={() => chartWidget?.openSettings()}><SlidersHorizontal size={16}/></button></div></div>
              <div className="instrument-bar"><div className="timeframes">{TIMEFRAMES.map(t => <button key={t} onClick={() => setTimeframe(t)} className={timeframe === t ? "tf-active" : ""}>{t}</button>)}</div><div className="chart-indicators"><span><i className="legend-gold"/> Candles</span><span>{market?.provider === "bitunix" ? "Bitunix perpetual" : "MT5 broker feed"}</span></div></div>
              <MarketChart key={symbol + timeframe} symbol={symbol} timeframe={timeframe} onStatus={handleStatus} onQuote={handleQuote} onWidgetReady={handleWidgetReady}/>
              <div className="chart-disclaimer"><span className={status.connected ? "pulse-dot online" : "pulse-dot"}/>{status.connected ? `LIVE PROVIDER DATA · ${status.volumeType || "volume"} · ${status.marketType || market?.marketType}` : `DATA NOT AVAILABLE · ${status.error || "Check provider configuration"}`}</div>
            </div>
            <aside className="right-panel"><div className="panel-title"><b>Market watch</b><button className="tool-btn"><Plus size={16}/></button></div><div className="watch-head"><span>SYMBOL</span><span>LAST</span><span>CLASS</span></div>{WATCHLIST.map(s => <button className={symbol === s ? "watch-row watch-selected" : "watch-row"} key={s} onClick={() => { setSymbol(s); setQuote(null); }}><b>{s}</b><span className="muted">{s === symbol && Number.isFinite(quote?.last) ? quote.last.toLocaleString("en-US", { maximumFractionDigits: 4 }) : "—"}</span><span className="muted">{MARKET_CATALOG[s].assetClass}</span></button>)}<div className="watch-note">Indices, metals and FX require the NYS Markets MT5 bridge. Crypto quotes use the public Bitunix futures API.</div><div className="panel-divider"/><div className="panel-title"><b>Quick tools</b></div><button className="quick-tool" onClick={() => setActive("Trading Journal")}><BookOpen size={16}/> Open trading journal <span>→</span></button><button className="quick-tool" onClick={() => setActive("Risk Manager")}><ShieldCheck size={16}/> Risk manager <span>→</span></button><button className="quick-tool" onClick={() => setActive("Strategy Lab")}><Layers3 size={16}/> Strategy lab <span>→</span></button></aside>
          </div>
          <div className="bottom-grid"><div className="info-card"><div className="card-heading"><Activity size={16}/><b>Feed diagnostics</b><span>{status.connected ? "CONNECTED" : "DISCONNECTED"}</span></div><div className="empty-state">{status.connected ? `Source: ${status.source}. Last update: ${lastRefresh || "—"}.` : status.error}. The UI never substitutes generated candles.</div></div><div className="info-card"><div className="card-heading"><ShieldCheck size={16}/><b>Account connection</b><span>READ ONLY</span></div><div className="empty-state">MT5 market data is read-only. No account orders or trade execution are exposed by this bridge.</div></div><div className="info-card"><div className="card-heading"><BookOpen size={16}/><b>Market coverage</b><span>2 PROVIDERS</span></div><div className="empty-state">Bitunix Futures for crypto perpetuals. NYS Markets MT5 for XAUUSD, NAS100, US30 and forex, once the terminal bridge is configured.</div></div></div>
        </> : active === "OpenBar" ? <div className="module-placeholder"><div className="placeholder-icon"><BarChart3 size={25}/></div><h2>OpenBar companion</h2><p>OpenBar remains an optional native analysis companion. Its local API requires a secure connector and a supported Linux/desktop runtime before Phoenix can consume its data.</p><div className="module-status">OPTIONAL CONNECTOR · NOT CONFIGURED</div><a className="secondary-btn" href="https://github.com/margbug01/OpenBar" target="_blank" rel="noreferrer">View OpenBar source ↗</a><button className="secondary-btn" onClick={() => setActive("Chart")}>Return to chart</button></div> : <div className="module-placeholder"><div className="placeholder-icon"><Layers3 size={25}/></div><h2>{active}</h2><p>This module is not implemented yet. Market data foundations are being added first; no unsupported account, journal or order-flow capability is represented as active.</p><div className="module-status">MODULE SCAFFOLD · NOT CONNECTED</div><button className="secondary-btn" onClick={() => setActive("Chart")}>Return to chart</button></div>}
        <footer>PHOENIX CHARTS <span>·</span> Phoenix Academy <span>·</span> v0.2.0 <span className="footer-right">{status.connected ? "Market data connected" : "Market data not connected"}</span></footer>
      </section>
    </main>
  </div>;
}

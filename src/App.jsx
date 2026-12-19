import { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickSeries, ColorType } from 'lightweight-charts';
import { Activity, BarChart3, BookOpen, CandlestickChart, ChevronDown, CircleHelp, Crosshair, Layers3, LayoutDashboard, Menu, Plus, Search, Settings2, ShieldCheck, PanelsTopLeft, SlidersHorizontal, Sparkles, Wallet, Wifi, WifiOff } from 'lucide-react';

const nav = [
  { section: 'WORKSPACE', items: [
    ['Chart', CandlestickChart], ['Order Flow', Activity], ['Screener', SlidersHorizontal]
  ]},
  { section: 'ANALYSIS', items: [
    ['Trading Journal', BookOpen], ['Strategy Lab', Layers3], ['Risk Manager', ShieldCheck]
  ]},
  { section: 'SYSTEM', items: [
    ['Accounts', Wallet], ['OpenBar', PanelsTopLeft], ['Settings', Settings2]
  ]}
];

function makeDemoBars() {
  const bars = [];
  let price = 2640;
  const start = Math.floor(Date.now() / 1000) - 120 * 900;
  for (let i = 0; i < 120; i++) {
    const open = price;
    const drift = (Math.sin(i / 8) * 1.4) + (Math.random() - 0.48) * 3.2;
    const close = open + drift;
    bars.push({
      time: start + i * 900,
      open, close,
      high: Math.max(open, close) + Math.random() * 1.8,
      low: Math.min(open, close) - Math.random() * 1.8
    });
    price = close;
  }
  return bars;
}

function MarketChart() {
  const host = useRef(null);
  useEffect(() => {
    if (!host.current) return;
    const chart = createChart(host.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: '#0d1119' }, textColor: '#8993a5', fontFamily: 'Inter, system-ui, sans-serif' },
      grid: { vertLines: { color: '#1a202c' }, horzLines: { color: '#1a202c' } },
      rightPriceScale: { borderColor: '#252c39' },
      timeScale: { borderColor: '#252c39', timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 }
    });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: '#d6b45b', downColor: '#e15b67',
      borderUpColor: '#d6b45b', borderDownColor: '#e15b67',
      wickUpColor: '#d6b45b', wickDownColor: '#e15b67'
    });
    candles.setData(makeDemoBars());
    chart.timeScale().fitContent();
    const resize = new ResizeObserver(() => chart.applyOptions({ width: host.current?.clientWidth || 600, height: host.current?.clientHeight || 420 }));
    resize.observe(host.current);
    return () => { resize.disconnect(); chart.remove(); };
  }, []);
  return <div className="chart-canvas" ref={host} />;
}

export default function App() {
  const [active, setActive] = useState('Chart');
  const [symbol, setSymbol] = useState('XAUUSD');
  const [timeframe, setTimeframe] = useState('15m');
  const [menuOpen, setMenuOpen] = useState(false);
  const [watch, setWatch] = useState(['XAUUSD', 'NAS100', 'EURUSD', 'BTCUSD']);
  const title = active === 'Chart' ? 'Market workspace' : active;

  return <div className="app-shell">
    <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
      <div className="brand"><div className="brand-mark">P</div><div><strong>PHOENIX</strong><small>CHARTS <span> BETA</span></small></div><button className="mobile-close" onClick={() => setMenuOpen(false)}>×</button></div>
      <button className="workspace-select"><div className="workspace-avatar">PA</div><span><b>Phoenix Academy</b><small>Personal workspace</small></span><ChevronDown size={15}/></button>
      {nav.map(group => <div className="nav-group" key={group.section}><p>{group.section}</p>{group.items.map(([name, Icon]) => <button key={name} className={active === name ? 'nav-item selected' : 'nav-item'} onClick={() => {setActive(name);setMenuOpen(false)}}><Icon size={17}/><span>{name}</span>{name === 'Order Flow' && <em>SOON</em>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="status-line"><span className="status-dot"/> Workspace ready</div><div className="user-card"><div className="user-avatar">AP</div><span><b>Phoenix Trader</b><small>Academy member</small></span><Settings2 size={16}/></div></div>
    </aside>

    <main className="main">
      <header className="topbar"><div className="top-left"><button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)}><Menu size={19}/></button><span className="breadcrumb">Workspace</span><span className="crumb-sep">/</span><b>{title}</b></div><div className="top-actions"><div className="connection"><WifiOff size={14}/> No broker connected</div><button className="icon-btn"><Search size={17}/></button><button className="help-btn"><CircleHelp size={16}/> Help</button><div className="top-avatar">AP</div></div></header>
      <section className="content">
        <div className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> PHOENIX TRADING TERMINAL</div><h1>{title}</h1><p>Analyze the market. Build your edge. Trade with discipline.</p></div><button className="primary-btn" onClick={() => setActive('Chart')}><Plus size={16}/> New workspace</button></div>
        {active === 'Chart' ? <>
          <div className="market-strip"><div className="symbol-select"><span className="gold-icon">Au</span><div><b>{symbol}</b><small>Gold / US Dollar · CFD</small></div><ChevronDown size={15}/></div><div className="market-price"><strong>—</strong><small>Live price unavailable</small></div><div className="market-change"><span className="neutral-pill">NO LIVE FEED</span><small>Connect a data provider to stream prices</small></div><div className="market-meta"><span>MARKET STATUS</span><b>Disconnected</b></div></div>
          <div className="chart-layout">
            <div className="chart-panel">
              <div className="chart-toolbar"><div className="chart-tabs"><button className="tab-active">Chart</button><button onClick={() => setActive('Order Flow')}>Order Flow</button><button onClick={() => setActive('Trading Journal')}>Journal</button></div><div className="tool-actions"><button className="tool-btn"><Crosshair size={16}/></button><button className="tool-btn"><BarChart3 size={16}/></button><button className="tool-btn"><SlidersHorizontal size={16}/></button></div></div>
              <div className="instrument-bar"><div className="timeframes">{['1m','5m','15m','30m','1H','4H','1D'].map(t => <button key={t} onClick={() => setTimeframe(t)} className={timeframe === t ? 'tf-active' : ''}>{t}</button>)}</div><div className="chart-indicators"><span><i className="legend-gold"/> Candles</span><span><i className="legend-gray"/> Demo visualization</span></div></div>
              <MarketChart />
              <div className="chart-disclaimer"><span className="pulse-dot"/> DEMO DATA · Illustrative candles only. Not connected to a live market feed.</div>
            </div>
            <aside className="right-panel"><div className="panel-title"><b>Watchlist</b><button className="tool-btn" onClick={() => setWatch([...watch, 'NEW'])}><Plus size={16}/></button></div><div className="watch-head"><span>SYMBOL</span><span>LAST</span><span>CHANGE</span></div>{watch.map((s,i) => <button className={symbol === s ? 'watch-row watch-selected' : 'watch-row'} key={s+i} onClick={() => setSymbol(s)}><b>{s}</b><span className="muted">—</span><span className="muted">—</span></button>)}<div className="watch-note">Quotes appear when a market data connection is configured.</div><div className="panel-divider"/><div className="panel-title"><b>Quick tools</b></div><button className="quick-tool" onClick={() => setActive('Trading Journal')}><BookOpen size={16}/> Open trading journal <span>→</span></button><button className="quick-tool" onClick={() => setActive('Risk Manager')}><ShieldCheck size={16}/> Risk manager <span>→</span></button><button className="quick-tool" onClick={() => setActive('Strategy Lab')}><Layers3 size={16}/> Strategy lab <span>→</span></button></aside>
          </div>
          <div className="bottom-grid"><div className="info-card"><div className="card-heading"><Activity size={16}/><b>Market overview</b><span>WAITING FOR FEED</span></div><div className="empty-state">Connect a broker or market-data provider to see live market metrics.</div></div><div className="info-card"><div className="card-heading"><ShieldCheck size={16}/><b>Risk snapshot</b><span>NO ACCOUNT</span></div><div className="empty-state">Your account risk and evaluation limits will appear here after setup.</div></div><div className="info-card"><div className="card-heading"><BookOpen size={16}/><b>Trading journal</b><span>0 TRADES</span></div><div className="empty-state">Your trades, notes and performance analytics will be collected here.</div></div></div>
        </> : active === 'OpenBar' ? <div className="module-placeholder"><div className="placeholder-icon"><PanelsTopLeft size={25}/></div><h2>OpenBar companion integration</h2><p>OpenBar is a separate native Go desktop application, not a browser component. Phoenix Charts will use it as a reference and optional analysis companion, while keeping its own Chromebook-friendly web chart engine.</p><p>Its local HTTP / MCP interface is opt-in and binds to 127.0.0.1. The upstream server rejects browser cross-origin requests, so a secure local connector or supported MCP client must be designed before Phoenix can exchange data with it.</p><div className="module-status">UPSTREAM VERIFIED · CONNECTOR NOT IMPLEMENTED</div><a className="secondary-btn" href="https://github.com/margbug01/OpenBar" target="_blank" rel="noreferrer">View OpenBar source ↗</a><button className="secondary-btn" onClick={() => setActive('Chart')}>Return to chart</button></div> : <div className="module-placeholder"><div className="placeholder-icon"><Layers3 size={25}/></div><h2>{active}</h2><p>This module is included in the Phoenix Charts roadmap. Its implementation will be added after the market-data and account architecture is validated.</p><div className="module-status">MODULE SCAFFOLD · NOT CONNECTED</div><button className="secondary-btn" onClick={() => setActive('Chart')}>Return to chart</button></div>}
        <footer>PHOENIX CHARTS <span>·</span> Built for Phoenix Academy <span>·</span> v0.1.0 <span className="footer-right">Market data: not connected</span></footer>
      </section>
    </main>
  </div>;
}
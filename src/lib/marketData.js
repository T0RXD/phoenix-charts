export const MARKET_CATALOG = {
  XAUUSD: { label: "Gold / US Dollar", assetClass: "metals", provider: "mt5", marketType: "CFD" },
  NAS100: { label: "Nasdaq 100", assetClass: "indices", provider: "mt5", marketType: "CFD" },
  US30: { label: "Dow Jones 30", assetClass: "indices", provider: "mt5", marketType: "CFD" },
  EURUSD: { label: "Euro / US Dollar", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  GBPUSD: { label: "British Pound / US Dollar", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  USDJPY: { label: "US Dollar / Japanese Yen", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  AUDUSD: { label: "Australian Dollar / US Dollar", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  USDCAD: { label: "US Dollar / Canadian Dollar", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  USDCHF: { label: "US Dollar / Swiss Franc", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  NZDUSD: { label: "New Zealand Dollar / US Dollar", assetClass: "forex", provider: "mt5", marketType: "CFD" },
  BTCUSDT: { label: "Bitcoin / Tether", assetClass: "crypto", provider: "bitunix", marketType: "Perpetual futures" },
  ETHUSDT: { label: "Ethereum / Tether", assetClass: "crypto", provider: "bitunix", marketType: "Perpetual futures" },
  SOLUSDT: { label: "Solana / Tether", assetClass: "crypto", provider: "bitunix", marketType: "Perpetual futures" },
  XRPUSDT: { label: "XRP / Tether", assetClass: "crypto", provider: "bitunix", marketType: "Perpetual futures" },
};

const TF_MAP = {
  "1m": { bitunix: "1m", mt5: "M1" },
  "5m": { bitunix: "5m", mt5: "M5" },
  "15m": { bitunix: "15m", mt5: "M15" },
  "30m": { bitunix: "30m", mt5: "M30" },
  "1H": { bitunix: "1h", mt5: "H1" },
  "4H": { bitunix: "4h", mt5: "H4" },
  "1D": { bitunix: "1d", mt5: "D1" },
};

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || payload.detail || `Market data request failed (${response.status})`);
  return payload;
}

export function getMarketDefinition(symbol) {
  return MARKET_CATALOG[symbol] || null;
}

export function getProviderTimeframe(symbol, timeframe) {
  const market = getMarketDefinition(symbol);
  if (!market) throw new Error(`Unsupported market symbol: ${symbol}`);
  const mapped = TF_MAP[timeframe];
  if (!mapped) throw new Error(`Unsupported timeframe: ${timeframe}`);
  return mapped[market.provider];
}

export function normalizeBars(rows, timeUnit = "milliseconds") {
  if (!Array.isArray(rows)) throw new Error("Market-data provider returned no candle array");
  return rows.map((row) => {
    const rawTime = Number(row.time ?? row.openTime ?? row.ts ?? row.timestamp);
    const time = timeUnit === "milliseconds" || rawTime > 1e11
      ? Math.floor(rawTime / 1000)
      : Math.floor(rawTime);
    return {
      time,
      open: Number(row.open ?? row.o),
      high: Number(row.high ?? row.h),
      low: Number(row.low ?? row.l),
      close: Number(row.close ?? row.c),
      volume: Number(row.volume ?? row.baseVol ?? row.tick_volume ?? 0),
    };
  }).filter((bar) =>
    Number.isFinite(bar.time) && bar.time > 0 &&
    [bar.open, bar.high, bar.low, bar.close].every(Number.isFinite)
  ).sort((a, b) => a.time - b.time);
}

export async function getMarketBars(symbol, timeframe, limit = 500) {
  const market = getMarketDefinition(symbol);
  if (!market) throw new Error(`Unsupported market symbol: ${symbol}`);
  const providerInterval = getProviderTimeframe(symbol, timeframe);
  if (market.provider === "bitunix") {
    const payload = await getJson(
      `/api/markets/bitunix?action=candles&symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(providerInterval)}&limit=${limit}`
    );
    return {
      bars: normalizeBars(payload.data, "milliseconds"),
      source: payload.source,
      marketType: payload.marketType,
      receivedAt: payload.receivedAt,
    };
  }
  const payload = await getJson(
    `/api/markets/mt5?action=bars&symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(providerInterval)}&limit=${limit}`
  );
  return {
    bars: normalizeBars(payload.bars, "seconds"),
    source: payload.source,
    marketType: market.marketType,
    receivedAt: payload.receivedAt,
    volumeType: payload.volumeType,
  };
}

export async function getMarketQuote(symbol) {
  const market = getMarketDefinition(symbol);
  if (!market) throw new Error(`Unsupported market symbol: ${symbol}`);
  if (market.provider === "bitunix") {
    const payload = await getJson(`/api/markets/bitunix?action=ticker&symbol=${encodeURIComponent(symbol)}`);
    const item = Array.isArray(payload.data) ? payload.data[0] : payload.data;
    if (!item) throw new Error("Bitunix returned no ticker for this symbol");
    return {
      symbol, last: Number(item.lastPrice ?? item.markPrice ?? item.close),
      bid: Number(item.bidPrice), ask: Number(item.askPrice),
      change24h: Number(item.priceChangePercent ?? item.change24h),
      source: payload.source, receivedAt: payload.receivedAt,
    };
  }
  const payload = await getJson(`/api/markets/mt5?action=tick&symbol=${encodeURIComponent(symbol)}`);
  return {
    symbol, last: Number(payload.last || ((Number(payload.bid) + Number(payload.ask)) / 2)),
    bid: Number(payload.bid), ask: Number(payload.ask),
    spreadPoints: payload.spreadPoints, source: payload.source, receivedAt: payload.receivedAt,
  };
}

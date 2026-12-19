const BASE = "https://fapi.bitunix.com";
const INTERVALS = new Set(["1m","5m","15m","30m","1h","2h","4h","6h","12h","1d","1w"]);
const SYMBOL = /^[A-Z0-9]{2,32}$/;

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  const { action = "ticker", symbol = "BTCUSDT", interval = "15m", limit = "300" } = req.query || {};
  if (!SYMBOL.test(String(symbol))) return json(res, 400, { error: "Invalid Bitunix futures symbol" });
  if (!["ticker","candles","pairs"].includes(String(action))) return json(res, 400, { error: "Unsupported action" });
  if (action === "candles" && !INTERVALS.has(String(interval))) return json(res, 400, { error: "Unsupported interval" });
  const count = Math.max(1, Math.min(200, Number.parseInt(String(limit), 10) || 200));
  const path = action === "ticker"
    ? "/api/v1/futures/market/tickers"
    : action === "pairs"
      ? "/api/v1/futures/market/trading_pairs"
      : "/api/v1/futures/market/kline";
  const params = new URLSearchParams();
  if (action === "ticker") params.set("symbols", String(symbol));
  if (action === "candles") {
    params.set("symbol", String(symbol));
    params.set("interval", String(interval));
    params.set("limit", String(count));
  }
  try {
    const upstream = await fetch(`${BASE}${path}?${params.toString()}`, {
      headers: { "Accept": "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!upstream.ok) return json(res, 502, { error: "Bitunix upstream HTTP error", upstreamStatus: upstream.status });
    const payload = await upstream.json();
    if (payload?.code !== 0) return json(res, 502, { error: "Bitunix rejected the public market-data request", upstreamCode: payload?.code, upstreamMessage: payload?.msg });
    return json(res, 200, {
      source: "Bitunix Futures public API",
      marketType: "crypto-perpetual",
      symbol: String(symbol),
      interval: action === "candles" ? String(interval) : null,
      receivedAt: new Date().toISOString(),
      data: payload.data ?? []
    });
  } catch (error) {
    return json(res, 502, { error: "Bitunix market data unavailable", detail: error?.name || "NetworkError" });
  }
}

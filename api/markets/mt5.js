function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  const base = process.env.MT5_BRIDGE_URL;
  const token = process.env.MT5_BRIDGE_TOKEN;
  if (!base || !token) return json(res, 503, { error: "MT5 bridge is not configured on the server" });
  const action = String(req.query?.action || "health");
  const allowed = new Set(["health","symbols","tick","bars"]);
  if (!allowed.has(action)) return json(res, 400, { error: "Unsupported MT5 action" });
  const params = new URLSearchParams();
  for (const key of ["symbol","timeframe","limit"]) {
    const value = req.query?.[key];
    if (value !== undefined) params.set(key, String(value));
  }
  if (action === "bars" && (!params.get("symbol") || !params.get("timeframe"))) {
    return json(res, 400, { error: "symbol and timeframe are required" });
  }
  if (action === "tick" && !params.get("symbol")) return json(res, 400, { error: "symbol is required" });
  const url = `${base.replace(/\/$/, "")}/${action}?${params.toString()}`;
  try {
    const upstream = await fetch(url, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return json(res, upstream.status, { error: body.detail || "MT5 bridge request failed" });
    return json(res, 200, { ...body, source: "MT5 terminal / broker feed", receivedAt: new Date().toISOString() });
  } catch (error) {
    return json(res, 502, { error: "MT5 bridge unreachable", detail: error?.name || "NetworkError" });
  }
}

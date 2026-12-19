import http from 'node:http';
import { URL } from 'node:url';
import bitunixHandler from '../api/markets/bitunix.js';
import mt5Handler from '../api/markets/mt5.js';

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 8080);
const allowedOrigins = new Set(
  (process.env.PHOENIX_ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
);

const windows = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 120;

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer'
  });
  res.end(JSON.stringify(body));
}

function rateLimit(req, res) {
  const key = req.headers['x-real-ip'] || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const current = windows.get(key);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    windows.set(key, { startedAt: now, count: 1 });
    if (windows.size > 5000) {
      for (const [ip, item] of windows) if (now - item.startedAt >= WINDOW_MS) windows.delete(ip);
    }
    return true;
  }
  current.count += 1;
  if (current.count <= MAX_REQUESTS) return true;
  res.setHeader('retry-after', '60');
  json(res, 429, { error: 'Rate limit exceeded' });
  return false;
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (!allowedOrigins.has(origin)) {
    json(res, 403, { error: 'Origin not allowed' });
    return false;
  }
  res.setHeader('access-control-allow-origin', origin);
  res.setHeader('vary', 'Origin');
  res.setHeader('access-control-allow-methods', 'GET, OPTIONS');
  res.setHeader('access-control-allow-headers', 'Authorization, Content-Type');
  return true;
}

function makeVercelResponse(res) {
  return {
    set statusCode(value) { res.statusCode = value; },
    setHeader(name, value) { res.setHeader(name, value); },
    get headersSent() { return res.headersSent; },
    end(body) { res.end(body); },
    destroy() { res.destroy(); }
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (!applyCors(req, res)) return;
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  if (!rateLimit(req, res)) return;

  if (url.pathname === '/health') return json(res, 200, { status: 'ok', service: 'phoenix-api' });
  if (url.pathname === '/ready') {
    return json(res, 200, {
      status: 'ready',
      service: 'phoenix-api',
      providers: {
        bitunixPublic: true,
        mt5BridgeConfigured: Boolean(process.env.MT5_BRIDGE_URL && process.env.MT5_BRIDGE_TOKEN)
      }
    });
  }

  const route = url.pathname === '/api/markets/bitunix'
    ? bitunixHandler
    : url.pathname === '/api/markets/mt5'
      ? mt5Handler
      : null;
  if (!route) return json(res, 404, { error: 'Route not found' });

  const query = Object.fromEntries(url.searchParams.entries());
  try {
    await route({ method: req.method, query, headers: req.headers }, makeVercelResponse(res));
  } catch (error) {
    if (!res.headersSent) json(res, 500, { error: 'Internal server error', detail: error?.name || 'Error' });
    else res.destroy();
  }
});

server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
server.keepAliveTimeout = 5_000;
server.listen(PORT, HOST, () => {
  console.log(`Phoenix API listening on ${HOST}:${PORT}`);
});

function shutdown(signal) {
  console.log(`${signal}: shutting down Phoenix API`);
  server.close((error) => process.exit(error ? 1 : 0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

# Phoenix MT5 read-only bridge

This service reads market data from a locally installed MetaTrader 5 terminal. Run it on a **Windows host or Windows VPS** where the MT5 desktop terminal is installed and logged in to the broker account. It is not intended to run in a Chromebook browser or in a Vercel serverless function.

## What it exposes

- `GET /health`: terminal connectivity and read-only status.
- `GET /symbols`: checks the configured Phoenix aliases against broker symbols.
- `GET /tick?symbol=XAUUSD`: current broker bid/ask/last.
- `GET /bars?symbol=XAUUSD&timeframe=M15&limit=500`: OHLC bars with MT5 tick volume.

There are deliberately no order, position mutation, deposit, withdrawal or account-management endpoints.

## Install

1. Install the official MetaTrader 5 desktop terminal from NYS Markets on a Windows VPS/PC.
2. Log in to the NYS Markets demo or evaluation account inside the terminal. Keep the terminal running.
3. Open Market Watch and verify the exact broker symbols for gold, Nasdaq, US30 and the FX pairs.
4. Install Python 3.11+ on the same Windows host.
5. From this directory, install dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

6. Set a long random secret and broker symbol mappings. Example:

```powershell
$env:PHOENIX_MT5_TOKEN="replace-with-a-long-random-secret"
$env:MT5_NAS100_SYMBOL="USTEC"
$env:MT5_US30_SYMBOL="US30.cash"
uvicorn app:app --host 127.0.0.1 --port 8787
```

The aliases above are examples only. Use the exact names returned by your broker's MT5 Market Watch. The defaults in `.env.example` are not a guarantee that NYS Markets uses those names.

## Secure remote access

Do not expose the Uvicorn HTTP port directly to the public internet. Put it behind a reverse proxy or private network with HTTPS, restrict inbound traffic with firewall rules, and use a high-entropy bearer token. Phoenix's Vercel function calls the bridge server-to-server, so the token is not sent to the browser.

Set the following server-side Vercel environment variables:

- `MT5_BRIDGE_URL=https://your-secured-bridge.example`
- `MT5_BRIDGE_TOKEN=<same value as PHOENIX_MT5_TOKEN>`

Do not create `VITE_MT5_BRIDGE_TOKEN` or put credentials in frontend code.

## Verify

From the secured network, call the health route with the bearer token:

```bash
curl -H "Authorization: Bearer YOUR_TOKEN" https://your-secured-bridge.example/health
curl -H "Authorization: Bearer YOUR_TOKEN" https://your-secured-bridge.example/symbols
curl -H "Authorization: Bearer YOUR_TOKEN" "https://your-secured-bridge.example/bars?symbol=XAUUSD&timeframe=M15&limit=100"
```

A symbol marked unavailable in `/symbols` must be mapped to the broker's exact instrument name. Check quote timestamps and spreads during market hours before relying on the feed.

## Data notes

- MT5 bars use UTC Unix seconds.
- MT5 `tick_volume` is reported as volume; it is not centralized exchange-traded volume.
- The terminal only returns history available in its chart history settings.
- Broker CFD quotes can differ from futures exchange quotes and other providers.
- If the terminal is disconnected, the bridge returns an error; it does not fall back to synthetic candles.

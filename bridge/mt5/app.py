"""Read-only MT5 market-data bridge for Phoenix Charts.

Run on the Windows host/VPS where the MetaTrader 5 terminal is installed and logged in.
This service deliberately exposes no order placement or account mutation endpoints.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any

import MetaTrader5 as mt5
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.responses import JSONResponse

TOKEN = os.environ.get("PHOENIX_MT5_TOKEN", "")
SYMBOL_MAP = {
    "XAUUSD": os.environ.get("MT5_XAUUSD_SYMBOL", "XAUUSD"),
    "NAS100": os.environ.get("MT5_NAS100_SYMBOL", "NAS100"),
    "US30": os.environ.get("MT5_US30_SYMBOL", "US30"),
    "EURUSD": os.environ.get("MT5_EURUSD_SYMBOL", "EURUSD"),
    "GBPUSD": os.environ.get("MT5_GBPUSD_SYMBOL", "GBPUSD"),
    "USDJPY": os.environ.get("MT5_USDJPY_SYMBOL", "USDJPY"),
    "AUDUSD": os.environ.get("MT5_AUDUSD_SYMBOL", "AUDUSD"),
    "USDCAD": os.environ.get("MT5_USDCAD_SYMBOL", "USDCAD"),
    "USDCHF": os.environ.get("MT5_USDCHF_SYMBOL", "USDCHF"),
    "NZDUSD": os.environ.get("MT5_NZDUSD_SYMBOL", "NZDUSD"),
}
TIMEFRAMES = {
    "M1": mt5.TIMEFRAME_M1, "M5": mt5.TIMEFRAME_M5, "M15": mt5.TIMEFRAME_M15,
    "M30": mt5.TIMEFRAME_M30, "H1": mt5.TIMEFRAME_H1, "H4": mt5.TIMEFRAME_H4,
    "D1": mt5.TIMEFRAME_D1, "W1": mt5.TIMEFRAME_W1,
}

app = FastAPI(title="Phoenix MT5 Read-only Bridge", version="0.1.0")


def authorize(authorization: str | None) -> None:
    if not TOKEN:
        raise HTTPException(status_code=503, detail="PHOENIX_MT5_TOKEN is not configured")
    if authorization != f"Bearer {TOKEN}":
        raise HTTPException(status_code=401, detail="Unauthorized")


def ensure_terminal() -> None:
    if not mt5.initialize():
        raise HTTPException(status_code=503, detail=f"MT5 initialize failed: {mt5.last_error()}")


def resolve_symbol(alias: str) -> str:
    broker_symbol = SYMBOL_MAP.get(alias, alias)
    ensure_terminal()
    info = mt5.symbol_info(broker_symbol)
    if info is None:
        raise HTTPException(status_code=404, detail=f"Symbol not found in MT5 Market Watch: {broker_symbol}")
    if not info.visible and not mt5.symbol_select(broker_symbol, True):
        raise HTTPException(status_code=503, detail=f"Could not select MT5 symbol: {broker_symbol}")
    return broker_symbol


def bar_dict(row: Any) -> dict[str, Any]:
    return {
        "time": int(row["time"]),
        "open": float(row["open"]), "high": float(row["high"]),
        "low": float(row["low"]), "close": float(row["close"]),
        "volume": int(row["tick_volume"]),
        "realVolume": int(row["real_volume"]),
        "spread": int(row["spread"]),
    }


@app.get("/health")
def health(authorization: str | None = Header(default=None)):
    authorize(authorization)
    ensure_terminal()
    account = mt5.account_info()
    terminal = mt5.terminal_info()
    if account is None or terminal is None:
        raise HTTPException(status_code=503, detail="MT5 terminal is not logged in or unavailable")
    return {
        "status": "connected", "terminalConnected": bool(terminal.connected),
        "tradeAllowed": bool(terminal.trade_allowed), "accountServer": account.server,
        "accountCurrency": account.currency, "readOnly": True,
        "checkedAt": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/symbols")
def symbols(authorization: str | None = Header(default=None)):
    authorize(authorization)
    ensure_terminal()
    result = []
    for alias, broker_symbol in SYMBOL_MAP.items():
        info = mt5.symbol_info(broker_symbol)
        result.append({
            "symbol": alias, "brokerSymbol": broker_symbol,
            "available": info is not None,
            "visible": bool(info.visible) if info else False,
            "description": info.description if info else None,
            "digits": info.digits if info else None,
        })
    return {"symbols": result}


@app.get("/tick")
def tick(symbol: str, authorization: str | None = Header(default=None)):
    authorize(authorization)
    broker_symbol = resolve_symbol(symbol)
    tick_data = mt5.symbol_info_tick(broker_symbol)
    info = mt5.symbol_info(broker_symbol)
    if tick_data is None:
        raise HTTPException(status_code=503, detail=f"No tick available for {broker_symbol}")
    return {
        "symbol": symbol, "brokerSymbol": broker_symbol,
        "bid": float(tick_data.bid), "ask": float(tick_data.ask),
        "last": float(tick_data.last), "time": int(tick_data.time),
        "spreadPoints": int(info.spread) if info else None,
        "digits": int(info.digits) if info else None,
    }


@app.get("/bars")
def bars(
    symbol: str,
    timeframe: str = Query(default="M15"),
    limit: int = Query(default=500, ge=10, le=2000),
    authorization: str | None = Header(default=None),
):
    authorize(authorization)
    broker_symbol = resolve_symbol(symbol)
    tf = TIMEFRAMES.get(timeframe.upper())
    if tf is None:
        raise HTTPException(status_code=400, detail="Unsupported timeframe")
    rows = mt5.copy_rates_from_pos(broker_symbol, tf, 0, limit)
    if rows is None:
        raise HTTPException(status_code=503, detail=f"MT5 rates unavailable: {mt5.last_error()}")
    return {
        "symbol": symbol, "brokerSymbol": broker_symbol,
        "timeframe": timeframe.upper(), "bars": [bar_dict(row) for row in rows],
        "timeUnit": "unix-seconds", "volumeType": "tick_volume",
        "source": "broker MT5 terminal",
    }

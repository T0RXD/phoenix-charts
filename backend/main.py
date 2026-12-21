from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from services.data import get_binance_klines
from services.indicators import add_indicators

app = FastAPI(title="Phoenix Engine", version="0.1.0")

# Permitir que el frontend React se conecte
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En producción cambia esto
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"status": "Phoenix Engine running", "version": "0.1.0"}

@app.get("/candles")
def get_candles(
    symbol: str = Query("BTCUSDT"),
    interval: str = Query("15m"),
    limit: int = Query(300)
):
    df = get_binance_klines(symbol=symbol, interval=interval, limit=limit)
    
    # Convertir a formato que Lightweight Charts entiende
    candles = []
    for _, row in df.iterrows():
        candles.append({
            "time": int(row["open_time"].timestamp()),
            "open": row["open"],
            "high": row["high"],
            "low": row["low"],
            "close": row["close"],
        })
    
    return {
        "symbol": symbol,
        "interval": interval,
        "source": "binance",
        "candles": candles
    }

@app.get("/indicators")
def get_indicators(
    symbol: str = Query("BTCUSDT"),
    interval: str = Query("15m"),
    limit: int = Query(300)
):
    df = get_binance_klines(symbol=symbol, interval=interval, limit=limit)
    df = add_indicators(df)

    # Solo devolvemos las últimas filas con indicadores
    last_rows = df.tail(50).fillna(0)

    result = []
    for _, row in last_rows.iterrows():
        result.append({
            "time": int(row["open_time"].timestamp()),
            "close": row["close"],
            "rsi": round(float(row["rsi"]), 2),
            "ema_20": round(float(row["ema_20"]), 4),
            "ema_50": round(float(row["ema_50"]), 4),
            "macd": round(float(row["macd"]), 4),
            "adx": round(float(row["adx"]), 2),
            "atr": round(float(row["atr"]), 4),
        })

    return {
        "symbol": symbol,
        "interval": interval,
        "indicators": result
    }

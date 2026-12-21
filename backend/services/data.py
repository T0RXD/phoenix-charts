from binance.client import Client
import pandas as pd

client = Client()  # Público, no necesita API key para datos históricos

def get_binance_klines(symbol: str = "BTCUSDT", interval: str = "15m", limit: int = 300):
    """
    Obtiene velas de Binance y las devuelve como DataFrame limpio.
    """
    klines = client.get_klines(symbol=symbol, interval=interval, limit=limit)

    df = pd.DataFrame(klines, columns=[
        "open_time", "open", "high", "low", "close", "volume",
        "close_time", "quote_volume", "trades", "taker_buy_base",
        "taker_buy_quote", "ignore"
    ])

    df = df[["open_time", "open", "high", "low", "close", "volume"]].copy()
    df["open_time"] = pd.to_datetime(df["open_time"], unit="ms")
    df[["open", "high", "low", "close", "volume"]] = df[["open", "high", "low", "close", "volume"]].astype(float)

    return df

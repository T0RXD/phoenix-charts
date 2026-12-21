from finta import TA
import pandas as pd

def add_indicators(df: pd.DataFrame):
    """
    Añade indicadores técnicos usando finta.
    """
    df = df.copy()

    # Indicadores más usados
    df["rsi"] = TA.RSI(df, period=14)
    df["ema_20"] = TA.EMA(df, period=20)
    df["ema_50"] = TA.EMA(df, period=50)
    df["sma_200"] = TA.SMA(df, period=200)
    macd = TA.MACD(df)
    df["macd"] = macd["MACD"]
    df["macd_signal"] = macd["SIGNAL"]
    bb = TA.BBANDS(df)
    df["bb_upper"] = bb["BB_UPPER"]
    df["bb_middle"] = bb["BB_MIDDLE"]
    df["bb_lower"] = bb["BB_LOWER"]
    df["atr"] = TA.ATR(df, period=14)
    df["adx"] = TA.ADX(df)

    return df

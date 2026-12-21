# Phoenix Engine (Backend)

Backend de datos e indicadores técnicos para Phoenix Charts.

## Fase 1 - Incluye

- Datos de Binance (velas)
- Indicadores técnicos con `finta` (RSI, EMA, MACD, Bollinger, ATR, ADX)

## Cómo levantarlo

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Endpoints

- `GET /` → Estado del servicio
- `GET /candles?symbol=BTCUSDT&interval=15m&limit=300`
- `GET /indicators?symbol=BTCUSDT&interval=15m&limit=300`

## Próximos pasos

- Conectar el frontend React a estos endpoints
- Añadir más fuentes de datos (Bybit, etc.)

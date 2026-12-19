import test from "node:test";
import assert from "node:assert/strict";
import { MARKET_CATALOG, getProviderTimeframe, normalizeBars } from "../src/lib/marketData.js";

test("normalizes millisecond provider timestamps to UTC seconds and sorts candles", () => {
  const bars = normalizeBars([
    { time: 1700000060000, open: "2", high: "3", low: "1", close: "2.5", baseVol: "10" },
    { time: 1700000000000, open: "1", high: "2", low: "0.5", close: "1.5", baseVol: "8" },
  ]);
  assert.equal(bars.length, 2);
  assert.equal(bars[0].time, 1700000000);
  assert.equal(bars[1].time, 1700000060);
  assert.equal(bars[0].volume, 8);
});

test("preserves MT5 timestamps already expressed in UTC seconds", () => {
  const bars = normalizeBars([
    { time: 1700000000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 7 },
  ], "seconds");
  assert.equal(bars[0].time, 1700000000);
});

test("drops malformed bars rather than drawing fabricated values", () => {
  const bars = normalizeBars([
    { time: 1700000000, open: 1, high: 2, low: 0.5, close: 1.5 },
    { time: 1700000060, open: "bad", high: 2, low: 0.5, close: 1.5 },
  ], "seconds");
  assert.equal(bars.length, 1);
});

test("catalog covers the requested asset classes and provider timeframes", () => {
  for (const symbol of ["XAUUSD", "NAS100", "US30", "EURUSD", "GBPUSD", "BTCUSDT", "ETHUSDT"]) {
    assert.ok(MARKET_CATALOG[symbol], `missing ${symbol}`);
  }
  assert.equal(getProviderTimeframe("XAUUSD", "15m"), "M15");
  assert.equal(getProviderTimeframe("BTCUSDT", "15m"), "15m");
});

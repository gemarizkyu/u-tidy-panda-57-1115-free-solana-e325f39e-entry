// Calm Strength Rotation — deterministic hourly Solana bars strategy.
//
// Idea: every 4 hours, rank the universe by trailing 36h return, keep only
// symbols that are also above their 36h moving average with a 36h return
// above +0.2%, and hold the top 5 at equal weight (capped at 25% each).
// When nothing qualifies the bot sits in cash instead of forcing trades,
// which is the brake that keeps a broad downtrend from compounding.
// Rebalancing only happens outside a 1.2%-of-equity band, so fees and
// slippage are paid for real rotation, not for noise. Paper replay only:
// no wallet, no signing, no network, no clock, no randomness.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK = 36; // hours of momentum
const TREND = 36; // hours for the moving-average gate
const PICKS = 5; // max simultaneous holdings
const EVERY = 4; // rebalance cadence in bars
const GATE = 0.002; // minimum trailing return to qualify
const BAND_BPS = 120n; // ignore weight drift below 1.2% of equity
const MAX_SLIPPAGE_BPS = 50;

const closes = new Map<string, number[]>();

function record(batch: Batch): void {
  for (const bar of batch.bars) {
    const series = closes.get(bar.symbol) ?? [];
    series.push(Number(bar.c));
    if (series.length > LOOKBACK + TREND + 8) series.shift();
    closes.set(bar.symbol, series);
  }
}

function mean(values: number[]): number {
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

function targetWeights(state: BarsState): Map<string, number> {
  const scored: Array<{ symbol: string; score: number }> = [];
  for (const symbol of state.symbols.keys()) {
    const series = closes.get(symbol);
    if (!series || series.length < 7) continue;
    const lookback = Math.min(LOOKBACK, series.length - 1);
    const last = series[series.length - 1];
    const momentum = last / series[series.length - 1 - lookback] - 1;
    const trendWindow = series.slice(-Math.min(TREND, series.length));
    if (momentum <= GATE) continue;
    if (last < mean(trendWindow)) continue;
    scored.push({ symbol, score: momentum });
  }
  scored.sort((a, b) => b.score - a.score || (a.symbol < b.symbol ? -1 : 1));
  const picks = scored.slice(0, PICKS);
  const weights = new Map<string, number>();
  if (picks.length === 0) return weights;
  const cap = state.hello.caps.max_weight_bps / 10_000;
  const weight = Math.min(cap, 1 / picks.length);
  for (const pick of picks) weights.set(pick.symbol, weight);
  return weights;
}

function rebalance(state: BarsState): OrderInput[] {
  const weights = targetWeights(state);
  const equity = state.equity;
  if (equity <= 0n) return [];
  const band = (equity * BAND_BPS) / 10_000n;
  const sells: OrderInput[] = [];
  const buys: OrderInput[] = [];
  let sellProceeds = 0n;
  for (const symbol of state.symbols.keys()) {
    const held = state.positions.get(symbol);
    const qty = held ? held.qty : 0n;
    const current = qty > 0n ? state.value(symbol, qty) : 0n;
    const weight = weights.get(symbol) ?? 0;
    const target = BigInt(Math.floor(weight * 1_000_000)) * equity / 1_000_000n;
    const diff = target - current;
    if (diff > band) {
      const room = state.weightRoom(symbol);
      const amount = diff < room ? diff : room;
      if (amount > band) {
        buys.push({
          side: 'buy',
          symbol,
          notional_quote_units: amount,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        });
      }
    } else if (diff < -band && qty > 0n && current > 0n) {
      const sellValue = -diff;
      const sellQty = sellValue >= current ? qty : (qty * sellValue) / current;
      if (sellQty > 0n) {
        sells.push({
          side: 'sell',
          symbol,
          qty: sellQty,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        });
        sellProceeds += sellValue;
      }
    }
  }
  // Never promise buys beyond cash plus most of the expected sell proceeds.
  let budget = state.cash + (sellProceeds * 9n) / 10n;
  const funded: OrderInput[] = [];
  for (const buy of buys) {
    if (buy.side !== 'buy') continue;
    const want = BigInt(buy.notional_quote_units);
    const amount = want < budget ? want : budget;
    if (amount > 1_000_000n) {
      funded.push({ ...buy, notional_quote_units: amount });
      budget -= amount;
    }
  }
  return [...sells, ...funded].slice(0, state.hello.caps.max_orders_per_bar);
}

await runBars({
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    record(batch);
    if (state.warmingUp) return [];
    const scoredSeq = batch.seq - state.warmupBars;
    if (scoredSeq % EVERY !== 0) return [];
    return rebalance(state);
  },
});

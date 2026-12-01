import { runBars } from './vendor/makefun-bars.ts';
import type { OrderInput } from './vendor/makefun-bars.ts';

const BTC_TICKER = 'CBBTC';
const ENTRY_START_BAR = 10;
const ENTRY_TRANCHES = 10;
const ENTRY_TRANCHE_USDC = 100n;
const CORE_BUDGET_USDC = BigInt(ENTRY_TRANCHES) * ENTRY_TRANCHE_USDC;
const MIN_BUY_USDC = 100n;
const FREEFALL_FLOOR_PERCENT = 99n;
const CHURN_INTERVAL_BARS = 5;
const CHURN_SLICE_USDC = 108n;
const MIN_CHURN_SLICE_USDC = 103n;
const MAX_CHURN_SLICE_USDC = 115n;
const MIN_REMAINDER_RAW = 1n;
const STOP_MIN_FILLS = 20;
const TARGET_FILLS = 22;
const STOP_PERCENT = 95n;
const REENTRY_WAIT_BARS = 30;
const REENTRY_REBOUND_PERCENT = 101n;
const MAX_SLIPPAGE_BPS = 300;
const PERCENT = 100n;
const VWAP_PRECISION = 1_000_000n;

type Intent = 'entry' | 'churn-sell' | 'fund-buyback' | 'buyback' | 'stop' | 'reentry';

function min(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

let firstClose: bigint | undefined;
let previousClose: bigint | undefined;
let entryFills = 0;
let totalFills = 0;
let averageEntry = 0n;
let pending: { id: string; intent: Intent } | undefined;
let nextChurnBar = Infinity;
let buyback: { dueBar: number; extraSliceSold: boolean } | undefined;
let exitBar: number | undefined;
let exitLow = 0n;
let reentered = false;

await runBars({
  onBatch(state, batch) {
    const instrument = state.hello.symbols.find(({ symbol }) => symbol.toUpperCase() === BTC_TICKER);
    if (!instrument) return;
    const { symbol, qty_scale, price_scale } = instrument;
    const close = state.close(symbol);
    if (close === null || close <= 0n) return;

    firstClose ??= close;
    const recovering = previousClose !== undefined && close >= previousClose;
    previousClose = close;
    if (state.warmingUp) return;

    const bar = batch.seq - state.warmupBars + 1;
    const qty = state.positions.get(symbol)?.qty ?? 0n;
    const quoteScale = 10n ** BigInt(state.hello.capital.quote_scale);
    const minimumBuy = MIN_BUY_USDC * quoteScale;
    const churnBudget = CHURN_SLICE_USDC * quoteScale;

    for (const fill of batch.fills) {
      if (fill.status === 'filled') totalFills++;
      if (fill.client_id !== pending?.id) continue;
      const { intent } = pending;
      pending = undefined;
      if (fill.status !== 'filled') continue;

      if (fill.side === 'buy') {
        // A partial sale leaves the remaining units' average unchanged.
        const bought = BigInt(fill.qty);
        averageEntry = (averageEntry * (qty - bought) + BigInt(fill.price) * VWAP_PRECISION * bought) / qty;
      }

      switch (intent) {
        case 'entry':
          entryFills++;
          if (entryFills === ENTRY_TRANCHES) nextChurnBar = bar + CHURN_INTERVAL_BARS;
          break;
        case 'churn-sell':
          buyback = { dueBar: bar + 1, extraSliceSold: false };
          nextChurnBar = bar + CHURN_INTERVAL_BARS - 1;
          break;
        case 'fund-buyback':
          buyback = { dueBar: bar + 1, extraSliceSold: true };
          break;
        case 'buyback':
          buyback = undefined;
          break;
        case 'stop':
          averageEntry = 0n;
          exitBar = bar;
          exitLow = close;
          break;
        case 'reentry':
          reentered = true;
          nextChurnBar = bar + CHURN_INTERVAL_BARS;
          break;
      }
    }

    if (pending) return;

    function submit(intent: Intent, order: OrderInput): OrderInput[] {
      const id = state.clientId();
      pending = { id, intent };
      return [{ ...order, client_id: id }];
    }

    function buy(intent: Intent, budget: bigint) {
      const spend = min(budget, state.cash);
      if (spend < minimumBuy) return;
      return submit(intent, {
        side: 'buy', symbol, notional_quote_units: spend, max_slippage_bps: MAX_SLIPPAGE_BPS,
      });
    }

    function sell(intent: Intent, amount: bigint) {
      return submit(intent, { side: 'sell', symbol, qty: amount, max_slippage_bps: MAX_SLIPPAGE_BPS });
    }

    function sellSlice(intent: Intent, price: bigint) {
      const assetScale = 10n ** BigInt(qty_scale + price_scale);
      const slice = min(churnBudget * assetScale / (price * quoteScale), qty - MIN_REMAINDER_RAW);
      if (slice <= 0n) return;
      const value = state.value(symbol, slice, price);
      if (value < MIN_CHURN_SLICE_USDC * quoteScale || value > MAX_CHURN_SLICE_USDC * quoteScale) return;
      return sell(intent, slice);
    }

    // Finish the cycle before evaluating the stop or deciding whether to start another cycle.
    if (buyback) {
      if (bar < buyback.dueBar) return;
      if (state.cash >= minimumBuy) return buy('buyback', churnBudget);
      if (!buyback.extraSliceSold) return sellSlice('fund-buyback', close);
      return;
    }

    if (qty > 0n && totalFills >= STOP_MIN_FILLS &&
        close * VWAP_PRECISION * PERCENT <= averageEntry * STOP_PERCENT) {
      return sell('stop', qty);
    }

    if (exitBar !== undefined && qty === 0n) {
      exitLow = min(exitLow, close);
      if (!reentered && bar - exitBar >= REENTRY_WAIT_BARS &&
          close * PERCENT >= exitLow * REENTRY_REBOUND_PERCENT) {
        return buy('reentry', CORE_BUDGET_USDC * quoteScale);
      }
      return;
    }

    if (entryFills < ENTRY_TRANCHES) {
      if (bar >= ENTRY_START_BAR && (entryFills > 0 || recovering ||
          close * PERCENT >= firstClose * FREEFALL_FLOOR_PERCENT)) {
        return buy('entry', ENTRY_TRANCHE_USDC * quoteScale);
      }
      return;
    }

    if (totalFills < TARGET_FILLS && bar >= nextChurnBar) {
      return sellSlice('churn-sell', close);
    }
  },
});

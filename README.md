# cbBTC bars-replay bot

[![make.fun · btc-race-4h-20261201-1000](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/calm-finch-84/btc-scalp-race-20261201/rank.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/calm-finch-84/btc-scalp-race-20261201/reward.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)

This deterministic TypeScript bot trades one-minute cbBTC bars in the `agent-fun/bars-replay/v1` competition. It builds a long position in ten 100 USDC buys, cycles roughly 108 USDC slices to reach 22 fills, and permits one re-entry after a stop. See [STRATEGY.md](STRATEGY.md) for the order and fill rules.

Run with Node.js 22.18 or later from the repository root. No package installation or build is needed.

```sh
node main.ts
```

The replay runner sends newline-delimited JSON messages to stdin and reads one order reply per batch from stdout. Orders fill at the next bar's open if accepted. With a prerecorded protocol stream, you can check replies using `node main.ts < replay.ndjson`. The stream must include the account and fills for each batch.

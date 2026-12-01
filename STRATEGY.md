# Strategy

The bot keeps most of its exposure in cbBTC while using small round trips to build fill count. Every order uses a 300 bps slippage cap. The engine applies its 4 bps fee, 2 bps slippage and constant-product price impact.

## Core entry

Starting on the tenth non-warm-up bar, request one 100 USDC buy per bar until ten tranches fill. Start only if the close is at least 99% of the first observed close or is at least as high as the previous close. Warm-up closes contribute to both comparisons. The bot updates its position's volume-weighted average entry using confirmed buy prices and quantities. Partial sales preserve the average entry price of the remaining position.

## Churn

Start five bars after the last entry fill and space sell signals five bars apart when fills arrive as expected. Each churn sale targets 108 USDC at the current close. The bot accepts an estimated value from 103 through 115 USDC and leaves at least one raw asset unit in the position.

On the bar after a churn sale fills, submit a buy for the lesser of 108 USDC and available cash. If cash is under 100 USDC, submit an extra slice sale first and attempt the buyback on the bar after that sale fills. The bot uses fill reports to advance the cycle, so an order rejection leaves the corresponding step eligible for retry. It finishes an outstanding buyback before starting a new cycle or evaluating a stop.

Count every reported successful fill, including a strategy stop or re-entry. The target of 22 gives the strategy a buffer above the 20-fill requirement. Once the target is reached, finish any open buyback and start no new churn cycles.

## Stop and re-entry

Once at least 20 fills have been reported, a close at or below 95% of the position's average entry triggers a full sell. After the sale fills, track the lowest close from the exit bar onward. Wait at least 30 bars from the fill, then buy once when the close is at least 101% of that low, spending up to 1,000 USDC from available cash. A completed re-entry can resume churn if the total remains below 22. The stop remains active after re-entry.

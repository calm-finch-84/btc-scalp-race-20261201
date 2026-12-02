# Strategy

The bot keeps most of its exposure in cbBTC while using small round trips to build fill count. Every order uses a 300 bps slippage cap. The engine applies its 4 bps fee, 2 bps slippage and constant-product price impact.

## Core entry

Starting on the second non-warm-up bar, request one 100 USDC buy per bar until ten tranches fill. Start only if the close is at least 99% of the first observed close or is at least as high as the previous close. Warm-up closes contribute to both comparisons. The bot updates its position's volume-weighted average entry using confirmed buy prices and quantities. Partial sales preserve the average entry price of the remaining position.

## Churn

Start five bars after the last entry fill and space sell signals five bars apart when fills arrive as expected. Each churn sale targets 108 USDC at the current close. The bot accepts an estimated value from 103 through 115 USDC and leaves at least one raw asset unit in the position.

On the bar after a churn sale fills, submit a buy for the lesser of 108 USDC and available cash. If cash is under 100 USDC, sell another valid slice and try again on the bar after that sale fills. Repeat as needed. An order rejection leaves the corresponding step eligible for retry. If cash is still below the minimum and no valid slice can be sold at the current close, cancel the buyback and resume the normal stop and churn rules.

Count every reported successful fill, including a strategy stop or re-entry. The target of 22 gives the strategy a buffer above the 20-fill requirement. Once the target is reached, continue any open buyback under the same funding rules and start no new churn cycles.

## Stop and re-entry

Once at least 20 fills have been reported, a close at or below 95% of the position's average entry triggers a full sell. After the sale fills, track the lowest close from the exit bar onward. Wait at least 30 bars from the fill, then buy once when the close is at least 101% of that low, spending up to 1,000 USDC from available cash. The re-entry fill starts a fresh average entry price for the stop. The next churn cycle would be eligible five bars after the re-entry fill if the fill count were below 22. With the current thresholds, the stop and re-entry fills bring the total to at least 22.

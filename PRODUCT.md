# Product

Written from the project owner's brief in conversation, not from an interview. Lines marked (assumed) are inferences to confirm.

## What it is

A public, open-source page that answers one question: what does it cost to trade MON on each exchange, hour by hour? It compares Monad's on-chain order books (Kuru, Crystal) with centralized exchanges (Binance, Bybit, OKX, Coinbase, Kraken).

The numbers come from order books recorded with [monte](https://github.com/monad-xyz/monte), used as-is, and from monte's own hourly stats. Using monte is the point of the project.

## What it measures

Everything is measured inside the same band for every venue: 2% from the best price on the side being traded, sampled every 10 seconds (`run/extra_stats.py`, built on monte's signals).

- Cost of an order by size, to buy and to sell, in dollars and basis points.
- Depth within 2%, the usual yardstick for market makers.
- How much of the hour each size could be filled, and the worst sampled moment.
- Spread and traded volume, from monte's own hourly stats.

Not yet: fees, futures, Monad pools, raw recordings for download.

## Who it is for

- People judging whether MON liquidity is healthy: teams building on Monad (Kuru, Crystal), market makers, exchange listing teams, analysts. (assumed)
- People and bots choosing where to trade a given size of MON. (assumed)
- AI agents, through a connector that returns the same numbers with units and a time.

## What it is not

- Not a business. No paid tier, no sign-up.
- Not trading advice and not a trading tool. It reports measured costs.
- Not related to WaterLeMON.

## Stage

Proof of concept on one laptop, to get feedback before paying for a server. History starts 16 Dec 2026 and has gaps when the laptop sleeps. Kuru's book is partial until it is recorded from its deployment block.

## Voice

Plain and factual. Everyday words first, the trader's term second ("spread: the gap between the best buy and best sell price"). Sentence case. No marketing words. Every number says its unit, its order size and its hour. Caveats are stated next to the number they affect.

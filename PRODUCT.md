# Product

Written from the project owner's brief in conversation, not from an interview. Lines marked (assumed) are inferences to confirm.

## What it is

A public, open-source page that answers one question: what does it cost to trade MON on each exchange, hour by hour? It compares Monad's on-chain order books (Kuru, Crystal) with centralized exchanges (Binance, Bybit, OKX, Coinbase, Kraken).

The numbers come from order books recorded with [monte](https://github.com/monad-xyz/monte), used as-is, and from monte's own hourly stats. Using monte is the point of the project.

## Who it is for

- People who trade MON and want to know where an order of a given size is cheapest. (assumed)
- Token and exchange teams on Monad who want a neutral view of their order-book depth against the big venues. (assumed)
- AI agents, through a connector that returns the same numbers with units and a time.

## What it is not

- Not a business. No paid tier, no sign-up.
- Not trading advice and not a trading tool. It reports measured costs.
- Not related to WaterLeMON.

## Stage

Proof of concept on one laptop, to get feedback before paying for a server. History starts 16 Dec 2026 and has gaps when the laptop sleeps. Kuru's book is partial until it is recorded from its deployment block.

## Voice

Plain and factual. Everyday words first, the trader's term second ("spread: the gap between the best buy and best sell price"). Sentence case. No marketing words. Every number says its unit, its order size and its hour. Caveats are stated next to the number they affect.

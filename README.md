# mon-liquidity

How much does it cost to trade MON on each venue, right now and over time?

Live page: https://mon-liquidity.vercel.app

This is a proof of concept. It runs [monte](https://github.com/monad-xyz/monte)'s
recorders on one machine, turns the recordings into hourly numbers, and shows
them on a page and to AI agents.

Monte is used as-is. Nothing here changes it. The workflow in
`.github/workflows/build-monte.yml` compiles a pinned monte commit and the
machine that records downloads the result.

## What is measured

Every hour, for each venue, from the recorded order book sampled every 10 seconds:

- **Cost by order size** ($100 to $100,000): what an order pays beyond the middle
  price, in basis points, buying and selling apart, plus the worst sampled moment.
- **Depth within 2%**: dollars of orders resting within 2% of the best price, per side.
- **Fill share**: how much of the hour each size fits inside that 2% band.
- Best-price spread, amount traded, number of trades and price (monte's own hourly stats).

Every venue is measured inside the same band, 2% from the best price. Fees are
left out by default. "With fees" adds each venue's taker fee for a new account,
taken from monte's own fee table. A Uniswap pool's fee is part of its price, so
it is always counted. Funding on futures and network fees are not counted.

Venues: Kuru and Crystal on Monad; Coinbase, Kraken, Binance, Bybit and OKX spot;
Binance, Bybit, OKX and Lighter futures. The Uniswap v3 and v4 MON/USDC pools on
Monad are set up but switched off (see Known gaps).

## Use it from an AI agent

The same numbers are served as a [Model Context Protocol](https://modelcontextprotocol.io)
server. It is read-only and needs no login:

    https://mon-liquidity.vercel.app/api/mcp

The quickest way is to paste this into your coding agent. It reads the skill file
([`web/skill.md`](web/skill.md)), adds the server, checks it and keeps the skill:

    Set up the MON liquidity MCP server. Read https://mon-liquidity.vercel.app/skill.md and follow it: add the server, check that it answers, and save the skill. Then tell me what a $10,000 MON trade costs on each venue.

Or add it by hand:

- Claude Code: `claude mcp add --transport http mon-liquidity https://mon-liquidity.vercel.app/api/mcp`
- Codex: `codex mcp add mon-liquidity --url https://mon-liquidity.vercel.app/api/mcp`
- Grok Build: `grok mcp add --transport http mon-liquidity https://mon-liquidity.vercel.app/api/mcp`
- Any other app that speaks MCP over HTTP (the Claude and ChatGPT apps call it a connector): use the address as the server URL.

Tools: `list_venues`, `get_trading_cost` (one size, every venue), `get_cost_curve` (every size, every venue), `get_depth`, `get_history`.

The page at https://mon-liquidity.vercel.app/ai has the same prompt and commands, and answers five trader questions live.

The numbers can also be downloaded from https://mon-liquidity.vercel.app/data, as a CSV (`/api/csv`, one row per venue, hour and order size) or as JSON (`/api/stats`).

## Known gaps

- It records on one laptop, so hours go missing when it sleeps. Seven days are kept.
- Kuru's book is partial: orders placed before recording began are missing until
  they change, so its cost reads higher than it really is.
- Hyperliquid is not recorded yet.
- The Uniswap pools are not recorded yet: on the free public Monad network address,
  four on-chain recorders from one machine get refused. They need their own address
  (`MON_POOLS_RPC_URL`, see `run/start.sh`).

## Layout

- `run/` starts the recorders (`start.sh`), computes the hourly numbers
  (`hourly.sh`, `extra_stats.py`) and loads them into the database.
- `web/` is the site (`index.html`: the scoreboard, `/data` and `/ai`), the JSON and CSV endpoints (`api/stats.js`, `api/csv.js`) and the
  AI connector (`api/mcp.js`). The venue table is `web/lib/venues.js`. The guided tour on the site uses
  [driver.js](https://driverjs.com) (MIT), kept in `web/vendor/`.

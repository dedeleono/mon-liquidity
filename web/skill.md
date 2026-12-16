---
name: mon-liquidity
description: Hourly cost-to-trade and order book depth for the MON token on Monad venues (Kuru, Crystal) and on big exchanges, spot and perps, through the mon-liquidity MCP server. Use when asked what a MON trade costs, where to execute a given size, how deep a venue is, whether spot or perps is cheaper, or how MON liquidity changed over the day.
---

# MON liquidity

Numbers about trading the MON token: what an order costs and how much can be traded, per venue and per hour. They are measured from order books recorded with [monte](https://github.com/monad-xyz/monte) and served by a read-only MCP server. It is free and needs no login or key.

    https://mon-liquidity.vercel.app/api/mcp

The site for people is https://mon-liquidity.vercel.app.

## Set up (once)

1. Add the MCP server, using the line for the agent you are. If a server named `mon-liquidity` is already there, skip this step.
   - Claude Code: `claude mcp add --transport http mon-liquidity https://mon-liquidity.vercel.app/api/mcp`
   - Codex: `codex mcp add mon-liquidity --url https://mon-liquidity.vercel.app/api/mcp`
   - Grok Build: `grok mcp add --transport http mon-liquidity https://mon-liquidity.vercel.app/api/mcp`
   - Any other agent: register a remote MCP server named `mon-liquidity`, type HTTP (also called Streamable HTTP), at the address above, with no authentication. Where a config file is used, the usual shape is `{"mcpServers": {"mon-liquidity": {"url": "https://mon-liquidity.vercel.app/api/mcp"}}}`.
2. Keep this file so you know how to use the server later. If you support Agent Skills, save an exact copy as `mon-liquidity/SKILL.md` in your skills folder (Claude Code: `~/.claude/skills/`, Codex: `~/.codex/skills/`), creating the folder if it is not there. Download it rather than retyping it: `curl -fsSL https://mon-liquidity.vercel.app/skill.md -o <skills folder>/mon-liquidity/SKILL.md`. If your agent has no skills, skip this step.
3. Check it. Many agents only load a new server after a restart. If the `mon-liquidity` tools are not available to you yet, say so and ask the user to restart or reload, then call `list_venues`.
4. Tell the user in two or three lines what you added and where. Change nothing else on their machine.

## Tools

| Tool | Use it for | Inputs |
| --- | --- | --- |
| `list_venues` | What is tracked, fees, which hours exist, known gaps. Call it first. | none |
| `get_trading_cost` | One order size on every venue in one hour, cheapest first: cost, buying and selling apart, the worst moment, who cannot fill it. | `size_usd`, `market`, `hour`, `include_fees` |
| `get_cost_curve` | Every order size on every venue in one hour, and the largest size each venue fills. Use it for slippage and price impact. | `market`, `hour`, `include_fees` |
| `get_depth` | Dollars of buy orders and of sell orders within 2% of the best price, the best-price spread, volume and price, per venue. | `market`, `hour` |
| `get_history` | One venue hour by hour for one order size. Use it for trends. | `instrument`, `size_usd`, `include_fees`, `last_hours` |

- `market` is `spot` or `futures` (perpetual contracts). To compare spot with perps, call the tool once for each.
- `size_usd` is one of 100, 1000, 10000, 25000, 50000, 100000. For another size, use `get_cost_curve`, read the two sizes around it, and say that you did.
- `hour` is UTC, like `2026-12-16T04`. Leave it out unless the user names an hour: the server then picks the latest finished hour with the most venues recorded. Do not pass the current hour, it is not finished yet.
- `instrument` comes from `list_venues`, like `KURU2.MONUSDC` or `BINANCE.MONUSDT`.

## How to read the numbers

- Cost is what an order pays beyond the middle price, in basis points (1 bp is 0.01%). It is the average of buying and selling. Dollars = order size × bps ÷ 10,000.
- Only orders within 2% of the best price are counted, the same band for every venue. A size is fillable on a venue when it fits inside that band for at least half of the hour. When a size is not fillable, say so. Do not estimate a cost for it.
- Fees are left out unless `include_fees` is true. Then each venue's taker fee for a new account with no discounts is added, so bigger accounts pay less than shown.
- Depth is dollars resting inside the band, averaged over the hour. Buy orders are room to sell into, sell orders are room to buy from.
- Each book is sampled every 10 seconds. `worst_moment_bps` is the most expensive sample of the hour.

## How to answer

- Always give the hour (UTC) the numbers are from. They are hourly, not live.
- Give bps and dollars together for the size asked about.
- Pass on any `caveat` the server returns. The standing ones:
  - Kuru's recorded book is partial, so its cost reads higher and its depth lower than they really are.
  - This is a proof of concept recording on one laptop, so hours can be missing. Seven days are kept.
  - Funding on perps and network fees on Monad are not counted.
- These are measurements, not advice. Do not tell the user what to trade.

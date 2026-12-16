# mon-liquidity

How much does it cost to trade MON on each exchange, right now and over time?

This is a proof of concept. It runs [monte](https://github.com/monad-xyz/monte)'s
recorders on one machine, turns the recordings into hourly cost-to-trade numbers,
and shows them on a page.

Monte is used as-is. Nothing here changes it. The workflow in
`.github/workflows/build-monte.yml` compiles a pinned monte commit and the
machine that records downloads the result.

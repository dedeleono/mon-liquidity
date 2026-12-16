#!/usr/bin/env python3
"""Hourly liquidity numbers that monte's own hourly stats do not include.

Built from monte's signals and replayed with monte's signal_sampling program,
exactly like monte's hourly stats, one replay per market and hour:

  - depth within 2% of the best price, on each side
  - how much of the hour each order size could be filled within 2%
  - the cost of buying and of selling each order size, separately
  - the worst sampled moment's spread for each order size

Every venue is measured inside the same band: 2% from the best price on the
side being traded. Monte's replay keeps only +-2% from the middle price for
exchange books by default but the whole book for on-chain order books, so
walking "the whole book" would compare unlike things. Here the exchange books
are kept wider (FEED_DEPTH_BPS) and the 2% band is applied to all of them.

The book is sampled every 10 seconds. Results are cached as one JSON file per
market and hour under out/extra/, then loaded into the database.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "monte" / "src"))

from monte.market_data.colo import sibling_catalog_root  # noqa: E402
from monte.signal_sampling import EndSampler, SignalSamplingSpec  # noqa: E402
from monte.signal_sampling.historical_research import (  # noqa: E402
    HistoricalResearchClient,
    HistoricalResearchConfig,
)
from monte.signals import (  # noqa: E402
    Aggregate,
    BookField,
    Constant,
    Expression,
    PriceForNotional,
    TimeClock,
)

SAMPLE_SECONDS = 10
WARMUP_NS = 900 * 1_000_000_000  # same warmup as monte's hourly stats
HOUR_NS = 3600 * 1_000_000_000
BAND_BPS = 200  # "within 2%"
FEED_DEPTH_BPS = 1000  # how much of an exchange book the replay keeps, from the middle price
UNCAPPED = ("KURU2.", "CRYSTAL.")  # order-by-order books: monte keeps all of them already
ORDER_SIZES = (100, 1_000, 10_000, 25_000, 50_000, 100_000)  # as in monte's hourly stats
# Depth is read off a ladder: for each rung, the share of samples in which that
# many dollars sat within the band.
# Rungs are about 20% apart from $500 to $5M, so the estimate is good to roughly a tenth.
# A few rungs below $500 keep a nearly empty book from reading as a few hundred dollars.
DEPTH_LADDER = tuple(sorted({10.0, 25.0, 50.0, 100.0, 200.0, 350.0} | {float(f"{500 * 1.2 ** k:.2g}") for k in range(52)}))
TABLE = "hourly_liquidity_extra"


def signals_for(instrument: str, start_ns: int) -> dict[str, Aggregate]:
    clock = TimeClock(SAMPLE_SECONDS)
    bid = BookField(instrument, "bid", "price", 0)
    ask = BookField(instrument, "ask", "price", 0)

    def agg(signal, mode):
        return Aggregate(signal, mode, clock, start_ns=start_ns)

    def price(target, side, band=BAND_BPS):
        return PriceForNotional(
            instrument=instrument, target_notional=target, metric=side,
            invalid_if_out_of_size=True, max_depth_bps=band,
        )

    out = {
        "ticks": agg(Constant(1), "count"),
        "book": agg(Expression("(s0+s1)/2", [bid, ask]), "count"),
    }
    for n in ORDER_SIZES:
        b, a = price(n, "bid"), price(n, "ask")
        # cost against the middle of the best prices, in basis points, while the size fits in the band
        out[f"buy_{n}"] = agg(Expression("(s2-(s0+s1)/2)/((s0+s1)/2)*10000", [bid, ask, a]), "mean")
        out[f"sell_{n}"] = agg(Expression("((s0+s1)/2-s2)/((s0+s1)/2)*10000", [bid, ask, b]), "mean")
        out[f"worst_{n}"] = agg(Expression("(s1-s0)/((s1+s0)/2)*10000", [b, a]), "max")
        out[f"buyup_{n}"] = agg(a, "count")
        out[f"sellup_{n}"] = agg(b, "count")
        out[f"up_{n}"] = agg(Expression("s0+s1", [b, a]), "count")
    for d in DEPTH_LADDER:
        out[f"bid_{d}"] = agg(price(d, "bid"), "count")
        out[f"ask_{d}"] = agg(price(d, "ask"), "count")
    return out


def depth_estimate(shares: list[float], book_share: float) -> float | None:
    """Average dollars within the band, from the ladder's shares (trapezoid rule)."""
    total, prev_size, prev_share = 0.0, 0.0, book_share
    for size, share in zip(DEPTH_LADDER, shares):
        total += (size - prev_size) * (prev_share + share) / 2
        prev_size, prev_share = size, share
    return total / book_share


def compute(client: HistoricalResearchClient, instrument: str, day: date, hour: int, tmp: Path) -> dict | None:
    start_ns = int(datetime(day.year, day.month, day.day, hour, tzinfo=timezone.utc).timestamp()) * 1_000_000_000
    signals = signals_for(instrument, start_ns)
    out_path = tmp / f"{instrument}-{hour:02d}.csv"
    unique = list({signal.id: signal for signal in signals.values()}.values())  # some rungs equal an order size
    spec = SignalSamplingSpec(
        signals=unique, output_signals=unique, samplers=[EndSampler()],
        init_ts=start_ns - WARMUP_NS, start_ts=start_ns, end_ts=start_ns + HOUR_NS,
        output_path=out_path, output_format="csv",
        feed_settings=None if instrument.startswith(UNCAPPED) else {instrument: {"max_book_depth_bps": FEED_DEPTH_BPS}},
    )
    client.sample_signals(spec, output_path=out_path, fetch=False)
    with out_path.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    out_path.unlink(missing_ok=True)
    if len(rows) != 1:
        return None

    def num(name):
        raw = rows[0][signals[name].id]
        return float(raw) if raw else None

    ticks, book = num("ticks") or 0, num("book") or 0
    if not ticks or not book:
        return None
    share = lambda name: round((num(name) or 0) / book, 4)  # of the time a book was there  # noqa: E731
    r2 = lambda v: None if v is None else round(v, 2)  # noqa: E731
    bid_shares = [share(f"bid_{d}") for d in DEPTH_LADDER]
    ask_shares = [share(f"ask_{d}") for d in DEPTH_LADDER]
    return {
        "samples": int(ticks),
        "book": round(book / ticks, 4),  # share of the hour with a two-sided book
        "band_bps": BAND_BPS,
        "depth_bid": r2(depth_estimate(bid_shares, 1.0)),
        "depth_ask": r2(depth_estimate(ask_shares, 1.0)),
        "depth_capped": bid_shares[-1] > 0 or ask_shares[-1] > 0,  # more than the top rung at times
        "sizes": {
            str(n): {"buy": r2(num(f"buy_{n}")), "sell": r2(num(f"sell_{n}")), "worst": r2(num(f"worst_{n}")),
                     "up": share(f"up_{n}"), "buy_up": share(f"buyup_{n}"), "sell_up": share(f"sellup_{n}")}
            for n in ORDER_SIZES
        },
    }


def load(database_url: str, cache: Path) -> int:
    files = sorted(cache.glob("*/*.json"))
    if not files:
        return 0
    values = []
    for f in files:
        instrument, hour = f.stem.rsplit("-", 1)
        body = f.read_text(encoding="utf-8")
        assert "$j$" not in body and "'" not in instrument
        values.append(f"('{instrument}', DATE '{f.parent.name}', {int(hour)}, $j${body}$j$::jsonb)")
    sql = (
        f"CREATE TABLE IF NOT EXISTS {TABLE} (instrument text NOT NULL, date date NOT NULL, hour smallint NOT NULL, "
        f"data jsonb NOT NULL, PRIMARY KEY (instrument, date, hour));\n"
        f"INSERT INTO {TABLE} (instrument, date, hour, data) VALUES\n" + ",\n".join(values) +
        "\nON CONFLICT (instrument, date, hour) DO UPDATE SET data = EXCLUDED.data;\n"
    )
    subprocess.run(["psql", database_url, "-v", "ON_ERROR_STOP=1", "-q", "-f", "-"], input=sql, text=True, check=True,
                   stdout=subprocess.DEVNULL)
    return len(files)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--date", required=True, help="UTC day, YYYY-MM-DD")
    ap.add_argument("--stats-csv", required=True, help="monte's hourly stats for that day: says which hours have data")
    ap.add_argument("--market-data-root", required=True)
    ap.add_argument("--signal-sampling-binary", required=True)
    ap.add_argument("--cache", default=str(ROOT / "out" / "extra"))
    ap.add_argument("--jobs", type=int, default=2)
    ap.add_argument("--redo", action="store_true", help="recompute hours that are already cached")
    ap.add_argument("--load", action="store_true", help="load every cached hour into the database (MARKET_STATS_DATABASE_URL)")
    args = ap.parse_args()

    day = date.fromisoformat(args.date)
    cache = Path(args.cache) / args.date
    cache.mkdir(parents=True, exist_ok=True)
    with open(args.stats_csv, newline="", encoding="utf-8") as handle:
        todo = [(r["instrument"], int(r["hour"])) for r in csv.DictReader(handle) if r["date"] == args.date]
    todo = [(i, h) for i, h in todo if args.redo or not (cache / f"{i}-{h:02d}.json").exists()]

    root = Path(args.market_data_root)
    client = HistoricalResearchClient(HistoricalResearchConfig(
        colo="poc", market_data_root=root, catalog_root=sibling_catalog_root(root, "poc"),
        signal_sampling_binary_path=args.signal_sampling_binary,
    ))
    done = failed = 0
    with tempfile.TemporaryDirectory(prefix="mon-extra-") as tmp, ThreadPoolExecutor(max_workers=args.jobs) as pool:
        def one(task):
            instrument, hour = task
            try:
                return task, compute(client, instrument, day, hour, Path(tmp))
            except Exception as error:  # an hour monte cannot replay is skipped, like --keep-going
                detail = (getattr(error, "stderr", None) or str(error)).strip().splitlines()[-1][-300:]
                print(f"{instrument} hour {hour}: {detail}", file=sys.stderr)
                return task, None
        for (instrument, hour), result in pool.map(one, todo):
            if result is None:
                failed += 1
                continue
            (cache / f"{instrument}-{hour:02d}.json").write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
            done += 1
    print(f"{args.date}: {done} computed, {failed} skipped, {len(todo) - done - failed} left")
    if args.load:
        url = os.environ.get("MARKET_STATS_DATABASE_URL")
        if not url:
            print("no MARKET_STATS_DATABASE_URL: nothing loaded", file=sys.stderr)
            return 1
        print(f"{args.date}: {load(url, Path(args.cache))} hours in the database")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

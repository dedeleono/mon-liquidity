// GET /api/stats
// Reads monte's hourly_market_stats table (written by monte's own
// hourly_market_stats_db.py) and hourly_liquidity_extra (written by
// run/extra_stats.py), and returns seven days of complete hours per market.
//
// Per hour:
//   t, gap (best-price spread, bps), spread[] (monte's whole-book spread per size, bps),
//   notional, trades, price
//   x: measured inside 2% of the best price on each side, the same for every venue
//     book   share of the hour with a two-sided book recorded
//     bid, ask   dollars resting within the band (average), more: true if above $5M at times
//     s[]    per size: [buy bps, sell bps, worst spread bps, share fillable both sides,
//            share fillable to buy, share fillable to sell]
import { neon } from '@neondatabase/serverless';

const SIZES = [100, 1000, 10000, 25000, 50000, 100000];
const num = (v) => (v === null || v === undefined ? null : Number(v));

export default async function handler(req, res) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    res.status(503).json({ error: 'The database is not connected yet.' });
    return;
  }
  try {
    const sql = neon(url);
    const rows = await sql`
      SELECT instrument,
             to_char(date, 'YYYY-MM-DD') AS day,
             hour,
             trade_count, notional, avg_bbo_spread_bps,
             spread_bps_100, spread_bps_1000, spread_bps_10000, spread_bps_25000, spread_bps_50000, spread_bps_100000,
             start_price
      FROM hourly_market_stats
      WHERE (date + make_interval(hours => hour::int)) >= (now() AT TIME ZONE 'utc') - interval '7 days'
        AND (date + make_interval(hours => hour::int + 1)) <= (now() AT TIME ZONE 'utc')
        AND update_count > 0
      ORDER BY instrument, date, hour`;

    // the extra numbers arrive a moment after monte's; an older database has no such table
    let extra = [];
    try {
      extra = await sql`
        SELECT instrument, to_char(date, 'YYYY-MM-DD') AS day, hour, data
        FROM hourly_liquidity_extra
        WHERE (date + make_interval(hours => hour::int)) >= (now() AT TIME ZONE 'utc') - interval '7 days'`;
    } catch (e) {
      if (!/relation .* does not exist/i.test(String(e && e.message))) throw e;
    }
    const xs = new Map(extra.map((r) => [`${r.instrument}|${r.day}|${r.hour}`, r.data]));
    const pack = (d) => d && {
      book: d.book, bid: d.depth_bid, ask: d.depth_ask, more: !!d.depth_capped,
      s: SIZES.map((n) => { const z = (d.sizes || {})[n]; return z ? [z.buy, z.sell, z.worst, z.up, z.buy_up, z.sell_up] : null; }),
    };

    const markets = {};
    for (const r of rows) {
      const m = (markets[r.instrument] ||= { instrument: r.instrument, hours: [] });
      m.hours.push({
        t: `${r.day}T${String(r.hour).padStart(2, '0')}:00:00Z`,
        gap: num(r.avg_bbo_spread_bps),
        spread: SIZES.map((s) => num(r[`spread_bps_${s}`])),
        notional: num(r.notional),
        trades: num(r.trade_count),
        price: num(r.start_price),
        x: pack(xs.get(`${r.instrument}|${r.day}|${r.hour}`)) || null,
      });
    }
    const list = Object.values(markets);
    const latest = list.reduce((a, m) => {
      const t = m.hours[m.hours.length - 1].t;
      return !a || t > a ? t : a;
    }, null);

    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ sizes: SIZES, latestHour: latest, markets: list });
  } catch (e) {
    // an empty database has no table yet: say so plainly instead of a stack trace
    const missing = /relation .* does not exist/i.test(String(e && e.message));
    res.status(missing ? 200 : 500).json(
      missing ? { sizes: SIZES, latestHour: null, markets: [] } : { error: 'Could not read the numbers.' },
    );
  }
}

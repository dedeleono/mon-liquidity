// GET /api/csv
// The same seven days of hourly numbers as /api/stats, as one flat table:
// one row per venue, hour and order size. The Data page lists what each column means.
import { readStats, SIZES } from '../lib/data.js';
import { VENUES } from '../lib/venues.js';

const FILL = 0.5; // a size counts as fillable when it fits within 2% of the best price at least half the hour
const COLUMNS = [
  'hour_utc', 'venue', 'instrument', 'market', 'on_monad', 'order_usd',
  'cost_bps', 'buy_bps', 'sell_bps', 'worst_moment_bps', 'fillable_share', 'taker_fee_bps',
  'depth_buy_orders_usd', 'depth_sell_orders_usd', 'best_price_spread_bps',
  'traded_usd', 'trades', 'price_usd', 'recorded_share',
];
const cell = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100);

export default async function handler(req, res) {
  const url = process.env.DATABASE_URL;
  if (!url) { res.status(503).send('The database is not connected yet.'); return; }
  try {
    const data = await readStats(url);
    const lines = [COLUMNS.join(',')];
    for (const m of data.markets) {
      const v = VENUES[m.instrument] || { name: m.instrument, perp: m.instrument.endsWith('P') };
      for (const h of m.hours) {
        SIZES.forEach((size, i) => {
          const z = h.x && h.x.s[i];
          // the same rule as the page: the average of buying and selling inside the band, before fees
          const cost = h.x ? (z && z[3] >= FILL && z[0] != null && z[1] != null ? (z[0] + z[1]) / 2 : null)
            : h.spread[i] != null ? h.spread[i] / 2 : null;
          lines.push([
            h.t, v.name, m.instrument, v.perp ? 'futures' : 'spot', v.monad ? 'yes' : 'no', size,
            r2(cost), z ? r2(z[0]) : null, z ? r2(z[1]) : null, z && z[2] != null ? r2(z[2] / 2) : null, z ? z[3] : null, v.fee ?? null,
            h.x ? r2(h.x.bid) : null, h.x ? r2(h.x.ask) : null, r2(h.gap),
            r2(h.notional), h.trades, h.price, h.x ? h.x.book : null,
          ].map(cell).join(','));
        });
      }
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mon-liquidity-hourly.csv"');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).send(lines.join('\n') + '\n');
  } catch (e) {
    res.status(500).send('Could not read the numbers.');
  }
}

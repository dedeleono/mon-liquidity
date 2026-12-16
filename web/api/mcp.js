// /api/mcp : the same numbers as the page, as tools an AI agent can call.
//
// A Model Context Protocol server over HTTP. Read-only, no login, nothing kept
// between calls. The official SDK answers both the 2026-07-28 protocol and the
// older handshake-based clients from this one definition.
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { readStats, SIZES } from '../lib/data.js';
import { VENUES } from '../lib/venues.js';

const FILL = 0.5; // a size counts as fillable when it fits within 2% of the best price at least half the hour
const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100);

const INSTRUCTIONS = [
  'Hourly liquidity numbers for the MON token: what it costs to trade it, and how much can be traded, on Monad venues (Kuru, Crystal, Uniswap pools) and on big exchanges (spot and futures).',
  'Everything is measured from order books recorded with monte (github.com/monad-xyz/monte) and replayed every hour. Each book is sampled every 10 seconds.',
  'Cost is what an order pays beyond the middle price, in basis points (1 bp = 0.01%), averaged over buying and selling, counting only orders within 2% of the best price. The band is the same for every venue.',
  'A size is "fillable" on a venue when it fits inside that band for at least half of the hour. Depth is the dollars resting inside the band, per side.',
  'Fees are left out unless include_fees is true; then each venue\'s taker fee for a new account with no discounts is added (bigger accounts pay less). Uniswap pool prices already contain the pool fee. Funding on futures and network fees on Monad are never counted.',
  'Limits: this is a proof of concept recording on one laptop, so hours can be missing, and it keeps seven days. Kuru\'s book is partial, so its cost reads higher than it really is. Always state the hour (UTC) the numbers are from. Start with list_venues.',
].join(' ');

const meta = (instrument) => VENUES[instrument] || { name: instrument, perp: instrument.endsWith('P') };
const kindOf = (instrument) => (meta(instrument).perp ? 'futures' : 'spot');
const where = (m) => (m.monad ? 'Monad' : m.perp ? 'futures exchange' : 'centralized exchange');

// one venue's numbers for one hour and one order size
function costAt(instrument, h, i, withFees) {
  const m = meta(instrument), z = h.x && h.x.s[i], fee = withFees ? m.fee || 0 : 0;
  const out = { venue: m.name, instrument, on: where(m) };
  let bps = null;
  if (h.x) { if (z && z[3] >= FILL && z[0] != null && z[1] != null) bps = (z[0] + z[1]) / 2; }
  else if (h.spread[i] != null) bps = h.spread[i] / 2;
  if (bps == null) return { ...out, fillable: false, reason: !z ? 'too thin within 2% of the best price' : z[4] < FILL && z[5] >= FILL ? 'too thin to buy' : z[5] < FILL && z[4] >= FILL ? 'too thin to sell' : 'too thin within 2% of the best price' };
  return {
    ...out, fillable: true,
    cost_bps: r2(bps + fee), cost_usd: r2(SIZES[i] * (bps + fee) / 10000),
    ...(z ? { buy_bps: r2(z[0] + fee), sell_bps: r2(z[1] + fee), worst_moment_bps: r2(z[2] / 2 + fee), share_of_hour_fillable: z[3] } : {}),
    ...(withFees ? { fee_bps_included: m.fee ?? null } : {}),
    ...(m.note ? { caveat: m.note } : {}),
  };
}

const text = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });
const fail = (message) => ({ content: [{ type: 'text', text: message }], isError: true });

async function load() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('The database is not connected.');
  const data = await readStats(url);
  const byKind = { spot: [], futures: [] };
  for (const m of data.markets) byKind[kindOf(m.instrument)].push(m);
  const hours = (kind) => [...new Set(byKind[kind].flatMap((m) => m.hours.map((h) => h.t)))].sort();
  // the hour used when none is asked for: the newest one with as many venues as the best of the last three hours,
  // and at least half of all venues, so an hour where only some recorders ran is not served as "the latest"
  const home = (kind) => { const all = hours(kind), n = all.map((t) => byKind[kind].filter((m) => m.hours.some((h) => h.t === t)).length), need = Math.max(Math.max(...n, 0) / 2, ...n.slice(-3));
    for (let i = all.length - 1; i >= 0; i--) if (n[i] >= need) return all[i];
    return all[all.length - 1]; };
  return { data, byKind, hours, home };
}
// the hour asked for, or the default one: "2026-12-16T04" style prefixes are accepted
function pickHour(all, want, home) {
  if (!all.length) return { error: 'No finished hour has been recorded for this market yet.' };
  if (!want) return { t: home };
  const t = all.find((x) => x.startsWith(want.slice(0, 13)));
  return t ? { t } : { error: `No numbers for the hour ${want}. Recorded hours run from ${all[0]} to ${all[all.length - 1]} (UTC).` };
}

const market = z.enum(['spot', 'futures']).default('spot').describe('spot is the token itself; futures are perpetual contracts');
const hour = z.string().optional().describe('Hour to read, UTC, like 2026-12-16T04. Leave out for the latest finished hour with the most venues recorded.');
const size = z.union(SIZES.map((s) => z.literal(s))).describe(`Order size in US dollars. One of ${SIZES.join(', ')}.`);
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function build() {
  const server = new McpServer({ name: 'mon-liquidity', title: 'MON liquidity', version: '0.1.0' }, { instructions: INSTRUCTIONS });

  server.registerTool('list_venues', {
    title: 'List venues',
    description: 'Every venue tracked for MON, whether it is on Monad, spot or futures, its taker fee, the hours recorded for it, and known gaps. Call this first.',
    inputSchema: z.object({}),
    annotations: readOnly,
  }, async () => {
    try {
      const { data } = await load();
      const got = Object.fromEntries(data.markets.map((m) => [m.instrument, m.hours]));
      const names = [...new Set([...Object.keys(VENUES), ...Object.keys(got)])];
      return text({
        order_sizes_usd: SIZES, latest_hour_utc: data.latestHour,
        venues: names.map((k) => { const m = meta(k), hs = got[k] || [];
          return { venue: m.name, instrument: k, market: kindOf(k), on: where(m), taker_fee_bps: m.fee ?? null, ...(m.pool ? { pool_fee_inside_price: m.pool } : {}),
            hours_recorded: hs.length, first_hour_utc: hs.length ? hs[0].t : null, last_hour_utc: hs.length ? hs[hs.length - 1].t : null,
            ...(m.note ? { caveat: m.note } : {}), ...(m.miss && !hs.length ? { caveat: m.miss } : {}) }; }),
      });
    } catch (e) { return fail('Could not read the numbers. Try again in a minute.'); }
  });

  server.registerTool('get_trading_cost', {
    title: 'Cost to trade MON',
    description: 'What one order of a given dollar size costs on each venue in one hour, cheapest first: cost in basis points and dollars, buying and selling apart, the worst sampled moment, and which venues cannot fill it within 2% of the best price.',
    inputSchema: z.object({ size_usd: size, market, hour, include_fees: z.boolean().default(false).describe('Add each venue\'s taker fee for a new account') }),
    annotations: readOnly,
  }, async ({ size_usd, market: kind, hour: want, include_fees }) => {
    try {
      const { byKind, hours, home } = await load(), pick = pickHour(hours(kind), want, home(kind));
      if (pick.error) return fail(pick.error);
      const i = SIZES.indexOf(size_usd);
      const rows = byKind[kind].map((m) => ({ m, h: m.hours.find((h) => h.t === pick.t) })).filter((o) => o.h).map((o) => costAt(o.m.instrument, o.h, i, include_fees));
      rows.sort((a, b) => (a.cost_bps ?? 1e12) - (b.cost_bps ?? 1e12));
      return text({ hour_utc: pick.t, market: kind, size_usd, fees_included: include_fees, band: 'orders within 2% of the best price', venues: rows });
    } catch (e) { return fail('Could not read the numbers. Try again in a minute.'); }
  });

  server.registerTool('get_cost_curve', {
    title: 'Cost by order size',
    description: 'For one hour, each venue\'s cost in basis points at every order size from 100 to 100,000 dollars, and the largest size it can fill within 2% of the best price. One call gives the whole price-impact picture: how slippage grows with size on each venue.',
    inputSchema: z.object({ market, hour, include_fees: z.boolean().default(false).describe('Add each venue\'s taker fee for a new account') }),
    annotations: readOnly,
  }, async ({ market: kind, hour: want, include_fees }) => {
    try {
      const { byKind, hours, home } = await load(), pick = pickHour(hours(kind), want, home(kind));
      if (pick.error) return fail(pick.error);
      const rows = byKind[kind].map((m) => ({ m, h: m.hours.find((h) => h.t === pick.t) })).filter((o) => o.h).map(({ m, h }) => { const v = meta(m.instrument);
        const cost = SIZES.map((_, i) => { const c = costAt(m.instrument, h, i, include_fees); return c.fillable ? c.cost_bps : null; });
        return { venue: v.name, instrument: m.instrument, on: where(v), cost_bps: cost, largest_fillable_usd: SIZES.filter((_, i) => cost[i] != null).pop() ?? null, ...(v.note ? { caveat: v.note } : {}) }; });
      rows.sort((a, b) => (b.largest_fillable_usd || 0) - (a.largest_fillable_usd || 0) || (a.cost_bps[0] ?? 1e12) - (b.cost_bps[0] ?? 1e12));
      return text({ hour_utc: pick.t, market: kind, fees_included: include_fees, band: 'orders within 2% of the best price', order_sizes_usd: SIZES, note: 'cost_bps lines up with order_sizes_usd; null means the size did not fit within the band for at least half the hour', venues: rows });
    } catch (e) { return fail('Could not read the numbers. Try again in a minute.'); }
  });

  server.registerTool('get_depth', {
    title: 'Depth and activity',
    description: 'For one hour, each venue\'s depth within 2% of the best price (dollars of buy orders and of sell orders, hourly average), its best-price spread, the amount traded, the number of trades and the price.',
    inputSchema: z.object({ market, hour }),
    annotations: readOnly,
  }, async ({ market: kind, hour: want }) => {
    try {
      const { byKind, hours, home } = await load(), pick = pickHour(hours(kind), want, home(kind));
      if (pick.error) return fail(pick.error);
      const rows = byKind[kind].map((m) => ({ m, h: m.hours.find((h) => h.t === pick.t) })).filter((o) => o.h).map(({ m, h }) => { const v = meta(m.instrument);
        return { venue: v.name, instrument: m.instrument, on: where(v), best_price_spread_bps: r2(h.gap),
          depth_buy_orders_usd: h.x ? h.x.bid : null, depth_sell_orders_usd: h.x ? h.x.ask : null, ...(h.x && h.x.more ? { depth_is_a_floor: true } : {}),
          share_of_hour_recorded: h.x ? h.x.book : null, traded_usd: r2(h.notional), trades: h.trades, price_usd: h.price, ...(v.note ? { caveat: v.note } : {}) }; });
      rows.sort((a, b) => ((b.depth_buy_orders_usd || 0) + (b.depth_sell_orders_usd || 0)) - ((a.depth_buy_orders_usd || 0) + (a.depth_sell_orders_usd || 0)));
      return text({ hour_utc: pick.t, market: kind, band: 'orders within 2% of the best price', venues: rows });
    } catch (e) { return fail('Could not read the numbers. Try again in a minute.'); }
  });

  server.registerTool('get_history', {
    title: 'Hour by hour',
    description: 'One venue hour by hour, oldest first: the cost of one order size, depth within 2%, the amount traded and the price. Use the instrument name from list_venues. At most seven days are kept.',
    inputSchema: z.object({
      instrument: z.string().describe('Instrument name from list_venues, like KURU2.MONUSDC or BINANCE.MONUSDT'),
      size_usd: size, include_fees: z.boolean().default(false).describe('Add the venue\'s taker fee for a new account'),
      last_hours: z.number().int().min(1).max(168).default(24).describe('How many of the most recent recorded hours to return'),
    }),
    annotations: readOnly,
  }, async ({ instrument, size_usd, include_fees, last_hours }) => {
    try {
      const { data } = await load(), m = data.markets.find((x) => x.instrument.toLowerCase() === instrument.toLowerCase());
      if (!m) return fail(`No numbers for ${instrument}. Call list_venues for the instrument names that have hours recorded.`);
      const i = SIZES.indexOf(size_usd), v = meta(m.instrument);
      return text({
        venue: v.name, instrument: m.instrument, market: kindOf(m.instrument), size_usd, fees_included: include_fees, ...(v.note ? { caveat: v.note } : {}),
        hours: m.hours.slice(-last_hours).map((h) => { const c = costAt(m.instrument, h, i, include_fees);
          return { hour_utc: h.t, cost_bps: c.cost_bps ?? null, ...(c.fillable ? {} : { not_fillable: c.reason }),
            depth_usd: h.x && h.x.bid != null ? r2(h.x.bid + h.x.ask) : null, traded_usd: r2(h.notional), price_usd: h.price }; }),
      });
    } catch (e) { return fail('Could not read the numbers. Try again in a minute.'); }
  });

  return server;
}

// one fresh server per request, nothing kept between calls
const handler = createMcpHandler(build);
const serve = (request) => handler.fetch(request);
export { serve as GET, serve as POST, serve as DELETE };

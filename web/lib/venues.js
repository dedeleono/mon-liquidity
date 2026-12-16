// Every market the recorder follows, keyed by monte's instrument name.
// One table for the page (through /api/stats) and for the AI connector (/api/mcp).
//
//   monad  on Monad (an order book or a Uniswap pool)
//   perp   a futures market (perpetual contract); monte's names for these end in P
//   fee    taker fee in basis points for a new account with no discounts, from monte's
//          own fee table (monte crates/venues/src/fees.rs). 0 for Uniswap pools: monte
//          draws a pool as an order book whose prices already hold the pool fee.
//   pool   the Uniswap pool's fee, already inside its prices
//   note   a known gap in the numbers (shown with a "Partial" tag)
//   miss   why a venue has no numbers at all
const POOLS = 'The Uniswap pools are not recorded yet.';
export const VENUES = {
  'KURU2.MONUSDC': { name: 'Kuru', monad: true, fee: 2, note: 'Kuru is partial: orders placed before recording began are missing until they change, so its cost reads higher than it really is.' },
  'CRYSTAL.MONUSDC': { name: 'Crystal', monad: true, fee: 3.5 },
  'UNIV4.143.MONUSDC_500': { name: 'Uniswap v4', monad: true, fee: 0, pool: '0.05%', miss: POOLS },
  'UNIV3.143.MONUSDC_3000': { name: 'Uniswap v3', monad: true, fee: 0, pool: '0.30%', miss: POOLS },
  'COINBASE.MONUSD': { name: 'Coinbase', fee: 90 },
  'KRAKEN.MONUSD': { name: 'Kraken', fee: 80 },
  'BINANCE.MONUSDT': { name: 'Binance', fee: 10 },
  'BYBIT.MONUSDT': { name: 'Bybit', fee: 10 },
  'OKX.MONUSDT': { name: 'OKX', fee: 10 },
  'BINANCE.MONUSDTP': { name: 'Binance', perp: true, fee: 5 },
  'BYBIT.MONUSDTP': { name: 'Bybit', perp: true, fee: 5.5 },
  'OKX.MONUSDTP': { name: 'OKX', perp: true, fee: 5 },
  'LIGHTER.MONUSDCP': { name: 'Lighter', perp: true, fee: 2.8 },
  'HYPERLIQUID.MONUSDCP': { name: 'Hyperliquid', perp: true, miss: 'Hyperliquid is not recorded yet.' },
};

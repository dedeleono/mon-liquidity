// GET /api/stats
// Seven days of hourly numbers per market, plus the venue table. See lib/data.js for the fields.
import { readStats, SIZES } from '../lib/data.js';
import { VENUES } from '../lib/venues.js';

export default async function handler(req, res) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    res.status(503).json({ error: 'The database is not connected yet.' });
    return;
  }
  try {
    const data = await readStats(url);
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ ...data, venues: VENUES });
  } catch (e) {
    // an empty database has no table yet: say so plainly instead of a stack trace
    const missing = /relation .* does not exist/i.test(String(e && e.message));
    res.status(missing ? 200 : 500).json(
      missing ? { sizes: SIZES, latestHour: null, markets: [], venues: VENUES } : { error: 'Could not read the numbers.' },
    );
  }
}

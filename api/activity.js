const { neon } = require('@neondatabase/serverless');
const { createHash } = require('node:crypto');

const origins = new Set(['https://tr82hy.com', 'https://www.tr82hy.com', 'https://tr82hy-artist-site.vercel.app']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let initialized;

module.exports = async function activity(req, res) {
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  const origin = req.headers.origin;
  if (origin && !origins.has(origin)) return res.status(403).end();
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  }

  let view, visitor;
  if (req.method === 'POST') {
    if (!origins.has(origin)) return res.status(403).end();
    if (typeof req.body !== 'string' || req.body.length > 160) return res.status(400).end();
    const fields = new URLSearchParams(req.body);
    view = fields.get('view');
    visitor = fields.get('visitor');
    if (!uuid.test(view) || (visitor !== null && !uuid.test(visitor))) return res.status(400).end();
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    if (!initialized) {
      initialized = sql.transaction([
        sql`SELECT pg_advisory_xact_lock(824201)`,
        sql`CREATE TABLE IF NOT EXISTS tr82hy_site_views
            (view_id uuid PRIMARY KEY, browser_hash text, country varchar(2))`
      ]).catch(error => { initialized = undefined; throw error; });
    }
    await initialized;
    const totals = sql`SELECT count(*) AS views, count(DISTINCT browser_hash) AS visitors,
                              count(DISTINCT country) AS countries FROM tr82hy_site_views`;
    let rows;
    if (view) {
      const geo = req.headers['x-vercel-ip-country'];
      const country = /^[A-Z]{2}$/.test(geo) && geo !== 'XX' ? geo : null;
      const hash = visitor ? createHash('sha256').update(visitor).digest('hex') : null;
      [, rows] = await sql.transaction([
        sql`INSERT INTO tr82hy_site_views (view_id, browser_hash, country)
            VALUES (${view}, ${hash}, ${country}) ON CONFLICT (view_id) DO NOTHING`,
        totals
      ]);
    } else {
      rows = await totals;
    }
    return res.json(Object.fromEntries(Object.entries(rows[0]).map(([key, value]) => [key, Number(value)])));
  } catch {
    return res.status(503).json({error: 'Traffic totals temporarily unavailable'});
  }
};

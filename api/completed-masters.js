module.exports = async function completedMasters(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }
  try {
    const upstream = await fetch('https://mastering.tr82hy.com/api/public/completed-masters', {
      signal: AbortSignal.timeout(7000), redirect: 'error'
    });
    if (!upstream.ok) throw new Error('Upstream unavailable');
    const { completed } = await upstream.json();
    if (!Number.isSafeInteger(completed) || completed < 0) throw new Error('Invalid count');
    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=15');
    return res.json({ completed });
  } catch {
    return res.status(503).json({error: 'Master count temporarily unavailable'});
  }
};

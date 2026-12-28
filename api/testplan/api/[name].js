// Passes test plan requests from the website (HTTPS) to the game server (plain HTTP), because
// browsers won't let a secure page call an insecure address.
//
// Set TESTPLAN_SERVER in Vercel to the game server's address, e.g. http://1.2.3.4:30120
// It stays on Vercel: visitors and this repo never see it.

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const server = (process.env.TESTPLAN_SERVER || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[\w.-]+(:\d+)?$/.test(server)) {
    return res.status(503).json({ error: 'The game server address is not set up on the website yet.' });
  }
  const { name, ...query } = req.query;
  if (!/^[a-z]+$/.test(String(name)) || !['GET', 'POST'].includes(req.method)) {
    return res.status(404).json({ error: 'not found' });
  }
  const qs = new URLSearchParams(query).toString();
  const opts = { method: req.method, signal: AbortSignal.timeout(9000) };
  if (req.method === 'POST') {
    opts.headers = { 'Content-Type': 'text/plain' };
    opts.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  }
  try {
    const r = await fetch(`${server}/dook-testplan/api/${name}${qs ? `?${qs}` : ''}`, opts);
    const text = await r.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(r.status).send(text);
  } catch {
    return res.status(502).json({ error: 'The game server is not answering. It may be restarting.' });
  }
};

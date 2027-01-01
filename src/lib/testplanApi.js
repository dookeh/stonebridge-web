// Talks to the dook-testplan resource on the game server.
// POSTs are JSON sent as text/plain so the browser skips the CORS preflight.

// The live site goes through api/testplan (see that file); local development talks to a local server.
const DEFAULT_API = process.env.REACT_APP_TESTPLAN_API
  || (process.env.NODE_ENV === 'production' ? `${window.location.origin}/api/testplan` : 'http://localhost:30120/dook-testplan');

export function getApiBase() {
  return (localStorage.getItem('tp_api') || DEFAULT_API).replace(/\/+$/, '');
}

export function setApiBase(url) {
  if (url && url.trim()) localStorage.setItem('tp_api', url.trim());
  else localStorage.removeItem('tp_api');
}

async function call(path, body) {
  const opts = body
    ? { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }
    : { method: 'GET' };
  let res;
  try {
    res = await fetch(getApiBase() + path, opts);
  } catch {
    throw new Error('Can\'t reach the game server. Check the server link in Settings.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Server error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => call('/api/health'),
  results: () => call('/api/results'),
  history: (r, t) => call(`/api/history?r=${encodeURIComponent(r)}&t=${encodeURIComponent(t)}`),
  auth: () => call('/api/auth'),
  login: (code, redirect, old) => call('/api/login', { code, redirect, old }),
  me: (token) => call('/api/me', { token }),
  logout: (token) => call('/api/logout', { token }),
  mark: (token, r, t, s, n, done, info) => call('/api/mark', { token, r, t, s, n, done, info }),
  jobs: () => call('/api/jobs'),
  mine: (token) => call('/api/mine', { token }),
  report: (token) => call('/api/report', { token }),
  reportLog: (token) => call('/api/reportlog', { token }),
  lend: (token, r, i) => call('/api/lend', { token, r, i }),
  shot: (token, id) => call('/api/shot', { token, id }),
  addShot: (token, r, t, data) => call('/api/addshot', { token, r, t, data }),
  delShot: (token, id) => call('/api/delshot', { token, id }),
  reply: (token, r, t, id, k, n) => call('/api/reply', { token, r, t, id, k, n }),
  handback: (token) => call('/api/handback', { token }),
};

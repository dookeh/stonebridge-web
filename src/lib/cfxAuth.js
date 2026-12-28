/* global BigInt */
// Cfx.re sign-in through the forum's (Discourse) User API key flow.
//
// 1. The browser makes an RSA key pair and opens forum.cfx.re/user-api-key/new with the
//    public key. The tester approves "Stonebridge Test Plans" (scope: session_info, read-only).
// 2. The forum shows an encrypted block of text. The tester pastes it back here.
// 3. We decrypt it with the private key (which never leaves this browser) and check the nonce.
// 4. The decrypted key goes to dook-testplan on the game server, which asks the forum who it
//    belongs to, revokes it, and hands back our own session token.

const FORUM = 'https://forum.cfx.re';
const PENDING = 'tp_cfx_pending';

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

const b64urlToBigInt = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  let hex = '';
  for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, '0');
  return BigInt('0x' + (hex || '0'));
};

const modPow = (base, exp, mod) => {
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return result;
};

const randomHex = (bytes) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');

function clientId() {
  let id = localStorage.getItem('tp_cfx_client');
  if (!id) {
    id = 'stonebridge-tests-' + randomHex(8);
    localStorage.setItem('tp_cfx_client', id);
  }
  return id;
}

// Returns the forum URL to open. Keeps the private key in sessionStorage until the paste.
export async function startCfxLogin() {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-1' },
    true,
    ['encrypt', 'decrypt'],
  );
  const spki = await crypto.subtle.exportKey('spki', pair.publicKey);
  const pem = `-----BEGIN PUBLIC KEY-----\n${b64(spki).match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----`;
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const nonce = randomHex(16);
  sessionStorage.setItem(PENDING, JSON.stringify({ n: jwk.n, d: jwk.d, nonce }));

  const q = new URLSearchParams({
    application_name: 'Stonebridge Test Plans',
    client_id: clientId(),
    scopes: 'session_info',
    public_key: pem,
    nonce,
  });
  return `${FORUM}/user-api-key/new?${q.toString()}`;
}

export function hasPendingLogin() {
  return !!sessionStorage.getItem(PENDING);
}

// Decrypts the block the forum showed (RSA PKCS#1 v1.5) and returns the user API key.
// The pending sign-in is kept so the tester can retry if the game server can't be reached;
// call cancelCfxLogin() once the server has answered.
export function finishCfxLogin(pasted) {
  const pending = JSON.parse(sessionStorage.getItem(PENDING) || 'null');
  if (!pending) throw new Error('This tab has no sign-in in progress, so that code can\'t be used. Open Cfx.re again for a new one.');

  const clean = String(pasted || '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (clean.length < 100) throw new Error('That doesn\'t look like the code from Cfx.re. Copy the whole block.');

  let bin;
  try { bin = atob(clean); } catch { throw new Error('That code is damaged. Copy the whole block again.'); }
  let hex = '';
  for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, '0');

  const n = b64urlToBigInt(pending.n);
  const d = b64urlToBigInt(pending.d);
  const m = modPow(BigInt('0x' + hex), d, n);

  // back to bytes, left-padded to the modulus length: 00 02 <random non-zero> 00 <message>
  const k = Math.ceil(n.toString(16).length / 2);
  const mh = m.toString(16).padStart(k * 2, '0');
  const bytes = new Uint8Array(k);
  for (let i = 0; i < k; i++) bytes[i] = parseInt(mh.substr(i * 2, 2), 16);
  if (bytes[0] !== 0 || bytes[1] !== 2) throw new Error('This code was made for a different sign-in. Start again.');
  const sep = bytes.indexOf(0, 2);
  if (sep < 10) throw new Error('This code was made for a different sign-in. Start again.');

  const payload = JSON.parse(new TextDecoder().decode(bytes.slice(sep + 1)));
  if (payload.nonce !== pending.nonce) throw new Error('This code belongs to an older sign-in. Start again.');
  if (!payload.key) throw new Error('Cfx.re did not include a key. Start again.');
  return payload.key;
}

export function cancelCfxLogin() {
  sessionStorage.removeItem(PENDING);
}

// Sign in with Discord: we send the tester to Discord, Discord sends them back to this page with a
// one-time code, and the game server swaps that code for who they are and checks their role.

const PENDING = 'tp_discord_state';
const OLD = 'tp_old_token';

// A sign-in from before Discord is kept aside once, so its results move to the Discord account.
if (!localStorage.getItem('tp_discord') && localStorage.getItem('tp_token')) {
  localStorage.setItem(OLD, localStorage.getItem('tp_token'));
  localStorage.removeItem('tp_token');
}

const here = () => window.location.origin + window.location.pathname;

export function discordUrl(clientId) {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(PENDING, state);
  const q = new URLSearchParams({
    client_id: clientId, response_type: 'code', scope: 'identify', redirect_uri: here(), state, prompt: 'none',
  });
  return `https://discord.com/oauth2/authorize?${q.toString()}`;
}

/** Back from Discord? Returns { code, redirect, old } or { error }, once; otherwise null. */
export function takeDiscordReturn() {
  const q = new URLSearchParams(window.location.search);
  if (!q.has('state') || !(q.has('code') || q.has('error'))) return null;
  const expected = sessionStorage.getItem(PENDING);
  sessionStorage.removeItem(PENDING);
  window.history.replaceState(null, '', window.location.pathname);
  if (q.has('error')) return { error: 'Discord sign-in was cancelled.' };
  if (!expected || q.get('state') !== expected) return { error: 'That sign-in did not start in this tab. Try again.' };
  return { code: q.get('code'), redirect: here(), old: localStorage.getItem(OLD) || undefined };
}

export function discordSignedIn() {
  localStorage.setItem('tp_discord', '1');
  localStorage.removeItem(OLD);
}

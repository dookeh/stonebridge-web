import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, X, Ban, LogOut, Settings, Download, ChevronDown, ChevronRight,
  History, Search, ExternalLink, ClipboardPaste, AlertTriangle, Loader2, Briefcase, Package, ShoppingBasket, ImagePlus,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import TestReport from '../components/TestReport';
import { ShotLink, ShotStrip } from '../components/Screenshots';
import { shrink, remember } from '../lib/screenshots';
import { GROUPS, PLANS } from '../data/testplans';
import { api, getApiBase, setApiBase } from '../lib/testplanApi';
import { startCfxLogin, finishCfxLogin, cancelCfxLogin, hasPendingLogin } from '../lib/cfxAuth';

const STATUS = {
  pass: { label: 'Pass', icon: Check, on: 'bg-emerald-600 text-white border-emerald-600', dot: 'bg-emerald-500', text: 'text-emerald-400' },
  fail: { label: 'Fail', icon: X, on: 'bg-red-600 text-white border-red-600', dot: 'bg-red-500', text: 'text-red-400' },
  blocked: { label: 'Blocked', icon: Ban, on: 'bg-[#a37e2c] text-black border-[#a37e2c]', dot: 'bg-[#a37e2c]', text: 'text-[#c9a557]' },
};
const STATE_BADGE = {
  live: { label: 'Live', cls: 'border-emerald-700/60 text-emerald-400' },
  untested: { label: 'Never tested', cls: 'border-[#d97706]/70 text-[#d97706]' },
  dev: { label: 'Staff tool', cls: 'border-zinc-600 text-zinc-400' },
};
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'untested', label: 'To do' },
  { id: 'fail', label: 'Failed' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'pass', label: 'Passed' },
];

const key = (r, t) => `${r}/${t}`;
// The team's overall verdict on a check: any fail wins, then blocked, then pass.
const teamStatus = (sum) => {
  if (!sum) return null;
  if (sum.fail) return 'fail';
  if (sum.blocked) return 'blocked';
  if (sum.pass) return 'pass';
  return null;
};
const ago = (unix) => {
  if (!unix) return '';
  const s = Math.max(0, Date.now() / 1000 - unix);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(unix * 1000).toLocaleDateString('en-GB');
};
// Player view hides staff-only plans and checks; staff view shows only those.
const plansFor = (view, isStaff) => PLANS.map((p) => ({
  ...p,
  tests: p.tests.filter((tc) => (view === 'staff' ? (p.staff || tc.staff) : !(p.staff || tc.staff))),
  notes: isStaff ? (p.staffSetup || []) : [],
})).filter((p) => p.tests.length > 0);

function Bar({ counts, total, className = 'h-1.5' }) {
  const pct = (n) => `${(n / Math.max(total, 1)) * 100}%`;
  return (
    <div className={`flex w-full bg-zinc-800 overflow-hidden ${className}`}>
      <div className="bg-emerald-500" style={{ width: pct(counts.pass) }} />
      <div className="bg-red-500" style={{ width: pct(counts.fail) }} />
      <div className="bg-[#a37e2c]" style={{ width: pct(counts.blocked) }} />
    </div>
  );
}

function countFor(plan, results) {
  const c = { pass: 0, fail: 0, blocked: 0, done: 0 };
  plan.tests.forEach((tc) => {
    const r = results[key(plan.id, tc.id)];
    if (r) { c[r.s] += 1; c.done += 1; }
  });
  return c;
}

// ------------------------------------------------------------------ sign-in dialog
function SignIn({ onClose, onSignedIn }) {
  const [step, setStep] = useState(hasPendingLogin() ? 2 : 1);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = async () => {
    setError('');
    const win = window.open('', '_blank');
    try {
      const url = await startCfxLogin();
      if (win) win.location.href = url; else window.open(url, '_blank');
      setStep(2);
    } catch (e) {
      if (win) win.close();
      setError('Your browser could not create the sign-in keys. Try an up-to-date Chrome, Edge or Firefox.');
    }
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const userKey = finishCfxLogin(code);
      const res = await api.login(userKey);
      cancelCfxLogin();
      onSignedIn(res.token, res.user);
    } catch (e) {
      // the server answered and said no: that code is used up. Anything else can be retried.
      if (e.status && e.status < 500) { cancelCfxLogin(); setCode(''); }
      if (!hasPendingLogin()) setStep(1);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-lg bg-[#121214] border border-[#a37e2c]/40 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <h3 className="font-header uppercase italic text-xl">Sign in with <span className="text-[#d97706]">Cfx.re</span></h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-5 text-sm">
          <p className="text-zinc-400 leading-relaxed">
            Your Cfx.re forum name goes on every result you save, so the team can see who tested what.
            The page only asks to read your name. It can't post or see anything else.
          </p>

          <div className={`flex gap-4 ${step === 1 ? '' : 'opacity-60'}`}>
            <span className="font-ui text-[#d97706] text-xs pt-1">01</span>
            <div className="flex-1">
              <p className="font-bold mb-2">Approve on Cfx.re</p>
              <p className="text-zinc-500 mb-3">A new tab opens on forum.cfx.re. Sign in there if asked, then press <b className="text-zinc-300">Authorize</b>.</p>
              <button onClick={open} className="inline-flex items-center gap-2 bg-[#d97706] hover:bg-[#b45309] text-black font-black uppercase text-xs px-4 py-2">
                <ExternalLink size={14} /> {step === 1 ? 'Open Cfx.re' : 'Open Cfx.re again'}
              </button>
            </div>
          </div>

          <div className={`flex gap-4 ${step === 2 ? '' : 'opacity-40 pointer-events-none'}`}>
            <span className="font-ui text-[#d97706] text-xs pt-1">02</span>
            <div className="flex-1">
              <p className="font-bold mb-2">Paste the code back here</p>
              <p className="text-zinc-500 mb-3">Cfx.re shows a block of letters and numbers. Copy all of it.</p>
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={4}
                placeholder="Paste the whole block from Cfx.re"
                className="w-full bg-black border border-zinc-700 focus:border-[#d97706] outline-none p-3 font-mono text-xs text-zinc-300 resize-none"
              />
              <button
                onClick={submit}
                disabled={busy || code.trim().length < 50}
                className="mt-3 inline-flex items-center gap-2 bg-white text-black font-black uppercase text-xs px-4 py-2 disabled:opacity-40"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <ClipboardPaste size={14} />} Sign in
              </button>
            </div>
          </div>

          {error && (
            <div className="flex gap-2 items-start border border-red-800 bg-red-950/40 text-red-300 p-3">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" /> <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ server link dialog
function ServerSettings({ onClose, onSaved }) {
  const [url, setUrl] = useState(getApiBase());
  const [msg, setMsg] = useState('');
  const test = async () => {
    setApiBase(url);
    setMsg('Checking…');
    try {
      const h = await api.health();
      setMsg(`Connected to ${h.name}.`);
    } catch (e) {
      setMsg(e.message);
    }
  };
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-lg bg-[#121214] border border-[#a37e2c]/40" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <h3 className="font-header uppercase italic text-xl">Server link</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4 text-sm">
          <p className="text-zinc-400">Where results are saved: the game server's <span className="font-mono text-zinc-300">dook-testplan</span> address. The server owner gives this out.</p>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full bg-black border border-zinc-700 focus:border-[#d97706] outline-none p-3 font-mono text-xs"
          />
          <div className="flex gap-2">
            <button onClick={test} className="bg-[#d97706] text-black font-black uppercase text-xs px-4 py-2">Save & test</button>
            <button onClick={() => { setApiBase(''); setUrl(getApiBase()); setMsg('Reset to the default link.'); }} className="border border-zinc-700 text-zinc-400 uppercase text-xs px-4 py-2">Reset</button>
            <button onClick={() => { onSaved(); onClose(); }} className="ml-auto border border-zinc-700 text-zinc-300 uppercase text-xs px-4 py-2">Done</button>
          </div>
          {msg && <p className="font-typewriter text-zinc-300">{msg}</p>}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ one test case
function TestCase({ plan, tc, index, result, team, user, token, shotCfg, onMark, onShots, onError }) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(result?.n || '');
  const [history, setHistory] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const picker = useRef(null);
  const shots = result?.p || [];
  const canAdd = !!(shotCfg && result && !saving && !uploading && shots.length < shotCfg.max);

  const addFiles = async (list) => {
    const files = Array.from(list || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length || uploading) return;
    if (!shotCfg) return;
    if (!result) { onError(new Error('Pick Pass, Fail or Blocked first.')); return; }
    const room = shotCfg.max - shots.length;
    setUploading(true);
    try {
      for (const f of files.slice(0, room)) {
        const data = await shrink(f, shotCfg.kb);
        const res = await api.addShot(token, plan.id, tc.id, data);
        remember(res.id, data);
        onShots(plan.id, tc.id, (ids) => [...ids, res.id]);
      }
      if (files.length > room) onError(new Error(`You can add ${shotCfg.max} screenshots to a check.`));
      setHistory(null);
    } catch (e) {
      onError(e);
    } finally {
      setUploading(false);
    }
  };

  const removeShot = async (id) => {
    try {
      await api.delShot(token, id);
      onShots(plan.id, tc.id, (ids) => ids.filter((x) => x !== id));
      setHistory(null);
    } catch (e) {
      onError(e);
    }
  };

  useEffect(() => { setNote(result?.n || ''); }, [result?.n]);

  const set = async (s, n = note) => {
    if (s === 'untested' && shots.length && !window.confirm('Clearing this result also deletes its screenshots. Clear it?')) return;
    setSaving(true);
    try {
      await onMark(plan.id, tc.id, s, n);
      if (s === 'fail' || s === 'blocked') setNoteOpen(true);
      if (s === 'untested') { setNote(''); setNoteOpen(false); }
      if (history) setHistory(null);
    } finally {
      setSaving(false);
    }
  };

  const loadHistory = async () => {
    if (history) { setHistory(null); return; }
    try {
      const h = await api.history(plan.id, tc.id);
      setHistory({ marks: h.marks || [], log: h.log || [] });
    } catch (e) {
      setHistory({ marks: [], log: [] });
    }
  };

  const st = result && STATUS[result.s];
  const teamSt = teamStatus(team);
  const edge = st || (!user && teamSt ? STATUS[teamSt] : null);
  const testers = team ? team.pass + team.fail + team.blocked : 0;

  return (
    <li className={`border-l-2 ${edge ? edge.on.split(' ').find((c) => c.startsWith('border-')) : 'border-zinc-800'} bg-zinc-950/60 pl-5 pr-4 py-4`}>
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-3">
            <span className="font-ui text-[10px] text-zinc-600">{String(index + 1).padStart(2, '0')}</span>
            <h4 className="font-bold text-zinc-100">{tc.title}</h4>
          </div>
          <ol className="mt-2 ml-7 list-decimal text-sm text-zinc-400 space-y-0.5 marker:text-zinc-600">
            {tc.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          <p className="mt-2 ml-7 text-sm">
            <span className="font-ui text-[9px] uppercase tracking-widest text-[#a37e2c] mr-2">Expect</span>
            <span className="font-typewriter text-zinc-300">{tc.expect}</span>
          </p>
        </div>

        <div className="md:w-64 shrink-0 space-y-2">
          <div className="flex gap-1">
            {Object.entries(STATUS).map(([id, s]) => {
              const Icon = s.icon;
              const active = result?.s === id;
              return (
                <button
                  key={id}
                  disabled={!user || saving || uploading}
                  onClick={() => set(active ? 'untested' : id)}
                  title={user ? (active ? 'Clear result' : `Mark ${s.label.toLowerCase()}`) : 'Sign in to save results'}
                  className={`flex-1 flex items-center justify-center gap-1 border text-[11px] font-black uppercase py-1.5 transition-colors disabled:cursor-not-allowed ${
                    active ? s.on : 'border-zinc-700 text-zinc-400 hover:border-zinc-400 hover:text-white disabled:hover:border-zinc-700 disabled:hover:text-zinc-400'
                  }`}
                >
                  <Icon size={12} /> {s.label}
                </button>
              );
            })}
          </div>
          {user && (result ? (
            <p className="text-[11px] text-zinc-500">You: <span className={st?.text}>{st?.label}</span> · {ago(result.at)}</p>
          ) : (
            <p className="text-[11px] text-zinc-600">You haven't tested this yet</p>
          ))}
          <p className="text-[11px] text-zinc-500">
            {testers === 0 ? <span className="text-zinc-600">No tester has done this yet</span> : (
              <>
                Team ({testers}):{' '}
                {['pass', 'fail', 'blocked'].filter((k) => team[k]).map((k, i) => (
                  <span key={k}>{i > 0 && ' · '}<span className={STATUS[k].text}>{team[k]} {STATUS[k].label.toLowerCase()}</span></span>
                ))}
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] [&>button]:whitespace-nowrap">
            {user && <button onClick={() => setNoteOpen((v) => !v)} className="text-zinc-500 hover:text-[#d97706] uppercase font-bold">{result?.n || shots.length ? 'Edit note' : 'Add note'}{shotCfg && !shots.length ? ' / screenshot' : ''}</button>}
            <button onClick={loadHistory} className="text-zinc-500 hover:text-[#d97706] uppercase font-bold inline-flex items-center gap-1"><History size={11} /> Testers & history</button>
          </div>
        </div>
      </div>

      {result?.n && !noteOpen && (
        <p className="mt-3 ml-7 text-sm font-typewriter text-zinc-300 bg-black/50 border border-white/5 px-3 py-2 whitespace-pre-wrap">{result.n}</p>
      )}
      {shots.length > 0 && !noteOpen && <div className="mt-2 ml-7"><ShotLink token={token} ids={shots} /></div>}

      {noteOpen && user && (
        <div
          className={`mt-3 ml-7 ${dragging ? 'outline outline-2 outline-offset-4 outline-[#d97706]' : ''}`}
          onPaste={(e) => { if (shotCfg && e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
          onDragOver={(e) => { if (shotCfg) { e.preventDefault(); setDragging(true); } }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { if (shotCfg) { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); } }}
        >
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={1500}
            placeholder="What happened? Where were you, what did you press, any error on screen?"
            className="w-full bg-black border border-zinc-700 focus:border-[#d97706] outline-none p-2 text-sm font-typewriter"
          />
          {shotCfg && (
            <div className="my-2">
              <div className="flex flex-wrap gap-2">
                <ShotStrip token={token} ids={shots} onRemove={removeShot} />
                {shots.length < shotCfg.max && (
                  <button
                    onClick={() => picker.current?.click()}
                    disabled={!canAdd}
                    title={result ? '' : 'Pick Pass, Fail or Blocked first'}
                    className="w-28 h-16 border border-dashed border-zinc-600 hover:border-[#d97706] text-zinc-400 hover:text-[#d97706] text-[11px] font-bold flex flex-col items-center justify-center gap-1 disabled:opacity-40 disabled:hover:border-zinc-600 disabled:hover:text-zinc-400"
                  >
                    {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
                    {uploading ? 'Uploading' : 'Add screenshot'}
                  </button>
                )}
              </div>
              <input ref={picker} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
              <p className="text-[11px] text-zinc-500 mt-1">Or paste with Ctrl+V, or drop a picture here. Up to {shotCfg.max}; they save straight away.</p>
            </div>
          )}
          <div className="flex gap-2 mt-1">
            <button
              disabled={saving || !result}
              onClick={async () => { await set(result.s, note); setNoteOpen(false); }}
              className="bg-[#d97706] text-black text-[11px] font-black uppercase px-3 py-1 disabled:opacity-40"
              title={result ? '' : 'Pick Pass, Fail or Blocked first'}
            >Save note</button>
            <button onClick={() => { setNoteOpen(false); setNote(result?.n || ''); }} className="text-zinc-500 text-[11px] uppercase px-2">Cancel</button>
            {!result && <span className="text-[11px] text-zinc-600 self-center">Pick Pass, Fail or Blocked first.</span>}
          </div>
        </div>
      )}

      {history && (
        <div className="mt-3 ml-7 border border-white/5 bg-black/40 p-3 text-xs space-y-1">
          <p className="font-ui text-[9px] uppercase tracking-widest text-[#a37e2c]">Where each tester is now</p>
          {history.marks.length === 0 && <p className="text-zinc-600">Nobody has a result on this check.</p>}
          {history.marks.map((m, i) => (
            <p key={`m${i}`} className="text-zinc-400 flex items-start gap-2">
              {m.av && <img src={m.av} alt="" className="w-4 h-4 rounded-full mt-px" />}
              <span><b className="text-zinc-300">{m.by}</b> <span className={STATUS[m.s]?.text}>{STATUS[m.s]?.label}</span>
                <span className="text-zinc-600"> · {ago(m.at)}</span>
                {m.n ? <span className="font-typewriter text-zinc-500">: {m.n}</span> : null}
                <ShotLink token={user && token} ids={m.p} className="ml-2" /></span>
            </p>
          ))}
          <p className="font-ui text-[9px] uppercase tracking-widest text-[#a37e2c] pt-2">Every change</p>
          {history.log.length === 0 && <p className="text-zinc-600">No history yet.</p>}
          {history.log.map((h, i) => (
            <p key={i} className="text-zinc-400">
              <span className="text-zinc-600 mr-2">{ago(h.at)}</span>
              <b className="text-zinc-300">{h.by}</b> marked <span className={STATUS[h.s]?.text || 'text-zinc-500'}>{STATUS[h.s]?.label || 'cleared'}</span>
              {h.n ? <span className="font-typewriter text-zinc-500">: {h.n}</span> : null}
            </p>
          ))}
        </div>
      )}
    </li>
  );
}

// ------------------------------------------------------------------ page
const TestPlans = () => {
  const [results, setResults] = useState({}); // your own marks
  const [summary, setSummary] = useState({}); // team totals per check
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(() => localStorage.getItem('tp_token'));
  const [user, setUser] = useState(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState({});
  const [active, setActive] = useState(PLANS[0].id);
  const [toast, setToast] = useState('');
  const [viewPick, setViewPick] = useState('player');
  const [jobs, setJobs] = useState({});
  const [kits, setKits] = useState({});
  const [shotCfg, setShotCfg] = useState(null); // null until the server says it takes screenshots
  const [game, setGame] = useState(null);
  const [lending, setLending] = useState('');
  const sections = useRef({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.results();
      const map = {};
      (data.summary || []).forEach((r) => { map[key(r.r, r.t)] = r; });
      setSummary(map);
      setLoadError('');
      api.jobs().then((j) => { setJobs(j.jobs || {}); setKits(j.kits || {}); setShotCfg(j.shots || null); }).catch(() => {});
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { document.title = 'Stonebridge RP'; load(); }, [load]);

  // keep this unlisted page out of search engines
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
  useEffect(() => {
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, [load]);

  const loadMine = useCallback(() => {
    if (!token) { setResults({}); return; }
    api.mine(token).then((d) => {
      const map = {};
      (d.results || []).forEach((r) => { map[key(r.r, r.t)] = r; });
      setResults(map);
    }).catch(() => {});
  }, [token]);
  useEffect(() => { loadMine(); }, [loadMine]);

  const refreshMe = useCallback(() => {
    if (!token) { setUser(null); setGame(null); return; }
    api.me(token).then((r) => { setUser(r.user); setGame(r.game || null); }).catch((e) => {
      if (e.status === 401) { localStorage.removeItem('tp_token'); setToken(null); }
    });
  }, [token]);
  useEffect(() => { refreshMe(); }, [refreshMe]);
  useEffect(() => {
    const id = setInterval(refreshMe, 30000);
    return () => clearInterval(id);
  }, [refreshMe]);

  const lendJob = async (planId, i) => {
    setLending(`${planId}:${i}`);
    try {
      const r = await api.lend(token, planId, i);
      setGame({ online: true, lend: r.lend });
      setToast(`You are now ${r.lend.label} in game. Clock on to start.`);
    } catch (e) {
      setToast(e.message);
      refreshMe();
    } finally {
      setLending('');
    }
  };

  const handBack = async () => {
    setLending('back');
    try {
      await api.handback(token);
      setGame((g) => ({ ...g, lend: null }));
      setToast('Test job handed back. You are on your own job again.');
    } catch (e) {
      setToast(e.message);
    } finally {
      setLending('');
    }
  };

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  // which plan is on screen, for the index
  useEffect(() => {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.dataset.plan); });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.values(sections.current).forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [filter, query]);

  const signedIn = (tok, u) => {
    localStorage.setItem('tp_token', tok);
    setToken(tok);
    setUser(u);
    setShowSignIn(false);
    setToast(`Signed in as ${u.name}`);
  };

  const signOut = async () => {
    try { await api.logout(token); } catch { /* already gone */ }
    localStorage.removeItem('tp_token');
    cancelCfxLogin();
    setToken(null);
    setUser(null);
  };

  const mark = async (r, t, s, n) => {
    const k = key(r, t);
    const before = results[k];
    setResults((m) => {
      const next = { ...m };
      if (s === 'untested') delete next[k];
      else next[k] = { r, t, s, n, at: Date.now() / 1000, p: before?.p };
      return next;
    });
    // does this mark finish the plan for this tester? (the server then takes back test kits)
    const plan = viewPlans.find((p) => p.id === r);
    const planTests = plan?.tests || [];
    // names for the Discord ticket a fail opens
    const check = s === 'fail' ? planTests.find((tc) => tc.id === t) : null;
    const info = check ? { plan: plan.name, check: check.title, expected: check.expect } : undefined;
    const done = s !== 'untested' && planTests.every((tc) => tc.id === t || results[key(r, tc.id)]);
    try {
      const res = await api.mark(token, r, t, s, n, done, info);
      if (res.summary) setSummary((m) => ({ ...m, [k]: res.summary }));
      if (res.kitsReturned) setToast(done ? 'Plan finished: your test kit has been taken back. Thanks!' : 'That test kit has been taken back.');
    } catch (e) {
      setResults((m) => ({ ...m, [k]: before }));
      if (e.status === 401) { localStorage.removeItem('tp_token'); setToken(null); setToast('Your sign-in ran out. Sign in again.'); }
      else setToast(e.message);
    }
  };

  const setShots = (r, t, change) => setResults((m) => {
    const k = key(r, t);
    return m[k] ? { ...m, [k]: { ...m[k], p: change(m[k].p || []) } } : m;
  });
  const shotError = (e) => {
    if (e.status === 401) { localStorage.removeItem('tp_token'); setToken(null); setToast('Your sign-in ran out. Sign in again.'); }
    else setToast(e.message);
  };

  const view = user?.staff ? viewPick : 'player';
  // Signed in: your own progress. Signed out: the team's verdict on each check.
  const shown = useMemo(() => {
    if (user) return results;
    const m = {};
    Object.entries(summary).forEach(([k, v]) => { const st = teamStatus(v); if (st) m[k] = { s: st }; });
    return m;
  }, [user, results, summary]);
  const viewPlans = useMemo(() => plansFor(view, !!user?.staff), [view, user]);
  const TOTAL = viewPlans.reduce((n, p) => n + p.tests.length, 0);

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => viewPlans.map((p) => {
    const planHit = !q || p.name.toLowerCase().includes(q) || p.id.includes(q);
    const tests = p.tests.filter((tc) => {
      const r = shown[key(p.id, tc.id)];
      if (filter === 'untested' && r) return false;
      if (filter !== 'all' && filter !== 'untested' && r?.s !== filter) return false;
      return planHit || tc.title.toLowerCase().includes(q);
    });
    return { ...p, shown: tests };
  }).filter((p) => p.shown.length > 0), [viewPlans, shown, filter, q]);

  const totals = useMemo(() => {
    const c = { pass: 0, fail: 0, blocked: 0, done: 0 };
    viewPlans.forEach((p) => p.tests.forEach((tc) => {
      const r = shown[key(p.id, tc.id)];
      if (r && c[r.s] !== undefined) { c[r.s] += 1; c.done += 1; }
    }));
    return c;
  }, [viewPlans, shown]);

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Resource', 'Plan', 'Test', 'Checks', 'My result', 'When', 'My note', 'Team passed', 'Team failed', 'Team blocked']];
    viewPlans.forEach((p) => p.tests.forEach((tc) => {
      const r = results[key(p.id, tc.id)];
      const t = summary[key(p.id, tc.id)] || {};
      rows.push([p.id, p.name, tc.title, view === 'staff' ? 'Staff' : 'Player', r ? STATUS[r.s].label : 'Not tested', r ? new Date(r.at * 1000).toISOString() : '', r?.n, t.pass || 0, t.fail || 0, t.blocked || 0]);
    }));
    const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `stonebridge-test-results-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const viewSwitch = user?.staff ? (
    <div className="max-w-7xl mx-auto px-6 pt-8">
    <div className="grid grid-cols-3 border border-zinc-800 max-w-md">
      {[['player', 'Player checks'], ['staff', 'Staff checks'], ['report', 'Report']].map(([id, label]) => (
        <button
          key={id}
          onClick={() => { setViewPick(id); setCollapsed({}); }}
          className={`text-[11px] font-black uppercase py-2.5 ${view === id ? 'bg-[#d97706] text-black' : 'text-zinc-500 hover:text-white'}`}
        >{label}</button>
      ))}
    </div>
    </div>
  ) : null;

  const jump = (id) => {
    setCollapsed((c) => ({ ...c, [id]: false }));
    setTimeout(() => sections.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  return (
    <div className="bg-[#0a0a0c] text-zinc-100 min-h-screen font-sans selection:bg-[#d97706]">
      <Navbar />

      <header className="pt-28 pb-8 px-6 border-b border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end gap-6 justify-between">
          <div className="border-l-4 border-[#a37e2c] pl-6">
            <p className="font-typewriter text-zinc-500 text-sm mb-1">Stonebridge Works Department // Quality Control</p>
            <h1 className="font-header uppercase italic text-4xl md:text-5xl tracking-tight">Test <span className="text-[#d97706]">Plans</span></h1>
            <p className="text-zinc-400 text-sm mt-2 max-w-2xl">
              Every Stonebridge-built system, with what to do and what should happen. Sign in with your Cfx.re
              account, work through a plan in game, and mark each check. Your name goes on every result.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3 border border-white/10 bg-zinc-950 px-3 py-2">
                {user.avatar && <img src={user.avatar} alt="" className="w-8 h-8 rounded-full" />}
                <div className="leading-tight">
                  <p className="font-ui text-[9px] uppercase tracking-widest text-zinc-500">Testing as{user.staff ? " · Staff" : ""}</p>
                  <p className="font-bold">{user.name}</p>
                </div>
                <button onClick={signOut} title="Sign out" className="ml-2 text-zinc-500 hover:text-white"><LogOut size={16} /></button>
              </div>
            ) : null}
            {user && game?.lend ? (
              <div className="flex items-center gap-3 border border-[#d97706]/50 bg-[#d97706]/10 px-3 py-2">
                <Briefcase size={16} className="text-[#d97706]" />
                <div className="leading-tight">
                  <p className="font-ui text-[9px] uppercase tracking-widest text-zinc-500">Test job</p>
                  <p className="font-bold text-sm">{game.lend.label}</p>
                </div>
                <button
                  onClick={handBack}
                  disabled={lending === 'back'}
                  className="ml-2 border border-zinc-700 hover:border-[#d97706] text-[10px] font-black uppercase px-2 py-1 disabled:opacity-50"
                >Hand back</button>
              </div>
            ) : null}
            {user ? (
              null
            ) : (
              <button onClick={() => setShowSignIn(true)} className="bg-[#d97706] hover:bg-[#b45309] text-black px-5 py-3 font-black uppercase text-xs shadow-[0_0_15px_rgba(217,119,6,0.3)]">
                Sign in with Cfx.re
              </button>
            )}
            <button onClick={() => setShowSettings(true)} title="Server link" className="border border-zinc-800 hover:border-[#d97706] text-zinc-500 hover:text-[#d97706] p-3"><Settings size={16} /></button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-8">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2 mb-2 text-sm">
            <p><span className="font-header text-3xl">{totals.done}</span><span className="text-zinc-500"> / {TOTAL} checks {user ? 'done by you' : 'tested by the team'}</span></p>
            <p className="text-emerald-400">{totals.pass} passed</p>
            <p className="text-red-400">{totals.fail} failed</p>
            <p className="text-[#c9a557]">{totals.blocked} blocked</p>
            <p className="text-zinc-500">{viewPlans.length} resources</p>
            {loading && <Loader2 size={14} className="animate-spin text-zinc-500" />}
          </div>
          <Bar counts={totals} total={TOTAL} className="h-2" />
        </div>
      </header>

      {loadError && (
        <div className="max-w-7xl mx-auto px-6 mt-6">
          <div className="flex flex-wrap items-center gap-3 border border-red-900 bg-red-950/30 text-red-300 px-4 py-3 text-sm">
            <AlertTriangle size={16} /> <span>{loadError} You can still read the plans; results won't show or save until it's back.</span>
            <button onClick={() => setShowSettings(true)} className="ml-auto underline">Server link</button>
            <button onClick={load} className="underline">Retry</button>
          </div>
        </div>
      )}

      {viewSwitch}
      {view === 'report' ? (
        <div className="max-w-7xl mx-auto px-6 py-8">
          <TestReport token={token} />
        </div>
      ) : (
      <div className="max-w-7xl mx-auto px-6 py-8 grid lg:grid-cols-[260px_1fr] gap-8">
        {/* INDEX */}
        <aside className="lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto pr-1">
          <div className="relative mb-3">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a resource or check"
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-[#d97706] outline-none pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1 mb-4">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`text-[10px] font-black uppercase px-2 py-1 border ${filter === f.id ? 'bg-[#d97706] border-[#d97706] text-black' : 'border-zinc-800 text-zinc-500 hover:text-white'}`}
              >{f.label}</button>
            ))}
          </div>
          {GROUPS.map((g) => {
            const plans = visible.filter((p) => p.group === g.id);
            if (!plans.length) return null;
            return (
              <div key={g.id} className="mb-4">
                <p className="font-ui text-[9px] uppercase tracking-[0.2em] text-[#a37e2c] mb-1">{g.label}</p>
                {plans.map((p) => {
                  const c = countFor(p, shown);
                  return (
                    <button
                      key={p.id}
                      onClick={() => jump(p.id)}
                      className={`w-full text-left px-2 py-1.5 border-l-2 ${active === p.id ? 'border-[#d97706] bg-zinc-900' : 'border-transparent hover:bg-zinc-900/60'}`}
                    >
                      <div className="flex justify-between text-xs">
                        <span className={active === p.id ? 'text-white' : 'text-zinc-400'}>{p.name}</span>
                        <span className={`text-zinc-600 ${c.fail ? 'text-red-400' : ''}`}>{c.done}/{p.tests.length}</span>
                      </div>
                      <Bar counts={c} total={p.tests.length} className="h-0.5 mt-1" />
                    </button>
                  );
                })}
              </div>
            );
          })}
          <div className="flex gap-2 mt-6 pt-4 border-t border-white/5">
            <button onClick={exportCsv} className="flex-1 inline-flex items-center justify-center gap-1 border border-zinc-800 hover:border-[#d97706] text-zinc-400 text-[10px] font-black uppercase py-2"><Download size={12} /> CSV</button>
            <button
              onClick={() => setCollapsed(Object.keys(collapsed).length ? {} : Object.fromEntries(viewPlans.map((p) => [p.id, true])))}
              className="flex-1 border border-zinc-800 hover:border-[#d97706] text-zinc-400 text-[10px] font-black uppercase py-2"
            >{Object.keys(collapsed).some((k) => collapsed[k]) ? 'Expand all' : 'Collapse all'}</button>
          </div>
        </aside>

        {/* PLANS */}
        <main className="space-y-10 min-w-0">
          {!user && (
            <p className="text-sm text-zinc-500 border border-dashed border-zinc-800 px-4 py-3">
              You're reading the plans. <button onClick={() => setShowSignIn(true)} className="text-[#d97706] underline">Sign in with Cfx.re</button> to mark checks.
            </p>
          )}
          {visible.length === 0 && <p className="text-zinc-500">Nothing matches that filter.</p>}
          {visible.map((p) => {
            const c = countFor(p, shown);
            const badge = STATE_BADGE[p.state];
            const isCollapsed = collapsed[p.id];
            return (
              <section key={p.id} data-plan={p.id} ref={(el) => { sections.current[p.id] = el; }} className="scroll-mt-24">
                <div className="flex items-start gap-3 cursor-pointer group" onClick={() => setCollapsed((m) => ({ ...m, [p.id]: !m[p.id] }))}>
                  <span className="mt-2 text-zinc-600 group-hover:text-[#d97706]">{isCollapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-header uppercase italic text-2xl tracking-tight">{p.name}</h2>
                      <span className="font-mono text-xs text-zinc-500">{p.id}</span>
                      <span className={`text-[9px] font-ui uppercase tracking-widest border px-2 py-0.5 ${badge.cls}`}>{badge.label}</span>
                      <span className="ml-auto text-xs text-zinc-500">{c.done}/{p.tests.length} done{c.fail ? <span className="text-red-400"> · {c.fail} failed</span> : null}</span>
                    </div>
                    <p className="text-zinc-400 text-sm mt-1">{p.about}</p>
                    <Bar counts={c} total={p.tests.length} className="h-1 mt-3" />
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="mt-4 ml-8">
                    {p.notes.length > 0 && (
                      <div className="mb-3 bg-zinc-900 border border-zinc-700 px-4 py-3">
                        <p className="font-ui text-[9px] uppercase tracking-widest text-zinc-400 mb-1">Staff tools</p>
                        <ul className="text-sm text-zinc-300 list-disc ml-4 space-y-0.5">
                          {p.notes.map((n, i) => <li key={i}>{n}</li>)}
                        </ul>
                      </div>
                    )}
                    {(p.setup.length > 0 || jobs[p.id] || kits[p.id]) && (
                      <div className="mb-4 bg-[#a37e2c]/10 border border-[#a37e2c]/30 px-4 py-3">
                        <p className="font-ui text-[9px] uppercase tracking-widest text-[#c9a557] mb-1">Before you start</p>
                        <ul className="text-sm text-zinc-300 list-disc ml-4 space-y-0.5">
                          {p.setup.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                        {p.shopping && (
                          <div className="mt-3 pt-3 border-t border-[#a37e2c]/20">
                            <p className="font-ui text-[9px] uppercase tracking-widest text-[#c9a557] mb-1 inline-flex items-center gap-1"><ShoppingBasket size={11} /> {p.shopping.title}</p>
                            <p className="text-xs text-zinc-500 mb-2">{p.shopping.note}</p>
                            <div className="grid gap-3 md:grid-cols-3">
                              {p.shopping.shops.map((sh) => (
                                <div key={sh.shop} className="bg-black/30 border border-[#a37e2c]/20 px-3 py-2">
                                  <p className="text-xs font-semibold text-zinc-200 mb-1">{sh.shop}</p>
                                  <table className="w-full text-sm">
                                    <tbody>
                                      {sh.items.map(([name, qty, why]) => (
                                        <tr key={name} className="align-top" title={why}>
                                          <td className="pr-2 py-0.5 font-mono text-[#d97706] w-8 text-right">{qty}×</td>
                                          <td className="py-0.5 text-zinc-300">{name}<span className="block text-[11px] text-zinc-500 leading-tight">{why}</span></td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ))}
                            </div>
                            {p.shopping.cook && (
                              <>
                                <p className="font-ui text-[9px] uppercase tracking-widest text-[#c9a557] mt-3 mb-1">Cook it like this</p>
                                <ol className="text-sm text-zinc-300 list-decimal ml-5 space-y-0.5">
                                  {p.shopping.cook.map((c, i) => <li key={i}>{c}</li>)}
                                </ol>
                              </>
                            )}
                          </div>
                        )}
                        {kits[p.id] && (
                          <div className="mt-3 pt-3 border-t border-[#a37e2c]/20 flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-ui text-[9px] uppercase tracking-widest text-[#c9a557] mr-1 inline-flex items-center gap-1"><Package size={11} /> Test kit</span>
                            {kits[p.id].map((k) => (
                              <span key={k.name} className="text-zinc-300">
                                <code className="font-mono text-[#d97706] bg-black/50 px-1.5 py-0.5">/starttest {k.name}</code> gives you a {k.label}
                                {k.test && <span className="text-xs text-zinc-500"> (taken back when you mark "{p.tests.find((tc) => tc.id === k.test)?.title || k.test}")</span>}
                              </span>
                            ))}
                            <span className="text-xs text-zinc-500 w-full">Kits are taken back as soon as you've marked every check below, or type /endtest.</span>
                          </div>
                        )}
                        {jobs[p.id] && (
                          <div className="mt-3 pt-3 border-t border-[#a37e2c]/20">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-ui text-[9px] uppercase tracking-widest text-[#c9a557] mr-1 inline-flex items-center gap-1"><Briefcase size={11} /> Lend me a job</span>
                              {jobs[p.id].map((o) => {
                                const current = game?.lend?.plan === p.id && game.lend.label === o.label;
                                return (
                                  <button
                                    key={o.i}
                                    disabled={!user || current || lending !== ''}
                                    onClick={() => lendJob(p.id, o.i)}
                                    title={user ? `In game: /testjob ${p.id.replace(/^dook-/, '')} ${o.i}` : 'Sign in first'}
                                    className={`text-[10px] font-black uppercase px-3 py-1.5 border ${current ? 'bg-[#d97706] border-[#d97706] text-black' : 'border-[#a37e2c]/50 text-zinc-200 hover:border-[#d97706] hover:text-[#d97706]'} disabled:cursor-not-allowed ${!user ? 'opacity-50' : ''}`}
                                  >
                                    {lending === `${p.id}:${o.i}` ? <Loader2 size={11} className="inline animate-spin" /> : o.label}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-xs text-zinc-500 mt-2">
                              {!user
                                ? 'Sign in, then be in the city on the same Cfx.re account.'
                                : game && !game.online
                                  ? 'Join the city and load a character first, then press a job.'
                                  : `Your own job comes back when you press Hand back, type /testjob done, or next load in. In game you can also type /testjob ${p.id.replace(/^dook-/, '')} 1.`}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                    <ul className="space-y-2">
                      {p.shown.map((tc) => (
                        <TestCase
                          key={tc.id}
                          plan={p}
                          tc={tc}
                          index={p.tests.indexOf(tc)}
                          result={user ? results[key(p.id, tc.id)] : null}
                          team={summary[key(p.id, tc.id)]}
                          user={user}
                          token={token}
                          shotCfg={shotCfg}
                          onMark={mark}
                          onShots={setShots}
                          onError={shotError}
                        />
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </main>
      </div>

      )}

      {showSignIn && <SignIn onClose={() => setShowSignIn(false)} onSignedIn={signedIn} />}
      {showSettings && <ServerSettings onClose={() => setShowSettings(false)} onSaved={load} />}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-zinc-900 border border-[#d97706] px-4 py-2 text-sm">{toast}</div>
      )}
    </div>
  );
};

export default TestPlans;

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Loader2, RefreshCw, Search, X } from 'lucide-react';
import { GROUPS, PLANS } from '../data/testplans';
import { ShotLink } from './Screenshots';
import { REPLY_KINDS, ReplyEditor, StaffReply } from './StaffReply';
import { api } from '../lib/testplanApi';

// Staff-only report: every tester's current result on every check.

const STATUS = {
  pass: { label: 'Pass', text: 'text-emerald-400', bg: 'bg-emerald-500' },
  fail: { label: 'Fail', text: 'text-red-400', bg: 'bg-red-500' },
  blocked: { label: 'Blocked', text: 'text-[#c9a557]', bg: 'bg-[#a37e2c]' },
};

const when = (unix) => (unix ? new Date(unix * 1000).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '');

// resource/test -> names, for every plan including staff ones
const CHECKS = {};
let TOTAL = 0;
PLANS.forEach((p) => p.tests.forEach((tc) => {
  CHECKS[`${p.id}/${tc.id}`] = { plan: p.name, group: p.group, title: tc.title, staff: !!(p.staff || tc.staff) };
  TOTAL += 1;
}));

// A fail or blocked result staff haven't answered, or that was saved again after the answer.
const needsReply = (r) => r.s !== 'pass' && !!CHECKS[`${r.r}/${r.t}`] && !r.y?.new;

function downloadCsv(name, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

function Stat({ value, label, cls = '' }) {
  return (
    <div className="border border-white/10 bg-zinc-950 px-4 py-3">
      <p className={`font-header text-3xl ${cls}`}>{value}</p>
      <p className="font-ui text-[9px] uppercase tracking-widest text-zinc-500 mt-1">{label}</p>
    </div>
  );
}

export default function TestReport({ token }) {
  const [marks, setMarks] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tester, setTester] = useState('');
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [busyLog, setBusyLog] = useState(false);
  const [replying, setReplying] = useState(''); // resource/test/tester

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.report(token);
      setMarks(d.marks || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const sendReply = async (r, kind, text) => {
    const res = await api.reply(token, r.r, r.t, r.id, kind, text);
    setMarks((list) => list.map((m) => (m.r === r.r && m.t === r.t && m.id === r.id ? { ...m, y: res.reply } : m)));
  };
  const waiting = useMemo(() => (marks || []).filter(needsReply).length, [marks]);

  const testers = useMemo(() => {
    const m = {};
    (marks || []).forEach((r) => {
      const t = m[r.id] || (m[r.id] = { id: r.id, name: r.by, av: r.av, pass: 0, fail: 0, blocked: 0, done: 0, last: 0 });
      t[r.s] = (t[r.s] || 0) + 1;
      t.done += 1;
      if (r.at > t.last) { t.last = r.at; t.name = r.by; t.av = r.av; }
    });
    return Object.values(m).sort((a, b) => b.done - a.done);
  }, [marks]);

  const coverage = useMemo(() => {
    const perCheck = {};
    (marks || []).forEach((r) => {
      const k = `${r.r}/${r.t}`;
      const c = perCheck[k] || (perCheck[k] = { fail: 0, blocked: 0, pass: 0 });
      c[r.s] += 1;
    });
    const byPlan = PLANS.map((p) => {
      let covered = 0; let failing = 0; let blocked = 0;
      p.tests.forEach((tc) => {
        const c = perCheck[`${p.id}/${tc.id}`];
        if (c) { covered += 1; if (c.fail) failing += 1; else if (c.blocked) blocked += 1; }
      });
      return { id: p.id, name: p.name, group: p.group, total: p.tests.length, covered, failing, blocked };
    });
    const covered = Object.keys(perCheck).filter((k) => CHECKS[k]).length;
    const failing = Object.entries(perCheck).filter(([k, c]) => CHECKS[k] && c.fail).length;
    return { byPlan, covered, failing };
  }, [marks]);

  const ql = q.trim().toLowerCase();
  const rows = useMemo(() => (marks || []).filter((r) => {
    if (tester && String(r.id) !== tester) return false;
    if (status === 'reply' ? !needsReply(r) : status !== 'all' && r.s !== status) return false;
    if (!ql) return true;
    const c = CHECKS[`${r.r}/${r.t}`];
    return r.r.includes(ql) || (c && (c.plan.toLowerCase().includes(ql) || c.title.toLowerCase().includes(ql)));
  }), [marks, tester, status, ql]);

  const exportResults = () => {
    const out = [['Resource', 'Plan', 'Check', 'Checks', 'Tester', 'Result', 'When', 'Note', 'Screenshots', 'Staff reply']];
    rows.forEach((r) => {
      const c = CHECKS[`${r.r}/${r.t}`];
      out.push([r.r, c?.plan || '(removed)', c?.title || r.t, c?.staff ? 'Staff' : 'Player', r.by, STATUS[r.s]?.label, new Date(r.at * 1000).toISOString(), r.n, r.p?.length || 0, r.y ? [REPLY_KINDS[r.y.k]?.heading, r.y.n].filter(Boolean).join('. ') : '']);
    });
    downloadCsv('stonebridge-test-report', out);
  };

  const exportHistory = async () => {
    setBusyLog(true);
    try {
      const d = await api.reportLog(token);
      const out = [['When', 'Tester', 'Resource', 'Plan', 'Check', 'Result', 'Note']];
      (d.log || []).forEach((r) => {
        const c = CHECKS[`${r.r}/${r.t}`];
        out.push([new Date(r.at * 1000).toISOString(), r.by, r.r, c?.plan || '(removed)', c?.title || r.t, STATUS[r.s]?.label || 'Cleared', r.n]);
      });
      downloadCsv('stonebridge-test-history', out);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyLog(false);
    }
  };

  if (error && !marks) {
    return <p className="border border-red-900 bg-red-950/30 text-red-300 px-4 py-3 text-sm">{error}</p>;
  }
  if (!marks) return <Loader2 className="animate-spin text-zinc-500" />;

  const pickedTester = testers.find((t) => String(t.id) === tester);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-header uppercase italic text-3xl tracking-tight">Staff <span className="text-[#d97706]">Report</span></h2>
          <p className="text-zinc-400 text-sm mt-1">Every tester's current result on every check. Click a tester to see only theirs.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-1 border border-zinc-800 hover:border-[#d97706] text-zinc-400 text-[10px] font-black uppercase px-3 py-2">
            {loading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Refresh
          </button>
          <button onClick={exportResults} className="inline-flex items-center gap-1 border border-zinc-800 hover:border-[#d97706] text-zinc-400 text-[10px] font-black uppercase px-3 py-2">
            <Download size={12} /> Results CSV
          </button>
          <button onClick={exportHistory} disabled={busyLog} className="inline-flex items-center gap-1 border border-zinc-800 hover:border-[#d97706] text-zinc-400 text-[10px] font-black uppercase px-3 py-2 disabled:opacity-50">
            {busyLog ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />} Full history CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat value={testers.length} label="Testers" />
        <Stat value={`${coverage.covered}/${TOTAL}`} label="Checks tested by anyone" />
        <Stat value={coverage.failing} label="Checks with a fail" cls={coverage.failing ? 'text-red-400' : ''} />
        <Stat value={waiting} label="Waiting for a reply" cls={waiting ? 'text-[#d97706]' : ''} />
        <Stat value={marks.length} label="Results saved" />
      </div>

      {/* TESTERS */}
      <section>
        <p className="font-ui text-[9px] uppercase tracking-[0.2em] text-[#a37e2c] mb-2">Testers</p>
        {testers.length === 0 ? <p className="text-zinc-500 text-sm">Nobody has saved a result yet.</p> : (
          <div className="overflow-x-auto border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-zinc-950 text-left font-ui text-[9px] uppercase tracking-widest text-zinc-500">
                <tr><th className="px-3 py-2">Tester</th><th className="px-3 py-2">Done</th><th className="px-3 py-2">Pass</th><th className="px-3 py-2">Fail</th><th className="px-3 py-2">Blocked</th><th className="px-3 py-2">Last active</th></tr>
              </thead>
              <tbody>
                {testers.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setTester(String(t.id) === tester ? '' : String(t.id))}
                    className={`border-t border-white/5 cursor-pointer ${String(t.id) === tester ? 'bg-[#d97706]/15' : 'hover:bg-zinc-900'}`}
                  >
                    <td className="px-3 py-2"><span className="inline-flex items-center gap-2">{t.av && <img src={t.av} alt="" className="w-5 h-5 rounded-full" />}<b>{t.name}</b></span></td>
                    <td className="px-3 py-2">{t.done} <span className="text-zinc-600">({Math.round((t.done / TOTAL) * 100)}%)</span></td>
                    <td className="px-3 py-2 text-emerald-400">{t.pass}</td>
                    <td className="px-3 py-2 text-red-400">{t.fail}</td>
                    <td className="px-3 py-2 text-[#c9a557]">{t.blocked}</td>
                    <td className="px-3 py-2 text-zinc-500">{when(t.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* COVERAGE */}
      <section>
        <p className="font-ui text-[9px] uppercase tracking-[0.2em] text-[#a37e2c] mb-2">Coverage by resource</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
          {GROUPS.map((g) => coverage.byPlan.filter((p) => p.group === g.id).map((p) => (
            <button key={p.id} onClick={() => setQ(p.id)} className="text-left py-1.5 group">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400 group-hover:text-white">{p.name}</span>
                <span className="text-zinc-600">
                  {p.covered}/{p.total}
                  {p.failing ? <span className="text-red-400"> · {p.failing} failing</span> : null}
                  {p.blocked ? <span className="text-[#c9a557]"> · {p.blocked} blocked</span> : null}
                </span>
              </div>
              <div className="flex w-full h-1 bg-zinc-800 mt-1 overflow-hidden">
                <div className="bg-red-500" style={{ width: `${(p.failing / p.total) * 100}%` }} />
                <div className="bg-[#a37e2c]" style={{ width: `${(p.blocked / p.total) * 100}%` }} />
                <div className="bg-emerald-500" style={{ width: `${((p.covered - p.failing - p.blocked) / p.total) * 100}%` }} />
              </div>
            </button>
          )))}
        </div>
      </section>

      {/* RESULTS */}
      <section>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <p className="font-ui text-[9px] uppercase tracking-[0.2em] text-[#a37e2c] mr-2">Results ({rows.length})</p>
          {[['all', 'All'], ['reply', `Needs a reply (${waiting})`], ['fail', 'Failed'], ['blocked', 'Blocked'], ['pass', 'Passed']].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setStatus(id)}
              className={`text-[10px] font-black uppercase px-2 py-1 border ${status === id ? 'bg-[#d97706] border-[#d97706] text-black' : 'border-zinc-800 text-zinc-500 hover:text-white'}`}
            >{label}</button>
          ))}
          <select
            value={tester}
            onChange={(e) => setTester(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 text-xs px-2 py-1 text-zinc-300"
          >
            <option value="">All testers</option>
            {testers.map((t) => <option key={t.id} value={String(t.id)}>{t.name}</option>)}
          </select>
          <div className="relative ml-auto">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Resource or check"
              className="bg-zinc-950 border border-zinc-800 focus:border-[#d97706] outline-none pl-7 pr-7 py-1 text-xs w-56"
            />
            {q && <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500"><X size={12} /></button>}
          </div>
        </div>
        {pickedTester && (
          <p className="text-xs text-zinc-500 mb-2">
            Showing <b className="text-zinc-300">{pickedTester.name}</b>. They haven't tested {TOTAL - pickedTester.done} checks yet.
          </p>
        )}
        <div className="overflow-x-auto border border-white/10">
          <table className="w-full text-sm">
            <thead className="bg-zinc-950 text-left font-ui text-[9px] uppercase tracking-widest text-zinc-500">
              <tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Tester</th><th className="px-3 py-2">Resource</th><th className="px-3 py-2">Check</th><th className="px-3 py-2">Result</th><th className="px-3 py-2">Note</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-4 text-zinc-500">Nothing matches.</td></tr>}
              {rows.map((r) => {
                const c = CHECKS[`${r.r}/${r.t}`];
                const id = `${r.r}/${r.t}/${r.id}`;
                return (
                  <tr key={id} className="border-t border-white/5 align-top">
                    <td className="px-3 py-2 text-zinc-500 whitespace-nowrap">{when(r.at)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.by}</td>
                    <td className="px-3 py-2 text-zinc-400">{c?.plan || <span className="text-zinc-600">{r.r} (removed)</span>}</td>
                    <td className="px-3 py-2">{c?.title || r.t}{c?.staff && <span className="ml-2 text-[9px] font-ui uppercase text-zinc-500 border border-zinc-700 px-1">Staff</span>}</td>
                    <td className={`px-3 py-2 font-bold ${STATUS[r.s]?.text}`}>{STATUS[r.s]?.label}</td>
                    <td className="px-3 py-2 font-typewriter text-zinc-400 text-xs whitespace-pre-wrap max-w-md">{r.n}{r.p?.length ? <div className={r.n ? 'mt-1' : ''}><ShotLink token={token} ids={r.p} /></div> : null}
                      {r.y && replying !== id && <StaffReply reply={r.y} when={when} className={`font-sans ${r.n || r.p?.length ? 'mt-2' : ''}`} />}
                      {c && r.s !== 'pass' && (replying === id
                        ? <ReplyEditor reply={r.y} onSend={(k, n) => sendReply(r, k, n)} onClose={() => setReplying('')} />
                        : <button onClick={() => setReplying(id)} className="mt-1 block font-sans text-[11px] font-bold uppercase text-[#d97706] hover:text-white">{r.y ? 'Edit reply' : 'Reply'}</button>)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

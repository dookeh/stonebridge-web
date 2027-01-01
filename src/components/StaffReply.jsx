import React, { useState } from 'react';
import { Info, Loader2, Wrench } from 'lucide-react';

// A staff answer to a failed or blocked result: { k: kind, n: text, by, at, new }.
// new = the tester hasn't saved the result again since.

export const REPLY_KINDS = {
  fixed: { label: 'Fixed', heading: 'Fixed, please test again', icon: Wrench, text: 'text-emerald-400', edge: 'border-emerald-600', hint: 'Anything they should know before testing again (optional)' },
  intended: { label: 'Meant to be like this', heading: 'Meant to be like this', icon: Info, text: 'text-sky-400', edge: 'border-sky-600', hint: 'Why does it work that way?' },
};

export function StaffReply({ reply, when, className = '' }) {
  const kind = REPLY_KINDS[reply.k];
  if (!kind) return null;
  const Icon = kind.icon;
  return (
    <div className={`border-l-2 ${kind.edge} bg-black/50 px-3 py-2 ${reply.new ? '' : 'opacity-60'} ${className}`}>
      <p className={`text-xs font-bold inline-flex items-center gap-1.5 ${kind.text}`}><Icon size={12} /> {kind.heading}</p>
      {reply.n && <p className="text-sm text-zinc-200 whitespace-pre-wrap break-words mt-0.5">{reply.n}</p>}
      <p className="text-[11px] text-zinc-500 mt-0.5">{reply.by} · {when(reply.at)}{reply.new ? '' : ' · tested again since'}</p>
    </div>
  );
}

// onSend(kind, text) saves the reply; an empty kind takes it back.
export function ReplyEditor({ reply, onSend, onClose }) {
  const [kind, setKind] = useState(reply?.k || 'fixed');
  const [text, setText] = useState(reply?.n || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (k, n) => {
    setBusy(true);
    setError('');
    try {
      await onSend(k, n);
      onClose();
    } catch (e) {
      setError(e.status === 404 ? 'The game server needs updating before you can reply.' : e.message);
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 border border-white/10 bg-black/50 p-3 font-sans">
      <div className="flex flex-wrap gap-1 mb-2">
        {Object.entries(REPLY_KINDS).map(([id, k]) => (
          <button
            key={id}
            aria-pressed={kind === id}
            onClick={() => setKind(id)}
            className={`text-[10px] font-black uppercase px-2 py-1 border ${kind === id ? 'bg-[#d97706] border-[#d97706] text-black' : 'border-zinc-700 text-zinc-400 hover:text-white'}`}
          >{k.label}</button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={1500}
        aria-label="Reply to the tester"
        placeholder={REPLY_KINDS[kind].hint}
        className="w-full bg-black border border-zinc-700 focus:border-[#d97706] outline-none p-2 text-sm text-zinc-200"
      />
      {error && <p role="alert" className="text-red-400 text-xs mt-1">{error}</p>}
      <div className="flex items-center gap-2 mt-1">
        <button
          onClick={() => send(kind, text.trim())}
          disabled={busy || (kind === 'intended' && !text.trim())}
          className="bg-[#d97706] text-black text-[11px] font-black uppercase px-3 py-1 disabled:opacity-40 inline-flex items-center gap-1"
        >{busy && <Loader2 size={11} className="animate-spin" />} Send reply</button>
        <button onClick={onClose} className="text-zinc-500 hover:text-white text-[11px] uppercase px-2">Cancel</button>
        {reply && <button onClick={() => send('', '')} disabled={busy} className="ml-auto text-zinc-500 hover:text-red-400 text-[11px] uppercase px-2">Delete reply</button>}
      </div>
    </div>
  );
}

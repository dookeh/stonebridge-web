import React, { useEffect, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { loadShot } from '../lib/screenshots';

function Shot({ token, id, className, alt }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setUrl('');
    setError('');
    loadShot(token, id).then((u) => live && setUrl(u)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [token, id]);
  if (error) return <span className="text-red-300 text-xs p-2">{error}</span>;
  if (!url) return <Loader2 size={16} className="animate-spin text-zinc-500 m-auto" />;
  return <img src={url} alt={alt} className={className} />;
}

export function ShotViewer({ token, ids, start = 0, onClose }) {
  const [i, setI] = useState(start);
  const n = ids.length;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI((v) => (v + 1) % n);
      if (e.key === 'ArrowLeft') setI((v) => (v + n - 1) % n);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [n, onClose]);
  return (
    <div role="dialog" aria-label="Screenshots" className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4 md:p-10" onClick={onClose}>
      <div className="flex max-w-full max-h-full" onClick={(e) => e.stopPropagation()}>
        <Shot token={token} id={ids[i]} alt={`Screenshot ${i + 1} of ${n}`} className="max-w-full max-h-[85vh] object-contain border border-white/10" />
      </div>
      <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-zinc-400 hover:text-white p-2"><X size={24} /></button>
      {n > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/80 px-3 py-1 text-sm text-zinc-300" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setI((i + n - 1) % n)} aria-label="Previous" className="p-1 hover:text-[#d97706]"><ChevronLeft size={18} /></button>
          {i + 1} / {n}
          <button onClick={() => setI((i + 1) % n)} aria-label="Next" className="p-1 hover:text-[#d97706]"><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  );
}

/** "2 screenshots" link that opens the viewer. Pictures load only when opened. */
export function ShotLink({ token, ids, className = '' }) {
  const [open, setOpen] = useState(false);
  if (!token || !ids?.length) return null;
  return (
    <>
      <button onClick={() => setOpen(true)} className={`inline-flex items-center gap-1 text-[11px] font-bold text-[#d97706] hover:text-white whitespace-nowrap ${className}`}>
        <Camera size={12} /> {ids.length} screenshot{ids.length > 1 ? 's' : ''}
      </button>
      {open && <ShotViewer token={token} ids={ids} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Thumbnails with a remove button, for the tester's own result. */
export function ShotStrip({ token, ids, onRemove }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      {ids.map((id, i) => (
        <div key={id} className="relative w-28 h-16 bg-black border border-zinc-700 flex">
          <button onClick={() => setOpen(i)} className="w-full h-full flex" aria-label={`Open screenshot ${i + 1}`}>
            <Shot token={token} id={id} alt={`Screenshot ${i + 1}`} className="w-full h-full object-cover" />
          </button>
          <button onClick={() => onRemove(id)} aria-label={`Remove screenshot ${i + 1}`} title="Remove" className="absolute top-0 right-0 bg-black/80 text-zinc-300 hover:text-red-400 p-1"><X size={12} /></button>
        </div>
      ))}
      {open !== null && ids[open] && <ShotViewer token={token} ids={ids} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

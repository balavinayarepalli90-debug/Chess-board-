import { useEffect, useRef, useState } from 'react';
import type { Chess, Move } from 'chess.js';
import { ArrowRightToLine, Check, ChevronLeft, ChevronRight, Copy, ListOrdered, Upload } from 'lucide-react';
import type { MoveAnnotation } from '../../types/chess';
import { GRADE_META } from '../../config/themes';
import { loadPractice } from './training';

interface Props {
  moves: Move[];
  annotations: MoveAnnotation[];
  ply: number;
  view: (ply: number) => void;
  fen: string;
  game: Chess;
  onLoad: (game: Chess) => void;
}

export function MovePanel({ moves, annotations, ply, view, fen, game, onLoad }: Props) {
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (list.current) list.current.scrollTop = active ? active.offsetTop - list.current.clientHeight / 2 : 0;
  }, [ply]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(label: string) {
    setError('');
    try {
      await navigator.clipboard.writeText(label === 'FEN' ? fen : game.pgn());
      setCopied(label);
    } catch {
      setError('Clipboard unavailable. Check browser permissions.');
    }
  }

  function load() {
    try {
      onLoad(loadPractice(input));
    } catch {
      setError('Use a valid FEN or PGN with moves left to play.');
    }
  }

  return (
    <section className="rv-panel">
      <header className="flex items-center justify-between">
        <h3><ListOrdered size={18} />Moves</h3>
        <div className="flex items-center">
          <button className="rv-icon" aria-label="Previous move" disabled={!ply} onClick={() => view(ply - 1)}><ChevronLeft size={18} /></button>
          <button className="rv-icon" aria-label="Next move" disabled={ply === moves.length} onClick={() => view(ply + 1)}><ChevronRight size={18} /></button>
          <button className="rv-icon" aria-label="Latest position" disabled={ply === moves.length} onClick={() => view(moves.length)}><ArrowRightToLine size={17} /></button>
        </div>
      </header>
      <div className="rv-moves" ref={list}>
        {!moves.length && <span>Play a move to start the list.</span>}
        {moves.map((move, i) => {
          const annotation = annotations.find(a => a.ply === i + 1);
          return (
            <button key={i} aria-current={ply === i + 1} onClick={() => view(i + 1)}>
              {(move.color === 'w' || i === 0) && <span>{move.before.split(' ')[5]}{move.color === 'w' ? '.' : '…'}</span>}
              {move.san}
              {annotation && <strong style={{ color: GRADE_META[annotation.grade].color }}>{GRADE_META[annotation.grade].symbol}</strong>}
            </button>
          );
        })}
      </div>
      <div className="flex gap-1 mt-3">
        {['FEN', 'PGN'].map(label => (
          <button className="rv-btn flex-1" key={label} onClick={() => copy(label)}>
            {copied === label ? <Check size={13} /> : <Copy size={13} />}
            {copied === label ? 'Copied' : 'Copy'} {label}
          </button>
        ))}
        <button className="rv-btn" aria-expanded={loading} onClick={() => { setLoading(!loading); setError(''); }}>
          <Upload size={13} /> Load
        </button>
      </div>
      {loading && (
        <div className="space-y-2 mt-3">
          <textarea rows={3} value={input} aria-label="FEN or PGN" placeholder="Paste FEN or PGN"
            onChange={e => setInput(e.target.value)} className="w-full p-2 bg-[var(--bg)] rounded-lg text-sm" />
          <p className="text-xs text-[var(--muted)]">Replaces this game with untimed practice. No rating change or saved result.</p>
          <button className="rv-btn rv-primary w-full" disabled={!input.trim()} onClick={load}>Practice this position</button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    </section>
  );
}

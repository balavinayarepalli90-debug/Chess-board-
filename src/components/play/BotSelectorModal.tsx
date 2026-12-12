import { useEffect, useRef, useState } from 'react';
import { Check, Lock, Swords, Trophy, X } from 'lucide-react';
import type { BotProfile, PieceColor, TimeControl } from '../../types/chess';
import { BOT_PROFILES, TIME_CONTROLS } from '../../config/bots';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { portrait } from './rivals';

export interface MatchSetup {
  bot: BotProfile;
  playerColor: PieceColor;
  timeControl: TimeControl;
}

interface Props extends MatchSetup {
  inProgress: boolean;
  onSelect: (setup: MatchSetup) => void;
  onClose: () => void;
}

export function BotSelectorModal({ bot, playerColor, timeControl, inProgress, onSelect, onClose }: Props) {
  const { store } = useChessStore();
  const { canPlayBot, openUpgradeModal } = useEntitlements();
  const [chosen, setChosen] = useState(bot);
  const [color, setColor] = useState<PieceColor | 'random'>(playerColor);
  const [clock, setClock] = useState(timeControl);
  const dialog = useRef<HTMLDialogElement>(null);
  const record = store.botProgress[chosen.id];
  const locked = !canPlayBot(chosen);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    return () => node.close();
  }, []);

  function play() {
    onClose();
    if (locked) {
      openUpgradeModal(chosen.tier === 'royal' ? 'royal_bots' : 'pro_bots');
      return;
    }
    onSelect({
      bot: chosen,
      playerColor: color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color,
      timeControl: clock,
    });
  }

  return (
    <dialog
      className="rival-picker" aria-labelledby="rival-heading" ref={dialog}
      onCancel={onClose} onClick={e => { if (e.target === dialog.current) onClose(); }}
    >
      <div className="flex flex-col max-h-[93dvh]">
        <header className="flex items-center justify-between px-4 py-3">
          <h2 id="rival-heading" className="text-xl font-extrabold">Choose your rival</h2>
          <button className="rv-icon" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </header>
        <div className="rv-roster">
          {BOT_PROFILES.map(profile => (
            <button
              key={profile.id} aria-pressed={profile === chosen} onClick={() => setChosen(profile)}
              className="rv-card" title={profile.tagline}
            >
              <img src={portrait(profile)} alt="" />
              <strong>{profile.name}</strong>
              <span>{profile.elo} Elo</span>
              {!canPlayBot(profile)
                ? <small><Lock size={11} />{profile.tier === 'royal' ? 'Royal' : 'Pro'}</small>
                : store.botProgress[profile.id]?.wins > 0 && <small><Trophy size={13} aria-label="Beaten" /></small>}
              {profile === chosen && <i><Check size={14} strokeWidth={3} /></i>}
            </button>
          ))}
        </div>
        <footer className="p-4 space-y-3">
          <div className="text-sm" aria-live="polite">
            <div className="flex items-center gap-2 mb-1">
              <strong className="text-[var(--accent)]">{chosen.tagline}</strong>
              {record && <span className="text-xs text-[var(--muted)]">{record.wins}W · {record.draws}D · {record.losses}L</span>}
            </div>
            <p>{chosen.description}</p>
          </div>
          <div className="flex items-center gap-2 justify-between flex-wrap">
            <div className="flex gap-1" role="group" aria-label="Play as">
              {(['w', 'b', 'random'] as const).map(side => (
                <button key={side} className="rv-btn" aria-pressed={side === color} onClick={() => setColor(side)}>
                  <i className={`rv-side rv-${side}`} />{side === 'w' ? 'White' : side === 'b' ? 'Black' : 'Random'}
                </button>
              ))}
            </div>
            <select
              className="rv-btn" aria-label="Time control" value={clock.id}
              onChange={e => setClock(TIME_CONTROLS.find(tc => tc.id === e.target.value)!)}
            >
              {TIME_CONTROLS.map(tc => (
                <option key={tc.id} value={tc.id}>
                  {tc.initialMs ? `${tc.label} · ${tc.category}` : tc.label}
                </option>
              ))}
            </select>
          </div>
          {inProgress && !locked && <p className="text-xs text-[var(--muted)]">Starting over discards the current game.</p>}
          <button className="rv-btn rv-primary w-full" onClick={play}>
            {locked ? <Lock size={17} /> : <Swords size={18} />}
            {locked ? `Unlock with ${chosen.tier === 'royal' ? 'Royal' : 'Pro'}` : `Play ${chosen.name}`}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

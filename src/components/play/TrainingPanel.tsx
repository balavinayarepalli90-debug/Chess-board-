import { useState } from 'react';
import { Check, CheckSquare, GraduationCap, Lock, Radar, ShieldCheck, Target } from 'lucide-react';
import type { MoveAnnotation } from '../../types/chess';
import type { OpeningMeterStatus } from '../../coach/openingMeter';
import { GRADE_META } from '../../config/themes';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';

type Scan = 'checks' | 'captures' | 'threats';

interface Props {
  annotation?: MoveAnnotation;
  meter: OpeningMeterStatus | null;
  onShowBest: (annotation: MoveAnnotation) => void;
  grading: boolean;
  unavailable: boolean;
  fen: string;
}

const toggles = [
  { id: 'blunderGuard', label: 'Blunder guard', icon: ShieldCheck, feature: null },
  { id: 'dangerRadar', label: 'Danger radar', icon: Radar, feature: 'danger_radar' },
  { id: 'cctChecklist', label: 'CCT scan', icon: CheckSquare, feature: null },
  { id: 'openingMeter', label: 'Opening meter', icon: Target, feature: 'opening_meter' },
] as const;

function Checklist() {
  const [scan, setScan] = useState<Partial<Record<Scan, boolean>>>({});
  return (
    <div className="flex gap-1 mt-2">
      {(['checks', 'captures', 'threats'] as const).map(k => (
        <button key={k} className="rv-btn flex-1 capitalize" aria-pressed={!!scan[k]}
          onClick={() => setScan({ ...scan, [k]: !scan[k] })}>
          {k}
        </button>
      ))}
    </div>
  );
}

export function TrainingPanel({ annotation, meter, onShowBest, grading, unavailable, fen }: Props) {
  const { store, updateTrainingAids } = useChessStore();
  const { canUseFeature, openUpgradeModal } = useEntitlements();
  const aids = store.profile.trainingAids;
  const grade = annotation && GRADE_META[annotation.grade];
  return (
    <section className="rv-panel rv-coach" aria-label="Live coach">
      <header className="flex items-center justify-between">
        <h3><GraduationCap size={20} />Live coach</h3>
        <button className="rv-switch" role="switch" aria-checked={aids.coachMode}
          aria-label="Live coach" onClick={() => updateTrainingAids({ coachMode: !aids.coachMode })}>
          {aids.coachMode ? 'On' : 'Off'} <i />
        </button>
      </header>
      {aids.coachMode ? (
        <>
          <div className="rv-feedback" aria-live="polite">
            {grading ? 'Checking your move…' : unavailable ? 'Coach unavailable. You can still play.' : annotation && grade ? (
              <>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <strong>
                    {annotation.moveNumber}{annotation.color === 'w' ? '.' : '…'} {annotation.san}
                    <span className="ml-2" style={{ color: grade.color }}>{grade.symbol} {grade.label}</span>
                  </strong>
                  {annotation.bestMoveSan && !['best', 'brilliant'].includes(annotation.grade) && (
                    <button className="text-xs text-[var(--accent)] font-bold" onClick={() => onShowBest(annotation)}>
                      Show {annotation.bestMoveSan}
                    </button>
                  )}
                </div>
                {annotation.explanation}
              </>
            ) : 'I’ll grade your moves and explain what changed. For a nudge, tap Hint.'}
          </div>
          {meter && (
            <div className="flex gap-2 text-xs justify-between mb-3" aria-label={`Opening principles: ${meter.score}/3`}>
              {[
                ['Center', meter.centerControl],
                [`Pieces ${meter.minorPiecesDeveloped}/4`, meter.minorPiecesDeveloped >= 2],
                ['Castled', meter.kingCastled],
              ].map(([label, done]) => (
                <span key={String(label)} className={done ? 'text-emerald-300' : 'text-[var(--muted)]'}>
                  {done && <Check className="inline" size={12} />} {label}
                </span>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            {toggles.map(({ id, label, icon: Icon, feature }) => {
              const locked = feature && !canUseFeature(feature);
              return (
                <button key={id} className="rv-btn" aria-pressed={!locked && aids[id]}
                  onClick={() => locked ? openUpgradeModal(feature) : updateTrainingAids({ [id]: !aids[id] })}>
                  <Icon size={15} />{label}{locked && <Lock size={12} className="ml-auto text-amber-300" />}
                </button>
              );
            })}
          </div>
          {aids.cctChecklist && <Checklist key={fen} />}
        </>
      ) : <p className="text-sm mt-3 text-[var(--muted)]">Focus mode · No hints, grades or live evaluation.</p>}
    </section>
  );
}

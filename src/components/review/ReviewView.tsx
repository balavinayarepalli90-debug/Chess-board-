import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Lock,
  Puzzle,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Target,
  BookOpen,
  Crosshair,
  Youtube,
  ExternalLink,
} from 'lucide-react';
import { BoardArrow, StoredGame } from '../../types/chess';
import { GRADE_META } from '../../config/themes';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { analyzeFullGame, FullGameReview } from '../../coach/reviewEngine';
import { buildPersonalizedStudyPlan, PersonalizedStudyPlan } from '../../coach/studyPlan';
import { Chessboard } from '../board/Chessboard';
import { EvalBar } from '../board/EvalBar';

interface ReviewViewProps {
  game: StoredGame;
  onBack: () => void;
  onPracticeMistakes: () => void;
}

export const ReviewView: React.FC<ReviewViewProps> = ({
  game,
  onBack,
  onPracticeMistakes,
}) => {
  const { store, saveGame, addPersonalPuzzles } = useChessStore();
  const { isPro, canUseFeature, remainingDailyReviews, consumeDailyQuota, openUpgradeModal } = useEntitlements();
  const unlimited = canUseFeature('unlimited_reviews');

  const [review, setReview] = useState<FullGameReview | null>(null);
  const [studyPlan, setStudyPlan] = useState<PersonalizedStudyPlan | null>(null);
  const [panelTab, setPanelTab] = useState<'breakdown' | 'plan'>('breakdown');
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ cur: 0, total: 0 });
  const [quotaReached, setQuotaReached] = useState(false);
  const [plyIndex, setPlyIndex] = useState(0); // 0 = start, 1..N = after move N

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!consumeDailyQuota('reviews')) {
        setQuotaReached(true);
        return;
      }

      setQuotaReached(false);
      setAnalyzing(true);
      try {
        const res = await analyzeFullGame({
          pgn: game.pgn,
          playerColor: game.playerColor,
          opponentElo: game.opponentElo,
          sourceGameId: game.id,
          depth: isPro ? 9 : 7,
          onProgress: (cur, total) => {
            if (!cancelled) setProgress({ cur, total });
          },
        });
        if (cancelled) return;
        const plan = buildPersonalizedStudyPlan({
          review: res,
          pgn: game.pgn,
          playerColor: game.playerColor,
          estimatedElo: res.estimatedGameElo,
        });
        setReview(res);
        setStudyPlan(plan);
        setPlyIndex(res.annotations.length);

        saveGame({
          ...game,
          accuracy: res.accuracy,
          estimatedGameElo: res.estimatedGameElo,
          mistakeCategories: res.mistakeCategories,
        });
        if (res.extractedPuzzles.length > 0) {
          addPersonalPuzzles(res.extractedPuzzles);
        }
      } finally {
        if (!cancelled) setAnalyzing(false);
      }
    };

    // StrictMode replays mount effects. Only charge the active review.
    const start = window.setTimeout(run, 0);
    return () => {
      window.clearTimeout(start);
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, unlimited]);

  // Keyboard navigation
  useEffect(() => {
    if (!review) return;
    const maxPly = review.annotations.length;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPlyIndex((p) => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setPlyIndex((p) => Math.min(maxPly, p + 1));
      else if (e.key === 'ArrowUp') setPlyIndex(0);
      else if (e.key === 'ArrowDown') setPlyIndex(maxPly);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [review]);

  const currentAnn = review && plyIndex > 0 ? review.annotations[plyIndex - 1] : null;
  const currentFen = currentAnn
    ? currentAnn.fenAfter
    : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const arrows: BoardArrow[] = useMemo(() => {
    if (!currentAnn) return [];
    const out: BoardArrow[] = [];
    if (currentAnn.grade === 'blunder' || currentAnn.grade === 'mistake') {
      out.push({ from: currentAnn.from, to: currentAnn.to, color: '#E53935' });
      if (currentAnn.bestMoveUci.length >= 4) {
        out.push({
          from: currentAnn.bestMoveUci.slice(0, 2),
          to: currentAnn.bestMoveUci.slice(2, 4),
          color: '#4ADE80',
        });
      }
    }
    return out;
  }, [currentAnn]);

  if (quotaReached) {
    return (
      <div className="max-w-lg mx-auto my-12 p-6 rounded-md bg-[#182028] border border-[#26323F] space-y-4">
        <h2 className="text-base font-semibold text-[#F1F5F9]">Daily Free Review Limit Reached</h2>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          You have used all 3 free full-match reviews for today. Your quota resets automatically
          tomorrow. Plus and higher plans include unlimited reviews.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded text-xs font-medium bg-[#0F1419] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => openUpgradeModal('unlimited_reviews')}
            className="px-3.5 py-2 rounded text-xs font-semibold bg-[#4ADE80] text-[#0F1419] cursor-pointer"
          >
            View plans
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full max-w-[1340px] mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)_400px] gap-4 items-start">
      <div className="hidden lg:flex h-[580px] pt-9 pb-9">
        <EvalBar
          cp={currentAnn?.evalAfterCp ?? 20}
          mate={currentAnn?.mateAfter ?? null}
          orientation={game.playerColor}
        />
      </div>

      {/* Board + Playback */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full max-w-[580px] flex flex-col gap-2">
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[#182028] border border-[#26323F]">
            <button
              type="button"
              onClick={onBack}
              className="text-xs text-[#94A3B8] hover:text-[#F1F5F9] flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <div className="text-xs font-medium text-[#F1F5F9]">
              Review vs. {game.opponentName}{' '}
              {game.opponentElo ? `(${game.opponentElo} Elo)` : ''}
            </div>
            <span className="text-[11px] font-mono-tabular text-[#94A3B8]">
              {!unlimited ? `${remainingDailyReviews} free left today` : 'Unlimited reviews'}
            </span>
          </div>

          <Chessboard
            fen={currentFen}
            orientation={game.playerColor}
            themeId={store.profile.boardTheme}
            interactive={false}
            lastMove={currentAnn ? { from: currentAnn.from, to: currentAnn.to } : null}
            moveBadge={
              currentAnn ? { square: currentAnn.to, grade: currentAnn.grade } : null
            }
            arrows={arrows}
            onMove={() => {}}
          />

          {/* Playback Controls */}
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[#182028] border border-[#26323F]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Jump to start"
                onClick={() => setPlyIndex(0)}
                className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Previous move"
                onClick={() => setPlyIndex((p) => Math.max(0, p - 1))}
                className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next move"
                onClick={() =>
                  setPlyIndex((p) => Math.min(review?.annotations.length ?? 0, p + 1))
                }
                className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Jump to end"
                onClick={() => setPlyIndex(review?.annotations.length ?? 0)}
                className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
            <span className="font-mono-tabular text-xs text-[#94A3B8]">
              Ply {plyIndex} / {review?.annotations.length ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* Right Review & Personalized Study Plan Panel */}
      <aside
        aria-label="Post-match review and personalized study plan"
        className="w-full bg-[#182028] border border-[#26323F] rounded-md overflow-hidden flex flex-col"
      >
        {analyzing || !review ? (
          <div className="p-6 space-y-3 text-center">
            <div className="text-sm font-semibold text-[#F1F5F9]">Analyzing Match...</div>
            <div className="w-full h-2 rounded bg-[#0F1419] overflow-hidden border border-[#26323F]">
              <div
                className="h-full bg-[#4ADE80] transition-all duration-200"
                style={{
                  width: `${
                    progress.total > 0 ? Math.round((progress.cur / progress.total) * 100) : 15
                  }%`,
                }}
              />
            </div>
            <div className="text-xs font-mono-tabular text-[#94A3B8]">
              Move {progress.cur} of {progress.total || '?'}
            </div>
          </div>
        ) : (
          <>
            {/* Accuracy & Estimated Elo */}
            <div className="p-3.5 border-b border-[#26323F] flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  Match Accuracy
                </div>
                <div className="text-2xl font-mono-tabular font-bold text-[#4ADE80]">
                  {review.accuracy}%
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  Estimated Game Elo
                </div>
                <div className="text-xl font-mono-tabular font-semibold text-[#F1F5F9]">
                  {review.estimatedGameElo}
                </div>
              </div>
            </div>

            {/* Switcher: Match Breakdown | What to Learn & Videos */}
            <div className="grid grid-cols-2 border-b border-[#26323F]">
              <button
                type="button"
                onClick={() => setPanelTab('breakdown')}
                className={`py-2.5 text-xs font-semibold border-r border-[#26323F] cursor-pointer ${
                  panelTab === 'breakdown'
                    ? 'bg-[#1F2933] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Match Breakdown
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('plan')}
                className={`py-2.5 text-xs font-semibold cursor-pointer ${
                  panelTab === 'plan'
                    ? 'bg-[#1F2933] text-[#4ADE80]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                What to Learn &amp; Videos
              </button>
            </div>

            {panelTab === 'breakdown' ? (
              <>
                {/* Clickable Evaluation Graph */}
                {review.annotations.length > 1 && (
                  <div className="p-3 border-b border-[#26323F]">
                    <div className="text-[11px] text-[#94A3B8] mb-1.5">
                      Evaluation Timeline (click any point)
                    </div>
                    <svg
                      viewBox={`0 0 ${review.annotations.length * 10} 60`}
                      className="w-full h-14 bg-[#0F1419] rounded border border-[#26323F]"
                      preserveAspectRatio="none"
                    >
                      <line
                        x1="0"
                        y1="30"
                        x2={review.annotations.length * 10}
                        y2="30"
                        stroke="#26323F"
                        strokeDasharray="3,2"
                      />
                      <polyline
                        fill="none"
                        stroke="#4ADE80"
                        strokeWidth="1.8"
                        points={review.annotations
                          .map((a, idx) => {
                            const clamped = Math.max(-800, Math.min(800, a.evalAfterCp));
                            const y = 30 - (clamped / 800) * 26;
                            return `${idx * 10 + 5},${y}`;
                          })
                          .join(' ')}
                      />
                      {review.annotations.map((a, idx) => {
                        const clamped = Math.max(-800, Math.min(800, a.evalAfterCp));
                        const y = 30 - (clamped / 800) * 26;
                        const isActive = plyIndex === a.ply;
                        const isBad = a.grade === 'blunder' || a.grade === 'mistake';
                        return (
                          <circle
                            key={a.ply}
                            cx={idx * 10 + 5}
                            cy={y}
                            r={isActive ? 4 : isBad ? 2.8 : 2}
                            fill={
                              isActive
                                ? '#38BDF8'
                                : isBad
                                ? '#E53935'
                                : 'rgba(74, 222, 128, 0.5)'
                            }
                            className="cursor-pointer"
                            onClick={() => setPlyIndex(a.ply)}
                          />
                        );
                      })}
                    </svg>
                  </div>
                )}

                {/* Current Move Explanation */}
                {currentAnn && (
                  <div className="p-3 border-b border-[#26323F] bg-[#0F1419]/50 space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[11px] font-bold text-white"
                        style={{ backgroundColor: GRADE_META[currentAnn.grade].color }}
                      >
                        {GRADE_META[currentAnn.grade].symbol} {GRADE_META[currentAnn.grade].label}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#F1F5F9]">
                        {currentAnn.moveNumber}. {currentAnn.san}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{currentAnn.explanation}</p>
                  </div>
                )}

                {/* Strengths & Key Mistakes */}
                <div className="p-3 space-y-3 overflow-y-auto max-h-[260px]">
                  <div>
                    <div className="text-xs font-semibold text-[#4ADE80] flex items-center gap-1.5 mb-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      What You Did Well
                    </div>
                    {review.strengths.length === 0 ? (
                      <p className="text-xs text-[#94A3B8]">
                        Completed match — focus on solid opening development and piece safety next game.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {review.strengths.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPlyIndex(s.ply)}
                            className="w-full text-left px-2.5 py-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-xs text-[#CBD5E1] cursor-pointer"
                          >
                            {s.text}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-[#FB8C00] flex items-center gap-1.5 mb-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      What You Could Have Done Better
                    </div>
                    {review.keyMistakes.length === 0 ? (
                      <p className="text-xs text-[#94A3B8]">
                        Zero major mistakes detected in this game.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {review.keyMistakes.map((m) => (
                          <button
                            key={m.ply}
                            type="button"
                            onClick={() => setPlyIndex(m.ply)}
                            className="w-full text-left px-2.5 py-2 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] space-y-0.5 cursor-pointer"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono-tabular font-semibold text-[#F1F5F9]">
                                Move {m.moveNumber}: {m.san}
                              </span>
                              <span
                                className="text-[10px] font-bold"
                                style={{ color: GRADE_META[m.grade].color }}
                              >
                                {GRADE_META[m.grade].label}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#94A3B8]">{m.explanation}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              /* Personalized Post-Match Study Plan: What to Learn, Openings, Tactics & YouTube Videos */
              <div className="p-3.5 space-y-3.5 overflow-y-auto max-h-[430px]">
                {studyPlan && (
                  <>
                    <div className="p-2.5 rounded bg-[#0F1419] border border-[#4ADE80]/30 text-xs text-[#CBD5E1] leading-relaxed">
                      {studyPlan.headline}
                    </div>

                    {/* What to Learn / Focus On */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-[#4ADE80]" />
                        What You Should Learn Next
                      </div>
                      {studyPlan.focusAreas.map((f, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded bg-[#0F1419] border border-[#26323F] space-y-0.5"
                        >
                          <div className="text-xs font-semibold text-[#F1F5F9]">{f.title}</div>
                          <div className="text-[11px] text-[#94A3B8] leading-relaxed">{f.detail}</div>
                        </div>
                      ))}
                    </div>

                    {/* Openings to Learn */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#4ADE80]" />
                        Openings You Should Learn
                      </div>
                      {studyPlan.openings.map((o, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded bg-[#0F1419] border border-[#26323F] space-y-0.5"
                        >
                          <div className="text-xs font-semibold text-[#F1F5F9]">
                            {o.name}{' '}
                            <span className="text-[10px] font-normal text-[#94A3B8]">
                              ({o.side})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">{o.reason}</div>
                        </div>
                      ))}
                    </div>

                    {/* Tactics to Practice */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                        <Crosshair className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Tactics to Practice
                      </div>
                      {studyPlan.tactics.map((t, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded bg-[#0F1419] border border-[#26323F] flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-medium text-[#F1F5F9]">{t.name}</div>
                            <div className="text-[11px] text-[#94A3B8]">{t.reason}</div>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                              t.priority === 'High'
                                ? 'bg-[#E53935]/15 text-[#FCA5A5]'
                                : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                            }`}
                          >
                            {t.priority}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* YouTube Videos to Watch */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                        <Youtube className="w-3.5 h-3.5 text-[#E53935]" />
                        YouTube Videos to Watch
                      </div>
                      {studyPlan.youtubeVideos.map((v, idx) => (
                        <a
                          key={idx}
                          href={v.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-2.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] space-y-0.5 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F1F5F9]">{v.title}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                          </div>
                          <div className="text-[11px] text-[#4ADE80]">
                            {v.channel} • {v.topic}
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">{v.reason}</div>
                        </a>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Personalized Puzzles CTA */}
            <div className="p-3 border-t border-[#26323F] space-y-1.5">
              {panelTab === 'breakdown' && (
                <button
                  type="button"
                  onClick={() => setPanelTab('plan')}
                  className="w-full py-1.5 rounded text-xs font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#38BDF8] cursor-pointer"
                >
                  See Openings to Learn &amp; YouTube Videos →
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!isPro) {
                    openUpgradeModal('personal_puzzles');
                    return;
                  }
                  onPracticeMistakes();
                }}
                className="w-full py-2 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isPro ? <Puzzle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {review.extractedPuzzles.length > 0
                  ? `Practice ${review.extractedPuzzles.length} Personalized Puzzles From This Match`
                  : 'Open Your Personalized Puzzle Deck'}
                {!isPro && ' (Pro)'}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};

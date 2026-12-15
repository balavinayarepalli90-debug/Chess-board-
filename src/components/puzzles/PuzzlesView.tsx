import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Chess } from 'chess.js';
import {
  CheckCircle2,
  Lightbulb,
  Lock,
  RotateCcw,
  BookOpen,
  Crown,
  Flame,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react';
import { BoardArrow, PieceColor, PieceType } from '../../types/chess';
import { PUZZLE_PACKS, STARTER_PUZZLES } from '../../puzzles/starterPacks';
import { OPENING_LINES } from '../../puzzles/openings';
import { ENDGAME_DRILLS } from '../../puzzles/endgames';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { Chessboard } from '../board/Chessboard';
import { PuzzleTrailMap } from './PuzzleTrailMap';
import { chooseBotMove } from '../../engine/botEngine';
import { BOT_PROFILES } from '../../config/bots';
import { soundEngine } from '../../audio/sound';

export type PuzzleSection = 'trail' | 'starter' | 'mistakes' | 'warmup' | 'openings' | 'endgames';

interface PuzzlesViewProps {
  initialSection?: PuzzleSection;
  onGoPlayBot: () => void;
}

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  initialSection = 'trail',
  onGoPlayBot,
}) => {
  const { store, markPersonalPuzzleAttempt, completeWarmupStep, recordRoadwayProgress } =
    useChessStore();
  const { isPro, maxRoadwayZone, remainingDailyPuzzles, consumeDailyQuota, openUpgradeModal } =
    useEntitlements();

  const [section, setSection] = useState<PuzzleSection>(initialSection);

  // Sync if parent changes initialSection (e.g. from Review -> Mistakes)
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  // Sub-nav horizontal scroll fade detection (no visible native scrollbar, fade only when scrollable)
  const subNavRef = useRef<HTMLDivElement>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkSubNavOverflow = useCallback(() => {
    const el = subNavRef.current;
    if (!el) return;
    setCanScrollRight(el.scrollWidth > el.clientWidth + 2 && el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkSubNavOverflow();
    window.addEventListener('resize', checkSubNavOverflow);
    return () => window.removeEventListener('resize', checkSubNavOverflow);
  }, [checkSubNavOverflow]);

  // Active Trail node solving state (null = show topographic map)
  const [activeTrailIdx, setActiveTrailIdx] = useState<number | null>(null);
  const [trailAttempts, setTrailAttempts] = useState(0);

  // Starter packs state
  const [packId, setPackId] = useState<string>('free_piece');
  const packPuzzles = useMemo(
    () => STARTER_PUZZLES.filter((p) => p.packId === packId),
    [packId]
  );
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<'solving' | 'correct' | 'wrong'>('solving');
  const [showHint, setShowHint] = useState(false);
  const [solvedFen, setSolvedFen] = useState<string | null>(null);
  const [quotaReached, setQuotaReached] = useState(false);

  // Personal mistakes deck state
  const [personalIdx, setPersonalIdx] = useState(0);

  // Opening Trainer state
  const [openingId, setOpeningId] = useState(OPENING_LINES[0].id);
  const [openingStep, setOpeningStep] = useState(0);
  const [openingFeedback, setOpeningFeedback] = useState<string>('Play the next move in the line.');

  // Endgame Drill state
  const [drillId, setDrillId] = useState(ENDGAME_DRILLS[0].id);
  const drillChessRef = useRef(new Chess(ENDGAME_DRILLS[0].fen));
  const [drillFen, setDrillFen] = useState(ENDGAME_DRILLS[0].fen);
  const [drillStatus, setDrillStatus] = useState<string>('Your move — convert the winning endgame.');
  const [drillThinking, setDrillThinking] = useState(false);

  const activeTrailPuzzle =
    activeTrailIdx !== null ? STARTER_PUZZLES[activeTrailIdx % STARTER_PUZZLES.length] : null;
  const activeStarter = packPuzzles[puzzleIdx % Math.max(1, packPuzzles.length)];
  const activePersonal =
    store.personalPuzzles[personalIdx % Math.max(1, store.personalPuzzles.length)];
  const activeOpening = OPENING_LINES.find((o) => o.id === openingId) ?? OPENING_LINES[0];
  const activeDrill = ENDGAME_DRILLS.find((d) => d.id === drillId) ?? ENDGAME_DRILLS[0];

  const resetPuzzleUi = () => {
    setStatus('solving');
    setShowHint(false);
    setSolvedFen(null);
    setTrailAttempts(0);
  };

  const handleTrailMove = (from: string, to: string, promo?: PieceType) => {
    if (!activeTrailPuzzle || status === 'correct') return false;
    const expected = activeTrailPuzzle.solutionUci[0];
    const played = `${from}${to}${promo ?? ''}`;
    const c = new Chess(activeTrailPuzzle.fen);
    const m = c.move({ from, to, promotion: promo ?? 'q' });
    if (!m) return false;

    if (played.startsWith(expected.slice(0, 4))) {
      soundEngine.play('brilliant');
      setSolvedFen(c.fen());
      setStatus('correct');
      const stars: 1 | 2 | 3 = trailAttempts === 0 && !showHint ? 3 : trailAttempts <= 1 ? 2 : 1;
      recordRoadwayProgress(activeTrailPuzzle.id, { stars });
      completeWarmupStep('tacticsDrill');
    } else {
      soundEngine.play('blunder');
      setTrailAttempts((a) => a + 1);
      setStatus('wrong');
    }
    return true;
  };

  const handleStarterMove = (from: string, to: string, promo?: PieceType) => {
    if (!activeStarter || status === 'correct') return false;
    if (!isPro && remainingDailyPuzzles <= 0) {
      setQuotaReached(true);
      return false;
    }

    const expected = activeStarter.solutionUci[0];
    const played = `${from}${to}${promo ?? ''}`;
    const c = new Chess(activeStarter.fen);
    const m = c.move({ from, to, promotion: promo ?? 'q' });
    if (!m) return false;

    if (played.startsWith(expected.slice(0, 4))) {
      consumeDailyQuota('puzzles');
      soundEngine.play('brilliant');
      setSolvedFen(c.fen());
      setStatus('correct');
      setStreak((s) => s + 1);
      completeWarmupStep('tacticsDrill');
    } else {
      soundEngine.play('blunder');
      setStatus('wrong');
      setStreak(0);
    }
    return true;
  };

  const handlePersonalMove = (from: string, to: string, promo?: PieceType) => {
    if (!activePersonal || status === 'correct') return false;
    const expected = activePersonal.solutionUci[0];
    const played = `${from}${to}${promo ?? ''}`;
    const c = new Chess(activePersonal.fen);
    const m = c.move({ from, to, promotion: promo ?? 'q' });
    if (!m) return false;

    if (played.startsWith(expected.slice(0, 4))) {
      soundEngine.play('brilliant');
      setSolvedFen(c.fen());
      setStatus('correct');
      markPersonalPuzzleAttempt(activePersonal.id, true);
      completeWarmupStep('blunderPuzzles');
    } else {
      soundEngine.play('blunder');
      setStatus('wrong');
      markPersonalPuzzleAttempt(activePersonal.id, false);
    }
    return true;
  };

  const openingFen = useMemo(() => {
    const c = new Chess();
    for (let i = 0; i < openingStep && i < activeOpening.movesUci.length; i++) {
      const u = activeOpening.movesUci[i];
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: 'q' });
    }
    return c.fen();
  }, [activeOpening, openingStep]);

  const handleOpeningMove = (from: string, to: string) => {
    if (openingStep >= activeOpening.movesUci.length) return false;
    const expected = activeOpening.movesUci[openingStep];
    if (`${from}${to}` === expected.slice(0, 4)) {
      soundEngine.play('move');
      let nextStep = openingStep + 1;
      const checkBoard = new Chess();
      for (let i = 0; i < nextStep; i++) {
        const u = activeOpening.movesUci[i];
        checkBoard.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
      }
      if (nextStep < activeOpening.movesUci.length && checkBoard.turn() !== activeOpening.side) {
        nextStep += 1;
      }
      setOpeningStep(nextStep);
      setOpeningFeedback(
        nextStep >= activeOpening.movesUci.length
          ? 'Line complete. Well played.'
          : activeOpening.notes[nextStep - 1] ?? 'Good book move.'
      );
    } else {
      soundEngine.play('blunder');
      setOpeningFeedback(
        `Not the book move. Hint: move from ${expected.slice(0, 2)} to ${expected.slice(2, 4)}.`
      );
    }
    return true;
  };

  const handleDrillMove = async (from: string, to: string, promo?: PieceType) => {
    if (drillThinking) return false;
    const c = drillChessRef.current;
    if (c.isGameOver()) return false;
    const m = c.move({ from, to, promotion: promo ?? 'q' });
    if (!m) return false;
    soundEngine.play(m.captured ? 'capture' : 'move');
    setDrillFen(c.fen());

    if (c.isCheckmate()) {
      soundEngine.play('brilliant');
      setDrillStatus('Checkmate! Endgame converted cleanly.');
      return true;
    }
    if (c.isStalemate() || c.isDraw()) {
      soundEngine.play('blunder');
      setDrillStatus('Stalemate / Draw — reset and watch the enemy King’s escape squares.');
      return true;
    }

    setDrillThinking(true);
    const reply = await chooseBotMove(c.fen(), BOT_PROFILES[4]);
    if (reply && reply.length >= 4 && !c.isGameOver()) {
      c.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: 'q' });
      setDrillFen(c.fen());
    }
    setDrillThinking(false);
    return true;
  };

  const switchSection = (target: PuzzleSection) => {
    setSection(target);
    setActiveTrailIdx(null);
    resetPuzzleUi();
  };

  const subTabs: Array<{ id: PuzzleSection; label: string; proOnly?: boolean }> = [
    { id: 'trail', label: 'Trail' },
    { id: 'starter', label: 'Packs' },
    { id: 'mistakes', label: 'Mistakes', proOnly: true },
    { id: 'warmup', label: 'Warm-up', proOnly: true },
    { id: 'openings', label: 'Openings', proOnly: true },
    { id: 'endgames', label: 'Endgames', proOnly: true },
  ];

  // Determine current interactive puzzle board when in Trail Node / Packs / Mistakes
  const renderBoardPuzzleRoom = (
    puzzle: { title: string; rating?: number; fen: string; solutionUci: string[]; explanation: string; hintText?: string },
    onMoveHandler: (from: string, to: string, promo?: PieceType) => boolean,
    onNext: () => void,
    headerLeft?: React.ReactNode
  ) => {
    const turnColor: PieceColor = new Chess(puzzle.fen).turn();
    const hintArrows: BoardArrow[] =
      showHint && puzzle.solutionUci[0]
        ? [
            {
              from: puzzle.solutionUci[0].slice(0, 2),
              to: puzzle.solutionUci[0].slice(2, 4),
              color: 'rgba(200, 155, 84, 0.9)',
            },
          ]
        : [];

    return (
      <div className="flex-1 min-h-0 flex flex-col min-[960px]:flex-row overflow-y-auto min-[960px]:overflow-hidden mobile-bottom-safe">
        {/* Board Stage */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center p-3 min-[960px]:p-5">
          <div
            className="w-full"
            style={{ maxWidth: 'min(100%, calc(100dvh - 180px), 560px)' }}
          >
            <Chessboard
              fen={solvedFen ?? puzzle.fen}
              orientation={turnColor}
              themeId={store.profile.boardTheme}
              interactive={status !== 'correct'}
              allowedColors={[turnColor]}
              autoQueen={store.profile.autoQueen}
              arrows={hintArrows}
              onMove={onMoveHandler}
            />
          </div>
        </div>

        {/* Right Rail */}
        <aside className="w-full min-[960px]:w-[360px] shrink-0 bg-[#161412] border-t min-[960px]:border-t-0 min-[960px]:border-l border-[#2B2723] p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            {headerLeft}
            <div>
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#C89B54]">
                {turnColor === 'w' ? 'White to move' : 'Black to move'}
                {puzzle.rating ? ` · ${puzzle.rating} Elo` : ''}
              </div>
              <h3 className="font-serif-editorial text-lg font-semibold text-[#EFEAE0] mt-0.5">
                {puzzle.title}
              </h3>
            </div>

            {status === 'correct' && (
              <div className="p-3 rounded-[4px] bg-[#6F9E72]/15 border border-[#6F9E72]/40 space-y-1">
                <div className="text-xs font-semibold text-[#6F9E72] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Solved cleanly
                </div>
                <p className="text-xs text-[#EFEAE0]/90 leading-relaxed">{puzzle.explanation}</p>
              </div>
            )}

            {status === 'wrong' && (
              <div className="p-3 rounded-[4px] bg-[#B54B3C]/15 border border-[#B54B3C]/40 text-xs text-[#EFEAE0]">
                Not quite — check for captures, checks, and undefended pieces. Try again!
              </div>
            )}

            {showHint && puzzle.hintText && status !== 'correct' && (
              <div className="p-3 rounded-[4px] bg-[#1A1816] border border-[#C89B54]/40 text-xs text-[#EFEAE0]/90">
                <strong className="text-[#C89B54]">Hint:</strong> {puzzle.hintText}
              </div>
            )}

            {quotaReached && !isPro && (
              <div className="p-3 rounded-[4px] bg-[#1A1816] border border-[#C89B54]/50 space-y-2 text-xs">
                <p className="text-[#EFEAE0]">Daily free puzzle quota reached.</p>
                <button
                  type="button"
                  onClick={() => openUpgradeModal('personal_puzzles')}
                  className="px-3 py-1.5 rounded-[4px] bg-[#C89B54] text-[#121110] font-semibold cursor-pointer"
                >
                  Unlock Unlimited Puzzles
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#2B2723]">
            <button
              type="button"
              onClick={() => setShowHint(true)}
              disabled={status === 'correct'}
              className="py-2 rounded-[4px] bg-[#1A1816] hover:bg-[#24201C] border border-[#2B2723] text-xs font-medium text-[#EFEAE0] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#C89B54]" />
              Hint
            </button>
            {status === 'correct' ? (
              <button
                type="button"
                onClick={onNext}
                className="py-2 rounded-[4px] bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={resetPuzzleUi}
                className="py-2 rounded-[4px] bg-[#1A1816] hover:bg-[#24201C] border border-[#2B2723] text-xs font-medium text-[#A39A8E] hover:text-[#EFEAE0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </aside>
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-[calc(100dvh-48px)] min-[960px]:h-full bg-[#141311]">
      {/* Sub-Nav Bar: hidden native scrollbar + conditional right-edge mask fade */}
      <div className="sticky top-12 min-[960px]:top-0 z-20 bg-[#161412] border-b border-[#2B2723] px-3 sm:px-5 shrink-0">
        <div
          ref={subNavRef}
          onScroll={checkSubNavOverflow}
          className={`flex items-center gap-1.5 py-2 overflow-x-auto no-scrollbar ${
            canScrollRight ? 'scroll-fade-right' : ''
          }`}
        >
          {subTabs.map((t) => {
            const active = section === t.id;
            const locked = Boolean(t.proOnly && !isPro);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchSection(t.id)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#24201C] text-[#EFEAE0] border border-[#C89B54]/60'
                    : 'text-[#A39A8E] hover:text-[#EFEAE0] hover:bg-[#1A1816] border border-transparent'
                }`}
              >
                <span>{t.label}</span>
                {locked && <Lock className="w-3 h-3 text-[#C89B54]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION: TRAIL */}
      {section === 'trail' && activeTrailIdx === null && (
        <div className="flex-1 overflow-y-auto">
          <PuzzleTrailMap
            puzzles={STARTER_PUZZLES}
            progress={store.roadwayProgress}
            maxZone={maxRoadwayZone}
            onSelectNode={(idx) => {
              setActiveTrailIdx(idx);
              resetPuzzleUi();
            }}
            onLockedClick={() => openUpgradeModal('personal_puzzles')}
          />
        </div>
      )}

      {section === 'trail' && activeTrailIdx !== null && activeTrailPuzzle &&
        renderBoardPuzzleRoom(
          activeTrailPuzzle,
          handleTrailMove,
          () => {
            const next = activeTrailIdx + 1;
            if (next < Math.min(16, STARTER_PUZZLES.length)) {
              setActiveTrailIdx(next);
              resetPuzzleUi();
            } else {
              setActiveTrailIdx(null);
            }
          },
          <button
            type="button"
            onClick={() => setActiveTrailIdx(null)}
            className="inline-flex items-center gap-1.5 text-xs text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Trail Map
          </button>
        )}

      {/* SECTION: STARTER PACKS */}
      {section === 'starter' && activeStarter && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-4 py-2 border-b border-[#2B2723] bg-[#141210] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
            <div className="flex items-center gap-1.5">
              {PUZZLE_PACKS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPackId(p.id);
                    setPuzzleIdx(0);
                    resetPuzzleUi();
                  }}
                  className={`px-2.5 py-1 rounded-[4px] text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    packId === p.id
                      ? 'bg-[#C89B54] text-[#121110] font-semibold'
                      : 'bg-[#1A1816] border border-[#2B2723] text-[#A39A8E] hover:text-[#EFEAE0]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono-tabular text-[#C89B54] whitespace-nowrap">
              Streak: {streak}
            </span>
          </div>
          {renderBoardPuzzleRoom(activeStarter, handleStarterMove, () => {
            setPuzzleIdx((i) => i + 1);
            resetPuzzleUi();
          })}
        </div>
      )}

      {/* SECTION: MISTAKES */}
      {section === 'mistakes' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {!isPro ? (
            <div className="max-w-md mx-auto my-auto p-6 rounded-[6px] bg-[#1A1816] border border-[#2B2723] text-center space-y-3">
              <Crown className="w-6 h-6 text-[#C89B54] mx-auto" />
              <h3 className="font-serif-editorial text-lg font-semibold text-[#EFEAE0]">
                Personalized Mistakes Deck
              </h3>
              <p className="text-xs text-[#A39A8E]">
                Turn your own blunders from reviewed games into custom tactical drills.
              </p>
              <button
                type="button"
                onClick={() => openUpgradeModal('personal_puzzles')}
                className="px-4 py-2 rounded-[4px] bg-[#C89B54] text-[#121110] text-xs font-semibold cursor-pointer"
              >
                Unlock Mistakes Deck
              </button>
            </div>
          ) : !activePersonal ? (
            <div className="max-w-md mx-auto my-auto p-6 rounded-[6px] bg-[#1A1816] border border-[#2B2723] text-center space-y-3">
              <h3 className="font-serif-editorial text-lg font-semibold text-[#EFEAE0]">
                No personal mistakes queued yet
              </h3>
              <p className="text-xs text-[#A39A8E]">
                Play a bot match and open Review to generate personalized drills from your games.
              </p>
              <button
                type="button"
                onClick={onGoPlayBot}
                className="px-4 py-2 rounded-[4px] bg-[#C89B54] text-[#121110] text-xs font-semibold cursor-pointer"
              >
                Play a Bot Match
              </button>
            </div>
          ) : (
            renderBoardPuzzleRoom(
              {
                title: activePersonal.theme,
                fen: activePersonal.fen,
                solutionUci: activePersonal.solutionUci,
                explanation: activePersonal.explanation,
              },
              handlePersonalMove,
              () => {
                setPersonalIdx((i) => i + 1);
                resetPuzzleUi();
              }
            )
          )}
        </div>
      )}

      {/* SECTION: WARM-UP */}
      {section === 'warmup' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 mobile-bottom-safe">
          <div className="max-w-lg mx-auto rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-editorial text-xl font-semibold text-[#EFEAE0] flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#C89B54]" />
                Daily Warm-up
              </h3>
              <span className="font-mono-tabular text-xs text-[#C89B54]">
                {store.dailyWarmup.streak} day streak
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'tacticsDrill' as const, label: 'Solve a tactical puzzle', action: () => switchSection('trail') },
                { key: 'blunderPuzzles' as const, label: 'Drill a personal mistake', action: () => switchSection('mistakes') },
                { key: 'coachGame' as const, label: 'Play a coached bot match', action: onGoPlayBot },
              ].map((step) => {
                const done = store.dailyWarmup.stepsCompleted[step.key];
                return (
                  <div
                    key={step.key}
                    className="p-3 rounded-[4px] bg-[#161412] border border-[#2B2723] flex items-center justify-between gap-3"
                  >
                    <span className={done ? 'text-[#6F9E72] line-through' : 'text-[#EFEAE0]'}>
                      {step.label}
                    </span>
                    <button
                      type="button"
                      onClick={step.action}
                      className="px-3 py-1 rounded-[4px] bg-[#24201C] border border-[#2B2723] text-[#C89B54] font-semibold cursor-pointer"
                    >
                      {done ? 'Done' : 'Start'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: OPENINGS */}
      {section === 'openings' && (
        <div className="flex-1 min-h-0 flex flex-col min-[960px]:flex-row overflow-y-auto min-[960px]:overflow-hidden mobile-bottom-safe">
          <div className="flex-1 flex items-center justify-center p-3 min-[960px]:p-5">
            <div className="w-full" style={{ maxWidth: 'min(100%, calc(100dvh - 180px), 560px)' }}>
              <Chessboard
                fen={openingFen}
                orientation={activeOpening.side}
                themeId={store.profile.boardTheme}
                interactive={isPro}
                allowedColors={[activeOpening.side]}
                autoQueen
                onMove={handleOpeningMove}
              />
            </div>
          </div>
          <aside className="w-full min-[960px]:w-[360px] shrink-0 bg-[#161412] border-t min-[960px]:border-t-0 min-[960px]:border-l border-[#2B2723] p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-wider text-[#C89B54]">
              <BookOpen className="w-3.5 h-3.5" />
              Opening Trainer
            </div>
            <div className="flex flex-wrap gap-1.5">
              {OPENING_LINES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setOpeningId(o.id);
                    setOpeningStep(0);
                    setOpeningFeedback('Play the next move in the line.');
                  }}
                  className={`px-2.5 py-1 rounded-[4px] text-xs cursor-pointer ${
                    openingId === o.id
                      ? 'bg-[#C89B54] text-[#121110] font-semibold'
                      : 'bg-[#1A1816] border border-[#2B2723] text-[#A39A8E]'
                  }`}
                >
                  {o.name}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#EFEAE0] bg-[#1A1816] border border-[#2B2723] rounded-[4px] p-3">
              {openingFeedback}
            </p>
            <button
              type="button"
              onClick={() => {
                setOpeningStep(0);
                setOpeningFeedback('Line reset. Play the opening moves.');
              }}
              className="w-full py-2 rounded-[4px] bg-[#1A1816] border border-[#2B2723] text-xs text-[#EFEAE0] cursor-pointer"
            >
              Restart Line
            </button>
          </aside>
        </div>
      )}

      {/* SECTION: ENDGAMES */}
      {section === 'endgames' && (
        <div className="flex-1 min-h-0 flex flex-col min-[960px]:flex-row overflow-y-auto min-[960px]:overflow-hidden mobile-bottom-safe">
          <div className="flex-1 flex items-center justify-center p-3 min-[960px]:p-5">
            <div className="w-full" style={{ maxWidth: 'min(100%, calc(100dvh - 180px), 560px)' }}>
              <Chessboard
                fen={drillFen}
                orientation="w"
                themeId={store.profile.boardTheme}
                interactive={!drillThinking}
                allowedColors={['w']}
                autoQueen
                onMove={handleDrillMove}
              />
            </div>
          </div>
          <aside className="w-full min-[960px]:w-[360px] shrink-0 bg-[#161412] border-t min-[960px]:border-t-0 min-[960px]:border-l border-[#2B2723] p-4 space-y-3">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#C89B54]">
              Endgame Drills
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ENDGAME_DRILLS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDrillId(d.id);
                    drillChessRef.current = new Chess(d.fen);
                    setDrillFen(d.fen);
                    setDrillStatus(d.goal);
                  }}
                  className={`px-2.5 py-1 rounded-[4px] text-xs cursor-pointer ${
                    drillId === d.id
                      ? 'bg-[#C89B54] text-[#121110] font-semibold'
                      : 'bg-[#1A1816] border border-[#2B2723] text-[#A39A8E]'
                  }`}
                >
                  {d.title}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#EFEAE0] bg-[#1A1816] border border-[#2B2723] rounded-[4px] p-3">
              {drillStatus}
            </p>
            <button
              type="button"
              onClick={() => {
                drillChessRef.current = new Chess(activeDrill.fen);
                setDrillFen(activeDrill.fen);
                setDrillStatus(activeDrill.goal);
              }}
              className="w-full py-2 rounded-[4px] bg-[#1A1816] border border-[#2B2723] text-xs text-[#EFEAE0] cursor-pointer"
            >
              Reset Drill
            </button>
          </aside>
        </div>
      )}
    </div>
  );
};

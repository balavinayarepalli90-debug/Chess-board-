import React, { useState, useMemo, useRef } from 'react';
import { Chess } from 'chess.js';
import {
  CheckCircle2,
  Lightbulb,
  Lock,
  RotateCcw,
  BookOpen,
  Crown,
  Flame,
  Puzzle,
  ChevronRight,
} from 'lucide-react';
import { BoardArrow, PieceColor, PieceType } from '../../types/chess';
import { PUZZLE_PACKS, STARTER_PUZZLES } from '../../puzzles/starterPacks';
import { OPENING_LINES } from '../../puzzles/openings';
import { ENDGAME_DRILLS } from '../../puzzles/endgames';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { Chessboard } from '../board/Chessboard';
import { chooseBotMove } from '../../engine/botEngine';
import { BOT_PROFILES } from '../../config/bots';
import { soundEngine } from '../../audio/sound';

type PuzzleSection = 'starter' | 'mistakes' | 'warmup' | 'openings' | 'endgames';

interface PuzzlesViewProps {
  initialSection?: PuzzleSection;
  onGoPlayBot: () => void;
}

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  initialSection = 'starter',
  onGoPlayBot,
}) => {
  const { store, markPersonalPuzzleAttempt, completeWarmupStep } = useChessStore();
  const { isPro, remainingDailyPuzzles, consumeDailyQuota, openUpgradeModal } = useEntitlements();

  const [section, setSection] = useState<PuzzleSection>(initialSection);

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

  const activeStarter = packPuzzles[puzzleIdx % Math.max(1, packPuzzles.length)];
  const activePersonal =
    store.personalPuzzles[personalIdx % Math.max(1, store.personalPuzzles.length)];
  const activeOpening = OPENING_LINES.find((o) => o.id === openingId) ?? OPENING_LINES[0];
  const activeDrill = ENDGAME_DRILLS.find((d) => d.id === drillId) ?? ENDGAME_DRILLS[0];

  const resetPuzzleUi = () => {
    setStatus('solving');
    setShowHint(false);
    setSolvedFen(null);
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

  // Opening Trainer Board FEN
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
      // Auto-play opponent's book reply if next move belongs to opponent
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
      setOpeningFeedback(`Not the book move. Hint: move from ${expected.slice(0, 2)} to ${expected.slice(2, 4)}.`);
    }
    return true;
  };

  // Endgame Drill move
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
    const reply = await chooseBotMove(c.fen(), BOT_PROFILES[4]); // 800-level defense
    if (reply && reply.length >= 4 && !c.isGameOver()) {
      c.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: 'q' });
      setDrillFen(c.fen());
    }
    setDrillThinking(false);
    return true;
  };

  const switchSection = (target: PuzzleSection) => {
    const proOnly: PuzzleSection[] = ['mistakes', 'warmup', 'openings', 'endgames'];
    if (proOnly.includes(target) && !isPro) {
      const keyMap = {
        mistakes: 'personal_puzzles',
        warmup: 'daily_warmup',
        openings: 'opening_trainer',
        endgames: 'endgame_drills',
      } as const;
      openUpgradeModal(keyMap[target as keyof typeof keyMap]);
      return;
    }
    setSection(target);
    resetPuzzleUi();
  };

  // Determine active board props for starter / mistakes
  const currentPuzzleObj = section === 'mistakes' ? activePersonal : activeStarter;
  const puzzleFen = solvedFen ?? currentPuzzleObj?.fen ?? new Chess().fen();
  const puzzleOrientation: PieceColor = useMemo(() => {
    try {
      return new Chess(currentPuzzleObj?.fen).turn();
    } catch {
      return 'w';
    }
  }, [currentPuzzleObj]);

  const hintArrows: BoardArrow[] =
    showHint && currentPuzzleObj?.solutionUci[0]
      ? [
          {
            from: currentPuzzleObj.solutionUci[0].slice(0, 2),
            to: currentPuzzleObj.solutionUci[0].slice(2, 4),
            color: '#38BDF8',
          },
        ]
      : [];

  return (
    <div className="max-w-[1220px] mx-auto px-4 py-4 space-y-4">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#26323F] pb-3">
        {[
          { id: 'starter' as const, label: 'Starter Packs', pro: false, icon: Puzzle },
          { id: 'mistakes' as const, label: `Fix Your Mistakes (${store.personalPuzzles.length})`, pro: true, icon: RotateCcw },
          { id: 'warmup' as const, label: 'Daily 5-Min Warm-Up', pro: true, icon: Flame },
          { id: 'openings' as const, label: 'Opening Trainer', pro: true, icon: BookOpen },
          { id: 'endgames' as const, label: 'Endgame Drill Room', pro: true, icon: Crown },
        ].map((tab) => {
          const Icon = tab.icon;
          const locked = tab.pro && !isPro;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchSection(tab.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                section === tab.id
                  ? 'bg-[#1F2933] text-[#F1F5F9] border-[#4ADE80]/50'
                  : 'bg-[#182028] text-[#94A3B8] border-[#26323F] hover:text-[#F1F5F9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
              {locked && <Lock className="w-3 h-3 text-[#F59E0B]" />}
            </button>
          );
        })}
      </div>

      {/* SECTION: DAILY 5-MINUTE WARM-UP */}
      {section === 'warmup' && (
        <div className="max-w-2xl mx-auto p-5 rounded-md bg-[#182028] border border-[#26323F] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F1F5F9]">Daily 5-Minute Warm-Up</h2>
              <p className="text-xs text-[#94A3B8]">
                A focused 3-step routine to build pattern recognition before playing.
              </p>
            </div>
            <div className="px-3 py-1.5 rounded bg-[#0F1419] border border-[#26323F] text-xs font-mono-tabular text-[#4ADE80]">
              Streak: {store.dailyWarmup.streak} days
            </div>
          </div>

          <div className="space-y-2">
            {[
              {
                key: 'blunderPuzzles' as const,
                title: '1. Solve 2 Personal Blunder Puzzles',
                done: store.dailyWarmup.stepsCompleted.blunderPuzzles,
                action: () => setSection('mistakes'),
              },
              {
                key: 'tacticsDrill' as const,
                title: '2. Complete a 300–800 Elo Tactics Drill',
                done: store.dailyWarmup.stepsCompleted.tacticsDrill,
                action: () => setSection('starter'),
              },
              {
                key: 'coachGame' as const,
                title: '3. Play 1 Coach Mode Bot Match',
                done: store.dailyWarmup.stepsCompleted.coachGame,
                action: onGoPlayBot,
              },
            ].map((step) => (
              <div
                key={step.key}
                className="p-3 rounded bg-[#0F1419] border border-[#26323F] flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className={`w-4 h-4 ${step.done ? 'text-[#4ADE80]' : 'text-[#475569]'}`}
                  />
                  <span className="text-sm text-[#F1F5F9]">{step.title}</span>
                </div>
                <button
                  type="button"
                  onClick={step.action}
                  className="px-3 py-1 rounded text-xs font-medium bg-[#182028] hover:bg-[#1F2933] border border-[#26323F] text-[#4ADE80] flex items-center gap-1 cursor-pointer"
                >
                  {step.done ? 'Replay' : 'Start'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: OPENING TRAINER */}
      {section === 'openings' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          <div className="flex justify-center">
            <div className="w-full max-w-[560px]">
              <Chessboard
                fen={openingFen}
                orientation={activeOpening.side}
                themeId={store.profile.boardTheme}
                interactive={openingStep < activeOpening.movesUci.length}
                allowedColors={[activeOpening.side]}
                onMove={handleOpeningMove}
              />
            </div>
          </div>
          <div className="bg-[#182028] border border-[#26323F] rounded-md p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#F1F5F9]">Opening Repertoire Trainer</h3>
            <div className="space-y-1.5">
              {OPENING_LINES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setOpeningId(o.id);
                    const startStep = o.side === 'b' ? 1 : 0;
                    setOpeningStep(startStep);
                    setOpeningFeedback(o.notes[0] ?? 'Play the next book move.');
                  }}
                  className={`w-full text-left px-3 py-2 rounded text-xs border cursor-pointer ${
                    openingId === o.id
                      ? 'bg-[#1F2933] border-[#4ADE80]/50 text-[#F1F5F9]'
                      : 'bg-[#0F1419] border-[#26323F] text-[#94A3B8]'
                  }`}
                >
                  <div className="font-semibold">{o.name}</div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">{o.summary}</div>
                </button>
              ))}
            </div>
            <div className="p-3 rounded bg-[#0F1419] border border-[#26323F] text-xs text-[#CBD5E1]">
              {openingFeedback}
            </div>
            <button
              type="button"
              onClick={() => {
                setOpeningStep(activeOpening.side === 'b' ? 1 : 0);
                setOpeningFeedback('Line reset. Play the next book move.');
              }}
              className="w-full py-2 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
            >
              Restart Line
            </button>
          </div>
        </div>
      )}

      {/* SECTION: ENDGAME DRILLS */}
      {section === 'endgames' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          <div className="flex justify-center">
            <div className="w-full max-w-[560px]">
              <Chessboard
                fen={drillFen}
                orientation="w"
                themeId={store.profile.boardTheme}
                interactive={!drillThinking}
                allowedColors={['w']}
                autoQueen={store.profile.autoQueen}
                onMove={(from, to, promo) => {
                  handleDrillMove(from, to, promo);
                }}
              />
            </div>
          </div>
          <div className="bg-[#182028] border border-[#26323F] rounded-md p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#F1F5F9]">Endgame Drill Room</h3>
            <div className="space-y-1.5">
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
                  className={`w-full text-left px-3 py-2 rounded text-xs border cursor-pointer ${
                    drillId === d.id
                      ? 'bg-[#1F2933] border-[#4ADE80]/50 text-[#F1F5F9]'
                      : 'bg-[#0F1419] border-[#26323F] text-[#94A3B8]'
                  }`}
                >
                  <div className="font-semibold">{d.title}</div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">{d.goal}</div>
                </button>
              ))}
            </div>
            <div className="p-3 rounded bg-[#0F1419] border border-[#26323F] space-y-1">
              <div className="text-xs font-medium text-[#4ADE80]">{drillStatus}</div>
              <div className="text-[11px] text-[#94A3B8]">Tip: {activeDrill.tip}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                drillChessRef.current = new Chess(activeDrill.fen);
                setDrillFen(activeDrill.fen);
                setDrillStatus(activeDrill.goal);
              }}
              className="w-full py-2 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
            >
              Reset Drill
            </button>
          </div>
        </div>
      )}

      {/* SECTION: STARTER PACKS & FIX YOUR MISTAKES */}
      {(section === 'starter' || section === 'mistakes') && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          <div className="flex flex-col items-center">
            {section === 'mistakes' && store.personalPuzzles.length === 0 ? (
              <div className="w-full max-w-[560px] p-8 rounded-md bg-[#182028] border border-[#26323F] text-center space-y-3">
                <h3 className="text-sm font-semibold text-[#F1F5F9]">No Saved Game Mistakes Yet</h3>
                <p className="text-xs text-[#94A3B8]">
                  Finish a Bot or 1v1 match and open Post-Game Review — every blunder and missed
                  win is automatically added here for practice.
                </p>
                <button
                  type="button"
                  onClick={onGoPlayBot}
                  className="px-3.5 py-2 rounded text-xs font-semibold bg-[#4ADE80] text-[#0F1419] cursor-pointer"
                >
                  Play a Bot Match
                </button>
              </div>
            ) : (
              <div className="w-full max-w-[560px] space-y-2">
                <div className="px-3 py-2 rounded-md bg-[#182028] border border-[#26323F] flex items-center justify-between text-xs">
                  <span className="font-medium text-[#F1F5F9]">
                    {puzzleOrientation === 'w' ? 'White to move' : 'Black to move'} — Find the best
                    move
                  </span>
                  <span className="font-mono-tabular text-[#94A3B8]">
                    {section === 'starter'
                      ? isPro
                        ? `Streak: ${streak}`
                        : `${remainingDailyPuzzles} free left today`
                      : `Solved ${activePersonal?.solvedCount ?? 0}x`}
                  </span>
                </div>

                <Chessboard
                  fen={puzzleFen}
                  orientation={puzzleOrientation}
                  themeId={store.profile.boardTheme}
                  interactive={!quotaReached && status !== 'correct'}
                  allowedColors={[puzzleOrientation]}
                  arrows={hintArrows}
                  onMove={section === 'mistakes' ? handlePersonalMove : handleStarterMove}
                />
              </div>
            )}
          </div>

          <div className="bg-[#182028] border border-[#26323F] rounded-md p-4 space-y-3">
            {section === 'starter' ? (
              <>
                <div className="text-xs font-semibold text-[#F1F5F9]">300–800 Elo Skill Packs</div>
                <div className="space-y-1.5">
                  {PUZZLE_PACKS.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => {
                        setPackId(pack.id);
                        setPuzzleIdx(0);
                        resetPuzzleUi();
                      }}
                      className={`w-full text-left px-3 py-2 rounded text-xs border cursor-pointer ${
                        packId === pack.id
                          ? 'bg-[#1F2933] border-[#4ADE80]/50 text-[#F1F5F9]'
                          : 'bg-[#0F1419] border-[#26323F] text-[#94A3B8]'
                      }`}
                    >
                      <div className="font-medium">{pack.label}</div>
                      <div className="text-[11px] text-[#64748B]">{pack.subtitle}</div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F1F5F9]">
                  {activePersonal?.theme ?? 'Fix Your Mistakes Deck'}
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  Puzzle {store.personalPuzzles.length > 0 ? (personalIdx % store.personalPuzzles.length) + 1 : 0}{' '}
                  of {store.personalPuzzles.length}
                </div>
              </div>
            )}

            {quotaReached && (
              <div className="p-3 rounded bg-[#0F1419] border border-[#F59E0B]/40 space-y-2 text-xs">
                <div className="font-medium text-[#F59E0B]">15 free puzzles reached for today</div>
                <p className="text-[#94A3B8]">
                  Come back tomorrow when your daily quota resets, or unlock unlimited puzzles with
                  Pro.
                </p>
                <button
                  type="button"
                  onClick={() => openUpgradeModal('personal_puzzles')}
                  className="px-3 py-1.5 rounded bg-[#4ADE80] text-[#0F1419] font-semibold cursor-pointer"
                >
                  View Pro Plan
                </button>
              </div>
            )}

            {currentPuzzleObj && !quotaReached && (
              <div className="p-3 rounded bg-[#0F1419] border border-[#26323F] space-y-2">
                {status === 'solving' && (
                  <p className="text-xs text-[#CBD5E1]">
                    {showHint
                      ? 'hintText' in currentPuzzleObj
                        ? currentPuzzleObj.hintText
                        : 'Follow the highlighted arrow to find the winning move.'
                      : 'Look for undefended pieces, checks, or forcing captures.'}
                  </p>
                )}
                {status === 'correct' && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#4ADE80]">Correct!</div>
                    <p className="text-xs text-[#CBD5E1]">{currentPuzzleObj.explanation}</p>
                  </div>
                )}
                {status === 'wrong' && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#E53935]">Not quite — try again</div>
                    <p className="text-xs text-[#94A3B8]">
                      Look again for the most forcing move, or click Hint.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowHint(true)}
                disabled={status === 'correct' || !currentPuzzleObj}
                className="flex-1 py-2 rounded text-xs font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#38BDF8] flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Hint
              </button>
              <button
                type="button"
                onClick={() => {
                  if (section === 'mistakes') setPersonalIdx((i) => i + 1);
                  else setPuzzleIdx((i) => i + 1);
                  resetPuzzleUi();
                }}
                disabled={!currentPuzzleObj}
                className="flex-1 py-2 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] disabled:opacity-40 cursor-pointer"
              >
                Next Puzzle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

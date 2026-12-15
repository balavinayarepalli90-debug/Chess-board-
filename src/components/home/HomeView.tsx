import React, { useState, useMemo } from 'react';
import { Chess } from 'chess.js';
import {
  CheckCircle2,
  Flame,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import { AppTab, BoardArrow, PieceColor, PieceType, StoredGame } from '../../types/chess';
import { useChessStore } from '../../storage/store';
import { Chessboard } from '../board/Chessboard';
import { EvalBar } from '../board/EvalBar';
import { PlayerBar } from '../board/PlayerBar';
import { computeMaterialFromFen } from '../../utils/material';
import { soundEngine } from '../../audio/sound';

interface HomeViewProps {
  onNavigate: (tab: AppTab) => void;
  onStartTrail: () => void;
  onReviewGame: (game: StoredGame) => void;
}

interface WarmupStep {
  id: string;
  label: string;
  tag: string;
  rating: number;
  headline: string;
  prompt: string;
  hintText: string;
  explanation: string;
  fen: string;
  solutionUci: string[];
  evalCp: number;
}

const WARMUP_STEPS: WarmupStep[] = [
  {
    id: 'tactic-1',
    label: 'Tactical Puzzle 1',
    tag: 'Sacrifice',
    rating: 920,
    headline: 'Queen Sacrifice for the 8th Rank',
    prompt: 'Find the winning tactic on the board. Play forcing checks, captures, and threats first.',
    hintText: 'Your Queen can deflect or clear the defender on e8 to set up a back-rank checkmate.',
    explanation: 'Qxe8+! After Rxe8, Rxe8# is checkmate on the back rank.',
    fen: 'r3r1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    solutionUci: ['e2e8'],
    evalCp: 420,
  },
  {
    id: 'tactic-2',
    label: 'Tactical Puzzle 2',
    tag: 'Pin',
    rating: 935,
    headline: 'Absolute Pin on the e-File',
    prompt: 'Exploit the lined-up enemy Queen and King with a forcing rook move.',
    hintText: 'Move your Rook to pin the Black Queen directly to the Black King.',
    explanation: 'Re1 pins the Black Queen to the King on e8, winning decisive material.',
    fen: '4k3/ppp2ppp/8/8/4q3/8/PPP2PPP/3R2K1 w - - 0 1',
    solutionUci: ['d1e1'],
    evalCp: 380,
  },
  {
    id: 'tactic-3',
    label: 'Tactical Puzzle 3',
    tag: 'Discovered Attack',
    rating: 950,
    headline: 'Unleash the Queen Behind the Bishop',
    prompt: 'Find the forcing bishop check that uncovers a winning attack on Black’s Queen.',
    hintText: 'Move the Bishop on d4 with check so your Rook/Queen attacks the enemy Queen.',
    explanation: 'Bxf6+ delivers check while revealing an attack on Black’s undefended Queen.',
    fen: 'r4rk1/ppp2ppp/3q1n2/8/3B4/8/PPP2PPP/R2Q1RK1 w - - 0 1',
    solutionUci: ['d4f6'],
    evalCp: 310,
  },
  {
    id: 'vision-burst',
    label: 'Board Vision Burst',
    tag: '0/5',
    rating: 945,
    headline: 'Spot the Undefended Queen',
    prompt: 'Scan the full board for loose pieces and capture the undefended target cleanly.',
    hintText: 'Your Knight on c3 controls d5—capture the hanging Queen.',
    explanation: 'Nxd5 wins the undefended Black Queen in one clean move.',
    fen: 'rnb1kbnr/ppp1pppp/8/3q4/8/2N5/PPPPPPPP/R1BQKBNR w KQkq - 0 1',
    solutionUci: ['c3d5'],
    evalCp: 620,
  },
  {
    id: 'endgame-mate',
    label: 'Endgame Checkmate',
    tag: '0m',
    rating: 960,
    headline: 'Back-Rank Rook Finish',
    prompt: 'Convert the winning endgame immediately with a clean checkmate.',
    hintText: 'Black’s King has no luft—bring your Rook all the way to the 8th rank.',
    explanation: 'Rd8# delivers an unstoppable back-rank checkmate.',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solutionUci: ['d1d8'],
    evalCp: 950,
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
}) => {
  const { store, completeWarmupStep } = useChessStore();

  const [stepIdx, setStepIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<'solving' | 'correct' | 'wrong'>('solving');
  const [showHint, setShowHint] = useState(false);
  const [solvedFen, setSolvedFen] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const currentStep = WARMUP_STEPS[stepIdx];
  const displayFen = solvedFen ?? currentStep.fen;
  const turnColor: PieceColor = useMemo(() => {
    try {
      return new Chess(currentStep.fen).turn();
    } catch {
      return 'w';
    }
  }, [currentStep.fen]);

  const material = useMemo(() => computeMaterialFromFen(displayFen), [displayFen]);

  const completedRoadwayCount = Object.values(store.roadwayProgress).filter((n) => n?.completed).length;
  const puzzleElo = Math.max(400, store.profile.estimatedElo + 120 + completedRoadwayCount * 15);
  const streakDays = Math.max(1, store.dailyWarmup.streak);

  const hintSquare =
    showHint && status !== 'correct' && currentStep.solutionUci[0]
      ? currentStep.solutionUci[0].slice(0, 2)
      : null;

  const hintArrows: BoardArrow[] =
    showHint && status !== 'correct' && currentStep.solutionUci[0]
      ? [
          {
            from: currentStep.solutionUci[0].slice(0, 2),
            to: currentStep.solutionUci[0].slice(2, 4),
            color: 'rgba(212, 160, 72, 0.9)',
          },
        ]
      : [];

  const selectStep = (idx: number) => {
    setStepIdx(idx);
    setStatus(completedIds[WARMUP_STEPS[idx].id] ? 'correct' : 'solving');
    setShowHint(false);
    setSolvedFen(null);
    setLastMove(null);
  };

  const resetCurrentStep = () => {
    setStatus('solving');
    setShowHint(false);
    setSolvedFen(null);
    setLastMove(null);
  };

  const handleMove = (from: string, to: string, promo?: PieceType) => {
    if (status === 'correct') return false;
    const expected = currentStep.solutionUci[0];
    const played = `${from}${to}${promo ?? ''}`;
    const c = new Chess(currentStep.fen);
    const m = c.move({ from, to, promotion: promo ?? 'q' });
    if (!m) return false;

    if (played.startsWith(expected.slice(0, 4))) {
      soundEngine.play('brilliant');
      setSolvedFen(c.fen());
      setLastMove({ from, to });
      setStatus('correct');
      setCompletedIds((prev) => ({ ...prev, [currentStep.id]: true }));
      completeWarmupStep('tacticsDrill');
    } else {
      soundEngine.play('blunder');
      setStatus('wrong');
    }
    return true;
  };

  const handleNextStep = () => {
    if (stepIdx < WARMUP_STEPS.length - 1) {
      selectStep(stepIdx + 1);
    } else {
      onNavigate('bots');
    }
  };

  const opponentColor: PieceColor = turnColor === 'w' ? 'b' : 'w';

  return (
    <div className="w-full flex-1 min-h-0 h-[calc(100dvh-48px-64px-env(safe-area-inset-bottom,0px))] min-[960px]:h-full flex flex-col min-[960px]:flex-row overflow-y-auto min-[960px]:overflow-hidden bg-[#141311]">
      {/* CENTER: Clean Obsidian Board Stage */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col items-center justify-center px-3 py-3 min-[960px]:p-6">
        <div className="flex flex-col items-stretch justify-center gap-2 shrink-0 w-[min(100%,calc(100dvh-260px))] min-[960px]:w-[min(100%,calc(100dvh-216px),600px)]">
          {/* Top Bar: Daily Warm-Up */}
          <PlayerBar
            name="Daily Warm-Up"
            elo={currentStep.rating}
            badgeText="W"
            badgeAccent="amber"
            capturedPieces={opponentColor === 'w' ? material.capturedByWhite : material.capturedByBlack}
            capturedPieceColor={turnColor}
            materialAdvantage={opponentColor === 'w' ? material.whiteAdvantage : material.blackAdvantage}
          />

          {/* Board + Sleek Eval Bar */}
          <div className="flex items-stretch w-full">
            <EvalBar
              cp={status === 'correct' ? currentStep.evalCp + 250 : currentStep.evalCp}
              mate={null}
              orientation={turnColor}
              slim
            />
            <div className="flex-1 min-w-0">
              <Chessboard
                fen={displayFen}
                orientation={turnColor}
                themeId={store.profile.boardTheme}
                interactive={status !== 'correct'}
                allowedColors={[turnColor]}
                autoQueen={store.profile.autoQueen}
                lastMove={lastMove}
                hintSquare={hintSquare}
                arrows={hintArrows}
                onMove={handleMove}
              />
            </div>
          </div>

          {/* Bottom Bar: You */}
          <PlayerBar
            name={store.profile.displayName === 'Player' ? 'You' : store.profile.displayName}
            elo={puzzleElo}
            badgeText={store.profile.displayName === 'Player' ? 'YO' : undefined}
            badgeAccent="green"
            isActiveTurn={status !== 'correct'}
            capturedPieces={turnColor === 'w' ? material.capturedByWhite : material.capturedByBlack}
            capturedPieceColor={opponentColor}
            materialAdvantage={turnColor === 'w' ? material.whiteAdvantage : material.blackAdvantage}
          />
        </div>
      </div>

      {/* RIGHT PANEL: Docked Daily 5-Minute Warm-Up Panel */}
      <aside className="w-full min-[960px]:w-[348px] shrink-0 min-[960px]:h-full bg-[#1B1916] border-t min-[960px]:border-t-0 min-[960px]:border-l border-[#2B2723] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#2B2723] space-y-1 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D4A048]">
              Daily 5-Minute Warm-Up
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular font-semibold text-[#D4A048]">
              <Flame className="w-3.5 h-3.5" />
              {streakDays}d streak
            </span>
          </div>
          <h1 className="text-[15px] font-bold text-[#F0ECE4] leading-snug">
            {currentStep.label}
          </h1>
          <p className="text-[11px] text-[#8E877D] leading-relaxed">
            Matched to {puzzleElo} Puzzle Elo · 3 tactics, 1 vision sprint, 1 endgame
          </p>
        </div>

        {/* 5-Step Checklist */}
        <div className="px-3 py-2.5 border-b border-[#2B2723] space-y-0.5 shrink-0">
          {WARMUP_STEPS.map((step, idx) => {
            const isActive = idx === stepIdx;
            const isDone = Boolean(completedIds[step.id]);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => selectStep(idx)}
                className={`w-full px-2.5 py-2 rounded-[6px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#26231F] text-[#F0ECE4]'
                    : 'text-[#8E877D] hover:bg-[#211F1B] hover:text-[#D8D3C8]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#769656] shrink-0" />
                  ) : (
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-[1.5px] shrink-0 ${
                        isActive ? 'border-[#D4A048]' : 'border-[#4A453E]'
                      }`}
                    />
                  )}
                  <span className={`text-[12px] truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                    {step.label}
                  </span>
                </span>
                <span
                  className={`text-[11px] shrink-0 ${
                    isActive ? 'text-[#EFEAE0] font-medium' : 'text-[#756D63]'
                  }`}
                >
                  {step.id === 'vision-burst' && isDone ? '5/5' : step.tag}
                </span>
              </button>
            );
          })}
        </div>

        {/* Current Puzzle Details */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-2.5">
          <div className="text-[11px] text-[#8E877D]">
            {currentStep.tag} · Rated <span className="font-mono-tabular text-[#D8D3C8] font-semibold">{currentStep.rating}</span>
          </div>

          <h2 className="text-[14px] font-semibold text-[#F0ECE4] leading-snug">
            {currentStep.headline}
          </h2>

          <p className="text-[12px] text-[#A39A8E] leading-relaxed">
            {currentStep.prompt}
          </p>

          {status === 'correct' && (
            <div className="p-3 rounded-[6px] bg-[#769656]/15 border border-[#769656]/40 space-y-1">
              <div className="text-xs font-semibold text-[#9CC67E] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Solved cleanly!
              </div>
              <p className="text-[11px] text-[#EFEAE0]/90 leading-relaxed">
                {currentStep.explanation}
              </p>
            </div>
          )}

          {status === 'wrong' && (
            <div className="p-3 rounded-[6px] bg-[#B54B3C]/15 border border-[#B54B3C]/40 text-xs text-[#EFEAE0]">
              Not quite — look for forcing checks, captures, and threats first. Try again!
            </div>
          )}

          {showHint && status !== 'correct' && (
            <div className="p-3 rounded-[6px] bg-[#211F1B] border border-[#D4A048]/40 text-xs text-[#EFEAE0]/90">
              <strong className="text-[#D4A048]">Hint:</strong> {currentStep.hintText}
            </div>
          )}
        </div>

        {/* Bottom Pinned Action Bar */}
        <div className="p-3 border-t border-[#2B2723] bg-[#181714] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowHint(true)}
            disabled={status === 'correct'}
            className="flex-1 h-9 px-3 rounded-[6px] bg-[#26231F] hover:bg-[#2F2B26] border border-[#34302A] text-xs font-medium text-[#EFEAE0] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#D4A048]" />
            <span>Hint Piece</span>
          </button>

          <button
            type="button"
            onClick={handleNextStep}
            className={`h-9 px-3.5 rounded-[6px] border text-xs font-medium transition-colors cursor-pointer ${
              status === 'correct'
                ? 'bg-[#5C8D4E] hover:bg-[#6A9E5B] border-[#5C8D4E] text-[#F2EFE9] font-semibold'
                : 'bg-[#26231F] hover:bg-[#2F2B26] border-[#34302A] text-[#EFEAE0]'
            }`}
          >
            {stepIdx < WARMUP_STEPS.length - 1 ? 'Next Step' : 'Play Bot'}
          </button>

          <button
            type="button"
            onClick={resetCurrentStep}
            aria-label="Reset puzzle"
            title="Reset puzzle"
            className="w-9 h-9 rounded-[6px] bg-[#26231F] hover:bg-[#2F2B26] border border-[#34302A] flex items-center justify-center text-[#A39A8E] hover:text-[#EFEAE0] transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
};

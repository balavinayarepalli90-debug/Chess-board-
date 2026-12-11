import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Chess, Move } from 'chess.js';
import {
  Bot,
  FlipVertical,
  Flag,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  Radar,
  Lock,
  SearchCheck,
  Eye,
  EyeOff,
  CheckSquare,
  Plus,
  Copy,
  Check,
  Upload,
} from 'lucide-react';
import {
  BoardArrow,
  BotProfile,
  MoveAnnotation,
  PieceColor,
  PieceType,
  StoredGame,
} from '../../types/chess';
import { BOT_PROFILES } from '../../config/bots';
import { GRADE_META } from '../../config/themes';
import { FREE_DAILY_LIMITS } from '../../config/pricing';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { Chessboard, PremoveSpec } from '../board/Chessboard';
import { EvalBar } from '../board/EvalBar';
import { BotSelectorModal } from './BotSelectorModal';
import { chooseBotMove } from '../../engine/botEngine';
import { getCoachEngine } from '../../engine/StockfishClient';
import { classifyMove } from '../../coach/grader';
import {
  explainMovePlainEnglish,
  findFreeOpponentPieces,
  findUndefendedAttackedSquares,
  uciToSan,
} from '../../coach/explainer';
import { computeOpeningMeter } from '../../coach/openingMeter';
import { soundEngine } from '../../audio/sound';

interface PlayBotsViewProps {
  onReviewGame: (game: StoredGame) => void;
}

export const PlayBotsView: React.FC<PlayBotsViewProps> = ({ onReviewGame }) => {
  const { store, updateTrainingAids, saveGame, completeWarmupStep } = useChessStore();
  const { isPro, openUpgradeModal } = useEntitlements();

  const [selectedBot, setSelectedBot] = useState<BotProfile>(BOT_PROFILES[1]); // Rookie Ray (350 Elo)
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [botModalOpen, setBotModalOpen] = useState(false);

  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [history, setHistory] = useState<Move[]>([]);
  const [annotations, setAnnotations] = useState<MoveAnnotation[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [premove, setPremove] = useState<PremoveSpec | null>(null);

  const [evalCp, setEvalCp] = useState(20);
  const [evalMate, setEvalMate] = useState<number | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [coachArrows, setCoachArrows] = useState<BoardArrow[]>([]);
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [hintStep, setHintStep] = useState<0 | 1 | 2>(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [cachedBestUci, setCachedBestUci] = useState('');

  // Blunder Guard pending prompt
  const [blunderGuardPrompt, setBlunderGuardPrompt] = useState<{
    message: string;
    bestSan: string;
    bestUci: string;
  } | null>(null);

  // Checks, Captures, Threats pre-move checklist state
  const [cctChecks, setCctChecks] = useState({ checks: false, captures: false, threats: false });

  // 2-step resign confirmation
  const [confirmResign, setConfirmResign] = useState(false);
  const resignTimerRef = useRef<number | null>(null);

  // Game over state
  const [gameOver, setGameOver] = useState<{
    result: 'win' | 'loss' | 'draw';
    headline: string;
    termination: string;
    savedGame: StoredGame;
  } | null>(null);

  // Viewing older ply via keyboard arrows
  const [viewPly, setViewPly] = useState<number | null>(null);

  // Trainer FEN / PGN Import & Export
  const [ioOpen, setIoOpen] = useState(false);
  const [ioInput, setIoInput] = useState('');
  const [ioError, setIoError] = useState<string | null>(null);
  const [copiedIo, setCopiedIo] = useState<'fen' | 'pgn' | null>(null);

  const aids = store.profile.trainingAids;
  const coachMode = aids.coachMode;
  const dangerRadarActive = coachMode && isPro && aids.dangerRadar;
  const openingMeterActive = coachMode && isPro && aids.openingMeter;

  const displayedFen = useMemo(() => {
    if (viewPly === null || viewPly === history.length) return fen;
    const temp = new Chess();
    for (let i = 0; i < viewPly && i < history.length; i++) {
      temp.move(history[i]);
    }
    return temp.fen();
  }, [viewPly, history, fen]);

  const turn = useMemo(() => {
    try {
      return new Chess(fen).turn();
    } catch {
      return 'w' as PieceColor;
    }
  }, [fen]);

  // Danger Radar squares (Pro)
  const dangerSquares = useMemo(() => {
    if (!dangerRadarActive || gameOver || viewPly !== null) return [];
    return findUndefendedAttackedSquares(fen, playerColor);
  }, [dangerRadarActive, gameOver, viewPly, fen, playerColor]);

  const hangingEnemySquares = useMemo(() => {
    if (!dangerRadarActive || gameOver || viewPly !== null || selectedBot.elo > 500) return [];
    return findFreeOpponentPieces(fen, playerColor);
  }, [dangerRadarActive, gameOver, viewPly, selectedBot.elo, fen, playerColor]);

  // Opening Principles Meter (Pro, moves 1-10)
  const openingMeter = useMemo(() => {
    if (!openingMeterActive || history.length > 20) return null;
    return computeOpeningMeter(chessRef.current.pgn(), playerColor);
  }, [openingMeterActive, history.length, playerColor, fen]);

  const latestPlayerAnnotation = useMemo(() => {
    for (let i = annotations.length - 1; i >= 0; i--) {
      if (annotations[i].color === playerColor) return annotations[i];
    }
    return null;
  }, [annotations, playerColor]);

  const finishGame = useCallback(
    (result: 'win' | 'loss' | 'draw', headline: string, termination: string) => {
      soundEngine.play('gameover');
      const stored: StoredGame = {
        id: `bot-${Date.now()}`,
        date: new Date().toISOString(),
        mode: 'bot',
        opponentName: selectedBot.name,
        opponentElo: selectedBot.elo,
        botId: selectedBot.id,
        playerColor,
        result,
        termination,
        timeControlLabel: 'Untimed',
        pgn: chessRef.current.pgn(),
        mistakeCategories: {},
        moveCount: chessRef.current.history().length,
      };
      saveGame(stored);
      if (coachMode) {
        completeWarmupStep('coachGame');
      }
      setGameOver({ result, headline, termination, savedGame: stored });
      setBotThinking(false);
      setPremove(null);
      setBlunderGuardPrompt(null);
      setConfirmResign(false);
    },
    [selectedBot, playerColor, saveGame, coachMode, completeWarmupStep]
  );

  const checkEnd = useCallback((): boolean => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      const loser = c.turn();
      const playerWon = loser !== playerColor;
      finishGame(
        playerWon ? 'win' : 'loss',
        playerWon ? `You beat ${selectedBot.name}!` : `${selectedBot.name} won by checkmate`,
        'Checkmate'
      );
      return true;
    }
    const reason = c.isStalemate()
      ? 'Stalemate'
      : c.isThreefoldRepetition()
      ? 'Threefold repetition'
      : c.isInsufficientMaterial()
      ? 'Insufficient material'
      : '50-move rule';
    finishGame('draw', `Draw (${reason})`, reason);
    return true;
  }, [playerColor, selectedBot.name, finishGame]);

  const triggerBotTurn = useCallback(async () => {
    const c = chessRef.current;
    if (c.isGameOver() || c.turn() === playerColor) return;
    setBotThinking(true);
    const currentFen = c.fen();
    const uci = await chooseBotMove(currentFen, selectedBot);
    // Ensure board didn't reset while bot was thinking
    if (chessRef.current.fen() !== currentFen || chessRef.current.isGameOver()) {
      setBotThinking(false);
      return;
    }
    if (uci && uci.length >= 4) {
      const m = chessRef.current.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : 'q',
      });
      if (m) {
        if (m.flags.includes('k') || m.flags.includes('q')) soundEngine.play('castle');
        else if (m.promotion) soundEngine.play('promote');
        else if (chessRef.current.inCheck()) soundEngine.play('check');
        else if (m.captured) soundEngine.play('capture');
        else soundEngine.play('move');

        setFen(chessRef.current.fen());
        setHistory(chessRef.current.history({ verbose: true }));
        setLastMove({ from: m.from, to: m.to });
        setViewPly(null);

        // Refresh background eval for next player move
        if (!checkEnd()) {
          getCoachEngine()
            .search(chessRef.current.fen(), { depth: 9, multiPv: 1 })
            .then((res) => {
              setEvalCp(res.cp);
              setEvalMate(res.mate);
              setCachedBestUci(res.bestMove);
            })
            .catch(() => {});
        }
      }
    }
    setBotThinking(false);
  }, [playerColor, selectedBot, checkEnd]);

  const startNewGame = useCallback(
    (bot: BotProfile = selectedBot, color: PieceColor = playerColor) => {
      getCoachEngine().stop();
      chessRef.current = new Chess();
      setSelectedBot(bot);
      setPlayerColor(color);
      setOrientation(color);
      setFen(chessRef.current.fen());
      setHistory([]);
      setAnnotations([]);
      setLastMove(null);
      setPremove(null);
      setEvalCp(20);
      setEvalMate(null);
      setCoachArrows([]);
      setHintSquare(null);
      setHintStep(0);
      setHintsUsed(0);
      setCachedBestUci('');
      setBlunderGuardPrompt(null);
      setConfirmResign(false);
      setGameOver(null);
      setViewPly(null);
      setCctChecks({ checks: false, captures: false, threats: false });
    },
    [selectedBot, playerColor]
  );

  // If player chose Black, bot moves first on a fresh game
  useEffect(() => {
    if (history.length === 0 && playerColor === 'b' && !gameOver && !botThinking) {
      triggerBotTurn();
    }
  }, [history.length, playerColor, gameOver, botThinking, triggerBotTurn]);

  const handlePlayerMove = useCallback(
    async (from: string, to: string, promotion?: PieceType) => {
      if (gameOver || botThinking || blunderGuardPrompt) return false;
      if (viewPly !== null && viewPly !== history.length) {
        setViewPly(null);
        return false;
      }
      const c = chessRef.current;
      if (c.turn() !== playerColor) return false;

      const fenBefore = c.fen();
      const prevCp = evalCp;
      const prevMate = evalMate;
      const bestBefore = cachedBestUci;

      let move: Move | null = null;
      try {
        move = c.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!move) return false;

      const fenAfter = c.fen();
      const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
      const moveNumber = Math.ceil(c.history().length / 2);

      if (move.flags.includes('k') || move.flags.includes('q')) soundEngine.play('castle');
      else if (move.promotion) soundEngine.play('promote');
      else if (c.inCheck()) soundEngine.play('check');
      else if (move.captured) soundEngine.play('capture');
      else soundEngine.play('move');

      setFen(fenAfter);
      setHistory(c.history({ verbose: true }));
      setLastMove({ from: move.from, to: move.to });
      setCoachArrows([]);
      setHintSquare(null);
      setHintStep(0);
      setCctChecks({ checks: false, captures: false, threats: false });

      if (checkEnd()) return true;

      // Evaluate player move in background Coach Worker
      let afterCp = prevCp;
      let afterMate: number | null = null;
      let resolvedBestBefore = bestBefore;

      try {
        const coach = getCoachEngine();
        if (!resolvedBestBefore) {
          const beforeRes = await coach.search(fenBefore, { depth: 8, multiPv: 1 });
          resolvedBestBefore = beforeRes.bestMove;
        }
        const afterRes = await coach.search(fenAfter, { depth: 9, multiPv: 1 });
        afterCp = afterRes.cp;
        afterMate = afterRes.mate;
        setEvalCp(afterCp);
        setEvalMate(afterMate);
      } catch {
        // ignore if interrupted
      }

      const { grade, pawnLoss } = classifyMove({
        evalBeforeWhiteCp: prevCp,
        evalAfterWhiteCp: afterCp,
        mateBefore: prevMate,
        mateAfter: afterMate,
        color: playerColor,
        playedUci: uci,
        bestMoveUci: resolvedBestBefore,
      });

      const explained = explainMovePlainEnglish({
        fenBefore,
        fenAfter,
        san: move.san,
        from: move.from,
        to: move.to,
        color: playerColor,
        grade,
        bestMoveUci: resolvedBestBefore,
        mateBefore: prevMate,
        mateAfter: afterMate,
        moveNumber,
      });

      const ann: MoveAnnotation = {
        moveNumber,
        ply: c.history().length,
        color: playerColor,
        san: move.san,
        uci,
        from: move.from,
        to: move.to,
        fenBefore,
        fenAfter,
        evalBeforeCp: prevCp,
        evalAfterCp: afterCp,
        mateBefore: prevMate,
        mateAfter: afterMate,
        bestMoveUci: resolvedBestBefore,
        bestMoveSan: uciToSan(fenBefore, resolvedBestBefore),
        pawnLoss,
        grade,
        explanation: explained.explanation,
        mistakeCategory: explained.mistakeCategory,
        isOpeningPrincipleGood: explained.isOpeningPrincipleGood,
      };

      setAnnotations((prev) => [...prev, ann]);

      if (coachMode) {
        if (grade === 'brilliant') soundEngine.play('brilliant');
        else if (grade === 'blunder') soundEngine.play('blunder');
      }

      // Blunder Guard pause (Free feature when Coach Mode & Blunder Guard are ON)
      if (coachMode && aids.blunderGuard && grade === 'blunder') {
        setBlunderGuardPrompt({
          message: explained.explanation,
          bestSan: ann.bestMoveSan || '',
          bestUci: resolvedBestBefore,
        });
        return true;
      }

      // Proceed to bot move
      triggerBotTurn();
      return true;
    },
    [
      gameOver,
      botThinking,
      blunderGuardPrompt,
      viewPly,
      history.length,
      playerColor,
      evalCp,
      evalMate,
      cachedBestUci,
      checkEnd,
      coachMode,
      aids.blunderGuard,
      triggerBotTurn,
    ]
  );

  // Execute queued premove when turn returns to player
  useEffect(() => {
    if (!premove || gameOver || botThinking || blunderGuardPrompt) return;
    if (turn === playerColor) {
      const pm = premove;
      setPremove(null);
      handlePlayerMove(pm.from, pm.to, pm.promotion);
    }
  }, [turn, premove, gameOver, botThinking, blunderGuardPrompt, playerColor, handlePlayerMove]);

  const handleTakeback = useCallback(() => {
    if (gameOver || botThinking) return;
    const c = chessRef.current;
    if (blunderGuardPrompt) {
      c.undo();
      setBlunderGuardPrompt(null);
      setAnnotations((prev) => prev.slice(0, -1));
    } else if (c.history().length >= 2) {
      c.undo();
      c.undo();
      setAnnotations((prev) => prev.slice(0, -1));
    } else if (c.history().length === 1 && c.turn() !== playerColor) {
      c.undo();
    } else {
      return;
    }
    const hist = c.history({ verbose: true });
    const prevLast = hist[hist.length - 1];
    setFen(c.fen());
    setHistory(hist);
    setLastMove(prevLast ? { from: prevLast.from, to: prevLast.to } : null);
    setCoachArrows([]);
    setHintSquare(null);
    setHintStep(0);
    setViewPly(null);
  }, [gameOver, botThinking, blunderGuardPrompt, playerColor]);

  const handleHint = useCallback(async () => {
    if (!coachMode || gameOver || botThinking || turn !== playerColor) return;
    if (!isPro && hintsUsed >= FREE_DAILY_LIMITS.hintsPerGame && hintStep === 0) {
      openUpgradeModal('unlimited_hints');
      return;
    }

    let best = cachedBestUci;
    if (!best) {
      try {
        const res = await getCoachEngine().search(fen, { depth: 9, multiPv: 1 });
        best = res.bestMove;
        setCachedBestUci(best);
      } catch {
        return;
      }
    }
    if (!best || best.length < 4) return;

    if (hintStep === 0) {
      // Step 1: Nudge which piece to move
      setHintSquare(best.slice(0, 2));
      setHintStep(1);
      setHintsUsed((n) => n + 1);
    } else {
      // Step 2: Reveal arrow to exact target square
      setHintSquare(best.slice(0, 2));
      setCoachArrows([{ from: best.slice(0, 2), to: best.slice(2, 4), color: '#38BDF8' }]);
      setHintStep(2);
    }
  }, [
    coachMode,
    gameOver,
    botThinking,
    turn,
    playerColor,
    isPro,
    hintsUsed,
    hintStep,
    openUpgradeModal,
    cachedBestUci,
    fen,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        setViewPly((p) => {
          const cur = p ?? history.length;
          return Math.max(0, cur - 1);
        });
      } else if (e.key === 'ArrowRight') {
        setViewPly((p) => {
          if (p === null) return null;
          const next = p + 1;
          return next >= history.length ? null : next;
        });
      } else if (e.key === 'ArrowUp') {
        setViewPly(0);
      } else if (e.key === 'ArrowDown') {
        setViewPly(null);
      } else if (e.key.toLowerCase() === 'f') {
        setOrientation((o) => (o === 'w' ? 'b' : 'w'));
      } else if (e.key.toLowerCase() === 'h') {
        handleHint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history.length, handleHint]);

  const handleResign = () => {
    if (gameOver) return;
    if (!confirmResign) {
      setConfirmResign(true);
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
      resignTimerRef.current = window.setTimeout(() => setConfirmResign(false), 3000);
      return;
    }
    finishGame('loss', `You resigned against ${selectedBot.name}`, 'Resignation');
  };

  const activeBadge =
    coachMode && viewPly === null && latestPlayerAnnotation && lastMove?.to === latestPlayerAnnotation.to
      ? { square: latestPlayerAnnotation.to, grade: latestPlayerAnnotation.grade }
      : null;

  return (
    <div className="h-full w-full max-w-[1320px] mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)_360px] gap-4 items-start">
      {/* Left Eval Bar (Visible in Coach Mode) */}
      <div className="hidden lg:flex h-[600px] pt-11 pb-11">
        {coachMode ? (
          <EvalBar cp={evalCp} mate={evalMate} orientation={orientation} />
        ) : (
          <div className="w-7" />
        )}
      </div>

      {/* Center Stage: Bot Banner + Board + Player Banner */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full max-w-[600px] flex flex-col gap-2">
          {/* Bot Opponent Banner */}
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[#182028] border border-[#26323F]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded bg-[#1F2933] border border-[#26323F] flex items-center justify-center text-[#4ADE80]">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#F1F5F9] truncate">
                    {selectedBot.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#0F1419] border border-[#26323F] font-mono-tabular text-[11px] font-semibold text-[#4ADE80]">
                    {selectedBot.elo === 2000 ? '2000+' : selectedBot.elo} Elo
                  </span>
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  {botThinking ? 'Thinking...' : selectedBot.tagline}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBotModalOpen(true)}
              className="px-2.5 py-1.5 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
            >
              Change Bot
            </button>
          </div>

          {/* Interactive Board */}
          <Chessboard
            fen={displayedFen}
            orientation={orientation}
            themeId={store.profile.boardTheme}
            interactive={!gameOver && !blunderGuardPrompt && viewPly === null}
            allowedColors={[playerColor]}
            autoQueen={store.profile.autoQueen}
            lastMove={viewPly === null ? lastMove : null}
            moveBadge={activeBadge}
            arrows={coachMode ? coachArrows : []}
            dangerSquares={dangerSquares}
            hangingEnemySquares={hangingEnemySquares}
            hintSquare={coachMode ? hintSquare : null}
            allowPremove={true}
            premove={premove}
            onPremoveChange={setPremove}
            onMove={(from, to, promo) => {
              handlePlayerMove(from, to, promo);
            }}
          />

          {/* Player Banner */}
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[#182028] border border-[#26323F]">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded bg-[#1F2933] border border-[#26323F] flex items-center justify-center text-xs font-semibold text-[#F1F5F9]">
                {playerColor === 'w' ? 'W' : 'B'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#F1F5F9]">
                    {store.profile.displayName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#0F1419] border border-[#26323F] font-mono-tabular text-[11px] text-[#94A3B8]">
                    {store.profile.estimatedElo} Elo
                  </span>
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  {viewPly !== null
                    ? `Viewing move ${Math.ceil(viewPly / 2)} (press Down arrow for live)`
                    : gameOver
                    ? gameOver.termination
                    : turn === playerColor
                    ? 'Your turn'
                    : `${selectedBot.name}'s turn`}
                </div>
              </div>
            </div>

            {gameOver && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onReviewGame(gameOver.savedGame)}
                  className="px-3 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] flex items-center gap-1.5 cursor-pointer"
                >
                  <SearchCheck className="w-3.5 h-3.5" />
                  Review Match
                </button>
                <button
                  type="button"
                  onClick={() => startNewGame()}
                  className="px-2.5 py-1.5 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
                >
                  Rematch
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Coach & Controls Panel (~360px) */}
      <aside
        aria-label="Live Coach and controls"
        className="w-full bg-[#182028] border border-[#26323F] rounded-md flex flex-col overflow-hidden"
      >
        {/* Coach Mode vs Focus Mode Header */}
        <div className="px-3 py-2.5 border-b border-[#26323F] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F1F5F9]">
            {coachMode ? 'Live Coach' : 'Focus Mode'}
          </span>
          <button
            type="button"
            onClick={() => updateTrainingAids({ coachMode: !coachMode })}
            className={`px-2.5 py-1 rounded text-[11px] font-medium border flex items-center gap-1.5 cursor-pointer ${
              coachMode
                ? 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/40'
                : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
            }`}
          >
            {coachMode ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {coachMode ? 'Coach ON' : 'Focus Mode'}
          </button>
        </div>

        {/* Blunder Guard Pause Box */}
        {blunderGuardPrompt && (
          <div className="p-3 bg-[#E53935]/10 border-b border-[#E53935]/40 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FCA5A5]">
              <ShieldAlert className="w-4 h-4 text-[#E53935]" />
              Blunder Guard
            </div>
            <p className="text-xs text-[#F1F5F9] leading-relaxed">{blunderGuardPrompt.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleTakeback}
                className="flex-1 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
              >
                Take Back
              </button>
              <button
                type="button"
                onClick={() => {
                  setBlunderGuardPrompt(null);
                  triggerBotTurn();
                }}
                className="flex-1 py-1.5 rounded text-xs font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#CBD5E1] cursor-pointer"
              >
                Play Anyway
              </button>
            </div>
          </div>
        )}

        {/* Live Coach Feedback Card */}
        {coachMode ? (
          <div className="p-3 border-b border-[#26323F] space-y-2">
            {latestPlayerAnnotation ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded text-[11px] font-bold text-white"
                      style={{ backgroundColor: GRADE_META[latestPlayerAnnotation.grade].color }}
                    >
                      {GRADE_META[latestPlayerAnnotation.grade].symbol}{' '}
                      {GRADE_META[latestPlayerAnnotation.grade].label}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-[#F1F5F9]">
                      {latestPlayerAnnotation.moveNumber}. {latestPlayerAnnotation.san}
                    </span>
                  </div>
                  {latestPlayerAnnotation.bestMoveUci.length >= 4 &&
                    latestPlayerAnnotation.grade !== 'best' &&
                    latestPlayerAnnotation.grade !== 'brilliant' && (
                      <button
                        type="button"
                        onClick={() => {
                          const u = latestPlayerAnnotation.bestMoveUci;
                          setCoachArrows([{ from: u.slice(0, 2), to: u.slice(2, 4), color: '#4ADE80' }]);
                        }}
                        className="text-[11px] text-[#4ADE80] hover:underline cursor-pointer"
                      >
                        Show Best ({latestPlayerAnnotation.bestMoveSan})
                      </button>
                    )}
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {latestPlayerAnnotation.explanation}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Play your first move against {selectedBot.name}. Every move is graded in plain English
                with blunder protection.
              </p>
            )}
          </div>
        ) : (
          <div className="p-3 border-b border-[#26323F] text-xs text-[#94A3B8]">
            Focus Mode hides live grades, eval bar, and hints during play. Review the full report when
            the game finishes.
          </div>
        )}

        {/* Opening Principles Meter (Pro, Moves 1-10) */}
        {openingMeter && (
          <div className="px-3 py-2 border-b border-[#26323F] bg-[#0F1419]/50 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#94A3B8] font-medium">Opening Principles (Moves 1–10)</span>
              <span className="font-mono-tabular text-[#4ADE80] font-semibold">
                {openingMeter.score}/3
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div
                className={`px-2 py-1 rounded border text-center ${
                  openingMeter.centerControl
                    ? 'bg-[#4ADE80]/15 border-[#4ADE80]/40 text-[#4ADE80]'
                    : 'bg-[#0F1419] border-[#26323F] text-[#64748B]'
                }`}
              >
                Center
              </div>
              <div
                className={`px-2 py-1 rounded border text-center ${
                  openingMeter.minorPiecesDeveloped >= 2
                    ? 'bg-[#4ADE80]/15 border-[#4ADE80]/40 text-[#4ADE80]'
                    : 'bg-[#0F1419] border-[#26323F] text-[#64748B]'
                }`}
              >
                Pieces ({openingMeter.minorPiecesDeveloped}/4)
              </div>
              <div
                className={`px-2 py-1 rounded border text-center ${
                  openingMeter.kingCastled
                    ? 'bg-[#4ADE80]/15 border-[#4ADE80]/40 text-[#4ADE80]'
                    : 'bg-[#0F1419] border-[#26323F] text-[#64748B]'
                }`}
              >
                Castled
              </div>
            </div>
          </div>
        )}

        {/* Training Aids Bar */}
        {coachMode && (
          <div className="p-3 border-b border-[#26323F] space-y-2">
            <div className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-wider">
              Training Aids
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => updateTrainingAids({ blunderGuard: !aids.blunderGuard })}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border flex items-center justify-between cursor-pointer ${
                  aids.blunderGuard
                    ? 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/40'
                    : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                }`}
              >
                <span className="flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" />
                  Blunder Guard
                </span>
                <span>{aids.blunderGuard ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isPro) {
                    openUpgradeModal('danger_radar');
                    return;
                  }
                  updateTrainingAids({ dangerRadar: !aids.dangerRadar });
                }}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border flex items-center justify-between cursor-pointer ${
                  dangerRadarActive
                    ? 'bg-[#E53935]/15 text-[#FCA5A5] border-[#E53935]/40'
                    : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Radar className="w-3 h-3" />
                  Danger Radar
                </span>
                {!isPro ? (
                  <Lock className="w-3 h-3 text-[#F59E0B]" />
                ) : (
                  <span>{aids.dangerRadar ? 'ON' : 'OFF'}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => updateTrainingAids({ cctChecklist: !aids.cctChecklist })}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border flex items-center justify-between cursor-pointer ${
                  aids.cctChecklist
                    ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40'
                    : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                }`}
              >
                <span className="flex items-center gap-1">
                  <CheckSquare className="w-3 h-3" />
                  CCT Scan
                </span>
                <span>{aids.cctChecklist ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isPro) {
                    openUpgradeModal('opening_meter');
                    return;
                  }
                  updateTrainingAids({ openingMeter: !aids.openingMeter });
                }}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border flex items-center justify-between cursor-pointer ${
                  openingMeterActive
                    ? 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/40'
                    : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                }`}
              >
                <span>Opening Meter</span>
                {!isPro ? (
                  <Lock className="w-3 h-3 text-[#F59E0B]" />
                ) : (
                  <span>{aids.openingMeter ? 'ON' : 'OFF'}</span>
                )}
              </button>
            </div>

            {/* Pre-Move Checks, Captures, Threats Checklist */}
            {aids.cctChecklist && (
              <div className="pt-1 flex items-center gap-1.5">
                {(['checks', 'captures', 'threats'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCctChecks((prev) => ({ ...prev, [k]: !prev[k] }))}
                    className={`flex-1 py-1 rounded text-[11px] capitalize border cursor-pointer ${
                      cctChecks[k]
                        ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#38BDF8]'
                        : 'bg-[#0F1419] border-[#26323F] text-[#94A3B8]'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Move History */}
        <div className="p-3 flex-1 min-h-[140px] max-h-[210px] overflow-y-auto border-b border-[#26323F]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-wider">
              Move List
            </span>
            <span className="text-[10px] text-[#64748B]">Arrows: step • H: hint • F: flip</span>
          </div>
          {history.length === 0 ? (
            <div className="text-xs text-[#64748B]">Make a move to start.</div>
          ) : (
            <div className="grid grid-cols-[28px_1fr_1fr] gap-y-1 text-xs font-mono-tabular">
              {Array.from({ length: Math.ceil(history.length / 2) }).map((_, i) => {
                const wPly = i * 2 + 1;
                const bPly = i * 2 + 2;
                const wAnn = annotations.find((a) => a.ply === wPly);
                const bAnn = annotations.find((a) => a.ply === bPly);
                return (
                  <React.Fragment key={i}>
                    <span className="text-[#64748B]">{i + 1}.</span>
                    <button
                      type="button"
                      onClick={() => setViewPly(wPly === history.length ? null : wPly)}
                      className="text-left flex items-center gap-1.5 text-[#F1F5F9] hover:text-[#4ADE80] cursor-pointer"
                    >
                      <span>{history[i * 2]?.san ?? ''}</span>
                      {coachMode && wAnn && (
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: GRADE_META[wAnn.grade].color }}
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        history[i * 2 + 1] && setViewPly(bPly === history.length ? null : bPly)
                      }
                      className="text-left flex items-center gap-1.5 text-[#CBD5E1] hover:text-[#4ADE80] cursor-pointer"
                    >
                      <span>{history[i * 2 + 1]?.san ?? ''}</span>
                      {coachMode && bAnn && (
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: GRADE_META[bAnn.grade].color }}
                        />
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="p-3 grid grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={handleTakeback}
            disabled={history.length === 0 || Boolean(gameOver) || botThinking}
            className="py-2 rounded text-[11px] font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 cursor-pointer"
            title="Takeback"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleHint}
            disabled={!coachMode || Boolean(gameOver) || botThinking || turn !== playerColor}
            className="py-2 rounded text-[11px] font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#38BDF8] flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 cursor-pointer"
            title={
              isPro
                ? '2-Step Smart Hint (Unlimited)'
                : `Smart Hint (${Math.max(0, FREE_DAILY_LIMITS.hintsPerGame - hintsUsed)} left)`
            }
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>
              Hint{!isPro ? ` (${Math.max(0, FREE_DAILY_LIMITS.hintsPerGame - hintsUsed)})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            className="py-2 rounded text-[11px] font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            title="Flip board (F)"
          >
            <FlipVertical className="w-3.5 h-3.5" />
            <span>Flip</span>
          </button>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="py-2 rounded text-[11px] font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            title="New game"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={handleResign}
            disabled={Boolean(gameOver)}
            className={`py-2 rounded text-[11px] font-medium border flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 cursor-pointer ${
              confirmResign
                ? 'bg-[#E53935] text-white border-[#E53935]'
                : 'bg-[#0F1419] hover:bg-[#1F2933] border-[#26323F] text-[#FCA5A5]'
            }`}
            title="Resign"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{confirmResign ? 'Sure?' : 'Resign'}</span>
          </button>
        </div>

        {/* Trainer FEN / PGN Import & Export */}
        <div className="px-3 pb-3 pt-1 border-t border-[#26323F] space-y-2">
          <div className="flex items-center gap-1.5 pt-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(fen).catch(() => {});
                setCopiedIo('fen');
                window.setTimeout(() => setCopiedIo(null), 1600);
              }}
              className="flex-1 py-1.5 rounded text-[11px] bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#CBD5E1] flex items-center justify-center gap-1 cursor-pointer"
            >
              {copiedIo === 'fen' ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
              {copiedIo === 'fen' ? 'Copied FEN' : 'Copy FEN'}
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(chessRef.current.pgn() || fen).catch(() => {});
                setCopiedIo('pgn');
                window.setTimeout(() => setCopiedIo(null), 1600);
              }}
              className="flex-1 py-1.5 rounded text-[11px] bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#CBD5E1] flex items-center justify-center gap-1 cursor-pointer"
            >
              {copiedIo === 'pgn' ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
              {copiedIo === 'pgn' ? 'Copied PGN' : 'Copy PGN'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIoOpen((o) => !o);
                setIoError(null);
              }}
              className={`px-2.5 py-1.5 rounded text-[11px] border flex items-center gap-1 cursor-pointer ${
                ioOpen
                  ? 'bg-[#1F2933] text-[#4ADE80] border-[#4ADE80]/50'
                  : 'bg-[#0F1419] hover:bg-[#1F2933] text-[#CBD5E1] border-[#26323F]'
              }`}
            >
              <Upload className="w-3 h-3" />
              Load
            </button>
          </div>

          {ioOpen && (
            <div className="space-y-1.5">
              <textarea
                rows={3}
                value={ioInput}
                onChange={(e) => setIoInput(e.target.value)}
                placeholder="Paste a FEN string or PGN game to practice from that position..."
                className="w-full p-2 rounded bg-[#0F1419] border border-[#26323F] text-[11px] font-mono-tabular text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#4ADE80]"
              />
              {ioError && <div className="text-[11px] text-[#E53935]">{ioError}</div>}
              <button
                type="button"
                onClick={() => {
                  const trimmed = ioInput.trim();
                  if (!trimmed) return;
                  const next = new Chess();
                  let loaded = false;
                  try {
                    next.load(trimmed);
                    loaded = true;
                  } catch {
                    try {
                      next.loadPgn(trimmed);
                      loaded = true;
                    } catch {
                      loaded = false;
                    }
                  }
                  if (!loaded) {
                    setIoError('Invalid FEN or PGN format.');
                    return;
                  }
                  getCoachEngine().stop();
                  chessRef.current = next;
                  const hist = next.history({ verbose: true });
                  const last = hist[hist.length - 1];
                  setFen(next.fen());
                  setHistory(hist);
                  setAnnotations([]);
                  setLastMove(last ? { from: last.from, to: last.to } : null);
                  setGameOver(null);
                  setBlunderGuardPrompt(null);
                  setCoachArrows([]);
                  setHintSquare(null);
                  setViewPly(null);
                  setIoError(null);
                  setIoInput('');
                  setIoOpen(false);
                }}
                className="w-full py-1.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
              >
                Load FEN / PGN into Trainer
              </button>
            </div>
          )}
        </div>
      </aside>

      {botModalOpen && (
        <BotSelectorModal
          selectedBotId={selectedBot.id}
          playerColor={playerColor}
          onSelect={(bot, color) => startNewGame(bot, color)}
          onClose={() => setBotModalOpen(false)}
        />
      )}
    </div>
  );
};

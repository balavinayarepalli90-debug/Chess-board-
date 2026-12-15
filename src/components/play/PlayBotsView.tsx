import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Chess, Move } from 'chess.js';
import {
  FlipVertical,
  Flag,
  Lightbulb,
  RotateCcw,
  Plus,
  Copy,
  Check,
  Upload,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  SlidersHorizontal,
  MessageSquare,
  SearchCheck,
  X,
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
import { PlayerBar } from '../board/PlayerBar';
import { BotMood } from '../bots/BotAvatar';
import {
  getBotQuickReplyResponse,
  pickDialogueLine,
  QUICK_REPLIES,
} from '../../config/botDialogue';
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
import { computeMaterialFromFen } from '../../utils/material';
import { soundEngine } from '../../audio/sound';

interface PlayBotsViewProps {
  onReviewGame: (game: StoredGame) => void;
}

export const PlayBotsView: React.FC<PlayBotsViewProps> = ({ onReviewGame }) => {
  const { store, updateTrainingAids, saveGame, completeWarmupStep } = useChessStore();
  const { isPro, openUpgradeModal } = useEntitlements();

  const [selectedBot, setSelectedBot] = useState<BotProfile>(BOT_PROFILES[3] ?? BOT_PROFILES[1]);
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [selectedTimeControl, setSelectedTimeControl] = useState<'1+0' | '3+2' | '10+0'>('10+0');
  const [botModalOpen, setBotModalOpen] = useState(false);

  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [history, setHistory] = useState<Move[]>([]);
  const [annotations, setAnnotations] = useState<MoveAnnotation[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [premove, setPremove] = useState<PremoveSpec | null>(null);

  const [evalCp, setEvalCp] = useState(20);
  const [evalMate, setEvalMate] = useState<number | null>(null);
  const [showEvalBar, setShowEvalBar] = useState(true);
  const [botThinking, setBotThinking] = useState(false);
  const [coachArrows, setCoachArrows] = useState<BoardArrow[]>([]);
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [hintStep, setHintStep] = useState<0 | 1 | 2>(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [cachedBestUci, setCachedBestUci] = useState('');

  // Bot live personality dialogue & mood
  const [botLine, setBotLine] = useState<string>(() => pickDialogueLine(BOT_PROFILES[1].id, 'greeting'));
  const [botMood, setBotMood] = useState<BotMood>('neutral');

  // Mobile collapsible move/chat strip
  const [mobileStripOpen, setMobileStripOpen] = useState(true);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Blunder Guard pending prompt
  const [blunderGuardPrompt, setBlunderGuardPrompt] = useState<{
    message: string;
    bestSan: string;
    bestUci: string;
  } | null>(null);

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

  // Viewing older ply via click or keyboard arrows
  const [viewPly, setViewPly] = useState<number | null>(null);

  // Coach Aids & FEN/PGN drawer
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false);
  const [ioInput, setIoInput] = useState('');
  const [ioError, setIoError] = useState<string | null>(null);
  const [copiedIo, setCopiedIo] = useState<'fen' | 'pgn' | null>(null);

  const moveListEndRef = useRef<HTMLDivElement>(null);

  const aids = store.profile.trainingAids;
  const coachMode = aids.coachMode;
  const dangerRadarActive = coachMode && isPro && aids.dangerRadar;

  const displayedFen = useMemo(() => {
    if (viewPly === null || viewPly === history.length) return fen;
    const temp = new Chess();
    for (let i = 0; i < viewPly && i < history.length; i++) {
      temp.move(history[i]);
    }
    return temp.fen();
  }, [viewPly, history, fen]);

  const displayedLastMove = useMemo(() => {
    if (viewPly === null || viewPly === history.length) return lastMove;
    if (viewPly === 0) return null;
    const m = history[viewPly - 1];
    return m ? { from: m.from, to: m.to } : null;
  }, [viewPly, history, lastMove]);

  const material = useMemo(() => computeMaterialFromFen(displayedFen), [displayedFen]);

  const turn = useMemo(() => {
    try {
      return new Chess(fen).turn();
    } catch {
      return 'w' as PieceColor;
    }
  }, [fen]);

  const dangerSquares = useMemo(() => {
    if (!dangerRadarActive || gameOver || viewPly !== null) return [];
    return findUndefendedAttackedSquares(fen, playerColor);
  }, [dangerRadarActive, gameOver, viewPly, fen, playerColor]);

  const hangingEnemySquares = useMemo(() => {
    if (!dangerRadarActive || gameOver || viewPly !== null || selectedBot.elo > 500) return [];
    return findFreeOpponentPieces(fen, playerColor);
  }, [dangerRadarActive, gameOver, viewPly, selectedBot.elo, fen, playerColor]);

  const latestPlayerAnnotation = useMemo(() => {
    for (let i = annotations.length - 1; i >= 0; i--) {
      if (annotations[i].color === playerColor) return annotations[i];
    }
    return null;
  }, [annotations, playerColor]);

  // Auto-scroll move list when live
  useEffect(() => {
    if (viewPly === null) {
      moveListEndRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [history.length, viewPly]);

  const hasHydratedSessionRef = useRef(false);

  // Restore active bot game when returning from another tab
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('knightfall_active_bot_game');
      if (raw) {
        const saved = JSON.parse(raw) as {
          botId: string;
          playerColor: PieceColor;
          orientation: PieceColor;
          pgn: string;
          evalCp: number;
          evalMate: number | null;
          botLine: string;
          botMood: BotMood;
          annotations?: MoveAnnotation[];
        };
        if (saved.pgn) {
          const restored = new Chess();
          restored.loadPgn(saved.pgn);
          const bot = BOT_PROFILES.find((b) => b.id === saved.botId) ?? BOT_PROFILES[1];
          chessRef.current = restored;
          setSelectedBot(bot);
          setPlayerColor(saved.playerColor ?? 'w');
          setOrientation(saved.orientation ?? saved.playerColor ?? 'w');
          setFen(restored.fen());
          const hist = restored.history({ verbose: true });
          setHistory(hist);
          const last = hist[hist.length - 1];
          setLastMove(last ? { from: last.from, to: last.to } : null);
          if (typeof saved.evalCp === 'number') setEvalCp(saved.evalCp);
          setEvalMate(saved.evalMate ?? null);
          if (saved.botLine) setBotLine(saved.botLine);
          if (saved.botMood) setBotMood(saved.botMood);
          if (Array.isArray(saved.annotations)) setAnnotations(saved.annotations);
        }
      }
    } catch {
      // ignore invalid saved snapshot
    } finally {
      hasHydratedSessionRef.current = true;
    }
  }, []);

  // Save active bot game snapshot on every move; clear when game ends or resets
  useEffect(() => {
    if (!hasHydratedSessionRef.current) return;
    try {
      if (gameOver || history.length === 0) {
        sessionStorage.removeItem('knightfall_active_bot_game');
        return;
      }
      sessionStorage.setItem(
        'knightfall_active_bot_game',
        JSON.stringify({
          botId: selectedBot.id,
          playerColor,
          orientation,
          pgn: chessRef.current.pgn(),
          evalCp,
          evalMate,
          botLine,
          botMood,
          annotations,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    fen,
    history.length,
    gameOver,
    selectedBot.id,
    playerColor,
    orientation,
    evalCp,
    evalMate,
    botLine,
    botMood,
    annotations,
  ]);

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
      setBotLine(
        pickDialogueLine(
          selectedBot.id,
          result === 'win' ? 'loss' : result === 'loss' ? 'win' : 'draw'
        )
      );
      setBotMood(result === 'loss' ? 'happy' : result === 'win' ? 'surprised' : 'neutral');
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
    setBotMood('thinking');
    const currentFen = c.fen();
    const uci = await chooseBotMove(currentFen, selectedBot);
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

        if (chessRef.current.inCheck()) {
          setBotLine(pickDialogueLine(selectedBot.id, 'check'));
          setBotMood('focused');
        } else if (m.captured) {
          setBotLine(pickDialogueLine(selectedBot.id, 'capture'));
          setBotMood('happy');
        } else {
          setBotMood('neutral');
        }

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
      setBotLine(pickDialogueLine(bot.id, 'greeting'));
      setBotMood('neutral');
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

      if (checkEnd()) return true;

      let afterCp = prevCp;
      let afterMate: number | null = null;
      let resolvedBestBefore = bestBefore;

      try {
        const coach = getCoachEngine();
        if (!resolvedBestBefore) {
          const beforeRes = await coach.search(fenBefore, { depth: 6, multiPv: 1 });
          resolvedBestBefore = beforeRes.bestMove;
        }
        const afterRes = await coach.search(fenAfter, { depth: 7, multiPv: 1 });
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

      // Bot reacts to notable moves
      if (grade === 'blunder' || grade === 'mistake') {
        setBotLine(pickDialogueLine(selectedBot.id, grade));
        setBotMood('happy');
      } else if (grade === 'brilliant' || grade === 'great') {
        setBotLine(pickDialogueLine(selectedBot.id, grade));
        setBotMood('surprised');
      }

      if (coachMode) {
        if (grade === 'brilliant') soundEngine.play('brilliant');
        else if (grade === 'blunder') soundEngine.play('blunder');
      }

      if (coachMode && aids.blunderGuard && grade === 'blunder') {
        setBlunderGuardPrompt({
          message: explained.explanation,
          bestSan: ann.bestMoveSan || '',
          bestUci: resolvedBestBefore,
        });
        return true;
      }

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
      selectedBot.id,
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
      setHintSquare(best.slice(0, 2));
      setHintStep(1);
      setHintsUsed((n) => n + 1);
    } else {
      setHintSquare(best.slice(0, 2));
      setCoachArrows([{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'rgba(200, 155, 84, 0.9)' }]);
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

  const stepFirst = useCallback(() => {
    if (history.length > 0) setViewPly(0);
  }, [history.length]);

  const stepPrev = useCallback(() => {
    setViewPly((p) => {
      const cur = p ?? history.length;
      return Math.max(0, cur - 1);
    });
  }, [history.length]);

  const stepNext = useCallback(() => {
    setViewPly((p) => {
      if (p === null) return null;
      const next = p + 1;
      return next >= history.length ? null : next;
    });
  }, [history.length]);

  const stepLast = useCallback(() => {
    setViewPly(null);
  }, []);

  // Keyboard navigation (Left/Right/Up/Down arrows, F flip, H hint)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepFirst();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepLast();
      } else if (e.key.toLowerCase() === 'f') {
        setOrientation((o) => (o === 'w' ? 'b' : 'w'));
      } else if (e.key.toLowerCase() === 'h') {
        handleHint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepFirst, stepPrev, stepNext, stepLast, handleHint]);

  const handleResign = () => {
    if (gameOver) {
      startNewGame();
      return;
    }
    if (!confirmResign) {
      setConfirmResign(true);
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
      resignTimerRef.current = window.setTimeout(() => setConfirmResign(false), 3000);
      return;
    }
    finishGame('loss', `You resigned against ${selectedBot.name}`, 'Resignation');
  };

  const handleCopyText = (kind: 'fen' | 'pgn') => {
    const text = kind === 'fen' ? chessRef.current.fen() : chessRef.current.pgn() || '';
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedIo(kind);
    setTimeout(() => setCopiedIo(null), 1500);
  };

  const handleLoadPosition = () => {
    const raw = ioInput.trim();
    if (!raw) return;
    setIoError(null);
    const loader = new Chess();
    let loaded = false;
    try {
      loader.load(raw);
      loaded = true;
    } catch {
      try {
        loader.loadPgn(raw);
        loaded = true;
      } catch {
        loaded = false;
      }
    }
    if (!loaded) {
      setIoError('Invalid FEN or PGN.');
      return;
    }
    getCoachEngine().stop();
    chessRef.current = loader;
    const hist = loader.history({ verbose: true });
    const last = hist[hist.length - 1];
    setFen(loader.fen());
    setHistory(hist);
    setAnnotations([]);
    setLastMove(last ? { from: last.from, to: last.to } : null);
    setPremove(null);
    setCoachArrows([]);
    setHintSquare(null);
    setHintStep(0);
    setBlunderGuardPrompt(null);
    setGameOver(null);
    setViewPly(null);
    setIoInput('');
    setToolsDrawerOpen(false);
  };

  const activePly = viewPly ?? history.length;

  // Group moves into pairs for 2-column algebraic grid
  const movePairs = useMemo(() => {
    const pairs: Array<{
      num: number;
      white?: { san: string; ply: number };
      black?: { san: string; ply: number };
    }> = [];
    for (let i = 0; i < history.length; i += 2) {
      pairs.push({
        num: i / 2 + 1,
        white: { san: history[i].san, ply: i + 1 },
        black: history[i + 1] ? { san: history[i + 1].san, ply: i + 2 } : undefined,
      });
    }
    return pairs;
  }, [history]);

  // Top bar vs Bottom bar based on board orientation
  const botIsTop = orientation === playerColor;
  const botColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
  const clockDisplay =
    selectedTimeControl === '1+0' ? '01:00' : selectedTimeControl === '3+2' ? '03:00' : '10:00';

  const botBar = (
    <PlayerBar
      name={selectedBot.name}
      elo={selectedBot.elo}
      subtitle={selectedBot.tagline}
      botId={selectedBot.id}
      botMood={botMood}
      badgeAccent="green"
      isActiveTurn={!gameOver && turn === botColor}
      thinking={botThinking}
      capturedPieces={botColor === 'w' ? material.capturedByWhite : material.capturedByBlack}
      capturedPieceColor={playerColor}
      materialAdvantage={botColor === 'w' ? material.whiteAdvantage : material.blackAdvantage}
      clockText={clockDisplay}
      rightSlot={
        <button
          type="button"
          onClick={() => setMobileChatOpen((v) => !v)}
          className="min-[960px]:hidden p-1.5 rounded-[4px] bg-[#181714] border border-[#2B2723] text-[#D4A048] cursor-pointer"
          aria-label="Toggle bot dialogue"
        >
          <MessageSquare className="w-3.5 h-3.5" />
        </button>
      }
    />
  );

  const playerBar = (
    <PlayerBar
      name={store.profile.displayName === 'Player' ? 'You' : store.profile.displayName}
      elo={store.profile.estimatedElo}
      subtitle="Rated Match"
      badgeText={store.profile.displayName === 'Player' ? 'YO' : undefined}
      badgeAccent="green"
      isActiveTurn={!gameOver && turn === playerColor}
      capturedPieces={playerColor === 'w' ? material.capturedByWhite : material.capturedByBlack}
      capturedPieceColor={botColor}
      materialAdvantage={playerColor === 'w' ? material.whiteAdvantage : material.blackAdvantage}
      clockText={clockDisplay}
    />
  );

  return (
    <div className="w-full flex-1 min-h-0 h-[calc(100dvh-48px-64px-env(safe-area-inset-bottom,0px))] min-[960px]:h-full flex flex-col min-[960px]:flex-row overflow-hidden bg-[#141311]">
      {/* LEFT / CENTER: Zero-Scroll Board Stage */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col items-center justify-between min-[960px]:justify-center px-2.5 py-1.5 min-[960px]:p-6 overflow-hidden">
        {/* Mobile-only collapsible horizontal move strip + optional bot dialogue popover */}
        <div className="min-[960px]:hidden w-full max-w-[540px] shrink-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileStripOpen((v) => !v)}
              className="text-[11px] font-mono-tabular text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
            >
              {mobileStripOpen ? 'Hide moves' : `Moves (${history.length})`}
            </button>
            <button
              type="button"
              onClick={() => setBotModalOpen(true)}
              className="text-[11px] font-medium text-[#769656] cursor-pointer"
            >
              Change bot
            </button>
          </div>

          {mobileStripOpen && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 text-[11px] font-mono-tabular">
              {history.length === 0 ? (
                <span className="text-[#756D63] italic truncate">{botLine}</span>
              ) : (
                history.map((m, idx) => {
                  const ply = idx + 1;
                  const active = activePly === ply;
                  return (
                    <button
                      key={ply}
                      type="button"
                      onClick={() => setViewPly(ply === history.length ? null : ply)}
                      className={`px-1.5 py-0.5 rounded-[3px] shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#5C8D4E] text-[#F2EFE9] font-semibold'
                          : 'bg-[#1E1C19] text-[#A39A8E] border border-[#2B2723]'
                      }`}
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}.` : ''}
                      {m.san}
                    </button>
                  );
                })
              )}
            </div>
          )}

          {mobileChatOpen && (
            <div className="p-2 rounded-[5px] bg-[#1E1C19] border border-[#2B2723] space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-[#EFEAE0] line-clamp-2">{botLine}</p>
                <button
                  type="button"
                  onClick={() => setMobileChatOpen(false)}
                  className="text-[#756D63] hover:text-[#EFEAE0] shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_REPLIES.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setBotLine(getBotQuickReplyResponse(selectedBot.id, chip));
                      setBotMood('happy');
                    }}
                    className="px-2 py-0.5 rounded-[3px] bg-[#26231F] border border-[#2E2B26] text-[10px] text-[#EFEAE0] whitespace-nowrap cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dynamic Square Board Stack — centered with crisp breathing room */}
        <div className="flex flex-col items-stretch justify-center gap-2 shrink-0 w-[min(100%,calc(100dvh-280px))] min-[960px]:w-[min(100%,calc(100dvh-216px),600px)]">
          {/* Top Bar */}
          {botIsTop ? botBar : playerBar}

          {/* Board + Sleek Eval Bar */}
          <div className="flex items-stretch w-full">
            {showEvalBar && (
              <EvalBar cp={evalCp} mate={evalMate} orientation={orientation} slim />
            )}
            <div className="flex-1 min-w-0">
              <Chessboard
                fen={displayedFen}
                orientation={orientation}
                themeId={store.profile.boardTheme}
                interactive={!gameOver && viewPly === null}
                allowedColors={[playerColor]}
                autoQueen={store.profile.autoQueen}
                lastMove={displayedLastMove}
                arrows={viewPly === null ? coachArrows : []}
                dangerSquares={dangerSquares}
                hangingEnemySquares={hangingEnemySquares}
                hintSquare={viewPly === null ? hintSquare : null}
                allowPremove={!gameOver && !blunderGuardPrompt}
                premove={premove}
                onPremoveChange={setPremove}
                onMove={handlePlayerMove}
              />
            </div>
          </div>

          {/* Bottom Bar */}
          {botIsTop ? playerBar : botBar}
        </div>

        {/* Mobile-only Single Compact Horizontal Control Bar */}
        <div className="min-[960px]:hidden w-full max-w-[540px] grid grid-cols-6 gap-1 shrink-0 pt-1">
          <button
            type="button"
            onClick={stepPrev}
            disabled={activePly === 0}
            className="py-1.5 rounded-[4px] bg-[#1E1C19] border border-[#2B2723] flex flex-col items-center justify-center text-[10px] text-[#A39A8E] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={stepNext}
            disabled={viewPly === null}
            className="py-1.5 rounded-[4px] bg-[#1E1C19] border border-[#2B2723] flex flex-col items-center justify-center text-[10px] text-[#A39A8E] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>Next</span>
          </button>
          <button
            type="button"
            onClick={handleHint}
            disabled={!coachMode || Boolean(gameOver) || turn !== playerColor}
            className="py-1.5 rounded-[4px] bg-[#1E1C19] border border-[#2B2723] flex flex-col items-center justify-center text-[10px] text-[#D4A048] disabled:opacity-35 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Hint</span>
          </button>
          <button
            type="button"
            onClick={handleTakeback}
            disabled={Boolean(gameOver) || history.length === 0}
            className="py-1.5 rounded-[4px] bg-[#1E1C19] border border-[#2B2723] flex flex-col items-center justify-center text-[10px] text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            className="py-1.5 rounded-[4px] bg-[#1E1C19] border border-[#2B2723] flex flex-col items-center justify-center text-[10px] text-[#EFEAE0] cursor-pointer"
          >
            <FlipVertical className="w-3.5 h-3.5" />
            <span>Flip</span>
          </button>
          <button
            type="button"
            onClick={handleResign}
            className={`py-1.5 rounded-[4px] border flex flex-col items-center justify-center text-[10px] cursor-pointer ${
              gameOver
                ? 'bg-[#5C8D4E] border-[#5C8D4E] text-[#F2EFE9] font-semibold'
                : confirmResign
                ? 'bg-[#B54B3C] border-[#B54B3C] text-[#EFEAE0] font-semibold'
                : 'bg-[#1E1C19] border-[#2B2723] text-[#EFEAE0]'
            }`}
          >
            {gameOver ? <Plus className="w-3.5 h-3.5" /> : <Flag className="w-3.5 h-3.5" />}
            <span>{gameOver ? 'New' : confirmResign ? 'Sure?' : 'Resign'}</span>
          </button>
        </div>
      </div>

      {/* RIGHT PANEL (Desktop >= 960px): 348px fixed, #1B1916, 1px #2B2723 left border */}
      <aside className="hidden min-[960px]:flex flex-col w-[348px] shrink-0 h-full bg-[#1B1916] border-l border-[#2B2723]">
        {/* 1. Compact Status / Commentary Header */}
        <div className="px-4 py-3 border-b border-[#2B2723] shrink-0">
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-[4px] bg-[#42351E] border border-[#5C4928] text-[#E6B85C] flex items-center justify-center shrink-0 mt-0.5">
              <MessageSquare className="w-3 h-3" />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] text-[#EFEAE0] leading-snug line-clamp-2">
                {history.length === 0
                  ? 'Pick a bot or jump right in—your pieces are ready.'
                  : botLine}
              </p>
              <div className="text-[10px] text-[#7D766D] mt-1">
                {history.length === 0
                  ? 'Starting Position'
                  : `Move ${Math.ceil(history.length / 2)} · ${
                      turn === playerColor ? 'Your turn' : `${selectedBot.name} to move`
                    }`}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Middle: Opponent Grid, Time Control, Side, Moves */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-4">
          {/* Blunder Guard Prompt */}
          {blunderGuardPrompt && (
            <div className="p-3 rounded-[6px] bg-[#B54B3C]/15 border border-[#B54B3C]/50 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#EFEAE0]">
                Blunder Guard
              </div>
              <p className="text-xs text-[#EFEAE0]/90 leading-snug">{blunderGuardPrompt.message}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTakeback}
                  className="px-2.5 py-1 rounded-[4px] bg-[#D4A048] text-[#141311] text-xs font-semibold cursor-pointer"
                >
                  Take back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBlunderGuardPrompt(null);
                    triggerBotTurn();
                  }}
                  className="px-2.5 py-1 rounded-[4px] bg-[#161513] border border-[#2B2723] text-xs text-[#A39A8E] cursor-pointer"
                >
                  Keep move
                </button>
              </div>
            </div>
          )}

          {/* Game Over Banner */}
          {gameOver && (
            <div className="p-3 rounded-[6px] bg-[#211F1B] border border-[#769656]/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#EFEAE0]">
                  {gameOver.headline}
                </span>
                <span className="text-[11px] font-mono-tabular text-[#D4A048]">
                  {gameOver.termination}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onReviewGame(gameOver.savedGame)}
                  className="flex-1 py-1.5 rounded-[5px] bg-[#5C8D4E] hover:bg-[#6A9E5B] text-[#F2EFE9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SearchCheck className="w-3.5 h-3.5" />
                  Review &amp; Study Plan
                </button>
                <button
                  type="button"
                  onClick={() => startNewGame()}
                  className="px-3 py-1.5 rounded-[5px] bg-[#26231F] border border-[#2E2B26] text-xs font-medium text-[#EFEAE0] cursor-pointer"
                >
                  Rematch
                </button>
              </div>
            </div>
          )}

          {/* OPPONENT & MODE */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8E877D]">
                Opponent &amp; Mode
              </span>
              <button
                type="button"
                onClick={() => setBotModalOpen(true)}
                className="px-2 py-0.5 rounded-[4px] bg-[#26231F] hover:bg-[#2F2B26] border border-[#34302A] text-[10px] font-medium text-[#EFEAE0] cursor-pointer"
              >
                vs. Bot
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {BOT_PROFILES.slice(0, 8).map((bot) => {
                const isSelected = selectedBot.id === bot.id;
                const locked = bot.tier === 'pro' && !isPro;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        openUpgradeModal('pro_bots');
                        return;
                      }
                      startNewGame(bot, playerColor);
                    }}
                    className={`px-2.5 py-2 rounded-[6px] border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#21291D]/70 border-[#769656]'
                        : 'bg-[#151412] border-[#282522] hover:border-[#3A3630] hover:bg-[#1E1C19]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-[#EFEAE0] truncate">
                        {bot.name}
                      </span>
                      <span className="text-[10px] font-mono-tabular font-semibold text-[#D4A048] shrink-0">
                        {bot.elo}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#7D766D] truncate mt-0.5">
                      {bot.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TIME CONTROL & SIDE */}
          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E877D]">
              Time Control
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['1+0', '3+2', '10+0'] as const).map((tc) => {
                const active = selectedTimeControl === tc;
                return (
                  <button
                    key={tc}
                    type="button"
                    onClick={() => setSelectedTimeControl(tc)}
                    className={`py-1.5 rounded-[5px] border font-mono-tabular text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#21291D]/70 border-[#769656] text-[#EFEAE0]'
                        : 'bg-[#151412] border-[#282522] text-[#A39A8E] hover:text-[#EFEAE0]'
                    }`}
                  >
                    {tc}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 pt-0.5">
              {(['w', 'b'] as const).map((side) => {
                const active = playerColor === side;
                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => {
                      if (playerColor !== side) {
                        startNewGame(selectedBot, side);
                      }
                    }}
                    className={`px-3 py-1 rounded-[5px] text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EFECE4] text-[#141311]'
                        : 'bg-[#151412] border border-[#282522] text-[#8E877D] hover:text-[#EFEAE0]'
                    }`}
                  >
                    {side === 'w' ? 'White' : 'Black'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Latest Coach Move Note */}
          {coachMode && latestPlayerAnnotation && !blunderGuardPrompt && !gameOver && (
            <div className="p-2.5 rounded-[6px] border border-[#282522] bg-[#151412] flex items-start gap-2 text-xs">
              <span
                className="px-1.5 py-0.5 rounded-[3px] font-mono-tabular text-[10px] font-bold text-[#141311] shrink-0 mt-0.5"
                style={{ backgroundColor: GRADE_META[latestPlayerAnnotation.grade].color }}
              >
                {latestPlayerAnnotation.san} {GRADE_META[latestPlayerAnnotation.grade].symbol}
              </span>
              <span className="text-[#A39A8E] leading-snug line-clamp-2" title={latestPlayerAnnotation.explanation}>
                {latestPlayerAnnotation.explanation}
              </span>
            </div>
          )}

          {/* MOVES */}
          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8E877D]">
              Moves
            </div>
            {movePairs.length === 0 ? (
              <div className="rounded-[6px] bg-[#151412] border border-[#282522] px-3 py-3 text-center text-[11px] text-[#7D766D]">
                Make your first move on the board
              </div>
            ) : (
              <div className="rounded-[6px] bg-[#151412] border border-[#282522] p-2 space-y-0.5 font-mono-tabular text-xs max-h-[200px] overflow-y-auto">
                {movePairs.map((pair) => (
                  <div
                    key={pair.num}
                    className="grid grid-cols-[30px_1fr_1fr] items-center rounded-[3px] hover:bg-[#1E1C19]"
                  >
                    <span className="text-[11px] text-[#756D63] pl-1">{pair.num}.</span>
                    {pair.white ? (
                      <button
                        type="button"
                        onClick={() =>
                          setViewPly(pair.white!.ply === history.length ? null : pair.white!.ply)
                        }
                        className={`text-left px-2 py-0.5 rounded-[3px] transition-colors cursor-pointer ${
                          activePly === pair.white.ply
                            ? 'bg-[#5C8D4E]/30 text-[#EFEAE0] font-semibold'
                            : 'text-[#EFEAE0]/85 hover:bg-[#26231F]'
                        }`}
                      >
                        {pair.white.san}
                      </button>
                    ) : (
                      <span />
                    )}
                    {pair.black ? (
                      <button
                        type="button"
                        onClick={() =>
                          setViewPly(pair.black!.ply === history.length ? null : pair.black!.ply)
                        }
                        className={`text-left px-2 py-0.5 rounded-[3px] transition-colors cursor-pointer ${
                          activePly === pair.black.ply
                            ? 'bg-[#5C8D4E]/30 text-[#EFEAE0] font-semibold'
                            : 'text-[#EFEAE0]/85 hover:bg-[#26231F]'
                        }`}
                      >
                        {pair.black.san}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
                <div ref={moveListEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Coach Aids & FEN/PGN Drawer */}
        {toolsDrawerOpen && (
          <div className="px-4 py-3 border-t border-[#2B2723] bg-[#1E1C19] space-y-2.5 text-xs shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
                Tools &amp; Position I/O
              </span>
              <button
                type="button"
                onClick={() => setToolsDrawerOpen(false)}
                className="text-[#756D63] hover:text-[#EFEAE0] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setShowEvalBar((v) => !v)}
                className={`px-2 py-1 rounded-[4px] border text-[11px] cursor-pointer ${
                  showEvalBar
                    ? 'bg-[#21291D]/70 border-[#769656] text-[#EFEAE0]'
                    : 'bg-[#141311] border-[#2B2723] text-[#A39A8E]'
                }`}
              >
                Eval Bar
              </button>
              <button
                type="button"
                onClick={() => updateTrainingAids({ coachMode: !coachMode })}
                className={`px-2 py-1 rounded-[4px] border text-[11px] cursor-pointer ${
                  coachMode
                    ? 'bg-[#21291D]/70 border-[#769656] text-[#EFEAE0]'
                    : 'bg-[#141311] border-[#2B2723] text-[#A39A8E]'
                }`}
              >
                Live Coach
              </button>
              <button
                type="button"
                onClick={() => updateTrainingAids({ blunderGuard: !aids.blunderGuard })}
                className={`px-2 py-1 rounded-[4px] border text-[11px] cursor-pointer ${
                  aids.blunderGuard
                    ? 'bg-[#21291D]/70 border-[#769656] text-[#EFEAE0]'
                    : 'bg-[#141311] border-[#2B2723] text-[#A39A8E]'
                }`}
              >
                Blunder Guard
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyText('fen')}
                className="flex-1 py-1 rounded-[4px] bg-[#141311] border border-[#2B2723] text-[11px] text-[#A39A8E] hover:text-[#EFEAE0] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                {copiedIo === 'fen' ? <Check className="w-3 h-3 text-[#769656]" /> : <Copy className="w-3 h-3" />}
                Copy FEN
              </button>
              <button
                type="button"
                onClick={() => handleCopyText('pgn')}
                className="flex-1 py-1 rounded-[4px] bg-[#141311] border border-[#2B2723] text-[11px] text-[#A39A8E] hover:text-[#EFEAE0] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                {copiedIo === 'pgn' ? <Check className="w-3 h-3 text-[#769656]" /> : <Copy className="w-3 h-3" />}
                Copy PGN
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={ioInput}
                onChange={(e) => setIoInput(e.target.value)}
                placeholder="Paste FEN or PGN..."
                className="flex-1 min-w-0 px-2 py-1 rounded-[4px] bg-[#141311] border border-[#2B2723] text-[11px] font-mono-tabular text-[#EFEAE0] placeholder:text-[#756D63]"
              />
              <button
                type="button"
                onClick={handleLoadPosition}
                className="px-2.5 py-1 rounded-[4px] bg-[#5C8D4E] text-[#F2EFE9] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                Load
              </button>
            </div>
            {ioError && <div className="text-[11px] text-[#B54B3C]">{ioError}</div>}
          </div>
        )}

        {/* 3. Pinned Game Controls at Bottom */}
        <div className="p-3 border-t border-[#2B2723] bg-[#181714] space-y-2 shrink-0">
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={stepFirst}
              disabled={history.length === 0 || activePly === 0}
              aria-label="First move"
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center text-[#A39A8E] hover:text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stepPrev}
              disabled={activePly === 0}
              aria-label="Previous move"
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center text-[#A39A8E] hover:text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stepNext}
              disabled={viewPly === null}
              aria-label="Next move"
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center text-[#A39A8E] hover:text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stepLast}
              disabled={viewPly === null}
              aria-label="Last move"
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center text-[#A39A8E] hover:text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setToolsDrawerOpen((v) => !v)}
              aria-label="Coach tools and FEN/PGN"
              className={`py-1.5 rounded-[5px] border flex items-center justify-center cursor-pointer ${
                toolsDrawerOpen
                  ? 'bg-[#21291D]/70 border-[#769656] text-[#769656]'
                  : 'bg-[#211F1B] hover:bg-[#2A2723] border-[#2E2B26] text-[#A39A8E] hover:text-[#EFEAE0]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={handleHint}
              disabled={!coachMode || Boolean(gameOver) || turn !== playerColor}
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center gap-1 text-[11px] font-medium text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#D4A048]" />
              <span>Hint</span>
            </button>
            <button
              type="button"
              onClick={handleTakeback}
              disabled={Boolean(gameOver) || history.length === 0}
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center gap-1 text-[11px] font-medium text-[#EFEAE0] disabled:opacity-35 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#A39A8E]" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="py-1.5 rounded-[5px] bg-[#211F1B] hover:bg-[#2A2723] border border-[#2E2B26] flex items-center justify-center gap-1 text-[11px] font-medium text-[#EFEAE0] cursor-pointer"
            >
              <FlipVertical className="w-3.5 h-3.5 text-[#A39A8E]" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={handleResign}
              className={`py-1.5 rounded-[5px] border flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                gameOver
                  ? 'bg-[#5C8D4E] border-[#5C8D4E] text-[#F2EFE9] font-semibold'
                  : confirmResign
                  ? 'bg-[#B54B3C] border-[#B54B3C] text-[#EFEAE0] font-semibold'
                  : 'bg-[#211F1B] hover:bg-[#2A2723] border-[#2E2B26] text-[#EFEAE0]'
              }`}
            >
              {gameOver ? (
                <Plus className="w-3.5 h-3.5" />
              ) : (
                <Flag className="w-3.5 h-3.5 text-[#B54B3C]" />
              )}
              <span>{gameOver ? 'New' : confirmResign ? 'Sure?' : 'Resign'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Bot Selector Modal */}
      <BotSelectorModal
        open={botModalOpen}
        selectedBotId={selectedBot.id}
        selectedColor={playerColor}
        onSelect={(bot, color) => {
          setBotModalOpen(false);
          startNewGame(bot, color);
        }}
        onClose={() => setBotModalOpen(false)}
      />
    </div>
  );
};

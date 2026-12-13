import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Chess, Move } from 'chess.js';
import {
  Copy,
  Check,
  FlipVertical,
  Flag,
  Handshake,
  RotateCcw,
  Users,
  Wifi,
  WifiOff,
  UserPlus,
  SearchCheck,
  MessageSquare,
} from 'lucide-react';
import { PieceColor, PieceType, StoredGame, TimeControl } from '../../types/chess';
import { TIME_CONTROLS } from '../../config/bots';
import { useChessStore } from '../../storage/store';
import { Chessboard, PremoveSpec } from '../board/Chessboard';
import { formatClockMs, useChessClock } from '../../multiplayer/useChessClock';
import { ConnectionStatus, MultiplayerMessage } from '../../multiplayer/transport';
import { generateRoomCode, PeerJSMultiplayerTransport } from '../../multiplayer/peerTransport';
import { soundEngine } from '../../audio/sound';

const QUICK_MESSAGES = ['Good luck', 'Nice move', 'GG', 'Rematch?'];

interface Match1v1ViewProps {
  initialRoomCode?: string | null;
  initialHostRoom?: { roomCode: string; timeControl: TimeControl; hostColor: PieceColor; friendCode?: string; friendName?: string } | null;
  onClearInitialRoom?: () => void;
  onReviewGame: (game: StoredGame) => void;
}

export const Match1v1View: React.FC<Match1v1ViewProps> = ({
  initialRoomCode,
  initialHostRoom,
  onClearInitialRoom,
  onReviewGame,
}) => {
  const { store, saveGame, addFriend } = useChessStore();

  const [subMode, setSubMode] = useState<'online' | 'local'>('local');
  const [selectedTc, setSelectedTc] = useState<TimeControl>(TIME_CONTROLS[5]); // 10+0 default
  const [preferredColor, setPreferredColor] = useState<PieceColor>('w');
  const [autoFlipLocal, setAutoFlipLocal] = useState(false);

  // Game state
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [history, setHistory] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [myColor, setMyColor] = useState<PieceColor>('w');
  const [premove, setPremove] = useState<PremoveSpec | null>(null);
  const [matchStarted, setMatchStarted] = useState(false);
  const [gameOver, setGameOver] = useState<{
    result: 'win' | 'loss' | 'draw';
    headline: string;
    termination: string;
    savedGame?: StoredGame;
  } | null>(null);

  // 2-step resign confirmation
  const [confirmResign, setConfirmResign] = useState(false);
  const resignTimerRef = useRef<number | null>(null);

  // Draw offer & quick chat
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);
  const [sentDrawOffer, setSentDrawOffer] = useState(false);
  const [incomingRematch, setIncomingRematch] = useState(false);
  const [chatLog, setChatLog] = useState<Array<{ sender: string; text: string }>>([]);

  // Online room state
  const transportRef = useRef<PeerJSMultiplayerTransport | null>(null);
  const [connStatus, setConnStatus] = useState<ConnectionStatus>('idle');
  const [roomCode, setRoomCode] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [opponentName, setOpponentName] = useState('Opponent');
  const [opponentFriendCode, setOpponentFriendCode] = useState<string | null>(null);
  const [addedOpponentFriend, setAddedOpponentFriend] = useState(false);
  const [reconnectSeconds, setReconnectSeconds] = useState<number | null>(null);

  const turn = useMemo(() => {
    try {
      return new Chess(fen).turn();
    } catch {
      return 'w' as PieceColor;
    }
  }, [fen]);

  const finalizeMatch = useCallback(
    (result: 'win' | 'loss' | 'draw', headline: string, termination: string) => {
      soundEngine.play('gameover');
      const stored: StoredGame = {
        id: `game-${Date.now()}`,
        date: new Date().toISOString(),
        mode: subMode === 'online' ? 'online_1v1' : 'local_1v1',
        opponentName: subMode === 'online' ? opponentName : 'Local Player',
        friendCode: opponentFriendCode ?? undefined,
        playerColor: subMode === 'online' ? myColor : 'w',
        result,
        termination,
        timeControlLabel: selectedTc.label,
        pgn: chessRef.current.pgn(),
        mistakeCategories: {},
        moveCount: chessRef.current.history().length,
      };
      saveGame(stored);
      setGameOver({ result, headline, termination, savedGame: stored });
      setPremove(null);
      setIncomingDrawOffer(false);
      setSentDrawOffer(false);
      setConfirmResign(false);
    },
    [subMode, opponentName, opponentFriendCode, myColor, selectedTc.label, saveGame]
  );

  const handleFlag = useCallback(
    (loser: PieceColor) => {
      if (gameOver) return;
      if (subMode === 'local') {
        const winnerLabel = loser === 'w' ? 'Black' : 'White';
        finalizeMatch(
          loser === 'w' ? 'loss' : 'win',
          `${winnerLabel} wins on time`,
          'Timeout'
        );
      } else {
        const iWon = loser !== myColor;
        finalizeMatch(
          iWon ? 'win' : 'loss',
          iWon ? 'You win on time' : `${opponentName} wins on time`,
          'Timeout'
        );
      }
    },
    [gameOver, subMode, myColor, opponentName, finalizeMatch]
  );

  const clock = useChessClock({
    timeControl: selectedTc,
    activeTurn: turn,
    running: matchStarted && !gameOver && (subMode === 'local' || connStatus === 'connected'),
    onFlag: handleFlag,
  });

  const resetBoardState = useCallback(
    (tc: TimeControl, playerColor: PieceColor, startNow: boolean) => {
      chessRef.current = new Chess();
      setFen(chessRef.current.fen());
      setHistory([]);
      setLastMove(null);
      setMyColor(playerColor);
      setOrientation(playerColor);
      setPremove(null);
      setGameOver(null);
      setIncomingDrawOffer(false);
      setSentDrawOffer(false);
      setIncomingRematch(false);
      setConfirmResign(false);
      setMatchStarted(startNow);
      clock.resetClocks(tc);
    },
    [clock]
  );

  const checkGameEnd = useCallback((): boolean => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      const loser = c.turn();
      if (subMode === 'local') {
        const winner = loser === 'w' ? 'Black' : 'White';
        finalizeMatch(loser === 'w' ? 'loss' : 'win', `${winner} wins by checkmate`, 'Checkmate');
      } else {
        const iWon = loser !== myColor;
        finalizeMatch(
          iWon ? 'win' : 'loss',
          iWon ? 'You won by checkmate' : `${opponentName} won by checkmate`,
          'Checkmate'
        );
      }
      return true;
    }
    const reason = c.isStalemate()
      ? 'Stalemate'
      : c.isThreefoldRepetition()
      ? 'Threefold repetition'
      : c.isInsufficientMaterial()
      ? 'Insufficient material'
      : '50-move draw';
    finalizeMatch('draw', `Draw (${reason})`, reason);
    return true;
  }, [subMode, myColor, opponentName, finalizeMatch]);

  const applyMoveInternal = useCallback(
    (from: string, to: string, promotion?: PieceType, isRemote = false): boolean => {
      if (gameOver) return false;
      const c = chessRef.current;
      const mover = c.turn();
      let move: Move | null = null;
      try {
        move = c.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!move) return false;

      if (move.flags.includes('k') || move.flags.includes('q')) soundEngine.play('castle');
      else if (move.promotion) soundEngine.play('promote');
      else if (c.inCheck()) soundEngine.play('check');
      else if (move.captured) soundEngine.play('capture');
      else soundEngine.play('move');

      setFen(c.fen());
      setHistory(c.history({ verbose: true }));
      setLastMove({ from: move.from, to: move.to });
      setSentDrawOffer(false);
      setIncomingDrawOffer(false);

      if (!matchStarted) setMatchStarted(true);

      if (!isRemote) {
        clock.applyIncrement(mover);
        if (subMode === 'online' && transportRef.current) {
          const snap = clock.getSnapshot();
          transportRef.current.send({
            type: 'move',
            from: move.from,
            to: move.to,
            promotion: move.promotion as PieceType | undefined,
            fen: c.fen(),
            whiteMs: snap.whiteMs,
            blackMs: snap.blackMs,
          });
        }
        if (subMode === 'local' && autoFlipLocal) {
          setOrientation(c.turn());
        }
      }

      checkGameEnd();
      return true;
    },
    [gameOver, matchStarted, clock, subMode, autoFlipLocal, checkGameEnd]
  );

  // Execute queued premove immediately when turn switches to local player
  useEffect(() => {
    if (!premove || gameOver) return;
    if (subMode === 'online' && turn === myColor && connStatus === 'connected') {
      const ok = applyMoveInternal(premove.from, premove.to, premove.promotion, false);
      setPremove(null);
      if (!ok) {
        // Silently cancel illegal premove
      }
    }
  }, [turn, premove, gameOver, subMode, myColor, connStatus, applyMoveInternal]);

  // 30-second reconnect grace timer
  useEffect(() => {
    if (connStatus !== 'reconnecting') {
      setReconnectSeconds(null);
      return;
    }
    setReconnectSeconds(30);
    const id = window.setInterval(() => {
      setReconnectSeconds((prev) => {
        if (prev === null || prev <= 1) {
          window.clearInterval(id);
          setConnStatus('disconnected');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [connStatus]);

  const handleIncomingMessage = useCallback(
    (msg: MultiplayerMessage) => {
      switch (msg.type) {
        case 'hello': {
          setOpponentName(msg.name || 'Opponent');
          setOpponentFriendCode(msg.friendCode || null);
          setAddedOpponentFriend(false);
          if (msg.timeControl && msg.hostColor) {
            const guestColor: PieceColor = msg.hostColor === 'w' ? 'b' : 'w';
            setSelectedTc(msg.timeControl);
            resetBoardState(msg.timeControl, guestColor, true);
            if (msg.pgn) {
              try {
                chessRef.current.loadPgn(msg.pgn);
                setFen(chessRef.current.fen());
                setHistory(chessRef.current.history({ verbose: true }));
              } catch {
                // ignore
              }
            }
            if (typeof msg.whiteMs === 'number' && typeof msg.blackMs === 'number') {
              clock.syncClocks(msg.whiteMs, msg.blackMs);
            }
          }
          break;
        }
        case 'move': {
          applyMoveInternal(msg.from, msg.to, msg.promotion, true);
          clock.syncClocks(msg.whiteMs, msg.blackMs);
          break;
        }
        case 'draw_offer':
          setIncomingDrawOffer(true);
          break;
        case 'draw_accept':
          finalizeMatch('draw', 'Draw by agreement', 'Agreement');
          break;
        case 'draw_decline':
          setSentDrawOffer(false);
          break;
        case 'resign':
          finalizeMatch('win', `${opponentName} resigned`, 'Resignation');
          break;
        case 'rematch_offer':
          setIncomingRematch(true);
          break;
        case 'rematch_accept':
          resetBoardState(selectedTc, myColor === 'w' ? 'b' : 'w', true);
          break;
        case 'quick_chat':
          setChatLog((prev) => [...prev.slice(-14), { sender: msg.sender, text: msg.text }]);
          break;
      }
    },
    [applyMoveInternal, clock, finalizeMatch, myColor, opponentName, resetBoardState, selectedTc]
  );

  const startHostRoom = useCallback(
    async (
      customCode?: string,
      customTc?: TimeControl,
      customColor?: PieceColor,
      prefillFriend?: { code?: string; name?: string }
    ) => {
      const code = (customCode || generateRoomCode()).toUpperCase();
      const tc = customTc ?? selectedTc;
      const color = customColor ?? preferredColor;

      setSubMode('online');
      setSelectedTc(tc);
      setRoomCode(code);
      setRoomError(null);
      if (prefillFriend?.name) setOpponentName(prefillFriend.name);
      if (prefillFriend?.code) setOpponentFriendCode(prefillFriend.code);

      resetBoardState(tc, color, false);

      const transport = new PeerJSMultiplayerTransport();
      transportRef.current?.disconnect();
      transportRef.current = transport;

      try {
        await transport.createRoom(
          code,
          (msg) => {
            if (msg.type === 'hello') {
              setOpponentName(msg.name || 'Opponent');
              setOpponentFriendCode(msg.friendCode || null);
              setMatchStarted(true);
              const snap = clock.getSnapshot();
              transport.send({
                type: 'hello',
                name: store.profile.displayName,
                friendCode: store.profile.friendCode,
                hostColor: color,
                timeControl: tc,
                pgn: chessRef.current.pgn(),
                whiteMs: snap.whiteMs,
                blackMs: snap.blackMs,
              });
            } else {
              handleIncomingMessage(msg);
            }
          },
          setConnStatus
        );
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Failed to create room');
      }
    },
    [selectedTc, preferredColor, resetBoardState, clock, store.profile.displayName, store.profile.friendCode, handleIncomingMessage]
  );

  const joinExistingRoom = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return;
      setSubMode('online');
      setRoomCode(code);
      setRoomError(null);

      const transport = new PeerJSMultiplayerTransport();
      transportRef.current?.disconnect();
      transportRef.current = transport;

      try {
        await transport.joinRoom(code, handleIncomingMessage, setConnStatus);
        transport.send({
          type: 'hello',
          name: store.profile.displayName,
          friendCode: store.profile.friendCode,
        });
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Could not join room');
      }
    },
    [handleIncomingMessage, store.profile.displayName, store.profile.friendCode]
  );

  // Auto-handle incoming URL ?room=XXXXXX or friend challenge host
  useEffect(() => {
    if (initialRoomCode) {
      setJoinCodeInput(initialRoomCode);
      joinExistingRoom(initialRoomCode);
      onClearInitialRoom?.();
    } else if (initialHostRoom) {
      startHostRoom(initialHostRoom.roomCode, initialHostRoom.timeControl, initialHostRoom.hostColor, {
        code: initialHostRoom.friendCode,
        name: initialHostRoom.friendName,
      });
      onClearInitialRoom?.();
    } else {
      // Restore active 1v1 session after accidental page reload
      try {
        const raw = sessionStorage.getItem('chess_coach_active_1v1');
        if (raw) {
          const saved = JSON.parse(raw) as {
            subMode: 'local' | 'online';
            pgn: string;
            tcId: string;
            myColor: PieceColor;
            whiteMs: number;
            blackMs: number;
            opponentName?: string;
            roomCode?: string;
          };
          if (saved.pgn) {
            const restored = new Chess();
            restored.loadPgn(saved.pgn);
            const tc = TIME_CONTROLS.find((t) => t.id === saved.tcId) ?? TIME_CONTROLS[5];
            chessRef.current = restored;
            setSubMode(saved.subMode);
            setSelectedTc(tc);
            setMyColor(saved.myColor);
            setOrientation(saved.myColor);
            setFen(restored.fen());
            const hist = restored.history({ verbose: true });
            setHistory(hist);
            const last = hist[hist.length - 1];
            setLastMove(last ? { from: last.from, to: last.to } : null);
            setMatchStarted(hist.length > 0);
            if (saved.opponentName) setOpponentName(saved.opponentName);
            if (saved.roomCode) setRoomCode(saved.roomCode);
            clock.syncClocks(saved.whiteMs, saved.blackMs);
          }
        }
      } catch {
        // ignore invalid session snapshot
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode, initialHostRoom]);

  // Save active 1v1 session snapshot on every move; clear when game ends
  useEffect(() => {
    try {
      if (gameOver || history.length === 0) {
        sessionStorage.removeItem('chess_coach_active_1v1');
        return;
      }
      const snap = clock.getSnapshot();
      sessionStorage.setItem(
        'chess_coach_active_1v1',
        JSON.stringify({
          subMode,
          pgn: chessRef.current.pgn(),
          tcId: selectedTc.id,
          myColor,
          whiteMs: snap.whiteMs,
          blackMs: snap.blackMs,
          opponentName,
          roomCode,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [fen, history.length, gameOver, subMode, selectedTc.id, myColor, opponentName, roomCode, clock]);

  // Cleanup WebRTC on unmount
  useEffect(() => {
    return () => {
      transportRef.current?.disconnect();
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
    };
  }, []);

  // Keyboard shortcut F to flip board
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'f') {
        setOrientation((o) => (o === 'w' ? 'b' : 'w'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleResignClick = () => {
    if (gameOver) return;
    if (!confirmResign) {
      setConfirmResign(true);
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
      resignTimerRef.current = window.setTimeout(() => setConfirmResign(false), 3000);
      return;
    }
    if (subMode === 'online') {
      transportRef.current?.send({ type: 'resign' });
      finalizeMatch('loss', 'You resigned', 'Resignation');
    } else {
      const loser = turn;
      const winner = loser === 'w' ? 'Black' : 'White';
      finalizeMatch(loser === 'w' ? 'loss' : 'win', `${winner} wins by resignation`, 'Resignation');
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const inviteUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    : '';

  const isAlreadyFriend = opponentFriendCode
    ? store.friends.some((f) => f.friendCode.toUpperCase() === opponentFriendCode.toUpperCase())
    : false;

  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const topName =
    subMode === 'local'
      ? topColor === 'w'
        ? 'White (Local)'
        : 'Black (Local)'
      : topColor === myColor
      ? store.profile.displayName
      : opponentName;
  const bottomName =
    subMode === 'local'
      ? bottomColor === 'w'
        ? 'White (Local)'
        : 'Black (Local)'
      : bottomColor === myColor
      ? store.profile.displayName
      : opponentName;

  const isUntimed = selectedTc.initialMs <= 0;

  return (
    <div className="h-full w-full max-w-[1280px] mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
      {/* Center Board Column — STRICTLY ZERO EvalBar, ZERO Coach Overlays */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full max-w-[600px] flex flex-col gap-2">
          {/* Top Player Bar */}
          <div className="flex items-center justify-between px-3 py-2 rounded-[6px] bg-[#1A1816] border border-[#2B2723]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-[4px] bg-[#24201C] border border-[#2B2723] flex items-center justify-center text-xs font-semibold text-[#A39A8E]">
                {topColor === 'w' ? 'W' : 'B'}
              </div>
              <div className="truncate">
                <div className="text-sm font-medium text-[#EFEAE0] truncate">{topName}</div>
                <div className="text-[11px] text-[#A39A8E]">
                  {subMode === 'online' ? 'Fair-Play 1v1' : 'Pass & Play'}
                </div>
              </div>
            </div>
            {!isUntimed && (
              <div
                className={`px-3 py-1 rounded-[4px] font-mono-tabular text-base font-semibold border ${
                  turn === topColor && matchStarted && !gameOver
                    ? 'bg-[#121110] text-[#EFEAE0] border-[#C89B54]/70'
                    : 'bg-[#121110] text-[#A39A8E] border-[#2B2723]'
                }`}
              >
                {formatClockMs(topColor === 'w' ? clock.whiteMs : clock.blackMs)}
              </div>
            )}
          </div>

          {/* Connection Reconnecting Grace Banner */}
          {subMode === 'online' && connStatus === 'reconnecting' && (
            <div className="px-3 py-2 rounded-[6px] bg-[#1A1816] border border-[#C89B54]/60 text-xs text-[#C89B54] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <WifiOff className="w-3.5 h-3.5" />
                Connection interrupted — Reconnecting...
              </span>
              <span className="font-mono-tabular font-semibold">{reconnectSeconds ?? 30}s</span>
            </div>
          )}

          {/* Pure Fair-Play Board (no moveBadge, no arrows, no dangerSquares, no hintSquare) */}
          <Chessboard
            fen={fen}
            orientation={orientation}
            themeId={store.profile.boardTheme}
            interactive={!gameOver && (subMode === 'local' || connStatus === 'connected')}
            allowedColors={subMode === 'local' ? ['w', 'b'] : [myColor]}
            autoQueen={store.profile.autoQueen}
            lastMove={lastMove}
            allowPremove={subMode === 'online'}
            premove={premove}
            onPremoveChange={setPremove}
            onMove={(from, to, promo) => applyMoveInternal(from, to, promo, false)}
          />

          {/* Bottom Player Bar */}
          <div className="flex items-center justify-between px-3 py-2 rounded-[6px] bg-[#1A1816] border border-[#2B2723]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-[4px] bg-[#24201C] border border-[#2B2723] flex items-center justify-center text-xs font-semibold text-[#EFEAE0]">
                {bottomColor === 'w' ? 'W' : 'B'}
              </div>
              <div className="truncate">
                <div className="text-sm font-medium text-[#EFEAE0] truncate">{bottomName}</div>
                <div className="text-[11px] text-[#A39A8E]">
                  {turn === bottomColor && !gameOver ? 'Your turn' : 'Waiting'}
                </div>
              </div>
            </div>
            {!isUntimed && (
              <div
                className={`px-3 py-1 rounded-[4px] font-mono-tabular text-base font-semibold border ${
                  turn === bottomColor && matchStarted && !gameOver
                    ? 'bg-[#121110] text-[#EFEAE0] border-[#C89B54]/70'
                    : 'bg-[#121110] text-[#A39A8E] border-[#2B2723]'
                }`}
              >
                {formatClockMs(bottomColor === 'w' ? clock.whiteMs : clock.blackMs)}
              </div>
            )}
          </div>

          {/* Post-Game Summary Bar */}
          {gameOver && (
            <div className="p-3 rounded-[6px] bg-[#1A1816] border border-[#2B2723] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-[#EFEAE0]">{gameOver.headline}</div>
                <div className="text-xs text-[#A39A8E]">{gameOver.termination}</div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {subMode === 'online' && opponentFriendCode && !isAlreadyFriend && !addedOpponentFriend && (
                  <button
                    type="button"
                    onClick={() => {
                      addFriend(opponentFriendCode, opponentName);
                      setAddedOpponentFriend(true);
                    }}
                    className="px-2.5 py-1.5 rounded-[4px] text-xs font-medium bg-[#24201C] hover:bg-[#2E2924] text-[#EFEAE0] border border-[#2B2723] flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#C89B54]" />
                    Add {opponentName} as Friend
                  </button>
                )}
                {gameOver.savedGame && (
                  <button
                    type="button"
                    onClick={() => onReviewGame(gameOver.savedGame!)}
                    className="px-3 py-1.5 rounded-[4px] text-xs font-semibold bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] flex items-center gap-1.5 cursor-pointer"
                  >
                    <SearchCheck className="w-3.5 h-3.5" />
                    Review This 1v1 Game
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (subMode === 'online') {
                      transportRef.current?.send({ type: 'rematch_offer' });
                    } else {
                      resetBoardState(selectedTc, 'w', false);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-[4px] text-xs font-medium bg-[#24201C] hover:bg-[#2E2924] text-[#EFEAE0] border border-[#2B2723] flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Rematch
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Control Panel (~360px) */}
      <aside
        aria-label="1v1 Match controls"
        className="w-full bg-[#161412] border border-[#2B2723] rounded-[6px] flex flex-col overflow-hidden"
      >
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 border-b border-[#2B2723]">
          <button
            type="button"
            onClick={() => {
              transportRef.current?.disconnect();
              setConnStatus('idle');
              setSubMode('local');
              resetBoardState(selectedTc, 'w', false);
            }}
            className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-r border-[#2B2723] cursor-pointer ${
              subMode === 'local'
                ? 'bg-[#24201C] text-[#EFEAE0]'
                : 'text-[#A39A8E] hover:text-[#EFEAE0]'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#C89B54]" />
            Local Pass &amp; Play
          </button>
          <button
            type="button"
            onClick={() => setSubMode('online')}
            className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              subMode === 'online'
                ? 'bg-[#24201C] text-[#EFEAE0]'
                : 'text-[#A39A8E] hover:text-[#EFEAE0]'
            }`}
          >
            <Wifi className="w-3.5 h-3.5 text-[#C89B54]" />
            Online 1v1
          </button>
        </div>

        {/* Fair Play Notice */}
        <div className="px-3 py-2 bg-[#141210] border-b border-[#2B2723] flex items-center justify-between text-[11px] text-[#A39A8E]">
          <span>Pure 1v1 Mode — Engine &amp; coach aids disabled</span>
          <span className="text-[#C89B54] font-medium">Free</span>
        </div>

        {/* Setup / Room Controls */}
        <div className="p-3 border-b border-[#2B2723] space-y-3">
          {/* Time Control Grid */}
          <div>
            <div className="text-[11px] font-medium text-[#A39A8E] uppercase tracking-wider mb-1.5">
              Time Control
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  disabled={subMode === 'online' && connStatus === 'connected'}
                  onClick={() => {
                    setSelectedTc(tc);
                    if (!matchStarted) clock.resetClocks(tc);
                  }}
                  className={`py-1.5 rounded-[4px] text-xs font-mono-tabular font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                    selectedTc.id === tc.id
                      ? 'bg-[#C89B54]/15 text-[#C89B54] border-[#C89B54]/60'
                      : 'bg-[#121110] text-[#A39A8E] border-[#2B2723] hover:text-[#EFEAE0]'
                  }`}
                >
                  {tc.label}
                </button>
              ))}
            </div>
          </div>

          {subMode === 'local' ? (
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-[#EFEAE0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFlipLocal}
                  onChange={(e) => setAutoFlipLocal(e.target.checked)}
                  className="accent-[#C89B54]"
                />
                Auto-flip board after move
              </label>
              <button
                type="button"
                onClick={() => resetBoardState(selectedTc, 'w', false)}
                className="px-2.5 py-1 rounded-[4px] text-xs font-medium bg-[#24201C] hover:bg-[#2E2924] text-[#EFEAE0] border border-[#2B2723] cursor-pointer"
              >
                New Local Game
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {connStatus === 'idle' || connStatus === 'disconnected' ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#A39A8E]">Play as:</span>
                    {(['w', 'b'] as PieceColor[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPreferredColor(c)}
                        className={`px-2.5 py-1 rounded-[4px] text-xs font-medium border cursor-pointer ${
                          preferredColor === c
                            ? 'bg-[#C89B54]/15 text-[#C89B54] border-[#C89B54]/60'
                            : 'bg-[#121110] text-[#A39A8E] border-[#2B2723]'
                        }`}
                      >
                        {c === 'w' ? 'White' : 'Black'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => startHostRoom()}
                      className="ml-auto px-3 py-1.5 rounded-[4px] text-xs font-semibold bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] cursor-pointer"
                    >
                      Create Room
                    </button>
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter 6-char room code"
                      maxLength={8}
                      className="flex-1 px-2.5 py-1.5 rounded-[4px] bg-[#121110] border border-[#2B2723] text-xs font-mono-tabular text-[#EFEAE0] placeholder-[#756D63] focus:outline-none focus:border-[#C89B54]"
                    />
                    <button
                      type="button"
                      onClick={() => joinExistingRoom(joinCodeInput)}
                      className="px-3 py-1.5 rounded-[4px] text-xs font-medium bg-[#24201C] hover:bg-[#2E2924] text-[#EFEAE0] border border-[#2B2723] cursor-pointer"
                    >
                      Join
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-2.5 rounded-[4px] bg-[#121110] border border-[#2B2723] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          connStatus === 'connected'
                            ? 'bg-[#6F9E72]'
                            : connStatus === 'waiting' || connStatus === 'connecting'
                            ? 'bg-[#C89B54]'
                            : 'bg-[#B54B3C]'
                        }`}
                      />
                      <span className="text-xs font-medium text-[#EFEAE0] capitalize">
                        {connStatus === 'waiting' ? 'Waiting for opponent' : connStatus}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#C89B54]">
                      {roomCode}
                    </span>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText('code', roomCode)}
                      className="flex-1 py-1.5 rounded-[4px] text-xs bg-[#1A1816] hover:bg-[#24201C] border border-[#2B2723] text-[#EFEAE0] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'code' ? <Check className="w-3.5 h-3.5 text-[#6F9E72]" /> : <Copy className="w-3.5 h-3.5 text-[#C89B54]" />}
                      {copiedKey === 'code' ? 'Copied' : 'Copy Code'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText('link', inviteUrl)}
                      className="flex-1 py-1.5 rounded-[4px] text-xs bg-[#1A1816] hover:bg-[#24201C] border border-[#2B2723] text-[#EFEAE0] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'link' ? <Check className="w-3.5 h-3.5 text-[#6F9E72]" /> : <Copy className="w-3.5 h-3.5 text-[#C89B54]" />}
                      {copiedKey === 'link' ? 'Copied Link' : 'Copy Invite Link'}
                    </button>
                  </div>
                </div>
              )}

              {roomError && <div className="text-xs text-[#B54B3C]">{roomError}</div>}
            </div>
          )}
        </div>

        {/* Incoming Draw or Rematch Offer */}
        {incomingDrawOffer && !gameOver && (
          <div className="px-3 py-2 bg-[#24201C] border-b border-[#2B2723] flex items-center justify-between text-xs">
            <span className="text-[#EFEAE0]">{opponentName} offered a draw</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  transportRef.current?.send({ type: 'draw_accept' });
                  finalizeMatch('draw', 'Draw by agreement', 'Agreement');
                }}
                className="px-2 py-1 rounded-[4px] bg-[#C89B54] text-[#121110] font-semibold cursor-pointer"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => {
                  transportRef.current?.send({ type: 'draw_decline' });
                  setIncomingDrawOffer(false);
                }}
                className="px-2 py-1 rounded-[4px] bg-[#121110] text-[#A39A8E] border border-[#2B2723] cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {incomingRematch && (
          <div className="px-3 py-2 bg-[#24201C] border-b border-[#2B2723] flex items-center justify-between text-xs">
            <span className="text-[#EFEAE0]">{opponentName} wants a rematch</span>
            <button
              type="button"
              onClick={() => {
                transportRef.current?.send({ type: 'rematch_accept' });
                resetBoardState(selectedTc, myColor === 'w' ? 'b' : 'w', true);
              }}
              className="px-2.5 py-1 rounded-[4px] bg-[#C89B54] text-[#121110] font-semibold cursor-pointer"
            >
              Accept Rematch
            </button>
          </div>
        )}

        {/* Move List */}
        <div className="p-3 flex-1 min-h-[160px] max-h-[240px] overflow-y-auto border-b border-[#2B2723]">
          <div className="text-[11px] font-medium text-[#A39A8E] uppercase tracking-wider mb-1.5">
            Moves
          </div>
          {history.length === 0 ? (
            <div className="text-xs text-[#756D63]">No moves played yet.</div>
          ) : (
            <div className="grid grid-cols-[32px_1fr_1fr] gap-y-1 text-xs font-mono-tabular">
              {Array.from({ length: Math.ceil(history.length / 2) }).map((_, i) => (
                <React.Fragment key={i}>
                  <span className="text-[#756D63]">{i + 1}.</span>
                  <span className="text-[#EFEAE0]">{history[i * 2]?.san ?? ''}</span>
                  <span className="text-[#A39A8E]">{history[i * 2 + 1]?.san ?? ''}</span>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {/* Preset Quick Messages (Online 1v1) */}
        {subMode === 'online' && connStatus === 'connected' && (
          <div className="p-3 border-b border-[#2B2723] space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] text-[#A39A8E] uppercase tracking-wider">
              <MessageSquare className="w-3 h-3 text-[#C89B54]" />
              Quick Chat
            </div>
            {chatLog.length > 0 && (
              <div className="max-h-20 overflow-y-auto space-y-1 text-xs">
                {chatLog.map((c, idx) => (
                  <div key={idx} className="text-[#EFEAE0]/90">
                    <span className="text-[#A39A8E] font-medium">{c.sender}: </span>
                    {c.text}
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_MESSAGES.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => {
                    transportRef.current?.send({
                      type: 'quick_chat',
                      text,
                      sender: store.profile.displayName,
                    });
                    setChatLog((prev) => [
                      ...prev.slice(-14),
                      { sender: store.profile.displayName, text },
                    ]);
                  }}
                  className="px-2 py-1 rounded-[4px] text-[11px] bg-[#121110] hover:bg-[#24201C] border border-[#2B2723] text-[#EFEAE0]/85 cursor-pointer"
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Match Actions Footer */}
        <div className="p-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            className="py-2 rounded-[4px] text-xs font-medium bg-[#121110] hover:bg-[#24201C] border border-[#2B2723] text-[#EFEAE0] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FlipVertical className="w-3.5 h-3.5" />
            Flip
          </button>
          <button
            type="button"
            disabled={Boolean(gameOver) || sentDrawOffer}
            onClick={() => {
              if (subMode === 'online') {
                transportRef.current?.send({ type: 'draw_offer' });
                setSentDrawOffer(true);
              } else {
                finalizeMatch('draw', 'Draw by agreement', 'Agreement');
              }
            }}
            className="py-2 rounded-[4px] text-xs font-medium bg-[#121110] hover:bg-[#24201C] border border-[#2B2723] text-[#EFEAE0] flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Handshake className="w-3.5 h-3.5" />
            {sentDrawOffer ? 'Offered' : 'Draw'}
          </button>
          <button
            type="button"
            disabled={Boolean(gameOver)}
            onClick={handleResignClick}
            className={`py-2 rounded-[4px] text-xs font-medium border flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer ${
              confirmResign
                ? 'bg-[#B54B3C] text-[#EFEAE0] border-[#B54B3C]'
                : 'bg-[#121110] hover:bg-[#24201C] border-[#2B2723] text-[#E08A7E]'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            {confirmResign ? 'Confirm?' : 'Resign'}
          </button>
        </div>
      </aside>
    </div>
  );
};

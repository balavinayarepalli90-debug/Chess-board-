import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { Chess, Square } from 'chess.js';
import { BoardArrow, BoardThemeId, MoveGrade, PieceColor, PieceType } from '../../types/chess';
import { BOARD_THEMES, GRADE_META } from '../../config/themes';
import { StauntonPiece } from '../pieces/StauntonPieces';
import { soundEngine } from '../../audio/sound';

export interface PremoveSpec {
  from: string;
  to: string;
  promotion?: PieceType;
}

interface ChessboardProps {
  fen: string;
  orientation?: PieceColor;
  themeId: BoardThemeId;
  interactive?: boolean;
  /** Which side(s) the local user is allowed to move */
  allowedColors?: PieceColor[];
  autoQueen?: boolean;
  lastMove?: { from: string; to: string } | null;
  moveBadge?: { square: string; grade: MoveGrade } | null;
  arrows?: BoardArrow[];
  dangerSquares?: string[];
  hangingEnemySquares?: string[];
  hintSquare?: string | null;
  allowPremove?: boolean;
  premove?: PremoveSpec | null;
  onPremoveChange?: (premove: PremoveSpec | null) => void;
  onMove: (from: string, to: string, promotion?: PieceType) => boolean | void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToCoords(square: string, orientation: PieceColor): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
}

export const Chessboard: React.FC<ChessboardProps> = ({
  fen,
  orientation = 'w',
  themeId,
  interactive = true,
  allowedColors = ['w', 'b'],
  autoQueen = false,
  lastMove = null,
  moveBadge = null,
  arrows = [],
  dangerSquares = [],
  hangingEnemySquares = [],
  hintSquare = null,
  allowPremove = false,
  premove = null,
  onPremoveChange,
  onMove,
}) => {
  const theme = BOARD_THEMES[themeId] ?? BOARD_THEMES.emerald;
  const boardRef = useRef<HTMLDivElement>(null);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [draggingFrom, setDraggingFrom] = useState<string | null>(null);
  const touchMoved = useRef(false);
  const [touchDrag, setTouchDrag] = useState<{
    from: string;
    piece: { color: PieceColor; type: PieceType };
    x: number;
    y: number;
  } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);

  // Right-click tactical annotations
  const [userHighlights, setUserHighlights] = useState<string[]>([]);
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const rightDragStartRef = useRef<string | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const turn = chess.turn();
  const inCheck = chess.inCheck();

  // Clear selection when FEN changes
  useEffect(() => {
    setSelectedSquare(null);
    setDraggingFrom(null);
    setTouchDrag(null);
    setPendingPromotion(null);
  }, [fen]);

  // Escape cancels selection or promotion picker
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedSquare(null);
        setPendingPromotion(null);
        setTouchDrag(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  const kingInCheckSquare = useMemo(() => {
    if (!inCheck) return null;
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [chess, inCheck, turn]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare) return new Map<string, boolean>();
    const piece = chess.get(selectedSquare as Square);
    if (!piece) return new Map<string, boolean>();

    const map = new Map<string, boolean>();
    if (piece.color === turn && allowedColors.includes(turn)) {
      const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
      for (const m of moves) {
        map.set(m.to, Boolean(m.captured || m.flags.includes('e')));
      }
    }
    return map;
  }, [chess, selectedSquare, turn, allowedColors]);

  const isPromotionMove = useCallback(
    (from: string, to: string): boolean => {
      const piece = chess.get(from as Square);
      if (!piece || piece.type !== 'p') return false;
      const targetRank = to[1];
      return (piece.color === 'w' && targetRank === '8') || (piece.color === 'b' && targetRank === '1');
    },
    [chess]
  );

  const clearUserDrawings = useCallback(() => {
    setUserHighlights([]);
    setUserArrows([]);
  }, []);

  const attemptMove = useCallback(
    (from: string, to: string) => {
      if (!interactive || from === to) return;
      soundEngine.unlock();

      const piece = chess.get(from as Square);
      if (!piece) return;

      // Queue premove if it's opponent's turn and user owns the piece
      if (piece.color !== turn) {
        if (allowPremove && allowedColors.includes(piece.color) && onPremoveChange) {
          onPremoveChange({
            from,
            to,
            promotion: isPromotionMove(from, to) ? 'q' : undefined,
          });
          setSelectedSquare(null);
        }
        return;
      }

      if (!allowedColors.includes(turn)) return;

      const moves = chess.moves({ square: from as Square, verbose: true });
      const matching = moves.filter((m) => m.to === to);
      if (matching.length === 0) return;

      if (isPromotionMove(from, to)) {
        if (autoQueen) {
          onMove(from, to, 'q');
          setSelectedSquare(null);
        } else {
          setPendingPromotion({ from, to, color: piece.color });
          setSelectedSquare(null);
        }
        return;
      }

      onMove(from, to);
      setSelectedSquare(null);
    },
    [interactive, chess, turn, allowPremove, allowedColors, onPremoveChange, isPromotionMove, autoQueen, onMove]
  );

  const handleSquareClick = (sq: string) => {
    clearUserDrawings();
    if (!interactive) return;
    soundEngine.unlock();

    if (pendingPromotion) {
      setPendingPromotion(null);
      return;
    }

    const piece = chess.get(sq as Square);

    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }
      const selectedPiece = chess.get(selectedSquare as Square);
      // If clicking another own piece on own turn, switch selection
      if (piece && selectedPiece && piece.color === selectedPiece.color && piece.color === turn && allowedColors.includes(turn)) {
        setSelectedSquare(sq);
        return;
      }
      // Attempt move or premove
      attemptMove(selectedSquare, sq);
      return;
    }

    if (piece && allowedColors.includes(piece.color)) {
      if (piece.color === turn || allowPremove) {
        setSelectedSquare(sq);
      }
    }
  };

  const handleDragStart = (e: React.DragEvent, sq: string) => {
    clearUserDrawings();
    if (!interactive) {
      e.preventDefault();
      return;
    }
    soundEngine.unlock();
    const piece = chess.get(sq as Square);
    if (!piece || !allowedColors.includes(piece.color)) {
      e.preventDefault();
      return;
    }
    if (piece.color !== turn && !allowPremove) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', sq);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingFrom(sq);
    setSelectedSquare(sq);
  };

  const handleDrop = (e: React.DragEvent, targetSq: string) => {
    e.preventDefault();
    const fromSq = e.dataTransfer.getData('text/plain') || draggingFrom;
    setDraggingFrom(null);
    if (fromSq && fromSq !== targetSq) {
      attemptMove(fromSq, targetSq);
    }
  };

  const handleRightMouseDown = (e: React.MouseEvent, sq: string) => {
    if (e.button !== 2) return;
    e.preventDefault();
    // Right-click cancels any queued premove
    if (premove && onPremoveChange) {
      onPremoveChange(null);
    }
    rightDragStartRef.current = sq;
  };

  const handleRightMouseUp = (e: React.MouseEvent, sq: string) => {
    if (e.button !== 2) return;
    e.preventDefault();
    const startSq = rightDragStartRef.current;
    rightDragStartRef.current = null;
    if (!startSq) return;

    if (startSq === sq) {
      setUserHighlights((prev) =>
        prev.includes(sq) ? prev.filter((s) => s !== sq) : [...prev, sq]
      );
    } else {
      setUserArrows((prev) => {
        const exists = prev.some((a) => a.from === startSq && a.to === sq);
        if (exists) return prev.filter((a) => !(a.from === startSq && a.to === sq));
        return [...prev, { from: startSq, to: sq, color: 'rgba(245, 158, 11, 0.85)' }];
      });
    }
  };

  const handleTouchPointerDown = (e: React.PointerEvent, sq: string) => {
    touchMoved.current = false;
    if (e.pointerType !== 'touch' || !interactive) return;
    soundEngine.unlock();
    const piece = chess.get(sq as Square);
    if (!piece || !allowedColors.includes(piece.color)) return;
    if (piece.color !== turn && !allowPremove) return;

    clearUserDrawings();
    // A stationary tap will trigger onClick. Selecting here as well immediately
    // deselects the piece when the synthetic click arrives on a phone.
    setTouchDrag({
      from: sq,
      piece: { color: piece.color, type: piece.type },
      x: e.clientX,
      y: e.clientY,
    });
  };

  const handleTouchPointerMove = (e: React.PointerEvent) => {
    if (!touchDrag || e.pointerType !== 'touch') return;
    if (!touchMoved.current) {
      if (Math.hypot(e.clientX - touchDrag.x, e.clientY - touchDrag.y) < 6) return;
      touchMoved.current = true;
      setSelectedSquare(touchDrag.from);
    }
    setTouchDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
  };

  const handleTouchPointerUp = (e: React.PointerEvent) => {
    if (!touchDrag || e.pointerType !== 'touch') return;
    const fromSq = touchDrag.from;
    setTouchDrag(null);
    if (!touchMoved.current) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = el?.closest('[data-square]') as HTMLElement | null;
    const targetSq = sqEl?.dataset.square;
    if (targetSq && targetSq !== fromSq) {
      attemptMove(fromSq, targetSq);
    }
  };

  const rows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const boardMatrix = chess.board();

  const allArrows = [...arrows, ...userArrows];

  return (
    <div
      ref={boardRef}
      role="grid"
      aria-label="Interactive chessboard"
      onContextMenu={(e) => e.preventDefault()}
      onPointerMove={handleTouchPointerMove}
      onPointerUp={handleTouchPointerUp}
      onPointerCancel={() => setTouchDrag(null)}
      style={{ touchAction: 'none' }}
      className="relative w-full aspect-square select-none touch-none rounded-md overflow-hidden border border-[#26323F]"
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {rows.map((r, visualRow) =>
          cols.map((c, visualCol) => {
            const sq = `${FILES[c]}${RANKS[r]}`;
            const isLight = (r + c) % 2 === 0;
            const piece = boardMatrix[r][c];
            const isLastMove = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isSelected = selectedSquare === sq;
            const isLegal = legalTargets.has(sq);
            const isCapture = legalTargets.get(sq) === true;
            const isCheckSq = kingInCheckSquare === sq;
            const isDanger = dangerSquares.includes(sq);
            const isHangingEnemy = hangingEnemySquares.includes(sq);
            const isHint = hintSquare === sq;
            const isUserHighlighted = userHighlights.includes(sq);
            const isPremoveSq = premove && (premove.from === sq || premove.to === sq);

            let bg = isLight ? theme.light : theme.dark;
            if (isLastMove) bg = isLight ? theme.lastMoveLight : theme.lastMoveDark;

            const badge = moveBadge && moveBadge.square === sq ? GRADE_META[moveBadge.grade] : null;

            return (
              <div
                key={sq}
                role="gridcell"
                aria-label={
                  piece
                    ? `Square ${sq}, ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}`
                    : `Square ${sq}`
                }
                data-square={sq}
                style={{ backgroundColor: bg }}
                onClick={() => { if (!touchMoved.current) handleSquareClick(sq); }}
                onPointerDown={(e) => handleTouchPointerDown(e, sq)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, sq)}
                onMouseDown={(e) => handleRightMouseDown(e, sq)}
                onMouseUp={(e) => handleRightMouseUp(e, sq)}
                className={`relative flex items-center justify-center cursor-pointer ${
                  isDanger ? 'danger-ring' : ''
                }`}
              >
                {/* Selected square tint */}
                {isSelected && (
                  <div className="absolute inset-0 bg-[#4ADE80]/35 pointer-events-none" />
                )}

                {/* Hint piece square highlight */}
                {isHint && (
                  <div className="absolute inset-0 bg-[#38BDF8]/35 ring-2 ring-inset ring-[#38BDF8] pointer-events-none" />
                )}

                {/* Premove highlight */}
                {isPremoveSq && (
                  <div className="absolute inset-0 bg-[#38BDF8]/30 pointer-events-none" />
                )}

                {/* User right-click square highlight */}
                {isUserHighlighted && (
                  <div className="absolute inset-0 bg-[#F59E0B]/45 pointer-events-none" />
                )}

                {/* Enemy hanging piece subtle glint (Danger Radar Pro aid) */}
                {isHangingEnemy && (
                  <div className="absolute inset-0 ring-2 ring-inset ring-[#4ADE80]/80 pointer-events-none" />
                )}

                {/* King in check */}
                {isCheckSq && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(229,57,53,0.75) 0%, rgba(229,57,53,0.25) 68%, transparent 100%)',
                    }}
                  />
                )}

                {/* Rank coordinate on left column */}
                {visualCol === 0 && (
                  <span
                    className="absolute top-0.5 left-1 text-[10px] font-mono-tabular font-semibold leading-none pointer-events-none"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {RANKS[r]}
                  </span>
                )}

                {/* File coordinate on bottom row */}
                {visualRow === 7 && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[10px] font-mono-tabular font-semibold leading-none pointer-events-none"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {FILES[c]}
                  </span>
                )}

                {/* Legal move dot / capture ring */}
                {isLegal && !isCapture && (
                  <div className="w-[26%] h-[26%] rounded-full bg-[#0F1419]/30 pointer-events-none z-10 transition-transform duration-100" />
                )}
                {isLegal && isCapture && (
                  <div className="absolute inset-[7%] rounded-full border-[3.5px] border-[#0F1419]/30 pointer-events-none z-10" />
                )}

                {/* Piece with smooth slide animation on lastMove.to */}
                {piece && (() => {
                  const isJustMoved = lastMove && lastMove.to === sq && lastMove.from !== sq;
                  let slideStyle: React.CSSProperties | undefined;
                  if (isJustMoved) {
                    const fromCol = FILES.indexOf(lastMove.from[0]);
                    const fromRow = RANKS.indexOf(lastMove.from[1]);
                    const toCol = c;
                    const toRow = r;
                    const dxSquares = orientation === 'w' ? fromCol - toCol : toCol - fromCol;
                    const dySquares = orientation === 'w' ? fromRow - toRow : toRow - fromRow;
                    slideStyle = {
                      ['--slide-x' as string]: `${dxSquares * 113}%`,
                      ['--slide-y' as string]: `${dySquares * 113}%`,
                    };
                  }
                  return (
                    <div
                      key={isJustMoved ? `${lastMove.from}-${lastMove.to}-${piece.type}` : `${sq}-${piece.color}-${piece.type}`}
                      draggable={interactive && allowedColors.includes(piece.color)}
                      onDragStart={(e) => handleDragStart(e, sq)}
                      onDragEnd={() => setDraggingFrom(null)}
                      style={slideStyle}
                      className={`w-[88%] h-[88%] z-10 piece-crisp ${
                        isJustMoved ? 'piece-slide' : ''
                      } ${
                        draggingFrom === sq ? 'opacity-35 scale-95' : 'opacity-100 hover:scale-[1.03]'
                      } transition-transform duration-100`}
                    >
                      <StauntonPiece color={piece.color} type={piece.type} />
                    </div>
                  );
                })()}

                {/* Move classification badge */}
                {badge && (
                  <div
                    className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white border border-[#0F1419] pointer-events-none"
                    style={{ backgroundColor: badge.color }}
                    title={badge.label}
                  >
                    {badge.symbol}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* SVG Arrow Layer (Coach + Manual Right-Click Arrows) */}
      {allArrows.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
        >
          {allArrows.map((arrow, idx) => {
            const start = squareToCoords(arrow.from, orientation);
            const end = squareToCoords(arrow.to, orientation);
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const len = Math.hypot(dx, dy);
            if (len < 0.1) return null;
            const ux = dx / len;
            const uy = dy / len;
            const headLen = 3.2;
            const shaftEndX = end.x - ux * headLen;
            const shaftEndY = end.y - uy * headLen;
            const perpX = -uy;
            const perpY = ux;
            const p1x = end.x;
            const p1y = end.y;
            const p2x = shaftEndX + perpX * 2.1;
            const p2y = shaftEndY + perpY * 2.1;
            const p3x = shaftEndX - perpX * 2.1;
            const p3y = shaftEndY - perpY * 2.1;

            return (
              <g key={`${arrow.from}-${arrow.to}-${idx}`} opacity="0.88">
                <line
                  x1={start.x}
                  y1={start.y}
                  x2={shaftEndX}
                  y2={shaftEndY}
                  stroke={arrow.color}
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
                <polygon points={`${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y}`} fill={arrow.color} />
              </g>
            );
          })}
        </svg>
      )}

      {/* Floating ghost piece during touchscreen drag */}
      {touchDrag && touchMoved.current && (
        <div
          className="fixed z-50 w-14 h-14 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: touchDrag.x, top: touchDrag.y }}
        >
          <StauntonPiece color={touchDrag.piece.color} type={touchDrag.piece.type} />
        </div>
      )}

      {/* Inline Pawn Promotion Picker right on the promotion square */}
      {pendingPromotion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose promotion piece"
          className="absolute inset-0 bg-black/45 z-30 flex items-center justify-center"
          onClick={() => setPendingPromotion(null)}
        >
          <div
            className="bg-[#182028] border border-[#26323F] rounded-lg p-2 flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {(['q', 'r', 'b', 'n'] as PieceType[]).map((pt) => (
              <button
                key={pt}
                type="button"
                aria-label={`Promote to ${pt === 'q' ? 'Queen' : pt === 'r' ? 'Rook' : pt === 'b' ? 'Bishop' : 'Knight'}`}
                onClick={() => {
                  onMove(pendingPromotion.from, pendingPromotion.to, pt);
                  setPendingPromotion(null);
                }}
                className="w-12 h-12 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] p-1.5 transition-colors cursor-pointer"
                title={`Promote to ${pt.toUpperCase()}`}
              >
                <StauntonPiece color={pendingPromotion.color} type={pt} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

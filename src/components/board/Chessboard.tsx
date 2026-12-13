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
  onMove: (from: string, to: string, promotion?: PieceType) => boolean | void | Promise<boolean | void>;
  flushLeft?: boolean;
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

interface ActiveDrag {
  from: string;
  piece: { color: PieceColor; type: PieceType };
  startX: number;
  startY: number;
  x: number;
  y: number;
  hasMoved: boolean;
  pieceSize: number;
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
  flushLeft = false,
}) => {
  // Default to warm linen & roasted walnut when emerald is legacy default
  const resolvedThemeId: BoardThemeId = themeId === 'emerald' ? 'wood' : themeId;
  const theme = BOARD_THEMES[resolvedThemeId] ?? BOARD_THEMES.wood;
  const boardRef = useRef<HTMLDivElement>(null);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const skipNextClickRef = useRef(false);
  const wasSelectedOnPointerDownRef = useRef(false);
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
    setActiveDrag(null);
    setPendingPromotion(null);
  }, [fen]);

  // Escape cancels selection or promotion picker
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedSquare(null);
        setPendingPromotion(null);
        setActiveDrag(null);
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
    if (skipNextClickRef.current) {
      skipNextClickRef.current = false;
      return;
    }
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
        if (wasSelectedOnPointerDownRef.current) {
          setSelectedSquare(null);
        }
        wasSelectedOnPointerDownRef.current = false;
        return;
      }
      wasSelectedOnPointerDownRef.current = false;
      const selectedPiece = chess.get(selectedSquare as Square);
      // If clicking another own piece on own turn, switch selection
      if (
        piece &&
        selectedPiece &&
        piece.color === selectedPiece.color &&
        piece.color === turn &&
        allowedColors.includes(turn)
      ) {
        setSelectedSquare(sq);
        return;
      }
      attemptMove(selectedSquare, sq);
      return;
    }

    wasSelectedOnPointerDownRef.current = false;
    if (piece && allowedColors.includes(piece.color)) {
      if (piece.color === turn || allowPremove) {
        setSelectedSquare(sq);
      }
    }
  };

  // Unified pointer drag-and-drop (works seamlessly for mouse & touch, centers piece under cursor)
  const handlePointerDown = (e: React.PointerEvent, sq: string) => {
    if (e.button === 2) return; // handled by right-click annotations
    if (!interactive) return;
    soundEngine.unlock();
    const piece = chess.get(sq as Square);
    if (!piece || !allowedColors.includes(piece.color)) return;
    if (piece.color !== turn && !allowPremove) return;

    // If a different piece was already selected and user clicks a capturable target, let click handler run
    if (selectedSquare && selectedSquare !== sq && legalTargets.has(sq)) {
      return;
    }

    clearUserDrawings();
    const boardRect = boardRef.current?.getBoundingClientRect();
    const sqSize = boardRect ? boardRect.width / 8 : 64;

    wasSelectedOnPointerDownRef.current = selectedSquare === sq;
    setSelectedSquare(sq);
    setActiveDrag({
      from: sq,
      piece: { color: piece.color, type: piece.type },
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      hasMoved: false,
      pieceSize: sqSize * 0.92,
    });
  };

  useEffect(() => {
    if (!activeDrag) return;

    const onMoveEvt = (e: PointerEvent) => {
      setActiveDrag((prev) => {
        if (!prev) return null;
        const dist = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
        return {
          ...prev,
          x: e.clientX,
          y: e.clientY,
          hasMoved: prev.hasMoved || dist > 5,
        };
      });
    };

    const onUpEvt = (e: PointerEvent) => {
      const current = activeDrag;
      setActiveDrag(null);
      if (current.hasMoved) {
        skipNextClickRef.current = true;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const sqEl = el?.closest('[data-square]') as HTMLElement | null;
        const targetSq = sqEl?.dataset.square;
        if (targetSq && targetSq !== current.from) {
          attemptMove(current.from, targetSq);
        }
      }
    };

    window.addEventListener('pointermove', onMoveEvt);
    window.addEventListener('pointerup', onUpEvt);
    window.addEventListener('pointercancel', () => setActiveDrag(null));
    return () => {
      window.removeEventListener('pointermove', onMoveEvt);
      window.removeEventListener('pointerup', onUpEvt);
    };
  }, [activeDrag, attemptMove]);

  const handleRightMouseDown = (e: React.MouseEvent, sq: string) => {
    if (e.button !== 2) return;
    e.preventDefault();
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
        return [...prev, { from: startSq, to: sq, color: 'rgba(200, 155, 84, 0.85)' }];
      });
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
      style={{
        touchAction: 'none',
        cursor: activeDrag?.hasMoved ? 'grabbing' : undefined,
      }}
      className={`relative w-full aspect-square select-none touch-none overflow-hidden border border-[#2B2723] ${
        flushLeft ? 'rounded-r-[4px]' : 'rounded-[4px]'
      }`}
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
            const isDraggingThis = activeDrag?.hasMoved && activeDrag.from === sq;

            const bg = isLight ? theme.light : theme.dark;
            const badge = moveBadge && moveBadge.square === sq ? GRADE_META[moveBadge.grade] : null;
            const canGrabPiece = Boolean(
              piece &&
                interactive &&
                allowedColors.includes(piece.color) &&
                (piece.color === turn || allowPremove)
            );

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
                onClick={() => handleSquareClick(sq)}
                onPointerDown={(e) => handlePointerDown(e, sq)}
                onMouseDown={(e) => handleRightMouseDown(e, sq)}
                onMouseUp={(e) => handleRightMouseUp(e, sq)}
                className={`relative flex items-center justify-center ${
                  activeDrag?.hasMoved
                    ? 'cursor-grabbing'
                    : canGrabPiece
                    ? 'cursor-grab'
                    : 'cursor-pointer'
                } ${isDanger ? 'danger-ring' : ''}`}
              >
                {/* Last move warm brass tint */}
                {isLastMove && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: 'rgba(200, 155, 84, 0.34)' }}
                  />
                )}

                {/* Selected square slightly stronger brass tint */}
                {isSelected && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: 'rgba(200, 155, 84, 0.50)' }}
                  />
                )}

                {/* Hint piece square highlight */}
                {isHint && (
                  <div className="absolute inset-0 bg-[#C89B54]/35 ring-2 ring-inset ring-[#C89B54] pointer-events-none" />
                )}

                {/* Premove highlight */}
                {isPremoveSq && (
                  <div className="absolute inset-0 bg-[#B54B3C]/28 pointer-events-none" />
                )}

                {/* User right-click square highlight (muted terracotta) */}
                {isUserHighlighted && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: 'rgba(181, 75, 60, 0.44)' }}
                  />
                )}

                {/* Enemy hanging piece subtle glint */}
                {isHangingEnemy && (
                  <div className="absolute inset-0 ring-2 ring-inset ring-[#6F9E72]/80 pointer-events-none" />
                )}

                {/* King in check: soft radial crimson vignette */}
                {isCheckSq && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(181, 75, 60, 0.65) 0%, rgba(181, 75, 60, 0.25) 66%, transparent 100%)',
                    }}
                  />
                )}

                {/* Rank coordinate (1-8) inside top-left of a-file / left column */}
                {visualCol === 0 && (
                  <span
                    className="absolute top-[2px] left-[3px] text-[10px] font-mono-tabular font-semibold leading-none pointer-events-none select-none z-10"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {RANKS[r]}
                  </span>
                )}

                {/* File coordinate (a-h) inside bottom-right of 1-rank / bottom row */}
                {visualRow === 7 && (
                  <span
                    className="absolute bottom-[2px] right-[3px] text-[10px] font-mono-tabular font-semibold leading-none pointer-events-none select-none z-10"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {FILES[c]}
                  </span>
                )}

                {/* Legal move dot (26% matte) / capture ring (4px hollow ring) */}
                {isLegal && !isCapture && (
                  <div
                    className="w-[26%] h-[26%] rounded-full pointer-events-none z-10"
                    style={{ backgroundColor: 'rgba(20, 18, 16, 0.24)' }}
                  />
                )}
                {isLegal && isCapture && (
                  <div
                    className="absolute inset-[6%] rounded-full pointer-events-none z-10"
                    style={{ border: '4px solid rgba(20, 18, 16, 0.28)' }}
                  />
                )}

                {/* Piece with 150ms no-bounce slide animation on lastMove.to */}
                {piece && (() => {
                  const isJustMoved = lastMove && lastMove.to === sq && lastMove.from !== sq;
                  let slideStyle: React.CSSProperties | undefined;
                  if (isJustMoved) {
                    const fromCol = FILES.indexOf(lastMove.from[0]);
                    const fromRow = RANKS.indexOf(lastMove.from[1]);
                    const dxSquares = orientation === 'w' ? fromCol - c : c - fromCol;
                    const dySquares = orientation === 'w' ? fromRow - r : r - fromRow;
                    slideStyle = {
                      ['--slide-x' as string]: `${dxSquares * 113}%`,
                      ['--slide-y' as string]: `${dySquares * 113}%`,
                    };
                  }
                  return (
                    <div
                      key={
                        isJustMoved
                          ? `${lastMove.from}-${lastMove.to}-${piece.type}`
                          : `${sq}-${piece.color}-${piece.type}`
                      }
                      style={slideStyle}
                      className={`w-[88%] h-[88%] z-10 pointer-events-none ${
                        isJustMoved ? 'piece-slide' : ''
                      } ${isDraggingThis ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <StauntonPiece color={piece.color} type={piece.type} />
                    </div>
                  );
                })()}

                {/* Move classification badge */}
                {badge && (
                  <div
                    className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-[#121110] border border-[#121110] pointer-events-none"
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
            if (len < 1) return null;
            const ux = dx / len;
            const uy = dy / len;
            const headLen = 3.8;
            const headWidth = 2.6;
            const lineEndX = end.x - ux * headLen;
            const lineEndY = end.y - uy * headLen;
            const leftX = lineEndX - uy * headWidth;
            const leftY = lineEndY + ux * headWidth;
            const rightX = lineEndX + uy * headWidth;
            const rightY = lineEndY - ux * headWidth;

            return (
              <g key={`${arrow.from}-${arrow.to}-${idx}`} opacity={0.88}>
                <line
                  x1={start.x}
                  y1={start.y}
                  x2={lineEndX}
                  y2={lineEndY}
                  stroke={arrow.color}
                  strokeWidth={1.7}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${end.x},${end.y} ${leftX},${leftY} ${rightX},${rightY}`}
                  fill={arrow.color}
                />
              </g>
            );
          })}
        </svg>
      )}

      {/* Floating dragged piece centered under cursor with subtle drop shadow */}
      {activeDrag?.hasMoved && (
        <div
          className="fixed z-50 pointer-events-none piece-dragging-shadow"
          style={{
            left: activeDrag.x - activeDrag.pieceSize / 2,
            top: activeDrag.y - activeDrag.pieceSize / 2,
            width: activeDrag.pieceSize,
            height: activeDrag.pieceSize,
          }}
        >
          <StauntonPiece color={activeDrag.piece.color} type={activeDrag.piece.type} />
        </div>
      )}

      {/* Pawn Promotion Picker Modal */}
      {pendingPromotion && (
        <div
          className="absolute inset-0 z-30 bg-[#121110]/75 flex items-center justify-center p-4"
          onClick={() => setPendingPromotion(null)}
        >
          <div
            className="bg-[#1A1816] border border-[#2B2723] rounded-md p-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A39A8E] mb-2.5 text-center">
              Promote Pawn
            </div>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as PieceType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    onMove(pendingPromotion.from, pendingPromotion.to, pt);
                    setPendingPromotion(null);
                  }}
                  aria-label={`Promote to ${pt}`}
                  className="w-14 h-14 p-1.5 rounded bg-[#161412] hover:bg-[#24201C] border border-[#2B2723] hover:border-[#C89B54] transition-colors cursor-pointer"
                >
                  <StauntonPiece color={pendingPromotion.color} type={pt} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

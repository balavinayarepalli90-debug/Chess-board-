import React from 'react';
import { PieceColor } from '../../types/chess';

interface EvalBarProps {
  cp: number; // White's perspective in centipawns
  mate: number | null;
  orientation?: PieceColor;
}

export const EvalBar: React.FC<EvalBarProps> = ({ cp, mate, orientation = 'w' }) => {
  // Clamp to [-1000, 1000] cp for smooth bar percentage
  let whitePct = 50;
  if (mate !== null) {
    whitePct = mate > 0 ? 100 : 0;
  } else {
    const clamped = Math.max(-1000, Math.min(1000, cp));
    whitePct = 50 + (clamped / 1000) * 46;
  }

  const label =
    mate !== null
      ? `M${Math.abs(mate)}`
      : `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(1)}`;

  const whiteAdvantage = mate !== null ? mate > 0 : cp >= 0;

  // When flipped to Black's perspective, white bar grows from top
  const isWhiteBottom = orientation === 'w';

  return (
    <div
      className="relative w-7 h-full min-h-[260px] rounded overflow-hidden border border-[#26323F] bg-[#1E293B] flex flex-col justify-end select-none shrink-0"
      title={`Evaluation: ${label}`}
    >
      <div
        className="w-full bg-[#E2E8F0] transition-all duration-300 ease-out"
        style={{
          height: `${whitePct}%`,
          position: 'absolute',
          bottom: isWhiteBottom ? 0 : undefined,
          top: isWhiteBottom ? undefined : 0,
        }}
      />
      <span
        className="relative z-10 w-full text-center text-[10px] font-mono-tabular font-semibold py-1 leading-none"
        style={{
          position: 'absolute',
          bottom: (whiteAdvantage && isWhiteBottom) || (!whiteAdvantage && !isWhiteBottom) ? 2 : undefined,
          top: (!whiteAdvantage && isWhiteBottom) || (whiteAdvantage && !isWhiteBottom) ? 2 : undefined,
          color: whiteAdvantage ? '#0F1419' : '#F1F5F9',
        }}
      >
        {label}
      </span>
    </div>
  );
};

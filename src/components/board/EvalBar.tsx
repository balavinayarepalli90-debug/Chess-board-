import React from 'react';
import { PieceColor } from '../../types/chess';

interface EvalBarProps {
  cp: number; // White's perspective in centipawns
  mate: number | null;
  orientation?: PieceColor;
  slim?: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({
  cp,
  mate,
  orientation = 'w',
  slim = true,
}) => {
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
  const isWhiteBottom = orientation === 'w';

  if (slim) {
    return (
      <div
        className="relative w-3 h-full rounded-l-[4px] overflow-hidden border-y border-l border-[#2B2723] bg-[#24201C] select-none shrink-0"
        title={`Stockfish Evaluation: ${label}`}
        aria-label={`Evaluation ${label}`}
      >
        <div
          className="w-full bg-[#E4DAC7] transition-all duration-300 ease-out"
          style={{
            height: `${whitePct}%`,
            position: 'absolute',
            bottom: isWhiteBottom ? 0 : undefined,
            top: isWhiteBottom ? undefined : 0,
          }}
        />
        {/* Midline 0.0 tick */}
        <div className="absolute left-0 right-0 top-1/2 h-px bg-[#C89B54]/60 pointer-events-none" />
      </div>
    );
  }

  return (
    <div
      className="relative w-7 h-full min-h-[260px] rounded overflow-hidden border border-[#2B2723] bg-[#24201C] flex flex-col justify-end select-none shrink-0"
      title={`Evaluation: ${label}`}
    >
      <div
        className="w-full bg-[#E4DAC7] transition-all duration-300 ease-out"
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
          color: whiteAdvantage ? '#121110' : '#EFEAE0',
        }}
      >
        {label}
      </span>
    </div>
  );
};

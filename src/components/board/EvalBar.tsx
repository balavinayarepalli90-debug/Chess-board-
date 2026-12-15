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
    const shortLabel =
      mate !== null
        ? `M${Math.abs(mate)}`
        : `${Math.abs(cp / 100).toFixed(1)}`;
    return (
      <div
        className="relative w-5 h-full rounded-[4px] mr-2 overflow-hidden border border-[#2B2723] bg-[#282522] select-none shrink-0"
        title={`Stockfish Evaluation: ${label}`}
        aria-label={`Evaluation ${label}`}
      >
        <div
          className="w-full bg-[#EFECE4] transition-all duration-300 ease-out"
          style={{
            height: `${whitePct}%`,
            position: 'absolute',
            bottom: isWhiteBottom ? 0 : undefined,
            top: isWhiteBottom ? undefined : 0,
          }}
        />
        <span
          className="absolute left-0 right-0 text-center text-[8px] font-mono-tabular font-semibold leading-none pointer-events-none"
          style={{
            bottom: (whiteAdvantage && isWhiteBottom) || (!whiteAdvantage && !isWhiteBottom) ? 3 : undefined,
            top: (!whiteAdvantage && isWhiteBottom) || (whiteAdvantage && !isWhiteBottom) ? 3 : undefined,
            color: whiteAdvantage ? '#141311' : '#EFECE4',
          }}
        >
          {shortLabel}
        </span>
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

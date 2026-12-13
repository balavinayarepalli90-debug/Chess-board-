import React from 'react';
import { PieceColor, PieceType } from '../../types/chess';
import { BotAvatar, BotMood } from '../bots/BotAvatar';
import { StauntonPiece } from '../pieces/StauntonPieces';

interface PlayerBarProps {
  name: string;
  elo?: number;
  subtitle?: string;
  botId?: string;
  botMood?: BotMood;
  isActiveTurn?: boolean;
  thinking?: boolean;
  /** Captured enemy pieces belonging to this player's captures */
  capturedPieces: Array<Exclude<PieceType, 'k'>>;
  /** Color of the captured pieces (opposite of this player's color) */
  capturedPieceColor: PieceColor;
  materialAdvantage: number;
  clockText?: string;
  clockLow?: boolean;
  rightSlot?: React.ReactNode;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  name,
  elo,
  subtitle,
  botId,
  botMood = 'neutral',
  isActiveTurn = false,
  thinking = false,
  capturedPieces,
  capturedPieceColor,
  materialAdvantage,
  clockText,
  clockLow = false,
  rightSlot,
}) => {
  return (
    <div className="w-full h-11 px-2.5 flex items-center justify-between gap-2 bg-[#1A1816] border border-[#2B2723] rounded-[4px] shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {botId ? (
          <BotAvatar botId={botId} mood={botMood} size={30} />
        ) : (
          <div className="w-[30px] h-[30px] rounded-[4px] bg-[#24201C] border border-[#2B2723] flex items-center justify-center text-xs font-serif-editorial font-semibold text-[#C89B54] shrink-0">
            {name.slice(0, 1).toUpperCase()}
          </div>
        )}

        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-1.5 min-w-0">
            {isActiveTurn && (
              <span
                className="w-2 h-2 rounded-full bg-[#C89B54] shrink-0"
                title="Active turn"
              />
            )}
            <span className="text-[13px] font-semibold text-[#EFEAE0] truncate leading-tight">
              {name}
            </span>
            {typeof elo === 'number' && (
              <span className="text-[11px] font-mono-tabular text-[#A39A8E] shrink-0">
                {elo}
              </span>
            )}
            {subtitle && (
              <span className="hidden sm:inline text-[11px] text-[#756D63] truncate">
                · {subtitle}
              </span>
            )}
            {thinking && (
              <span className="text-[10px] font-mono-tabular text-[#C89B54] shrink-0">
                thinking…
              </span>
            )}
          </div>

          {/* Captured pieces + material advantage */}
          <div className="flex items-center gap-0.5 h-3.5 mt-0.5 overflow-hidden">
            {capturedPieces.slice(0, 14).map((pt, idx) => (
              <span key={`${pt}-${idx}`} className="w-3.5 h-3.5 -mr-1 inline-block shrink-0 opacity-90">
                <StauntonPiece color={capturedPieceColor} type={pt} />
              </span>
            ))}
            {materialAdvantage > 0 && (
              <span className="ml-2 text-[10px] font-mono-tabular font-semibold text-[#C89B54] leading-none">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        {clockText && (
          <div
            className={`px-2.5 py-1 rounded-[4px] font-mono-tabular text-sm font-semibold border leading-none ${
              clockLow
                ? 'bg-[#B54B3C]/20 border-[#B54B3C] text-[#EFEAE0]'
                : isActiveTurn
                ? 'bg-[#24201C] border-[#C89B54]/60 text-[#EFEAE0]'
                : 'bg-[#121110] border-[#2B2723] text-[#A39A8E]'
            }`}
          >
            {clockText}
          </div>
        )}
      </div>
    </div>
  );
};

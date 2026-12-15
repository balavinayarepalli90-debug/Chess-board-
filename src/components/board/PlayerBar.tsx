import React from 'react';
import { Clock } from 'lucide-react';
import { PieceColor, PieceType } from '../../types/chess';
import { BotMood } from '../bots/BotAvatar';
import { StauntonPiece } from '../pieces/StauntonPieces';

interface PlayerBarProps {
  name: string;
  elo?: number;
  subtitle?: string;
  botId?: string;
  botMood?: BotMood;
  badgeText?: string;
  badgeAccent?: 'green' | 'amber' | 'neutral';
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  name,
  elo,
  subtitle,
  badgeText,
  badgeAccent = 'green',
  isActiveTurn = false,
  thinking = false,
  capturedPieces,
  capturedPieceColor,
  materialAdvantage,
  clockText,
  clockLow = false,
  rightSlot,
}) => {
  const initials = badgeText ?? getInitials(name);
  const badgeClasses =
    badgeAccent === 'amber'
      ? 'bg-[#42351E] border-[#5C4928] text-[#E6B85C]'
      : badgeAccent === 'neutral'
      ? 'bg-[#2A2723] border-[#3A3630] text-[#D8D3C8]'
      : 'bg-[#2E3C27] border-[#425738] text-[#9CC67E]';

  return (
    <div className="w-full h-12 px-3 flex items-center justify-between gap-2 bg-[#211F1B] border border-[#2E2B26] rounded-[6px] shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-7 h-7 rounded-[5px] border flex items-center justify-center text-[11px] font-semibold tracking-tight shrink-0 ${badgeClasses}`}
        >
          {initials}
        </div>

        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13px] font-semibold text-[#F0ECE4] truncate leading-tight">
              {name}
            </span>
            {typeof elo === 'number' && (
              <span className="text-[11px] font-mono-tabular text-[#8E877D] shrink-0">
                ({elo})
              </span>
            )}
            {thinking && (
              <span className="text-[10px] font-mono-tabular text-[#769656] shrink-0">
                thinking…
              </span>
            )}
          </div>

          {/* Captured pieces OR subtle subtitle */}
          {capturedPieces.length > 0 || materialAdvantage > 0 ? (
            <div className="flex items-center gap-0.5 h-3.5 mt-0.5 overflow-hidden">
              {capturedPieces.slice(0, 14).map((pt, idx) => (
                <span key={`${pt}-${idx}`} className="w-3.5 h-3.5 -mr-1 inline-block shrink-0 opacity-90">
                  <StauntonPiece color={capturedPieceColor} type={pt} />
                </span>
              ))}
              {materialAdvantage > 0 && (
                <span className="ml-2 text-[10px] font-mono-tabular font-semibold text-[#D4A048] leading-none">
                  +{materialAdvantage}
                </span>
              )}
            </div>
          ) : subtitle ? (
            <div className="text-[11px] text-[#7D766D] truncate leading-tight mt-0.5">
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        {clockText && (
          <div
            className={`px-2.5 py-1 rounded-[5px] font-mono-tabular text-xs font-semibold border leading-none inline-flex items-center gap-1.5 ${
              clockLow
                ? 'bg-[#B54B3C]/20 border-[#B54B3C] text-[#F0ECE4]'
                : isActiveTurn
                ? 'bg-[#181714] border-[#769656]/70 text-[#F0ECE4]'
                : 'bg-[#181714] border-[#2E2B26] text-[#A39A8E]'
            }`}
          >
            <Clock className="w-3 h-3 opacity-70" />
            <span>{clockText}</span>
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { Lock, X, Check } from 'lucide-react';
import { BotProfile, PieceColor } from '../../types/chess';
import { BOT_PROFILES } from '../../config/bots';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';

interface BotSelectorModalProps {
  selectedBotId: string;
  playerColor: PieceColor;
  onSelect: (bot: BotProfile, color: PieceColor) => void;
  onClose: () => void;
}

export const BotSelectorModal: React.FC<BotSelectorModalProps> = ({
  selectedBotId,
  playerColor,
  onSelect,
  onClose,
}) => {
  const { store } = useChessStore();
  const { isPro, openUpgradeModal } = useEntitlements();
  const [chosenColor, setChosenColor] = React.useState<PieceColor>(playerColor);

  return (
    <div
      className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-md bg-[#182028] border border-[#26323F] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#26323F] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Select Bot Opponent</h2>
            <p className="text-xs text-[#94A3B8]">
              6 Free bots (250–1000 Elo) and 3 Pro bots (1300–2000+ Elo).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-[#0F1419] p-0.5 rounded border border-[#26323F]">
              {(['w', 'b'] as PieceColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChosenColor(c)}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                    chosenColor === c
                      ? 'bg-[#1F2933] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {c === 'w' ? 'White' : 'Black'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BOT_PROFILES.map((bot) => {
            const locked = bot.tier === 'pro' && !isPro;
            const progress = store.botProgress[bot.id];
            const beaten = (progress?.wins ?? 0) > 0;
            const isSelected = bot.id === selectedBotId;

            return (
              <button
                key={bot.id}
                type="button"
                onClick={() => {
                  if (locked) {
                    openUpgradeModal('pro_bots');
                    return;
                  }
                  onSelect(bot, chosenColor);
                  onClose();
                }}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1F2933] border-[#4ADE80]/60'
                    : 'bg-[#0F1419] border-[#26323F] hover:bg-[#1F2933]/70'
                } ${locked ? 'opacity-80' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold text-[#F1F5F9] truncate">
                      {bot.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#182028] border border-[#26323F] font-mono-tabular text-[11px] font-semibold text-[#4ADE80]">
                      {bot.elo === 2000 ? '2000+' : bot.elo}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {beaten && (
                      <span
                        className="w-4 h-4 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] flex items-center justify-center"
                        title="Beaten"
                      >
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    {locked && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B] text-[10px] font-semibold flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        Pro
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-[11px] text-[#94A3B8] mt-0.5">{bot.tagline}</div>
                <p className="text-xs text-[#CBD5E1]/80 mt-1.5 leading-snug">{bot.description}</p>
                {progress && (
                  <div className="mt-2 text-[11px] font-mono-tabular text-[#64748B]">
                    Record: {progress.wins}W – {progress.draws}D – {progress.losses}L
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

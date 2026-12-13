import React from 'react';
import { Lock, X, Check } from 'lucide-react';
import { BotProfile, PieceColor } from '../../types/chess';
import { BOT_PROFILES } from '../../config/bots';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { BotAvatar } from '../bots/BotAvatar';

interface BotSelectorModalProps {
  open?: boolean;
  selectedBotId: string;
  selectedColor?: PieceColor;
  playerColor?: PieceColor;
  onSelect: (bot: BotProfile, color: PieceColor) => void;
  onClose: () => void;
}

export const BotSelectorModal: React.FC<BotSelectorModalProps> = ({
  open = true,
  selectedBotId,
  selectedColor,
  playerColor,
  onSelect,
  onClose,
}) => {
  const { store } = useChessStore();
  const { isPro, openUpgradeModal } = useEntitlements();
  const initialColor = selectedColor ?? playerColor ?? 'w';
  const [chosenColor, setChosenColor] = React.useState<PieceColor>(initialColor);

  React.useEffect(() => {
    setChosenColor(initialColor);
  }, [initialColor]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-[#121110]/80 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[6px] bg-[#1A1816] border border-[#2B2723] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#2B2723] bg-[#161412] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial text-base font-semibold text-[#EFEAE0]">
              Select Bot Opponent
            </h2>
            <p className="text-xs text-[#A39A8E]">
              6 Free bots (250–1000 Elo) and 3 Master-tier bots (1300–2000+ Elo).
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 bg-[#121110] p-0.5 rounded-[4px] border border-[#2B2723]">
              {(['w', 'b'] as PieceColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChosenColor(c)}
                  className={`px-2.5 py-1 rounded-[3px] text-xs font-medium cursor-pointer ${
                    chosenColor === c
                      ? 'bg-[#24201C] text-[#EFEAE0]'
                      : 'text-[#A39A8E] hover:text-[#EFEAE0]'
                  }`}
                >
                  {c === 'w' ? 'White' : 'Black'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bot selector"
              className="text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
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
                className={`text-left p-3 rounded-[6px] border transition-colors cursor-pointer flex items-start gap-3 ${
                  isSelected
                    ? 'bg-[#24201C] border-[#C89B54]/70'
                    : 'bg-[#121110] border-[#2B2723] hover:bg-[#161412]'
                } ${locked ? 'opacity-80' : ''}`}
              >
                <BotAvatar botId={bot.id} mood={beaten ? 'surprised' : 'neutral'} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-[#EFEAE0] truncate">
                        {bot.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-[3px] bg-[#1A1816] border border-[#2B2723] font-mono-tabular text-[11px] font-semibold text-[#C89B54]">
                        {bot.elo === 2000 ? '2000+' : bot.elo}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {beaten && (
                        <span
                          className="w-4 h-4 rounded-full bg-[#6F9E72]/20 text-[#6F9E72] flex items-center justify-center"
                          title="Beaten"
                        >
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      {locked && (
                        <span className="px-1.5 py-0.5 rounded-[3px] bg-[#24201C] text-[#C89B54] text-[10px] font-semibold flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          Pro
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#A39A8E] mt-0.5">{bot.tagline}</div>
                  <p className="text-xs text-[#A39A8E]/90 mt-1 leading-snug line-clamp-2">
                    {bot.description}
                  </p>
                  {progress && (
                    <div className="mt-1.5 text-[11px] font-mono-tabular text-[#756D63]">
                      Record: {progress.wins}W – {progress.draws}D – {progress.losses}L
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Lock, X } from 'lucide-react';
import { BoardThemeId } from '../../types/chess';
import { BOARD_THEMES } from '../../config/themes';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { TIER_CONFIGS } from '../../config/pricing';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { store, updateProfile, setBoardTheme } = useChessStore();
  const { isPro, tier, toggleDemoPlan, openUpgradeModal } = useEntitlements();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-[#121110]/80 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[6px] bg-[#1A1816] border border-[#2B2723] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#2B2723] bg-[#161412] flex items-center justify-between">
          <h2 className="font-serif-editorial text-base font-semibold text-[#EFEAE0]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Display Name */}
          <div>
            <label className="block text-xs text-[#A39A8E] mb-1">Display Name</label>
            <input
              type="text"
              value={store.profile.displayName}
              onChange={(e) => updateProfile({ displayName: e.target.value })}
              className="w-full px-3 py-1.5 rounded-[4px] bg-[#121110] border border-[#2B2723] text-xs text-[#EFEAE0] focus:outline-none focus:border-[#C89B54]"
            />
          </div>

          {/* Board Theme Picker */}
          <div>
            <div className="text-xs text-[#A39A8E] mb-1.5">Board Surface</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
                const theme = BOARD_THEMES[id];
                const locked = theme.tier === 'pro' && !isPro;
                const active = store.profile.boardTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        onClose();
                        openUpgradeModal('pro_themes');
                        return;
                      }
                      setBoardTheme(id);
                    }}
                    className={`p-2 rounded-[4px] border flex items-center justify-between text-xs cursor-pointer ${
                      active
                        ? 'bg-[#24201C] border-[#C89B54]/70 text-[#EFEAE0]'
                        : 'bg-[#121110] border-[#2B2723] text-[#A39A8E]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-sm border border-black/30 inline-block"
                        style={{
                          background: `linear-gradient(135deg, ${theme.light} 50%, ${theme.dark} 50%)`,
                        }}
                      />
                      {theme.name}
                    </span>
                    {locked && <Lock className="w-3 h-3 text-[#C89B54]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gameplay Toggles */}
          <div className="space-y-2.5 border-t border-[#2B2723] pt-3">
            <label className="flex items-center justify-between text-xs text-[#EFEAE0] cursor-pointer">
              <span>Auto-Queen on Pawn Promotion</span>
              <input
                type="checkbox"
                checked={store.profile.autoQueen}
                onChange={(e) => updateProfile({ autoQueen: e.target.checked })}
                className="accent-[#C89B54]"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-[#EFEAE0] cursor-pointer">
              <span>Board Sound Effects</span>
              <input
                type="checkbox"
                checked={store.profile.soundEnabled}
                onChange={(e) => updateProfile({ soundEnabled: e.target.checked })}
                className="accent-[#C89B54]"
              />
            </label>
          </div>

          {/* Demo Plan Switch */}
          <div className="border-t border-[#2B2723] pt-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[#EFEAE0]">Membership Tier</div>
              <div className="text-[11px] text-[#A39A8E]">
                Current:{' '}
                <span className="font-mono-tabular font-semibold text-[#C89B54] uppercase">
                  {TIER_CONFIGS[tier].name}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleDemoPlan}
              className="px-3 py-1.5 rounded-[4px] text-xs font-medium bg-[#121110] hover:bg-[#24201C] border border-[#2B2723] text-[#C89B54] cursor-pointer"
            >
              {isPro ? 'Switch to Free' : 'Try Tactician'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Lock, X } from 'lucide-react';
import { BoardThemeId } from '../../types/chess';
import { BOARD_THEMES } from '../../config/themes';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { store, updateProfile, setBoardTheme } = useChessStore();
  const { isPro, toggleDemoPlan, openUpgradeModal } = useEntitlements();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-md bg-[#182028] border border-[#26323F] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#26323F] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F1F5F9]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Display Name */}
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Display Name</label>
            <input
              type="text"
              value={store.profile.displayName}
              onChange={(e) => updateProfile({ displayName: e.target.value })}
              className="w-full px-3 py-1.5 rounded bg-[#0F1419] border border-[#26323F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#4ADE80]"
            />
          </div>

          {/* Board Theme Picker */}
          <div>
            <div className="text-xs text-[#94A3B8] mb-1.5">Board Theme</div>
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
                    className={`p-2 rounded border flex items-center justify-between text-xs cursor-pointer ${
                      active
                        ? 'bg-[#1F2933] border-[#4ADE80]/60 text-[#F1F5F9]'
                        : 'bg-[#0F1419] border-[#26323F] text-[#94A3B8]'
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
                    {locked && <Lock className="w-3 h-3 text-[#F59E0B]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gameplay Toggles */}
          <div className="space-y-2 border-t border-[#26323F] pt-3">
            <label className="flex items-center justify-between text-xs text-[#F1F5F9] cursor-pointer">
              <span>Auto-Queen on Pawn Promotion (for Bullet/Blitz)</span>
              <input
                type="checkbox"
                checked={store.profile.autoQueen}
                onChange={(e) => updateProfile({ autoQueen: e.target.checked })}
                className="accent-[#4ADE80]"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-[#F1F5F9] cursor-pointer">
              <span>Board Sound Effects</span>
              <input
                type="checkbox"
                checked={store.profile.soundEnabled}
                onChange={(e) => updateProfile({ soundEnabled: e.target.checked })}
                className="accent-[#4ADE80]"
              />
            </label>
          </div>

          {/* Discreet Free <-> Pro Demo Toggle */}
          <div className="border-t border-[#26323F] pt-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[#F1F5F9]">Switch Free ↔ Pro (Demo)</div>
              <div className="text-[11px] text-[#94A3B8]">
                Current plan: <span className="font-semibold text-[#F1F5F9] uppercase">{isPro ? 'Pro' : 'Free'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleDemoPlan}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#4ADE80] cursor-pointer"
            >
              {isPro ? 'Switch to Free' : 'Switch to Pro'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

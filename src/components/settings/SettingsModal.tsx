import { Check, ChevronRight, LockKeyhole } from 'lucide-react';
import { ClubDialog } from '../../billing/ClubDialog';
import { useEntitlements } from '../../billing/useEntitlements';
import { PLAN_NAMES } from '../../config/pricing';
import { BOARD_THEMES } from '../../config/themes';
import { useChessStore } from '../../storage/store';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { store: { profile }, updateProfile, setBoardTheme } = useChessStore();
  const { plan, canUseFeature, openUpgradeModal } = useEntitlements();
  if (!open) return null;

  function showPlans(feature?: 'pro_themes') {
    onClose();
    openUpgradeModal(feature);
  }

  return (
    <ClubDialog title="Settings" onClose={onClose}>
      <button
        type="button"
        data-tier={plan}
        onClick={() => showPlans()}
        className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-left text-sm hover:border-[var(--tier)]"
      >
        <span className="flex-1">
          <span className="block font-semibold">Membership</span>
          <span className="text-[var(--muted)]">
            {plan === 'royal' ? 'View benefits' : 'Compare plans or redeem a code'}
          </span>
        </span>
        <span className="font-semibold text-[var(--tier)]">
          <span className="sr-only">Current plan: </span>{PLAN_NAMES[plan]}
        </span>
        <ChevronRight aria-hidden size={16} className="text-[var(--muted)]" />
      </button>

      <label className="block text-sm font-medium">
        Display name
        <input
          type="text"
          value={profile.displayName}
          onChange={event => updateProfile({ displayName: event.target.value })}
          className="kf-field mt-2"
        />
      </label>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Board theme</legend>
        <div className="grid grid-cols-2 gap-2 max-[370px]:grid-cols-1">
          {Object.values(BOARD_THEMES).map(({ id, tier, light, dark, name }) => {
            const locked = tier === 'pro' && !canUseFeature('pro_themes');
            const active = profile.boardTheme === id && !locked;
            return (
              <button
                key={id}
                type="button"
                onClick={() => locked ? showPlans('pro_themes') : setBoardTheme(id)}
                aria-pressed={active}
                className={`flex min-h-14 cursor-pointer items-center gap-2 rounded-xl border p-2 text-left text-xs font-medium hover:bg-white/5 ${
                  active ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--line)]'
                }`}
              >
                <span
                  className="size-8 shrink-0 rounded-md"
                  style={{ background: `conic-gradient(${light} 25%, ${dark} 0 50%, ${light} 0 75%, ${dark} 0) 0 0 / 16px 16px` }}
                />
                <span className="flex-1">{name}</span>
                {locked && (
                  <>
                    <span className="sr-only">Requires Pro. View plans</span>
                    <LockKeyhole aria-hidden size={14} className="shrink-0 text-[var(--muted)]" />
                  </>
                )}
                {active && <Check aria-hidden size={16} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="border-t border-[var(--line)] pt-2">
        {(['autoQueen', 'soundEnabled'] as const).map(key => (
          <label key={key} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
            {key === 'autoQueen' ? 'Auto-queen in bullet and blitz' : 'Board sounds'}
            <input
              type="checkbox"
              role="switch"
              checked={profile[key]}
              onChange={event => updateProfile({ [key]: event.target.checked })}
              className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--muted)] p-1 before:block before:size-4 before:rounded-full before:bg-[var(--bg)] checked:bg-[var(--accent)] checked:before:translate-x-5 forced-colors:appearance-auto"
            />
          </label>
        ))}
      </div>
    </ClubDialog>
  );
}

import React, { useState } from 'react';
import { Check, Crown, KeyRound, X } from 'lucide-react';
import { SubscriptionTier } from '../types/chess';
import { TIER_CONFIGS, TIER_ORDER } from '../config/pricing';
import { useEntitlements } from './useEntitlements';

export const PricingModal: React.FC = () => {
  const {
    tier: activeTier,
    upgradeModalOpen,
    closeUpgradeModal,
    activateProDemo,
    redeemCode,
  } = useEntitlements();

  const [code, setCode] = useState('');
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!upgradeModalOpen) return null;

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const res = redeemCode(code);
    if (res.valid && res.tier) {
      setRedeemMsg({
        ok: true,
        text: `Unlocked ${TIER_CONFIGS[res.tier].name} tier!`,
      });
      setCode('');
    } else {
      setRedeemMsg({ ok: false, text: res.reason ?? 'Invalid code.' });
    }
  };

  return (
    <div
      className="fixed inset-0 bg-[#121110]/85 z-50 flex items-center justify-center p-4"
      onClick={closeUpgradeModal}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-[6px] bg-[#1A1816] border border-[#2B2723] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#2B2723] bg-[#161412] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-editorial text-xl font-semibold text-[#EFEAE0] flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#C89B54]" />
              Knightfall Membership Tiers
            </h2>
            <p className="text-xs text-[#A39A8E] mt-0.5">
              Free stays genuinely complete. Upgrade with a membership or redeem an access code.
            </p>
          </div>
          <button
            type="button"
            onClick={closeUpgradeModal}
            aria-label="Close pricing modal"
            className="text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TIER_ORDER.map((t: SubscriptionTier) => {
              const cfg = TIER_CONFIGS[t];
              const isCurrent = activeTier === t;
              return (
                <div
                  key={t}
                  className={`p-4 rounded-[6px] border flex flex-col justify-between gap-4 ${
                    isCurrent
                      ? 'bg-[#24201C] border-[#C89B54]'
                      : 'bg-[#121110] border-[#2B2723]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif-editorial text-base font-semibold text-[#EFEAE0]">
                        {cfg.name}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-mono-tabular uppercase px-1.5 py-0.5 rounded-[3px] bg-[#C89B54] text-[#121110] font-bold">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tabular text-lg font-bold text-[#C89B54]">
                      {cfg.monthlyPrice}
                    </div>
                    <p className="text-[11px] text-[#A39A8E] leading-snug">{cfg.tagline}</p>
                    <ul className="space-y-1.5 pt-2 border-t border-[#2B2723] text-[11px] text-[#EFEAE0]/90">
                      {cfg.perks.map((h) => (
                        <li key={h} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#C89B54] shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {t !== 'free' && !isCurrent && (
                    <button
                      type="button"
                      onClick={() => activateProDemo('yearly')}
                      className="w-full py-2 rounded-[4px] bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] text-xs font-semibold cursor-pointer"
                    >
                      Try {cfg.name}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Redeem Code Strip */}
          <form
            onSubmit={handleRedeem}
            className="p-3.5 rounded-[6px] bg-[#161412] border border-[#2B2723] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="flex items-center gap-2 text-xs text-[#EFEAE0] shrink-0">
              <KeyRound className="w-4 h-4 text-[#C89B54]" />
              <span>Have a redeem code?</span>
            </div>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CRWN-SOV1-XXXX-XXXX"
              className="flex-1 px-3 py-1.5 rounded-[4px] bg-[#121110] border border-[#2B2723] text-xs font-mono-tabular text-[#EFEAE0] placeholder:text-[#756D63]"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-[4px] bg-[#24201C] hover:bg-[#2E2924] border border-[#C89B54]/60 text-xs font-semibold text-[#EFEAE0] cursor-pointer"
            >
              Redeem
            </button>
          </form>
          {redeemMsg && (
            <div
              className={`text-xs px-3 py-2 rounded-[4px] border ${
                redeemMsg.ok
                  ? 'bg-[#6F9E72]/15 border-[#6F9E72]/40 text-[#EFEAE0]'
                  : 'bg-[#B54B3C]/15 border-[#B54B3C]/40 text-[#EFEAE0]'
              }`}
            >
              {redeemMsg.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

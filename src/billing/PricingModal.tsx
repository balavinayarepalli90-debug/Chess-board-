import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { FEATURE_COMPARISON, PRICING } from '../config/pricing';
import { useEntitlements } from './useEntitlements';

export const PricingModal: React.FC = () => {
  const { upgradeModalOpen, closeUpgradeModal, activateProDemo, isPro } = useEntitlements();
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');

  if (!upgradeModalOpen) return null;

  const handleCheckout = () => {
    const url = cycle === 'yearly' ? PRICING.stripeYearlyUrl : PRICING.stripeMonthlyUrl;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      closeUpgradeModal();
      return;
    }
    activateProDemo(cycle);
  };

  return (
    <div
      className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4"
      onClick={closeUpgradeModal}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-md bg-[#182028] border border-[#26323F] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#26323F] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F1F5F9]">Chess-board- Plans</h2>
            <p className="text-xs text-[#94A3B8]">
              1v1 Multiplayer, Friends, and 6 beginner bots up to 1000 Elo are free forever.
            </p>
          </div>
          <button
            type="button"
            onClick={closeUpgradeModal}
            className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Billing cycle switcher */}
          <div className="flex items-center justify-between flex-wrap gap-3 p-3 rounded bg-[#0F1419] border border-[#26323F]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={`px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                  cycle === 'monthly'
                    ? 'bg-[#1F2933] text-[#F1F5F9] border-[#4ADE80]/50'
                    : 'text-[#94A3B8] border-transparent'
                }`}
              >
                Monthly ({PRICING.monthlyPrice}/mo)
              </button>
              <button
                type="button"
                onClick={() => setCycle('yearly')}
                className={`px-3 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                  cycle === 'yearly'
                    ? 'bg-[#1F2933] text-[#F1F5F9] border-[#4ADE80]/50'
                    : 'text-[#94A3B8] border-transparent'
                }`}
              >
                Yearly ({PRICING.yearlyPrice}/yr • {PRICING.yearlySavings})
              </button>
            </div>

            {isPro ? (
              <span className="px-3 py-1.5 rounded bg-[#4ADE80]/15 text-[#4ADE80] text-xs font-semibold">
                Pro Active
              </span>
            ) : (
              <button
                type="button"
                onClick={handleCheckout}
                className="px-4 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
              >
                {PRICING.stripeYearlyUrl || PRICING.stripeMonthlyUrl
                  ? 'Continue to Checkout'
                  : 'Start 7-Day Free Trial (Local Demo)'}
              </button>
            )}
          </div>

          {/* Calm Feature Comparison Table */}
          <div className="rounded border border-[#26323F] overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0F1419] border-b border-[#26323F]">
                  <th className="py-2.5 px-3 font-semibold text-[#94A3B8]">Feature</th>
                  <th className="py-2.5 px-3 font-semibold text-[#F1F5F9]">Free ($0)</th>
                  <th className="py-2.5 px-3 font-semibold text-[#F59E0B]">Pro Coach</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26323F]">
                {FEATURE_COMPARISON.map((row) => (
                  <tr key={row.label} className="bg-[#182028]">
                    <td className="py-2 px-3 text-[#CBD5E1]">{row.label}</td>
                    <td className="py-2 px-3 text-[#94A3B8]">{row.free}</td>
                    <td className="py-2 px-3 text-[#F1F5F9] font-medium flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
                      {row.pro}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

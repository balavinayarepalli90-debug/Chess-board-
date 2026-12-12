import { useState, type FormEvent } from 'react';
import { Check, CircleCheck, Crown, Gem, KeyRound, Moon, Sparkles } from 'lucide-react';
import { FEATURES, FREE_DAILY_LIMITS, PLAN_NAMES, PLANS, includesPlan } from '../config/pricing';
import { useEntitlements } from './useEntitlements';
import { ClubDialog } from './ClubDialog';

const TIERS = {
  free: {
    icon: Moon,
    benefits: [
      'Six bot rivals & 1v1',
      'Coaching, Elo & titles',
      'Unlimited puzzle trail',
      `${FREE_DAILY_LIMITS.hintsPerGame} hints per game`,
      `${FREE_DAILY_LIMITS.reviews} reviews per day`,
    ],
  },
  plus: {
    icon: Sparkles,
    benefits: ['Unlimited hints', 'Unlimited reviews', 'Opening Meter', 'Danger Radar'],
  },
  pro: {
    icon: Gem,
    benefits: [
      'Nadia & Aria',
      'Analysis sandbox',
      'Mistake tracking & personal puzzles',
      'Openings, endgames & daily warm-up',
      'Premium boards',
    ],
  },
  royal: {
    icon: Crown,
    benefits: ['All nine rivals, including Grandmaster Rex', 'Exclusive gold styling'],
  },
};

function CodeForm() {
  const { plan, redeemCode } = useEntitlements();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const code = String(new FormData(form).get('code'));
    setPending(true);
    setError('');
    setNotice('');
    try {
      const tier = await redeemCode(code);
      if (!tier) {
        setError('Code not recognized. Check the characters and try again.');
        return;
      }
      form.reset();
      setNotice(includesPlan(plan, tier)
        ? `Your ${PLAN_NAMES[plan]} plan already includes these benefits.`
        : `${PLAN_NAMES[tier]} activated in this browser. Keep your code to use it again.`);
    } catch {
      setError('Could not verify this code. Open Knightfall over HTTPS in a modern browser.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      {plan !== 'royal' && (
        <>
          <label htmlFor="membership-code" className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound aria-hidden size={16} className="text-[var(--accent)]" />
            Membership code
          </label>
          <div className="flex flex-col gap-2 min-[440px]:flex-row">
            <input
              id="membership-code"
              name="code"
              type="text"
              className="kf-field font-mono uppercase placeholder:font-sans placeholder:normal-case"
              placeholder="Enter your code"
              autoComplete="off"
              spellCheck={false}
              autoCorrect="off"
              maxLength={80}
              required
              readOnly={pending}
              aria-invalid={Boolean(error)}
              aria-describedby="membership-feedback"
              onChange={() => { setError(''); setNotice(''); }}
            />
            <button
              type="submit"
              disabled={pending}
              className="h-11 cursor-pointer rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[#121324] hover:brightness-110 disabled:opacity-60"
            >
              {pending ? 'Checking…' : 'Redeem'}
            </button>
          </div>
        </>
      )}
      <div id="membership-feedback" role="status" className="text-sm">
        {error ? <p className="text-rose-300">{error}</p> : notice ? (
          <p className="flex items-center gap-2 text-[var(--accent)]">
            <CircleCheck aria-hidden size={16} className="shrink-0" />{notice}
          </p>
        ) : (
          <p className="text-[var(--muted)]">
            {plan === 'royal' ? 'All club benefits are unlocked.' : 'Codes activate in this browser. Keep yours for other devices.'}
          </p>
        )}
      </div>
    </form>
  );
}

export function PricingModal() {
  const { plan, upgradeModalOpen, upgradeTriggerFeature, closeUpgradeModal } = useEntitlements();
  if (!upgradeModalOpen) return null;
  const feature = upgradeTriggerFeature && FEATURES[upgradeTriggerFeature];

  return (
    <ClubDialog title="Membership" onClose={closeUpgradeModal} wide>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span data-tier={plan} className="font-semibold text-[var(--tier)]">
          Current plan: {PLAN_NAMES[plan]}
        </span>
        {feature && !includesPlan(plan, feature.plan) && (
          <span data-tier={feature.plan}>
            Unlock {feature.label} with <strong className="text-[var(--tier)]">{PLAN_NAMES[feature.plan]}</strong>
            {feature.plan !== 'royal' && ' or higher'}.
          </span>
        )}
      </div>
      <div className="flex flex-col gap-5">
        <div className="order-last grid gap-3 min-[520px]:grid-cols-2 lg:order-first lg:grid-cols-4">
          {PLANS.map((tier, index) => {
            const { icon: Icon, benefits } = TIERS[tier];
            return (
              <section key={tier} data-tier={tier} className="kf-tier" aria-current={tier === plan}>
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  <Icon aria-hidden size={21} />
                  {PLAN_NAMES[tier]}
                </h3>
                <p className="mt-1 mb-4 text-xs font-medium text-[var(--muted)]">
                  {index === 0 ? 'Club essentials' : `Includes ${PLAN_NAMES[PLANS[index - 1]]}`}
                </p>
                <ul className="space-y-2.5 text-sm leading-5">
                  {benefits.map(benefit => (
                    <li key={benefit} className="flex items-start gap-2">
                      <Check aria-hidden size={15} className="mt-0.5 shrink-0 text-[var(--tier)]" />
                      {benefit}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <CodeForm />
      </div>
    </ClubDialog>
  );
}

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Swords,
  Users,
  Film,
  Microscope,
  Settings,
  KeyRound,
  QrCode,
  Crown,
  Check,
  Copy,
  Download,
} from 'lucide-react';
import { AppTab, SubscriptionTier } from '../../types/chess';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { TIER_CONFIGS, TIER_ORDER } from '../../config/pricing';

interface MoreViewProps {
  onNavigate: (tab: AppTab) => void;
  onOpenSettings: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({ onNavigate, onOpenSettings }) => {
  const { store } = useChessStore();
  const {
    tier,
    unlockedTiers,
    activeThemeTier,
    setActiveThemeTier,
    redeemCode,
    openUpgradeModal,
  } = useEntitlements();

  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [qrMode, setQrMode] = useState<'site' | 'friend'>('site');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://balavinayarepalli90-debug.github.io/Chess-board-/';

  const qrTargetUrl =
    qrMode === 'site'
      ? baseUrl
      : `${baseUrl}?addFriend=${encodeURIComponent(store.profile.friendCode)}&name=${encodeURIComponent(
          store.profile.displayName
        )}`;

  useEffect(() => {
    let active = true;
    QRCode.toString(qrTargetUrl, {
      type: 'svg',
      margin: 2,
      color: {
        dark: '#EFEAE0',
        light: '#161412',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrTargetUrl]);

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = redeemCode(codeInput);
    if (res.valid && res.tier) {
      setCodeFeedback({
        ok: true,
        msg: `Unlocked ${TIER_CONFIGS[res.tier].name} tier (${res.label || res.normalizedCode}).`,
      });
      setCodeInput('');
    } else {
      setCodeFeedback({ ok: false, msg: res.reason ?? 'Invalid code.' });
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(qrTargetUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleDownloadQr = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = qrMode === 'site' ? 'knightfall-qr.svg' : `knightfall-friend-${store.profile.friendCode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toolCards: Array<{
    tab?: AppTab;
    action?: () => void;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      tab: 'match1v1',
      title: '1v1 Match',
      desc: 'Live peer-to-peer WebRTC or local pass-and-play with synced clocks.',
      icon: Swords,
    },
    {
      tab: 'friends',
      title: 'Friends',
      desc: 'Add friends by code, track head-to-head records, and send direct challenges.',
      icon: Users,
    },
    {
      tab: 'replay',
      title: 'Upload Replay',
      desc: 'Paste PGN or game footage notes for move-by-move coaching and study plans.',
      icon: Film,
    },
    {
      tab: 'analysis',
      title: 'Analysis Board',
      desc: 'Free-play Stockfish WASM sandbox with multi-line engine evaluation.',
      icon: Microscope,
    },
    {
      action: onOpenSettings,
      title: 'Settings & Board Themes',
      desc: 'Board surfaces, auto-queen, sound effects, and training aids.',
      icon: Settings,
    },
    {
      action: () => openUpgradeModal(),
      title: 'Plans & Tiers',
      desc: `Current plan: ${TIER_CONFIGS[tier].name}. Compare Free, Tactician, Master & Sovereign.`,
      icon: Crown,
    },
  ];

  return (
    <div className="max-w-[1060px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 mobile-bottom-safe space-y-5">
      <div>
        <h1 className="font-serif-editorial text-2xl font-semibold text-[#EFEAE0]">
          More Tools &amp; Studio
        </h1>
        <p className="text-xs text-[#A39A8E] mt-1">
          Multiplayer, replay analysis, offline QR sharing, and membership codes.
        </p>
      </div>

      {/* Primary Tools Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[960px]:grid-cols-3 gap-3">
        {toolCards.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => (item.tab ? onNavigate(item.tab) : item.action?.())}
              className="text-left p-4 rounded-[6px] bg-[#1A1816] hover:bg-[#24201C] border border-[#2B2723] hover:border-[#C89B54]/50 transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-[4px] bg-[#161412] border border-[#2B2723] flex items-center justify-center mb-3">
                <Icon className="w-4 h-4 text-[#C89B54]" />
              </div>
              <div className="text-sm font-semibold text-[#EFEAE0]">{item.title}</div>
              <p className="text-xs text-[#A39A8E] mt-1 leading-relaxed">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Bottom 2-Column Row: Redeem Code + QR Share */}
      <div className="grid grid-cols-1 min-[960px]:grid-cols-2 gap-4">
        {/* Redeem Code & Active Tier Theme */}
        <section className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-editorial text-lg font-semibold text-[#EFEAE0] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#C89B54]" />
              Redeem Access Code
            </h2>
            <span className="px-2 py-0.5 rounded-[3px] bg-[#24201C] border border-[#2B2723] text-[11px] font-mono-tabular text-[#C89B54] uppercase">
              {TIER_CONFIGS[tier].name}
            </span>
          </div>

          <form onSubmit={handleRedeem} className="flex gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="CRWN-SOV1-XXXX-XXXX"
              aria-label="Redeem code"
              className="flex-1 min-w-0 px-3 py-2 rounded-[4px] bg-[#121110] border border-[#2B2723] text-xs font-mono-tabular text-[#EFEAE0] placeholder:text-[#756D63]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-[4px] bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Redeem
            </button>
          </form>

          {codeFeedback && (
            <div
              className={`text-xs px-3 py-2 rounded-[4px] border ${
                codeFeedback.ok
                  ? 'bg-[#6F9E72]/15 border-[#6F9E72]/40 text-[#EFEAE0]'
                  : 'bg-[#B54B3C]/15 border-[#B54B3C]/40 text-[#EFEAE0]'
              }`}
            >
              {codeFeedback.msg}
            </div>
          )}

          {/* Active Tier Surface Switcher */}
          <div className="pt-2 border-t border-[#2B2723] space-y-2">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
              Active Tier Theme ({unlockedTiers.length}/4 unlocked)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {TIER_ORDER.map((t: SubscriptionTier) => {
                const isUnlocked = unlockedTiers.includes(t);
                const isActive = activeThemeTier === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => setActiveThemeTier(t)}
                    className={`px-2.5 py-1.5 rounded-[4px] border text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#24201C] border-[#C89B54] text-[#EFEAE0]'
                        : isUnlocked
                        ? 'bg-[#121110] border-[#2B2723] text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer'
                        : 'bg-[#121110]/50 border-[#2B2723]/60 text-[#756D63] cursor-not-allowed'
                    }`}
                  >
                    {TIER_CONFIGS[t].name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Offline QR Code Hub */}
        <section className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-5 flex flex-col sm:flex-row items-center gap-5">
          <div
            className="w-36 h-36 rounded-[4px] overflow-hidden border border-[#2B2723] bg-[#161412] shrink-0 [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
            aria-label="QR Code for Knightfall"
          />

          <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-between gap-2">
              <h2 className="font-serif-editorial text-lg font-semibold text-[#EFEAE0] flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#C89B54]" />
                QR Share
              </h2>
              <div className="inline-flex rounded-[4px] bg-[#121110] border border-[#2B2723] p-0.5">
                <button
                  type="button"
                  onClick={() => setQrMode('site')}
                  className={`px-2 py-1 rounded-[3px] text-[11px] font-medium cursor-pointer ${
                    qrMode === 'site' ? 'bg-[#24201C] text-[#EFEAE0]' : 'text-[#A39A8E]'
                  }`}
                >
                  App URL
                </button>
                <button
                  type="button"
                  onClick={() => setQrMode('friend')}
                  className={`px-2 py-1 rounded-[3px] text-[11px] font-medium cursor-pointer ${
                    qrMode === 'friend' ? 'bg-[#24201C] text-[#EFEAE0]' : 'text-[#A39A8E]'
                  }`}
                >
                  Friend Invite
                </button>
              </div>
            </div>

            <p className="text-xs text-[#A39A8E] leading-relaxed">
              {qrMode === 'site'
                ? 'Scan on your phone to launch Knightfall directly in mobile view.'
                : `Scan to add ${store.profile.displayName} (${store.profile.friendCode}) as a friend.`}
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#24201C] hover:bg-[#2E2924] border border-[#2B2723] text-xs font-medium text-[#EFEAE0] cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#6F9E72]" /> : <Copy className="w-3.5 h-3.5 text-[#C89B54]" />}
                {copiedUrl ? 'Copied' : 'Copy link'}
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#121110] hover:bg-[#24201C] border border-[#2B2723] text-xs font-medium text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save SVG
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

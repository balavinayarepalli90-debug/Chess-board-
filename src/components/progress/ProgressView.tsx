import React, { useMemo } from 'react';
import { Lock, SearchCheck, Trophy, AlertTriangle, Activity, Award } from 'lucide-react';
import { MistakeCategory, StoredGame } from '../../types/chess';
import { BOT_PROFILES } from '../../config/bots';
import { CHESS_TITLES, getNextTitleProgress } from '../../rating/elo';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { BotAvatar } from '../bots/BotAvatar';

const MISTAKE_LABELS: Record<MistakeCategory, string> = {
  hanging_piece: 'Hanging Pieces',
  missed_capture: 'Missed Free Captures',
  missed_mate: 'Missed Checkmates',
  king_safety: 'King Safety',
  tactical_oversight: 'Tactical Oversights',
};

interface ProgressViewProps {
  onReviewGame: (game: StoredGame) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ onReviewGame }) => {
  const { store } = useChessStore();
  const { isPro, openUpgradeModal } = useEntitlements();

  const stats = useMemo(() => {
    const totalGames = store.games.length;
    const wins = store.games.filter((g) => g.result === 'win').length;
    const reviewed = store.games.filter((g) => typeof g.accuracy === 'number');
    const avgAccuracy =
      reviewed.length > 0
        ? Math.round(reviewed.reduce((s, g) => s + (g.accuracy ?? 0), 0) / reviewed.length)
        : null;

    const mistakeTotals: Record<MistakeCategory, number> = {
      hanging_piece: 0,
      missed_capture: 0,
      missed_mate: 0,
      king_safety: 0,
      tactical_oversight: 0,
    };
    for (const g of store.games) {
      for (const [k, v] of Object.entries(g.mistakeCategories ?? {})) {
        if (k in mistakeTotals && typeof v === 'number') {
          mistakeTotals[k as MistakeCategory] += v;
        }
      }
    }

    const totalMistakes = Object.values(mistakeTotals).reduce((a, b) => a + b, 0);
    return { totalGames, wins, avgAccuracy, mistakeTotals, totalMistakes };
  }, [store.games]);

  const beatenBots = BOT_PROFILES.filter((b) => (store.botProgress[b.id]?.wins ?? 0) > 0).length;
  const titleProg = getNextTitleProgress(store.profile.estimatedElo);

  return (
    <div className="max-w-[1060px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 mobile-bottom-safe space-y-5">
      <div>
        <h1 className="font-serif-editorial text-2xl font-semibold text-[#EFEAE0]">
          Progress &amp; Elo Ladder
        </h1>
        <p className="text-xs text-[#A39A8E] mt-1">
          Track your title progression, accuracy trends, and bot ladder victories.
        </p>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 min-[960px]:grid-cols-4 gap-3">
        <div className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723]">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
            Estimated Elo
          </div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#C89B54]">
            {store.profile.estimatedElo}
          </div>
          <div className="text-[11px] text-[#756D63] mt-0.5">
            {titleProg.current.code} · {titleProg.current.name}
          </div>
        </div>
        <div className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723]">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
            Games Played
          </div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#EFEAE0]">
            {stats.totalGames}
          </div>
          <div className="text-[11px] font-mono-tabular text-[#756D63] mt-0.5">
            {stats.wins} wins
          </div>
        </div>
        <div className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723]">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
            Avg Accuracy
          </div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#EFEAE0]">
            {stats.avgAccuracy !== null ? `${stats.avgAccuracy}%` : '—'}
          </div>
          <div className="text-[11px] text-[#756D63] mt-0.5">Reviewed matches</div>
        </div>
        <div className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723]">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
            Bots Beaten
          </div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#EFEAE0]">
            {beatenBots} / {BOT_PROFILES.length}
          </div>
          <div className="text-[11px] text-[#756D63] mt-0.5">Elo bot ladder</div>
        </div>
      </div>

      {/* Title Ladder Strip */}
      <section className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#EFEAE0] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#C89B54]" />
            Knightfall Titles
          </h2>
          {titleProg.next && (
            <span className="text-[11px] font-mono-tabular text-[#C89B54]">
              {titleProg.eloNeeded} Elo to {titleProg.next.name}
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 min-[960px]:grid-cols-12 gap-1.5">
          {CHESS_TITLES.map((t) => {
            const reached = store.profile.estimatedElo >= t.minElo;
            const current = t.code === titleProg.current.code;
            return (
              <div
                key={t.code}
                className={`px-2 py-1.5 rounded-[4px] border text-xs text-center ${
                  current
                    ? 'bg-[#24201C] border-[#C89B54] text-[#EFEAE0]'
                    : reached
                    ? 'bg-[#161412] border-[#6F9E72]/40 text-[#EFEAE0]'
                    : 'bg-[#121110] border-[#2B2723] text-[#756D63]'
                }`}
              >
                <div className="font-mono-tabular font-semibold">{t.code}</div>
                <div className="text-[10px] font-mono-tabular opacity-80">{t.minElo}+</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mistake Pattern Tracker + Elo Bot Ladder */}
      <div className="grid grid-cols-1 min-[960px]:grid-cols-2 gap-4">
        <section className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#EFEAE0] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#C89B54]" />
              Cross-Game Mistake Pattern Tracker
            </h3>
            {!isPro && (
              <span className="px-2 py-0.5 rounded-[3px] bg-[#24201C] border border-[#2B2723] text-[#C89B54] text-[10px] font-mono-tabular font-semibold">
                Tactician+
              </span>
            )}
          </div>

          {!isPro ? (
            <div className="p-4 rounded-[4px] bg-[#121110] border border-[#2B2723] space-y-2">
              <p className="text-xs text-[#A39A8E]">
                Track recurring error habits across all reviewed matches (Hanging Pieces, Missed
                Free Captures, Missed Checkmates, King Safety).
              </p>
              <button
                type="button"
                onClick={() => openUpgradeModal('mistake_tracker')}
                className="px-3 py-1.5 rounded-[4px] text-xs font-semibold bg-[#C89B54] text-[#121110] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                Unlock Pattern Tracker
              </button>
            </div>
          ) : stats.totalMistakes === 0 ? (
            <p className="text-xs text-[#A39A8E]">
              Review a completed game to start populating your mistake pattern breakdown.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(Object.keys(MISTAKE_LABELS) as MistakeCategory[]).map((cat) => {
                const count = stats.mistakeTotals[cat];
                const pct = Math.round((count / stats.totalMistakes) * 100);
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#EFEAE0]">{MISTAKE_LABELS[cat]}</span>
                      <span className="font-mono-tabular text-[#A39A8E]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-[#121110] overflow-hidden">
                      <div className="h-full bg-[#C89B54]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Elo Bot Ladder */}
        <section className="p-4 rounded-[6px] bg-[#1A1816] border border-[#2B2723] space-y-3">
          <h3 className="text-sm font-semibold text-[#EFEAE0] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-[#C89B54]" />
            Elo bot ladder
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {BOT_PROFILES.map((bot) => {
              const p = store.botProgress[bot.id];
              const won = (p?.wins ?? 0) > 0;
              return (
                <div
                  key={bot.id}
                  className={`p-2.5 rounded-[4px] border text-xs flex items-center gap-2.5 ${
                    won
                      ? 'bg-[#6F9E72]/10 border-[#6F9E72]/40 text-[#EFEAE0]'
                      : 'bg-[#121110] border-[#2B2723] text-[#A39A8E]'
                  }`}
                >
                  <BotAvatar botId={bot.id} mood={won ? 'surprised' : 'neutral'} size={32} />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#EFEAE0] leading-tight">{bot.name}</div>
                    <div className="font-mono-tabular text-[11px] text-[#C89B54]">
                      {bot.elo === 2000 ? '2000+' : bot.elo}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#756D63]">
                      {p ? `${p.wins}W-${p.draws}D-${p.losses}L` : 'Unplayed'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Matches Table */}
      <section className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#2B2723] flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#C89B54]" />
          <h3 className="text-sm font-semibold text-[#EFEAE0]">Recent Matches</h3>
        </div>
        {store.games.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#A39A8E]">
            No matches completed yet. Play a Bot or 1v1 game to record your history.
          </div>
        ) : (
          <div className="divide-y divide-[#2B2723]">
            {store.games.slice(0, 20).map((g) => (
              <div
                key={g.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[#24201C]/50"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#EFEAE0] truncate">
                    vs. {g.opponentName} {g.opponentElo ? `(${g.opponentElo})` : ''}{' '}
                    <span className="text-[#756D63] font-normal">
                      • {g.mode === 'bot' ? 'Bot' : g.mode === 'online_1v1' ? 'Online 1v1' : 'Local 1v1'}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#A39A8E]">
                    {new Date(g.date).toLocaleDateString()} • {g.moveCount} moves • {g.termination}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {typeof g.accuracy === 'number' && (
                    <span className="font-mono-tabular text-[11px] text-[#C89B54]">
                      {g.accuracy}%
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-mono-tabular font-semibold uppercase ${
                      g.result === 'win'
                        ? 'bg-[#6F9E72]/20 text-[#6F9E72]'
                        : g.result === 'loss'
                        ? 'bg-[#B54B3C]/20 text-[#B54B3C]'
                        : 'bg-[#24201C] text-[#A39A8E]'
                    }`}
                  >
                    {g.result}
                  </span>
                  <button
                    type="button"
                    onClick={() => onReviewGame(g)}
                    className="px-2.5 py-1 rounded-[4px] bg-[#161412] hover:bg-[#24201C] border border-[#2B2723] text-[11px] text-[#EFEAE0] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <SearchCheck className="w-3 h-3 text-[#C89B54]" />
                    Review
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

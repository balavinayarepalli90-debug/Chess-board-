import React, { useMemo } from 'react';
import { Lock, SearchCheck, Trophy, AlertTriangle, Activity } from 'lucide-react';
import { MistakeCategory, StoredGame } from '../../types/chess';
import { BOT_PROFILES } from '../../config/bots';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { ratingChange, TITLES, titleFor } from '../../rating';
import { Rank } from './Rank';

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
  const elo = store.profile.estimatedElo;

  return (
    <div className="max-w-[1120px] mx-auto px-4 py-5 space-y-5">
      <section className="title-ladder">
        <Rank elo={elo} />
        <div>
          <h2>Club titles</h2>
          <p>Finish bot games to change your training Elo. Stronger rivals are worth more points.
            Friendly matches and reviews don’t count. Titles reflect your current rating here, not an official chess rank.</p>
          <ol>
            {TITLES.map(rank => (
              <li key={rank.name} aria-current={titleFor(elo) === rank.name}>
                {rank.name} <span>{rank.elo}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F]">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Wins</div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#4ADE80]">
            {stats.wins}
          </div>
        </div>
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F]">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Games Played</div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#F1F5F9]">
            {stats.totalGames}
          </div>
        </div>
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F]">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Avg Accuracy</div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#38BDF8]">
            {stats.avgAccuracy !== null ? `${stats.avgAccuracy}%` : '—'}
          </div>
        </div>
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F]">
          <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Bots Beaten</div>
          <div className="mt-1 text-2xl font-mono-tabular font-bold text-[#F1F5F9]">
            {beatenBots} / {BOT_PROFILES.length}
          </div>
        </div>
      </div>

      {/* Mistake Pattern Tracker + Bot Ladder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F1F5F9] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#FB8C00]" />
              Cross-Game Mistake Pattern Tracker
            </h3>
            {!isPro && (
              <span className="px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B] text-[10px] font-semibold">
                Pro
              </span>
            )}
          </div>

          {!isPro ? (
            <div className="p-4 rounded bg-[#0F1419] border border-[#26323F] space-y-2">
              <p className="text-xs text-[#94A3B8]">
                Track recurring error habits across all reviewed matches (Hanging Pieces, Missed
                Free Captures, Missed Checkmates, King Safety).
              </p>
              <button
                type="button"
                onClick={() => openUpgradeModal('mistake_tracker')}
                className="px-3 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] text-[#0F1419] flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                Unlock Pattern Tracker
              </button>
            </div>
          ) : stats.totalMistakes === 0 ? (
            <p className="text-xs text-[#94A3B8]">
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
                      <span className="text-[#CBD5E1]">{MISTAKE_LABELS[cat]}</span>
                      <span className="font-mono-tabular text-[#94A3B8]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-[#0F1419] overflow-hidden">
                      <div className="h-full bg-[#FB8C00]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bot Ladder Trophies */}
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F] space-y-3">
          <h3 className="text-sm font-semibold text-[#F1F5F9] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-[#4ADE80]" />
            Elo Bot Ladder Progress
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {BOT_PROFILES.map((bot) => {
              const p = store.botProgress[bot.id];
              const won = (p?.wins ?? 0) > 0;
              return (
                <div
                  key={bot.id}
                  className={`p-2 rounded border text-xs ${
                    won
                      ? 'bg-[#4ADE80]/10 border-[#4ADE80]/40 text-[#F1F5F9]'
                      : 'bg-[#0F1419] border-[#26323F] text-[#94A3B8]'
                  }`}
                >
                  <img className="w-9 rounded-full mb-1" src={`${import.meta.env.BASE_URL}bots/${bot.id}.webp`} alt="" />
                  <div className="font-semibold truncate">{bot.name}</div>
                  <div className="font-mono-tabular text-[11px] text-[#4ADE80]">
                    {bot.elo === 2000 ? '2000+' : bot.elo}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#64748B] mt-0.5">
                    {p ? `${p.wins}W-${p.draws}D-${p.losses}L` : 'Unplayed'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Games Table */}
      <div className="rounded-md bg-[#182028] border border-[#26323F] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#26323F] flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#38BDF8]" />
          <h3 className="text-sm font-semibold text-[#F1F5F9]">Recent Matches</h3>
        </div>
        {store.games.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#94A3B8]">
            No matches completed yet. Play a Bot or 1v1 game to record your history.
          </div>
        ) : (
          <div className="divide-y divide-[#26323F]">
            {store.games.slice(0, 20).map((g) => (
              <div
                key={g.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[#1F2933]/50"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#F1F5F9] truncate">
                    vs. {g.opponentName} {g.opponentElo ? `(${g.opponentElo})` : ''}{' '}
                    <span className="text-[#64748B] font-normal">
                      • {g.mode === 'bot' ? 'Bot' : g.mode === 'online_1v1' ? 'Online 1v1' : 'Local 1v1'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    {new Date(g.date).toLocaleDateString()} • {g.moveCount} moves • {g.termination}
                  </div>
                  {g.eloAfter != null && (
                    <div className="text-[var(--accent)]">{g.eloAfter} · {titleFor(g.eloAfter)} ({ratingChange(g)})</div>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {typeof g.accuracy === 'number' && (
                    <span className="font-mono-tabular text-[#38BDF8]">{g.accuracy}%</span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                      g.result === 'win'
                        ? 'bg-[#4ADE80]/15 text-[#4ADE80]'
                        : g.result === 'loss'
                        ? 'bg-[#E53935]/15 text-[#FCA5A5]'
                        : 'bg-[#94A3B8]/15 text-[#CBD5E1]'
                    }`}
                  >
                    {g.result}
                  </span>
                  <button
                    type="button"
                    onClick={() => onReviewGame(g)}
                    className="px-2.5 py-1 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] flex items-center gap-1 cursor-pointer"
                  >
                    <SearchCheck className="w-3.5 h-3.5 text-[#4ADE80]" />
                    Review
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

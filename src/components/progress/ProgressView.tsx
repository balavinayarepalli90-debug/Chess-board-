import React, { useMemo } from 'react';
import { Check, SearchCheck } from 'lucide-react';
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
              <li key={rank.name} aria-current={titleFor(elo) === rank.name ? 'true' : undefined}>
                {rank.name} <span>{rank.elo}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="stat-strip" aria-label="Record">
        {[
          ['Wins', String(stats.wins)],
          ['Games played', String(stats.totalGames)],
          ['Avg accuracy', stats.avgAccuracy !== null ? `${stats.avgAccuracy}%` : '—'],
          ['Bots beaten', `${beatenBots} / ${BOT_PROFILES.length}`],
        ].map(([label, value]) => (
          <div key={label}><span>{label}</span><strong>{value}</strong></div>
        ))}
      </section>

      {/* Mistake Pattern Tracker + Bot Ladder */}
      <div className="ledger">
        <section>
          <header>
            <h3>Cross-game mistake pattern tracker</h3>
            {!isPro && <span className="pro-tag">PRO</span>}
          </header>
          {!isPro ? (
            <>
              <p>Track recurring error habits across reviewed matches: hanging pieces, missed captures, missed mates, and king safety.</p>
              <button type="button" className="brass-button" onClick={() => openUpgradeModal('mistake_tracker')}>
                Unlock Pattern Tracker
              </button>
            </>
          ) : stats.totalMistakes === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              Review a completed game to start populating your mistake pattern breakdown.
            </p>
          ) : (
            <div className="pattern">
              {(Object.keys(MISTAKE_LABELS) as MistakeCategory[]).map((cat) => {
                const count = stats.mistakeTotals[cat];
                const pct = Math.round((count / stats.totalMistakes) * 100);
                return (
                  <div key={cat}>
                    <span>{MISTAKE_LABELS[cat]}</span>
                    <span className="num">{count} · {pct}%</span>
                    <i><b style={{ width: `${pct}%` }} /></i>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <section>
          <h3>Elo bot ladder</h3>
          <table className="ladder">
            <tbody>
              {BOT_PROFILES.map(bot => {
                const record = store.botProgress[bot.id];
                const won = (record?.wins ?? 0) > 0;
                return (
                  <tr key={bot.id}>
                    <td><img alt="" src={`${import.meta.env.BASE_URL}bots/${bot.id}.webp`} /></td>
                    <td>{bot.name}</td>
                    <td className="num">{bot.elo === 2000 ? '2000+' : bot.elo}</td>
                    <td className="num">{record ? `${record.wins}W ${record.draws}D ${record.losses}L` : 'Unplayed'}</td>
                    <td>{won && <Check className="tick" size={16} aria-label="Defeated" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {/* Recent Games Table */}
      <section className="matches">
        <h3>Recent matches</h3>
        {store.games.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#94A3B8]">
            No matches completed yet. Play a Bot or 1v1 game to record your history.
          </div>
        ) : (
          <div>
            {store.games.slice(0, 20).map((g) => (
              <div key={g.id} className="match-row">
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
                  <span className={`result ${g.result}`}>{g.result}</span>
                  <button type="button" onClick={() => onReviewGame(g)}>
                    <SearchCheck size={14} /> Review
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

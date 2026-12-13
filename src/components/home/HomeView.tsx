import React from 'react';
import { ArrowRight, Bot, Swords, Flame, Trophy, Sparkles, Compass } from 'lucide-react';
import { AppTab, StoredGame } from '../../types/chess';
import { useChessStore } from '../../storage/store';
import { getNextTitleProgress } from '../../rating/elo';
import { BOT_PROFILES } from '../../config/bots';
import { STARTER_PUZZLES } from '../../puzzles/starterPacks';
import { BotAvatar } from '../bots/BotAvatar';

interface HomeViewProps {
  onNavigate: (tab: AppTab) => void;
  onStartTrail: () => void;
  onReviewGame: (game: StoredGame) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  onStartTrail,
  onReviewGame,
}) => {
  const { store } = useChessStore();
  const elo = store.profile.estimatedElo;
  const titleProg = getNextTitleProgress(elo);
  const trailPuzzles = STARTER_PUZZLES.slice(0, 16);
  const completedNodes = trailPuzzles.filter((p) => store.roadwayProgress[p.id]?.completed).length;
  const totalNodes = trailPuzzles.length;
  const nextBot =
    BOT_PROFILES.find((b) => (store.botProgress[b.id]?.wins ?? 0) === 0) ?? BOT_PROFILES[1];

  const recentGames = store.games.slice(0, 3);

  return (
    <div className="max-w-[1060px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 mobile-bottom-safe space-y-5">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-5 sm:p-7">
        {/* Subtle topographic watermark on right */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 220"
          fill="none"
          className="pointer-events-none absolute right-0 top-0 h-full w-[320px] opacity-25 hidden sm:block"
        >
          <path d="M40 210 C120 140, 210 175, 310 90 C360 48, 395 25, 420 15" stroke="#C89B54" strokeWidth="1" />
          <path d="M80 220 C160 155, 240 190, 340 105 C380 72, 405 50, 420 42" stroke="#C89B54" strokeWidth="0.8" />
          <path d="M120 220 C200 170, 275 200, 370 120 C395 98, 412 80, 420 75" stroke="#A39A8E" strokeWidth="0.6" />
          <circle cx="310" cy="90" r="3" fill="#C89B54" />
          <circle cx="195" cy="155" r="2.5" stroke="#C89B54" strokeWidth="1" fill="#1A1816" />
        </svg>

        <div className="relative z-10 max-w-xl space-y-3">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#C89B54]">
            <span>{titleProg.current.code}</span>
            <span className="text-[#2B2723]">•</span>
            <span>{titleProg.current.name}</span>
            <span className="text-[#2B2723]">•</span>
            <span>{elo} Elo</span>
          </div>
          <h1 className="font-serif-editorial text-2xl sm:text-[32px] font-semibold text-[#EFEAE0] leading-[1.15]">
            Play with intention, one square at a time.
          </h1>
          <p className="text-sm text-[#A39A8E] leading-relaxed">
            Face personality-driven Elo bots with live Stockfish coaching, climb the topographic
            Puzzle Trail, or challenge a friend in a fair-play 1v1 match.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('bots')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              Play {nextBot.name} ({nextBot.elo})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('match1v1')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#161412] hover:bg-[#24201C] border border-[#2B2723] text-[#EFEAE0] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Swords className="w-4 h-4 text-[#C89B54]" />
              1v1 Friend Match
            </button>
          </div>
        </div>
      </section>

      {/* Balanced 2-Column Row on Desktop (>= 960px): Puzzle Trail + Your Rating */}
      <div className="grid grid-cols-1 min-[960px]:grid-cols-2 gap-4">
        {/* Puzzle Trail Card */}
        <section className="relative overflow-hidden rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-5 flex flex-col justify-between min-h-[220px]">
          {/* Topographic Puzzle Trail SVG Art */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 140"
            fill="none"
            className="w-full h-24 rounded-[4px] bg-[#141210] border border-[#2B2723] mb-4"
          >
            {/* Contour lines */}
            <path d="M-10 118 Q70 72 150 94 T370 46" stroke="#2B2723" strokeWidth="1" />
            <path d="M-10 96 Q80 48 165 72 T370 24" stroke="#2B2723" strokeWidth="1" />
            <path d="M-10 132 Q95 92 185 112 T370 70" stroke="#2B2723" strokeWidth="1" />
            {/* Trail path */}
            <path
              d="M28 104 C85 98, 110 56, 174 68 C236 80, 268 38, 332 42"
              stroke="#C89B54"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            {/* Waypoint nodes */}
            {[
              { cx: 28, cy: 104, done: completedNodes >= 1 },
              { cx: 102, cy: 70, done: completedNodes >= 3 },
              { cx: 174, cy: 68, done: completedNodes >= 6 },
              { cx: 254, cy: 52, done: completedNodes >= 10 },
              { cx: 332, cy: 42, done: completedNodes >= 15 },
            ].map((pt, i) => (
              <g key={i}>
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r={pt.done ? 6 : 5}
                  fill={pt.done ? '#C89B54' : '#1A1816'}
                  stroke="#C89B54"
                  strokeWidth="1.5"
                />
                {pt.done && <circle cx={pt.cx} cy={pt.cy} r="2" fill="#121110" />}
              </g>
            ))}
          </svg>

          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#C89B54]" />
                Puzzle Trail · {completedNodes}/{totalNodes} cleared
              </div>
              <h2 className="font-serif-editorial text-lg font-semibold text-[#EFEAE0] mt-1">
                Tactical Expedition
              </h2>
              <p className="text-xs text-[#A39A8E] mt-0.5">
                Four biomes from Courtyard tactics to Spire checkmates.
              </p>
            </div>

            <button
              type="button"
              onClick={onStartTrail}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
              }}
              className="px-3.5 py-2 rounded-[4px] bg-[#24201C] hover:bg-[#2E2924] border border-[#2B2723] hover:border-[#C89B54]/60 text-xs font-semibold text-[#EFEAE0] shrink-0 transition-colors cursor-pointer"
            >
              <span>Start trail</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C89B54] shrink-0" />
            </button>
          </div>
        </section>

        {/* Your Rating Card */}
        <section className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-5 flex flex-col justify-between min-h-[220px]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#C89B54]" />
                Your Rating
              </div>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="font-mono-tabular text-3xl font-bold text-[#EFEAE0]">{elo}</span>
                <span className="px-2 py-0.5 rounded-[3px] bg-[#24201C] border border-[#2B2723] text-[11px] font-mono-tabular font-semibold text-[#C89B54]">
                  {titleProg.current.code} · {titleProg.current.name}
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-[#756D63]">Streak</div>
              <div className="inline-flex items-center gap-1 font-mono-tabular text-sm font-semibold text-[#EFEAE0] mt-0.5">
                <Flame className="w-3.5 h-3.5 text-[#C89B54]" />
                {store.dailyWarmup.streak}d
              </div>
            </div>
          </div>

          {/* Progress to next title */}
          <div className="space-y-1.5 my-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#A39A8E]">
                {titleProg.next
                  ? `Next title: ${titleProg.next.name} (${titleProg.next.minElo})`
                  : 'Top title achieved'}
              </span>
              <span className="font-mono-tabular text-[#C89B54]">
                {titleProg.next ? `${titleProg.eloNeeded} Elo to go` : '100%'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#121110] border border-[#2B2723] overflow-hidden">
              <div
                className="h-full bg-[#C89B54] transition-all duration-300"
                style={{ width: `${Math.max(4, titleProg.progressPct)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#2B2723] text-xs">
            <span className="text-[#A39A8E] font-mono-tabular">
              {store.games.length} matches · {store.personalPuzzles.length} mistake drills
            </span>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="inline-flex items-center gap-1 text-[#C89B54] hover:text-[#D4A963] font-semibold whitespace-nowrap cursor-pointer"
            >
              View Progress
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Row: Next Bot Challenge + Recent Matches */}
      <div className="grid grid-cols-1 min-[960px]:grid-cols-2 gap-4">
        <section className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BotAvatar botId={nextBot.id} mood="focused" size={44} />
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E]">
                Recommended Opponent
              </div>
              <div className="text-sm font-semibold text-[#EFEAE0] truncate">
                {nextBot.name}{' '}
                <span className="font-mono-tabular text-[#C89B54]">({nextBot.elo})</span>
              </div>
              <div className="text-xs text-[#756D63] truncate">{nextBot.tagline}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('bots')}
            className="px-3 py-1.5 rounded-[4px] bg-[#24201C] hover:bg-[#2E2924] border border-[#2B2723] text-xs font-semibold text-[#EFEAE0] whitespace-nowrap cursor-pointer"
          >
            Challenge
          </button>
        </section>

        <section className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#A39A8E] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C89B54]" />
              Recent Matches
            </span>
            {recentGames.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="text-[11px] text-[#C89B54] hover:underline cursor-pointer"
              >
                All
              </button>
            )}
          </div>
          {recentGames.length === 0 ? (
            <p className="text-xs text-[#756D63]">
              No matches yet. Play a bot game to record your accuracy and unlock personalized
              mistake puzzles.
            </p>
          ) : (
            <div className="space-y-1.5">
              {recentGames.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between text-xs py-1 border-b border-[#2B2723]/60 last:border-b-0"
                >
                  <span className="text-[#EFEAE0] truncate">
                    vs. {g.opponentName}{' '}
                    <span className="font-mono-tabular text-[#756D63]">({g.moveCount}m)</span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold uppercase ${
                        g.result === 'win'
                          ? 'text-[#6F9E72]'
                          : g.result === 'loss'
                          ? 'text-[#B54B3C]'
                          : 'text-[#A39A8E]'
                      }`}
                    >
                      {g.result}
                    </span>
                    <button
                      type="button"
                      onClick={() => onReviewGame(g)}
                      className="text-[11px] text-[#C89B54] hover:underline cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

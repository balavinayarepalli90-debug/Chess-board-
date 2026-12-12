import { useState } from 'react';
import { ArrowRight, Bot, ChevronRight, ChevronUp, LockKeyhole, Puzzle, Swords, Trophy } from 'lucide-react';
import { useChessStore } from '../storage/store';
import { useEntitlements } from '../billing/useEntitlements';
import { BOT_PROFILES } from '../config/bots';
import { getTrailProgress, TRAIL } from '../puzzles/trail';
import { Rank } from './progress/Rank';
import type { AppTab } from '../types/chess';

export type Navigate = (tab: AppTab, botId?: string) => void;

export function Home({ navigate }: { navigate: Navigate }) {
  const { store } = useChessStore();
  const { canPlayBot, openUpgradeModal } = useEntitlements();
  const { solved, total } = getTrailProgress();
  const [all, setAll] = useState(false);

  return (
    <div className="lobby">
      <section className="arena">
        <div className="arena-content">
          <h2>Ready to play?</h2>
          <p>Take on a bot or challenge a friend.</p>
          <div className="quick-play">
            <button className="play-primary" onClick={() => navigate('bots')}><Bot />Play Bots</button>
            <button className="play-secondary" onClick={() => navigate('match1v1')}><Swords />Play 1v1</button>
          </div>
        </div>
      </section>

      <div className="lobby-pair">
        <button className="trail-feature" onClick={() => navigate('puzzles')}>
          <span className="feature-heading"><Puzzle /> Puzzle Trail</span>
          <span className="level-name">
            {solved === total ? 'All levels complete!' : `Level ${solved + 1} · ${TRAIL[solved].chapter.name}`}
          </span>
          <span className="trail-action">
            {solved === 0 ? 'Start trail' : solved === total ? 'Revisit trail' : 'Continue trail'} <ArrowRight size={18}/>
          </span>
        </button>
        <button className="rating-feature" onClick={() => navigate('progress')}>
          <span className="feature-heading"><Trophy /> Your Rating <ChevronRight className="ml-auto"/></span>
          <Rank elo={store.profile.estimatedElo} />
        </button>
      </div>

      <section className="roster">
        <div className="section-heading">
          <h2>Meet the Bots</h2>
          <button aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? <>Show less <ChevronUp/></> : <>View all <ArrowRight/></>}
          </button>
        </div>
        <div className={`bot-row ${all ? 'expanded' : ''}`}>
          {BOT_PROFILES.slice(0, all ? undefined : 6).map((bot, index) => {
            const locked = !canPlayBot(bot);
            return (
              <button className="bot-card" key={bot.id}
                onClick={() => locked ? openUpgradeModal(bot.id === 'grandmaster-rex' ? 'royal_bot' : 'pro_bots') : navigate('bots', bot.id)}>
                <img alt="" src={`${import.meta.env.BASE_URL}bots/${bot.id}.webp`}/>
                <strong>{bot.name}</strong>
                <span className="bot-elo">
                  <span className={`difficulty difficulty-${Math.floor(index / 2)}`} aria-hidden><i/><i/><i/></span>
                  {bot.elo} Elo
                </span>
                {locked && <span className="access-label"><LockKeyhole size={12}/>{bot.id === 'grandmaster-rex' ? 'Royal' : 'Pro'}</span>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

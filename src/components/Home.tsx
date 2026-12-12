import { useState } from 'react';
import { ArrowRight, ChevronRight, ChevronUp, LockKeyhole } from 'lucide-react';
import { useChessStore } from '../storage/store';
import { useEntitlements } from '../billing/useEntitlements';
import { BOT_PROFILES } from '../config/bots';
import { getTrailProgress, TRAIL } from '../puzzles/trail';
import { Rank } from './progress/Rank';
import { StauntonPiece } from './pieces/StauntonPieces';
import type { AppTab, PieceColor, PieceType } from '../types/chess';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const STUDY: Record<string, string> = {
  a8: 'br', c8: 'bb', e8: 'bk', h8: 'br', a7: 'bp', b7: 'bp', c7: 'bp', f7: 'bp', g7: 'bp', h7: 'bp',
  d5: 'bq', c4: 'wb', d4: 'wp', e4: 'wp', f3: 'wn', a2: 'wp', b2: 'wp', c2: 'wp', f2: 'wp', g2: 'wp', h2: 'wp',
  a1: 'wr', d1: 'wq', e1: 'wk', h1: 'wr',
};

function StudyBoard() {
  return (
    <div className="mini-board" aria-hidden>
      {RANKS.flatMap(rank => FILES.map((file, index) => {
        const piece = STUDY[file + rank];
        return (
          <span key={file + rank} className={(index + Number(rank)) % 2 ? 'walnut' : 'linen'}>
            {piece && <StauntonPiece color={piece[0] as PieceColor} type={piece[1] as PieceType} />}
          </span>
        );
      }))}
    </div>
  );
}

export type Navigate = (tab: AppTab, botId?: string) => void;

export function Home({ navigate }: { navigate: Navigate }) {
  const { store } = useChessStore();
  const { canPlayBot, openUpgradeModal } = useEntitlements();
  const { solved, total } = getTrailProgress();
  const [all, setAll] = useState(false);

  return (
    <div className="lobby">
      <section className="arena">
        <div>
          <p className="kicker">The evening table</p>
          <h2>Ready to play?</h2>
          <p>Take on a bot or challenge a friend.</p>
          <div className="quick-play">
            <button className="play-primary" onClick={() => navigate('bots')}>Play Bots</button>
            <button className="play-secondary" onClick={() => navigate('match1v1')}>Play 1v1</button>
          </div>
        </div>
        <StudyBoard />
      </section>

      <div className="lobby-pair">
        <button className="trail-feature" onClick={() => navigate('puzzles')}>
          <span className="feature-heading">Puzzle Trail</span>
          <span className="level-name">
            {solved === total ? 'All levels complete' : `Chapter ${Math.floor(solved / 5) + 1} · ${TRAIL[solved].chapter.name}`}
          </span>
          <span className="trail-action">
            {solved === 0 ? 'Start trail' : solved === total ? 'Revisit trail' : 'Continue trail'} <ArrowRight size={16}/>
          </span>
        </button>
        <button className="rating-feature" onClick={() => navigate('progress')}>
          <span className="feature-heading">Your Rating <ChevronRight className="ml-auto" size={18}/></span>
          <Rank elo={store.profile.estimatedElo} />
        </button>
      </div>

      <section>
        <div className="section-row">
          <h2>Meet the Bots</h2>
          <button aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? <>Show less <ChevronUp size={16}/></> : <>View all <ArrowRight size={16}/></>}
          </button>
        </div>
        <div className="bot-row">
          {BOT_PROFILES.slice(0, all ? undefined : 6).map(bot => {
            const locked = !canPlayBot(bot);
            return (
              <button className="bot-card" key={bot.id}
                onClick={() => locked ? openUpgradeModal(bot.tier === 'royal' ? 'royal_bot' : 'pro_bots') : navigate('bots', bot.id)}>
                <img alt="" src={`${import.meta.env.BASE_URL}bots/${bot.id}.webp`}/>
                <strong>{bot.name}</strong>
                <span className="bot-elo">{bot.elo} Elo</span>
                <span className="bot-style">{bot.tagline}</span>
                {locked && <span className="access-label"><LockKeyhole size={12}/>{bot.tier === 'royal' ? 'Royal' : 'Pro'}</span>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import { TITLES, titleFor } from '../../rating';
import { useId } from 'react';

// Each title adds a new jewel colour to the same winged club crest.
function Crest({ level }: { level: number }) {
  const id = useId();
  const [light, dark] = [
    ['#bb92ff', '#6030bc'], ['#5ddfd1', '#047d86'], ['#84c9ff', '#324bc6'],
    ['#ff8c97', '#b22665'], ['#fbd581', '#c7741d'], ['#f9efff', '#866dea'],
  ][level];
  return (
    <svg viewBox="0 0 148 112" className="crest" aria-hidden>
      <defs>
        <linearGradient id={id+'gold'} x2="0.3" y2="1">
          <stop stopColor="#fff3b6"/><stop offset=".35" stopColor="#ffca67"/>
          <stop offset=".63" stopColor="#df822d"/><stop offset="1" stopColor="#ffe593"/>
        </linearGradient>
        <linearGradient id={id+'gem'} x2=".4" y2="1">
          <stop stopColor={light}/><stop offset="1" stopColor={dark}/>
        </linearGradient>
        <g id={id+'wing'} strokeLinejoin="round">
          <path d="M43 43Q24 43 2 29Q7 51 24 53L11 50Q17 65 32 67L20 65Q30 81 52 79Z" stroke="#9f5423" strokeWidth="2" fill={`url(#${id}gold)`}/>
          <path d="M3 31Q21 44 40 44M14 53Q26 60 43 59M23 67L42 72" fill="none" stroke="#ffe6a3" strokeWidth="2.5"/>
        </g>
      </defs>
      <use href={'#'+id+'wing'}/><use href={'#'+id+'wing'} transform="translate(148 0) scale(-1 1)"/>
      <path d="M74 6 114 24 110 66Q106 87 74 104 42 87 38 66L34 24Z" fill={`url(#${id}gold)`} stroke="#8b4e25" strokeWidth="2"/>
      <path d="M74 14 106 29 103 64Q99 82 74 95 49 82 45 64L42 29Z" fill={`url(#${id}gem)`} stroke="#663660" strokeWidth="3"/>
      <path d="M74 16 44 30 47 63 74 90Z" fill="#fff" opacity=".14"/>
      <path d="M74 19 101 32 98 62Q96 76 74 89 52 76 50 62L47 32Z" stroke="#fff" strokeOpacity=".45" fill="none"/>
      <path d="M68 48a10 10 0 1 1 12 0l3 3-4 3q0 6 7 9l2 7H60l2-7q7-3 7-9l-4-3Z" fill="#543478" transform="translate(0 3)"/>
      <path d="M68 47a10 10 0 1 1 12 0l3 3-4 3q0 6 7 9l2 7H60l2-7q7-3 7-9l-4-3Z" fill="#fff9eb"/>
      <path d="M62 63h24m-17-10h10" stroke="#d8c8ea" strokeWidth="2"/>
      <path fill="#ffe19b" d="m23 15 2 6 6 2-6 2-2 6-2-6-6-2 6-2zm98 58 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>
    </svg>
  );
}

export function Rank({ elo }: { elo: number }) {
  const name = titleFor(elo);
  const level = TITLES.findIndex(rank => rank.name === name);
  const next = TITLES[level + 1];
  const base = TITLES[level].elo;
  return (
    <div className="rank">
      <div className="rank-detail">
        <Crest level={level} />
        <div><strong>{elo} <small>Elo</small></strong><span>{name}</span></div>
      </div>
      <div className="rank-track">
        <div style={{width: next ? `${Math.max(0, (elo - base)/(next.elo - base))*100}%` : '100%'}} />
      </div>
      <div className="rank-caption">
        {next ? <><span>Next: {next.name}</span><span>{next.elo} Elo</span></> : 'Highest title earned'}
      </div>
    </div>
  );
}

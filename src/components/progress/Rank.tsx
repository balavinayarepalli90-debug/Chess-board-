import { TITLES, titleFor } from '../../rating';

export function Rank({ elo }: { elo: number }) {
  const name = titleFor(elo);
  const level = TITLES.findIndex(rank => rank.name === name);
  const next = TITLES[level + 1];
  const base = TITLES[level]?.elo ?? 100;
  const width = next ? `${Math.max(0, Math.min(100, ((elo - base) / (next.elo - base)) * 100))}%` : '100%';

  return (
    <div className="rank">
      <div className="rank-row">
        <svg className="crest" viewBox="0 0 48 56" aria-hidden>
          <path d="M24 3 43 11v15c0 13-7.5 21-19 25C12.5 47 5 39 5 26V11Z" fill="none" stroke="#C89B54" strokeWidth="1.5" />
          <path d="M24 16c-3.2 0-5.5 2.4-5.5 5.4 0 4.2 5.5 10.6 5.5 10.6s5.5-6.4 5.5-10.6c0-3-2.3-5.4-5.5-5.4Z" fill="#C89B54" />
          <path d="M16 40h16" stroke="#C89B54" strokeWidth="1.5" />
        </svg>
        <div className="rank-figures">
          <strong>{elo}</strong>
          <span>Elo</span>
          <em>{name}</em>
        </div>
      </div>
      <div className="rank-track" aria-hidden><div style={{ width }} /></div>
      <p className="rank-caption">
        {next ? <><span>Next: {next.name}</span><span>{next.elo} Elo</span></> : 'Highest title earned'}
      </p>
    </div>
  );
}

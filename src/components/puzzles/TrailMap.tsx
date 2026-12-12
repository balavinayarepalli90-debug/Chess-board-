import { ArrowRight, Check, Lock, RotateCcw } from 'lucide-react';
import { CHAPTERS, TRAIL } from '../../puzzles/trail';

// Each waypoint ends a cubic segment. The same coordinates anchor the HTML
// buttons and the SVG road, including at narrow phone aspect ratios.
const waypoints = [
  [148, 598, ''],
  [320, 575, 'C207 597 232 539'],
  [500, 602, 'C380 600 422 626'],
  [673, 568, 'C561 583 594 552'],
  [830, 586, 'C727 580 767 609'],
  [819, 421, 'C960 536 961 438'],
  [666, 407, 'C758 414 734 392'],
  [500, 436, 'C610 419 563 454'],
  [336, 389, 'C436 419 395 378'],
  [173, 404, 'C274 401 226 431'],
  [183, 255, 'C56 345 60 264'],
  [342, 240, 'C249 250 275 217'],
  [509, 272, 'C402 261 434 281'],
  [677, 233, 'C581 263 602 223'],
  [843, 227, 'C739 242 791 265'],
] as const;

function pathTo(index: number) {
  return waypoints.slice(0, index + 1)
    .map(([x, y, curve]) => `${curve || 'M'} ${x} ${y}`).join(' ');
}

interface TrailMapProps {
  solved: number;
  open: (index: number) => void;
}

export function TrailMap({ solved, open }: TrailMapProps) {
  const finished = solved === TRAIL.length;
  const route = pathTo(TRAIL.length - 1);
  const cleared = pathTo(solved);

  return (
    <section className="trail-map" aria-label="Puzzle trail">
      <div className="trail-summit" />
      <div className="trail-valley" />
      <svg className="trail-road" viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true">
        <path d={route} stroke="#1c163a" strokeWidth="22" />
        <path d={route} stroke="#9475bc" strokeWidth="17" />
        <path d={route} stroke="#5d4886" strokeWidth="14" />
        <path d={route} stroke="#d2bae6" strokeWidth="3" strokeDasharray="3 10" />
        <path d={cleared} stroke="#c896ff" strokeWidth="17" />
        <path d={cleared} stroke="#9b75ec" strokeWidth="13" />
        <path d={cleared} stroke="#fff0cd" strokeWidth="4" strokeDasharray="3 10" />
      </svg>
      <div className="trail-sparks" aria-hidden="true">
        {Array.from({ length: 56 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 73) % 100}%`, top: `${32 + (i * 31) % 67}%` }} />
        ))}
      </div>

      <header className="trail-header">
        <h1>Puzzle trail</h1>
        <div className="trail-score">
          <progress aria-label="Levels solved" max={TRAIL.length} value={solved} />
          {solved} / {TRAIL.length} solved
        </div>
        <button type="button" className="trail-primary" onClick={() => open(finished ? 0 : solved)}>
          {finished ? <>Play again <RotateCcw size={16} /></> : <>
            {solved ? 'Continue' : 'Start'} level {solved + 1} <ArrowRight size={17} />
          </>}
        </button>
      </header>

      {CHAPTERS.map(({ name, topic }, index) => (
        <h2 className="trail-chapter" key={name} style={{ top: `${[73, 48, 26][index]}%` }}>
          <span>Chapter {index + 1}</span>
          {name}
          <small>{topic}</small>
        </h2>
      ))}

      {TRAIL.map((stage, index) => {
        const [x, y] = waypoints[index];
        const state = index < solved ? 'solved' : index === solved ? 'current' : 'locked';
        const label = `Level ${index + 1}: ${stage.title} · ${state}`;
        return (
          <button
            type="button"
            key={stage.id}
            aria-label={label}
            title={label}
            aria-current={state === 'current' ? 'step' : undefined}
            disabled={state === 'locked'}
            onClick={() => open(index)}
            className={`trail-node ${state}`}
            style={{ left: `${x / 10}%`, top: `${y / 7}%` }}
          >
            {index + 1}
            {state !== 'current' && (
              <span>{state === 'locked' ? <Lock /> : <Check />}</span>
            )}
          </button>
        );
      })}
    </section>
  );
}

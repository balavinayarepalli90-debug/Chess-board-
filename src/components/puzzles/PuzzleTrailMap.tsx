import React from 'react';
import { Check, Lock, Star, Compass } from 'lucide-react';
import { RoadwayNodeRecord, StarterPuzzle } from '../../types/chess';

interface PuzzleTrailMapProps {
  puzzles: StarterPuzzle[];
  progress: Record<string, RoadwayNodeRecord>;
  maxZone: 1 | 2 | 3 | 4;
  onSelectNode: (index: number) => void;
  onLockedClick: () => void;
}

const BIOMES = [
  { zone: 1, name: 'I. Courtyard', subtitle: 'Free Pieces & Hanging Material', range: [0, 3] },
  { zone: 2, name: 'II. Harbor', subtitle: 'Mate-in-1 Patterns', range: [4, 7] },
  { zone: 3, name: 'III. Citadel', subtitle: 'Forks, Pins & Defenses', range: [8, 11] },
  { zone: 4, name: 'IV. Spire', subtitle: 'Two-Move Combinations', range: [12, 15] },
] as const;

// Horizontal S-curve offsets (%) for winding topographic trail
const X_OFFSETS = [50, 32, 24, 38, 62, 74, 60, 40, 26, 36, 58, 72, 64, 46, 32, 50];

export const PuzzleTrailMap: React.FC<PuzzleTrailMapProps> = ({
  puzzles,
  progress,
  maxZone,
  onSelectNode,
  onLockedClick,
}) => {
  const trailPuzzles = puzzles.slice(0, 16);
  const completedCount = trailPuzzles.filter((p) => progress[p.id]?.completed).length;

  return (
    <div className="max-w-[760px] mx-auto px-4 pt-4 mobile-bottom-safe space-y-5">
      {/* Trail Header */}
      <div className="rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-4 flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#C89B54] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Topographic Puzzle Trail
          </div>
          <h2 className="font-serif-editorial text-xl font-semibold text-[#EFEAE0] mt-0.5">
            Tactical Expedition
          </h2>
          <p className="text-xs text-[#A39A8E] mt-0.5">
            Complete each waypoint to unlock the next stretch along the ridge.
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="font-mono-tabular text-lg font-bold text-[#EFEAE0]">
            {completedCount}/{trailPuzzles.length}
          </div>
          <div className="text-[11px] text-[#756D63]">Waypoints</div>
        </div>
      </div>

      {/* Biome Chapters */}
      <div className="space-y-4">
        {BIOMES.map((biome) => {
          const [startIdx, endIdx] = biome.range;
          const zoneNodes = trailPuzzles.slice(startIdx, endIdx + 1);
          const zoneLocked = biome.zone > maxZone;

          return (
            <section
              key={biome.zone}
              className="relative overflow-hidden rounded-[6px] bg-[#1A1816] border border-[#2B2723] p-4 sm:p-5"
            >
              {/* Topographic contour background SVG */}
              <svg
                aria-hidden="true"
                viewBox="0 0 600 320"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
              >
                <path d="M-20 60 Q140 20 300 70 T620 45" stroke="#2B2723" strokeWidth="1" />
                <path d="M-20 130 Q170 85 320 140 T620 115" stroke="#2B2723" strokeWidth="1" />
                <path d="M-20 205 Q150 165 310 215 T620 190" stroke="#2B2723" strokeWidth="1" />
                <path d="M-20 275 Q180 235 340 285 T620 265" stroke="#2B2723" strokeWidth="1" />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-2 pb-3 border-b border-[#2B2723]/80">
                <div>
                  <h3 className="font-serif-editorial text-base font-semibold text-[#EFEAE0]">
                    {biome.name}
                  </h3>
                  <p className="text-[11px] text-[#A39A8E]">{biome.subtitle}</p>
                </div>
                {zoneLocked ? (
                  <button
                    type="button"
                    onClick={onLockedClick}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#161412] border border-[#2B2723] text-[11px] text-[#C89B54] cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    Unlock Zone
                  </button>
                ) : (
                  <span className="text-[11px] font-mono-tabular text-[#756D63]">
                    Zone {biome.zone}
                  </span>
                )}
              </div>

              {/* Winding Node Path */}
              <div className="relative z-10 py-4 space-y-5">
                {zoneNodes.map((puzzle, localIdx) => {
                  const globalIdx = startIdx + localIdx;
                  const rec = progress[puzzle.id];
                  const isDone = Boolean(rec?.completed);
                  const prevDone =
                    globalIdx === 0 || Boolean(progress[trailPuzzles[globalIdx - 1].id]?.completed);
                  const isCurrent = !zoneLocked && !isDone && prevDone;
                  const isLocked = zoneLocked || (!isDone && !prevDone);
                  const xPct = X_OFFSETS[globalIdx % X_OFFSETS.length];

                  return (
                    <div
                      key={puzzle.id}
                      className="relative flex items-center"
                      style={{ paddingLeft: `calc(${xPct}% - 110px)` }}
                    >
                      <button
                        type="button"
                        onClick={() => (isLocked ? (zoneLocked ? onLockedClick() : undefined) : onSelectNode(globalIdx))}
                        disabled={isLocked && !zoneLocked}
                        className={`group flex items-center gap-3 px-3 py-2 rounded-[6px] border transition-colors text-left w-[248px] max-w-full ${
                          isCurrent
                            ? 'bg-[#24201C] border-[#C89B54] text-[#EFEAE0] cursor-pointer'
                            : isDone
                            ? 'bg-[#161412] border-[#6F9E72]/50 text-[#EFEAE0] hover:border-[#C89B54] cursor-pointer'
                            : 'bg-[#141210]/80 border-[#2B2723] text-[#756D63] cursor-not-allowed'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border font-mono-tabular text-xs font-bold ${
                            isDone
                              ? 'bg-[#6F9E72]/20 border-[#6F9E72] text-[#6F9E72]'
                              : isCurrent
                              ? 'bg-[#C89B54] border-[#C89B54] text-[#121110]'
                              : 'bg-[#1A1816] border-[#2B2723] text-[#756D63]'
                          }`}
                        >
                          {isDone ? (
                            <Check className="w-4 h-4" />
                          ) : isLocked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            globalIdx + 1
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold leading-snug line-clamp-2">
                            {puzzle.title}
                          </div>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-[10px] font-mono-tabular text-[#A39A8E]">
                              {puzzle.rating} Elo
                            </span>
                            {isDone && (
                              <span className="inline-flex items-center gap-0.5 text-[#C89B54]">
                                {[1, 2, 3].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-2.5 h-2.5 ${
                                      s <= (rec?.stars ?? 3) ? 'fill-[#C89B54]' : 'opacity-25'
                                    }`}
                                  />
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

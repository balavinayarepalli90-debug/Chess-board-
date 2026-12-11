import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Upload,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronsLeft,
  ChevronsRight,
  Volume2,
  VolumeX,
  ExternalLink,
  BookOpen,
  Target,
  Crosshair,
  Youtube,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Puzzle,
} from 'lucide-react';
import { BoardArrow, PieceColor } from '../../types/chess';
import { GRADE_META } from '../../config/themes';
import { useChessStore } from '../../storage/store';
import { analyzeFullGame, FullGameReview } from '../../coach/reviewEngine';
import { buildPersonalizedStudyPlan, PersonalizedStudyPlan } from '../../coach/studyPlan';
import { Chessboard } from '../board/Chessboard';
import { EvalBar } from '../board/EvalBar';
import { soundEngine } from '../../audio/sound';

const SAMPLE_BEGINNER_PGN = `[Event "Beginner Practice Game"]
[White "Player (329)"]
[Black "Rookie Ray (350)"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. d3 d6 6. Nc3 Bg4 7. h3 Bh5 8. Bg5 Nd4 9. g4 Bg6 10. Nxd4 Bxd4 11. Nd5 c6 12. Nxf6+ gxf6 13. Bh4 Qe7 14. c3 Bb6 15. Qf3 O-O-O 16. Bxf6 Qd7 17. Bxh8 Rxh8 18. Qf6 Rg8 19. Kg2 h5 20. f3 Bd8 21. Qxg6 Rxg6 22. d4 hxg4 23. fxg4 exd4 24. cxd4 d5 25. exd5 cxd5 26. Bd3 Rc6 27. Bf5 Re6 28. Rac1+ Kb8 29. Bxe6 Qxe6 30. Rce1 Qc6 31. Rxf7 Qc2+ 32. Rf2 Qc4 33. Re8 Kc7 34. Rf7+ Kc8 35. Rff8 Qxd4 36. Rxd8+ Kc7 37. Rc8+ Kb6 38. Rf2 Qe4+ 39. Kg1 d4 40. Rcc2 d3 41. Rcd2 Qe3 42. Kg2 Qe4+ 43. Rf3 Qe1 44. Rdxd3 Qe2+ 45. Kg3 Qxb2 46. Rb3+ Qxb3 47. axb3`;

interface GameplayReplayViewProps {
  onGoToPuzzles: () => void;
}

export const GameplayReplayView: React.FC<GameplayReplayViewProps> = ({ onGoToPuzzles }) => {
  const { store, addPersonalPuzzles } = useChessStore();

  const [pgnInput, setPgnInput] = useState('');
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ cur: 0, total: 0 });
  const [review, setReview] = useState<FullGameReview | null>(null);
  const [studyPlan, setStudyPlan] = useState<PersonalizedStudyPlan | null>(null);
  const [analyzedPgn, setAnalyzedPgn] = useState('');

  // Footage playback controls
  const [plyIndex, setPlyIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [rightTab, setRightTab] = useState<'commentary' | 'study'>('commentary');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runUploadAnalysis = async (rawPgn: string, color: PieceColor) => {
    const cleaned = rawPgn.trim();
    if (!cleaned) {
      setUploadError('Upload a .pgn file, paste a PGN game, or load the sample match.');
      return;
    }
    setUploadError(null);
    setAnalyzing(true);
    setIsPlaying(false);
    setReview(null);
    setStudyPlan(null);
    setRightTab('commentary');

    try {
      const res = await analyzeFullGame({
        pgn: cleaned,
        playerColor: color,
        opponentElo: store.profile.estimatedElo,
        sourceGameId: `upload-${Date.now()}`,
        depth: 8,
        onProgress: (cur, total) => setProgress({ cur, total }),
      });

      if (res.annotations.length === 0) {
        setUploadError('No valid chess moves found in that PGN. Check the format and try again.');
        setAnalyzing(false);
        return;
      }

      const plan = buildPersonalizedStudyPlan({
        review: res,
        pgn: cleaned,
        playerColor: color,
        estimatedElo: res.estimatedGameElo,
      });

      setReview(res);
      setStudyPlan(plan);
      setAnalyzedPgn(cleaned);
      setPlyIndex(0);
      if (res.extractedPuzzles.length > 0) {
        addPersonalPuzzles(res.extractedPuzzles);
      }
      // Auto-start footage playback from Move 1
      setIsPlaying(true);
    } catch {
      setUploadError('Could not parse that PGN file. Make sure it contains standard chess notation.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setPgnInput(text);
      runUploadAnalysis(text, playerColor);
    };
    reader.readAsText(file);
  };

  // Auto-advance game footage playback
  useEffect(() => {
    if (!isPlaying || !review) return;
    const total = review.annotations.length;
    if (plyIndex >= total) {
      setIsPlaying(false);
      setRightTab('study'); // Reveal end-of-game study plan automatically when footage finishes!
      return;
    }

    const currAnn = plyIndex > 0 ? review.annotations[plyIndex - 1] : null;
    const isKeyMoment =
      currAnn &&
      currAnn.color === playerColor &&
      (currAnn.grade === 'blunder' || currAnn.grade === 'mistake' || currAnn.grade === 'brilliant');

    // Pause slightly longer on key mistakes/brilliancies so the player can read why
    const baseMs = isKeyMoment ? 2800 : 1450;
    const delayMs = Math.max(450, Math.round(baseMs / speed));

    const timer = window.setTimeout(() => {
      const nextPly = plyIndex + 1;
      setPlyIndex(nextPly);
      const nextAnn = review.annotations[nextPly - 1];
      if (nextAnn) {
        if (nextAnn.grade === 'blunder') soundEngine.play('blunder');
        else if (nextAnn.grade === 'brilliant') soundEngine.play('brilliant');
        else if (nextAnn.san.includes('x')) soundEngine.play('capture');
        else soundEngine.play('move');
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, plyIndex, review, speed, playerColor]);

  // Optional Web Speech API voice commentary as footage plays
  useEffect(() => {
    if (!voiceEnabled || !review || plyIndex === 0) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const ann = review.annotations[plyIndex - 1];
    if (!ann || ann.color !== playerColor) return;
    if (
      ann.grade === 'blunder' ||
      ann.grade === 'mistake' ||
      ann.grade === 'brilliant' ||
      ann.grade === 'great' ||
      ann.isOpeningPrincipleGood
    ) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        `Move ${ann.moveNumber}. ${ann.explanation}`
      );
      utter.rate = Math.min(1.4, Math.max(0.85, speed));
      window.speechSynthesis.speak(utter);
    }
  }, [voiceEnabled, plyIndex, review, playerColor, speed]);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const currentAnn = review && plyIndex > 0 ? review.annotations[plyIndex - 1] : null;
  const currentFen = currentAnn
    ? currentAnn.fenAfter
    : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const arrows: BoardArrow[] = useMemo(() => {
    if (!currentAnn) return [];
    const out: BoardArrow[] = [];
    if (currentAnn.grade === 'blunder' || currentAnn.grade === 'mistake') {
      out.push({ from: currentAnn.from, to: currentAnn.to, color: '#E53935' });
      if (currentAnn.bestMoveUci.length >= 4) {
        out.push({
          from: currentAnn.bestMoveUci.slice(0, 2),
          to: currentAnn.bestMoveUci.slice(2, 4),
          color: '#4ADE80',
        });
      }
    } else if (currentAnn.grade === 'best' || currentAnn.grade === 'brilliant' || currentAnn.grade === 'great') {
      out.push({ from: currentAnn.from, to: currentAnn.to, color: '#4ADE80' });
    }
    return out;
  }, [currentAnn]);

  // Upload landing screen (before a game is analyzed)
  if (!review && !analyzing) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
        <div className="p-5 rounded-md bg-[#182028] border border-[#26323F] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-semibold text-[#F1F5F9]">
                Upload Gameplay Replay &amp; Study Coach
              </h1>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Upload a PGN file or paste any match from Chess.com or Lichess. Watch your game
                footage play move-by-move with plain-English coaching, then get a tailored plan of
                tactics, openings, focus areas, and YouTube lessons.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPgnInput(SAMPLE_BEGINNER_PGN);
                setFileName('Sample 350 Elo Game.pgn');
                runUploadAnalysis(SAMPLE_BEGINNER_PGN, 'w');
              }}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#4ADE80] cursor-pointer"
            >
              Try Sample Game
            </button>
          </div>

          {/* File Drop / Picker */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="p-6 rounded-md bg-[#0F1419] border border-dashed border-[#334155] hover:border-[#4ADE80]/60 transition-colors text-center cursor-pointer space-y-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pgn,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <Upload className="w-6 h-6 text-[#4ADE80] mx-auto" />
            <div className="text-sm font-medium text-[#F1F5F9]">
              {fileName ? `Loaded: ${fileName}` : 'Click to upload a .pgn game file'}
            </div>
            <div className="text-xs text-[#94A3B8]">
              Works with PGN exports from Chess.com, Lichess, or Chess-board-
            </div>
          </div>

          {/* Side selector + Paste PGN */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#94A3B8] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Or paste PGN moves directly
              </label>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#94A3B8]">You played:</span>
                {(['w', 'b'] as PieceColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPlayerColor(c)}
                    className={`px-2.5 py-1 rounded border cursor-pointer ${
                      playerColor === c
                        ? 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/50 font-medium'
                        : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                    }`}
                  >
                    {c === 'w' ? 'White' : 'Black'}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={5}
              value={pgnInput}
              onChange={(e) => setPgnInput(e.target.value)}
              placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 ..."
              className="w-full p-3 rounded bg-[#0F1419] border border-[#26323F] text-xs font-mono-tabular text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#4ADE80]"
            />
          </div>

          {uploadError && <div className="text-xs text-[#E53935]">{uploadError}</div>}

          <button
            type="button"
            onClick={() => runUploadAnalysis(pgnInput, playerColor)}
            className="w-full py-2.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
          >
            Analyze &amp; Play Annotated Game Footage
          </button>
        </div>
      </div>
    );
  }

  // Analyzing progress screen
  if (analyzing || !review) {
    return (
      <div className="max-w-md mx-auto my-16 p-6 rounded-md bg-[#182028] border border-[#26323F] text-center space-y-3">
        <div className="text-sm font-semibold text-[#F1F5F9]">
          Examining Uploaded Gameplay...
        </div>
        <p className="text-xs text-[#94A3B8]">
          Grading every move, detecting blunders &amp; strong habits, and building your study plan.
        </p>
        <div className="w-full h-2 rounded bg-[#0F1419] overflow-hidden border border-[#26323F]">
          <div
            className="h-full bg-[#4ADE80] transition-all duration-200"
            style={{
              width: `${
                progress.total > 0 ? Math.round((progress.cur / progress.total) * 100) : 12
              }%`,
            }}
          />
        </div>
        <div className="text-xs font-mono-tabular text-[#94A3B8]">
          Move {progress.cur} / {progress.total || '?'}
        </div>
      </div>
    );
  }

  const totalPlies = review.annotations.length;
  const isPositiveMove =
    currentAnn &&
    (currentAnn.grade === 'brilliant' ||
      currentAnn.grade === 'best' ||
      currentAnn.grade === 'great' ||
      currentAnn.grade === 'good');

  return (
    <div className="h-full w-full max-w-[1340px] mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)_410px] gap-4 items-start">
      {/* Eval Bar */}
      <div className="hidden lg:flex h-[580px] pt-10 pb-14">
        <EvalBar
          cp={currentAnn?.evalAfterCp ?? 20}
          mate={currentAnn?.mateAfter ?? null}
          orientation={playerColor}
        />
      </div>

      {/* Center Stage: Annotated Footage Player */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full max-w-[580px] flex flex-col gap-2">
          {/* Top Replay Header */}
          <div className="px-3 py-2 rounded-md bg-[#182028] border border-[#26323F] flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F1F5F9]">
              Annotated Game Footage ({review.accuracy}% Accuracy)
            </span>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setReview(null);
                setStudyPlan(null);
              }}
              className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            >
              Upload Another Game
            </button>
          </div>

          {/* Board */}
          <Chessboard
            fen={currentFen}
            orientation={playerColor}
            themeId={store.profile.boardTheme}
            interactive={false}
            lastMove={currentAnn ? { from: currentAnn.from, to: currentAnn.to } : null}
            moveBadge={currentAnn ? { square: currentAnn.to, grade: currentAnn.grade } : null}
            arrows={arrows}
            onMove={() => {}}
          />

          {/* Video-Style Footage Scrubber & Transport Controls */}
          <div className="p-3 rounded-md bg-[#182028] border border-[#26323F] space-y-2.5">
            {/* Scrubber bar with move-grade color ticks */}
            <div className="space-y-1">
              <div className="flex items-center gap-0.5 h-3 w-full">
                {review.annotations.map((ann) => {
                  const active = ann.ply === plyIndex;
                  const passed = ann.ply <= plyIndex;
                  const isMistake = ann.grade === 'blunder' || ann.grade === 'mistake';
                  return (
                    <button
                      key={ann.ply}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setPlyIndex(ann.ply);
                      }}
                      title={`Move ${ann.moveNumber} ${ann.san} (${GRADE_META[ann.grade].label})`}
                      className="flex-1 h-full rounded-[2px] transition-opacity cursor-pointer"
                      style={{
                        backgroundColor: isMistake
                          ? GRADE_META[ann.grade].color
                          : passed
                          ? '#4ADE80'
                          : '#26323F',
                        opacity: active ? 1 : passed ? 0.85 : 0.45,
                      }}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
                <span>
                  Move {currentAnn ? `${currentAnn.moveNumber}. ${currentAnn.san}` : 'Start'}
                </span>
                <span>
                  {plyIndex} / {totalPlies} plies
                </span>
              </div>
            </div>

            {/* Playback buttons + Speed + Voice */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlyIndex(0);
                  }}
                  className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
                  title="Start"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlyIndex((p) => Math.max(0, p - 1));
                  }}
                  className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
                  title="Previous move"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (plyIndex >= totalPlies) setPlyIndex(0);
                    setIsPlaying((p) => !p);
                  }}
                  className="px-3 py-1.5 rounded bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : plyIndex >= totalPlies ? 'Replay' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlyIndex((p) => Math.min(totalPlies, p + 1));
                  }}
                  className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
                  title="Next move"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlyIndex(totalPlies);
                    setRightTab('study');
                  }}
                  className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
                  title="Jump to End & Study Plan"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {([0.5, 1, 1.5, 2] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2 py-1 rounded text-[11px] font-mono-tabular border cursor-pointer ${
                      speed === s
                        ? 'bg-[#1F2933] text-[#4ADE80] border-[#4ADE80]/50'
                        : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setVoiceEnabled((v) => !v)}
                  className={`p-1.5 rounded border cursor-pointer ${
                    voiceEnabled
                      ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/50'
                      : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                  }`}
                  title={voiceEnabled ? 'Voice narration ON' : 'Enable voice narration'}
                >
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: Live Move Commentary <-> End-of-Match Study Plan */}
      <div className="w-full bg-[#182028] border border-[#26323F] rounded-md overflow-hidden flex flex-col max-h-[700px]">
        <div className="grid grid-cols-2 border-b border-[#26323F]">
          <button
            type="button"
            onClick={() => setRightTab('commentary')}
            className={`py-2.5 text-xs font-semibold border-r border-[#26323F] cursor-pointer ${
              rightTab === 'commentary'
                ? 'bg-[#1F2933] text-[#F1F5F9]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Live Commentary
          </button>
          <button
            type="button"
            onClick={() => setRightTab('study')}
            className={`py-2.5 text-xs font-semibold cursor-pointer ${
              rightTab === 'study'
                ? 'bg-[#1F2933] text-[#4ADE80]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            End Study Plan
          </button>
        </div>

        {rightTab === 'commentary' ? (
          <div className="p-4 space-y-4 overflow-y-auto">
            {/* Active Move Breakdown */}
            <div className="p-3.5 rounded bg-[#0F1419] border border-[#26323F] space-y-2">
              {currentAnn ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[11px] font-bold text-white"
                        style={{ backgroundColor: GRADE_META[currentAnn.grade].color }}
                      >
                        {GRADE_META[currentAnn.grade].symbol} {GRADE_META[currentAnn.grade].label}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#F1F5F9]">
                        {currentAnn.moveNumber}. {currentAnn.san}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#94A3B8]">
                      {currentAnn.color === playerColor ? 'Your move' : 'Opponent'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    {isPositiveMove ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                        <span className="text-[#4ADE80]">Why this was good</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-[#FB8C00]" />
                        <span className="text-[#FB8C00]">Why this was a mistake</span>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{currentAnn.explanation}</p>

                  {currentAnn.bestMoveSan &&
                    (currentAnn.grade === 'blunder' || currentAnn.grade === 'mistake') && (
                      <div className="text-[11px] text-[#4ADE80] font-mono-tabular pt-1 border-t border-[#26323F]">
                        Better move shown in green: {currentAnn.bestMoveSan}
                      </div>
                    )}
                </>
              ) : (
                <p className="text-xs text-[#94A3B8]">
                  Press Play to watch the annotated match footage. Mistakes pause briefly with red
                  and green comparison arrows.
                </p>
              )}
            </div>

            {/* Key Mistakes Quick-Jump List */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#F1F5F9]">
                Key Mistakes in This Game ({review.keyMistakes.length})
              </div>
              {review.keyMistakes.length === 0 ? (
                <div className="text-xs text-[#94A3B8]">No major mistakes found.</div>
              ) : (
                review.keyMistakes.map((m) => (
                  <button
                    key={m.ply}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPlyIndex(m.ply);
                    }}
                    className="w-full text-left p-2.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] space-y-0.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-semibold text-[#F1F5F9]">
                        Move {m.moveNumber}: {m.san}
                      </span>
                      <span
                        className="text-[10px] font-bold"
                        style={{ color: GRADE_META[m.grade].color }}
                      >
                        {GRADE_META[m.grade].label}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">{m.explanation}</div>
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setRightTab('study')}
              className="w-full py-2 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
            >
              View Personalized Study Plan &amp; YouTube Videos
            </button>
          </div>
        ) : (
          /* End-of-Game Study Plan Tab */
          <div className="p-4 space-y-4 overflow-y-auto">
            {studyPlan && (
              <>
                <div className="p-3 rounded bg-[#0F1419] border border-[#4ADE80]/30 text-xs text-[#CBD5E1] leading-relaxed">
                  {studyPlan.headline}
                </div>

                {/* 1. What You Should Focus On */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-[#4ADE80]" />
                    What You Should Focus On
                  </div>
                  {studyPlan.focusAreas.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded bg-[#0F1419] border border-[#26323F] space-y-1"
                    >
                      <div className="text-xs font-semibold text-[#F1F5F9]">{f.title}</div>
                      <div className="text-[11px] text-[#94A3B8] leading-relaxed">{f.detail}</div>
                    </div>
                  ))}
                </div>

                {/* 2. Tactics to Use & Practice */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Tactics to Practice Next
                  </div>
                  <div className="space-y-1.5">
                    {studyPlan.tactics.map((t, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded bg-[#0F1419] border border-[#26323F] flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-medium text-[#F1F5F9]">{t.name}</div>
                          <div className="text-[11px] text-[#94A3B8]">{t.reason}</div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                            t.priority === 'High'
                              ? 'bg-[#E53935]/15 text-[#FCA5A5]'
                              : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                          }`}
                        >
                          {t.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Recommended Openings */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#4ADE80]" />
                    Recommended Openings
                  </div>
                  {studyPlan.openings.map((o, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded bg-[#0F1419] border border-[#26323F] space-y-0.5"
                    >
                      <div className="text-xs font-semibold text-[#F1F5F9]">
                        {o.name}{' '}
                        <span className="text-[10px] font-normal text-[#94A3B8]">({o.side})</span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">{o.reason}</div>
                    </div>
                  ))}
                </div>

                {/* 4. Curated YouTube Videos */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <Youtube className="w-3.5 h-3.5 text-[#E53935]" />
                    Recommended YouTube Videos
                  </div>
                  <div className="space-y-1.5">
                    {studyPlan.youtubeVideos.map((v, idx) => (
                      <a
                        key={idx}
                        href={v.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-2.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] space-y-0.5 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F1F5F9]">{v.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                        </div>
                        <div className="text-[11px] text-[#4ADE80]">
                          {v.channel} • {v.topic}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">{v.reason}</div>
                      </a>
                    ))}
                  </div>
                </div>

                {review.extractedPuzzles.length > 0 && (
                  <button
                    type="button"
                    onClick={onGoToPuzzles}
                    className="w-full py-2 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Puzzle className="w-3.5 h-3.5" />
                    Practice {review.extractedPuzzles.length} Extracted Mistakes in Puzzles
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

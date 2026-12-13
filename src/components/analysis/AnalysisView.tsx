import React, { useState, useRef, useEffect } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, Copy, Check, FlipVertical, Lock, RotateCcw, Upload } from 'lucide-react';
import { BoardArrow, PieceColor, PieceType } from '../../types/chess';
import { useChessStore } from '../../storage/store';
import { useEntitlements } from '../../billing/useEntitlements';
import { Chessboard } from '../board/Chessboard';
import { EvalBar } from '../board/EvalBar';
import { EngineLine, getCoachEngine } from '../../engine/StockfishClient';
import { soundEngine } from '../../audio/sound';

interface AnalysisViewProps {
  onBack?: () => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({ onBack }) => {
  const { store } = useChessStore();
  const { isPro, openUpgradeModal } = useEntitlements();

  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [cp, setCp] = useState(20);
  const [mate, setMate] = useState<number | null>(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedPgn, setCopiedPgn] = useState(false);

  useEffect(() => {
    if (!isPro) return;
    let active = true;
    getCoachEngine()
      .search(fen, { depth: 12, multiPv: 3 })
      .then((res) => {
        if (!active) return;
        setLines(res.lines);
        setCp(res.cp);
        setMate(res.mate);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fen, isPro]);

  if (!isPro) {
    return (
      <div className="max-w-lg mx-auto my-12 px-4">
        <div className="p-6 rounded-[6px] bg-[#1A1816] border border-[#2B2723] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-serif-editorial text-base font-semibold text-[#EFEAE0]">
              <Lock className="w-4 h-4 text-[#C89B54]" />
              Analysis Sandbox (Tactician+)
            </div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#161412] hover:bg-[#24201C] border border-[#2B2723] text-xs text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
          </div>
          <p className="text-xs text-[#A39A8E] leading-relaxed">
            Import any FEN or PGN, explore MultiPV engine variations side-by-side, and export
            annotated PGNs. Unlock with Tactician or try it via Membership Tier in Settings.
          </p>
          <button
            type="button"
            onClick={() => openUpgradeModal('analysis_sandbox')}
            className="px-4 py-2 rounded-[4px] text-xs font-semibold bg-[#C89B54] hover:bg-[#D4A963] text-[#121110] cursor-pointer"
          >
            View Membership Plans
          </button>
        </div>
      </div>
    );
  }

  const handleMove = (from: string, to: string, promo?: PieceType) => {
    const c = chessRef.current;
    try {
      const m = c.move({ from, to, promotion: promo ?? 'q' });
      if (!m) return false;
      soundEngine.play(m.captured ? 'capture' : 'move');
      setFen(c.fen());
      return true;
    } catch {
      return false;
    }
  };

  const handleImport = () => {
    setImportError(null);
    const trimmed = importText.trim();
    if (!trimmed) return;
    const c = new Chess();
    try {
      // Try FEN first
      c.load(trimmed);
      chessRef.current = c;
      setFen(c.fen());
      setImportText('');
      return;
    } catch {
      // Try PGN
      try {
        c.loadPgn(trimmed);
        chessRef.current = c;
        setFen(c.fen());
        setImportText('');
      } catch {
        setImportError('Invalid FEN or PGN format.');
      }
    }
  };

  const topLine = lines[0];
  const arrows: BoardArrow[] =
    topLine?.firstMove && topLine.firstMove.length >= 4
      ? [{ from: topLine.firstMove.slice(0, 2), to: topLine.firstMove.slice(2, 4), color: '#4ADE80' }]
      : [];

  return (
    <div className="h-full w-full max-w-[1320px] mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)_360px] gap-4 items-start">
      <div className="hidden lg:flex h-[580px]">
        <EvalBar cp={cp} mate={mate} orientation={orientation} />
      </div>

      <div className="flex flex-col items-center">
        <div className="w-full max-w-[580px] space-y-2">
          <Chessboard
            fen={fen}
            orientation={orientation}
            themeId={store.profile.boardTheme}
            interactive={true}
            allowedColors={['w', 'b']}
            autoQueen={store.profile.autoQueen}
            arrows={arrows}
            onMove={handleMove}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                chessRef.current.undo();
                setFen(chessRef.current.fen());
              }}
              className="px-3 py-1.5 rounded text-xs bg-[#182028] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="px-3 py-1.5 rounded text-xs bg-[#182028] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] flex items-center gap-1.5 cursor-pointer"
            >
              <FlipVertical className="w-3.5 h-3.5" />
              Flip
            </button>
            <button
              type="button"
              onClick={() => {
                chessRef.current = new Chess();
                setFen(chessRef.current.fen());
              }}
              className="px-3 py-1.5 rounded text-xs bg-[#182028] hover:bg-[#1F2933] border border-[#26323F] text-[#F1F5F9] cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(chessRef.current.pgn() || fen).catch(() => {});
                setCopiedPgn(true);
                window.setTimeout(() => setCopiedPgn(false), 1800);
              }}
              className="ml-auto px-3 py-1.5 rounded text-xs bg-[#182028] hover:bg-[#1F2933] border border-[#26323F] text-[#4ADE80] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedPgn ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPgn ? 'Copied PGN' : 'Export PGN'}
            </button>
          </div>
        </div>
      </div>

      {/* Engine Lines + FEN/PGN Import */}
      <div className="w-full bg-[#182028] border border-[#26323F] rounded-md p-4 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F5F9] mb-2">
            Stockfish MultiPV Lines
          </h3>
          <div className="space-y-1.5">
            {lines.length === 0 ? (
              <div className="text-xs text-[#64748B]">Calculating engine lines...</div>
            ) : (
              lines.map((line) => (
                <div
                  key={line.multipv}
                  className="p-2 rounded bg-[#0F1419] border border-[#26323F] text-xs font-mono-tabular flex items-start gap-2"
                >
                  <span className="font-semibold text-[#4ADE80] w-12 shrink-0">
                    {line.mate !== null
                      ? `M${Math.abs(line.mate)}`
                      : `${line.cp >= 0 ? '+' : ''}${(line.cp / 100).toFixed(1)}`}
                  </span>
                  <span className="text-[#CBD5E1] break-all">
                    {line.pv.slice(0, 6).join(' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-[#26323F] pt-3">
          <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
            Import FEN or PGN
          </div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste a FEN string or PGN game..."
            className="w-full p-2 rounded bg-[#0F1419] border border-[#26323F] text-xs font-mono-tabular text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#4ADE80]"
          />
          {importError && <div className="text-xs text-[#E53935]">{importError}</div>}
          <button
            type="button"
            onClick={handleImport}
            className="w-full py-2 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
          >
            Load Position
          </button>
        </div>
      </div>
    </div>
  );
};

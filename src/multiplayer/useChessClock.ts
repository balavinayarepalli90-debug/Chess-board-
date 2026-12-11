import { useState, useEffect, useRef, useCallback } from 'react';
import { PieceColor, TimeControl } from '../types/chess';
import { soundEngine } from '../audio/sound';

export function formatClockMs(ms: number): string {
  if (ms <= 0) return '0:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (ms < 10_000) {
    const tenths = Math.floor((ms % 1000) / 100);
    return `${mins}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${tenths}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface UseChessClockOptions {
  timeControl: TimeControl;
  activeTurn: PieceColor;
  running: boolean;
  onFlag: (loser: PieceColor) => void;
}

export function useChessClock({
  timeControl,
  activeTurn,
  running,
  onFlag,
}: UseChessClockOptions) {
  const isUntimed = timeControl.initialMs <= 0;
  const [whiteMs, setWhiteMs] = useState(timeControl.initialMs);
  const [blackMs, setBlackMs] = useState(timeControl.initialMs);

  const whiteRef = useRef(timeControl.initialMs);
  const blackRef = useRef(timeControl.initialMs);
  const lastTickRef = useRef<number | null>(null);
  const flaggedRef = useRef(false);
  const lowTimeBeepRef = useRef<{ w: boolean; b: boolean }>({ w: false, b: false });

  const resetClocks = useCallback((tc: TimeControl) => {
    whiteRef.current = tc.initialMs;
    blackRef.current = tc.initialMs;
    setWhiteMs(tc.initialMs);
    setBlackMs(tc.initialMs);
    lastTickRef.current = null;
    flaggedRef.current = false;
    lowTimeBeepRef.current = { w: false, b: false };
  }, []);

  const syncClocks = useCallback((wMs: number, bMs: number) => {
    whiteRef.current = wMs;
    blackRef.current = bMs;
    setWhiteMs(wMs);
    setBlackMs(bMs);
    lastTickRef.current = performance.now();
  }, []);

  const applyIncrement = useCallback(
    (mover: PieceColor) => {
      if (isUntimed || timeControl.incrementMs <= 0) return;
      if (mover === 'w') {
        whiteRef.current += timeControl.incrementMs;
        setWhiteMs(whiteRef.current);
      } else {
        blackRef.current += timeControl.incrementMs;
        setBlackMs(blackRef.current);
      }
    },
    [isUntimed, timeControl.incrementMs]
  );

  // Monotonic performance.now() tick loop — drift-free across tab switches
  useEffect(() => {
    if (isUntimed || !running) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const prev = lastTickRef.current ?? now;
      const delta = Math.max(0, now - prev);
      lastTickRef.current = now;

      if (activeTurn === 'w') {
        whiteRef.current = Math.max(0, whiteRef.current - delta);
        setWhiteMs(whiteRef.current);
        if (whiteRef.current <= 10_000 && !lowTimeBeepRef.current.w && whiteRef.current > 0) {
          lowTimeBeepRef.current.w = true;
          soundEngine.play('lowtime');
        }
        if (whiteRef.current <= 0 && !flaggedRef.current) {
          flaggedRef.current = true;
          onFlag('w');
        }
      } else {
        blackRef.current = Math.max(0, blackRef.current - delta);
        setBlackMs(blackRef.current);
        if (blackRef.current <= 10_000 && !lowTimeBeepRef.current.b && blackRef.current > 0) {
          lowTimeBeepRef.current.b = true;
          soundEngine.play('lowtime');
        }
        if (blackRef.current <= 0 && !flaggedRef.current) {
          flaggedRef.current = true;
          onFlag('b');
        }
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [isUntimed, running, activeTurn, onFlag]);

  return {
    whiteMs,
    blackMs,
    getSnapshot: () => ({ whiteMs: whiteRef.current, blackMs: blackRef.current }),
    resetClocks,
    syncClocks,
    applyIncrement,
  };
}

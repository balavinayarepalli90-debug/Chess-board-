import { useEffect, useState } from 'react';
import { AudioLines } from 'lucide-react';

const voices: Record<string, [pitch: number, rate: number]> = {
  'pawn-pip': [1.4, 1.09],
  'rookie-ray': [1.09, 1.04],
  'casual-cora': [1.18, .89],
  'club-sam': [.75, .94],
  'tactician-tara': [1.12, 1.12],
  'steady-victor': [.86, .88],
  'sharp-nadia': [1, 1.07],
  'master-aria': [1.17, .93],
  'grandmaster-rex': [.68, .86],
};

export function RivalVoice({ botId, message }: { botId: string; message: string }) {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = 'en-US';
    [utterance.pitch, utterance.rate] = voices[botId] ?? [1, 1];
    utterance.onerror = () => {
      setEnabled(false);
      setFailed(true);
    };
    // A quick bot response can replace the player's move reaction.
    const timer = window.setTimeout(() => speechSynthesis.speak(utterance), 240);
    return () => {
      clearTimeout(timer);
      utterance.onerror = null;
      speechSynthesis.cancel();
    };
  }, [enabled, message, botId]);

  if (!('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window)) return null;
  if (failed) return <span className="text-xs text-[var(--muted)]" role="status">No voice available</span>;
  return (
    <button className="rv-icon ml-auto" aria-pressed={enabled} title="Read rival messages aloud"
      aria-label="Read rival messages aloud" onClick={() => setEnabled(!enabled)}>
      <AudioLines size={18} color={enabled ? 'var(--accent)' : 'currentColor'}/>
    </button>
  );
}

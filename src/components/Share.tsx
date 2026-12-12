import { useEffect, useRef, useState } from 'react';
import { Copy, Download, X } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { useChessStore } from '../storage/store';

export function Share({ close }: { close: () => void }) {
  const { store: { profile } } = useChessStore();
  const modal = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [target, setTarget] = useState('Website');
  const [status, setStatus] = useState('');
  // Keep the Pages subdirectory, but never forward incoming room codes or names.
  const url = new URL(window.location.pathname, window.location.origin);
  if (target === 'Friend invite') {
    url.searchParams.set('addFriend', profile.friendCode);
    url.searchParams.set('name', profile.displayName.slice(0, 40));
  }
  if (target === 'Puzzle Trail') url.searchParams.set('trail', '1');

  useEffect(() => { modal.current?.showModal(); }, []);
  function download() {
    if (!canvas.current) return;
    const anchor = document.createElement('a');
    anchor.download = `knightfall-${target.toLowerCase().replace(' ', '-')}.png`;
    anchor.href = canvas.current.toDataURL();
    anchor.click();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href);
      setStatus('Link copied');
    } catch {
      setStatus('Select and copy the link above.');
    }
  }
  return (
    <dialog ref={modal} className="club-dialog share" onCancel={close}
      onClick={e => { if (e.target === modal.current) close(); }} aria-labelledby="share-title">
      <div>
        <div className="section-heading">
          <h2 id="share-title">Share Knightfall</h2>
          <button aria-label="Close" onClick={close}><X/></button>
        </div>
        <div className="qr-types">
          {['Website', 'Puzzle Trail', 'Friend invite'].map(item => (
            <button key={item} aria-pressed={target === item}
              onClick={() => { setTarget(item); setStatus(''); }}>{item}</button>
          ))}
        </div>
        <QRCodeCanvas ref={canvas} value={url.href} size={768} level="M" marginSize={4}
          fgColor="#161526" title={`${target} QR code`} style={{width: 'min(100%, 232px)', height: 'auto'}}/>
        <p>{target === 'Friend invite' ? 'Scan to add you as a friend. Includes your name and friend code.' : `Scan to open ${target === 'Website' ? 'Knightfall' : 'the Puzzle Trail'}.`}</p>
        <input readOnly aria-label="Share link" onFocus={e => e.target.select()} value={url.href}/>
        <div className="quick-play">
          <button className="play-primary" onClick={download}><Download/>Save PNG</button>
          <button className="play-secondary" onClick={copy}><Copy/>Copy link</button>
        </div>
        <p role="status">{status}</p>
      </div>
    </dialog>
  );
}

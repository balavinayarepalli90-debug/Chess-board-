import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './membership.css';

interface ClubDialogProps {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}

export function ClubDialog({ title, onClose, wide, children }: ClubDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`kf-dialog ${wide ? 'max-w-[58rem]' : 'max-w-md'}`}
      aria-labelledby={heading}
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={event => event.stopPropagation()}
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-6 sm:py-4">
          <h2 id={heading} className="text-xl font-semibold tracking-tight">{title}</h2>
          <button
            type="button"
            aria-label={`Close ${title.toLowerCase()}`}
            className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-full text-[var(--muted)] hover:bg-white/5 hover:text-white"
            onClick={onClose}
          >
            <X aria-hidden size={20} />
          </button>
        </header>
        <div className="space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </div>
      </div>
    </dialog>
  );
}

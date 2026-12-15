import React from 'react';

interface KnightfallMarkProps {
  className?: string;
}

/**
 * Minimalist 1.5px-stroke geometric chess knight mark in burnished brass (#C89B54).
 */
export const KnightfallMark: React.FC<KnightfallMarkProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4 17.5L5.5 8.5L9.5 12L12 6.5L14.5 12L18.5 8.5L20 17.5H4Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5.5 20H18.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

interface KnightfallWordmarkProps {
  compact?: boolean;
}

export const KnightfallLogo: React.FC<KnightfallWordmarkProps> = ({ compact = false }) => (
  <div className="inline-flex items-center gap-2.5 select-none">
    <span className="inline-flex items-center justify-center w-7 h-7 rounded-[6px] bg-[#5C8D4E] text-[#141311] shrink-0 shadow-sm">
      <KnightfallMark className="w-4 h-4" />
    </span>
    {!compact && (
      <span className="text-[15px] font-semibold tracking-tight text-[#F2EFE9] leading-none">
        Knightfall
      </span>
    )}
  </div>
);

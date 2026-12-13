import React from 'react';

interface KnightfallMarkProps {
  className?: string;
}

/**
 * Minimalist 1.5px-stroke geometric chess knight mark in burnished brass (#C89B54).
 */
export const KnightfallMark: React.FC<KnightfallMarkProps> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7.5 23.25H20.5"
      stroke="#C89B54"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M8.75 20.25L10.5 14.25L7 12.75L8.25 9.75L12 7L13.5 5L15.5 6.8C18.4 7.75 20.25 10.6 20.25 14C20.25 16.5 19.35 18.6 18.5 20.25H8.75Z"
      stroke="#C89B54"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="12.15" cy="9.85" r="0.9" fill="#C89B54" />
  </svg>
);

interface KnightfallWordmarkProps {
  compact?: boolean;
}

export const KnightfallLogo: React.FC<KnightfallWordmarkProps> = ({ compact = false }) => (
  <div className="inline-flex items-center gap-2.5 select-none">
    <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#1A1816] border border-[#2B2723] shrink-0">
      <KnightfallMark className="w-5 h-5" />
    </span>
    {!compact && (
      <span className="font-serif-editorial text-[19px] font-semibold tracking-tight text-[#EFEAE0] leading-none">
        Knightfall
      </span>
    )}
  </div>
);

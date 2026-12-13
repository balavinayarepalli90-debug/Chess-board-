import React from 'react';

export type BotMood = 'neutral' | 'thinking' | 'happy' | 'surprised' | 'focused';

interface BotAvatarProps {
  botId: string;
  mood?: BotMood;
  size?: number;
  className?: string;
}

interface BotVisualSpec {
  bg: string;
  cloak: string;
  accent: string;
  skin: string;
  hair: string;
  accessory: 'cap' | 'glasses' | 'scarf' | 'beret' | 'headband' | 'monocle' | 'visor' | 'laurel' | 'crown';
}

const BOT_VISUALS: Record<string, BotVisualSpec> = {
  'pawn-pip': {
    bg: '#231F1B',
    cloak: '#6F7D69',
    accent: '#C89B54',
    skin: '#E6C7A8',
    hair: '#5A3E2B',
    accessory: 'cap',
  },
  'rookie-ray': {
    bg: '#24201C',
    cloak: '#7D644B',
    accent: '#C89B54',
    skin: '#D9B18E',
    hair: '#2E231D',
    accessory: 'glasses',
  },
  'casual-cora': {
    bg: '#231E1C',
    cloak: '#8F5B48',
    accent: '#E4DAC7',
    skin: '#EAC8AE',
    hair: '#43281C',
    accessory: 'scarf',
  },
  'club-sam': {
    bg: '#1F201D',
    cloak: '#4E5D52',
    accent: '#C89B54',
    skin: '#C4946E',
    hair: '#231D1A',
    accessory: 'beret',
  },
  'tactician-tara': {
    bg: '#241D1B',
    cloak: '#8A483E',
    accent: '#D4A963',
    skin: '#E2BA9A',
    hair: '#1E1A18',
    accessory: 'headband',
  },
  'steady-victor': {
    bg: '#1E1D1B',
    cloak: '#4A4640',
    accent: '#C89B54',
    skin: '#E0C0A4',
    hair: '#787168',
    accessory: 'monocle',
  },
  'sharp-nadia': {
    bg: '#221C1A',
    cloak: '#68443C',
    accent: '#DFB267',
    skin: '#D3A382',
    hair: '#1C1715',
    accessory: 'visor',
  },
  'master-aria': {
    bg: '#1E1B18',
    cloak: '#554A3E',
    accent: '#D9AC5E',
    skin: '#EAD0B8',
    hair: '#3A2A22',
    accessory: 'laurel',
  },
  'grandmaster-rex': {
    bg: '#1A1714',
    cloak: '#2D2722',
    accent: '#E0B566',
    skin: '#D8B496',
    hair: '#9A9288',
    accessory: 'crown',
  },
};

export const BotAvatar: React.FC<BotAvatarProps> = ({
  botId,
  mood = 'neutral',
  size = 36,
  className = '',
}) => {
  const v = BOT_VISUALS[botId] ?? BOT_VISUALS['rookie-ray'];

  // Mouth path by mood
  const mouthPath =
    mood === 'happy'
      ? 'M16.5 23.2 Q20 25.8 23.5 23.2'
      : mood === 'surprised'
      ? 'M18.6 23.5 A1.4 1.4 0 1 0 21.4 23.5 A1.4 1.4 0 1 0 18.6 23.5'
      : mood === 'thinking'
      ? 'M17.5 23.8 L22.2 23.2'
      : mood === 'focused'
      ? 'M17.2 23.6 L22.8 23.6'
      : 'M17.2 23.4 Q20 24.8 22.8 23.4';

  // Eyebrow tilt by mood
  const leftBrow =
    mood === 'focused'
      ? 'M14.5 16.5 L18.2 17.5'
      : mood === 'surprised'
      ? 'M14.5 15.8 Q16.3 14.8 18.2 15.8'
      : mood === 'thinking'
      ? 'M14.5 16.2 L18.2 16.6'
      : 'M14.5 16.8 L18.2 16.8';

  const rightBrow =
    mood === 'focused'
      ? 'M25.5 16.5 L21.8 17.5'
      : mood === 'surprised'
      ? 'M21.8 15.8 Q23.7 14.8 25.5 15.8'
      : mood === 'thinking'
      ? 'M21.8 16.2 Q23.7 15.0 25.5 16.0'
      : 'M21.8 16.8 L25.5 16.8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`rounded-md border border-[#2B2723] shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="40" height="40" fill={v.bg} />
      {/* Subtle geometric backdrop ring */}
      <circle cx="20" cy="19" r="14" stroke={v.accent} strokeOpacity="0.18" strokeWidth="1" />

      {/* Shoulders / Cloak */}
      <path d="M7 40 C8 31 13 28 20 28 C27 28 32 31 33 40 Z" fill={v.cloak} />
      <path d="M16 28.5 L20 33 L24 28.5" stroke={v.accent} strokeWidth="1.2" fill="none" />

      {/* Neck & Head */}
      <rect x="17.5" y="25" width="5" height="4.5" rx="2" fill={v.skin} />
      <ellipse cx="20" cy="19.2" rx="7.2" ry="8.1" fill={v.skin} />

      {/* Hair crown */}
      <path
        d="M12.6 18.2 C12.5 12.2 16 10.5 20 10.5 C24 10.5 27.5 12.2 27.4 18.2 C26.2 15.4 23.5 13.8 20 13.8 C16.5 13.8 13.8 15.4 12.6 18.2 Z"
        fill={v.hair}
      />

      {/* Eyes */}
      <circle cx="16.7" cy="19.3" r={mood === 'surprised' ? 1.35 : 1.15} fill="#1A1614" />
      <circle cx="23.3" cy="19.3" r={mood === 'surprised' ? 1.35 : 1.15} fill="#1A1614" />

      {/* Brows */}
      <path d={leftBrow} stroke={v.hair} strokeWidth="1.2" strokeLinecap="round" />
      <path d={rightBrow} stroke={v.hair} strokeWidth="1.2" strokeLinecap="round" />

      {/* Mouth */}
      <path
        d={mouthPath}
        stroke="#4A2E24"
        strokeWidth="1.25"
        strokeLinecap="round"
        fill={mood === 'surprised' ? '#4A2E24' : 'none'}
      />

      {/* Distinct Character Accessories */}
      {v.accessory === 'cap' && (
        <path d="M12 13.5 C13.5 9.5 26.5 9.5 28 13.5 L30 14.5 L12 14.5 Z" fill={v.cloak} stroke={v.accent} strokeWidth="0.8" />
      )}
      {v.accessory === 'glasses' && (
        <g stroke={v.accent} strokeWidth="1.1" fill="none">
          <rect x="13.8" y="17.5" width="5.2" height="3.6" rx="1" />
          <rect x="21" y="17.5" width="5.2" height="3.6" rx="1" />
          <line x1="19" y1="19.2" x2="21" y2="19.2" />
        </g>
      )}
      {v.accessory === 'scarf' && (
        <path d="M13.5 28.5 Q20 31.8 26.5 28.5" stroke={v.accent} strokeWidth="2.4" strokeLinecap="round" />
      )}
      {v.accessory === 'beret' && (
        <ellipse cx="20.5" cy="11.4" rx="8.5" ry="2.6" fill={v.cloak} stroke={v.accent} strokeWidth="0.9" />
      )}
      {v.accessory === 'headband' && (
        <path d="M13 14.3 Q20 12.6 27 14.3" stroke={v.accent} strokeWidth="1.8" strokeLinecap="round" />
      )}
      {v.accessory === 'monocle' && (
        <g stroke={v.accent} strokeWidth="1.1" fill="none">
          <circle cx="23.3" cy="19.3" r="2.7" />
          <line x1="25.5" y1="21.2" x2="26.5" y2="28" strokeWidth="0.7" />
        </g>
      )}
      {v.accessory === 'visor' && (
        <path d="M13 15.2 L27 15.2 L25.5 13 L14.5 13 Z" fill={v.accent} fillOpacity="0.85" />
      )}
      {v.accessory === 'laurel' && (
        <path d="M13 13.5 Q20 9.2 27 13.5" stroke={v.accent} strokeWidth="1.4" strokeDasharray="2 1.5" fill="none" />
      )}
      {v.accessory === 'crown' && (
        <path
          d="M14 12.2 L15.5 7.5 L18 10.5 L20 6.8 L22 10.5 L24.5 7.5 L26 12.2 Z"
          fill={v.accent}
          stroke="#121110"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

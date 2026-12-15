import { BoardThemeId } from '../types/chess';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  tier: 'free' | 'pro';
  light: string;
  dark: string;
  lastMoveLight: string;
  lastMoveDark: string;
  coordLight: string;
  coordDark: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardTheme> = {
  wood: {
    id: 'wood',
    name: 'Linen & Walnut',
    tier: 'free',
    light: '#E4DAC7',
    dark: '#8A6A4C',
    lastMoveLight: '#E4DAC7',
    lastMoveDark: '#8A6A4C',
    coordLight: '#8A6A4C',
    coordDark: '#E4DAC7',
  },
  emerald: {
    id: 'emerald',
    name: 'Tournament Green',
    tier: 'free',
    light: '#EEEED2',
    dark: '#769656',
    lastMoveLight: '#F5F682',
    lastMoveDark: '#B9CA43',
    coordLight: '#769656',
    coordDark: '#EEEED2',
  },
  walnut: {
    id: 'walnut',
    name: 'Roasted Walnut',
    tier: 'pro',
    light: '#DFD2BD',
    dark: '#72533B',
    lastMoveLight: '#DFD2BD',
    lastMoveDark: '#72533B',
    coordLight: '#72533B',
    coordDark: '#DFD2BD',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Warm Slate',
    tier: 'pro',
    light: '#C9C2B6',
    dark: '#4A453F',
    lastMoveLight: '#C9C2B6',
    lastMoveDark: '#4A453F',
    coordLight: '#4A453F',
    coordDark: '#C9C2B6',
  },
};

export const GRADE_META = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#C89B54' },
  best: { label: 'Best', symbol: '★', color: '#6F9E72' },
  great: { label: 'Great', symbol: '!', color: '#8FA98F' },
  good: { label: 'Good', symbol: '✓', color: '#7D9B76' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: '#D4A048' },
  mistake: { label: 'Mistake', symbol: '?', color: '#C8763C' },
  blunder: { label: 'Blunder', symbol: '??', color: '#B54B3C' },
} as const;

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
  moonlight: {
    id: 'moonlight',
    name: 'Club Linen',
    tier: 'free',
    light: '#E4DAC7',
    dark: '#8A6A4C',
    lastMoveLight: '#E8D7A8',
    lastMoveDark: '#A68455',
    coordLight: '#6B5340',
    coordDark: '#F3EBDD',
  },
  emerald: {
    id: 'emerald',
    name: 'Modern Emerald',
    tier: 'free',
    light: '#E8EDF0',
    dark: '#527A66',
    lastMoveLight: '#C5DFB3',
    lastMoveDark: '#6A9A6B',
    coordLight: '#527A66',
    coordDark: '#E8EDF0',
  },
  wood: {
    id: 'wood',
    name: 'Classic Wood',
    tier: 'free',
    light: '#F0D9B5',
    dark: '#B58863',
    lastMoveLight: '#E5DC8B',
    lastMoveDark: '#BFA74F',
    coordLight: '#B58863',
    coordDark: '#F0D9B5',
  },
  walnut: {
    id: 'walnut',
    name: 'Dark Walnut',
    tier: 'pro',
    light: '#D9C3A9',
    dark: '#704E36',
    lastMoveLight: '#D8C984',
    lastMoveDark: '#8F7A3E',
    coordLight: '#704E36',
    coordDark: '#D9C3A9',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Midnight Obsidian',
    tier: 'pro',
    light: '#94A3B8',
    dark: '#1E293B',
    lastMoveLight: '#8BB8A8',
    lastMoveDark: '#2E544C',
    coordLight: '#1E293B',
    coordDark: '#CBD5E1',
  },
};

export const GRADE_META = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#26C6DA' },
  best: { label: 'Best', symbol: '★', color: '#4CAF50' },
  great: { label: 'Great', symbol: '!', color: '#5C9CE6' },
  good: { label: 'Good', symbol: '✓', color: '#81C784' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: '#FBC02D' },
  mistake: { label: 'Mistake', symbol: '?', color: '#FB8C00' },
  blunder: { label: 'Blunder', symbol: '??', color: '#E53935' },
} as const;

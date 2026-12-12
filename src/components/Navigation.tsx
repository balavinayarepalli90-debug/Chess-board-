import { useRef, useState } from 'react';
import {
  Bot, ChartNoAxesCombined, ChevronDown, ChevronRight, Crown, Film, Flame, House,
  Menu, Microscope, Puzzle, QrCode, Settings, Swords, Users, Volume2, VolumeX, X,
} from 'lucide-react';
import { useChessStore } from '../storage/store';
import { useEntitlements } from '../billing/useEntitlements';
import { titleFor } from '../rating';
import { getTrailProgress } from '../puzzles/trail';
import type { AppTab } from '../types/chess';
import type { Navigate } from './Home';
import { Share } from './Share';
import { SettingsModal } from './settings/SettingsModal';

const pages = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'bots', label: 'Play Bots', icon: Bot },
  { id: 'match1v1', label: 'Play 1v1', icon: Swords },
  { id: 'puzzles', label: 'Puzzle Trail', icon: Puzzle },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'analysis', label: 'Analysis', icon: Microscope },
  { id: 'replay', label: 'Replay', icon: Film },
  { id: 'progress', label: 'Progress', icon: ChartNoAxesCombined },
] as const;

function puzzleStreak() {
  const { dates } = getTrailProgress();
  const day = new Date();
  const key = () => [day.getFullYear(), day.getMonth()+1, day.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
  if (dates.at(-1) !== key()) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (dates.at(-1 - streak) === key()) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

interface NavigationProps {
  active: AppTab | 'review';
  navigate: Navigate;
}

export function Navigation({ active, navigate }: NavigationProps) {
  const { store: { profile }, updateProfile } = useChessStore();
  const { plan, openUpgradeModal } = useEntitlements();
  const [settings, setSettings] = useState(false);
  const [share, setShare] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const current = pages.find(p => p.id === active);
  const streak = puzzleStreak();
  const premium = () => { menu.current?.close(); openUpgradeModal(); };
  const go = (id: AppTab) => { menu.current?.close(); navigate(id); };
  const brand = (
    <button className="wordmark" onClick={() => go('home')}>
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt=""/>Knightfall
    </button>
  );
  const link = (id: AppTab, label: string, Icon: typeof House) => (
    <button key={id} onClick={() => go(id)} aria-current={active === id ? 'page' : undefined}>
      <Icon />{id === 'puzzles' ? 'Puzzles' : label}
    </button>
  );
  const primary = [pages[0], pages[1], pages[3], pages[7]];
  const morePages = [pages[2], pages[4], pages[5], pages[6]];
  const utilities = <>
    <button onClick={() => { menu.current?.close(); setShare(true); }}><QrCode/>Share QR</button>
    <button onClick={() => { menu.current?.close(); setSettings(true); }}><Settings/>Settings</button>
  </>;
  const membership = (
    <button className="membership" onClick={premium}>
      <Crown fill="currentColor"/>
      {plan === 'free' ? 'Go Premium' : `${plan[0].toUpperCase()+plan.slice(1)} plan`}
      <ChevronRight/>
    </button>
  );
  const initial = (profile.displayName.trim() || 'Player')[0];
  return <>
    <h1 className="sr-only">{current?.label ?? 'Game Review'}</h1>
    <header className="club-header">
      {brand}
      <nav className="primary-nav" aria-label="Main navigation">
        {primary.map(({ id, label, icon }) => link(id, label, icon))}
        <button aria-expanded={false} onClick={() => menu.current?.showModal()}><Menu />More</button>
      </nav>
      <div className="header-actions">
        <button className="streak" onClick={() => go('puzzles')} title={`Puzzle streak: ${streak} days. Solve a puzzle each day.`}>
          <Flame />{streak} {streak === 1 ? 'day' : 'days'}
        </button>
        <button className="volume" title={profile.soundEnabled ? 'Mute sounds' : 'Enable sounds'}
          onClick={() => updateProfile({ soundEnabled: !profile.soundEnabled })}>
          {profile.soundEnabled ? <Volume2/> : <VolumeX/>}
        </button>
        <button className="profile" onClick={() => setSettings(true)} aria-label="Profile settings">
          <span className="monogram">{initial}</span>
          <span className="identity">
            <strong>{profile.displayName.trim() || 'Player'}</strong>
            <small>{titleFor(profile.estimatedElo)}</small>
          </span>
          <ChevronDown/>
        </button>
      </div>
    </header>
    <nav className="dock" aria-label="Mobile navigation">
      {primary.map(({ id, label, icon }) => link(id, label, icon))}
      <button onClick={() => menu.current?.showModal()}><Menu/>More</button>
    </nav>
    <dialog ref={menu} className="club-dialog more" aria-label="More options"
      onClick={e => { if (e.target === menu.current) menu.current.close(); }}>
      <div>
        <div className="section-heading"><h2>More</h2><button aria-label="Close menu" onClick={() => menu.current?.close()}><X/></button></div>
        <div className="side-links">
          {morePages.map(({ id, label, icon }) => link(id, label, icon))}
          {utilities}
        </div>
        {membership}
      </div>
    </dialog>
    {share && <Share close={() => setShare(false)}/>}
    <SettingsModal open={settings} onClose={() => setSettings(false)} />
  </>;
}

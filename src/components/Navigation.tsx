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
  const links = pages.map(({ id, icon: Icon, label }) => (
    <button key={id} onClick={() => go(id)} aria-current={active === id ? 'page' : undefined}>
      <Icon />{label}
    </button>
  ));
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
  return <>
    <aside className="side">
      {brand}
      <nav className="side-links" aria-label="Main navigation">
        {links.slice(0,5)}
        <div className="nav-divider">Training</div>
        {links.slice(5)}
      </nav>
      <div className="side-end">
        {membership}
        <div className="side-links">{utilities}</div>
      </div>
    </aside>

    <header className="club-header">
      <h1>{current?.label ?? 'Game Review'}</h1>
      {brand}
      <div className="header-actions">
        <button className="mobile-crown" title="Membership" onClick={premium}><Crown fill="currentColor" /></button>
        <button className="streak" onClick={() => go('puzzles')} title={`Puzzle streak: ${streak} days. Solve a puzzle each day.`}>
          <Flame fill="#ff9c48" />{streak}<span>{streak === 1 ? 'day' : 'days'}</span>
        </button>
        <button className="volume" title={profile.soundEnabled ? 'Mute sounds' : 'Enable sounds'}
          onClick={() => updateProfile({ soundEnabled: !profile.soundEnabled })}>
          {profile.soundEnabled ? <Volume2/> : <VolumeX/>}
        </button>
        <button className="profile" onClick={() => setSettings(true)} aria-label="Profile settings">
          <span className="profile-image"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" /></span>
          <span className="identity">
            <strong>{profile.displayName.trim() || 'Player'}</strong>
            <small>{titleFor(profile.estimatedElo)}</small>
          </span>
          <ChevronDown/>
        </button>
      </div>
    </header>
    <nav className="dock" aria-label="Mobile navigation">
      {[pages[0], pages[1], pages[3], pages[7]].map(({ id, icon: Icon, label }) => (
        <button key={id} onClick={() => go(id)} aria-current={active === id ? 'page' : undefined}>
          <Icon />{id === 'puzzles' ? 'Puzzles' : label}
        </button>
      ))}
      <button onClick={() => menu.current?.showModal()}><Menu/>More</button>
    </nav>
    <dialog ref={menu} className="club-dialog more" aria-label="More options"
      onClick={e => { if (e.target === menu.current) menu.current.close(); }}>
      <div>
        <div className="section-heading"><h2>More</h2><button aria-label="Close menu" onClick={() => menu.current?.close()}><X/></button></div>
        <div className="side-links">{links[2]}{links.slice(4, 7)}{utilities}</div>
        {membership}
      </div>
    </dialog>
    {share && <Share close={() => setShare(false)}/>}
    <SettingsModal open={settings} onClose={() => setSettings(false)} />
  </>;
}

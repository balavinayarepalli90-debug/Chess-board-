import React, { useState, useEffect } from 'react';
import {
  Bot,
  Puzzle,
  MoreHorizontal,
  Volume2,
  VolumeX,
  Settings,
  Flame,
  Swords,
  Shield,
  BookOpen,
  Trophy,
  GraduationCap,
  BarChart2,
  Zap,
  Headphones,
  X,
} from 'lucide-react';
import { AppTab, PieceColor, StoredGame, TimeControl } from './types/chess';
import { friendCodeToPeerId, StoreProvider, useChessStore } from './storage/store';
import { EntitlementsProvider, useEntitlements } from './billing/useEntitlements';
import { PricingModal } from './billing/PricingModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { HomeView } from './components/home/HomeView';
import { PlayBotsView } from './components/play/PlayBotsView';
import { Match1v1View } from './components/multiplayer/Match1v1View';
import { FriendsView } from './components/friends/FriendsView';
import { PuzzlesView } from './components/puzzles/PuzzlesView';
import { GameplayReplayView } from './components/replay/GameplayReplayView';
import { AnalysisView } from './components/analysis/AnalysisView';
import { ProgressView } from './components/progress/ProgressView';
import { ReviewView } from './components/review/ReviewView';
import { MoreView } from './components/more/MoreView';
import { KnightfallLogo } from './components/brand/KnightfallLogo';
import { friendPresence } from './multiplayer/peerTransport';

interface IncomingChallenge {
  roomCode: string;
  fromCode: string;
  fromName: string;
  timeControl: TimeControl;
}

const WorkspaceApp: React.FC = () => {
  const { store, updateProfile, addFriend } = useChessStore();
  const { activateProDemo } = useEntitlements();

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [reviewingGame, setReviewingGame] = useState<StoredGame | null>(null);
  const [puzzlesInitialSection, setPuzzlesInitialSection] = useState<
    'trail' | 'starter' | 'mistakes' | 'warmup' | 'openings' | 'endgames'
  >('trail');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Top-bar audio/voice/ambience controls
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voicePersona, setVoicePersona] = useState<'Hype Caster' | 'Calm Coach' | 'Club Banter'>('Hype Caster');
  const [ambienceTrack, setAmbienceTrack] = useState<'Midnight Lo-Fi' | 'Rainy Cafe' | 'Quiet Hall' | 'Off'>('Midnight Lo-Fi');

  // Room & friend challenge handoffs
  const [pendingJoinRoom, setPendingJoinRoom] = useState<string | null>(null);
  const [pendingHostRoom, setPendingHostRoom] = useState<{
    roomCode: string;
    timeControl: TimeControl;
    hostColor: PieceColor;
    friendCode?: string;
    friendName?: string;
  } | null>(null);
  const [incomingChallenge, setIncomingChallenge] = useState<IncomingChallenge | null>(null);
  const [friendAddedBanner, setFriendAddedBanner] = useState<string | null>(null);

  // Parse URL params (?room=XXXXXX, ?addFriend=CB-XXXX&name=..., or ?pro=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    const addCode = params.get('addFriend');
    const addName = params.get('name');
    const grantPro = params.get('pro');

    if (grantPro === '1' || grantPro === 'true') {
      activateProDemo('yearly');
      setFriendAddedBanner('Pro Coach unlocked for free.');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (room) {
      setPendingJoinRoom(room.toUpperCase());
      setActiveTab('match1v1');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (addCode) {
      const added = addFriend(addCode, addName || addCode);
      if (added) {
        setFriendAddedBanner(`Added ${added.name} (${added.friendCode}) to your Friends list.`);
        setActiveTab('friends');
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Start Friend Presence listener for live challenges
  useEffect(() => {
    const myPeerId = friendCodeToPeerId(store.profile.friendCode);
    friendPresence.start(myPeerId, (msg) => {
      if (msg.type === 'challenge_invite') {
        setIncomingChallenge({
          roomCode: msg.roomCode,
          fromCode: msg.fromCode,
          fromName: msg.fromName,
          timeControl: msg.timeControl,
        });
      }
    });
    return () => {
      friendPresence.stop();
    };
  }, [store.profile.friendCode]);

  const desktopRailNav: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Daily Warm-Up', icon: Flame },
    { id: 'bots', label: 'Play vs Bot', icon: Swords },
    { id: 'puzzles', label: 'Puzzles & Trail', icon: Puzzle },
    { id: 'match1v1', label: '1v1 Match', icon: Shield },
    { id: 'analysis', label: 'Analysis Board', icon: BookOpen },
    { id: 'friends', label: 'Friends', icon: Trophy },
    { id: 'replay', label: 'Gameplay Replay', icon: GraduationCap },
    { id: 'progress', label: 'Progress & Stats', icon: BarChart2 },
  ];

  const mobileNav: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Warm-Up', icon: Flame },
    { id: 'bots', label: 'Play', icon: Bot },
    { id: 'puzzles', label: 'Puzzles', icon: Puzzle },
    { id: 'progress', label: 'Stats', icon: BarChart2 },
    { id: 'more', label: 'More', icon: MoreHorizontal },
  ];

  const isNavActive = (navId: AppTab) => {
    if (reviewingGame) return false;
    if (navId === 'more') {
      return (
        activeTab === 'more' ||
        activeTab === 'match1v1' ||
        activeTab === 'friends' ||
        activeTab === 'replay' ||
        activeTab === 'analysis'
      );
    }
    return activeTab === navId;
  };

  const completedRoadwayCount = Object.values(store.roadwayProgress).filter((n) => n?.completed).length;
  const puzzleElo = Math.max(400, store.profile.estimatedElo + 120 + completedRoadwayCount * 15);
  const streakDays = Math.max(1, store.dailyWarmup.streak);

  const openGameReview = (game: StoredGame) => {
    setReviewingGame(game);
  };

  const isBoardRoom =
    !reviewingGame &&
    (activeTab === 'home' || activeTab === 'bots' || activeTab === 'match1v1' || activeTab === 'puzzles');

  return (
    <div className="min-h-dvh min-[960px]:h-dvh min-[960px]:overflow-hidden bg-[#141311] text-[#EFEAE0] flex flex-col">
      {/* DESKTOP TOP HEADER BAR (>= 960px): 48px height, #1E1C19, 1px #2B2723 border */}
      <header className="hidden min-[960px]:flex h-12 px-3.5 bg-[#1E1C19] border-b border-[#2B2723] items-center justify-between gap-4 shrink-0 z-40">
        {/* Left: Knightfall brand mark + wordmark */}
        <button
          type="button"
          onClick={() => {
            setReviewingGame(null);
            setActiveTab('home');
          }}
          className="cursor-pointer focus-visible:outline-none shrink-0"
        >
          <KnightfallLogo />
        </button>

        {/* Center: Audio, Voice Persona, Ambience & Settings Strip */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateProfile({ soundEnabled: !store.profile.soundEnabled })}
            aria-label={store.profile.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className={`h-7 px-2.5 rounded-[5px] border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              store.profile.soundEnabled
                ? 'bg-[#26231F] border-[#34302A] text-[#EFEAE0]'
                : 'bg-[#171614] border-[#2B2723] text-[#756D63]'
            }`}
          >
            {store.profile.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#769656]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>SFX</span>
          </button>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            aria-label={voiceEnabled ? 'Disable voice commentary' : 'Enable voice commentary'}
            className={`h-7 px-2.5 rounded-[5px] border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              voiceEnabled
                ? 'bg-[#26231F] border-[#34302A] text-[#EFEAE0]'
                : 'bg-[#171614] border-[#2B2723] text-[#756D63]'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${voiceEnabled ? 'text-[#D4A048]' : 'text-[#756D63]'}`} />
            <span>Voice</span>
          </button>

          <select
            aria-label="Voice persona"
            value={voicePersona}
            onChange={(e) => setVoicePersona(e.target.value as typeof voicePersona)}
            className="h-7 px-2 rounded-[5px] bg-[#161513] border border-[#2E2B26] text-[11px] text-[#D8D3C8] focus:outline-none focus:border-[#769656] cursor-pointer"
          >
            <option value="Hype Caster">Hype Caster</option>
            <option value="Calm Coach">Calm Coach</option>
            <option value="Club Banter">Club Banter</option>
          </select>

          <span className="h-4 w-px bg-[#2E2B26] mx-0.5" aria-hidden="true" />

          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8E877D]">
            <Headphones className="w-3.5 h-3.5" />
            <span>Ambience</span>
          </span>

          <select
            aria-label="Ambience track"
            value={ambienceTrack}
            onChange={(e) => setAmbienceTrack(e.target.value as typeof ambienceTrack)}
            className="h-7 px-2 rounded-[5px] bg-[#161513] border border-[#2E2B26] text-[11px] text-[#D8D3C8] focus:outline-none focus:border-[#769656] cursor-pointer"
          >
            <option value="Midnight Lo-Fi">Midnight Lo-Fi</option>
            <option value="Rainy Cafe">Rainy Cafe</option>
            <option value="Quiet Hall">Quiet Hall</option>
            <option value="Off">Off</option>
          </select>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            title="Settings"
            className="w-7 h-7 rounded-[5px] text-[#8E877D] hover:text-[#EFEAE0] hover:bg-[#2A2723] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Play Elo / Puzzles Elo / Streak */}
        <div className="flex items-center gap-3 text-[11px] font-mono-tabular shrink-0">
          <button
            type="button"
            onClick={() => {
              setReviewingGame(null);
              setActiveTab('progress');
            }}
            className="inline-flex items-center gap-1.5 text-[#8E877D] hover:text-[#EFEAE0] cursor-pointer"
          >
            <span>Play</span>
            <strong className="text-[#F0ECE4] font-semibold">{store.profile.estimatedElo}</strong>
          </button>
          <span className="text-[#3A3630]">/</span>
          <button
            type="button"
            onClick={() => {
              setReviewingGame(null);
              setActiveTab('puzzles');
            }}
            className="inline-flex items-center gap-1.5 text-[#8E877D] hover:text-[#EFEAE0] cursor-pointer"
          >
            <span>Puzzles</span>
            <strong className="text-[#D4A048] font-semibold">{puzzleElo}</strong>
          </button>
          <span className="text-[#3A3630]">/</span>
          <button
            type="button"
            onClick={() => {
              setReviewingGame(null);
              setActiveTab('home');
            }}
            className="inline-flex items-center gap-1 text-[#D4A048] font-semibold cursor-pointer"
            title="Daily warm-up streak"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{streakDays}d</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Top Header (< 960px ONLY) */}
      <header className="min-[960px]:hidden sticky top-0 z-30 h-12 px-3.5 bg-[#1E1C19]/95 backdrop-blur border-b border-[#2B2723] flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            setReviewingGame(null);
            setActiveTab('home');
          }}
          className="cursor-pointer"
        >
          <KnightfallLogo />
        </button>

        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-[4px] bg-[#26231F] border border-[#2E2B26] text-[11px] font-mono-tabular text-[#D4A048]">
            {store.profile.estimatedElo} Elo
          </span>
          <button
            type="button"
            onClick={() => updateProfile({ soundEnabled: !store.profile.soundEnabled })}
            aria-label={store.profile.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="p-1.5 rounded-[4px] text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
          >
            {store.profile.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#769656]" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="p-1.5 rounded-[4px] text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* BODY ROW: Slim 56px Left Icon Rail (desktop) + Main Content */}
      <div className="flex-1 min-h-0 flex">
        {/* Desktop Slim Icon-Only Left Navigation Rail (>= 960px) */}
        <aside
          aria-label="Primary navigation"
          className="hidden min-[960px]:flex flex-col items-center w-14 py-2.5 gap-1.5 bg-[#1E1C19] border-r border-[#2B2723] shrink-0 z-30"
        >
          {desktopRailNav.map((item) => {
            const Icon = item.icon;
            const active = !reviewingGame && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setReviewingGame(null);
                  setActiveTab(item.id);
                }}
                className={`w-10 h-10 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2A2723] text-[#769656]'
                    : 'text-[#8E877D] hover:text-[#EFEAE0] hover:bg-[#26231F]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </button>
            );
          })}
        </aside>

        {/* Main Viewport Column */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          {/* Live Incoming Friend Challenge Toast */}
          {incomingChallenge && (
            <div className="bg-[#1E1C19] border-b border-[#769656]/50 px-4 py-2 shrink-0">
              <div className="max-w-[1060px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Swords className="w-4 h-4 text-[#769656]" />
                  <span>
                    <strong className="text-[#EFEAE0]">{incomingChallenge.fromName}</strong>{' '}
                    <span className="font-mono-tabular text-[#A39A8E]">
                      ({incomingChallenge.fromCode})
                    </span>{' '}
                    challenged you to a{' '}
                    <strong className="font-mono-tabular text-[#D4A048]">
                      {incomingChallenge.timeControl.label}
                    </strong>{' '}
                    match.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingJoinRoom(incomingChallenge.roomCode);
                      setIncomingChallenge(null);
                      setReviewingGame(null);
                      setActiveTab('match1v1');
                    }}
                    className="px-3 py-1 rounded-[4px] bg-[#5C8D4E] text-[#F2EFE9] font-semibold cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncomingChallenge(null)}
                    className="p-1 text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
                    aria-label="Decline challenge"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Info Banner */}
          {friendAddedBanner && (
            <div className="bg-[#1E1C19] border-b border-[#2B2723] px-4 py-2 shrink-0">
              <div className="max-w-[1060px] mx-auto flex items-center justify-between text-xs text-[#EFEAE0]">
                <span>{friendAddedBanner}</span>
                <button
                  type="button"
                  onClick={() => setFriendAddedBanner(null)}
                  className="text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <main
            className={`flex-1 min-w-0 min-h-0 ${
              isBoardRoom
                ? 'min-[960px]:overflow-hidden flex flex-col'
                : 'min-[960px]:overflow-y-auto'
            }`}
          >
            {reviewingGame ? (
              <div className="mobile-bottom-safe">
                <ReviewView
                  game={reviewingGame}
                  onBack={() => setReviewingGame(null)}
                  onPracticeMistakes={() => {
                    setReviewingGame(null);
                    setPuzzlesInitialSection('mistakes');
                    setActiveTab('puzzles');
                  }}
                />
              </div>
            ) : activeTab === 'home' ? (
              <HomeView
                onNavigate={(tab) => setActiveTab(tab)}
                onStartTrail={() => {
                  setPuzzlesInitialSection('trail');
                  setActiveTab('puzzles');
                }}
                onReviewGame={openGameReview}
              />
            ) : activeTab === 'bots' ? (
              <PlayBotsView onReviewGame={openGameReview} />
            ) : activeTab === 'match1v1' ? (
              <Match1v1View
                initialRoomCode={pendingJoinRoom}
                initialHostRoom={pendingHostRoom}
                onClearInitialRoom={() => {
                  setPendingJoinRoom(null);
                  setPendingHostRoom(null);
                }}
                onReviewGame={openGameReview}
              />
            ) : activeTab === 'friends' ? (
              <div className="mobile-bottom-safe">
                <FriendsView
                  onStartFriendChallenge={(payload) => {
                    setPendingHostRoom(payload);
                    setActiveTab('match1v1');
                  }}
                  onReviewGame={openGameReview}
                />
              </div>
            ) : activeTab === 'puzzles' ? (
              <PuzzlesView
                initialSection={puzzlesInitialSection}
                onGoPlayBot={() => setActiveTab('bots')}
              />
            ) : activeTab === 'replay' ? (
              <div className="mobile-bottom-safe">
                <GameplayReplayView
                  onGoToPuzzles={() => {
                    setPuzzlesInitialSection('mistakes');
                    setActiveTab('puzzles');
                  }}
                />
              </div>
            ) : activeTab === 'analysis' ? (
              <div className="mobile-bottom-safe">
                <AnalysisView onBack={() => setActiveTab('home')} />
              </div>
            ) : activeTab === 'progress' ? (
              <ProgressView onReviewGame={openGameReview} />
            ) : (
              <MoreView
                onNavigate={(tab) => setActiveTab(tab)}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (< 960px ONLY) */}
      <nav
        aria-label="Mobile navigation"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className="min-[960px]:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1E1C19]/95 backdrop-blur border-t border-[#2B2723]"
      >
        <div className="grid grid-cols-5 h-16">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setReviewingGame(null);
                  setActiveTab(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#769656]' : 'text-[#8E877D]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <PricingModal />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

export const App: React.FC = () => (
  <StoreProvider>
    <EntitlementsProvider>
      <WorkspaceApp />
    </EntitlementsProvider>
  </StoreProvider>
);

export default App;

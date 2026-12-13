import React, { useState, useEffect } from 'react';
import {
  Home,
  Bot,
  Puzzle,
  TrendingUp,
  MoreHorizontal,
  Volume2,
  VolumeX,
  Settings,
  Flame,
  Swords,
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
import { getTitleForElo } from './rating/elo';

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

  const primaryNav: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'bots', label: 'Play Bots', icon: Bot },
    { id: 'puzzles', label: 'Puzzles', icon: Puzzle },
    { id: 'progress', label: 'Progress', icon: TrendingUp },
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

  const titleInfo = getTitleForElo(store.profile.estimatedElo);

  const openGameReview = (game: StoredGame) => {
    setReviewingGame(game);
  };

  const isGameRoom = !reviewingGame && (activeTab === 'bots' || activeTab === 'match1v1');

  return (
    <div className="min-h-dvh bg-[#121110] text-[#EFEAE0] flex flex-col min-[960px]:flex-row">
      {/* Desktop Left Navigation Rail (>= 960px): 220px fixed, #161412, 1px #2B2723 border */}
      <aside
        aria-label="Primary navigation"
        className="hidden min-[960px]:flex flex-col fixed left-0 top-0 bottom-0 w-[220px] bg-[#161412] border-r border-[#2B2723] z-40"
      >
        {/* Top: Knightfall mark + wordmark */}
        <div className="h-16 px-5 flex items-center border-b border-[#2B2723]/70">
          <button
            type="button"
            onClick={() => {
              setReviewingGame(null);
              setActiveTab('home');
            }}
            className="cursor-pointer focus-visible:outline-none"
          >
            <KnightfallLogo />
          </button>
        </div>

        {/* Middle: Primary navigation links with left brass indicator */}
        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto">
          {primaryNav.map((item) => {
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
                className={`relative w-full px-3 py-2.5 rounded-[4px] flex items-center gap-3 text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1A1816] text-[#EFEAE0]'
                    : 'text-[#A39A8E] hover:text-[#EFEAE0] hover:bg-[#1A1816]/60'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#C89B54]"
                  />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C89B54]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom: Compact Player Profile, Streak, and Sound Toggle */}
        <div className="p-3.5 border-t border-[#2B2723] bg-[#141210] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#EFEAE0] truncate">
                {store.profile.displayName}
              </div>
              <div className="text-[11px] font-mono-tabular text-[#A39A8E] truncate">
                {titleInfo.name} · <span className="text-[#C89B54]">{store.profile.estimatedElo} Elo</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="p-1.5 rounded-[4px] text-[#A39A8E] hover:text-[#EFEAE0] hover:bg-[#24201C] cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#2B2723]/70">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#A39A8E]">
              <Flame className="w-3.5 h-3.5 text-[#C89B54]" />
              {store.dailyWarmup.streak} {store.dailyWarmup.streak === 1 ? 'day' : 'days'}
            </span>
            <button
              type="button"
              onClick={() => updateProfile({ soundEnabled: !store.profile.soundEnabled })}
              aria-label={store.profile.soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] text-[11px] text-[#A39A8E] hover:text-[#EFEAE0] hover:bg-[#24201C] cursor-pointer"
            >
              {store.profile.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#C89B54]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>{store.profile.soundEnabled ? 'Sound' : 'Muted'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Header (< 960px ONLY) */}
      <header className="min-[960px]:hidden sticky top-0 z-30 h-12 px-3.5 bg-[#161412]/95 backdrop-blur border-b border-[#2B2723] flex items-center justify-between shrink-0">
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
          <span className="px-2 py-0.5 rounded-[3px] bg-[#1A1816] border border-[#2B2723] text-[11px] font-mono-tabular text-[#C89B54]">
            {store.profile.estimatedElo} Elo
          </span>
          <button
            type="button"
            onClick={() => updateProfile({ soundEnabled: !store.profile.soundEnabled })}
            aria-label={store.profile.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="p-1.5 rounded-[4px] text-[#A39A8E] hover:text-[#EFEAE0] cursor-pointer"
          >
            {store.profile.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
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

      {/* Main Viewport Area (shifted right by 220px on desktop) */}
      <div className="flex-1 min-w-0 min-[960px]:pl-[220px] flex flex-col">
        {/* Live Incoming Friend Challenge Toast */}
        {incomingChallenge && (
          <div className="bg-[#1A1816] border-b border-[#C89B54]/50 px-4 py-2.5">
            <div className="max-w-[1060px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#C89B54]" />
                <span>
                  <strong className="text-[#EFEAE0]">{incomingChallenge.fromName}</strong>{' '}
                  <span className="font-mono-tabular text-[#A39A8E]">
                    ({incomingChallenge.fromCode})
                  </span>{' '}
                  challenged you to a{' '}
                  <strong className="font-mono-tabular text-[#C89B54]">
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
                  className="px-3 py-1 rounded-[4px] bg-[#C89B54] text-[#121110] font-semibold cursor-pointer"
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
          <div className="bg-[#1A1816] border-b border-[#2B2723] px-4 py-2">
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
          className={`flex-1 min-w-0 ${
            isGameRoom ? 'min-[960px]:h-dvh min-[960px]:overflow-hidden' : ''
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
              <AnalysisView onBack={() => setActiveTab('more')} />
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

      {/* Mobile Fixed Bottom Navigation Bar (< 960px ONLY) */}
      <nav
        aria-label="Mobile navigation"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className="min-[960px]:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#161412]/95 backdrop-blur border-t border-[#2B2723]"
      >
        <div className="grid grid-cols-5 h-16">
          {primaryNav.map((item) => {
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
                  active ? 'text-[#C89B54]' : 'text-[#A39A8E]'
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

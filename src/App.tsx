import React, { useState, useEffect } from 'react';
import {
  Bot,
  Swords,
  Users,
  Puzzle,
  Microscope,
  TrendingUp,
  Volume2,
  VolumeX,
  Settings,
  Crown,
  X,
  Film,
} from 'lucide-react';
import { AppTab, PieceColor, StoredGame, TimeControl } from './types/chess';
import { friendCodeToPeerId, StoreProvider, useChessStore } from './storage/store';
import { EntitlementsProvider, useEntitlements } from './billing/useEntitlements';
import { PricingModal } from './billing/PricingModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { PlayBotsView } from './components/play/PlayBotsView';
import { Match1v1View } from './components/multiplayer/Match1v1View';
import { FriendsView } from './components/friends/FriendsView';
import { PuzzlesView } from './components/puzzles/PuzzlesView';
import { GameplayReplayView } from './components/replay/GameplayReplayView';
import { AnalysisView } from './components/analysis/AnalysisView';
import { ProgressView } from './components/progress/ProgressView';
import { ReviewView } from './components/review/ReviewView';
import { friendPresence } from './multiplayer/peerTransport';

interface IncomingChallenge {
  roomCode: string;
  fromCode: string;
  fromName: string;
  timeControl: TimeControl;
}

const WorkspaceApp: React.FC = () => {
  const { store, updateProfile, addFriend } = useChessStore();
  const { isPro, openUpgradeModal, activateProDemo } = useEntitlements();

  const [activeTab, setActiveTab] = useState<AppTab>('bots');
  const [reviewingGame, setReviewingGame] = useState<StoredGame | null>(null);
  const [puzzlesInitialSection, setPuzzlesInitialSection] = useState<
    'starter' | 'mistakes' | 'warmup' | 'openings' | 'endgames'
  >('starter');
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

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'bots', label: 'Play Bots', icon: Bot },
    { id: 'match1v1', label: '1v1 Match', icon: Swords },
    { id: 'friends', label: 'Friends', icon: Users },
    { id: 'puzzles', label: 'Puzzles', icon: Puzzle },
    { id: 'replay', label: 'Upload Replay', icon: Film },
    { id: 'analysis', label: 'Analysis', icon: Microscope },
    { id: 'progress', label: 'Progress', icon: TrendingUp },
  ];

  const openGameReview = (game: StoredGame) => {
    setReviewingGame(game);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0F1419] text-[#F1F5F9]">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5 focus:rounded focus:bg-[#4ADE80] focus:text-[#0F1419] focus:text-xs focus:font-semibold"
      >
        Skip to workspace
      </a>

      {/* Top Navigation Bar */}
      <header className="h-13 shrink-0 bg-[#182028] border-b border-[#26323F] px-3 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              setReviewingGame(null);
              setActiveTab('bots');
            }}
            className="flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <div className="w-6 h-6 rounded bg-[#4ADE80]/15 border border-[#4ADE80]/40 flex items-center justify-center">
              <Crown className="w-3.5 h-3.5 text-[#4ADE80]" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#F1F5F9]">
              Chess Coach
            </span>
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = !reviewingGame && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setReviewingGame(null);
                    setActiveTab(item.id);
                  }}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1F2933] text-[#F1F5F9] border border-[#26323F]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1F2933]/50 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => updateProfile({ soundEnabled: !store.profile.soundEnabled })}
            className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            title={store.profile.soundEnabled ? 'Mute sounds' : 'Enable sounds'}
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
            className="p-1.5 rounded bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => openUpgradeModal()}
            className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
              isPro
                ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
                : 'bg-[#0F1419] text-[#F59E0B] border-[#26323F] hover:border-[#F59E0B]/50'
            }`}
          >
            {isPro ? 'Pro' : 'Pro'}
          </button>
        </div>
      </header>

      {/* Friend Added Confirmation Banner */}
      {friendAddedBanner && (
        <div className="bg-[#182028] border-b border-[#4ADE80]/40 px-4 py-2 flex items-center justify-between text-xs text-[#4ADE80]">
          <span>{friendAddedBanner}</span>
          <button
            type="button"
            onClick={() => setFriendAddedBanner(null)}
            className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Live Incoming Friend Challenge Toast */}
      {incomingChallenge && (
        <div className="fixed bottom-4 right-4 z-50 w-80 p-3.5 rounded-md bg-[#182028] border border-[#4ADE80]/50 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F1F5F9]">Incoming 1v1 Challenge</span>
            <button
              type="button"
              onClick={() => setIncomingChallenge(null)}
              className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#CBD5E1]">
            <span className="font-semibold text-[#F1F5F9]">{incomingChallenge.fromName}</span>{' '}
            challenged you to a {incomingChallenge.timeControl.label} match.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingJoinRoom(incomingChallenge.roomCode);
                setIncomingChallenge(null);
                setReviewingGame(null);
                setActiveTab('match1v1');
              }}
              className="flex-1 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] text-[#0F1419] cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => setIncomingChallenge(null)}
              className="flex-1 py-1.5 rounded text-xs bg-[#0F1419] border border-[#26323F] text-[#94A3B8] cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <main id="main-workspace" className="flex-1 overflow-y-auto">
        {reviewingGame ? (
          <ReviewView
            game={reviewingGame}
            onBack={() => setReviewingGame(null)}
            onPracticeMistakes={() => {
              setReviewingGame(null);
              setPuzzlesInitialSection('mistakes');
              setActiveTab('puzzles');
            }}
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
          <FriendsView
            onStartFriendChallenge={(cfg) => {
              setPendingHostRoom(cfg);
              setActiveTab('match1v1');
            }}
            onReviewGame={openGameReview}
          />
        ) : activeTab === 'puzzles' ? (
          <PuzzlesView
            initialSection={puzzlesInitialSection}
            onGoPlayBot={() => setActiveTab('bots')}
          />
        ) : activeTab === 'replay' ? (
          <GameplayReplayView
            onGoToPuzzles={() => {
              setPuzzlesInitialSection('mistakes');
              setActiveTab('puzzles');
            }}
          />
        ) : activeTab === 'analysis' ? (
          <AnalysisView />
        ) : (
          <ProgressView onReviewGame={openGameReview} />
        )}
      </main>

      <PricingModal />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <StoreProvider>
      <EntitlementsProvider>
        <WorkspaceApp />
      </EntitlementsProvider>
    </StoreProvider>
  );
};

export default App;

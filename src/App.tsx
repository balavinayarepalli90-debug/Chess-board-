import React, { lazy, Suspense, useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Home, type Navigate } from './components/Home';
import { Navigation } from './components/Navigation';
import { AppTab, PieceColor, StoredGame, TimeControl } from './types/chess';
import { friendCodeToPeerId, StoreProvider, useChessStore } from './storage/store';
import { EntitlementsProvider, useEntitlements } from './billing/useEntitlements';
import { PricingModal } from './billing/PricingModal';
import { PLAN_NAMES, includesPlan } from './config/pricing';
import { friendPresence } from './multiplayer/peerTransport';

// Keep the engine, replay tools and puzzle maps out of the initial lobby bundle.
const PlayBotsView = lazy(() => import('./components/play/PlayBotsView').then(m => ({ default: m.PlayBotsView })));
const Match1v1View = lazy(() => import('./components/multiplayer/Match1v1View').then(m => ({ default: m.Match1v1View })));
const FriendsView = lazy(() => import('./components/friends/FriendsView').then(m => ({ default: m.FriendsView })));
const PuzzlesView = lazy(() => import('./components/puzzles/PuzzlesView').then(m => ({ default: m.PuzzlesView })));
const GameplayReplayView = lazy(() => import('./components/replay/GameplayReplayView').then(m => ({ default: m.GameplayReplayView })));
const AnalysisView = lazy(() => import('./components/analysis/AnalysisView').then(m => ({ default: m.AnalysisView })));
const ProgressView = lazy(() => import('./components/progress/ProgressView').then(m => ({ default: m.ProgressView })));
const ReviewView = lazy(() => import('./components/review/ReviewView').then(m => ({ default: m.ReviewView })));

interface IncomingChallenge {
  roomCode: string;
  fromCode: string;
  fromName: string;
  timeControl: TimeControl;
}

const WorkspaceApp: React.FC = () => {
  const { store, addFriend } = useChessStore();
  const { plan, redeemCode } = useEntitlements();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [initialBotId, setInitialBotId] = useState<string>();
  const [reviewingGame, setReviewingGame] = useState<StoredGame | null>(null);
  const [puzzlesInitialSection, setPuzzlesInitialSection] = useState<
    'starter' | 'mistakes' | 'warmup' | 'openings' | 'endgames'
  >('starter');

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
  const [membershipBanner, setMembershipBanner] = useState<{ text: string; isError?: boolean } | null>(null);

  // Parse URL params (?room=XXXXXX, ?addFriend=CB-XXXX&name=..., ?trail=1, or #code=KF-...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const room = params.get('room');
    const addCode = params.get('addFriend');
    const addName = params.get('name');
    const membershipCode = hashParams.get('code') || params.get('code');

    if (membershipCode) {
      window.history.replaceState({}, '', window.location.pathname);
      const currentPlan = plan;
      redeemCode(membershipCode)
        .then((tier) => {
          if (!tier) {
            setMembershipBanner({ text: 'Membership code not recognized. Check the code and try again.', isError: true });
          } else if (includesPlan(currentPlan, tier)) {
            setMembershipBanner({ text: `Your ${PLAN_NAMES[currentPlan]} plan already includes ${PLAN_NAMES[tier]} benefits.` });
          } else {
            setMembershipBanner({ text: `${PLAN_NAMES[tier]} activated in this browser. Keep your code to use it again.` });
          }
        })
        .catch(() => {
          setMembershipBanner({ text: 'Could not verify this code. Open Knightfall over HTTPS in a modern browser.', isError: true });
        });
    } else if (params.has('trail')) {
      setActiveTab('puzzles');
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

  const navigate: Navigate = (tab, botId) => {
    if (tab === activeTab && !reviewingGame) {
      window.scrollTo(0, 0);
      return;
    }
    setReviewingGame(null);
    setInitialBotId(botId);
    setPuzzlesInitialSection('starter');
    setActiveTab(tab);
  };

  useEffect(() => { window.scrollTo(0, 0); }, [activeTab, reviewingGame]);

  const openGameReview = (game: StoredGame) => {
    setReviewingGame(game);
  };

  return (
    <div className="club" data-plan={plan}>
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5 focus:rounded focus:bg-[#4ADE80] focus:text-[#0F1419] focus:text-xs focus:font-semibold"
      >
        Skip to workspace
      </a>

      <Navigation active={reviewingGame ? 'review' : activeTab} navigate={navigate} />

      {/* Membership Code Activation Banner */}
      {membershipBanner && (
        <div
          role="status"
          className={`px-4 py-2.5 flex items-center justify-between text-xs border-b ${
            membershipBanner.isError
              ? 'bg-[#211517] border-rose-400/40 text-rose-200'
              : 'bg-[#1a1816] border-[#c89b54]/40 text-[#efeae0]'
          }`}
        >
          <span>{membershipBanner.text}</span>
          <button
            type="button"
            aria-label="Dismiss membership notice"
            onClick={() => setMembershipBanner(null)}
            className="text-[#968e82] hover:text-[#efeae0] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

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
        <div className="fixed bottom-24 lg:bottom-4 right-4 z-50 w-80 max-w-[90vw] p-3.5 rounded-md bg-[#182028] border border-[#4ADE80]/50 space-y-2.5">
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
      <main id="main-workspace">
        <Suspense fallback={<p role="status" className="p-6 text-center text-[var(--muted)]">Loading…</p>}>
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
        ) : activeTab === 'home' ? (
          <Home navigate={navigate} />
        ) : activeTab === 'bots' ? (
          <PlayBotsView initialBotId={initialBotId} onReviewGame={openGameReview} />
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
            onGoPlayBot={() => navigate('bots')}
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
        </Suspense>
      </main>

      <PricingModal />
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

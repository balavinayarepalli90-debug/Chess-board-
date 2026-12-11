import React, { useState, useEffect } from 'react';
import {
  Copy,
  Check,
  UserPlus,
  Swords,
  Trash2,
  RefreshCw,
  SearchCheck,
  History,
  X,
} from 'lucide-react';
import { FriendRecord, PieceColor, StoredGame, TimeControl } from '../../types/chess';
import { TIME_CONTROLS } from '../../config/bots';
import { useChessStore } from '../../storage/store';
import { friendPresence, generateRoomCode } from '../../multiplayer/peerTransport';

interface FriendsViewProps {
  onStartFriendChallenge: (config: {
    roomCode: string;
    timeControl: TimeControl;
    hostColor: PieceColor;
    friendCode: string;
    friendName: string;
  }) => void;
  onReviewGame: (game: StoredGame) => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  onStartFriendChallenge,
  onReviewGame,
}) => {
  const { store, addFriend, updateFriendNote, removeFriend } = useChessStore();

  const [codeInput, setCodeInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [onlineMap, setOnlineMap] = useState<Record<string, boolean>>({});
  const [pinging, setPinging] = useState(false);

  const [selectedFriend, setSelectedFriend] = useState<FriendRecord | null>(null);
  const [challengeTarget, setChallengeTarget] = useState<FriendRecord | null>(null);
  const [challengeTc, setChallengeTc] = useState<TimeControl>(TIME_CONTROLS[5]); // 10+0
  const [challengeColor, setChallengeColor] = useState<PieceColor>('w');
  const [challengeStatus, setChallengeStatus] = useState<string | null>(null);

  const addFriendUrl = `${window.location.origin}${window.location.pathname}?addFriend=${encodeURIComponent(
    store.profile.friendCode
  )}&name=${encodeURIComponent(store.profile.displayName)}`;

  const copyVal = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const refreshPresence = async () => {
    if (store.friends.length === 0) return;
    setPinging(true);
    const results: Record<string, boolean> = {};
    await Promise.all(
      store.friends.map(async (f) => {
        const online = await friendPresence.pingFriend(
          f.peerId,
          store.profile.friendCode,
          store.profile.displayName
        );
        results[f.id] = online;
      })
    );
    setOnlineMap(results);
    setPinging(false);
  };

  useEffect(() => {
    refreshPresence();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.friends.length]);

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setAddError('Enter a valid Friend Code (e.g. CB-492X).');
      return;
    }
    if (cleaned === store.profile.friendCode.toUpperCase()) {
      setAddError('You cannot add your own Friend Code.');
      return;
    }
    const created = addFriend(cleaned, nameInput.trim() || cleaned);
    if (!created) {
      setAddError('Could not add friend.');
      return;
    }
    setCodeInput('');
    setNameInput('');
  };

  const handleSendChallenge = async () => {
    if (!challengeTarget) return;
    const roomCode = generateRoomCode();
    setChallengeStatus('Sending challenge...');
    const isOnline = onlineMap[challengeTarget.id];
    if (isOnline) {
      await friendPresence.sendChallenge(challengeTarget.peerId, {
        type: 'challenge_invite',
        roomCode,
        fromCode: store.profile.friendCode,
        fromName: store.profile.displayName,
        timeControl: challengeTc,
        hostColor: challengeColor,
      });
    }
    setChallengeStatus(null);
    const target = challengeTarget;
    setChallengeTarget(null);
    onStartFriendChallenge({
      roomCode,
      timeControl: challengeTc,
      hostColor: challengeColor,
      friendCode: target.friendCode,
      friendName: target.name,
    });
  };

  const selectedFriendGames = selectedFriend
    ? store.games.filter(
        (g) =>
          g.friendCode?.toUpperCase() === selectedFriend.friendCode.toUpperCase() ||
          g.opponentName.toLowerCase() === selectedFriend.name.toLowerCase()
      )
    : [];

  return (
    <div className="max-w-[1120px] mx-auto px-4 py-5 space-y-4">
      {/* Top Identity & Add Friend Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Your Friend Code Card */}
        <div className="p-4 rounded-md bg-[#182028] border border-[#26323F] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#F1F5F9]">Your Friend Identity</h2>
              <p className="text-xs text-[#94A3B8]">
                Share your code or link to connect and play 1v1 matches.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-[#0F1419] border border-[#26323F] font-mono-tabular text-sm font-semibold text-[#4ADE80]">
              {store.profile.friendCode}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyVal('code', store.profile.friendCode)}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#F1F5F9] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'code' ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'code' ? 'Copied Code' : 'Copy Friend Code'}
            </button>
            <button
              type="button"
              onClick={() => copyVal('link', addFriendUrl)}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#1F2933] hover:bg-[#26323F] border border-[#26323F] text-[#F1F5F9] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'link' ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'link' ? 'Copied Link' : 'Copy Add-Friend Link'}
            </button>
          </div>
        </div>

        {/* Add Friend Form */}
        <form
          onSubmit={handleAddFriend}
          className="p-4 rounded-md bg-[#182028] border border-[#26323F] space-y-3"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Add a Friend</h2>
            <p className="text-xs text-[#94A3B8]">Enter their Friend Code and optional display name.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="CB-492X"
              className="sm:w-36 px-3 py-1.5 rounded bg-[#0F1419] border border-[#26323F] text-xs font-mono-tabular text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#4ADE80]"
            />
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Friend name (optional)"
              className="flex-1 px-3 py-1.5 rounded bg-[#0F1419] border border-[#26323F] text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#4ADE80]"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Friend
            </button>
          </div>
          {addError && <div className="text-xs text-[#E53935]">{addError}</div>}
        </form>
      </div>

      {/* Friends List & H2H Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 items-start">
        <div className="rounded-md bg-[#182028] border border-[#26323F] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#26323F] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F1F5F9]">
              Friends ({store.friends.length})
            </h3>
            <button
              type="button"
              onClick={refreshPresence}
              disabled={pinging}
              className="px-2.5 py-1 rounded text-xs bg-[#0F1419] hover:bg-[#1F2933] border border-[#26323F] text-[#94A3B8] hover:text-[#F1F5F9] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${pinging ? 'animate-spin' : ''}`} />
              Check Online
            </button>
          </div>

          {store.friends.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#94A3B8]">
              No friends added yet. Enter a Friend Code above or add opponents after any Online 1v1 match.
            </div>
          ) : (
            <div className="divide-y divide-[#26323F]">
              {store.friends.map((friend) => {
                const isOnline = Boolean(onlineMap[friend.id]);
                const isSelected = selectedFriend?.id === friend.id;
                return (
                  <div
                    key={friend.id}
                    onClick={() => setSelectedFriend(friend)}
                    className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#1F2933]' : 'hover:bg-[#1F2933]/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isOnline ? 'bg-[#4ADE80]' : 'bg-[#475569]'
                          }`}
                          title={isOnline ? 'Online' : 'Offline'}
                        />
                        <span className="text-sm font-medium text-[#F1F5F9] truncate">
                          {friend.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-[#94A3B8]">
                          {friend.friendCode}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-xs text-[#94A3B8]">
                        <span className="font-mono-tabular">
                          {friend.wins}W – {friend.draws}D – {friend.losses}L
                        </span>
                        {friend.note && <span className="truncate text-[#64748B]">{friend.note}</span>}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setChallengeTarget(friend)}
                        className="px-2.5 py-1.5 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] flex items-center gap-1 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Challenge
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedFriend?.id === friend.id) setSelectedFriend(null);
                          removeFriend(friend.id);
                        }}
                        className="p-1.5 rounded text-[#94A3B8] hover:text-[#E53935] hover:bg-[#0F1419] cursor-pointer"
                        title="Remove friend"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* H2H Detail & History Panel */}
        <div className="rounded-md bg-[#182028] border border-[#26323F] p-4 space-y-3">
          {selectedFriend ? (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F5F9]">{selectedFriend.name}</h3>
                  <div className="text-xs font-mono-tabular text-[#94A3B8]">
                    {selectedFriend.friendCode} • H2H: {selectedFriend.wins}W – {selectedFriend.draws}D – {selectedFriend.losses}L
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#94A3B8] mb-1">Note / Nickname</label>
                <input
                  type="text"
                  value={selectedFriend.note}
                  onChange={(e) => {
                    const next = e.target.value;
                    updateFriendNote(selectedFriend.id, next);
                    setSelectedFriend({ ...selectedFriend, note: next });
                  }}
                  placeholder="e.g. School chess club"
                  className="w-full px-2.5 py-1.5 rounded bg-[#0F1419] border border-[#26323F] text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#4ADE80]"
                />
              </div>

              <div className="pt-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] mb-2">
                  <History className="w-3.5 h-3.5" />
                  H2H Match History ({selectedFriendGames.length})
                </div>
                {selectedFriendGames.length === 0 ? (
                  <div className="text-xs text-[#64748B]">No completed matches against this friend yet.</div>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {selectedFriendGames.map((g) => (
                      <div
                        key={g.id}
                        className="p-2 rounded bg-[#0F1419] border border-[#26323F] flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-medium text-[#F1F5F9] capitalize">
                            {g.result} • {g.timeControlLabel}
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">
                            {new Date(g.date).toLocaleDateString()} • {g.moveCount} moves
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReviewGame(g)}
                          className="px-2 py-1 rounded bg-[#182028] hover:bg-[#1F2933] border border-[#26323F] text-[#4ADE80] flex items-center gap-1 cursor-pointer"
                        >
                          <SearchCheck className="w-3 h-3" />
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs text-[#94A3B8]">
              Select a friend to inspect head-to-head stats, edit notes, or review past games.
            </div>
          )}
        </div>
      </div>

      {/* Challenge Modal */}
      {challengeTarget && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={() => setChallengeTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-md bg-[#182028] border border-[#26323F] p-4 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F1F5F9]">
                Challenge {challengeTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setChallengeTarget(null)}
                className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-xs text-[#94A3B8] mb-1.5">Time Control</div>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_CONTROLS.map((tc) => (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => setChallengeTc(tc)}
                    className={`py-1.5 rounded text-xs font-mono-tabular border cursor-pointer ${
                      challengeTc.id === tc.id
                        ? 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/50'
                        : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                    }`}
                  >
                    {tc.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#94A3B8] mb-1.5">Your Color</div>
              <div className="grid grid-cols-2 gap-2">
                {(['w', 'b'] as PieceColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setChallengeColor(c)}
                    className={`py-1.5 rounded text-xs font-medium border cursor-pointer ${
                      challengeColor === c
                        ? 'bg-[#4ADE80]/15 text-[#4ADE80] border-[#4ADE80]/50'
                        : 'bg-[#0F1419] text-[#94A3B8] border-[#26323F]'
                    }`}
                  >
                    {c === 'w' ? 'White' : 'Black'}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[11px] text-[#94A3B8]">
              {onlineMap[challengeTarget.id]
                ? 'Friend is online — sends an instant live invite and opens the match room.'
                : 'Friend appears offline — opens a room with a ready-to-share invite link.'}
            </div>

            <button
              type="button"
              onClick={handleSendChallenge}
              className="w-full py-2 rounded text-xs font-semibold bg-[#4ADE80] hover:bg-[#3FCF74] text-[#0F1419] cursor-pointer"
            >
              {challengeStatus ?? 'Start Challenge Room'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

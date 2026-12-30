import React, { useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Check,
  Copy,
  Search,
  Send,
  Share2,
  ThumbsUp,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getRankFromLevel, getShortUid } from '../game/types';
import {
  findProfileByShortUid,
  type FriendRequestDoc,
  type ProfileLikeDoc,
  type PublicProfileDoc,
} from '../lib/socialService';

interface ProfileModalProps {
  user: User | null;
  playerName: string;
  level: number;
  xp: number;
  wins: number;
  bestKills: number;
  profiles: PublicProfileDoc[];
  likes: ProfileLikeDoc[];
  requests: FriendRequestDoc[];
  currentRoomId: string;
  onCopyText: (text: string, label: string) => void;
  onSendFriendRequest: (toId: string, toName: string) => void;
  onRespondRequest: (reqId: string, status: 'accepted' | 'rejected') => void;
  onInvitePlayer: (toId: string, inviteType?: 'group' | 'match') => void;
  onLikeProfile: (toId: string) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  playerName,
  level,
  xp,
  wins,
  bestKills,
  profiles,
  likes,
  requests,
  currentRoomId,
  onCopyText,
  onSendFriendRequest,
  onRespondRequest,
  onInvitePlayer,
  onLikeProfile,
  onClose,
}) => {
  const [tab, setTab] = useState<'profile' | 'friends'>('profile');
  const [uidInput, setUidInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<PublicProfileDoc | null | 'not_found'>(null);

  const myShortUid = user ? getShortUid(user.uid) : getShortUid(playerName || 'guest_player');
  const rank = getRankFromLevel(level);

  const likesCountByUid = useMemo(() => {
    const m = new Map<string, number>();
    likes.forEach((lk) => m.set(lk.toId, (m.get(lk.toId) ?? 0) + 1));
    return m;
  }, [likes]);

  const myLikes = user ? likesCountByUid.get(user.uid) ?? 0 : 0;
  const incomingReqs = user ? requests.filter((r) => r.toId === user.uid && r.status === 'pending') : [];
  const acceptedFriends = user
    ? requests
        .filter((r) => r.status === 'accepted')
        .map((r) => {
          const fid = r.fromId === user.uid ? r.toId : r.fromId;
          const fname = r.fromId === user.uid ? r.toName : r.fromName;
          const prof = profiles.find((p) => p.userId === fid);
          return {
            userId: fid,
            displayName: prof?.displayName ?? fname,
            shortUid: prof?.shortUid || getShortUid(fid),
            level: prof?.level ?? 1,
          };
        })
    : [];

  const handleSearchUid = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = uidInput.replace(/\D/g, '');
    if (clean.length < 6) {
      setSearchResult('not_found');
      return;
    }
    setSearching(true);
    setSearchResult(null);
    const localMatch = profiles.find((p) => (p.shortUid || getShortUid(p.userId)) === clean);
    if (localMatch) {
      setSearchResult(localMatch);
      setSearching(false);
      return;
    }
    const found = await findProfileByShortUid(clean);
    setSearchResult(found ?? 'not_found');
    setSearching(false);
  };

  const handleShareUid = () => {
    const shareText = `Agni Royale mein mere saath khelo!\nName: ${playerName}\nMy UID: ${myShortUid}\nRoom: ${currentRoomId}`;
    if (navigator.share) {
      void navigator.share({ title: 'Agni Royale UID', text: shareText }).catch(() => {
        onCopyText(shareText, 'UID & Invite');
      });
    } else {
      onCopyText(shareText, 'UID & Invite');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/80 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="modal-pop flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden rounded-3xl border-[3px] border-[#38bdf8] bg-[#0f172a] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/15 bg-[#1e293b] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#38bdf8]" />
            <h2 className="font-display text-base font-bold text-[#facc15]">Profile, UID &amp; Friends</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-white/10 bg-[#0f172a] p-2">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`font-display cursor-pointer rounded-xl py-1.5 text-xs font-bold ${
              tab === 'profile' ? 'bg-[#facc15] text-[#0f172a]' : 'bg-white/10 text-white/80'
            }`}
          >
            MY UID &amp; STATS
          </button>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`font-display cursor-pointer rounded-xl py-1.5 text-xs font-bold ${
              tab === 'friends' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-white/10 text-white/80'
            }`}
          >
            ADD FRIEND BY UID {incomingReqs.length > 0 ? `(${incomingReqs.length})` : ''}
          </button>
        </div>

        <div className="overflow-y-auto p-3 sm:p-4">
          {tab === 'profile' ? (
            <div className="space-y-3">
              {/* Big Copyable UID Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#facc15] bg-gradient-to-r from-[#1e293b] to-[#0c4a6e] p-3">
                <div>
                  <div className="text-[10px] font-black tracking-wider text-[#7dd3fc] uppercase">
                    {playerName} · Aapki Player UID
                  </div>
                  <div className="font-display tabular-nums text-2xl font-black tracking-widest text-[#facc15] sm:text-3xl">
                    {myShortUid}
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-white/75">
                    {user
                      ? `Online Connected · Room: ${currentRoomId}`
                      : 'Guest Mode — Online sign-in karke dost add karo'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyText(myShortUid, 'UID')}
                    className="font-display flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#facc15] px-3 py-2 text-xs font-black text-[#0f172a] active:scale-95"
                  >
                    <Copy className="h-4 w-4" /> COPY UID
                  </button>
                  <button
                    type="button"
                    onClick={handleShareUid}
                    className="font-display flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#22c55e] px-3 py-2 text-xs font-black text-[#0f172a] active:scale-95"
                  >
                    <Share2 className="h-4 w-4" /> SHARE
                  </button>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border border-white/15 bg-white/5 p-2">
                  <div className="text-[9px] font-bold text-white/60">RANK</div>
                  <div className="font-display text-xs font-black" style={{ color: rank.color }}>
                    {rank.name}
                  </div>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/5 p-2">
                  <div className="text-[9px] font-bold text-white/60">LEVEL / XP</div>
                  <div className="font-display text-sm font-black text-[#38bdf8]">Lv.{level}</div>
                  <div className="text-[8px] font-bold text-white/60">{xp} XP</div>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/5 p-2">
                  <div className="flex items-center justify-center gap-0.5 text-[9px] font-bold text-white/60">
                    <Trophy className="h-3 w-3 text-[#facc15]" /> WINS
                  </div>
                  <div className="font-display text-sm font-black text-[#facc15]">{wins}</div>
                  <div className="text-[8px] font-bold text-white/60">Best {bestKills}K</div>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/5 p-2">
                  <div className="flex items-center justify-center gap-0.5 text-[9px] font-bold text-white/60">
                    <ThumbsUp className="h-3 w-3 text-[#4ade80]" /> LIKES
                  </div>
                  <div className="font-display text-sm font-black text-[#4ade80]">{myLikes}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {!user && (
                <div className="rounded-2xl border border-[#facc15]/60 bg-[#78350f]/50 p-3 text-center text-xs font-semibold text-[#fef08a]">
                  Online friends add karne aur saath khelne ke liye pehle Lobby mein <strong>ONLINE</strong> mode select karke Google se Sign In karo.
                </div>
              )}

              {/* Exact UID Search Form */}
              <form onSubmit={handleSearchUid} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                  <input
                    value={uidInput}
                    onChange={(e) => setUidInput(e.target.value)}
                    placeholder="Dost ki 9-digit UID daalo (e.g. 47424660)"
                    className="w-full rounded-xl border-2 border-white/20 bg-white/10 py-2 pl-9 pr-3 text-xs font-bold text-white placeholder:text-white/50 outline-none focus:border-[#38bdf8]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!user || searching}
                  className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#38bdf8] px-4 py-2 text-xs font-black text-[#0f172a] disabled:opacity-45"
                >
                  {searching ? '...' : 'SEARCH'}
                </button>
              </form>

              {searchResult === 'not_found' && (
                <div className="rounded-xl border border-[#ef4444]/40 bg-[#7f1d1d]/30 p-2.5 text-center text-xs font-semibold text-[#fecaca]">
                  Is UID ka koi player nahi mila. Exact 9-digit UID check karo (ya dost ko ek baar Online open karne bolo).
                </div>
              )}

              {searchResult && searchResult !== 'not_found' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#22c55e] bg-[#14532d]/40 p-3">
                  <div>
                    <div className="font-display text-sm font-bold text-white">{searchResult.displayName}</div>
                    <div className="text-[10px] font-bold text-[#86efac]">
                      UID: {searchResult.shortUid || getShortUid(searchResult.userId)} · Lv.{searchResult.level}
                    </div>
                  </div>
                  {user && searchResult.userId !== user.uid && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onLikeProfile(searchResult.userId)}
                        className="cursor-pointer rounded-xl bg-[#facc15] px-2.5 py-1.5 text-[10px] font-black text-[#0f172a]"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(searchResult.userId, searchResult.displayName)}
                        className="font-display flex cursor-pointer items-center gap-1 rounded-xl bg-[#38bdf8] px-3 py-1.5 text-[10px] font-black text-[#0f172a]"
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Add Friend
                      </button>
                      <button
                        type="button"
                        onClick={() => onInvitePlayer(searchResult.userId, 'group')}
                        className="font-display flex cursor-pointer items-center gap-1 rounded-xl bg-[#22c55e] px-3 py-1.5 text-[10px] font-black text-[#0f172a]"
                      >
                        <Send className="h-3.5 w-3.5" /> Invite
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Incoming Requests */}
              {incomingReqs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black tracking-wider text-[#facc15] uppercase">
                    Incoming Friend Requests ({incomingReqs.length})
                  </div>
                  {incomingReqs.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2">
                      <div>
                        <div className="text-xs font-black">{r.fromName}</div>
                        <div className="text-[10px] text-[#7dd3fc]">UID: {getShortUid(r.fromId)}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRespondRequest(r.id, 'accepted')}
                          className="cursor-pointer rounded-lg bg-[#22c55e] px-2.5 py-1 text-[10px] font-black text-[#0f172a]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondRequest(r.id, 'rejected')}
                          className="cursor-pointer rounded-lg bg-[#ef4444] px-2.5 py-1 text-[10px] font-black text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Accepted Friends */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-black tracking-wider text-[#7dd3fc] uppercase">
                  My Friends ({acceptedFriends.length})
                </div>
                {acceptedFriends.length === 0 ? (
                  <div className="rounded-xl bg-white/5 p-3 text-center text-[11px] text-white/60">
                    Abhi koi friend nahi hai. Upar dost ki UID daalkar Add Friend karo!
                  </div>
                ) : (
                  acceptedFriends.map((f) => (
                    <div key={f.userId} className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2">
                      <div>
                        <div className="text-xs font-black">{f.displayName}</div>
                        <div className="text-[10px] text-[#7dd3fc]">UID: {f.shortUid} · Lv.{f.level}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInvitePlayer(f.userId, 'group')}
                        className="font-display flex cursor-pointer items-center gap-1 rounded-xl bg-[#22c55e] px-3 py-1 text-[10px] font-black text-[#0f172a]"
                      >
                        <Send className="h-3 w-3" /> Invite to Play
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

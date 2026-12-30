import React, { useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import { Check, Copy, Eye, Search, Send, ThumbsUp, UserPlus, Users, X } from 'lucide-react';
import { getShortUid } from '../game/types';
import type { OnlinePlayerState } from '../lib/onlineService';
import type {
  FriendRequestDoc,
  MatchInviteDoc,
  ProfileLikeDoc,
  PublicProfileDoc,
} from '../lib/socialService';

interface FriendsSidebarProps {
  user: User | null;
  profiles: PublicProfileDoc[];
  likes: ProfileLikeDoc[];
  onlinePlayers: OnlinePlayerState[];
  requests: FriendRequestDoc[];
  invites: MatchInviteDoc[];
  speakingUserIds?: string[];
  currentRoomId?: string;
  onSearchByUid?: (uid: string) => Promise<PublicProfileDoc | null>;
  onSendFriendRequest: (toId: string, toName: string) => void;
  onRespondRequest: (reqId: string, status: 'accepted' | 'rejected') => void;
  onInvitePlayer: (toId: string, inviteType?: 'group' | 'match') => void;
  onAcceptInvite: (inv: MatchInviteDoc) => void;
  onDismissInvite: (invId: string) => void;
  onLikeProfile: (toId: string) => void;
  onCopyText: (text: string, label: string) => void;
  onSpectate: (userId: string, displayName: string) => void;
}

export const FriendsSidebar: React.FC<FriendsSidebarProps> = ({
  user,
  profiles,
  likes,
  onlinePlayers,
  requests,
  invites,
  speakingUserIds = [],
  currentRoomId,
  onSearchByUid,
  onSendFriendRequest,
  onRespondRequest,
  onInvitePlayer,
  onAcceptInvite,
  onDismissInvite,
  onLikeProfile,
  onCopyText,
  onSpectate,
}) => {
  const [tab, setTab] = useState<'list' | 'search' | 'reqs'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [exactMatch, setExactMatch] = useState<PublicProfileDoc | null>(null);
  const [searchingExact, setSearchingExact] = useState(false);

  const likesCountByUid = useMemo(() => {
    const m = new Map<string, number>();
    likes.forEach((lk) => {
      m.set(lk.toId, (m.get(lk.toId) ?? 0) + 1);
    });
    return m;
  }, [likes]);

  const likedByMe = useMemo(() => {
    const s = new Set<string>();
    if (!user) return s;
    likes.forEach((lk) => {
      if (lk.fromId === user.uid) s.add(lk.toId);
    });
    return s;
  }, [likes, user]);

  if (!user) return null;

  const myShortUid = getShortUid(user.uid);
  const myLikes = likesCountByUid.get(user.uid) ?? 0;
  const incomingReqs = requests.filter((r) => r.toId === user.uid && r.status === 'pending');
  const pendingBadge = incomingReqs.length + invites.length;
  const friendIds = new Set(
    requests
      .filter((r) => r.status === 'accepted')
      .map((r) => (r.fromId === user.uid ? r.toId : r.fromId))
  );
  const liveByUid = new Map(onlinePlayers.map((p) => [p.userId, p]));
  const speakingSet = new Set(speakingUserIds);
  const others = profiles.filter((p) => p.userId !== user.uid);

  const qTrim = searchQuery.trim().toLowerCase();
  const baseSearched = qTrim
    ? others.filter((p) => {
        const pUid = p.shortUid || getShortUid(p.userId);
        return pUid.includes(qTrim) || p.displayName.toLowerCase().includes(qTrim);
      })
    : others;
  const searchedProfiles =
    exactMatch && exactMatch.userId !== user.uid && !baseSearched.some((p) => p.userId === exactMatch.userId)
      ? [exactMatch, ...baseSearched]
      : baseSearched;

  const handleExactUidLookup = async () => {
    if (!onSearchByUid) return;
    const digits = searchQuery.replace(/\D/g, '');
    if (digits.length < 6) return;
    setSearchingExact(true);
    const found = await onSearchByUid(digits);
    setExactMatch(found);
    setSearchingExact(false);
  };

  return (
    <div className="pointer-events-auto flex w-[212px] flex-col gap-1.5 rounded-2xl border-2 border-[#182230] bg-[#0f172a]/90 p-2 text-white shadow-xl sm:w-[238px]">
      {/* Header + My UID Copy + Likes */}
      <div className="flex items-center justify-between border-b border-white/15 pb-1">
        <div className="font-display flex items-center gap-1 text-[11px] font-bold text-[#facc15]">
          <Users className="h-3.5 w-3.5" /> SQUAD &amp; UID
        </div>
        <span className="rounded bg-[#22c55e] px-1.5 text-[9px] font-black text-[#0f172a]">
          {onlinePlayers.length} LIVE
        </span>
      </div>
      {currentRoomId && currentRoomId !== 'main_arena' && (
        <div className="rounded bg-[#0284c7]/35 px-2 py-0.5 text-center text-[9px] font-black text-[#7dd3fc]">
          Room: {currentRoomId}
        </div>
      )}

      <div className="flex items-center justify-between gap-1 rounded-lg bg-white/10 px-2 py-1 text-[9px]">
        <button
          type="button"
          onClick={() => onCopyText(myShortUid, 'UID')}
          className="flex cursor-pointer items-center gap-1 font-black text-[#7dd3fc] hover:text-white"
          title="Copy my UID"
        >
          <span>UID: {myShortUid}</span>
          <Copy className="h-2.5 w-2.5" />
        </button>
        <span className="flex items-center gap-0.5 font-black text-[#facc15]">
          <ThumbsUp className="h-2.5 w-2.5" /> {myLikes}
        </span>
      </div>

      {/* Tabs: Live / Search UID / Requests */}
      <div className="grid grid-cols-3 gap-1 text-[9px] font-black">
        <button
          type="button"
          onClick={() => setTab('list')}
          className={`cursor-pointer rounded-lg py-1 ${tab === 'list' ? 'bg-[#facc15] text-[#0f172a]' : 'bg-white/10 text-white/80'}`}
        >
          ONLINE
        </button>
        <button
          type="button"
          onClick={() => setTab('search')}
          className={`flex cursor-pointer items-center justify-center gap-0.5 rounded-lg py-1 ${
            tab === 'search' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-white/10 text-white/80'
          }`}
        >
          <Search className="h-2.5 w-2.5" /> UID
        </button>
        <button
          type="button"
          onClick={() => setTab('reqs')}
          className={`relative cursor-pointer rounded-lg py-1 ${
            tab === 'reqs' ? 'bg-[#ef4444] text-white' : 'bg-white/10 text-white/80'
          }`}
        >
          REQS
          {pendingBadge > 0 && (
            <span className="ml-0.5 rounded-full bg-[#facc15] px-1 text-[8px] font-black text-[#0f172a]">
              {pendingBadge}
            </span>
          )}
        </button>
      </div>

      {/* Always show urgent incoming Group/Match Invites */}
      {invites.slice(0, 2).map((inv) => (
        <div key={inv.id} className="rounded-xl border border-[#facc15] bg-[#78350f]/85 p-1.5 text-[9px]">
          <div className="font-black text-[#fde047]">
            {inv.fromName} — {inv.inviteType === 'custom' ? 'CUSTOM ROOM' : 'GROUP INVITE'}
          </div>
          <div className="text-white/85">
            {inv.mapVariant === 'india' ? 'India 28' : 'Normal'}
            {inv.roomCode ? ` · ID #${inv.roomCode}` : ''}
            {inv.roomPassword ? ` · Pass: ${inv.roomPassword}` : ''}
          </div>
          <div className="mt-1 flex gap-1">
            <button
              type="button"
              onClick={() => onAcceptInvite(inv)}
              className="flex-1 cursor-pointer rounded bg-[#22c55e] py-0.5 font-black text-[#0f172a]"
            >
              Join
            </button>
            <button
              type="button"
              onClick={() => onDismissInvite(inv.id)}
              className="cursor-pointer rounded bg-white/20 px-1.5 py-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      ))}

      {/* SEARCH UID TAB */}
      {tab === 'search' && (
        <div className="space-y-1.5">
          <div className="flex gap-1">
            <input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setExactMatch(null);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') void handleExactUidLookup();
              }}
              placeholder="Search UID or Name..."
              className="w-full rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[10px] font-bold text-white placeholder:text-white/50 outline-none focus:border-[#38bdf8]"
            />
            {onSearchByUid && (
              <button
                type="button"
                disabled={searchingExact}
                onClick={() => void handleExactUidLookup()}
                className="shrink-0 cursor-pointer rounded-lg bg-[#38bdf8] px-2 text-[9px] font-black text-[#0f172a]"
              >
                {searchingExact ? '...' : 'GO'}
              </button>
            )}
          </div>
          <div className="max-h-[150px] space-y-1 overflow-y-auto pr-0.5">
            {searchedProfiles.length === 0 ? (
              <div className="py-2 text-center text-[9px] text-white/60">Koi player nahi mila.</div>
            ) : (
              searchedProfiles.slice(0, 12).map((p) => {
                const pUid = p.shortUid || getShortUid(p.userId);
                const pLikes = likesCountByUid.get(p.userId) ?? 0;
                const alreadyLiked = likedByMe.has(p.userId);
                const isFriend = friendIds.has(p.userId);
                return (
                  <div key={p.userId} className="rounded-lg bg-white/10 p-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <div className="min-w-0">
                        <div className="truncate text-[10px] font-black">
                          {p.vipActive && <span className="mr-1 text-[#facc15]">★</span>}
                          {p.displayName}
                        </div>
                        <div className="text-[8px] font-bold text-[#7dd3fc]">
                          UID: {pUid} · Lv.{p.level} · 👍{pLikes}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCopyText(pUid, 'UID')}
                        className="cursor-pointer rounded bg-white/15 p-1 text-white/80 hover:text-white"
                        title="Copy UID"
                      >
                        <Copy className="h-2.5 w-2.5" />
                      </button>
                    </div>
                    <div className="mt-1 flex gap-1">
                      <button
                        type="button"
                        disabled={alreadyLiked}
                        onClick={() => onLikeProfile(p.userId)}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-0.5 rounded bg-[#facc15] py-0.5 text-[8px] font-black text-[#0f172a] disabled:opacity-50"
                      >
                        <ThumbsUp className="h-2.5 w-2.5" /> {alreadyLiked ? 'Liked' : 'Like'}
                      </button>
                      {!isFriend && (
                        <button
                          type="button"
                          onClick={() => onSendFriendRequest(p.userId, p.displayName)}
                          className="flex flex-1 cursor-pointer items-center justify-center gap-0.5 rounded bg-[#38bdf8] py-0.5 text-[8px] font-black text-[#0f172a]"
                        >
                          <UserPlus className="h-2.5 w-2.5" /> Add
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onInvitePlayer(p.userId, 'group')}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-0.5 rounded bg-[#22c55e] py-0.5 text-[8px] font-black text-[#0f172a]"
                      >
                        <Send className="h-2.5 w-2.5" /> Group
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* INCOMING FRIEND REQUESTS LIST TAB */}
      {tab === 'reqs' && (
        <div className="max-h-[170px] space-y-1 overflow-y-auto pr-0.5">
          {incomingReqs.length === 0 ? (
            <div className="py-3 text-center text-[9px] font-semibold text-white/60">
              Abhi koi friend request nahi hai.
            </div>
          ) : (
            incomingReqs.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-1 rounded-xl bg-white/10 px-2 py-1.5 text-[10px]">
                <div className="min-w-0">
                  <div className="truncate font-black">{r.fromName}</div>
                  <div className="text-[8px] text-[#7dd3fc]">UID: {getShortUid(r.fromId)}</div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => onRespondRequest(r.id, 'accepted')}
                    className="cursor-pointer rounded bg-[#22c55e] p-1 text-[#0f172a]"
                    title="Accept"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondRequest(r.id, 'rejected')}
                    className="cursor-pointer rounded bg-[#ef4444] p-1 text-white"
                    title="Decline"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ONLINE / FRIENDS LIST TAB */}
      {tab === 'list' && (
        <div className="max-h-[165px] space-y-1 overflow-y-auto pr-0.5">
          {others.length === 0 ? (
            <div className="py-3 text-center text-[9px] font-semibold text-white/60">
              Dusre online players aane par yahan dikhenge.
            </div>
          ) : (
            others.slice(0, 12).map((p) => {
              const live = liveByUid.get(p.userId);
              const isFriend = friendIds.has(p.userId);
              const inMatch = live && (live.phase === 'playing' || live.phase === 'skydive');
              const pLikes = likesCountByUid.get(p.userId) ?? 0;
              return (
                <div key={p.userId} className="flex items-center justify-between gap-1 rounded-xl bg-white/10 px-2 py-1">
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-black">
                      {isFriend && <span className="mr-0.5 text-[#22c55e]">●</span>}
                      {p.displayName}
                      {speakingSet.has(p.userId) && (
                        <span className="ml-1 rounded bg-[#22c55e] px-1 text-[7px] font-black text-[#0f172a]">MIC</span>
                      )}
                    </div>
                    <div className="text-[8px] text-white/70">
                      Lv.{p.level} · 👍{pLikes} {inMatch ? '· PLAY' : live ? '· LIVE' : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    {inMatch && (
                      <button
                        type="button"
                        onClick={() => onSpectate(p.userId, p.displayName)}
                        className="cursor-pointer rounded bg-[#a855f7] p-1 text-white"
                        title="Spectate Live"
                      >
                        <Eye className="h-2.5 w-2.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onLikeProfile(p.userId)}
                      disabled={likedByMe.has(p.userId)}
                      className="cursor-pointer rounded bg-[#f59e0b] p-1 text-[#0f172a] disabled:opacity-45"
                      title="Like Player"
                    >
                      <ThumbsUp className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onInvitePlayer(p.userId, 'group')}
                      className="cursor-pointer rounded bg-[#22c55e] p-1 text-[#0f172a]"
                      title="Invite to Group"
                    >
                      <Send className="h-2.5 w-2.5" />
                    </button>
                    {!isFriend && (
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(p.userId, p.displayName)}
                        className="cursor-pointer rounded bg-[#38bdf8] p-1 text-[#0f172a]"
                        title="Add Friend"
                      >
                        <UserPlus className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

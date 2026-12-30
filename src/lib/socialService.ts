import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { CustomMatchFormat, MapVariant } from '../game/types';

export interface PublicProfileDoc {
  userId: string;
  shortUid: string;
  displayName: string;
  level: number;
  activeSkin: string;
  activeCharacter: string;
  guildName: string;
  vipActive?: boolean;
  instagramHandle?: string;
}

export interface ProfileLikeDoc {
  id: string;
  fromId: string;
  toId: string;
}

export interface FriendRequestDoc {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface MatchInviteDoc {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  roomId: string;
  mapVariant: MapVariant;
  inviteType?: 'match' | 'group' | 'custom';
  roomCode?: string;
  roomPassword?: string;
}

export interface GuildDoc {
  id: string;
  name: string;
  tag: string;
  motto: string;
  ownerId: string;
  ownerName: string;
  memberIds: string[];
  level: number;
}

export interface CustomRoomDoc {
  id: string;
  code: string;
  password: string;
  name: string;
  hostId: string;
  hostName: string;
  mapVariant: MapVariant;
  maxPlayers: number;
  unlimitedGloo: boolean;
  playerIds: string[];
  status: 'waiting' | 'active';
  matchFormat: CustomMatchFormat;
  guildId: string;
}

export async function publishPublicProfile(profile: PublicProfileDoc): Promise<void> {
  try {
    await setDoc(doc(db, 'publicProfiles', profile.userId), {
      userId: profile.userId,
      shortUid: profile.shortUid.slice(0, 16),
      displayName: profile.displayName.slice(0, 32) || 'Player',
      level: Math.max(1, Math.min(200, Math.round(profile.level))),
      activeSkin: profile.activeSkin.slice(0, 32) || 'ranger',
      activeCharacter: profile.activeCharacter.slice(0, 32) || 'recruit',
      guildName: profile.guildName.slice(0, 32),
      vipActive: Boolean(profile.vipActive),
      instagramHandle: (profile.instagramHandle ?? '').slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}

export function subscribePublicProfiles(onData: (profiles: PublicProfileDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'publicProfiles'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: PublicProfileDoc[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          userId: String(d.userId ?? docSnap.id),
          shortUid: String(d.shortUid ?? ''),
          displayName: String(d.displayName ?? 'Player'),
          level: Number(d.level ?? 1),
          activeSkin: String(d.activeSkin ?? 'ranger'),
          activeCharacter: String(d.activeCharacter ?? 'recruit'),
          guildName: String(d.guildName ?? ''),
          vipActive: Boolean(d.vipActive),
          instagramHandle: String(d.instagramHandle ?? ''),
        });
      });
      onData(items);
    },
    () => {}
  );
}

export async function findProfileByShortUid(rawUid: string): Promise<PublicProfileDoc | null> {
  const clean = rawUid.replace(/\D/g, '').slice(0, 12);
  if (clean.length < 6) return null;
  try {
    const q = query(collection(db, 'publicProfiles'), where('shortUid', '==', clean), limit(5));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docSnap = snap.docs[0];
    const d = docSnap.data();
    return {
      userId: String(d.userId ?? docSnap.id),
      shortUid: String(d.shortUid ?? clean),
      displayName: String(d.displayName ?? 'Player'),
      level: Number(d.level ?? 1),
      activeSkin: String(d.activeSkin ?? 'ranger'),
      activeCharacter: String(d.activeCharacter ?? 'recruit'),
      guildName: String(d.guildName ?? ''),
      vipActive: Boolean(d.vipActive),
      instagramHandle: String(d.instagramHandle ?? ''),
    };
  } catch {
    return null;
  }
}

export async function sendProfileLike(fromId: string, toId: string): Promise<void> {
  if (!fromId || !toId || fromId === toId) return;
  const id = `lk_${toId}_${fromId}`.slice(0, 120);
  await setDoc(doc(db, 'profileLikes', id), {
    fromId,
    toId,
    createdAt: serverTimestamp(),
  });
}

export function subscribeProfileLikes(onData: (likes: ProfileLikeDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'profileLikes'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            fromId: String(d.fromId ?? ''),
            toId: String(d.toId ?? ''),
          };
        })
      );
    },
    () => {}
  );
}

export async function sendFriendRequest(
  fromId: string,
  fromName: string,
  toId: string,
  toName: string
): Promise<void> {
  const id = `fr_${fromId}_${toId}`.slice(0, 120);
  await setDoc(doc(db, 'friendRequests', id), {
    fromId,
    fromName: fromName.slice(0, 32) || 'Player',
    toId,
    toName: toName.slice(0, 32) || 'Player',
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export async function respondFriendRequest(reqId: string, status: 'accepted' | 'rejected'): Promise<void> {
  await updateDoc(doc(db, 'friendRequests', reqId), { status });
}

export function subscribeMyFriendRequests(
  userId: string,
  onData: (reqs: FriendRequestDoc[]) => void
): Unsubscribe {
  const qIn = query(collection(db, 'friendRequests'), where('toId', '==', userId), limit(30));
  const qOut = query(collection(db, 'friendRequests'), where('fromId', '==', userId), limit(30));
  let incoming: FriendRequestDoc[] = [];
  let outgoing: FriendRequestDoc[] = [];

  const emit = () => {
    const map = new Map<string, FriendRequestDoc>();
    [...incoming, ...outgoing].forEach((r) => map.set(r.id, r));
    onData(Array.from(map.values()));
  };

  const u1 = onSnapshot(
    qIn,
    (snap) => {
      incoming = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          fromId: String(d.fromId ?? ''),
          fromName: String(d.fromName ?? 'Player'),
          toId: String(d.toId ?? ''),
          toName: String(d.toName ?? 'Player'),
          status: (d.status as FriendRequestDoc['status']) ?? 'pending',
        };
      });
      emit();
    },
    () => {}
  );
  const u2 = onSnapshot(
    qOut,
    (snap) => {
      outgoing = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          fromId: String(d.fromId ?? ''),
          fromName: String(d.fromName ?? 'Player'),
          toId: String(d.toId ?? ''),
          toName: String(d.toName ?? 'Player'),
          status: (d.status as FriendRequestDoc['status']) ?? 'pending',
        };
      });
      emit();
    },
    () => {}
  );
  return () => {
    u1();
    u2();
  };
}

export async function sendMatchInvite(
  fromId: string,
  fromName: string,
  toId: string,
  roomId: string,
  mapVariant: MapVariant,
  extra?: {
    inviteType?: 'match' | 'group' | 'custom';
    roomCode?: string;
    roomPassword?: string;
  }
): Promise<void> {
  const id = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'matchInvites', id), {
    fromId,
    fromName: fromName.slice(0, 32) || 'Player',
    toId,
    roomId: roomId.slice(0, 64),
    mapVariant,
    inviteType: extra?.inviteType ?? 'group',
    roomCode: (extra?.roomCode ?? '').slice(0, 12),
    roomPassword: (extra?.roomPassword ?? '').slice(0, 20),
    createdAt: serverTimestamp(),
  });
}

export async function deleteMatchInvite(invId: string): Promise<void> {
  await deleteDoc(doc(db, 'matchInvites', invId)).catch(() => {});
}

export function subscribeIncomingInvites(
  userId: string,
  onData: (invites: MatchInviteDoc[]) => void
): Unsubscribe {
  const q = query(collection(db, 'matchInvites'), where('toId', '==', userId), limit(15));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            fromId: String(d.fromId ?? ''),
            fromName: String(d.fromName ?? 'Friend'),
            toId: String(d.toId ?? ''),
            roomId: String(d.roomId ?? 'main_arena'),
            mapVariant: (d.mapVariant === 'india' ? 'india' : 'normal') as MapVariant,
            inviteType:
              d.inviteType === 'custom' || d.inviteType === 'match' || d.inviteType === 'group'
                ? d.inviteType
                : 'match',
            roomCode: String(d.roomCode ?? ''),
            roomPassword: String(d.roomPassword ?? ''),
          };
        })
      );
    },
    () => {}
  );
}

// Guilds
export async function createGuild(
  ownerId: string,
  ownerName: string,
  name: string,
  tag: string,
  motto: string
): Promise<string> {
  const id = `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'guilds', id), {
    name: name.trim().slice(0, 24),
    tag: tag.trim().toUpperCase().slice(0, 6),
    motto: motto.trim().slice(0, 80) || 'Booyah Together!',
    ownerId,
    ownerName: ownerName.slice(0, 32) || 'Leader',
    memberIds: [ownerId],
    level: 1,
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function joinGuild(guildId: string, userId: string): Promise<void> {
  await updateDoc(doc(db, 'guilds', guildId), {
    memberIds: arrayUnion(userId),
  });
}

export function subscribeGuilds(onData: (guilds: GuildDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'guilds'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? 'Guild'),
            tag: String(d.tag ?? 'FF'),
            motto: String(d.motto ?? ''),
            ownerId: String(d.ownerId ?? ''),
            ownerName: String(d.ownerName ?? 'Leader'),
            memberIds: Array.isArray(d.memberIds) ? (d.memberIds as string[]) : [],
            level: Number(d.level ?? 1),
          };
        })
      );
    },
    () => {}
  );
}

// Custom Rooms (Supports 1v1, 2v2, 4v4, BR 10-40, Room Password & Unlimited Gloo!)
export async function createCustomRoom(
  hostId: string,
  hostName: string,
  name: string,
  mapVariant: MapVariant,
  maxPlayers: number,
  unlimitedGloo: boolean,
  matchFormat: CustomMatchFormat = 'br',
  guildId = '',
  password = ''
): Promise<CustomRoomDoc> {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const id = `cr_${code}`;
  const cleanPass = password.trim().slice(0, 20);
  const safeMax =
    matchFormat === '1v1'
      ? 2
      : matchFormat === '2v2'
      ? 4
      : matchFormat === '4v4'
      ? 8
      : Math.max(10, Math.min(40, Math.round(maxPlayers)));
  const docData: CustomRoomDoc = {
    id,
    code,
    password: cleanPass,
    name: name.trim().slice(0, 28) || (matchFormat === 'br' ? 'Custom Clash' : `${matchFormat.toUpperCase()} Custom`),
    hostId,
    hostName: hostName.slice(0, 32) || 'Host',
    mapVariant,
    maxPlayers: safeMax,
    unlimitedGloo: true,
    playerIds: [hostId],
    status: 'waiting',
    matchFormat,
    guildId: guildId.slice(0, 64),
  };
  void unlimitedGloo;
  const { id: _docId, ...payload } = docData;
  void _docId;
  await setDoc(doc(db, 'customRooms', id), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  return docData;
}

export async function joinCustomRoom(roomId: string, userId: string): Promise<void> {
  await updateDoc(doc(db, 'customRooms', roomId), {
    playerIds: arrayUnion(userId),
  });
}

export async function setCustomRoomStatus(roomId: string, status: 'waiting' | 'active'): Promise<void> {
  await updateDoc(doc(db, 'customRooms', roomId), { status });
}

export function subscribeCustomRooms(onData: (rooms: CustomRoomDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'customRooms'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            code: String(d.code ?? ''),
            password: String(d.password ?? ''),
            name: String(d.name ?? 'Custom Room'),
            hostId: String(d.hostId ?? ''),
            hostName: String(d.hostName ?? 'Host'),
            mapVariant: (d.mapVariant === 'india' ? 'india' : 'normal') as MapVariant,
            maxPlayers: Number(d.maxPlayers ?? 20),
            unlimitedGloo: true,
            playerIds: Array.isArray(d.playerIds) ? (d.playerIds as string[]) : [],
            status: (d.status === 'active' ? 'active' : 'waiting') as CustomRoomDoc['status'],
            matchFormat: (d.matchFormat === '1v1' || d.matchFormat === '2v2' || d.matchFormat === '4v4'
              ? d.matchFormat
              : 'br') as CustomMatchFormat,
            guildId: String(d.guildId ?? ''),
          };
        })
      );
    },
    () => {}
  );
}

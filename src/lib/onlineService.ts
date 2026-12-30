import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import type { MatchPhase, WeaponId } from '../game/types';

export const GLOBAL_ROOM_ID = 'main_arena';

export interface OnlinePlayerState {
  userId: string;
  displayName: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  phase: MatchPhase;
  skinId: string;
  gunSkinId: string;
  weaponId: WeaponId;
  parachuteOpen: boolean;
  characterId?: string;
  petId?: string;
  kills?: number;
  emoteId?: string;
  crouching?: boolean;
  downed?: boolean;
  reviveTarget?: string;
  updatedAtMs: number;
}

export interface OnlineHitEvent {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  damage: number;
  weapon: string;
  headshot: boolean;
}

export async function publishMyOnlineState(
  roomId: string,
  state: Omit<OnlinePlayerState, 'updatedAtMs'>
): Promise<void> {
  try {
    const ref = doc(db, 'onlineRooms', roomId, 'players', state.userId);
    await setDoc(ref, {
      userId: state.userId,
      displayName: state.displayName.slice(0, 32) || 'Player',
      x: Math.max(-235, Math.min(235, Number.isFinite(state.x) ? state.x : 0)),
      y: Math.max(-10, Math.min(135, Number.isFinite(state.y) ? state.y : 0)),
      z: Math.max(-235, Math.min(235, Number.isFinite(state.z) ? state.z : 0)),
      yaw: Number.isFinite(state.yaw) ? state.yaw : 0,
      hp: Math.max(0, Math.min(100, Math.round(state.hp))),
      alive: Boolean(state.alive),
      phase: state.phase,
      skinId: state.skinId.slice(0, 32) || 'ranger',
      gunSkinId: state.gunSkinId.slice(0, 32) || 'default',
      weaponId: state.weaponId.slice(0, 16) || 'pistol',
      parachuteOpen: Boolean(state.parachuteOpen),
      characterId: (state.characterId || 'recruit').slice(0, 32),
      petId: (state.petId || 'none').slice(0, 32),
      kills: Math.max(0, Math.min(100, Math.round(state.kills ?? 0))),
      emoteId: (state.emoteId || 'none').slice(0, 24),
      crouching: Boolean(state.crouching),
      downed: Boolean(state.downed),
      reviveTarget: (state.reviveTarget || '').slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Drop transient network blips quietly during fast gameplay
  }
}

export async function leaveOnlineRoom(roomId: string, userId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'onlineRooms', roomId, 'players', userId));
  } catch {
    // Ignore on cleanup
  }
}

export function subscribeOnlinePlayers(
  roomId: string,
  onPlayers: (players: OnlinePlayerState[]) => void
): Unsubscribe {
  const col = collection(db, 'onlineRooms', roomId, 'players');
  return onSnapshot(
    col,
    (snap) => {
      const now = Date.now();
      const list: OnlinePlayerState[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs = typeof ts?.toMillis === 'function' ? ts.toMillis() : now;
        // Hide stale players inactive > 20s
        if (now - updatedAtMs > 20000) return;
        list.push({
          userId: String(d.userId ?? docSnap.id),
          displayName: String(d.displayName ?? 'Player'),
          x: Number(d.x ?? 0),
          y: Number(d.y ?? 0),
          z: Number(d.z ?? 0),
          yaw: Number(d.yaw ?? 0),
          hp: Number(d.hp ?? 100),
          alive: Boolean(d.alive),
          phase: (d.phase as MatchPhase) ?? 'lobby',
          skinId: String(d.skinId ?? 'ranger'),
          gunSkinId: String(d.gunSkinId ?? 'default'),
          weaponId: (d.weaponId as WeaponId) ?? 'pistol',
          parachuteOpen: Boolean(d.parachuteOpen),
          characterId: typeof d.characterId === 'string' ? d.characterId : 'recruit',
          petId: typeof d.petId === 'string' ? d.petId : 'none',
          kills: Number(d.kills ?? 0),
          emoteId: typeof d.emoteId === 'string' ? d.emoteId : 'none',
          crouching: Boolean(d.crouching),
          downed: Boolean(d.downed),
          reviveTarget: typeof d.reviveTarget === 'string' ? d.reviveTarget : '',
          updatedAtMs,
        });
      });
      onPlayers(list);
    },
    () => {
      // Quiet fallback on offline/disconnect
    }
  );
}

export async function sendOnlineHit(
  roomId: string,
  hit: Omit<OnlineHitEvent, 'id'>
): Promise<void> {
  try {
    const id = `hit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'onlineRooms', roomId, 'hits', id), {
      fromId: hit.fromId,
      fromName: hit.fromName.slice(0, 32) || 'Player',
      toId: hit.toId,
      damage: Math.max(1, Math.min(200, Math.round(hit.damage))),
      weapon: hit.weapon.slice(0, 20),
      headshot: Boolean(hit.headshot),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Drop transient network blips quietly
  }
}

export function subscribeIncomingHits(
  roomId: string,
  myUserId: string,
  onHit: (hit: OnlineHitEvent) => void
): Unsubscribe {
  const seen = new Set<string>();
  const q = query(collection(db, 'onlineRooms', roomId, 'hits'), where('toId', '==', myUserId));
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const id = change.doc.id;
        if (seen.has(id)) return;
        seen.add(id);
        const d = change.doc.data();
        onHit({
          id,
          fromId: String(d.fromId ?? ''),
          fromName: String(d.fromName ?? 'Rival'),
          toId: String(d.toId ?? ''),
          damage: Number(d.damage ?? 10),
          weapon: String(d.weapon ?? 'GUN'),
          headshot: Boolean(d.headshot),
        });
        // Clean up consumed hit event idempotently
        void deleteDoc(change.doc.ref).catch(() => {});
      });
    },
    () => {
      // Quiet fallback
    }
  );
}

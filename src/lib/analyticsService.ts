import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { getShortUid } from '../game/types';
import { db } from './firebase';
import type { WalletDoc } from './walletService';

export type ActivityStatus = 'viewing' | 'lobby' | 'playing' | 'left';

export interface PlayerActivityRow {
  userId: string;
  shortUid: string;
  displayName: string;
  status: ActivityStatus;
  matchesPlayed: number;
  totalPlaySeconds: number;
  totalKills: number;
  lastSeenMs: number;
}

export interface ServerSessionRow {
  sessionId: string;
  userId: string;
  shortUid: string;
  displayName: string;
  isGuest: boolean;
  status: ActivityStatus;
  matchesPlayed: number;
  totalPlaySeconds: number;
  totalKills: number;
  firstSeenMs: number;
  lastSeenMs: number;
}

export interface ServerAnalyticsSummary {
  liveActive: number;
  livePlaying: number;
  liveLobby: number;
  bouncedCount: number;
  guestCount: number;
  totalSessions: number;
  sessions: ServerSessionRow[];
  serverTimeMs: number;
}

export interface AdminWalletRow {
  userId: string;
  displayName: string;
  wins: number;
  bestKills: number;
  xp: number;
  level: number;
  coins: number;
  diamonds: number;
  membershipActive: boolean;
  updatedAtMs: number;
}

const SESSION_ID_KEY = 'agni_analytics_sid_v1';
const LOCAL_STATS_KEY = 'agni_analytics_stats_v1';

interface LocalStats {
  matchesPlayed: number;
  totalPlaySeconds: number;
  totalKills: number;
}

export function getAnalyticsSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,48}$/.test(existing)) return existing;
    const next = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    window.localStorage.setItem(SESSION_ID_KEY, next);
    return next;
  } catch {
    return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

export function loadLocalPlayStats(): LocalStats {
  try {
    const raw = window.localStorage.getItem(LOCAL_STATS_KEY);
    if (!raw) return { matchesPlayed: 0, totalPlaySeconds: 0, totalKills: 0 };
    const d = JSON.parse(raw) as Partial<LocalStats>;
    return {
      matchesPlayed: Math.max(0, Math.floor(Number(d.matchesPlayed ?? 0))),
      totalPlaySeconds: Math.max(0, Math.floor(Number(d.totalPlaySeconds ?? 0))),
      totalKills: Math.max(0, Math.floor(Number(d.totalKills ?? 0))),
    };
  } catch {
    return { matchesPlayed: 0, totalPlaySeconds: 0, totalKills: 0 };
  }
}

export function saveLocalPlayStats(stats: LocalStats): void {
  try {
    window.localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export function sendServerHeartbeat(payload: {
  sessionId: string;
  userId: string;
  shortUid: string;
  displayName: string;
  isGuest: boolean;
  status: ActivityStatus;
  matchesPlayed: number;
  totalPlaySeconds: number;
  totalKills: number;
}): void {
  void fetch('/api/analytics/beat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}

export function sendServerLeaveBeacon(payload: {
  sessionId: string;
  matchesPlayed: number;
  totalPlaySeconds: number;
}): void {
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      const ok = navigator.sendBeacon('/api/analytics/leave', new Blob([body], { type: 'text/plain' }));
      if (ok) return;
    }
  } catch {
    // fall through
  }
  void fetch('/api/analytics/leave', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

export async function syncPlayerActivityToFirestore(
  user: User,
  status: ActivityStatus,
  localStats: LocalStats
): Promise<void> {
  if (!user.emailVerified) return;
  const ref = doc(db, 'playerActivity', user.uid);
  try {
    let prevMatches = 0;
    let prevSecs = 0;
    let prevKills = 0;
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        const d = existing.data();
        prevMatches = Math.max(0, Math.floor(Number(d.matchesPlayed ?? 0)));
        prevSecs = Math.max(0, Math.floor(Number(d.totalPlaySeconds ?? 0)));
        prevKills = Math.max(0, Math.floor(Number(d.totalKills ?? 0)));
      }
    } catch {
      // ok on first write
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 48);
    await setDoc(ref, {
      userId: user.uid,
      shortUid: getShortUid(user.uid),
      displayName,
      status,
      matchesPlayed: Math.min(100000, Math.max(prevMatches, Math.floor(localStats.matchesPlayed))),
      totalPlaySeconds: Math.min(100000000, Math.max(prevSecs, Math.floor(localStats.totalPlaySeconds))),
      totalKills: Math.min(1000000, Math.max(prevKills, Math.floor(localStats.totalKills))),
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export function subscribeAdminPlayerActivities(
  onData: (rows: PlayerActivityRow[]) => void
): Unsubscribe {
  const q = query(collection(db, 'playerActivity'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: PlayerActivityRow[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const st = d.status;
        const status: ActivityStatus =
          st === 'viewing' || st === 'lobby' || st === 'playing' || st === 'left' ? st : 'left';
        items.push({
          userId: String(d.userId ?? docSnap.id),
          shortUid: String(d.shortUid ?? ''),
          displayName: String(d.displayName ?? 'Player'),
          status,
          matchesPlayed: Number(d.matchesPlayed ?? 0),
          totalPlaySeconds: Number(d.totalPlaySeconds ?? 0),
          totalKills: Number(d.totalKills ?? 0),
          lastSeenMs: Number(d.lastSeenMs ?? 0),
        });
      });
      onData(items);
    },
    () => {
      onData([]);
    }
  );
}

export function subscribeAdminWallets(
  onData: (rows: AdminWalletRow[]) => void
): Unsubscribe {
  const q = query(collection(db, 'wallets'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: AdminWalletRow[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Partial<WalletDoc> & { updatedAt?: { toMillis?: () => number } };
        items.push({
          userId: String(d.userId ?? docSnap.id),
          displayName: String(d.displayName ?? 'Player'),
          wins: Number(d.wins ?? 0),
          bestKills: Number(d.bestKills ?? 0),
          xp: Number(d.xp ?? 0),
          level: Math.max(1, Number(d.level ?? 1)),
          coins: Number(d.coins ?? 0),
          diamonds: Number(d.diamonds ?? 0),
          membershipActive: Boolean(d.membershipActive) && Number(d.membershipExpiresAtMs ?? 0) > Date.now(),
          updatedAtMs: typeof d.updatedAt?.toMillis === 'function' ? d.updatedAt.toMillis() : 0,
        });
      });
      onData(items);
    },
    () => {
      onData([]);
    }
  );
}

export async function fetchServerAnalyticsSummary(): Promise<ServerAnalyticsSummary | null> {
  try {
    const res = await fetch('/api/analytics/summary', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as ServerAnalyticsSummary;
  } catch {
    return null;
  }
}

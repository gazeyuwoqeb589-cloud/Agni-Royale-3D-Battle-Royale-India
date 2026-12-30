import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { ADMIN_EMAIL, auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

export type PackageId = 'd100' | 'd310' | 'd520' | 'd1060' | 'm899';

export interface DiamondPackage {
  id: PackageId;
  diamonds: number;
  bonusLabel?: string;
  priceInr: number;
  isMembership?: boolean;
}

export const MONTHLY_MEMBERSHIP_PACKAGE: DiamondPackage = {
  id: 'm899',
  diamonds: 1500,
  bonusLabel: '30 DAYS VIP · BEST PROFIT',
  priceInr: 899,
  isMembership: true,
};

export const DIAMOND_PACKAGES: DiamondPackage[] = [
  { id: 'd100', diamonds: 100, priceInr: 80 },
  { id: 'd310', diamonds: 310, bonusLabel: '+10% Bonus', priceInr: 240 },
  { id: 'd520', diamonds: 520, bonusLabel: 'Popular', priceInr: 390 },
  { id: 'd1060', diamonds: 1060, bonusLabel: 'Best Value', priceInr: 760 },
];

export interface WalletDoc {
  userId: string;
  displayName: string;
  coins: number;
  diamonds: number;
  wins: number;
  bestKills: number;
  unlockedSkins: string[];
  activeSkin: string;
  unlockedGunSkins: string[];
  activeGunSkin: string;
  luckSpinCount: number;
  luckClaimedIds: string[];
  xp: number;
  level: number;
  unlockedCharacters: string[];
  activeCharacter: string;
  unlockedPets: string[];
  activePet: string;
  booyahPassPremium: boolean;
  booyahClaimedTiers: string[];
  guildId: string;
  membershipActive: boolean;
  membershipExpiresAtMs: number;
  membershipLastClaimMs: number;
  claimedLevelRewards: number[];
  instagramHandle: string;
}

export interface DiamondOrderDoc {
  id: string;
  userId: string;
  playerName: string;
  packageId: PackageId;
  diamonds: number;
  priceInr: number;
  utr: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAtMs: number;
}

export interface PaymentSettingsDoc {
  upiId: string;
  upiName: string;
  qrDataUrl: string;
  note: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettingsDoc = {
  upiId: 'kumbhakaranurag0@okicici',
  upiName: 'TG Anurag',
  qrDataUrl: '/assets/aistudio/GooglePay_QR__1__5eebe434.png',
  note: 'QR scan karke payment karein (TG Anurag), phir neeche UTR / Transaction ID daalein.',
};

export function isUserAdmin(user: User | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified && user.email === ADMIN_EMAIL);
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function mapWallet(d: Record<string, unknown>): WalletDoc {
  return {
    userId: String(d.userId ?? ''),
    displayName: String(d.displayName ?? 'Player'),
    coins: Number(d.coins ?? 0),
    diamonds: Number(d.diamonds ?? 0),
    wins: Number(d.wins ?? 0),
    bestKills: Number(d.bestKills ?? 0),
    unlockedSkins: Array.isArray(d.unlockedSkins) ? (d.unlockedSkins as string[]) : ['ranger'],
    activeSkin: typeof d.activeSkin === 'string' ? d.activeSkin : 'ranger',
    unlockedGunSkins: Array.isArray(d.unlockedGunSkins)
      ? Array.from(new Set(['default', ...(d.unlockedGunSkins as string[])]))
      : ['default'],
    activeGunSkin: typeof d.activeGunSkin === 'string' ? d.activeGunSkin : 'default',
    luckSpinCount: Number(d.luckSpinCount ?? 0),
    luckClaimedIds: Array.isArray(d.luckClaimedIds) ? (d.luckClaimedIds as string[]) : [],
    xp: Number(d.xp ?? 0),
    level: Math.max(1, Number(d.level ?? 1)),
    unlockedCharacters: Array.isArray(d.unlockedCharacters)
      ? Array.from(new Set(['recruit', ...(d.unlockedCharacters as string[])]))
      : ['recruit'],
    activeCharacter: typeof d.activeCharacter === 'string' ? d.activeCharacter : 'recruit',
    unlockedPets: Array.isArray(d.unlockedPets)
      ? Array.from(new Set(['none', ...(d.unlockedPets as string[])]))
      : ['none'],
    activePet: typeof d.activePet === 'string' ? d.activePet : 'none',
    booyahPassPremium: Boolean(d.booyahPassPremium),
    booyahClaimedTiers: Array.isArray(d.booyahClaimedTiers) ? (d.booyahClaimedTiers as string[]) : [],
    guildId: typeof d.guildId === 'string' ? d.guildId : '',
    membershipActive: Boolean(d.membershipActive) && Number(d.membershipExpiresAtMs ?? 0) > Date.now(),
    membershipExpiresAtMs: Number(d.membershipExpiresAtMs ?? 0),
    membershipLastClaimMs: Number(d.membershipLastClaimMs ?? 0),
    claimedLevelRewards: Array.isArray(d.claimedLevelRewards)
      ? (d.claimedLevelRewards as number[]).map((n) => Number(n))
      : [],
    instagramHandle: typeof d.instagramHandle === 'string' ? d.instagramHandle : '',
  };
}

export async function ensureWallet(user: User, fallbackCoins = 0, fallbackSkins = ['ranger'], activeSkin = 'ranger'): Promise<WalletDoc> {
  const ref = doc(db, 'wallets', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapWallet(snap.data() as Record<string, unknown>);
    }
    const safeName = (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 48);
    const initialCoins = Math.min(500, Math.max(0, Math.floor(fallbackCoins)));
    const newWallet: WalletDoc = {
      userId: user.uid,
      displayName: safeName,
      coins: initialCoins,
      diamonds: 0,
      wins: 0,
      bestKills: 0,
      unlockedSkins: Array.from(new Set(['ranger', ...fallbackSkins])).slice(0, 40),
      activeSkin: activeSkin.slice(0, 32),
      unlockedGunSkins: ['default'],
      activeGunSkin: 'default',
      luckSpinCount: 0,
      luckClaimedIds: [],
      xp: 0,
      level: 1,
      unlockedCharacters: ['recruit'],
      activeCharacter: 'recruit',
      unlockedPets: ['none'],
      activePet: 'none',
      booyahPassPremium: false,
      booyahClaimedTiers: [],
      guildId: '',
      membershipActive: false,
      membershipExpiresAtMs: 0,
      membershipLastClaimMs: 0,
      claimedLevelRewards: [],
      instagramHandle: '',
    };
    await setDoc(ref, {
      ...newWallet,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newWallet;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wallets/${user.uid}`);
  }
}

export function subscribeWallet(
  userId: string,
  onData: (wallet: WalletDoc | null) => void
): Unsubscribe {
  const ref = doc(db, 'wallets', userId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapWallet(snap.data() as Record<string, unknown>));
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `wallets/${userId}`);
    }
  );
}

export async function updateWalletSkinOrStats(
  userId: string,
  patch: Partial<Omit<WalletDoc, 'userId'>>
): Promise<void> {
  const ref = doc(db, 'wallets', userId);
  try {
    await updateDoc(ref, {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `wallets/${userId}`);
  }
}

export async function submitDiamondOrder(
  user: User,
  pkg: DiamondPackage,
  utrInput: string
): Promise<string> {
  const cleanUtr = utrInput.trim().slice(0, 40);
  if (cleanUtr.length < 6) {
    throw new Error('UTR / Transaction ID must be at least 6 characters.');
  }
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ref = doc(db, 'diamondOrders', orderId);
  const playerName = (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 48);

  try {
    await setDoc(ref, {
      userId: user.uid,
      playerName,
      packageId: pkg.id,
      diamonds: pkg.diamonds,
      priceInr: pkg.priceInr,
      utr: cleanUtr,
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `diamondOrders/${orderId}`);
  }
}

function mapOrder(id: string, d: Record<string, unknown>): DiamondOrderDoc {
  const ts = d.createdAt as { toMillis?: () => number } | undefined;
  return {
    id,
    userId: String(d.userId ?? ''),
    playerName: String(d.playerName ?? 'Player'),
    packageId: (d.packageId as DiamondOrderDoc['packageId']) ?? 'd100',
    diamonds: Number(d.diamonds ?? 0),
    priceInr: Number(d.priceInr ?? 0),
    utr: String(d.utr ?? ''),
    status: (d.status as DiamondOrderDoc['status']) ?? 'pending',
    adminNote: String(d.adminNote ?? ''),
    createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : Date.now(),
  };
}

export function subscribeMyOrders(userId: string, onData: (orders: DiamondOrderDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'diamondOrders'), where('userId', '==', userId), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'diamondOrders');
    }
  );
}

export function subscribeAllOrdersForAdmin(onData: (orders: DiamondOrderDoc[]) => void): Unsubscribe {
  const q = query(collection(db, 'diamondOrders'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return b.createdAtMs - a.createdAtMs;
        });
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'diamondOrders');
    }
  );
}

// Atomic Admin approval: updates order status + credits player Diamonds inside one transaction!
export async function adminApproveOrder(order: DiamondOrderDoc, note = 'Payment received'): Promise<void> {
  const orderRef = doc(db, 'diamondOrders', order.id);
  const walletRef = doc(db, 'wallets', order.userId);
  try {
    await runTransaction(db, async (tx) => {
      const ordSnap = await tx.get(orderRef);
      if (!ordSnap.exists()) throw new Error('Order not found.');
      if (ordSnap.data().status !== 'pending') throw new Error('Order already processed.');

      const walSnap = await tx.get(walletRef);
      const safeNote = note.trim().slice(0, 120);

      tx.update(orderRef, {
        status: 'approved',
        adminNote: safeNote,
        updatedAt: serverTimestamp(),
      });

      if (walSnap.exists()) {
        const currentDiamonds = Number(walSnap.data().diamonds ?? 0);
        const walletUpdate: Record<string, unknown> = {
          diamonds: currentDiamonds + order.diamonds,
          updatedAt: serverTimestamp(),
        };
        if (order.packageId === 'm899') {
          const prevExpiry = Number(walSnap.data().membershipExpiresAtMs ?? 0);
          const base = prevExpiry > Date.now() ? prevExpiry : Date.now();
          walletUpdate.membershipActive = true;
          walletUpdate.membershipExpiresAtMs = base + 30 * 24 * 60 * 60 * 1000;
        }
        tx.update(walletRef, walletUpdate);
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `diamondOrders/${order.id}`);
  }
}

export async function claimDailyMembershipDiamonds(userId: string, currentDiamonds: number): Promise<void> {
  const ref = doc(db, 'wallets', userId);
  await updateDoc(ref, {
    diamonds: currentDiamonds + 60,
    membershipLastClaimMs: Date.now(),
    updatedAt: serverTimestamp(),
  });
}

export async function saveVipInstagramHandle(userId: string, handle: string): Promise<string> {
  const clean = handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 30);
  const formatted = clean ? `@${clean}` : '';
  const ref = doc(db, 'wallets', userId);
  await updateDoc(ref, {
    instagramHandle: formatted,
    updatedAt: serverTimestamp(),
  });
  return formatted;
}

export async function adminRejectOrder(orderId: string, note = 'Payment not received'): Promise<void> {
  const orderRef = doc(db, 'diamondOrders', orderId);
  try {
    await updateDoc(orderRef, {
      status: 'rejected',
      adminNote: note.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `diamondOrders/${orderId}`);
  }
}

export function subscribePaymentSettings(onData: (settings: PaymentSettingsDoc | null) => void): Unsubscribe {
  const ref = doc(db, 'settings', 'payment');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        upiId: String(d.upiId ?? ''),
        upiName: String(d.upiName ?? ''),
        qrDataUrl: String(d.qrDataUrl ?? ''),
        note: String(d.note ?? ''),
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'settings/payment');
    }
  );
}

export async function savePaymentSettings(settings: PaymentSettingsDoc): Promise<void> {
  const ref = doc(db, 'settings', 'payment');
  try {
    await setDoc(ref, {
      upiId: settings.upiId.trim().slice(0, 100),
      upiName: settings.upiName.trim().slice(0, 60),
      qrDataUrl: settings.qrDataUrl.slice(0, 400000),
      note: settings.note.trim().slice(0, 180),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/payment');
  }
}

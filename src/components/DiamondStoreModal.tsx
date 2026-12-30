import React, { useRef, useState } from 'react';
import { type User } from 'firebase/auth';
import { Check, Clock, Coins, Copy, Crown, Crosshair, Gem, Instagram, LogIn, Search, ShieldCheck, Shirt, Sparkles, X, XCircle } from 'lucide-react';
import { GUN_SKINS, type LuckRoyaleItem, type Rarity, SKINS } from '../game/types';
import {
  GOLD_ROYALE_10X_COINS,
  GOLD_ROYALE_COST_COINS,
  GOLD_ROYALE_POOL,
  type GoldRoyaleItem,
  WEAPON_CATALOG_100,
  type WeaponClass,
} from '../game/weaponsCatalog';
import {
  DEFAULT_PAYMENT_SETTINGS,
  DIAMOND_PACKAGES,
  type DiamondOrderDoc,
  type DiamondPackage,
  MONTHLY_MEMBERSHIP_PACKAGE,
  type PaymentSettingsDoc,
  submitDiamondOrder,
} from '../lib/walletService';
import { LuckRoyalePanel } from './LuckRoyalePanel';

export type StoreTab = 'luck' | 'gold' | 'membership' | 'diamonds' | 'skins' | 'orders';

export interface VipCreatorEntry {
  userId: string;
  displayName: string;
  instagramHandle: string;
  vipActive?: boolean;
}

interface DiamondStoreModalProps {
  user: User | null;
  coins: number;
  diamonds: number;
  membershipActive: boolean;
  membershipExpiresAtMs: number;
  membershipLastClaimMs: number;
  instagramHandle?: string;
  vipCreators?: VipCreatorEntry[];
  unlockedSkins: string[];
  activeSkin: string;
  unlockedGunSkins: string[];
  activeGunSkin: string;
  luckSpinCount: number;
  luckClaimedIds: string[];
  newSkinIds?: string[];
  newGunSkinIds?: string[];
  onClearNewSkin?: (id: string) => void;
  onClearNewGunSkin?: (id: string) => void;
  paymentSettings: PaymentSettingsDoc | null;
  myOrders: DiamondOrderDoc[];
  initialTab?: StoreTab;
  authError?: string | null;
  onSignIn: () => Promise<void>;
  onClaimDailyVip: () => Promise<void>;
  onSaveInstagram?: (handle: string) => Promise<void>;
  onBuyOrEquipSkin: (skinId: string) => void;
  onBuyOrEquipGunSkin: (gunSkinId: string) => void;
  onLuckSpinCommit: (item: LuckRoyaleItem, cost: number) => Promise<void>;
  onLuckReset: () => Promise<void>;
  onGoldSpinCommit?: (item: GoldRoyaleItem, cost: number) => Promise<void>;
  onClose: () => void;
}

const RARITY_STYLES: Record<Rarity, string> = {
  common: 'bg-[#64748b] text-white',
  rare: 'bg-[#0284c7] text-white',
  epic: 'bg-[#9333ea] text-white',
  legendary: 'bg-[#d97706] text-white',
  mythic: 'bg-[#dc2626] text-[#fef08a]',
};

export const DiamondStoreModal: React.FC<DiamondStoreModalProps> = ({
  user,
  coins,
  diamonds,
  membershipActive,
  membershipExpiresAtMs,
  membershipLastClaimMs,
  instagramHandle = '',
  vipCreators = [],
  unlockedSkins,
  activeSkin,
  unlockedGunSkins,
  activeGunSkin,
  luckSpinCount,
  luckClaimedIds,
  newSkinIds = [],
  newGunSkinIds = [],
  onClearNewSkin,
  onClearNewGunSkin,
  paymentSettings,
  myOrders,
  initialTab = 'luck',
  authError,
  onSignIn,
  onClaimDailyVip,
  onSaveInstagram,
  onBuyOrEquipSkin,
  onBuyOrEquipGunSkin,
  onLuckSpinCommit,
  onLuckReset,
  onGoldSpinCommit,
  onClose,
}) => {
  const hasNewSkins = newSkinIds.length > 0;
  const hasNewGunSkins = newGunSkinIds.length > 0;
  const hasAnyNewStoreItem = hasNewSkins || hasNewGunSkins;
  const [tab, setTab] = useState<StoreTab>(initialTab);
  const [skinSubTab, setSkinSubTab] = useState<'bundles' | 'guns' | 'catalog'>('bundles');
  const [gunFilter, setGunFilter] = useState<'ALL' | WeaponClass>('ALL');
  const [gunSearch, setGunSearch] = useState('');
  const [goldSpinning, setGoldSpinning] = useState(false);
  const [goldHighlight, setGoldHighlight] = useState<number>(0);
  const [goldWon, setGoldWon] = useState<GoldRoyaleItem | null>(null);
  const [instaInput, setInstaInput] = useState(instagramHandle);
  const [savingInsta, setSavingInsta] = useState(false);
  const [instaMsg, setInstaMsg] = useState<string | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<DiamondPackage>(
    initialTab === 'membership' ? MONTHLY_MEMBERSHIP_PACKAGE : DIAMOND_PACKAGES[1]
  );
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimingVip, setClaimingVip] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const utrInputRef = useRef<HTMLInputElement | null>(null);
  const canClaimDailyVip = membershipActive && Date.now() - membershipLastClaimMs >= 20 * 60 * 60 * 1000;
  const daysLeft = membershipActive ? Math.max(1, Math.ceil((membershipExpiresAtMs - Date.now()) / (24 * 60 * 60 * 1000))) : 0;

  const pickWeightedGold = (): { item: GoldRoyaleItem; idx: number } => {
    const total = GOLD_ROYALE_POOL.reduce((s, r) => s + r.weight, 0);
    let r = Math.random() * total;
    for (let i = 0; i < GOLD_ROYALE_POOL.length; i++) {
      r -= GOLD_ROYALE_POOL[i].weight;
      if (r <= 0) return { item: GOLD_ROYALE_POOL[i], idx: i };
    }
    return { item: GOLD_ROYALE_POOL[0], idx: 0 };
  };

  const handleGoldSpin = async (multi: boolean) => {
    if (!onGoldSpinCommit || goldSpinning) return;
    const cost = multi ? GOLD_ROYALE_10X_COINS : GOLD_ROYALE_COST_COINS;
    if (coins < cost) {
      setFeedback({ kind: 'err', msg: `Gold Royale spin ke liye ${cost} Coins chahiye!` });
      return;
    }
    setGoldSpinning(true);
    setGoldWon(null);
    setFeedback(null);
    const { item, idx } = pickWeightedGold();
    let step = 0;
    const totalSteps = 14 + idx;
    const timer = window.setInterval(() => {
      setGoldHighlight(step % GOLD_ROYALE_POOL.length);
      step++;
      if (step > totalSteps) {
        window.clearInterval(timer);
        setGoldHighlight(idx);
        setGoldWon(item);
        void onGoldSpinCommit(item, cost).finally(() => setGoldSpinning(false));
      }
    }, 65);
  };

  const handleSaveInsta = async () => {
    if (!onSaveInstagram) return;
    setSavingInsta(true);
    setInstaMsg(null);
    try {
      await onSaveInstagram(instaInput.trim());
      setInstaMsg('Saved! Ab sabhi players ko VIP Creators Wall me dikhega.');
    } catch (err) {
      setInstaMsg(err instanceof Error ? err.message : 'Save nahi ho paya.');
    } finally {
      setSavingInsta(false);
    }
  };

  const activePayment: PaymentSettingsDoc = {
    upiId: paymentSettings?.upiId || DEFAULT_PAYMENT_SETTINGS.upiId,
    upiName: paymentSettings?.upiName || DEFAULT_PAYMENT_SETTINGS.upiName,
    qrDataUrl: paymentSettings?.qrDataUrl || DEFAULT_PAYMENT_SETTINGS.qrDataUrl,
    note: paymentSettings?.note || DEFAULT_PAYMENT_SETTINGS.note,
  };

  const handleCopyUpi = () => {
    if (!activePayment.upiId) return;
    void navigator.clipboard?.writeText(activePayment.upiId);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!user) {
      setFeedback({
        kind: 'err',
        msg: 'UTR submit karne ke liye pehle Google se Sign In karein.',
      });
      await onSignIn();
      return;
    }

    if (utr.trim().length < 6) {
      setFeedback({
        kind: 'err',
        msg: 'Kam se kam 6 digit/character ka UTR / Transaction ID daalein.',
      });
      utrInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await submitDiamondOrder(user, selectedPkg, utr);
      setUtr('');
      setFeedback({
        kind: 'ok',
        msg: 'Request bhej di gayi! Admin payment verify karke Diamonds add kar dega.',
      });
      setTab('orders');
    } catch (err) {
      setFeedback({
        kind: 'err',
        msg: err instanceof Error ? err.message : 'Order submit nahi ho paya.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f172a]/72 p-2.5 sm:p-4">
      <div className="modal-pop flex max-h-[94vh] w-full max-w-[900px] flex-col overflow-hidden rounded-3xl border-[3px] border-[#182230] bg-[#fffaf0] shadow-[0_12px_0_rgba(15,23,42,0.4)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#e5dac1] bg-[#0f172a] px-4 py-3 text-white sm:px-5">
          <div className="flex items-center gap-2">
            <Crown className="h-6 w-6 text-[#facc15]" />
            <h2 className="font-display text-lg font-bold tracking-wide sm:text-2xl">Booyah Store &amp; Royale</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-black">
              <span className="h-3.5 w-3.5 rounded-full bg-[#facc15]" />
              <span className="tabular-nums">{coins}</span>
            </div>
            <button
              type="button"
              onClick={() => setTab('diamonds')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0284c7]/45 px-3 py-1.5 text-sm font-black text-[#7dd3fc] hover:bg-[#0284c7]/65"
            >
              <Gem className="h-4 w-4" />
              <span className="tabular-nums">{diamonds}</span>
              <span className="ml-0.5 rounded bg-[#facc15] px-1.5 text-[10px] text-[#0f172a]">+</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              aria-label="Close Store"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b-2 border-[#e5dac1] bg-[#f5efe0] px-3 py-2.5 sm:px-5">
          {(
            [
              { id: 'luck', label: 'Diamond Royale (9💎)', dot: false },
              { id: 'gold', label: 'Gold Royale (300🪙)', dot: false },
              { id: 'membership', label: 'VIP ₹899 (+60💎/d)', dot: false },
              { id: 'skins', label: 'Skins & 100 Guns', dot: hasAnyNewStoreItem },
              { id: 'diamonds', label: 'Top-Up QR', dot: false },
              { id: 'orders', label: `Orders (${myOrders.length})`, dot: false },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`font-display relative cursor-pointer rounded-xl border-2 px-3.5 py-2 text-xs font-black sm:text-sm ${
                tab === t.id
                  ? t.id === 'luck'
                    ? 'border-[#182230] bg-[#facc15] text-[#0f172a]'
                    : t.id === 'gold'
                    ? 'border-[#182230] bg-[#f59e0b] text-[#0f172a]'
                    : t.id === 'membership'
                    ? 'border-[#182230] bg-[#9333ea] text-[#fef08a]'
                    : 'border-[#182230] bg-[#ff6b2b] text-white'
                  : 'border-transparent bg-white/80 text-[#334155] hover:bg-white'
              }`}
            >
              {t.label}
              {t.dot && (
                <span
                  className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-white shadow-sm"
                  aria-label="New items unlocked"
                />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 text-[#0f172a] sm:p-4">
          {tab === 'luck' && (
            <LuckRoyalePanel
              user={user}
              diamonds={diamonds}
              spinCount={luckSpinCount}
              claimedIds={luckClaimedIds}
              onSpinCommit={onLuckSpinCommit}
              onResetPool={onLuckReset}
              onNeedDiamonds={() => setTab('diamonds')}
              onSignIn={onSignIn}
            />
          )}

          {tab === 'gold' && (
            <div className="space-y-4">
              <div className="rounded-3xl border-[3px] border-[#182230] bg-gradient-to-br from-[#fef3c7] via-[#fde68a] to-[#fed7aa] p-4 shadow-[0_6px_0_rgba(15,23,42,0.2)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display flex items-center gap-1.5 text-xl font-bold text-[#0f172a]">
                      <Coins className="h-5 w-5 text-[#d97706]" /> Gold Royale (Coins Spin)
                    </div>
                    <p className="text-xs font-bold text-[#78350f]">
                      Coins se spin karke outfits, gun skin &amp; jackpot gold jeeto! (Mythic items Diamond Royale me hain.)
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-[#182230] bg-[#0f172a] px-3 py-1.5 text-xs font-black text-[#facc15]">
                    {coins} COINS
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {GOLD_ROYALE_POOL.map((item, idx) => {
                    const active = goldHighlight === idx;
                    return (
                      <div
                        key={item.id}
                        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-3.5 text-center transition-all ${
                          active
                            ? 'scale-105 border-[#dc2626] bg-white shadow-[0_0_0_3px_#facc15]'
                            : 'border-[#182230]/25 bg-white/85'
                        }`}
                      >
                        <span className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${RARITY_STYLES[item.rarity]}`}>
                          {item.rarity}
                        </span>
                        <div
                          className="mt-3 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#182230]"
                          style={{ backgroundColor: item.colorHex }}
                        >
                          {item.kind === 'coins' ? (
                            <Coins className="h-6 w-6 text-white" />
                          ) : item.kind === 'gunSkin' ? (
                            <Crosshair className="h-6 w-6 text-white" />
                          ) : (
                            <Shirt className="h-6 w-6 text-white" />
                          )}
                        </div>
                        <div className="font-display mt-2 text-xs font-black text-[#0f172a] sm:text-sm">{item.label}</div>
                      </div>
                    );
                  })}
                </div>

                {goldWon && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border-2 border-[#16a34a] bg-[#dcfce7] px-3 py-2.5 text-center text-xs font-black text-[#14532d] sm:text-sm">
                    <span>CONGRATS! Won: {goldWon.label}!</span>
                    {goldWon.kind !== 'coins' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTab('skins');
                          setSkinSubTab(goldWon.kind === 'gunSkin' ? 'guns' : 'bundles');
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#ef4444] px-2.5 py-1 text-xs font-black text-white"
                      >
                        <span className="h-2 w-2 rounded-full bg-white" /> View &amp; Equip
                      </button>
                    )}
                  </div>
                )}

                {feedback && feedback.kind === 'err' && (
                  <div className="mt-3 rounded-xl bg-[#fee2e2] px-3 py-2 text-center text-xs font-bold text-[#991b1b] sm:text-sm">
                    {feedback.msg}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={goldSpinning || coins < GOLD_ROYALE_COST_COINS}
                    onClick={() => void handleGoldSpin(false)}
                    className="font-display flex-1 cursor-pointer rounded-2xl border-2 border-[#182230] bg-[#facc15] py-3 text-sm font-black text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.3)] disabled:opacity-50 sm:text-base"
                  >
                    {goldSpinning ? 'Spinning...' : `1× Spin (${GOLD_ROYALE_COST_COINS} Coins)`}
                  </button>
                  <button
                    type="button"
                    disabled={goldSpinning || coins < GOLD_ROYALE_10X_COINS}
                    onClick={() => void handleGoldSpin(true)}
                    className="font-display flex-1 cursor-pointer rounded-2xl border-2 border-[#182230] bg-[#0f172a] py-3 text-sm font-black text-[#facc15] shadow-[0_3px_0_rgba(15,23,42,0.3)] disabled:opacity-50 sm:text-base"
                  >
                    10× Mega Spin ({GOLD_ROYALE_10X_COINS} Coins)
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'membership' && (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-3xl border-[3px] border-[#facc15] bg-gradient-to-br from-[#0f172a] via-[#4c1d95] to-[#7c2d12] p-5 text-white shadow-[0_8px_0_rgba(15,23,42,0.3)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-full bg-[#facc15] px-3 py-0.5 text-[10px] font-black tracking-wider text-[#0f172a] uppercase">
                      VIP CREATOR PASS · 30 DAYS
                    </span>
                    <h3 className="font-display mt-2 text-2xl font-bold text-[#fef08a] sm:text-3xl">
                      Monthly VIP Membership
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-white/85">
                      Roz <strong>60 Diamonds / day</strong> (total <strong>1,800💎</strong>!) + apna <strong>Instagram Page Promotion</strong> sabhi players ko dikhao!
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-[#facc15] bg-black/35 px-4 py-2 text-center">
                    <div className="text-[10px] font-bold text-[#7dd3fc] uppercase">Price / Month</div>
                    <div className="font-display text-3xl font-bold text-[#facc15]">₹899</div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    { title: '+60 Diamonds Every Day (×30)', desc: 'Roz claim karo = 1,800 Diamonds mahine me! (Server-verified)' },
                    { title: '1,500 Instant Welcome Gems', desc: 'Approve hote hi bonus diamonds wallet me!' },
                    { title: 'Instagram Page Promotion', desc: 'Apna @instagram handle VIP Creators Wall par showcase karo!' },
                    { title: '2× XP Boost & VIP Crown', desc: 'Fast Level-Up + Golden VIP badge lobby & match me!' },
                  ].map((perk) => (
                    <div key={perk.title} className="rounded-2xl border border-white/20 bg-white/10 p-3">
                      <div className="font-display text-sm font-bold text-[#facc15]">{perk.title}</div>
                      <div className="mt-0.5 text-[11px] font-semibold text-white/80">{perk.desc}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  {membershipActive ? (
                    <>
                      <span className="rounded-xl bg-[#22c55e] px-3 py-2 text-xs font-black text-[#0f172a]">
                        ACTIVE · {daysLeft} Days Left
                      </span>
                      <button
                        type="button"
                        disabled={!canClaimDailyVip || claimingVip}
                        onClick={async () => {
                          setClaimingVip(true);
                          try {
                            await onClaimDailyVip();
                          } finally {
                            setClaimingVip(false);
                          }
                        }}
                        className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-5 py-2 text-sm font-black text-[#0f172a] disabled:opacity-50"
                      >
                        {canClaimDailyVip ? 'Claim Daily +60 Diamonds 💎' : 'Today +60💎 Claimed'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPkg(MONTHLY_MEMBERSHIP_PACKAGE);
                        setTab('diamonds');
                      }}
                      className="font-display w-full cursor-pointer rounded-2xl border-2 border-[#182230] bg-gradient-to-r from-[#facc15] to-[#fb923c] py-3 text-lg font-black text-[#0f172a] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                    >
                      Buy Monthly VIP — ₹899 (+60💎/Day + Insta Promo)
                    </button>
                  )}
                </div>

                {/* VIP Instagram Page Promotion Input */}
                <div className="mt-4 rounded-2xl border border-[#f472b6]/60 bg-black/30 p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-[#f9a8d4]">
                    <Instagram className="h-4 w-4" /> VIP Instagram Page Promotion
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={instaInput}
                      onChange={(e) => setInstaInput(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="@your_insta_page"
                      maxLength={32}
                      disabled={!membershipActive || savingInsta}
                      className="flex-1 rounded-xl border border-white/30 bg-white/15 px-3 py-1.5 text-xs font-bold text-white placeholder-white/50 outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      disabled={!membershipActive || savingInsta || !instaInput.trim()}
                      onClick={() => void handleSaveInsta()}
                      className="font-display cursor-pointer rounded-xl border border-[#182230] bg-[#ec4899] px-4 py-1.5 text-xs font-black text-white disabled:opacity-50"
                    >
                      {savingInsta ? 'Saving...' : 'Promote Page'}
                    </button>
                  </div>
                  {!membershipActive && (
                    <div className="mt-1 text-[10px] font-semibold text-white/70">
                      VIP ₹899 activate hone ke baad aap apna Instagram handle promote kar sakte ho.
                    </div>
                  )}
                  {instaMsg && <div className="mt-1 text-[10px] font-black text-[#4ade80]">{instaMsg}</div>}
                </div>
              </div>

              {/* Public Featured VIP Creators Wall */}
              <div className="rounded-2xl border-2 border-[#182230]/20 bg-white p-3">
                <div className="font-display mb-2 flex items-center gap-1.5 text-sm font-bold text-[#0f172a]">
                  <Sparkles className="h-4 w-4 text-[#ec4899]" /> Featured VIP Creators ({vipCreators.length})
                </div>
                {vipCreators.length === 0 ? (
                  <div className="text-xs font-semibold text-[#64748b]">
                    Official Creator: <span className="font-black text-[#db2777]">@itsanurag___07</span> · VIP banke apna page yahan feature karein!
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {vipCreators.map((vc) => (
                      <div
                        key={vc.userId}
                        className="flex items-center gap-1.5 rounded-xl border-2 border-[#f472b6] bg-[#fdf2f8] px-2.5 py-1 text-[11px] font-black text-[#831843]"
                      >
                        <Instagram className="h-3.5 w-3.5 text-[#ec4899]" />
                        <span>{vc.displayName}:</span>
                        <span className="text-[#db2777]">@{vc.instagramHandle.replace(/^@/, '')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'diamonds' && (
            <div className="space-y-4">
              {!user && (
                <div className="flex flex-col gap-2 rounded-2xl border-2 border-[#0284c7] bg-[#e0f2fe] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-bold text-[#0c4a6e]">
                      Diamonds safe rakhne &amp; QR order track karne ke liye Google se Sign In karein.
                    </div>
                    <button
                      type="button"
                      onClick={() => void onSignIn()}
                      className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#0284c7] px-4 py-1.5 text-sm font-bold text-white"
                    >
                      <LogIn className="h-4 w-4" /> Sign In
                    </button>
                  </div>
                  {authError && (
                    <div className="rounded-xl bg-[#fee2e2] px-2.5 py-1.5 text-[11px] font-bold text-[#991b1b]">
                      {authError}
                    </div>
                  )}
                </div>
              )}

              {/* Package selector (including ₹899 Monthly Membership!) */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[...DIAMOND_PACKAGES, MONTHLY_MEMBERSHIP_PACKAGE].map((pkg) => {
                  const selected = selectedPkg.id === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkg(pkg)}
                      className={`relative flex cursor-pointer flex-col items-center rounded-2xl border-2 p-2.5 transition-transform hover:-translate-y-0.5 ${
                        selected
                          ? pkg.isMembership
                            ? 'border-[#9333ea] bg-[#faf5ff] shadow-[0_3px_0_rgba(147,51,234,0.3)]'
                            : 'border-[#0284c7] bg-[#e0f2fe] shadow-[0_3px_0_rgba(2,132,199,0.3)]'
                          : pkg.isMembership
                          ? 'border-[#a855f7]/50 bg-[#fdf4ff]'
                          : 'border-[#182230]/20 bg-white'
                      }`}
                    >
                      {pkg.bonusLabel && (
                        <span className={`absolute -top-2 rounded-full border border-[#182230] px-1.5 py-0.5 text-[8px] font-black uppercase ${pkg.isMembership ? 'bg-[#9333ea] text-[#fef08a]' : 'bg-[#facc15] text-[#0f172a]'}`}>
                          {pkg.isMembership ? 'VIP 30D' : pkg.bonusLabel}
                        </span>
                      )}
                      <Gem className={`mt-1 h-5 w-5 ${pkg.isMembership ? 'text-[#9333ea]' : 'text-[#0284c7]'}`} />
                      <span className="font-display mt-1 text-lg font-bold leading-none">{pkg.diamonds}</span>
                      <span className="mt-1 rounded-lg bg-[#0f172a] px-2 py-0.5 text-[11px] font-extrabold text-[#facc15]">
                        ₹{pkg.priceInr}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* QR Payment Display + UTR Form */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-[#182230] bg-white p-3.5 sm:grid-cols-[200px_1fr]">
                <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#cbd5e1] bg-[#f8fafc] p-2.5 text-center">
                  {activePayment.qrDataUrl ? (
                    <img
                      src={activePayment.qrDataUrl}
                      alt={`Payment QR Code - ${activePayment.upiName}`}
                      className="max-h-52 w-full rounded-xl bg-white object-contain"
                    />
                  ) : (
                    <div className="flex h-32 w-32 flex-col items-center justify-center rounded-xl bg-[#e2e8f0] p-2 text-[10px] font-bold text-[#475569]">
                      <ShieldCheck className="mb-1 h-7 w-7 text-[#64748b]" />
                      Admin ne abhi QR upload nahi kiya hai
                    </div>
                  )}
                  {activePayment.upiName && (
                    <div className="mt-1.5 text-[11px] font-black text-[#0f172a]">{activePayment.upiName}</div>
                  )}
                  {activePayment.upiId && (
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="mt-1 flex cursor-pointer items-center gap-1 rounded-lg bg-[#e2e8f0] px-2 py-1 text-[10px] font-extrabold text-[#0f172a]"
                    >
                      <Copy className="h-3 w-3 shrink-0" />
                      <span className="break-all">{copied ? 'Copied!' : activePayment.upiId}</span>
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="font-display text-base font-bold text-[#0f172a]">
                      Step 1: Pay ₹{selectedPkg.priceInr} for {selectedPkg.diamonds} Diamonds
                    </div>
                    <p className="text-[11px] font-semibold text-[#64748b]">{activePayment.note}</p>
                  </div>

                  <div>
                    <label
                      htmlFor="utr-input"
                      className="mb-1 block cursor-pointer text-[11px] font-extrabold uppercase text-[#334155]"
                    >
                      Step 2: Enter UTR / Transaction ID
                    </label>
                    <input
                      id="utr-input"
                      ref={utrInputRef}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={utr}
                      onChange={(e) => {
                        setUtr(e.target.value);
                        if (feedback?.kind === 'err') setFeedback(null);
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="e.g. 412398765432"
                      maxLength={40}
                      disabled={submitting}
                      className="w-full select-text rounded-xl border-2 border-[#182230]/40 bg-[#f8fafc] px-3 py-2.5 text-base font-bold text-[#0f172a] outline-none focus:border-[#0284c7] focus:bg-white disabled:opacity-50"
                    />
                    {!user && (
                      <p className="mt-1 text-[10px] font-bold text-[#0369a1]">
                        Aap abhi UTR type kar sakte hain — submit karne par Google Sign In khulega.
                      </p>
                    )}
                  </div>

                  {feedback && (
                    <div
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        feedback.kind === 'ok' ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'
                      }`}
                    >
                      {feedback.msg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] py-2.5 text-sm font-bold text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.28)] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting
                      ? 'Submitting...'
                      : user
                      ? 'I Paid — Send For Approval'
                      : 'Sign In & Send UTR'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {tab === 'skins' && (
            <div className="space-y-3">
              {/* Sub-toggle: Character Bundles vs Weapon Skins vs 100 Guns Armory */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSkinSubTab('bundles')}
                  className={`font-display relative flex cursor-pointer items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-black sm:text-sm ${
                    skinSubTab === 'bundles'
                      ? 'border-[#182230] bg-[#0f172a] text-[#ffd166]'
                      : 'border-[#cbd5e1] bg-white text-[#334155]'
                  }`}
                >
                  <Shirt className="h-4 w-4" /> Hero Bundles ({SKINS.length})
                  {hasNewSkins && (
                    <span
                      className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-white shadow-sm"
                      aria-label="New Hero Bundles"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSkinSubTab('guns')}
                  className={`font-display relative flex cursor-pointer items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-black sm:text-sm ${
                    skinSubTab === 'guns'
                      ? 'border-[#182230] bg-[#0f172a] text-[#38bdf8]'
                      : 'border-[#cbd5e1] bg-white text-[#334155]'
                  }`}
                >
                  <Crosshair className="h-4 w-4" /> Gun Skins 599💎+ ({GUN_SKINS.length})
                  {hasNewGunSkins && (
                    <span
                      className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-white shadow-sm"
                      aria-label="New Gun Skins"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSkinSubTab('catalog')}
                  className={`font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-black sm:text-sm ${
                    skinSubTab === 'catalog'
                      ? 'border-[#182230] bg-[#0f172a] text-[#4ade80]'
                      : 'border-[#cbd5e1] bg-white text-[#334155]'
                  }`}
                >
                  <Sparkles className="h-4 w-4" /> 100 Guns Armory ({WEAPON_CATALOG_100.length})
                </button>
              </div>

              {skinSubTab === 'bundles' && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {SKINS.map((s) => {
                    const owned = unlockedSkins.includes(s.id);
                    const active = activeSkin === s.id;
                    const isNew = newSkinIds.includes(s.id);
                    const isDia = s.currency === 'diamonds';
                    const canAfford = owned || (isDia ? diamonds >= s.cost : coins >= s.cost);
                    return (
                      <div
                        key={s.id}
                        className={`relative flex flex-col items-center justify-between rounded-2xl border-2 p-3.5 text-center ${
                          isNew
                            ? 'border-[#ef4444] bg-[#fef2f2] shadow-[0_0_0_2px_rgba(239,68,68,0.28)]'
                            : s.rarity === 'mythic'
                            ? 'border-[#dc2626] bg-[#fff1f2]'
                            : s.rarity === 'legendary'
                            ? 'border-[#f59e0b] bg-[#fffbeb]'
                            : 'border-[#182230]/20 bg-white'
                        }`}
                      >
                        {isNew && (
                          <span className="absolute -left-1.5 -top-1.5 flex items-center gap-1 rounded-full bg-[#ef4444] px-2 py-0.5 text-[9px] font-black text-white ring-2 ring-white shadow-sm">
                            <span className="h-1.5 w-1.5 rounded-full bg-white" /> NEW
                          </span>
                        )}
                        <span
                          className={`absolute right-2 top-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${RARITY_STYLES[s.rarity]}`}
                        >
                          {s.rarity}
                        </span>
                        <div
                          className="mt-3 h-14 w-14 rounded-2xl border-2 border-[#182230] shadow-md"
                          style={{
                            background: `linear-gradient(135deg, ${s.bodyHex} 55%, ${s.accentHex} 55%)`,
                          }}
                        />
                        <div className="font-display mt-2 text-sm font-black sm:text-base">{s.name}</div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isNew) onClearNewSkin?.(s.id);
                            if (!owned && s.royaleOnly && !canAfford) {
                              setTab('luck');
                              return;
                            }
                            if (!owned && isDia && !canAfford) {
                              setTab('diamonds');
                              return;
                            }
                            onBuyOrEquipSkin(s.id);
                          }}
                          className={`font-display mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#182230] py-2.5 text-sm font-black ${
                            active
                              ? 'bg-[#0f172a] text-[#ffd166]'
                              : owned
                              ? 'bg-[#e2e8f0] text-[#0f172a]'
                              : canAfford
                              ? isDia
                                ? 'bg-[#38bdf8] text-[#0f172a]'
                                : 'bg-[#facc15] text-[#0f172a]'
                              : 'bg-[#f1f5f9] text-[#64748b]'
                          }`}
                        >
                          {active ? (
                            'Equipped'
                          ) : owned ? (
                            'Equip'
                          ) : isDia ? (
                            <>
                              <Gem className="h-4 w-4" /> {s.cost}
                            </>
                          ) : (
                            `${s.cost} Coins`
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {skinSubTab === 'guns' && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {GUN_SKINS.map((g) => {
                    const owned = unlockedGunSkins.includes(g.id);
                    const active = activeGunSkin === g.id;
                    const isNew = newGunSkinIds.includes(g.id);
                    const isDia = g.currency === 'diamonds';
                    const canAfford = owned || (isDia ? diamonds >= g.cost : coins >= g.cost);
                    return (
                      <div
                        key={g.id}
                        className={`relative flex flex-col items-center justify-between rounded-2xl border-2 p-3.5 text-center ${
                          isNew
                            ? 'border-[#ef4444] bg-[#fef2f2] shadow-[0_0_0_2px_rgba(239,68,68,0.28)]'
                            : g.rarity === 'mythic'
                            ? 'border-[#ea580c] bg-[#fff7ed]'
                            : g.rarity === 'legendary'
                            ? 'border-[#a855f7] bg-[#faf5ff]'
                            : 'border-[#182230]/20 bg-white'
                        }`}
                      >
                        {isNew && (
                          <span className="absolute -left-1.5 -top-1.5 flex items-center gap-1 rounded-full bg-[#ef4444] px-2 py-0.5 text-[9px] font-black text-white ring-2 ring-white shadow-sm">
                            <span className="h-1.5 w-1.5 rounded-full bg-white" /> NEW
                          </span>
                        )}
                        <span
                          className={`absolute right-2 top-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${RARITY_STYLES[g.rarity]}`}
                        >
                          {g.rarity}
                        </span>
                        <div
                          className="mt-4 flex h-12 w-28 items-center justify-center rounded-xl border-2 border-[#182230] shadow-md"
                          style={{
                            background: `linear-gradient(90deg, ${g.primaryHex} 60%, ${g.accentHex} 100%)`,
                          }}
                        >
                          <Crosshair className="h-6 w-6 text-white drop-shadow" />
                        </div>
                        <div className="font-display mt-2 text-sm font-black sm:text-base">{g.name}</div>
                        <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                          {g.statBadges.map((badge) => (
                            <span
                              key={badge}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-black tracking-wide uppercase ${
                                badge === 'Standard'
                                  ? 'bg-[#e2e8f0] text-[#475569]'
                                  : 'bg-[#0f172a] text-[#facc15]'
                              }`}
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isNew) onClearNewGunSkin?.(g.id);
                            if (!owned && isDia && !canAfford) {
                              setTab(g.royaleOnly ? 'luck' : 'diamonds');
                              return;
                            }
                            onBuyOrEquipGunSkin(g.id);
                          }}
                          className={`font-display mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#182230] py-2.5 text-sm font-black ${
                            active
                              ? 'bg-[#0f172a] text-[#38bdf8]'
                              : owned
                              ? 'bg-[#e2e8f0] text-[#0f172a]'
                              : canAfford
                              ? isDia
                                ? 'bg-[#38bdf8] text-[#0f172a]'
                                : 'bg-[#facc15] text-[#0f172a]'
                              : 'bg-[#f1f5f9] text-[#64748b]'
                          }`}
                        >
                          {active ? (
                            'Equipped'
                          ) : owned ? (
                            'Equip'
                          ) : isDia ? (
                            <>
                              <Gem className="h-4 w-4" /> {g.cost}
                            </>
                          ) : (
                            `${g.cost} Coins`
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {skinSubTab === 'catalog' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748b]" />
                      <input
                        value={gunSearch}
                        onChange={(e) => setGunSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        placeholder="Search gun (AWM, MP40, M1887...)"
                        className="w-full rounded-xl border-2 border-[#cbd5e1] bg-white py-2 pl-9 pr-3 text-sm font-bold outline-none focus:border-[#0284c7]"
                      />
                    </div>
                    {(['ALL', 'AR', 'SMG', 'SNIPER', 'MARKSMAN', 'SHOTGUN', 'LMG', 'PISTOL'] as const).map((cls) => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setGunFilter(cls)}
                        className={`cursor-pointer rounded-lg border-2 px-2.5 py-1.5 text-[11px] font-black ${
                          gunFilter === cls ? 'border-[#182230] bg-[#0f172a] text-[#4ade80]' : 'border-[#cbd5e1] bg-white text-[#334155]'
                        }`}
                      >
                        {cls}
                      </button>
                    ))}
                  </div>
                  <div className="grid max-h-[340px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                    {WEAPON_CATALOG_100.filter(
                      (w) =>
                        (gunFilter === 'ALL' || w.classType === gunFilter) &&
                        (!gunSearch.trim() || w.name.toLowerCase().includes(gunSearch.trim().toLowerCase()))
                    ).map((w) => (
                      <div key={w.id} className="rounded-xl border-2 border-[#182230]/15 bg-white p-2.5 text-left">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display truncate text-xs font-black text-[#0f172a] sm:text-sm">{w.name}</span>
                          <span className={`rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${RARITY_STYLES[w.rarity]}`}>
                            {w.classType}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] font-bold text-[#475569]">
                          <span>DMG {w.damage}</span>
                          <span>ROF {w.fireRate}</span>
                          <span>MAG {w.magSize}</span>
                        </div>
                        <div className="mt-1 text-[10px] font-black text-[#d97706]">Vending: {w.tokenPrice} Tokens</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-2">
              {!user ? (
                <div className="py-6 text-center text-xs font-bold text-[#64748b]">
                  Sign In karein apne Diamond Orders dekhne ke liye.
                </div>
              ) : myOrders.length === 0 ? (
                <div className="py-6 text-center text-xs font-bold text-[#64748b]">
                  Abhi koi Diamond order nahi hai.
                </div>
              ) : (
                myOrders.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230]/15 bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <div className="font-display flex items-center gap-1.5 text-sm font-bold">
                        <Gem className="h-4 w-4 text-[#0284c7]" />
                        {o.diamonds} Diamonds · ₹{o.priceInr}
                      </div>
                      <div className="text-[11px] font-semibold text-[#64748b]">
                        UTR: {o.utr} {o.adminNote ? `· ${o.adminNote}` : ''}
                      </div>
                    </div>
                    <span
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase ${
                        o.status === 'approved'
                          ? 'bg-[#dcfce7] text-[#166534]'
                          : o.status === 'rejected'
                          ? 'bg-[#fee2e2] text-[#991b1b]'
                          : 'bg-[#fef3c7] text-[#92400e]'
                      }`}
                    >
                      {o.status === 'approved' && <Check className="h-3.5 w-3.5" />}
                      {o.status === 'rejected' && <XCircle className="h-3.5 w-3.5" />}
                      {o.status === 'pending' && <Clock className="h-3.5 w-3.5" />}
                      {o.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

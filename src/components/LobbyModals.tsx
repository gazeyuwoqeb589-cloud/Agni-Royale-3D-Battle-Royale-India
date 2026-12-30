import React, { useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Check,
  Copy,
  Crown,
  Gem,
  Lock,
  LogOut,
  MapPin,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BOOYAH_PASS_PRICE_DIAMONDS,
  BOOYAH_PASS_TIERS,
  type BooyahTierDef,
  CHARACTERS,
  LEVEL_UP_REWARDS,
  type LevelUpRewardDef,
  type MapVariant,
  PETS,
  type Rarity,
} from '../game/types';
import { VENDING_ITEMS } from '../game/weaponsCatalog';
import type { CustomRoomDoc, GuildDoc } from '../lib/socialService';

const RARITY_COLOR: Record<Rarity, string> = {
  common: 'bg-[#64748b] text-white',
  rare: 'bg-[#0284c7] text-white',
  epic: 'bg-[#9333ea] text-white',
  legendary: 'bg-[#d97706] text-white',
  mythic: 'bg-[#dc2626] text-[#fef08a]',
};

const ModalShell: React.FC<{ title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode; maxW?: string }> = ({
  title,
  icon,
  onClose,
  children,
  maxW = 'max-w-[700px]',
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f172a]/72 p-2.5 sm:p-4">
    <div className={`modal-pop flex max-h-[92vh] w-full ${maxW} flex-col overflow-hidden rounded-3xl border-[3px] border-[#182230] bg-[#fffaf0] shadow-[0_12px_0_rgba(15,23,42,0.42)]`}>
      <div className="flex items-center justify-between border-b-2 border-[#e5dac1] bg-[#0f172a] px-4 py-2.5 text-white">
        <div className="font-display flex items-center gap-2 text-lg font-bold tracking-wide">
          {icon}
          {title}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3.5 text-[#0f172a] sm:p-4">{children}</div>
    </div>
  </div>
);

export const CharactersModal: React.FC<{
  diamonds: number;
  unlockedCharacters: string[];
  activeCharacter: string;
  onBuyOrEquip: (charId: string) => void;
  onNeedDiamonds: () => void;
  onClose: () => void;
}> = ({ diamonds, unlockedCharacters, activeCharacter, onBuyOrEquip, onNeedDiamonds, onClose }) => {
  const [genderFilter, setGenderFilter] = useState<'all' | 'female' | 'male'>('all');
  const filtered = CHARACTERS.filter((c) => {
    const g = c.gender ?? 'male';
    return genderFilter === 'all' || g === genderFilter;
  });

  return (
    <ModalShell title="Characters & Active Skills (Girls + Boys)" icon={<Sparkles className="h-5 w-5 text-[#22c55e]" />} onClose={onClose}>
      <div className="mb-3 flex gap-2">
        {(
          [
            { id: 'all', label: `All (${CHARACTERS.length})` },
            { id: 'female', label: `Girls (${CHARACTERS.filter((c) => c.gender === 'female').length})` },
            { id: 'male', label: `Boys (${CHARACTERS.filter((c) => c.gender !== 'female').length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setGenderFilter(t.id)}
            className={`font-display cursor-pointer rounded-xl border-2 px-3 py-1 text-xs font-black ${
              genderFilter === t.id
                ? t.id === 'female'
                  ? 'border-[#182230] bg-[#ec4899] text-white'
                  : 'border-[#182230] bg-[#0f172a] text-[#facc15]'
                : 'border-[#cbd5e1] bg-white text-[#475569]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {filtered.map((c) => {
          const owned = unlockedCharacters.includes(c.id);
          const active = activeCharacter === c.id;
          const isGirl = c.gender === 'female';
          return (
            <div
              key={c.id}
              className={`relative flex flex-col justify-between rounded-2xl border-2 p-3 ${
                active ? 'border-[#22c55e] bg-[#f0fdf4]' : isGirl ? 'border-[#f472b6]/60 bg-[#fdf2f8]' : 'border-[#182230]/20 bg-white'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#182230] text-lg font-black text-white shadow"
                      style={{ background: c.auraHex }}
                    >
                      {c.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-display flex items-center gap-1.5 text-base font-bold leading-tight">
                        {c.name}
                        {isGirl && (
                          <span className="rounded bg-[#ec4899] px-1.5 py-0.5 text-[8px] font-black text-white uppercase">
                            GIRL
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-[#64748b]">{c.title}</div>
                    </div>
                  </div>
                  <span className={`rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${RARITY_COLOR[c.rarity]}`}>
                    {c.rarity}
                  </span>
                </div>
                <div className="mt-2.5 rounded-xl bg-[#0f172a]/5 p-2">
                  <div className="text-xs font-black text-[#0f172a]">
                    Skill: {c.skillName} <span className="ml-1 text-[10px] font-bold text-[#0284c7]">({c.cooldownSec}s CD)</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#475569]">{c.skillDesc}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!owned && diamonds < c.diamondCost) {
                    onNeedDiamonds();
                    return;
                  }
                  onBuyOrEquip(c.id);
                }}
                className={`font-display mt-3 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-[#182230] py-1.5 text-xs font-bold ${
                  active
                    ? 'bg-[#0f172a] text-[#22c55e]'
                    : owned
                    ? 'bg-[#e2e8f0] text-[#0f172a]'
                    : 'bg-[#38bdf8] text-[#0f172a]'
                }`}
              >
                {active ? 'Equipped' : owned ? 'Equip Character' : <><Gem className="h-3.5 w-3.5" /> {c.diamondCost} Diamonds</>}
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

export const PetsModal: React.FC<{
  diamonds: number;
  unlockedPets: string[];
  activePet: string;
  onBuyOrEquip: (petId: string) => void;
  onNeedDiamonds: () => void;
  onClose: () => void;
}> = ({ diamonds, unlockedPets, activePet, onBuyOrEquip, onNeedDiamonds, onClose }) => (
  <ModalShell title="Companion Pets" icon={<Shield className="h-5 w-5 text-[#38bdf8]" />} onClose={onClose} maxW="max-w-[620px]">
    <div className="grid grid-cols-2 gap-2.5">
      {PETS.map((p) => {
        const owned = unlockedPets.includes(p.id);
        const active = activePet === p.id;
        return (
          <div
            key={p.id}
            className={`relative flex flex-col justify-between rounded-2xl border-2 p-3 text-center ${
              active ? 'border-[#38bdf8] bg-[#f0f9ff]' : 'border-[#182230]/20 bg-white'
            }`}
          >
            <span className={`absolute right-2 top-2 rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${RARITY_COLOR[p.rarity]}`}>
              {p.rarity}
            </span>
            <div
              className="mx-auto mt-2 h-12 w-12 rounded-full border-2 border-[#182230] shadow"
              style={{ background: `linear-gradient(135deg, ${p.bodyHex} 55%, ${p.accentHex} 55%)` }}
            />
            <div className="font-display mt-2 text-sm font-bold">{p.name}</div>
            <div className="text-[11px] font-black text-[#0284c7]">{p.bonusLabel}</div>
            <div className="mt-0.5 text-[10px] font-semibold text-[#64748b]">{p.bonusDesc}</div>
            <button
              type="button"
              onClick={() => {
                if (!owned && diamonds < p.diamondCost) {
                  onNeedDiamonds();
                  return;
                }
                onBuyOrEquip(p.id);
              }}
              className={`font-display mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-[#182230] py-1.5 text-xs font-bold ${
                active ? 'bg-[#0f172a] text-[#38bdf8]' : owned ? 'bg-[#e2e8f0]' : 'bg-[#facc15]'
              }`}
            >
              {active ? 'Active' : owned ? 'Equip' : <><Gem className="h-3.5 w-3.5" /> {p.diamondCost}</>}
            </button>
          </div>
        );
      })}
    </div>
  </ModalShell>
);

export const BooyahPassModal: React.FC<{
  xp: number;
  diamonds: number;
  premium: boolean;
  claimedTiers: string[];
  onBuyPremium: () => void;
  onClaimTier: (tier: BooyahTierDef, track: 'free' | 'prem') => void;
  onNeedDiamonds: () => void;
  onClose: () => void;
}> = ({ xp, diamonds, premium, claimedTiers, onBuyPremium, onClaimTier, onNeedDiamonds, onClose }) => (
  <ModalShell title="Booyah Pass — Season 1" icon={<Crown className="h-5 w-5 text-[#facc15]" />} onClose={onClose} maxW="max-w-[760px]">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230] bg-gradient-to-r from-[#0f172a] to-[#7c2d12] p-3 text-white">
      <div>
        <div className="font-display text-lg font-bold text-[#facc15]">Your Pass XP: {xp}</div>
        <div className="text-xs font-semibold text-white/80">Play matches &amp; get kills to unlock all 10 tiers!</div>
      </div>
      {premium ? (
        <span className="rounded-xl bg-[#22c55e] px-3 py-1.5 text-xs font-black text-[#0f172a] uppercase">
          Premium Unlocked
        </span>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (diamonds < BOOYAH_PASS_PRICE_DIAMONDS) {
              onNeedDiamonds();
              return;
            }
            onBuyPremium();
          }}
          className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#facc15] px-4 py-2 text-xs font-black text-[#0f172a]"
        >
          <Gem className="h-4 w-4" /> Unlock Premium ({BOOYAH_PASS_PRICE_DIAMONDS}💎)
        </button>
      )}
    </div>

    <div className="space-y-2">
      {BOOYAH_PASS_TIERS.map((t) => {
        const unlocked = xp >= t.xpRequired;
        const freeClaimed = claimedTiers.includes(`f_${t.tier}`);
        const premClaimed = claimedTiers.includes(`p_${t.tier}`);
        return (
          <div key={t.tier} className="grid grid-cols-[62px_1fr_1fr] items-center gap-2 rounded-2xl border-2 border-[#182230]/15 bg-white p-2">
            <div className={`rounded-xl py-1.5 text-center ${unlocked ? 'bg-[#0f172a] text-[#facc15]' : 'bg-[#e2e8f0] text-[#64748b]'}`}>
              <div className="font-display text-sm font-black">T{t.tier}</div>
              <div className="text-[9px] font-bold">{t.xpRequired} XP</div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f8fafc] px-2.5 py-2">
              <span className="text-xs font-bold text-[#334155]">FREE: {t.freeLabel}</span>
              <button
                type="button"
                disabled={!unlocked || freeClaimed}
                onClick={() => onClaimTier(t, 'free')}
                className="cursor-pointer rounded-lg bg-[#22c55e] px-2 py-1 text-[10px] font-black text-[#0f172a] disabled:opacity-40"
              >
                {freeClaimed ? <Check className="h-3 w-3" /> : 'Claim'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fffbeb] px-2.5 py-2">
              <span className="flex items-center gap-1 text-xs font-black text-[#92400e]">
                {!premium && <Lock className="h-3 w-3" />} {t.premLabel}
              </span>
              <button
                type="button"
                disabled={!unlocked || !premium || premClaimed}
                onClick={() => onClaimTier(t, 'prem')}
                className="cursor-pointer rounded-lg bg-[#facc15] px-2 py-1 text-[10px] font-black text-[#0f172a] disabled:opacity-40"
              >
                {premClaimed ? <Check className="h-3 w-3" /> : 'Claim'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  </ModalShell>
);

export const LevelUpModal: React.FC<{
  level: number;
  xp: number;
  claimedLevels: number[];
  onClaimLevel: (reward: LevelUpRewardDef) => void;
  onClose: () => void;
}> = ({ level, xp, claimedLevels, onClaimLevel, onClose }) => (
  <ModalShell title="Level-Up Rewards (Lv.1–10 Easy · 11+ Hard)" icon={<Sparkles className="h-5 w-5 text-[#22c55e]" />} onClose={onClose} maxW="max-w-[660px]">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230] bg-gradient-to-r from-[#0f172a] to-[#065f46] p-3 text-white">
      <div>
        <div className="font-display text-lg font-bold text-[#facc15]">Your Level: Lv.{level}</div>
        <div className="text-xs font-semibold text-white/80">Total XP: {xp} · Starter skins &amp; coins yahan milte hain (Unique Mythic Royale se alag!)</div>
      </div>
      <span className="rounded-xl bg-[#22c55e] px-3 py-1 text-[10px] font-black text-[#0f172a] uppercase">
        {level <= 10 ? 'EASY FAST TRACK' : 'HARD PRESTIGE'}
      </span>
    </div>

    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {LEVEL_UP_REWARDS.map((r) => {
        const unlocked = level >= r.level;
        const claimed = claimedLevels.includes(r.level);
        return (
          <div
            key={r.level}
            className={`flex items-center justify-between gap-2 rounded-2xl border-2 p-2.5 ${
              r.tierLabel === 'HARD'
                ? 'border-[#dc2626]/40 bg-[#fef2f2]'
                : unlocked
                ? 'border-[#22c55e] bg-[#f0fdf4]'
                : 'border-[#182230]/15 bg-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#182230] text-sm font-black ${
                  unlocked ? 'bg-[#0f172a] text-[#facc15]' : 'bg-[#e2e8f0] text-[#64748b]'
                }`}
              >
                L{r.level}
              </div>
              <div>
                <div className="font-display text-xs font-bold text-[#0f172a]">{r.rewardLabel}</div>
                <span
                  className={`inline-block rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${
                    r.tierLabel === 'EASY' ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'
                  }`}
                >
                  {r.tierLabel === 'EASY' ? 'Lv.1-10 Easy' : 'Lv.11+ Hard'}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={!unlocked || claimed}
              onClick={() => onClaimLevel(r)}
              className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-3 py-1.5 text-[11px] font-black text-[#0f172a] disabled:opacity-40"
            >
              {claimed ? <Check className="h-3.5 w-3.5" /> : unlocked ? 'Claim' : 'Locked'}
            </button>
          </div>
        );
      })}
    </div>
  </ModalShell>
);

export const SettingsModal: React.FC<{
  user: User | null;
  muted: boolean;
  sensitivity: number;
  graphicsQuality: 'ultra' | 'high' | 'smooth';
  aimMode: 'default' | 'full_control';
  onToggleMute: () => void;
  onChangeSensitivity: (val: number) => void;
  onChangeGraphics: (q: 'ultra' | 'high' | 'smooth') => void;
  onChangeAimMode: (m: 'default' | 'full_control') => void;
  onSignOut: () => void;
  onClose: () => void;
}> = ({
  user,
  muted,
  sensitivity,
  graphicsQuality,
  aimMode,
  onToggleMute,
  onChangeSensitivity,
  onChangeGraphics,
  onChangeAimMode,
  onSignOut,
  onClose,
}) => (
  <ModalShell title="Settings" icon={<Settings className="h-5 w-5 text-[#facc15]" />} onClose={onClose} maxW="max-w-[460px]">
    <div className="space-y-4">
      <div className="rounded-2xl border-2 border-[#182230]/15 bg-white p-3">
        <div className="mb-2 text-xs font-black">Aim Assist Mode (Free Fire Style)</div>
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'default', label: 'Default (Sticky Aim)' },
            { id: 'full_control', label: 'Full Control' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeAimMode(m.id)}
              className={`cursor-pointer rounded-xl border-2 py-2 text-[11px] font-black ${
                aimMode === m.id ? 'border-[#182230] bg-[#22c55e] text-[#0f172a]' : 'border-[#cbd5e1] bg-white text-[#334155]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#182230]/15 bg-white p-3">
        <div className="mb-1 flex items-center justify-between text-xs font-black">
          <span>Aim Sensitivity</span>
          <span className="text-[#0284c7]">{sensitivity.toFixed(1)}x</span>
        </div>
        <input
          type="range"
          min={0.4}
          max={2.2}
          step={0.1}
          value={sensitivity}
          onChange={(e) => onChangeSensitivity(Number(e.target.value))}
          className="w-full accent-[#ff6b2b]"
        />
      </div>

      <div className="flex items-center justify-between rounded-2xl border-2 border-[#182230]/15 bg-white p-3">
        <span className="text-xs font-black">Sound Effects</span>
        <button
          type="button"
          onClick={onToggleMute}
          className="flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#f8fafc] px-3 py-1.5 text-xs font-bold"
        >
          {muted ? <VolumeX className="h-4 w-4 text-[#ef4444]" /> : <Volume2 className="h-4 w-4 text-[#22c55e]" />}
          {muted ? 'Muted' : 'ON'}
        </button>
      </div>

      <div className="rounded-2xl border-2 border-[#182230]/15 bg-white p-3">
        <div className="mb-2 text-xs font-black">Graphics Quality</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { id: 'ultra', label: 'Ultra (12GB+)' },
            { id: 'high', label: 'High HD' },
            { id: 'smooth', label: 'Smooth' },
          ] as const).map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => onChangeGraphics(q.id)}
              className={`cursor-pointer rounded-xl border-2 py-2 text-[11px] font-black uppercase ${
                graphicsQuality === q.id ? 'border-[#182230] bg-[#0f172a] text-[#facc15]' : 'border-[#cbd5e1] bg-white'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {user && (
        <div className="flex items-center justify-between rounded-2xl border-2 border-[#182230]/15 bg-[#f8fafc] p-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-black">{user.displayName || 'Player'}</div>
            <div className="truncate text-[10px] font-semibold text-[#64748b]">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex cursor-pointer items-center gap-1 rounded-xl bg-[#fee2e2] px-3 py-1.5 text-xs font-black text-[#991b1b]"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      )}

      {/* Official Agni Royale Branding & Creator Credit */}
      <div className="flex items-center gap-3 rounded-2xl border-2 border-[#facc15] bg-[#0f172a] p-3 text-white">
        <img src="/agni-logo.png" alt="Agni Royale" className="h-12 w-12 rounded-xl border border-[#facc15]" />
        <div className="min-w-0 flex-1">
          <div className="font-display text-sm font-bold text-[#facc15]">AGNI ROYALE</div>
          <div className="text-[11px] font-bold text-white/90">Creator: अनुराग (Anurag)</div>
          <div className="text-[10px] font-bold text-[#38bdf8]">Instagram: @itsanurag___07</div>
        </div>
      </div>
    </div>
  </ModalShell>
);

export const GuildModal: React.FC<{
  user: User | null;
  myGuildId: string;
  guilds: GuildDoc[];
  customRooms: CustomRoomDoc[];
  onCreateGuild: (name: string, tag: string, motto: string) => Promise<void>;
  onJoinGuild: (guildId: string) => Promise<void>;
  onCreateGuildCustom: (
    guildId: string,
    name: string,
    mapVariant: MapVariant,
    maxPlayers: number,
    unlimitedGloo: boolean,
    matchFormat: '1v1' | '2v2' | '4v4' | 'br'
  ) => Promise<void>;
  onLaunchRoom: (room: CustomRoomDoc) => void;
  onSignIn: () => Promise<void>;
  onClose: () => void;
}> = ({
  user,
  myGuildId,
  guilds,
  customRooms,
  onCreateGuild,
  onJoinGuild,
  onCreateGuildCustom,
  onLaunchRoom,
  onSignIn,
  onClose,
}) => {
  const myGuild = guilds.find((g) => g.id === myGuildId || (user && g.memberIds.includes(user.uid))) ?? null;
  const [subTab, setSubTab] = useState<'my' | 'all'>(myGuild ? 'my' : 'all');
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [motto, setMotto] = useState('Booyah Squad!');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Built-in Guild Custom creation state
  const [cFormat, setCFormat] = useState<'1v1' | '2v2' | '4v4' | 'br'>('1v1');
  const [cMap, setCMap] = useState<MapVariant>('india');
  const [cUnlimitedGloo, setCUnlimitedGloo] = useState(true);
  const [cBrCount, setCBrCount] = useState(28);
  const [cBusy, setCBusy] = useState(false);

  const guildRooms = myGuild ? customRooms.filter((r) => r.guildId === myGuild.id) : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const cleanName = name.trim();
    const cleanTag = tag.trim().toUpperCase();
    if (cleanName.length < 2) {
      setMsg({ kind: 'err', text: 'Guild Name kam se kam 2 letters ka hona chahiye.' });
      return;
    }
    if (cleanTag.length < 2) {
      setMsg({ kind: 'err', text: 'Guild TAG kam se kam 2 letters ka likhein (jaise JH, IND).' });
      return;
    }
    setBusy(true);
    try {
      await onCreateGuild(cleanName, cleanTag, motto);
      setName('');
      setTag('');
      setMsg({ kind: 'ok', text: `Guild [${cleanTag}] ${cleanName} ban gaya! Ab andar se Guild Custom khelo.` });
      setSubTab('my');
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Guild create nahi ho paya — Google login check karke dubara try karein.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (gid: string) => {
    setMsg(null);
    setBusy(true);
    try {
      await onJoinGuild(gid);
      setMsg({ kind: 'ok', text: 'Guild join ho gaya! Ab Guild Custom tab me match banao ya khelo.' });
      setSubTab('my');
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Join nahi ho paya.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCustomInsideGuild = async () => {
    if (!myGuild) return;
    setCBusy(true);
    setMsg(null);
    try {
      const players = cFormat === '1v1' ? 2 : cFormat === '2v2' ? 4 : cFormat === '4v4' ? 8 : cBrCount;
      await onCreateGuildCustom(
        myGuild.id,
        `${myGuild.tag} ${cFormat.toUpperCase()}`,
        cMap,
        players,
        cUnlimitedGloo,
        cFormat
      );
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Guild Custom room start nahi ho paya.' });
    } finally {
      setCBusy(false);
    }
  };

  return (
    <ModalShell title="Guilds & Guild Custom" icon={<Users className="h-5 w-5 text-[#f97316]" />} onClose={onClose} maxW="max-w-[740px]">
      {!user ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="text-sm font-bold text-[#475569]">Guild banane aur Guild Custom (1v1 / 2v2 / 4v4) khelne ke liye Google se Sign In karein.</div>
          <button type="button" onClick={() => void onSignIn()} className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] px-5 py-2 text-sm font-bold">
            Sign In
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Sub Tabs */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSubTab('my')}
              className={`font-display flex-1 cursor-pointer rounded-xl border-2 border-[#182230] py-2 text-xs font-black uppercase ${
                subTab === 'my' ? 'bg-[#0f172a] text-[#facc15]' : 'bg-white text-[#475569]'
              }`}
            >
              {myGuild ? `My Guild [${myGuild.tag}]` : 'My Guild'}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('all')}
              className={`font-display flex-1 cursor-pointer rounded-xl border-2 border-[#182230] py-2 text-xs font-black uppercase ${
                subTab === 'all' ? 'bg-[#0f172a] text-[#facc15]' : 'bg-white text-[#475569]'
              }`}
            >
              Create / Browse ({guilds.length})
            </button>
          </div>

          {msg && (
            <div
              className={`rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                msg.kind === 'ok'
                  ? 'border-[#16a34a] bg-[#dcfce7] text-[#166534]'
                  : 'border-[#dc2626] bg-[#fee2e2] text-[#991b1b]'
              }`}
            >
              {msg.text}
            </div>
          )}

          {subTab === 'my' && (
            myGuild ? (
              <div className="space-y-3">
                {/* Guild Info Card */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230] bg-gradient-to-r from-[#0f172a] to-[#312e81] p-3.5 text-white">
                  <div>
                    <div className="font-display flex items-center gap-2 text-lg font-bold">
                      <span className="rounded bg-[#facc15] px-2 py-0.5 text-xs text-[#0f172a]">[{myGuild.tag}]</span>
                      {myGuild.name}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-white/80">
                      Leader: {myGuild.ownerName} · {myGuild.memberIds.length}/40 Members · {myGuild.motto}
                    </div>
                  </div>
                  <span className="rounded-xl bg-[#22c55e] px-3 py-1 text-xs font-black text-[#0f172a]">
                    Lv.{myGuild.level} GUILD
                  </span>
                </div>

                {/* Built-in GUILD CUSTOM Panel */}
                <div className="space-y-2.5 rounded-2xl border-2 border-[#182230] bg-white p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-display flex items-center gap-1.5 text-sm font-bold text-[#0f172a]">
                      <Swords className="h-4 w-4 text-[#ef4444]" />
                      Guild Custom Room (Play 1v1 / 2v2 / 4v4)
                    </div>
                    <span className="rounded bg-[#0f172a] px-2 py-0.5 text-[10px] font-black text-[#facc15]">
                      UNLIMITED ACTION
                    </span>
                  </div>

                  {/* Format Buttons */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['1v1', '2v2', '4v4', 'br'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setCFormat(fmt)}
                        className={`font-display cursor-pointer rounded-xl border-2 py-2 text-xs font-black uppercase ${
                          cFormat === fmt
                            ? 'border-[#182230] bg-[#ef4444] text-white'
                            : 'border-[#cbd5e1] bg-[#f8fafc] text-[#334155]'
                        }`}
                      >
                        {fmt === 'br' ? 'BR 10-40' : fmt.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {(['india', 'normal'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCMap(m)}
                          className={`cursor-pointer rounded-xl border-2 px-3 py-1.5 text-[11px] font-black ${
                            cMap === m ? 'border-[#182230] bg-[#0f172a] text-[#facc15]' : 'border-[#cbd5e1] bg-white'
                          }`}
                        >
                          {m === 'india' ? 'India (Mumbai Tower)' : 'Normal Island'}
                        </button>
                      ))}
                    </div>

                    {cFormat === 'br' && (
                      <label className="flex items-center gap-1.5 text-xs font-black">
                        {cBrCount}P
                        <input
                          type="range"
                          min={10}
                          max={40}
                          step={2}
                          value={cBrCount}
                          onChange={(e) => setCBrCount(Number(e.target.value))}
                          className="w-24 accent-[#ff6b2b]"
                        />
                      </label>
                    )}

                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-black">
                      <input
                        type="checkbox"
                        checked={cUnlimitedGloo}
                        onChange={(e) => setCUnlimitedGloo(e.target.checked)}
                        className="h-4 w-4 accent-[#0284c7]"
                      />
                      ∞ Gloo
                    </label>

                    <button
                      type="button"
                      disabled={cBusy}
                      onClick={() => void handleCreateCustomInsideGuild()}
                      className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] px-4 py-1.5 text-xs font-black text-[#0f172a]"
                    >
                      {cBusy ? 'Starting...' : `Create ${cFormat.toUpperCase()} & Play`}
                    </button>
                  </div>
                </div>

                {/* Live Guild Custom Rooms */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-black tracking-wide text-[#475569] uppercase">
                    Active Guild Custom Rooms ({guildRooms.length})
                  </div>
                  {guildRooms.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-[#cbd5e1] bg-white/70 py-4 text-center text-xs font-bold text-[#64748b]">
                      Upar se 1v1, 2v2, 4v4 ya BR Guild Custom create karke turant khelo!
                    </div>
                  ) : (
                    guildRooms.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230]/15 bg-white px-3 py-2">
                        <div>
                          <div className="font-display flex items-center gap-1.5 text-sm font-bold">
                            <span className="rounded bg-[#ef4444] px-1.5 py-0.5 text-[9px] font-black text-white uppercase">
                              {r.matchFormat}
                            </span>
                            <span className="rounded bg-[#0f172a] px-1.5 py-0.5 text-[10px] text-[#38bdf8]">#{r.code}</span>
                            {r.name}
                          </div>
                          <div className="text-[11px] font-semibold text-[#64748b]">
                            {r.mapVariant === 'india' ? 'India 28 States' : 'Normal Island'} · {r.maxPlayers}P {r.unlimitedGloo ? '· ∞ Gloo' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onLaunchRoom(r)}
                          className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-4 py-1 text-xs font-black text-[#0f172a]"
                        >
                          Play
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-[#cbd5e1] bg-white py-6 text-center">
                <div className="text-sm font-bold text-[#475569]">Abhi aap kisi Guild me nahi ho.</div>
                <button
                  type="button"
                  onClick={() => setSubTab('all')}
                  className="font-display mt-3 cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-5 py-2 text-xs font-black"
                >
                  Create Guild Now
                </button>
              </div>
            )
          )}

          {subTab === 'all' && (
            <div className="space-y-3">
              <form onSubmit={handleCreate} className="space-y-2 rounded-2xl border-2 border-[#182230] bg-white p-3">
                <div className="font-display text-sm font-bold">Create New Guild (Free)</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder="Guild Name (e.g. Ranchi Kings)"
                    maxLength={24}
                    className="rounded-xl border-2 border-[#cbd5e1] px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#ff6b2b] sm:col-span-2"
                  />
                  <input
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder="TAG (JH)"
                    maxLength={6}
                    className="rounded-xl border-2 border-[#cbd5e1] px-2.5 py-1.5 text-xs font-bold uppercase outline-none focus:border-[#ff6b2b]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] py-1.5 text-xs font-black text-[#0f172a] disabled:opacity-60"
                  >
                    {busy ? 'Creating...' : 'Create Guild'}
                  </button>
                </div>
                <input
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Guild Motto"
                  maxLength={80}
                  className="w-full rounded-xl border-2 border-[#cbd5e1] px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-[#ff6b2b]"
                />
              </form>

              <div className="space-y-2">
                {guilds.length === 0 ? (
                  <div className="py-5 text-center text-xs font-bold text-[#64748b]">Abhi koi guild nahi hai — upar se apni pehli Guild banao!</div>
                ) : (
                  guilds.map((g) => {
                    const isMember = g.id === myGuildId || g.memberIds.includes(user.uid);
                    return (
                      <div key={g.id} className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#182230]/15 bg-white px-3 py-2.5">
                        <div>
                          <div className="font-display text-sm font-bold">
                            <span className="mr-1.5 rounded bg-[#0f172a] px-1.5 py-0.5 text-[10px] text-[#facc15]">[{g.tag}]</span>
                            {g.name}
                          </div>
                          <div className="text-[11px] font-semibold text-[#64748b]">
                            Lv.{g.level} · {g.memberIds.length}/40 members · {g.motto}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => (isMember ? setSubTab('my') : void handleJoin(g.id))}
                          className={`cursor-pointer rounded-xl border-2 border-[#182230] px-3 py-1 text-xs font-black ${
                            isMember ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#38bdf8] text-[#0f172a]'
                          }`}
                        >
                          {isMember ? 'Open Guild' : 'Join'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </ModalShell>
  );
};

export const CustomRoomsModal: React.FC<{
  user: User | null;
  rooms: CustomRoomDoc[];
  onCreateRoom: (
    name: string,
    mapVariant: MapVariant,
    maxPlayers: number,
    unlimitedGloo: boolean,
    matchFormat: '1v1' | '2v2' | '4v4' | 'br',
    guildId?: string,
    password?: string
  ) => Promise<CustomRoomDoc | void>;
  onLaunchRoom: (room: CustomRoomDoc) => void;
  onCopyText: (text: string, label: string) => void;
  onSignIn: () => Promise<void>;
  onClose: () => void;
}> = ({ user, rooms, onCreateRoom, onLaunchRoom, onCopyText, onSignIn, onClose }) => {
  const [name, setName] = useState('Clock Tower 1v1');
  const [matchFormat, setMatchFormat] = useState<'1v1' | '2v2' | '4v4' | 'br'>('1v1');
  const [mapVariant, setMapVariant] = useState<MapVariant>('normal');
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [password, setPassword] = useState('1234');
  const [joinCode, setJoinCode] = useState('');
  const [joinPass, setJoinPass] = useState('');
  const [createdShare, setCreatedShare] = useState<CustomRoomDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const pickFormat = (fmt: '1v1' | '2v2' | '4v4' | 'br') => {
    setMatchFormat(fmt);
    if (fmt === '1v1') {
      setMaxPlayers(2);
      setName('Clock Tower 1v1');
    } else if (fmt === '2v2') {
      setMaxPlayers(4);
      setName('Factory Clash 2v2');
    } else if (fmt === '4v4') {
      setMaxPlayers(8);
      setName('Squad Fight 4v4');
    } else {
      setMaxPlayers(mapVariant === 'india' ? 32 : 16);
      setName('Agni Mega Clash');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setBusy(true);
    try {
      const created = await onCreateRoom(name, mapVariant, maxPlayers, true, matchFormat, '', password);
      if (created) setCreatedShare(created);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Room create nahi ho paya.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = () => {
    setErrMsg(null);
    const code = joinCode.trim();
    const room = rooms.find((r) => r.code === code);
    if (!room) {
      setErrMsg(`Room ID #${code} nahi mila. Check karke dubara try karein.`);
      return;
    }
    if (room.password && room.password !== joinPass.trim()) {
      setErrMsg('Galat Password! Host se sahi Room Password poochein.');
      return;
    }
    onLaunchRoom({ ...room, unlimitedGloo: true });
  };

  const filtered = joinCode.trim()
    ? rooms.filter((r) => r.code.includes(joinCode.trim()) || r.name.toLowerCase().includes(joinCode.trim().toLowerCase()))
    : rooms;

  return (
    <ModalShell title="Custom Rooms (∞ Gloo Wall + Room ID & Pass)" icon={<Swords className="h-5 w-5 text-[#ef4444]" />} onClose={onClose} maxW="max-w-[740px]">
      {!user ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="text-sm font-bold text-[#475569]">Custom Room banane ya join karne ke liye Google se Sign In karein.</div>
          <button type="button" onClick={() => void onSignIn()} className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] px-5 py-2 text-sm font-bold">
            Sign In
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {createdShare && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#16a34a] bg-[#dcfce7] p-3 text-[#14532d]">
              <div>
                <div className="font-display text-sm font-black">Room Ban Gaya! Apne dost ko share karein:</div>
                <div className="text-xs font-black">
                  ID: <span className="rounded bg-[#0f172a] px-2 py-0.5 text-[#38bdf8]">{createdShare.code}</span>
                  {' · '}
                  Pass: <span className="rounded bg-[#0f172a] px-2 py-0.5 text-[#facc15]">{createdShare.password || 'NONE'}</span>
                  {' · ∞ Gloo Wall ON'}
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(
                      `Agni Royale Custom\nRoom ID: ${createdShare.code}\nPassword: ${createdShare.password || 'None'}`,
                      'Room ID & Pass'
                    )
                  }
                  className="flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-white px-3 py-1.5 text-xs font-black text-[#0f172a]"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchRoom({ ...createdShare, unlimitedGloo: true })}
                  className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] px-4 py-1.5 text-xs font-black text-[#0f172a]"
                >
                  Start Match
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-2.5 rounded-2xl border-2 border-[#182230] bg-white p-3">
            <div className="flex items-center justify-between">
              <div className="font-display text-sm font-bold">Create Custom Match</div>
              <span className="rounded-lg bg-[#0284c7] px-2 py-0.5 text-[10px] font-black text-white">
                ∞ GLOO WALL ALWAYS ON
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(['1v1', '2v2', '4v4', 'br'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => pickFormat(fmt)}
                  className={`font-display cursor-pointer rounded-xl border-2 py-2 text-xs font-black uppercase ${
                    matchFormat === fmt
                      ? 'border-[#182230] bg-[#ef4444] text-white'
                      : 'border-[#cbd5e1] bg-[#f8fafc] text-[#334155]'
                  }`}
                >
                  {fmt === 'br' ? 'BR 10-40' : fmt.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Room Name"
                maxLength={28}
                className="rounded-xl border-2 border-[#cbd5e1] px-2.5 py-1.5 text-xs font-bold outline-none"
              />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Room Password (optional)"
                maxLength={20}
                className="rounded-xl border-2 border-[#facc15] bg-[#fffbeb] px-2.5 py-1.5 text-xs font-bold outline-none"
              />
              <div className="flex gap-1">
                {(['normal', 'india'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMapVariant(m);
                      if (matchFormat === 'br') setMaxPlayers(m === 'india' ? 32 : 16);
                    }}
                    className={`flex-1 cursor-pointer rounded-xl border-2 py-1.5 text-[10px] font-black ${
                      mapVariant === m ? 'border-[#182230] bg-[#0f172a] text-[#facc15]' : 'border-[#cbd5e1] bg-white'
                    }`}
                  >
                    {m === 'india' ? 'India 28' : 'Clock/Factory'}
                  </button>
                ))}
              </div>
            </div>

            {errMsg && (
              <div className="rounded-xl bg-[#fee2e2] px-3 py-1.5 text-xs font-bold text-[#991b1b]">{errMsg}</div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {matchFormat === 'br' ? (
                <label className="flex items-center gap-2 text-xs font-black">
                  Players: <span className="text-[#ff6b2b]">{maxPlayers}</span>
                  <input
                    type="range"
                    min={10}
                    max={40}
                    value={maxPlayers}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setMaxPlayers(n);
                      setMapVariant(n >= 25 ? 'india' : 'normal');
                    }}
                    className="accent-[#ff6b2b]"
                  />
                </label>
              ) : (
                <span className="text-xs font-black text-[#ef4444]">
                  Mode: {matchFormat.toUpperCase()} ({maxPlayers}P · Share Room ID &amp; Pass!)
                </span>
              )}

              <button
                type="submit"
                disabled={busy}
                className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#ff6b2b] px-4 py-1.5 text-xs font-bold text-white"
              >
                {busy ? 'Creating...' : 'Create Room'}
              </button>
            </div>
          </form>

          {/* Join By Room ID & Password */}
          <div className="grid grid-cols-1 gap-2 rounded-2xl border-2 border-[#182230]/20 bg-[#f8fafc] p-2.5 sm:grid-cols-3">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Enter Room ID (6 digits)"
              className="rounded-xl border-2 border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-bold outline-none"
            />
            <input
              value={joinPass}
              onChange={(e) => setJoinPass(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Room Password"
              className="rounded-xl border-2 border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-bold outline-none"
            />
            <button
              type="button"
              onClick={handleJoinByCode}
              className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] py-1.5 text-xs font-black text-[#0f172a]"
            >
              Join With ID &amp; Pass
            </button>
          </div>

          <div className="space-y-2">
            {filtered.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230]/15 bg-white px-3 py-2.5">
                <div>
                  <div className="font-display flex items-center gap-1.5 text-sm font-bold">
                    <span className="rounded bg-[#ef4444] px-1.5 py-0.5 text-[9px] font-black text-white uppercase">
                      {r.matchFormat}
                    </span>
                    <span className="rounded bg-[#0f172a] px-1.5 py-0.5 text-[10px] text-[#38bdf8]">#{r.code}</span>
                    {r.password && <Lock className="h-3.5 w-3.5 text-[#d97706]" />}
                    {r.name}
                    {r.guildId && (
                      <span className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[9px] font-black text-[#92400e]">GUILD</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#64748b]">
                    <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" /> {r.mapVariant === 'india' ? 'India 28 States' : 'Clock/Factory'}</span>
                    <span>{r.maxPlayers} Players</span>
                    <span className="font-black text-[#0284c7]">∞ Gloo</span>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {user && r.hostId === user.uid && (
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          `Agni Royale Custom\nRoom ID: ${r.code}\nPassword: ${r.password || 'None'}`,
                          'Room ID & Pass'
                        )
                      }
                      className="cursor-pointer rounded-xl border-2 border-[#182230] bg-[#f8fafc] px-2.5 py-1.5 text-[10px] font-black"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (r.password && r.hostId !== user?.uid && joinPass.trim() !== r.password) {
                        setJoinCode(r.code);
                        setErrMsg(`Room #${r.code} locked hai — upar password dalein.`);
                        return;
                      }
                      onLaunchRoom({ ...r, unlimitedGloo: true });
                    }}
                    className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#22c55e] px-4 py-1.5 text-xs font-bold text-[#0f172a]"
                  >
                    Join Match
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ModalShell>
  );
};

export const VendingMachineModal: React.FC<{
  machineName: string;
  ffTokens: number;
  hasDownedTeammate: boolean;
  onBuy: (itemId: string) => void;
  onClose: () => void;
}> = ({ machineName, ffTokens, hasDownedTeammate, onBuy, onClose }) => (
  <ModalShell
    title={`Vending Machine — ${machineName}`}
    icon={<ShoppingBag className="h-5 w-5 text-[#38bdf8]" />}
    onClose={onClose}
    maxW="max-w-[740px]"
  >
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#182230] bg-[#0f172a] px-4 py-2.5 text-white">
      <div className="text-sm font-bold text-white/90">
        FF Tokens se Gloo Wall, Ammo, Full Kit, Guns &amp; Revive Card khareedein!
      </div>
      <div className="font-display rounded-xl bg-[#facc15] px-3.5 py-1 text-base font-black text-[#0f172a]">
        {ffTokens} TOKENS
      </div>
    </div>

    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {VENDING_ITEMS.map((item) => {
        const canAfford = ffTokens >= item.cost;
        const highlightRevive = item.id === 'vm_revive' && hasDownedTeammate;
        const badgeText =
          item.icon === 'ammo'
            ? 'AMMO'
            : item.icon === 'gloo'
            ? 'GLOO'
            : item.icon === 'medkit'
            ? 'HP'
            : item.category === 'revive'
            ? 'REV'
            : item.category === 'gear'
            ? 'LV3'
            : 'GUN';
        return (
          <div
            key={item.id}
            className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 p-3 ${
              highlightRevive ? 'border-[#22c55e] bg-[#f0fdf4]' : 'border-[#182230]/20 bg-white'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#182230] text-[10px] font-black text-white shadow-sm"
                style={{ backgroundColor: item.colorHex }}
              >
                {badgeText}
              </div>
              <div className="min-w-0">
                <div className="font-display truncate text-sm font-bold text-[#0f172a]">
                  {item.label} {highlightRevive ? '· NEEDED!' : ''}
                </div>
                <div className="truncate text-xs font-semibold text-[#64748b]">{item.sub}</div>
              </div>
            </div>
            <button
              type="button"
              disabled={!canAfford}
              onClick={() => onBuy(item.id)}
              className="font-display shrink-0 cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-4 py-2 text-sm font-black text-[#0f172a] shadow-[0_2px_0_rgba(15,23,42,0.3)] active:scale-95 disabled:opacity-40"
            >
              {item.cost}
            </button>
          </div>
        );
      })}
    </div>
  </ModalShell>
);

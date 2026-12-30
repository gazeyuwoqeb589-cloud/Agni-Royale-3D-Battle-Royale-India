export type MatchPhase = 'lobby' | 'warmup' | 'plane' | 'skydive' | 'playing' | 'paused' | 'victory' | 'eliminated' | 'spectating';

export type WeaponId = 'pistol' | 'ar' | 'm4' | 'smg' | 'shotgun' | 'sniper';
export type MapVariant = 'normal' | 'india';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type PlayMode = 'offline' | 'online';
export type CustomMatchFormat = '1v1' | '2v2' | '4v4' | 'br';
export type EmoteId = 'none' | 'bhangra' | 'booyah' | 'dj_drop' | 'salute' | 'laugh' | 'throne';

export interface EmoteDef {
  id: Exclude<EmoteId, 'none'>;
  name: string;
  shortLabel: string;
  emoji: string;
  durationSec: number;
  colorHex: string;
}

export const EMOTES: EmoteDef[] = [
  { id: 'bhangra', name: 'Bhangra Dance', shortLabel: 'Bhangra', emoji: '🕺', durationSec: 4.5, colorHex: '#f59e0b' },
  { id: 'booyah', name: 'Booyah Flip', shortLabel: 'Booyah', emoji: '🔥', durationSec: 3.0, colorHex: '#ef4444' },
  { id: 'dj_drop', name: 'DJ Beat Drop', shortLabel: 'DJ Drop', emoji: '🎧', durationSec: 4.5, colorHex: '#22c55e' },
  { id: 'salute', name: 'Hero Salute', shortLabel: 'Salute', emoji: '🫡', durationSec: 3.0, colorHex: '#38bdf8' },
  { id: 'laugh', name: 'LOL Taunt', shortLabel: 'LOL', emoji: '😂', durationSec: 3.5, colorHex: '#a855f7' },
  { id: 'throne', name: 'King Flex', shortLabel: 'King', emoji: '👑', durationSec: 4.0, colorHex: '#facc15' },
];

// Deterministic Free Fire-style 9-digit numeric UID from Firebase Auth UID
export function getShortUid(uid: string): string {
  if (!uid) return '100000001';
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    h ^= uid.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const num = (Math.abs(h >>> 0) % 899999999) + 100000000;
  return String(num);
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  damage: number;
  headshotMult: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  spread: number;
  range: number;
  pellets: number;
  color: string;
  auto: boolean;
  adsZoom: number;
  moveSpeedMult: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: 'pistol',
    name: 'Scout Pistol',
    shortName: 'PISTOL',
    damage: 16,
    headshotMult: 1.7,
    fireRate: 4.2,
    magSize: 12,
    reloadTime: 1.1,
    spread: 0.032,
    range: 50,
    pellets: 1,
    color: '#94a3b8',
    auto: true,
    adsZoom: 48,
    moveSpeedMult: 1.04,
    rarity: 'common',
  },
  ar: {
    id: 'ar',
    name: 'AR-47 Blaster',
    shortName: 'AR-47',
    damage: 24,
    headshotMult: 1.75,
    fireRate: 6.4,
    magSize: 30,
    reloadTime: 1.6,
    spread: 0.028,
    range: 92,
    pellets: 1,
    color: '#f59e0b',
    auto: true,
    adsZoom: 42,
    moveSpeedMult: 0.98,
    rarity: 'rare',
  },
  m4: {
    id: 'm4',
    name: 'M4-Toon Pro',
    shortName: 'M4-TOON',
    damage: 21,
    headshotMult: 1.8,
    fireRate: 8.6,
    magSize: 32,
    reloadTime: 1.45,
    spread: 0.018,
    range: 96,
    pellets: 1,
    color: '#38bdf8',
    auto: true,
    adsZoom: 40,
    moveSpeedMult: 1.0,
    rarity: 'epic',
  },
  smg: {
    id: 'smg',
    name: 'SMG-Popper',
    shortName: 'SMG-POP',
    damage: 14,
    headshotMult: 1.55,
    fireRate: 12.2,
    magSize: 36,
    reloadTime: 1.25,
    spread: 0.048,
    range: 54,
    pellets: 1,
    color: '#22c55e',
    auto: true,
    adsZoom: 46,
    moveSpeedMult: 1.06,
    rarity: 'rare',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Boom-Shot',
    shortName: 'SHOTGUN',
    damage: 16,
    headshotMult: 1.45,
    fireRate: 1.55,
    magSize: 6,
    reloadTime: 1.75,
    spread: 0.11,
    range: 28,
    pellets: 5,
    color: '#ef4444',
    auto: false,
    adsZoom: 50,
    moveSpeedMult: 1.0,
    rarity: 'epic',
  },
  sniper: {
    id: 'sniper',
    name: 'Zap-Sniper',
    shortName: 'SNIPER',
    damage: 92,
    headshotMult: 2.15,
    fireRate: 0.88,
    magSize: 5,
    reloadTime: 1.95,
    spread: 0.004,
    range: 170,
    pellets: 1,
    color: '#a855f7',
    auto: false,
    adsZoom: 20,
    moveSpeedMult: 0.94,
    rarity: 'legendary',
  },
};

export interface SkinDef {
  id: string;
  name: string;
  bodyHex: string;
  helmetHex: string;
  accentHex: string;
  cost: number;
  currency: 'coins' | 'diamonds';
  rarity: Rarity;
  emissiveHex?: string;
  royaleOnly?: boolean;
  styleTag?: 'dj' | 'cyber' | 'samurai' | 'tactical';
}

export const SKINS: SkinDef[] = [
  { id: 'ranger', name: 'Ranger Orange', bodyHex: '#ff6b2b', helmetHex: '#2c3e50', accentHex: '#ffd166', cost: 0, currency: 'coins', rarity: 'common', styleTag: 'tactical' },
  { id: 'ocean', name: 'Ocean Spec', bodyHex: '#0ea5e9', helmetHex: '#0f172a', accentHex: '#38bdf8', cost: 150, currency: 'coins', rarity: 'rare', styleTag: 'tactical' },
  { id: 'emerald', name: 'Jungle Pro', bodyHex: '#16a34a', helmetHex: '#365314', accentHex: '#facc15', cost: 260, currency: 'coins', rarity: 'rare', styleTag: 'tactical' },
  { id: 'crimson', name: 'Booyah Red', bodyHex: '#dc2626', helmetHex: '#1f2937', accentHex: '#fbbf24', cost: 400, currency: 'coins', rarity: 'epic', styleTag: 'tactical' },
  { id: 'dj_star', name: 'DJ Beat VIP', bodyHex: '#111827', helmetHex: '#020617', accentHex: '#22c55e', cost: 199, currency: 'diamonds', rarity: 'legendary', emissiveHex: '#22c55e', styleTag: 'dj' },
  { id: 'arctic', name: 'Arctic Ghost', bodyHex: '#e2e8f0', helmetHex: '#0284c7', accentHex: '#38bdf8', cost: 99, currency: 'diamonds', rarity: 'epic', emissiveHex: '#0ea5e9', styleTag: 'tactical' },
  { id: 'ninja', name: 'Shadow Ninja', bodyHex: '#1e1b4b', helmetHex: '#0f172a', accentHex: '#f43f5e', cost: 149, currency: 'diamonds', rarity: 'epic', emissiveHex: '#e11d48', styleTag: 'samurai' },
  { id: 'cyber', name: 'Neon Cyber', bodyHex: '#ec4899', helmetHex: '#1e1b4b', accentHex: '#22d3ee', cost: 229, currency: 'diamonds', rarity: 'legendary', emissiveHex: '#22d3ee', styleTag: 'cyber' },
  { id: 'gold', name: 'Gold Emperor', bodyHex: '#eab308', helmetHex: '#1e1b4b', accentHex: '#fef08a', cost: 299, currency: 'diamonds', rarity: 'legendary', emissiveHex: '#f59e0b', styleTag: 'samurai' },
  { id: 'phoenix', name: 'Cyber Phoenix', bodyHex: '#7e22ce', helmetHex: '#111827', accentHex: '#22d3ee', cost: 349, currency: 'diamonds', rarity: 'mythic', emissiveHex: '#a855f7', royaleOnly: true, styleTag: 'cyber' },
  { id: 'dragon', name: 'Dragon Samurai', bodyHex: '#b91c1c', helmetHex: '#111827', accentHex: '#facc15', cost: 499, currency: 'diamonds', rarity: 'mythic', emissiveHex: '#ef4444', royaleOnly: true, styleTag: 'samurai' },
];

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  skillName: string;
  skillDesc: string;
  cooldownSec: number;
  durationSec: number;
  diamondCost: number;
  rarity: Rarity;
  auraHex: string;
  defaultSkinId: string;
  styleTag: 'dj' | 'cyber' | 'samurai' | 'tactical';
  gender?: 'male' | 'female';
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'recruit',
    name: 'Arjun',
    title: 'Rookie Fighter',
    skillName: 'Steady Aim',
    skillDesc: 'Balanced starter hero with quick sprint dash.',
    cooldownSec: 26,
    durationSec: 4,
    diamondCost: 0,
    rarity: 'common',
    auraHex: '#facc15',
    defaultSkinId: 'ranger',
    styleTag: 'tactical',
  },
  {
    id: 'dj_beat',
    name: 'DJ Beat',
    title: 'Alok-Style Superstar',
    skillName: 'Drop the Beat',
    skillDesc: 'Creates a glowing green 5m aura: +5 HP/s & +22% speed for 8s!',
    cooldownSec: 28,
    durationSec: 8,
    diamondCost: 199,
    rarity: 'mythic',
    auraHex: '#22c55e',
    defaultSkinId: 'dj_star',
    styleTag: 'dj',
  },
  {
    id: 'chrono_x',
    name: 'Time Guard',
    title: 'Shield Defender',
    skillName: 'Force Dome',
    skillDesc: 'Summons an energy shield dome giving +55 instant Armor & speed!',
    cooldownSec: 34,
    durationSec: 6,
    diamondCost: 179,
    rarity: 'legendary',
    auraHex: '#38bdf8',
    defaultSkinId: 'cyber',
    styleTag: 'cyber',
  },
  {
    id: 'blaze',
    name: 'Ignite Pro',
    title: 'Rusher King',
    skillName: 'Overdrive',
    skillDesc: '+25% Fire Rate & +15% Bullet Damage for 7 seconds!',
    cooldownSec: 30,
    durationSec: 7,
    diamondCost: 149,
    rarity: 'legendary',
    auraHex: '#f97316',
    defaultSkinId: 'crimson',
    styleTag: 'samurai',
  },
  {
    id: 'medic_k',
    name: 'Dr. Nova',
    title: 'Support Master',
    skillName: 'Nano Pulse',
    skillDesc: 'Instant +45 HP burst & +1 bonus Medkit feel!',
    cooldownSec: 32,
    durationSec: 2,
    diamondCost: 129,
    rarity: 'epic',
    auraHex: '#4ade80',
    defaultSkinId: 'arctic',
    styleTag: 'tactical',
    gender: 'male',
  },
  // Girls Characters (Free Fire-style abilities!)
  {
    id: 'kelly_dash',
    name: 'Kelly',
    title: 'Sprint Queen (Girl)',
    skillName: 'Dash Run',
    skillDesc: '+28% Sprint Speed & +12% first-shot damage for 8s!',
    cooldownSec: 22,
    durationSec: 8,
    diamondCost: 199,
    rarity: 'legendary',
    auraHex: '#facc15',
    defaultSkinId: 'ranger',
    styleTag: 'tactical',
    gender: 'female',
  },
  {
    id: 'moco_eye',
    name: 'Moco',
    title: 'Hacker Girl',
    skillName: 'Enigma Eye',
    skillDesc: 'Marks nearby enemies on map & +18% Armor Piercing for 7s!',
    cooldownSec: 26,
    durationSec: 7,
    diamondCost: 249,
    rarity: 'mythic',
    auraHex: '#22d3ee',
    defaultSkinId: 'cyber',
    styleTag: 'cyber',
    gender: 'female',
  },
  {
    id: 'kapella_song',
    name: 'Kapella',
    title: 'Pop Singer (Girl)',
    skillName: 'Healing Song',
    skillDesc: 'Instant +40 HP & faster Squad Revive speed for 8s!',
    cooldownSec: 28,
    durationSec: 8,
    diamondCost: 179,
    rarity: 'epic',
    auraHex: '#f472b6',
    defaultSkinId: 'crimson',
    styleTag: 'dj',
    gender: 'female',
  },
  {
    id: 'steffie_wall',
    name: 'Steffie',
    title: 'Gloo Artist (Girl)',
    skillName: 'Painted Refuge',
    skillDesc: 'Grants +2 free Gloo Walls & +35 Armor immediately!',
    cooldownSec: 34,
    durationSec: 5,
    diamondCost: 299,
    rarity: 'mythic',
    auraHex: '#ec4899',
    defaultSkinId: 'dj_star',
    styleTag: 'cyber',
    gender: 'female',
  },
  {
    id: 'nikita_fast',
    name: 'Nikita',
    title: 'Tactical Girl',
    skillName: 'Firearms Expert',
    skillDesc: '+35% faster Reload & +15% SMG/AR Fire Rate for 7s!',
    cooldownSec: 25,
    durationSec: 7,
    diamondCost: 159,
    rarity: 'epic',
    auraHex: '#fb923c',
    defaultSkinId: 'gold',
    styleTag: 'tactical',
    gender: 'female',
  },
];

export interface PetDef {
  id: string;
  name: string;
  bonusLabel: string;
  bonusDesc: string;
  diamondCost: number;
  rarity: Rarity;
  bodyHex: string;
  accentHex: string;
  emissiveHex: string;
}

export const PETS: PetDef[] = [
  {
    id: 'none',
    name: 'No Pet',
    bonusLabel: 'None',
    bonusDesc: 'Fight solo without a companion.',
    diamondCost: 0,
    rarity: 'common',
    bodyHex: '#64748b',
    accentHex: '#94a3b8',
    emissiveHex: '#000000',
  },
  {
    id: 'robo_pup',
    name: 'Cyber Pup',
    bonusLabel: '+20% Armor Gain',
    bonusDesc: 'Extra armor shield from every vest pickup.',
    diamondCost: 99,
    rarity: 'epic',
    bodyHex: '#0ea5e9',
    accentHex: '#facc15',
    emissiveHex: '#38bdf8',
  },
  {
    id: 'panda_ff',
    name: 'Glacier Panda',
    bonusLabel: '+1 Gloo & +10 HP/Kill',
    bonusDesc: 'Start with +1 Gloo Wall and heal +10 HP per elimination.',
    diamondCost: 149,
    rarity: 'legendary',
    bodyHex: '#f8fafc',
    accentHex: '#0f172a',
    emissiveHex: '#38bdf8',
  },
  {
    id: 'phoenix_pet',
    name: 'Mini Phoenix',
    bonusLabel: '+20% Heal Power',
    bonusDesc: 'Medkits restore +15 extra HP & faster cooldown.',
    diamondCost: 199,
    rarity: 'mythic',
    bodyHex: '#f97316',
    accentHex: '#facc15',
    emissiveHex: '#ef4444',
  },
];

export interface GunSkinDef {
  id: string;
  name: string;
  primaryHex: string;
  accentHex: string;
  tracerHex: number;
  emissiveHex?: string;
  cost: number;
  currency: 'coins' | 'diamonds';
  rarity: Rarity;
  royaleOnly?: boolean;
  // Real Free Fire-style Gun Skin Skill/Stat Bonuses!
  damageMult: number;    // e.g. 1.08 = +8% dmg
  fireRateMult: number;  // e.g. 1.12 = +12% RoF
  magBonus: number;      // e.g. +4 ammo
  reloadMult: number;    // e.g. 0.90 = 10% faster reload
  statBadges: string[];
}

export const GUN_SKINS: GunSkinDef[] = [
  {
    id: 'default',
    name: 'Factory Steel',
    primaryHex: '#475569',
    accentHex: '#94a3b8',
    tracerHex: 0xffe066,
    cost: 0,
    currency: 'coins',
    rarity: 'common',
    damageMult: 1.0,
    fireRateMult: 1.0,
    magBonus: 0,
    reloadMult: 1.0,
    statBadges: ['Standard'],
  },
  {
    id: 'royal_emerald',
    name: 'Royal Emerald',
    primaryHex: '#059669',
    accentHex: '#facc15',
    tracerHex: 0x4ade80,
    emissiveHex: '#10b981',
    cost: 320,
    currency: 'coins',
    rarity: 'rare',
    damageMult: 1.05,
    fireRateMult: 1.04,
    magBonus: 2,
    reloadMult: 0.95,
    statBadges: ['DMG +5%', 'MAG +2'],
  },
  {
    id: 'blood_moon',
    name: 'Blood Moon',
    primaryHex: '#991b1b',
    accentHex: '#fb7185',
    tracerHex: 0xf43f5e,
    emissiveHex: '#e11d48',
    cost: 599,
    currency: 'diamonds',
    rarity: 'epic',
    damageMult: 1.14,
    fireRateMult: 1.1,
    magBonus: 4,
    reloadMult: 0.9,
    statBadges: ['DMG ++', 'RoF ++', 'MAG +4'],
  },
  {
    id: 'neon_glitch',
    name: 'Neon Glitch EVO',
    primaryHex: '#7c3aed',
    accentHex: '#22d3ee',
    tracerHex: 0x22d3ee,
    emissiveHex: '#a855f7',
    cost: 699,
    currency: 'diamonds',
    rarity: 'legendary',
    damageMult: 1.18,
    fireRateMult: 1.15,
    magBonus: 6,
    reloadMult: 0.85,
    statBadges: ['RoF +++', 'DMG ++', 'MAG +6'],
  },
  {
    id: 'dragon_flame',
    name: 'Dragon Flame EVO',
    primaryHex: '#ea580c',
    accentHex: '#facc15',
    tracerHex: 0xf97316,
    emissiveHex: '#f59e0b',
    cost: 899,
    currency: 'diamonds',
    rarity: 'mythic',
    royaleOnly: true,
    damageMult: 1.24,
    fireRateMult: 1.18,
    magBonus: 8,
    reloadMult: 0.82,
    statBadges: ['DMG +++', 'RoF +++', 'MAG +8'],
  },
  {
    id: 'titan_ice',
    name: 'Titan Glacier EVO',
    primaryHex: '#0284c7',
    accentHex: '#e0f2fe',
    tracerHex: 0x38bdf8,
    emissiveHex: '#0ea5e9',
    cost: 799,
    currency: 'diamonds',
    rarity: 'mythic',
    royaleOnly: true,
    damageMult: 1.2,
    fireRateMult: 1.14,
    magBonus: 6,
    reloadMult: 0.83,
    statBadges: ['DMG +++', 'RELOAD ++', 'MAG +6'],
  },
  {
    id: 'cobra_venom',
    name: 'Cobra Venom MP40',
    primaryHex: '#991b1b',
    accentHex: '#facc15',
    tracerHex: 0xef4444,
    emissiveHex: '#dc2626',
    cost: 999,
    currency: 'diamonds',
    rarity: 'mythic',
    damageMult: 1.26,
    fireRateMult: 1.2,
    magBonus: 8,
    reloadMult: 0.8,
    statBadges: ['DMG ++++', 'RoF +++', 'AP +'],
  },
  {
    id: 'golden_god',
    name: 'Golden Emperor EVO',
    primaryHex: '#ca8a04',
    accentHex: '#fef08a',
    tracerHex: 0xfacc15,
    emissiveHex: '#eab308',
    cost: 1199,
    currency: 'diamonds',
    rarity: 'mythic',
    damageMult: 1.28,
    fireRateMult: 1.22,
    magBonus: 10,
    reloadMult: 0.78,
    statBadges: ['DMG ++++', 'RoF ++++', 'MAG +10'],
  },
  {
    id: 'pink_storm',
    name: 'Rose Queen AK',
    primaryHex: '#db2777',
    accentHex: '#fbcfe8',
    tracerHex: 0xf472b6,
    emissiveHex: '#ec4899',
    cost: 599,
    currency: 'diamonds',
    rarity: 'legendary',
    damageMult: 1.16,
    fireRateMult: 1.14,
    magBonus: 5,
    reloadMult: 0.86,
    statBadges: ['DMG ++', 'RoF ++', 'RELOAD +'],
  },
];

export interface GlooWallSkinDef {
  id: string;
  name: string;
  colorHex: number;
  emissiveHex: number;
  frameHex: number;
  cost: number;
  currency: 'coins' | 'diamonds';
}

export const GLOO_SKINS: GlooWallSkinDef[] = [
  { id: 'ice', name: 'Glacier Classic', colorHex: 0x38bdf8, emissiveHex: 0x0284c7, frameHex: 0xe0f2fe, cost: 0, currency: 'coins' },
  { id: 'crimson_wall', name: 'Blood Shield', colorHex: 0xf43f5e, emissiveHex: 0xbe123c, frameHex: 0xfecdd3, cost: 79, currency: 'diamonds' },
  { id: 'gold_wall', name: 'Booyah Gold', colorHex: 0xfacc15, emissiveHex: 0xd97706, frameHex: 0xfef9c3, cost: 119, currency: 'diamonds' },
];

export type LuckPrizeKind = 'skin' | 'gunSkin' | 'coins' | 'pet' | 'character';

export interface LuckRoyaleItem {
  id: string;
  label: string;
  kind: LuckPrizeKind;
  refId?: string;
  coins?: number;
  rarity: Rarity;
  colorHex: string;
  weight: number;
  isGrandPrize?: boolean;
}

export const LUCK_ROYALE_COSTS = [9, 19, 29, 49, 79, 119, 179, 249];

export const LUCK_ROYALE_POOL: LuckRoyaleItem[] = [
  { id: 'lr_dragon', label: 'Dragon Samurai', kind: 'skin', refId: 'dragon', rarity: 'mythic', colorHex: '#dc2626', weight: 10, isGrandPrize: true },
  { id: 'lr_gun_flame', label: 'Dragon Flame EVO', kind: 'gunSkin', refId: 'dragon_flame', rarity: 'mythic', colorHex: '#ea580c', weight: 10, isGrandPrize: true },
  { id: 'lr_dj', label: 'DJ Beat (Alok)', kind: 'character', refId: 'dj_beat', rarity: 'mythic', colorHex: '#16a34a', weight: 12, isGrandPrize: true },
  { id: 'lr_phoenix', label: 'Cyber Phoenix', kind: 'skin', refId: 'phoenix', rarity: 'mythic', colorHex: '#7e22ce', weight: 12, isGrandPrize: true },
  { id: 'lr_gun_ice', label: 'Titan Glacier EVO', kind: 'gunSkin', refId: 'titan_ice', rarity: 'mythic', colorHex: '#0284c7', weight: 12, isGrandPrize: true },
  { id: 'lr_panda', label: 'Glacier Panda Pet', kind: 'pet', refId: 'panda_ff', rarity: 'legendary', colorHex: '#0ea5e9', weight: 15 },
  { id: 'lr_phoenix_pet', label: 'Mini Phoenix Pet', kind: 'pet', refId: 'phoenix_pet', rarity: 'mythic', colorHex: '#f97316', weight: 14 },
  { id: 'lr_gun_neon', label: 'Neon Glitch EVO', kind: 'gunSkin', refId: 'neon_glitch', rarity: 'legendary', colorHex: '#9333ea', weight: 15 },
];

export interface LevelUpRewardDef {
  level: number;
  tierLabel: 'EASY' | 'HARD';
  rewardLabel: string;
  kind: 'coins' | 'skin' | 'gunSkin';
  coins?: number;
  refId?: string;
}

export const LEVEL_UP_REWARDS: LevelUpRewardDef[] = [
  { level: 1, tierLabel: 'EASY', rewardLabel: '100 Coins', kind: 'coins', coins: 100 },
  { level: 2, tierLabel: 'EASY', rewardLabel: '120 Coins', kind: 'coins', coins: 120 },
  { level: 3, tierLabel: 'EASY', rewardLabel: 'Ocean Spec Skin', kind: 'skin', refId: 'ocean' },
  { level: 4, tierLabel: 'EASY', rewardLabel: '150 Coins', kind: 'coins', coins: 150 },
  { level: 5, tierLabel: 'EASY', rewardLabel: 'Jungle Pro Skin', kind: 'skin', refId: 'emerald' },
  { level: 6, tierLabel: 'EASY', rewardLabel: '180 Coins', kind: 'coins', coins: 180 },
  { level: 7, tierLabel: 'EASY', rewardLabel: 'Royal Emerald Gun', kind: 'gunSkin', refId: 'royal_emerald' },
  { level: 8, tierLabel: 'EASY', rewardLabel: '220 Coins', kind: 'coins', coins: 220 },
  { level: 9, tierLabel: 'EASY', rewardLabel: 'Booyah Red Skin', kind: 'skin', refId: 'crimson' },
  { level: 10, tierLabel: 'EASY', rewardLabel: '300 Coins Bonus', kind: 'coins', coins: 300 },
  { level: 12, tierLabel: 'HARD', rewardLabel: '350 Coins Crate', kind: 'coins', coins: 350 },
  { level: 15, tierLabel: 'HARD', rewardLabel: '400 Coins Prestige', kind: 'coins', coins: 400 },
  { level: 18, tierLabel: 'HARD', rewardLabel: '450 Coins Master', kind: 'coins', coins: 450 },
  { level: 20, tierLabel: 'HARD', rewardLabel: '450 Coins Legend', kind: 'coins', coins: 450 },
];

export interface BooyahTierDef {
  tier: number;
  xpRequired: number;
  freeLabel: string;
  freeKind: 'coins';
  freeCoins: number;
  premLabel: string;
  premKind: 'coins' | 'skin' | 'gunSkin' | 'pet';
  premRefId?: string;
  premCoins?: number;
}

export const BOOYAH_PASS_PRICE_DIAMONDS = 249;
export const BOOYAH_PASS_TIERS: BooyahTierDef[] = [
  { tier: 1, xpRequired: 0, freeLabel: '100 Coins', freeKind: 'coins', freeCoins: 100, premLabel: 'DJ Beat VIP Skin', premKind: 'skin', premRefId: 'dj_star' },
  { tier: 2, xpRequired: 120, freeLabel: '120 Coins', freeKind: 'coins', freeCoins: 120, premLabel: '250 Coins', premKind: 'coins', premCoins: 250 },
  { tier: 3, xpRequired: 260, freeLabel: '150 Coins', freeKind: 'coins', freeCoins: 150, premLabel: 'Blood Moon Gun', premKind: 'gunSkin', premRefId: 'blood_moon' },
  { tier: 4, xpRequired: 420, freeLabel: '180 Coins', freeKind: 'coins', freeCoins: 180, premLabel: 'Cyber Pup Pet', premKind: 'pet', premRefId: 'robo_pup' },
  { tier: 5, xpRequired: 600, freeLabel: '220 Coins', freeKind: 'coins', freeCoins: 220, premLabel: 'Shadow Ninja Skin', premKind: 'skin', premRefId: 'ninja' },
  { tier: 6, xpRequired: 800, freeLabel: '250 Coins', freeKind: 'coins', freeCoins: 250, premLabel: '350 Coins', premKind: 'coins', premCoins: 350 },
  { tier: 7, xpRequired: 1050, freeLabel: '280 Coins', freeKind: 'coins', freeCoins: 280, premLabel: 'Neon Glitch Gun', premKind: 'gunSkin', premRefId: 'neon_glitch' },
  { tier: 8, xpRequired: 1350, freeLabel: '300 Coins', freeKind: 'coins', freeCoins: 300, premLabel: 'Gold Emperor Skin', premKind: 'skin', premRefId: 'gold' },
  { tier: 9, xpRequired: 1700, freeLabel: '350 Coins', freeKind: 'coins', freeCoins: 350, premLabel: 'Glacier Panda Pet', premKind: 'pet', premRefId: 'panda_ff' },
  { tier: 10, xpRequired: 2100, freeLabel: '400 Coins', freeKind: 'coins', freeCoins: 400, premLabel: 'Dragon Samurai', premKind: 'skin', premRefId: 'dragon' },
];

export type LootKind = 'weapon' | 'medkit' | 'armor' | 'ammo' | 'gloowall' | 'tokens';

export interface WeaponSlotState {
  id: WeaponId;
  catalogId?: string;
  displayName?: string;
  mag: number;
  reserve: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  isPlayerKiller: boolean;
  isPlayerVictim: boolean;
}

export interface DamagePopup {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  headshot?: boolean;
}

export interface HeroKillBanner {
  id: number;
  title: string;
  subtitle: string;
  killer: string;
  victim: string;
  weapon: string;
  kind: 'kill' | 'headshot' | 'streak' | 'ally' | 'booyah';
  streak: number;
}

export interface MatchSummary {
  rank: number;
  totalPlayers: number;
  kills: number;
  damage: number;
  headshots: number;
  bestStreak: number;
  allyName: string | null;
  allyKills: number;
  coinsEarned: number;
  xpEarned: number;
  newLevel: number;
  isVictory: boolean;
  survivalSec: number;
  mode: PlayMode;
  mapVariant: MapVariant;
}

export interface PersistentSave {
  coins: number;
  xp: number;
  level: number;
  wins: number;
  totalKills: number;
  matches: number;
  bestKills: number;
  unlockedSkins: string[];
  activeSkin: string;
  unlockedGunSkins: string[];
  activeGunSkin: string;
  unlockedCharacters: string[];
  activeCharacter: string;
  unlockedPets: string[];
  activePet: string;
  muted: boolean;
  sensitivity: number;
  graphicsQuality: 'ultra' | 'high' | 'smooth';
  aimMode: 'default' | 'full_control';
}

// Fast & fun Levels 1-10, harder prestigious grind after Level 10!
export function getLevelFromXp(xp: number): { level: number; intoLevel: number; nextReq: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const easyReqs = [60, 75, 90, 105, 120, 140, 160, 180, 200, 230];
  let level = 1;
  let rem = safeXp;
  while (level < 100) {
    const req = level <= 10 ? easyReqs[level - 1] : 380 + (level - 11) * 145;
    if (rem < req) return { level, intoLevel: rem, nextReq: req };
    rem -= req;
    level++;
  }
  return { level: 100, intoLevel: 0, nextReq: 1500 };
}

export function getRankFromLevel(level: number): { name: string; color: string } {
  if (level >= 35) return { name: 'HEROIC', color: '#ef4444' };
  if (level >= 22) return { name: 'DIAMOND', color: '#38bdf8' };
  if (level >= 14) return { name: 'PLATINUM', color: '#22d3ee' };
  if (level >= 8) return { name: 'GOLD', color: '#facc15' };
  if (level >= 4) return { name: 'SILVER', color: '#cbd5e1' };
  return { name: 'BRONZE', color: '#f97316' };
}

const SAVE_KEY = 'booyah_drop_save_v2';

export const DEFAULT_SAVE: PersistentSave = {
  coins: 0,
  xp: 0,
  level: 1,
  wins: 0,
  totalKills: 0,
  matches: 0,
  bestKills: 0,
  unlockedSkins: ['ranger'],
  activeSkin: 'ranger',
  unlockedGunSkins: ['default'],
  activeGunSkin: 'default',
  unlockedCharacters: ['recruit'],
  activeCharacter: 'recruit',
  unlockedPets: ['none'],
  activePet: 'none',
  muted: false,
  sensitivity: 1.0,
  graphicsQuality: 'ultra',
  aimMode: 'default',
};

export function loadSave(): PersistentSave {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY) || window.localStorage.getItem('booyah_drop_save_v1');
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        unlockedSkins: [...DEFAULT_SAVE.unlockedSkins],
        unlockedGunSkins: [...DEFAULT_SAVE.unlockedGunSkins],
        unlockedCharacters: [...DEFAULT_SAVE.unlockedCharacters],
        unlockedPets: [...DEFAULT_SAVE.unlockedPets],
      };
    }
    const p = JSON.parse(raw) as Partial<PersistentSave>;
    const xp = typeof p.xp === 'number' && Number.isFinite(p.xp) ? Math.max(0, Math.floor(p.xp)) : 0;
    return {
      coins: typeof p.coins === 'number' && Number.isFinite(p.coins) ? Math.max(0, Math.floor(p.coins)) : 0,
      xp,
      level: getLevelFromXp(xp).level,
      wins: typeof p.wins === 'number' ? Math.max(0, Math.floor(p.wins)) : 0,
      totalKills: typeof p.totalKills === 'number' ? Math.max(0, Math.floor(p.totalKills)) : 0,
      matches: typeof p.matches === 'number' ? Math.max(0, Math.floor(p.matches)) : 0,
      bestKills: typeof p.bestKills === 'number' ? Math.max(0, Math.floor(p.bestKills)) : 0,
      unlockedSkins: Array.isArray(p.unlockedSkins) ? Array.from(new Set(['ranger', ...p.unlockedSkins])) : ['ranger'],
      activeSkin: typeof p.activeSkin === 'string' && SKINS.some((s) => s.id === p.activeSkin) ? p.activeSkin : 'ranger',
      unlockedGunSkins: Array.isArray(p.unlockedGunSkins)
        ? Array.from(new Set(['default', ...p.unlockedGunSkins]))
        : ['default'],
      activeGunSkin:
        typeof p.activeGunSkin === 'string' && GUN_SKINS.some((g) => g.id === p.activeGunSkin)
          ? p.activeGunSkin
          : 'default',
      unlockedCharacters: Array.isArray(p.unlockedCharacters)
        ? Array.from(new Set(['recruit', ...p.unlockedCharacters]))
        : ['recruit'],
      activeCharacter:
        typeof p.activeCharacter === 'string' && CHARACTERS.some((c) => c.id === p.activeCharacter)
          ? p.activeCharacter
          : 'recruit',
      unlockedPets: Array.isArray(p.unlockedPets) ? Array.from(new Set(['none', ...p.unlockedPets])) : ['none'],
      activePet: typeof p.activePet === 'string' && PETS.some((pt) => pt.id === p.activePet) ? p.activePet : 'none',
      muted: Boolean(p.muted),
      sensitivity: typeof p.sensitivity === 'number' ? Math.max(0.4, Math.min(2.2, p.sensitivity)) : 1.0,
      graphicsQuality: p.graphicsQuality === 'smooth' ? 'smooth' : p.graphicsQuality === 'high' ? 'high' : 'ultra',
      aimMode: p.aimMode === 'full_control' ? 'full_control' : 'default',
    };
  } catch {
    return {
      ...DEFAULT_SAVE,
      unlockedSkins: [...DEFAULT_SAVE.unlockedSkins],
      unlockedGunSkins: [...DEFAULT_SAVE.unlockedGunSkins],
      unlockedCharacters: [...DEFAULT_SAVE.unlockedCharacters],
      unlockedPets: [...DEFAULT_SAVE.unlockedPets],
    };
  }
}

export function writeSave(save: PersistentSave): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota errors
  }
}

export interface HudSnapshot {
  phase: MatchPhase;
  mode: PlayMode;
  mapVariant: MapVariant;
  regionName: string;
  onlineCount: number;
  aliveCount: number;
  totalPlayers: number;
  kills: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  medkits: number;
  glooWalls: number;
  maxGlooWalls: number;
  unlimitedGloo: boolean;
  healingProgress: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillActiveTimer: number;
  activeCharacter: string;
  activePet: string;
  slots: (WeaponSlotState | null)[];
  activeSlot: number;
  reloadingProgress: number;
  ads: boolean;
  inZone: boolean;
  zoneShrinking: boolean;
  zoneTimer: number;
  zoneStage: number;
  altitude: number;
  parachuteOpen: boolean;
  canJumpFromPlane: boolean;
  nearbyLootLabel: string | null;
  killFeed: KillFeedEntry[];
  damagePopups: DamagePopup[];
  bannerText: string | null;
  hitMarker: 'none' | 'hit' | 'headshot' | 'kill';
  damagedFlash: number;
  pointerLocked: boolean;
  muted: boolean;
  sensitivity: number;
  graphicsQuality: 'ultra' | 'high' | 'smooth';
  aimMode: 'default' | 'full_control';
  coins: number;
  ffTokens: number;
  helmetLevel: number;
  vestLevel: number;
  downed: boolean;
  downedTimer: number;
  nearbyVendingName: string | null;
  nearbyReviveName: string | null;
  hasDownedTeammate: boolean;
  xp: number;
  level: number;
  wins: number;
  bestKills: number;
  unlockedSkins: string[];
  activeSkin: string;
  unlockedGunSkins: string[];
  activeGunSkin: string;
  unlockedCharacters: string[];
  unlockedPets: string[];
  summary: MatchSummary | null;
  isTouchDevice: boolean;
  airdropActive: boolean;
  spectatingName: string | null;
  crouching: boolean;
  sprinting: boolean;
  activeEmote: EmoteId;
  warmupTimer: number;
  allyName: string | null;
  allyAlive: boolean;
  allyHp: number;
  allyMaxHp: number;
  allyStatus: 'follow' | 'combat' | 'rescue' | 'reviving' | 'down' | null;
  allyReviveProgress: number;
  allyKills: number;
  heroBanner: HeroKillBanner | null;
}

export const TOTAL_PLAYERS = 16;
export const ONLINE_MIN_PLAYERS = 10;
export const ONLINE_MAX_PLAYERS = 40;
export const ISLAND_RADIUS = 108;
export const MAP_SIZE = 240;

export function getMapDimensions(variant: MapVariant): { radius: number; mapSize: number } {
  if (variant === 'india') {
    return { radius: 156, mapSize: 340 };
  }
  return { radius: 108, mapSize: 240 };
}

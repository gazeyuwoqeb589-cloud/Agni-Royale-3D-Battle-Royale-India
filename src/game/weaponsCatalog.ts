import type { Rarity, WeaponId } from './types';

export type WeaponClass = 'AR' | 'SMG' | 'SNIPER' | 'SHOTGUN' | 'PISTOL' | 'LMG' | 'MARKSMAN';

export interface CatalogWeaponDef {
  id: string;
  name: string;
  shortName: string;
  classType: WeaponClass;
  baseType: WeaponId;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  range: number;
  spread: number;
  pellets: number;
  color: string;
  rarity: Rarity;
  tokenPrice: number; // FF Tokens price at Vending Machine
}

const RAW_CLASS_SPECS: Record<
  WeaponClass,
  {
    baseType: WeaponId;
    names: string[];
    dmg: [number, number];
    rof: [number, number];
    mag: [number, number];
    rel: number;
    range: number;
    spread: number;
    pellets: number;
    color: string;
    price: [number, number];
  }
> = {
  AR: {
    baseType: 'ar',
    names: [
      'AK47 Draco', 'M4A1 Classic', 'SCAR Titan', 'GROZA X', 'XM8 Destiny',
      'FAMAS Fury', 'AUG Cyber', 'AN94 Revolt', 'PARAFAL Gold', 'Kingfisher Pro',
      'G36 Assault', 'M16A4 Pulse', 'ACR Shadow', 'QBZ Storm', 'TAR-21 Blaze',
      'Galil ACE', 'F2000 Viper', 'MK47 Mutant', 'AS VAL Phantom', 'K2 Strike',
    ],
    dmg: [21, 34],
    rof: [6.0, 9.2],
    mag: [28, 36],
    rel: 1.55,
    range: 98,
    spread: 0.022,
    pellets: 1,
    color: '#f59e0b',
    price: [200, 450],
  },
  SMG: {
    baseType: 'smg',
    names: [
      'MP40 Cobra', 'UMP Booyah', 'Thompson King', 'MAC10 Neon', 'Bizon Frost',
      'MP5 Platinum', 'P90 Cyber', 'Vector Dual', 'CG15 Laser', 'VSS Ripper',
      'UZI Lightning', 'PP-19 Sonic', 'EVO Scorpion', 'K10 Turbo', 'CX4 Storm',
      'Tec-9 Rapid', 'Skorpion V2', 'MSMC Flash',
    ],
    dmg: [13, 21],
    rof: [10.0, 14.5],
    mag: [26, 48],
    rel: 1.2,
    range: 56,
    spread: 0.044,
    pellets: 1,
    color: '#22c55e',
    price: [180, 380],
  },
  SNIPER: {
    baseType: 'sniper',
    names: [
      'AWM Dragon', 'M82B Breaker', 'Kar98K Bio', 'M24 Glacier', 'VSK-94 Zero',
      'Barrett .50', 'CheyTac M200', 'AMR Mythic', 'SSG-08 Frost', 'Mosin Classic',
      'DSR-1 Phantom', 'L96A1 Strike',
    ],
    dmg: [82, 128],
    rof: [0.78, 1.15],
    mag: [4, 7],
    rel: 1.9,
    range: 185,
    spread: 0.004,
    pellets: 1,
    color: '#a855f7',
    price: [350, 600],
  },
  MARKSMAN: {
    baseType: 'sniper',
    names: [
      'SVD Dragunov', 'SKS Warlord', 'Woodpecker X', 'AC80 Royal', 'M14 Rage',
      'MK14 EBR', 'SLR Hunter', 'Mini-14 Sharp', 'QBU Viper', 'Sniper-X9',
      'DMR-22 Falcon', 'G28 Shadow',
    ],
    dmg: [48, 74],
    rof: [2.2, 3.6],
    mag: [10, 16],
    rel: 1.6,
    range: 145,
    spread: 0.011,
    pellets: 1,
    color: '#38bdf8',
    price: [260, 480],
  },
  SHOTGUN: {
    baseType: 'shotgun',
    names: [
      'M1887 One-Punch', 'M1014 Green', 'SPAS12 Urban', 'MAG-7 Rush', 'Charge Buster',
      'Trogon Dual', 'AA-12 Heavy', 'S12K Fury', 'DBS Double', 'KSG-12 Pulse',
      'M590 Iron', 'Benelli M4', 'Winchester 87', 'Sawed-Off X',
    ],
    dmg: [14, 24],
    rof: [1.3, 2.2],
    mag: [2, 10],
    rel: 1.65,
    range: 30,
    spread: 0.1,
    pellets: 5,
    color: '#ef4444',
    price: [220, 500],
  },
  LMG: {
    baseType: 'ar',
    names: [
      'M249 Storm', 'M60 Gold', 'Kord Titan', 'DP-28 Shield', 'MG3 Thunder',
      'Negev Laser', 'RPK Blaze', 'PKM Iron', 'Saw-99 Apex', 'Vortex LMG',
    ],
    dmg: [20, 29],
    rof: [7.8, 11.2],
    mag: [50, 90],
    rel: 2.3,
    range: 92,
    spread: 0.036,
    pellets: 1,
    color: '#f97316',
    price: [300, 520],
  },
  PISTOL: {
    baseType: 'pistol',
    names: [
      'Desert Eagle', 'G18 Rapid', 'M500 Scope', 'USP-2 Dual', 'M1873 Cowboy',
      'M1917 Burst', 'Hand Cannon', 'Mini UZI-P', 'Treatment Gun', 'Heal Pistol',
      'Flare Blaster', 'P250 Elite', 'Five-SeveN', 'Revolver .44',
    ],
    dmg: [16, 46],
    rof: [2.6, 8.8],
    mag: [6, 18],
    rel: 1.1,
    range: 55,
    spread: 0.028,
    pellets: 1,
    color: '#94a3b8',
    price: [120, 280],
  },
};

function rarityForIndex(i: number, total: number): Rarity {
  const ratio = i / Math.max(1, total - 1);
  if (ratio < 0.22) return 'mythic';
  if (ratio < 0.45) return 'legendary';
  if (ratio < 0.7) return 'epic';
  if (ratio < 0.88) return 'rare';
  return 'common';
}

export const WEAPON_CATALOG_100: CatalogWeaponDef[] = (() => {
  const out: CatalogWeaponDef[] = [];
  (Object.keys(RAW_CLASS_SPECS) as WeaponClass[]).forEach((cls) => {
    const spec = RAW_CLASS_SPECS[cls];
    spec.names.forEach((name, idx) => {
      const t = idx / Math.max(1, spec.names.length - 1);
      const invT = 1 - t;
      const dmg = Math.round(spec.dmg[0] + (spec.dmg[1] - spec.dmg[0]) * invT);
      const rof = Number((spec.rof[0] + (spec.rof[1] - spec.rof[0]) * (0.3 + 0.7 * (1 - t * 0.5))).toFixed(2));
      const mag = Math.round(spec.mag[0] + (spec.mag[1] - spec.mag[0]) * invT);
      const price = Math.round((spec.price[0] + (spec.price[1] - spec.price[0]) * invT) / 10) * 10;
      const slug = `${cls.toLowerCase()}_${idx + 1}`;
      out.push({
        id: slug,
        name,
        shortName: name.split(' ')[0].toUpperCase().slice(0, 9),
        classType: cls,
        baseType: spec.baseType,
        damage: dmg,
        fireRate: rof,
        magSize: mag,
        reloadTime: spec.rel,
        range: spec.range,
        spread: spec.spread,
        pellets: spec.pellets,
        color: spec.color,
        rarity: rarityForIndex(idx, spec.names.length),
        tokenPrice: price,
      });
    });
  });
  return out;
})();

export interface GoldRoyaleItem {
  id: string;
  label: string;
  kind: 'coins' | 'skin' | 'gunSkin';
  refId?: string;
  coins?: number;
  rarity: Rarity;
  colorHex: string;
  weight: number;
}

export const GOLD_ROYALE_COST_COINS = 300;
export const GOLD_ROYALE_10X_COINS = 2700;

export const GOLD_ROYALE_POOL: GoldRoyaleItem[] = [
  { id: 'gr_ocean', label: 'Ocean Spec Outfit', kind: 'skin', refId: 'ocean', rarity: 'rare', colorHex: '#0ea5e9', weight: 10 },
  { id: 'gr_emerald', label: 'Jungle Pro Outfit', kind: 'skin', refId: 'emerald', rarity: 'rare', colorHex: '#16a34a', weight: 10 },
  { id: 'gr_crimson', label: 'Booyah Red Suit', kind: 'skin', refId: 'crimson', rarity: 'epic', colorHex: '#dc2626', weight: 7 },
  { id: 'gr_gun_em', label: 'Royal Emerald Gun', kind: 'gunSkin', refId: 'royal_emerald', rarity: 'rare', colorHex: '#059669', weight: 9 },
  { id: 'gr_c150', label: '150 Gold Bonus', kind: 'coins', coins: 150, rarity: 'common', colorHex: '#facc15', weight: 22 },
  { id: 'gr_c250', label: '250 Gold Pouch', kind: 'coins', coins: 250, rarity: 'common', colorHex: '#f59e0b', weight: 18 },
  { id: 'gr_c350', label: '350 Gold Stack', kind: 'coins', coins: 350, rarity: 'rare', colorHex: '#eab308', weight: 14 },
  { id: 'gr_c450', label: '450 Gold Jackpot', kind: 'coins', coins: 450, rarity: 'epic', colorHex: '#f97316', weight: 10 },
];

export interface VendingItemDef {
  id: string;
  label: string;
  sub: string;
  cost: number;
  category: 'revive' | 'gun' | 'gear' | 'util';
  weaponCatalogId?: string;
  icon: 'revive' | 'gun' | 'vest' | 'helmet' | 'gloo' | 'medkit' | 'ammo';
  colorHex: string;
}

export const VENDING_ITEMS: VendingItemDef[] = [
  { id: 'vm_revive', label: 'REVIVE CARD', sub: 'Revives Downed / Dead Squadmate (ROHAN)', cost: 400, category: 'revive', icon: 'revive', colorHex: '#22c55e' },
  { id: 'vm_ammo', label: 'AMMO BOX ×150', sub: 'Refills ALL Equipped Guns', cost: 100, category: 'util', icon: 'ammo', colorHex: '#facc15' },
  { id: 'vm_ammo300', label: 'SUPER AMMO ×300', sub: 'Huge +300 Ammo Reserve Pack', cost: 160, category: 'util', icon: 'ammo', colorHex: '#eab308' },
  { id: 'vm_gloo4', label: 'GLOO WALL ×4', sub: 'Solid Instant Cover Pack', cost: 180, category: 'util', icon: 'gloo', colorHex: '#38bdf8' },
  { id: 'vm_gloo8', label: 'GLOO WALL ×8 MEGA', sub: 'Max Capacity + 8 Gloo Walls', cost: 300, category: 'util', icon: 'gloo', colorHex: '#0284c7' },
  { id: 'vm_med2', label: 'MEDKIT ×2', sub: 'Fast +65 HP Heal Pack', cost: 150, category: 'util', icon: 'medkit', colorHex: '#4ade80' },
  { id: 'vm_fullkit', label: 'FULL HP + LV.3 KIT', sub: '100% HP + Full Lv.3 Vest & Helm', cost: 200, category: 'gear', icon: 'vest', colorHex: '#10b981' },
  { id: 'vm_speed', label: 'SPEED SYRINGE', sub: '+45 HP & 10s Fast Rush Aura', cost: 180, category: 'util', icon: 'medkit', colorHex: '#f59e0b' },
  { id: 'vm_vest3', label: 'LV.3 VEST', sub: 'Full 100 Armor Protection', cost: 250, category: 'gear', icon: 'vest', colorHex: '#0ea5e9' },
  { id: 'vm_helm3', label: 'LV.3 HELMET', sub: 'Reduces Headshot Damage 45%', cost: 220, category: 'gear', icon: 'helmet', colorHex: '#facc15' },
  { id: 'vm_awm', label: 'AWM DRAGON', sub: '128 DMG Sniper · One-Tap', cost: 500, category: 'gun', weaponCatalogId: 'sniper_1', icon: 'gun', colorHex: '#a855f7' },
  { id: 'vm_m1887', label: 'M1887 PRO', sub: 'Close-Range Shotgun Beast', cost: 400, category: 'gun', weaponCatalogId: 'shotgun_1', icon: 'gun', colorHex: '#ef4444' },
  { id: 'vm_mp40', label: 'MP40 COBRA', sub: 'Ultra-Fast SMG Shredder', cost: 350, category: 'gun', weaponCatalogId: 'smg_1', icon: 'gun', colorHex: '#22c55e' },
  { id: 'vm_groza', label: 'GROZA X', sub: 'Mythic All-Range AR', cost: 420, category: 'gun', weaponCatalogId: 'ar_4', icon: 'gun', colorHex: '#f59e0b' },
  { id: 'vm_deagle', label: 'DESERT EAGLE', sub: 'High-DMG Headshot Pistol', cost: 240, category: 'gun', weaponCatalogId: 'pistol_1', icon: 'gun', colorHex: '#94a3b8' },
];

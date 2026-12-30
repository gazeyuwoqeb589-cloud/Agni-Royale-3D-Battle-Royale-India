import { getMapDimensions, LootKind, MapVariant, WeaponId } from './types';
import { WEAPON_CATALOG_100 } from './weaponsCatalog';

export type LandmarkKind =
  | 'gateway_mumbai'
  | 'india_gate'
  | 'taj_mahal'
  | 'hawa_mahal'
  | 'ranchi_tower'
  | 'mahabodhi'
  | 'statue_unity'
  | 'howrah_bridge'
  | 'charminar'
  | 'golden_temple'
  | 'meenakshi_gopuram'
  | 'vidhana_soudha'
  | 'kerala_lighthouse'
  | 'goa_lighthouse'
  | 'assam_bridge'
  | 'sanchi_stupa';

export interface PoiDef {
  name: string;
  x: number;
  z: number;
  labelShort?: string;
  landmark?: LandmarkKind;
  landmarkLabel?: string;
}

export interface BuildingCover {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  wallColor: string;
  roofColor: string;
  kind: 'house' | 'container' | 'crate' | 'tower' | 'tent' | 'sandbag';
}

export interface TreeDef {
  x: number;
  z: number;
  s: number;
  kind: 'palm' | 'pine';
}

export interface RockDef {
  x: number;
  z: number;
  r: number;
}

export interface LootSpawn {
  x: number;
  z: number;
  kind: LootKind;
  weaponId?: WeaponId;
  catalogId?: string;
  amount?: number;
}

export interface VendingMachineDef {
  x: number;
  z: number;
  name: string;
}

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface BoxCollider {
  x: number;
  z: number;
  hw: number;
  hd: number;
  h: number;
  rotY: number;
  yBase?: number;
}

export interface FloorSurface {
  x: number;
  z: number;
  hw: number;
  hd: number;
  y: number;
  rotY: number;
}

export interface RampSurface {
  x: number;
  z: number;
  hw: number;
  hd: number;
  yLow: number;
  yHigh: number;
  rotY: number;
}

export interface MapLayoutData {
  variant: MapVariant;
  radius: number;
  mapSize: number;
  pois: PoiDef[];
  structures: BuildingCover[];
  trees: TreeDef[];
  rocks: RockDef[];
  loot: LootSpawn[];
  vendingMachines: VendingMachineDef[];
  circles: CircleCollider[];
  boxes: BoxCollider[];
  floors: FloorSurface[];
  ramps: RampSurface[];
  groundHeightAt: (x: number, z: number) => number;
  isLand: (x: number, z: number) => boolean;
  getRegionName: (x: number, z: number) => string;
}

// Iconic stylized India silhouette polygon (x = West->East, z = North->South)
// Scaled cleanly inside [-140..140] x [-148..148]
const INDIA_POLY: [number, number][] = [
  [-32, -138], [-8, -142], [10, -124], [8, -104], [24, -92],
  [54, -76], [76, -68], [88, -78], [106, -90], [134, -84],
  [142, -62], [126, -42], [116, -24], [102, -40], [92, -36],
  [76, -12], [62, 16], [42, 46], [28, 80], [16, 114],
  [4, 142], [-10, 144], [-22, 118], [-34, 84], [-46, 48],
  [-58, 12], [-76, -4], [-108, -10], [-128, -24], [-116, -42],
  [-92, -48], [-104, -68], [-88, -94], [-62, -110], [-46, -126],
];

function pointInPoly(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Signed approximate distance inside India polygon (positive = inland, negative = ocean)
function indiaEdgeDistance(x: number, z: number): number {
  let minD = 9999;
  for (let i = 0, j = INDIA_POLY.length - 1; i < INDIA_POLY.length; j = i++) {
    const ax = INDIA_POLY[i][0];
    const az = INDIA_POLY[i][1];
    const bx = INDIA_POLY[j][0];
    const bz = INDIA_POLY[j][1];
    const abx = bx - ax;
    const abz = bz - az;
    const len2 = abx * abx + abz * abz;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / len2));
    const d = Math.hypot(x - (ax + abx * t), z - (az + abz * t));
    if (d < minD) minD = d;
  }
  return pointInPoly(x, z, INDIA_POLY) ? minD : -minD;
}

// ALL 28 Indian States accurately placed inside the Mega Map!
export const INDIA_STATES_28: PoiDef[] = [
  { name: 'HIMACHAL PRADESH', labelShort: 'HP', x: -16, z: -116 },
  { name: 'UTTARAKHAND', labelShort: 'UK', x: 2, z: -102 },
  { name: 'PUNJAB', labelShort: 'PB · GOLDEN', x: -38, z: -98, landmark: 'golden_temple', landmarkLabel: 'GOLDEN TEMPLE' },
  { name: 'HARYANA', labelShort: 'DELHI GATE', x: -24, z: -84, landmark: 'india_gate', landmarkLabel: 'INDIA GATE' },
  { name: 'RAJASTHAN', labelShort: 'RJ · HAWA', x: -64, z: -56, landmark: 'hawa_mahal', landmarkLabel: 'HAWA MAHAL' },
  { name: 'UTTAR PRADESH', labelShort: 'UP · TAJ', x: 10, z: -64, landmark: 'taj_mahal', landmarkLabel: 'TAJ MAHAL' },
  { name: 'BIHAR', labelShort: 'BR · BODH', x: 46, z: -46, landmark: 'mahabodhi', landmarkLabel: 'MAHABODHI' },
  { name: 'JHARKHAND', labelShort: 'JHARKHAND', x: 42, z: -18, landmark: 'ranchi_tower', landmarkLabel: 'RANCHI TOWER' },
  { name: 'WEST BENGAL', labelShort: 'WB · HOWRAH', x: 68, z: -22, landmark: 'howrah_bridge', landmarkLabel: 'HOWRAH BRIDGE' },
  { name: 'SIKKIM', labelShort: 'SK', x: 74, z: -58 },
  { name: 'ARUNACHAL PRADESH', labelShort: 'AR', x: 122, z: -72 },
  { name: 'ASSAM', labelShort: 'AS · BRIDGE', x: 108, z: -54, landmark: 'assam_bridge', landmarkLabel: 'ASSAM BRIDGE' },
  { name: 'MEGHALAYA', labelShort: 'ML', x: 96, z: -44 },
  { name: 'NAGALAND', labelShort: 'NL', x: 128, z: -50 },
  { name: 'MANIPUR', labelShort: 'MN', x: 126, z: -36 },
  { name: 'MIZORAM', labelShort: 'MZ', x: 118, z: -26 },
  { name: 'TRIPURA', labelShort: 'TR', x: 104, z: -30 },
  { name: 'GUJARAT', labelShort: 'GJ · UNITY', x: -96, z: -24, landmark: 'statue_unity', landmarkLabel: 'STATUE OF UNITY' },
  { name: 'MADHYA PRADESH', labelShort: 'MP · STUPA', x: -16, z: -24, landmark: 'sanchi_stupa', landmarkLabel: 'SANCHI STUPA' },
  { name: 'CHHATTISGARH', labelShort: 'CG', x: 18, z: -2 },
  { name: 'ODISHA', labelShort: 'OD', x: 46, z: 12 },
  { name: 'MAHARASHTRA', labelShort: 'MUMBAI TOWER', x: -34, z: 18, landmark: 'gateway_mumbai', landmarkLabel: 'MUMBAI TOWER' },
  { name: 'GOA', labelShort: 'GA · BEACH', x: -46, z: 48, landmark: 'goa_lighthouse', landmarkLabel: 'GOA LIGHTHOUSE' },
  { name: 'TELANGANA', labelShort: 'TS · CHARMINAR', x: 2, z: 36, landmark: 'charminar', landmarkLabel: 'CHARMINAR' },
  { name: 'ANDHRA PRADESH', labelShort: 'AP', x: 16, z: 64 },
  { name: 'KARNATAKA', labelShort: 'KA · SOUDHA', x: -24, z: 68, landmark: 'vidhana_soudha', landmarkLabel: 'VIDHANA SOUDHA' },
  { name: 'TAMIL NADU', labelShort: 'TN · TEMPLE', x: 6, z: 108, landmark: 'meenakshi_gopuram', landmarkLabel: 'MEENAKSHI' },
  { name: 'KERALA', labelShort: 'KL · PORT', x: -14, z: 116, landmark: 'kerala_lighthouse', landmarkLabel: 'KOCHI PORT' },
];

// Normal Free Fire-style larger island landmarks
export const NORMAL_POIS: PoiDef[] = [
  { name: 'CLOCK TOWER', labelShort: 'CLOCK', x: 0, z: 0 },
  { name: 'PEAK', labelShort: 'PEAK', x: -42, z: -36 },
  { name: 'FACTORY', labelShort: 'FACTORY', x: 48, z: -34 },
  { name: 'BIMASAKTI', labelShort: 'BIMA', x: -48, z: 36 },
  { name: 'MILL', labelShort: 'MILL', x: 44, z: 42 },
  { name: 'SHIPYARD', labelShort: 'PORT', x: 0, z: -58 },
  { name: 'POCHINOK', labelShort: 'TOWN', x: 0, z: 58 },
];

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function nearestPoiName(pois: PoiDef[], x: number, z: number): string {
  let best = pois[0];
  let bestD = Infinity;
  for (let i = 0; i < pois.length; i++) {
    const d = Math.hypot(x - pois[i].x, z - pois[i].z);
    if (d < bestD) {
      bestD = d;
      best = pois[i];
    }
  }
  return best.name;
}

const cachedMaps = new Map<MapVariant, MapLayoutData>();

export function getMapLayout(variant: MapVariant): MapLayoutData {
  const existing = cachedMaps.get(variant);
  if (existing) return existing;

  const { radius, mapSize } = getMapDimensions(variant);
  const rand = makeSeededRand(variant === 'india' ? 2028 : 1337);
  const pois = variant === 'india' ? INDIA_STATES_28 : NORMAL_POIS;

  const groundHeightAt =
    variant === 'india'
      ? (x: number, z: number): number => {
          const edge = indiaEdgeDistance(x, z);
          if (edge < -6) return -2.2;
          const shoreBlend = Math.max(0, Math.min(1, (edge + 4) / 14));
          // Himalayan north elevation + Western Ghats + Jharkhand Chota Nagpur plateau
          const himalaya = z < -78 ? Math.min(6.5, (-78 - z) * 0.1) : 0;
          const jharkhandHill = Math.exp(-((x - 42) ** 2 + (z + 18) ** 2) / 550) * 2.8;
          const deccan = Math.exp(-((x + 12) ** 2 + (z - 38) ** 2) / 2200) * 2.2;
          const gentleWave = Math.sin(x * 0.035) * Math.cos(z * 0.035) * 0.8 + Math.sin(x * 0.08 + z * 0.06) * 0.25;
          const raw = 0.75 + himalaya + jharkhandHill + deccan + gentleWave;
          return -2.2 + (raw + 2.2) * shoreBlend;
        }
      : (x: number, z: number): number => {
          const dist = Math.hypot(x, z);
          const edgeT = Math.max(0, Math.min(1, (dist - (radius - 20)) / 22));
          const shoreDrop = edgeT * edgeT * 4.8;
          const peakHill = Math.exp(-((x + 42) ** 2 + (z + 36) ** 2) / 880) * 4.6;
          const millHill = Math.exp(-((x - 44) ** 2 + (z - 42) ** 2) / 760) * 3.8;
          const gentleWave =
            (Math.sin(x * 0.04) * Math.cos(z * 0.038) * 0.95 + Math.sin(x * 0.08 + z * 0.06) * 0.35) *
            Math.min(1, dist / 24);
          return Math.max(-2.2, peakHill + millHill + gentleWave - shoreDrop + 0.65);
        };

  const isLand = (x: number, z: number): boolean => groundHeightAt(x, z) > 0.12;

  const structures: BuildingCover[] = [];
  const wallPalette = ['#f6d5a3', '#c7e9f5', '#f9e2b8', '#e2d5be', '#fecaca', '#bbf7d0', '#fde68a', '#cbd5e1'];
  const roofPalette = ['#d9534f', '#e67e22', '#2c7a7b', '#c2593f', '#1d4ed8', '#166534', '#475569', '#b45309'];

  if (variant === 'normal') {
    // Tactical cover ring around Clock Tower courtyard (sandbags & crates for cover!)
    structures.push({ x: -14, z: 9, w: 3.4, d: 1.5, h: 1.5, rotY: 0.25, wallColor: '#b38b59', roofColor: '#b38b59', kind: 'sandbag' });
    structures.push({ x: 14, z: 9, w: 3.4, d: 1.5, h: 1.5, rotY: -0.25, wallColor: '#b38b59', roofColor: '#b38b59', kind: 'sandbag' });
    structures.push({ x: -8.5, z: 16.5, w: 3.2, d: 1.4, h: 1.4, rotY: 0.1, wallColor: '#9ca3af', roofColor: '#6b7280', kind: 'sandbag' });
    structures.push({ x: 8.5, z: 16.5, w: 3.2, d: 1.4, h: 1.4, rotY: -0.1, wallColor: '#9ca3af', roofColor: '#6b7280', kind: 'sandbag' });
    structures.push({ x: 0, z: 22.5, w: 4.0, d: 1.5, h: 1.5, rotY: 0, wallColor: '#b38b59', roofColor: '#b38b59', kind: 'sandbag' });
    // Guarantee an enterable hero house right in front-left of spawn plaza!
    structures.push({ x: -16.5, z: 21.5, w: 7.4, d: 6.2, h: 3.8, rotY: 0.45, wallColor: '#f6d5a3', roofColor: '#c2593f', kind: 'house' });
    structures.push({ x: 16.5, z: 21.5, w: 7.4, d: 6.2, h: 3.8, rotY: -0.45, wallColor: '#c7e9f5', roofColor: '#1d4ed8', kind: 'house' });
  }

  // Place clusters of detailed houses/towers/containers around every POI (keep clear plaza for iconic landmarks!)
  pois.forEach((p, idx) => {
    const hasLandmark = Boolean(p.landmark);
    const isFfIconic = variant === 'normal' && (p.name === 'CLOCK TOWER' || p.name === 'FACTORY');
    const count = variant === 'india' ? (p.name === 'JHARKHAND' || p.name === 'MAHARASHTRA' || p.name === 'UTTAR PRADESH' || p.name === 'MADHYA PRADESH' ? 4 : 2) : isFfIconic ? 2 : 5;
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + idx * 0.45;
      const dist = variant === 'india' ? (hasLandmark ? 12 : 7) + rand() * 8 : isFfIconic ? 17 + rand() * 6 : 9 + rand() * 14;
      const sx = p.x + Math.cos(ang) * dist;
      const sz = p.z + Math.sin(ang) * dist;
      if (!isLand(sx, sz)) continue;
      if (structures.some((s) => Math.hypot(s.x - sx, s.z - sz) < 8.5)) continue;

      const kindRoll = (idx + k) % 5;
      const kind: BuildingCover['kind'] =
        kindRoll === 0 && k === 0 && !hasLandmark && (p.name === 'PEAK')
          ? 'tower'
          : kindRoll === 1
          ? 'container'
          : kindRoll === 2
          ? 'tent'
          : 'house';
      structures.push({
        x: sx,
        z: sz,
        w: kind === 'container' ? 8.2 : kind === 'tower' ? 3.8 : 6.4 + rand() * 1.4,
        d: kind === 'container' ? 3.4 : kind === 'tower' ? 3.8 : 5.4 + rand() * 1.0,
        h: kind === 'tower' ? 8.8 : kind === 'container' ? 3.2 : kind === 'tent' ? 3.0 : 4.2 + rand() * 0.8,
        rotY: rand() * Math.PI,
        wallColor: wallPalette[(idx + k) % wallPalette.length],
        roofColor: roofPalette[(idx + k * 2) % roofPalette.length],
        kind,
      });
    }
    // Tactical crate + sandbag cover near every POI (offset outside monument plaza)
    const crateOff = hasLandmark ? 7.5 : 2.5;
    if (isLand(p.x + crateOff, p.z + crateOff)) {
      structures.push({
        x: p.x + crateOff,
        z: p.z + crateOff,
        w: 2.3,
        d: 2.3,
        h: 1.9,
        rotY: rand() * 0.8,
        wallColor: '#a47148',
        roofColor: '#8d5b34',
        kind: 'crate',
      });
    }
    if (!hasLandmark && isLand(p.x - 6.5, p.z + 5.5)) {
      structures.push({
        x: p.x - 6.5,
        z: p.z + 5.5,
        w: 3.2,
        d: 1.35,
        h: 1.4,
        rotY: (idx * 0.6) % Math.PI,
        wallColor: '#9ca3af',
        roofColor: '#6b7280',
        kind: 'sandbag',
      });
    }
  });

  const trees: TreeDef[] = [];
  const rocks: RockDef[] = [];
  const tooClose = (x: number, z: number, pad: number) =>
    structures.some((s) => Math.hypot(x - s.x, z - s.z) < Math.max(s.w, s.d) * 0.65 + pad);

  const treeTarget = variant === 'india' ? 190 : 120;
  for (let i = 0; i < treeTarget * 3 && trees.length < treeTarget; i++) {
    const x = (rand() - 0.5) * mapSize * 0.92;
    const z = (rand() - 0.5) * mapSize * 0.92;
    if (!isLand(x, z)) continue;
    if (tooClose(x, z, 2.8)) continue;
    if (pois.some((p) => p.landmark && Math.hypot(x - p.x, z - p.z) < 9.5)) continue;
    if (variant === 'normal' && pois.some((p) => (p.name === 'CLOCK TOWER' || p.name === 'FACTORY') && Math.hypot(x - p.x, z - p.z) < 15)) continue;
    // Extra lush green in Jharkhand & Kerala, sparse in Rajasthan desert
    if (variant === 'india' && x < -45 && z < -30 && rand() < 0.72) continue;
    const coastal = variant === 'india' ? indiaEdgeDistance(x, z) < 18 : Math.hypot(x, z) > radius - 26;
    trees.push({ x, z, s: 0.85 + rand() * 0.5, kind: coastal ? 'palm' : 'pine' });
  }

  const rockTarget = variant === 'india' ? 75 : 42;
  for (let i = 0; i < rockTarget * 3 && rocks.length < rockTarget; i++) {
    const x = (rand() - 0.5) * mapSize * 0.92;
    const z = (rand() - 0.5) * mapSize * 0.92;
    if (!isLand(x, z)) continue;
    if (tooClose(x, z, 3.2)) continue;
    rocks.push({ x, z, r: 1.2 + rand() * 1.4 });
  }

  // Generate ABUNDANT ground loot: weapons, lots of AMMO crates, Gloo Walls, Armor, Medkits & FF Tokens!
  const loot: LootSpawn[] = [];
  pois.forEach((p, idx) => {
    const perPoi = variant === 'india' ? 10 : 12;
    for (let k = 0; k < perPoi; k++) {
      const a = (k / perPoi) * Math.PI * 2 + 0.25;
      const dist = 3.2 + rand() * 13.5;
      const lx = p.x + Math.cos(a) * dist;
      const lz = p.z + Math.sin(a) * dist;
      if (!isLand(lx, lz)) continue;
      const mod = (idx + k) % 9;
      if (mod === 0 || mod === 1) {
        const wDef = WEAPON_CATALOG_100[Math.floor(rand() * WEAPON_CATALOG_100.length)];
        loot.push({ x: lx, z: lz, kind: 'weapon', weaponId: wDef.baseType, catalogId: wDef.id });
      } else if (mod === 2 || mod === 5 || mod === 8) {
        // Abundant ammo crates (~33% of POI spawns) so players never run dry
        loot.push({ x: lx, z: lz, kind: 'ammo', amount: 60 + (k % 2) * 30 });
      } else if (mod === 3 || mod === 6) {
        loot.push({ x: lx, z: lz, kind: 'gloowall', amount: 2 + (k % 2) });
      } else if (mod === 4) {
        loot.push({ x: lx, z: lz, kind: 'armor', amount: 75 });
      } else if (mod === 7) {
        loot.push({ x: lx, z: lz, kind: 'medkit', amount: 1 });
      } else {
        loot.push({ x: lx, z: lz, kind: 'tokens', amount: 150 });
      }
    }
    // Always guarantee one bonus FF Token + Ammo crate right next to every POI
    const bx = p.x + 2.8;
    const bz = p.z - 2.6;
    if (isLand(bx, bz)) {
      loot.push({ x: bx, z: bz, kind: 'ammo', amount: 90 });
    }
  });

  // Guarantee Shotgun + MP5/SMG + Sniper + M4 + AMMO + Gloo Wall x3 + FF Tokens + Armor right near center/Clock Tower!
  loot.push({ x: 5.5, z: 2.5, kind: 'weapon', weaponId: 'sniper', catalogId: 'sniper_1' });
  loot.push({ x: -5.5, z: 2.5, kind: 'weapon', weaponId: 'ar', catalogId: 'ar_4' });
  loot.push({ x: 3.8, z: 12.2, kind: 'weapon', weaponId: 'shotgun', catalogId: 'shotgun_1' });
  loot.push({ x: 5.0, z: 12.2, kind: 'ammo', amount: 90 });
  loot.push({ x: -3.8, z: 12.2, kind: 'weapon', weaponId: 'smg', catalogId: 'smg_1' });
  loot.push({ x: -5.0, z: 12.2, kind: 'ammo', amount: 90 });
  loot.push({ x: 2.6, z: 4.4, kind: 'ammo', amount: 90 });
  loot.push({ x: -2.6, z: 4.4, kind: 'ammo', amount: 90 });
  loot.push({ x: 0, z: 7.5, kind: 'gloowall', amount: 3 });
  loot.push({ x: -3.5, z: 7.5, kind: 'gloowall', amount: 2 });
  loot.push({ x: 3.5, z: 7.5, kind: 'tokens', amount: 250 });
  loot.push({ x: 0, z: 11.5, kind: 'armor', amount: 100 });
  loot.push({ x: 0, z: 5.2, kind: 'ammo', amount: 120 });

  // Place Shotgun/SMG + matching Yellow AMMO Crate right INSIDE every enterable house!
  structures.forEach((s, idx) => {
    if (s.kind !== 'house') return;
    if (idx % 2 === 0) {
      loot.push({ x: s.x, z: s.z, kind: 'weapon', weaponId: 'shotgun', catalogId: 'shotgun_1' });
    } else {
      loot.push({ x: s.x, z: s.z, kind: 'weapon', weaponId: 'smg', catalogId: 'smg_1' });
    }
    loot.push({ x: s.x + Math.cos(s.rotY) * 1.15, z: s.z - Math.sin(s.rotY) * 1.15, kind: 'ammo', amount: 90 });
  });

  // Place Vending Machines clearly around major POIs (shown on minimap + fullscreen map!)
  const vendingMachines: VendingMachineDef[] =
    variant === 'india'
      ? [
          { x: 42 + 7, z: -18 + 6, name: 'Jharkhand VM' },
          { x: -36 + 7, z: 18 + 6, name: 'Mumbai VM' },
          { x: -4 + 7, z: -60 + 6, name: 'Delhi VM' },
          { x: 8 + 7, z: -38 + 6, name: 'UP VM' },
          { x: 14 + 7, z: 78 + 6, name: 'Chennai VM' },
          { x: 64 - 6, z: -6 + 6, name: 'Kolkata VM' },
        ]
      : [
          { x: 9.5, z: 11.5, name: 'Clock Tower VM' },
          { x: 48 - 10, z: -34 + 12, name: 'Factory VM' },
          { x: -42 + 9, z: -36 + 8, name: 'Peak VM' },
          { x: 44 - 8, z: 42 - 8, name: 'Mill VM' },
          { x: -46 + 9, z: 36 - 8, name: 'Bimasakti VM' },
        ];

  const circles: CircleCollider[] = [
    ...rocks.map((r) => ({ x: r.x, z: r.z, r: r.r * 0.92 })),
    ...trees.map((t) => ({ x: t.x, z: t.z, r: 0.45 * t.s })),
  ];
  const landmarkBoxes: BoxCollider[] = pois
    .filter((p) => Boolean(p.landmark))
    .map((p) => ({
      x: p.x,
      z: p.z,
      hw: p.landmark === 'howrah_bridge' || p.landmark === 'assam_bridge' ? 5.8 : p.landmark === 'taj_mahal' || p.landmark === 'vidhana_soudha' ? 4.8 : 2.8,
      hd: p.landmark === 'taj_mahal' || p.landmark === 'gateway_mumbai' ? 4.2 : 2.8,
      h: 12,
      rotY: 0,
    }));
  const ffIconicBoxes: BoxCollider[] =
    variant === 'normal'
      ? [
          // Clock Tower left/right wings + central shaft (leaves archway playable!)
          { x: -5.2, z: -1.0, hw: 3.3, hd: 4.6, h: 6.2, rotY: 0 },
          { x: 5.2, z: -1.0, hw: 3.3, hd: 4.6, h: 6.2, rotY: 0 },
          // Factory warehouse main walls
          { x: 48 - 1.5, z: -34 - 0.5, hw: 8.2, hd: 5.7, h: 7.4, rotY: 0 },
        ]
      : [];
  const boxes: BoxCollider[] = [];
  const floors: FloorSurface[] = [];
  const ramps: RampSurface[] = [];

  const toWorld = (sx: number, sz: number, rotY: number, lx: number, lz: number) => ({
    x: sx + lx * Math.cos(rotY) + lz * Math.sin(rotY),
    z: sz - lx * Math.sin(rotY) + lz * Math.cos(rotY),
  });

  structures.forEach((s) => {
    const gy = groundHeightAt(s.x, s.z);
    if (s.kind === 'house') {
      // REAL ENTERABLE HOUSE: 4 individual solid walls with a wide 2.3m front doorway opening!
      const t = 0.28; // wall thickness
      const doorHalf = 1.15;
      const frontSegW = Math.max(0.6, s.w * 0.5 - doorHalf);
      const wallY = gy;

      // Back wall (-Z)
      const backP = toWorld(s.x, s.z, s.rotY, 0, -s.d * 0.5 + t * 0.5);
      boxes.push({ x: backP.x, z: backP.z, hw: s.w * 0.5, hd: t * 0.5, h: s.h, rotY: s.rotY, yBase: wallY });

      // Left wall (-X)
      const leftP = toWorld(s.x, s.z, s.rotY, -s.w * 0.5 + t * 0.5, 0);
      boxes.push({ x: leftP.x, z: leftP.z, hw: t * 0.5, hd: s.d * 0.5, h: s.h, rotY: s.rotY, yBase: wallY });

      // Right wall (+X)
      const rightP = toWorld(s.x, s.z, s.rotY, s.w * 0.5 - t * 0.5, 0);
      boxes.push({ x: rightP.x, z: rightP.z, hw: t * 0.5, hd: s.d * 0.5, h: s.h, rotY: s.rotY, yBase: wallY });

      // Front-left wall (+Z left of door)
      const flP = toWorld(s.x, s.z, s.rotY, -(doorHalf + frontSegW * 0.5), s.d * 0.5 - t * 0.5);
      boxes.push({ x: flP.x, z: flP.z, hw: frontSegW * 0.5, hd: t * 0.5, h: s.h, rotY: s.rotY, yBase: wallY });

      // Front-right wall (+Z right of door)
      const frP = toWorld(s.x, s.z, s.rotY, doorHalf + frontSegW * 0.5, s.d * 0.5 - t * 0.5);
      boxes.push({ x: frP.x, z: frP.z, hw: frontSegW * 0.5, hd: t * 0.5, h: s.h, rotY: s.rotY, yBase: wallY });

      // Flat walkable rooftop deck (2nd floor high-ground cover!)
      floors.push({ x: s.x, z: s.z, hw: s.w * 0.5 + 0.1, hd: s.d * 0.5 + 0.1, y: gy + s.h, rotY: s.rotY });

      // Climbable exterior staircase/ramp along right side (+X), rising from +Z (ground) to -Z (rooftop)!
      const stairW = 1.5;
      const stairLen = s.d + 0.8;
      const stairP = toWorld(s.x, s.z, s.rotY, s.w * 0.5 + stairW * 0.5 + 0.05, 0);
      ramps.push({
        x: stairP.x,
        z: stairP.z,
        hw: stairW * 0.5,
        hd: stairLen * 0.5,
        yLow: gy,
        yHigh: gy + s.h,
        rotY: s.rotY,
      });

      // Rooftop landing bridge connecting top of stairs to roof edge
      const landP = toWorld(s.x, s.z, s.rotY, s.w * 0.5 + stairW * 0.5 + 0.05, -s.d * 0.5 - 0.1);
      floors.push({ x: landP.x, z: landP.z, hw: stairW * 0.55, hd: 0.75, y: gy + s.h, rotY: s.rotY });
      return;
    }

    // Solid cover / container / crate / sandbag / tent / tower
    boxes.push({
      x: s.x,
      z: s.z,
      hw: s.w * 0.5,
      hd: s.d * 0.5,
      h: s.h,
      rotY: s.rotY,
      yBase: gy,
    });
  });

  boxes.push(...landmarkBoxes, ...ffIconicBoxes);

  const data: MapLayoutData = {
    variant,
    radius,
    mapSize,
    pois,
    structures,
    trees,
    rocks,
    loot,
    vendingMachines,
    circles,
    boxes,
    floors,
    ramps,
    groundHeightAt,
    isLand,
    getRegionName: (x: number, z: number) => nearestPoiName(pois, x, z),
  };

  cachedMaps.set(variant, data);
  return data;
}

// Backwards-compatible default exports for any helper imports
const defaultMap = getMapLayout('normal');
export const POIS = defaultMap.pois;
export const STRUCTURES = defaultMap.structures;
export const TREES = defaultMap.trees;
export const ROCKS = defaultMap.rocks;
export const groundHeightAt = defaultMap.groundHeightAt;
export function generateInitialLoot(): LootSpawn[] {
  return defaultMap.loot;
}
export function getIslandColliders(): { circles: CircleCollider[]; boxes: BoxCollider[] } {
  return { circles: defaultMap.circles, boxes: defaultMap.boxes };
}

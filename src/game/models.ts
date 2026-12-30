import * as THREE from 'three';
import { GLOO_SKINS, GUN_SKINS, LootKind, PETS, SKINS, WeaponId, WEAPONS } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  gunMount: THREE.Group;
  muzzleFlash: THREE.Mesh;
  armorVest: THREE.Mesh;
  parachuteGroup: THREE.Group;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  crownGroup: THREE.Group;
  djGroup: THREE.Group;
  auraRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  skinMats: {
    body: THREE.MeshStandardMaterial;
    helmet: THREE.MeshStandardMaterial;
    accent: THREE.MeshStandardMaterial;
    visor: THREE.MeshStandardMaterial;
  };
  setWeapon: (id: WeaponId) => void;
  setSkin: (skinId: string) => void;
  setGunSkin: (gunSkinId: string) => void;
  setNameTag: (name: string, isOnlinePlayer?: boolean, isAlly?: boolean) => void;
  setHpBar: (ratio: number, visible: boolean) => void;
  setFlash: (on: boolean) => void;
  setAura: (visible: boolean, colorHex?: string) => void;
  setShieldDome: (visible: boolean) => void;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
export function getSoftShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(12, 22, 38, 0.56)');
  g.addColorStop(0.55, 'rgba(12, 22, 38, 0.25)');
  g.addColorStop(1, 'rgba(12, 22, 38, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sharedShadowTex = new THREE.CanvasTexture(c);
  sharedShadowTex.needsUpdate = true;
  return sharedShadowTex;
}

function makeNameSprite(text: string, isOnlinePlayer: boolean, isAlly = false): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 56;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isAlly
    ? 'rgba(22, 163, 74, 0.94)'
    : isOnlinePlayer
    ? 'rgba(2, 132, 199, 0.92)'
    : 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(10, 6, 236, 44, 14);
  ctx.fill();
  ctx.strokeStyle = isAlly ? '#bbf7d0' : isOnlinePlayer ? '#facc15' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = isAlly ? 4 : 3;
  ctx.stroke();
  ctx.font = '700 22px Fredoka, Plus Jakarta Sans, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 18), 128, 29);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.35, 0.52, 1);
  return sp;
}

export function createCharacterModel(skinId: string, isPlayer: boolean): CharacterRig {
  const skinDef = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
  let currentWeaponId: WeaponId = 'pistol';
  let currentGunSkinId = 'default';
  let baseEmissiveHex = skinDef.emissiveHex ? new THREE.Color(skinDef.emissiveHex).getHex() : 0x000000;

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Stylized PBR materials with strong roughness/metalness contrast
  const bodyMat = new THREE.MeshStandardMaterial({
    color: skinDef.bodyHex,
    roughness: 0.48,
    metalness: 0.2,
    emissive: skinDef.emissiveHex ? new THREE.Color(skinDef.emissiveHex) : new THREE.Color(0x000000),
    emissiveIntensity: skinDef.emissiveHex ? 0.16 : 0,
  });
  const helmetMat = new THREE.MeshStandardMaterial({ color: skinDef.helmetHex, roughness: 0.26, metalness: 0.56 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skinDef.accentHex,
    roughness: 0.22,
    metalness: 0.65,
    emissive: skinDef.emissiveHex ? new THREE.Color(skinDef.emissiveHex) : new THREE.Color(0x000000),
    emissiveIntensity: skinDef.emissiveHex ? 0.34 : 0,
  });
  const skinToneMat = new THREE.MeshStandardMaterial({ color: 0xefc097, roughness: 0.64, metalness: 0.02 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82, metalness: 0.18 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.85 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: skinDef.emissiveHex ? new THREE.Color(skinDef.emissiveHex) : new THREE.Color(0x22d3ee),
    emissive: skinDef.emissiveHex ? new THREE.Color(skinDef.emissiveHex) : new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.85,
    roughness: 0.08,
    metalness: 0.9,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.0),
    new THREE.MeshBasicMaterial({ map: getSoftShadowTexture(), transparent: true, opacity: 0.58, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Active Skill Aura Ring (DJ Beat "Drop the Beat" glowing floor ring!)
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.25, 36), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.12;
  auraRing.visible = false;
  root.add(auraRing);

  // Active Skill Force Dome (Time Guard shield!)
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    })
  );
  shieldDome.position.y = 1.25;
  shieldDome.visible = false;
  root.add(shieldDome);

  // Legs with armored kneepads & high-top sneakers
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.9, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 12), pantsMat);
    thigh.position.y = -0.34;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.19, 0.15), accentMat);
    knee.position.set(0, -0.38, 0.16);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.24, 0.46), bootMat);
    boot.position.set(0, -0.75, 0.08);
    boot.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.06, 0.48), accentMat);
    sole.position.set(0, -0.85, 0.08);
    leg.add(thigh, knee, boot, sole);
    return leg;
  };
  const leftLeg = makeLeg(-0.23);
  const rightLeg = makeLeg(0.23);
  bodyPivot.add(leftLeg, rightLeg);

  // Detailed Jacket Torso + Raised Collar + Belt + Chest Emblem + Pauldrons
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.37, 0.56, 8, 14), bodyMat);
  torso.position.y = 1.3;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const jacketCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.38, 0.2, 12, 1, true), accentMat);
  jacketCollar.position.y = 1.66;
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.1), accentMat);
  chestStripe.position.set(0, 1.34, 0.35);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.13, 12), bootMat);
  belt.position.y = 0.99;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.1), accentMat);
  buckle.position.set(0, 0.99, 0.37);
  bodyPivot.add(jacketCollar, chestStripe, belt, buckle);

  [-0.45, 0.45].forEach((sx) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), accentMat);
    pad.scale.set(1.0, 0.7, 1.18);
    pad.position.set(sx, 1.63, 0);
    pad.castShadow = true;
    bodyPivot.add(pad);
  });

  // Tactical Armor Vest (shown when carrying armor)
  const armorVest = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.62, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.58 })
  );
  armorVest.position.set(0, 1.32, 0.02);
  armorVest.visible = isPlayer;
  bodyPivot.add(armorVest);

  // Sleek Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.3), helmetMat);
  pack.position.set(0, 1.34, -0.43);
  pack.castShadow = true;
  const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.34), visorMat);
  packCore.position.set(0, 1.44, -0.43);
  bodyPivot.add(pack, packCore);

  // Head + Helmet + Glowing Visor + Mythic Horns + DJ Alok-style Headphones & Hair!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.02, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), skinToneMat);
  head.castShadow = true;

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), helmetMat);
  helmet.position.y = 0.04;
  helmet.castShadow = true;
  const helmetBand = new THREE.Mesh(new THREE.TorusGeometry(0.378, 0.045, 8, 18), accentMat);
  helmetBand.rotation.x = Math.PI / 2;
  helmetBand.position.y = 0.06;

  // DJ Alok-inspired Studio Headphones + Spiky Hair!
  const djGroup = new THREE.Group();
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairTop.position.y = 0.08;
  const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6), hairMat);
  spike1.position.set(-0.1, 0.36, 0.12);
  spike1.rotation.x = 0.35;
  const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 6), hairMat);
  spike2.position.set(0.08, 0.38, 0.1);
  spike2.rotation.x = 0.25;
  const hpBand = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 8, 18, Math.PI), accentMat);
  hpBand.position.y = 0.08;
  [-0.36, 0.36].forEach((ex) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), helmetMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(ex, 0.04, 0);
    const led = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 14), visorMat);
    led.rotation.y = Math.PI / 2;
    led.position.set(ex > 0 ? ex + 0.052 : ex - 0.052, 0.04, 0);
    djGroup.add(cup, led);
  });
  djGroup.add(hairTop, spike1, spike2, hpBand);
  djGroup.visible = skinDef.styleTag === 'dj';
  helmet.visible = skinDef.styleTag !== 'dj';
  helmetBand.visible = skinDef.styleTag !== 'dj';

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.16, 0.16), visorMat);
  visor.position.set(0, 0.03, 0.32);

  // Mythic / Legendary Horns & Crest
  const crownGroup = new THREE.Group();
  [-0.24, 0.24].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 6), accentMat);
    horn.position.set(hx, 0.38, 0.05);
    horn.rotation.z = hx < 0 ? 0.38 : -0.38;
    horn.rotation.x = 0.2;
    crownGroup.add(horn);
  });
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.56), accentMat);
  crest.position.set(0, 0.42, -0.02);
  crownGroup.add(crest);
  crownGroup.visible = skinDef.styleTag !== 'dj' && (skinDef.rarity === 'mythic' || skinDef.rarity === 'legendary');

  headGroup.add(head, helmet, helmetBand, djGroup, visor, crownGroup);
  bodyPivot.add(headGroup);

  // Articulated Arms
  const makeArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.56, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 6, 12), bodyMat);
    sleeve.position.y = -0.26;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.12, 10), accentMat);
    cuff.position.y = -0.44;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), bootMat);
    glove.position.y = -0.56;
    arm.add(sleeve, cuff, glove);
    return arm;
  };
  const leftArm = makeArm(-0.49);
  const rightArm = makeArm(0.49);
  rightArm.rotation.x = -Math.PI * 0.46;
  bodyPivot.add(leftArm, rightArm);

  // Gun mount
  const gunMount = new THREE.Group();
  gunMount.position.set(0, -0.52, 0.26);
  gunMount.rotation.x = Math.PI * 0.46;
  rightArm.add(gunMount);

  const gunMeshGroup = new THREE.Group();
  gunMount.add(gunMeshGroup);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flashCross = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.14, 0.14),
    new THREE.MeshBasicMaterial({
      color: 0xffa726,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flashCross2 = flashCross.clone();
  flashCross2.rotation.z = Math.PI / 2;
  muzzleFlash.add(flashCross, flashCross2);
  muzzleFlash.visible = false;
  gunMount.add(muzzleFlash);

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.26, metalness: 0.82 });
  const buildGun = (id: WeaponId) => {
    currentWeaponId = id;
    gunMeshGroup.clear();
    const def = WEAPONS[id];
    const gSkin = GUN_SKINS.find((g) => g.id === currentGunSkinId) ?? GUN_SKINS[0];
    const useCustom = currentGunSkinId !== 'default';
    const bodyHex = useCustom ? gSkin.primaryHex : def.color;
    const bodyCol = new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.22,
      metalness: 0.56,
      emissive: useCustom && gSkin.emissiveHex ? new THREE.Color(gSkin.emissiveHex) : new THREE.Color(0x000000),
      emissiveIntensity: useCustom && gSkin.emissiveHex ? 0.5 : 0,
    });
    const trimCol = new THREE.MeshStandardMaterial({
      color: useCustom ? gSkin.accentHex : 0x334155,
      roughness: 0.2,
      metalness: 0.68,
    });
    const len = id === 'sniper' ? 1.56 : id === 'pistol' ? 0.56 : id === 'shotgun' ? 1.18 : 1.12;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, len * 0.65), bodyCol);
    receiver.position.set(0, 0, len * 0.25);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, len * 0.55), trimCol);
    rail.position.set(0, 0.13, len * 0.25);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, len * 0.72, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, len * 0.68);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.28, 0.13), trimCol);
    mag.position.set(0, -0.17, len * 0.28);
    gunMeshGroup.add(receiver, rail, barrel, mag);
    if (id === 'sniper' || id === 'm4') {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, id === 'sniper' ? 0.46 : 0.24, 10), gunMetal);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.19, 0.3);
      gunMeshGroup.add(scope);
    }
    muzzleFlash.position.set(0, 0.04, len * 1.05);
  };
  buildGun('pistol');

  // Parachute Canopy
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 2.35, 0);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), bodyMat);
  canopy.position.y = 2.05;
  canopy.scale.set(1.32, 0.74, 0.88);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(2.58, 14, 10, -0.38, 0.76, 0, Math.PI * 0.52), accentMat);
  stripe.position.y = 2.05;
  stripe.scale.set(1.32, 0.74, 0.88);
  const cordMat = new THREE.LineBasicMaterial({ color: 0xfff8e7 });
  [
    [-2.05, 2.2, 0], [2.05, 2.2, 0],
    [-1.15, 2.2, 0.85], [1.15, 2.2, 0.85],
    [-1.15, 2.2, -0.85], [1.15, 2.2, -0.85],
  ].forEach(([cx, cy, cz]) => {
    parachuteGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(cx, cy, cz)]), cordMat));
  });
  parachuteGroup.add(canopy, stripe);
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  // Floating Health Bar
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 3.0, 0);
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.18), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
  const hpBarFill = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(hpBg, hpBarFill);
  hpBarGroup.visible = false;
  root.add(hpBarGroup);

  let nameSprite: THREE.Sprite | null = null;

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    gunMount,
    muzzleFlash,
    armorVest,
    parachuteGroup,
    hpBarGroup,
    hpBarFill,
    crownGroup,
    djGroup,
    auraRing,
    shieldDome,
    skinMats: { body: bodyMat, helmet: helmetMat, accent: accentMat, visor: visorMat },
    setWeapon: buildGun,
    setSkin: (id: string) => {
      const s = SKINS.find((sk) => sk.id === id) ?? SKINS[0];
      bodyMat.color.set(s.bodyHex);
      helmetMat.color.set(s.helmetHex);
      accentMat.color.set(s.accentHex);
      if (s.emissiveHex) {
        baseEmissiveHex = new THREE.Color(s.emissiveHex).getHex();
        bodyMat.emissive.set(s.emissiveHex);
        bodyMat.emissiveIntensity = 0.18;
        accentMat.emissive.set(s.emissiveHex);
        accentMat.emissiveIntensity = 0.34;
        visorMat.color.set(s.emissiveHex);
        visorMat.emissive.set(s.emissiveHex);
      } else {
        baseEmissiveHex = 0x000000;
        bodyMat.emissive.setHex(0x000000);
        bodyMat.emissiveIntensity = 0;
        accentMat.emissive.setHex(0x000000);
        accentMat.emissiveIntensity = 0;
        visorMat.color.setHex(0x22d3ee);
        visorMat.emissive.setHex(0x0ea5e9);
      }
      const isDj = s.styleTag === 'dj';
      djGroup.visible = isDj;
      helmet.visible = !isDj;
      helmetBand.visible = !isDj;
      crownGroup.visible = !isDj && (s.rarity === 'mythic' || s.rarity === 'legendary');
    },
    setGunSkin: (gunSkinId: string) => {
      currentGunSkinId = gunSkinId;
      buildGun(currentWeaponId);
    },
    setNameTag: (name: string, isOnlinePlayer = false, isAlly = false) => {
      if (nameSprite) {
        root.remove(nameSprite);
        nameSprite.material.map?.dispose();
        nameSprite.material.dispose();
      }
      nameSprite = makeNameSprite(name, isOnlinePlayer, isAlly);
      nameSprite.position.set(0, 3.4, 0);
      root.add(nameSprite);
    },
    setHpBar: (ratio: number, visible: boolean) => {
      hpBarGroup.visible = visible;
      const r = Math.max(0.01, Math.min(1, ratio));
      hpBarFill.scale.x = r;
      hpBarFill.position.x = -(1 - r) * 0.58;
    },
    setFlash: (on: boolean) => {
      if (on) {
        bodyMat.emissive.setHex(0xffffff);
        bodyMat.emissiveIntensity = 0.85;
      } else {
        bodyMat.emissive.setHex(baseEmissiveHex);
        bodyMat.emissiveIntensity = baseEmissiveHex !== 0 ? 0.18 : 0;
      }
    },
    setAura: (visible: boolean, colorHex?: string) => {
      auraRing.visible = visible;
      if (colorHex) auraMat.color.set(colorHex);
    },
    setShieldDome: (visible: boolean) => {
      shieldDome.visible = visible;
    },
  };
}

// Companion 3D Pet Model (Cyber Pup, Glacier Panda, Mini Phoenix)
export function createPetModel(petId: string): THREE.Group {
  const g = new THREE.Group();
  const def = PETS.find((p) => p.id === petId);
  if (!def || def.id === 'none') return g;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.bodyHex,
    roughness: 0.35,
    metalness: 0.3,
    emissive: def.emissiveHex,
    emissiveIntensity: 0.18,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    roughness: 0.25,
    metalness: 0.5,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  if (petId === 'phoenix_pet') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), bodyMat);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.38), accMat);
    wingL.position.set(-0.52, 0.08, 0);
    wingL.rotation.z = 0.28;
    const wingR = wingL.clone();
    wingR.position.x = 0.52;
    wingR.rotation.z = -0.28;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 6), accMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.05, 0.44);
    g.add(core, wingL, wingR, beak);
  } else {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bodyMat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), bodyMat);
    head.position.set(0, 0.42, 0.12);
    [-0.2, 0.2].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), accMat);
      ear.position.set(ex, 0.68, 0.1);
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
      eye.position.set(ex * 0.65, 0.44, 0.36);
      g.add(eye);
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 12), accMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.22, 0.06);
    g.add(body, head, collar);
  }
  return g;
}

let cachedGlooTex: THREE.CanvasTexture | null = null;
function getGlooWallTexture(): THREE.CanvasTexture {
  if (cachedGlooTex) return cachedGlooTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0c4a6e');
  grad.addColorStop(0.5, '#0369a1');
  grad.addColorStop(1, '#082f49');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Solid crystalline armor tiles (100% opaque Free Fire tactical look)
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 16;
      ctx.fillStyle = (x + y) % 64 === 0 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(14, 165, 233, 0.18)';
      ctx.fillRect(x + offset - 16, y, 30, 30);
      ctx.strokeRect(x + offset - 16, y, 30, 30);
    }
  }
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 244, 256, 12);

  cachedGlooTex = new THREE.CanvasTexture(c);
  cachedGlooTex.wrapS = THREE.RepeatWrapping;
  cachedGlooTex.wrapT = THREE.RepeatWrapping;
  return cachedGlooTex;
}

// Solid OPAQUE Free Fire-style Tactical Gloo Wall Barrier (blocks vision, bullets & movement!)
export function createGlooWallMesh(skinId = 'ice'): THREE.Group {
  const def = GLOO_SKINS.find((s) => s.id === skinId) ?? GLOO_SKINS[0];
  const g = new THREE.Group();
  const solidMat = new THREE.MeshStandardMaterial({
    color: def.colorHex,
    map: getGlooWallTexture(),
    emissive: def.emissiveHex,
    emissiveIntensity: 0.22,
    roughness: 0.32,
    metalness: 0.38,
    transparent: false,
    side: THREE.DoubleSide,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.65,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.frameHex,
    emissive: def.emissiveHex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });

  // 3-panel chunky curved solid shield (4.6m wide × 3.4m tall × 0.52m thick — blocks all vision & shots!)
  const center = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.52), solidMat);
  center.position.set(0, 1.7, 0);
  center.castShadow = true;
  center.receiveShadow = true;

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.2, 0.48), solidMat);
  wingL.position.set(-1.82, 1.6, -0.45);
  wingL.rotation.y = 0.58;
  wingL.castShadow = true;
  wingL.receiveShadow = true;

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.2, 0.48), solidMat);
  wingR.position.set(1.82, 1.6, -0.45);
  wingR.rotation.y = -0.58;
  wingR.castShadow = true;
  wingR.receiveShadow = true;

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.24, 0.62), accentMat);
  topBar.position.set(0, 3.42, 0);

  const pillarGeo = new THREE.BoxGeometry(0.24, 3.38, 0.62);
  const pillarL = new THREE.Mesh(pillarGeo, accentMat);
  pillarL.position.set(-1.3, 1.69, -0.02);
  const pillarR = new THREE.Mesh(pillarGeo, accentMat);
  pillarR.position.set(1.3, 1.69, -0.02);

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.34, 0.74), frameMat);
  base.position.set(0, 0.17, -0.1);

  g.add(center, wingL, wingR, topBar, pillarL, pillarR, base);
  return g;
}

export function createDropPlane(): { group: THREE.Group; propellers: THREE.Object3D[] } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.48 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff6b2b, roughness: 0.35, metalness: 0.2 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.44, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.85 });
  const propMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(2.2, 11.2, 10, 18), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  const bellyStripe = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.72, 11.8), stripeMat);
  bellyStripe.position.y = -0.35;
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.35, 2.2), glassMat);
  cockpit.position.set(0, 1.2, 5.6);
  cockpit.rotation.x = -0.35;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.6, 4.4), wingMat);
  wing.position.set(0, 0.85, 0.4);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.8, 3.4), stripeMat);
  tailFin.position.set(0, 2.9, -5.8);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.45, 2.3), wingMat);
  tailWing.position.set(0, 0.85, -6.0);
  group.add(fuselage, bellyStripe, cockpit, wing, tailFin, tailWing);

  const propellers: THREE.Object3D[] = [];
  [-5.5, 5.5].forEach((ex) => {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.6, 3.0, 12), bodyMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 0.2, 1.5);
    const prop = new THREE.Group();
    prop.position.set(ex, 0.2, 3.1);
    prop.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 0.09), propMat));
    prop.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 0.09), propMat));
    group.add(nacelle, prop);
    propellers.push(prop);
  });

  const rampGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.1),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
  );
  rampGlow.position.set(0, -0.4, -7.6);
  group.add(rampGlow);

  return { group, propellers };
}

export function createLootMesh(kind: LootKind, weaponId?: WeaponId): THREE.Group {
  const g = new THREE.Group();
  let ringColor = 0xffffff;
  let showBeam = false;

  if (kind === 'weapon' && weaponId) {
    const def = WEAPONS[weaponId];
    ringColor = new THREE.Color(def.color).getHex();
    showBeam = def.rarity === 'epic' || def.rarity === 'legendary';
    const gunMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.28, metalness: 0.48, emissive: ringColor, emissiveIntensity: 0.16 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 1.08), gunMat);
    body.position.y = 0.68;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.72, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.72, 0.66);
    g.add(body, barrel);
  } else if (kind === 'gloowall') {
    ringColor = 0x22d3ee;
    showBeam = true;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.72, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4, roughness: 0.18, metalness: 0.5 })
    );
    core.position.y = 0.65;
    const cap = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.06, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2 })
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.y = 0.96;
    g.add(core, cap);
  } else if (kind === 'medkit') {
    ringColor = 0x22c55e;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    box.position.y = 0.62;
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.64), crossMat);
    c1.position.y = 0.62;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.64), crossMat);
    c2.position.y = 0.62;
    g.add(box, c1, c2);
  } else if (kind === 'armor') {
    ringColor = 0x38bdf8;
    showBeam = true;
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.72, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25, metalness: 0.55, emissive: 0x0284c7, emissiveIntensity: 0.2 })
    );
    vest.position.y = 0.68;
    g.add(vest);
  } else if (kind === 'tokens') {
    ringColor = 0xfacc15;
    showBeam = true;
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.75, roughness: 0.2 });
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14), coinMat);
    c1.position.y = 0.56;
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 14), coinMat);
    c2.position.set(0.14, 0.72, 0);
    g.add(c1, c2);
  } else {
    // High-visibility glowing AMMO CRATE with golden vertical beacon!
    ringColor = 0xfacc15;
    showBeam = true;
    const ammoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.58, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.42, metalness: 0.35 })
    );
    ammoBox.position.y = 0.58;
    const ammoBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.16, 0.66),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.55, metalness: 0.65, roughness: 0.2 })
    );
    ammoBand.position.y = 0.64;
    const bulletMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.4, metalness: 0.8, roughness: 0.2 });
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8), bulletMat);
    b1.position.set(-0.14, 0.96, 0);
    const b2 = b1.clone();
    b2.position.x = 0;
    const b3 = b1.clone();
    b3.position.x = 0.14;
    g.add(ammoBox, ammoBand, b1, b2, b3);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.9, 18),
    new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  if (showBeam) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.42, 4.5, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 2.3;
    g.add(beam);
  }

  return g;
}

export function createAirdropCrate(): { root: THREE.Group; chute: THREE.Group } {
  const root = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 1.9), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.38, metalness: 0.35 }));
  box.position.y = 0.75;
  box.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.28, 2.05), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
  lid.position.y = 1.56;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.36, 1.95), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, emissive: 0xf59e0b, emissiveIntensity: 0.2 }));
  stripe.position.y = 0.78;
  const flare = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.6, 28, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
  );
  flare.position.y = 14;
  root.add(box, lid, stripe, flare);

  const chute = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.55 }));
  canopy.position.y = 4.2;
  canopy.scale.set(1.2, 0.7, 1.2);
  chute.add(canopy);
  root.add(chute);

  return { root, chute };
}

export function createDeathCrateMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.75, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65, metalness: 0.2 })
  );
  body.position.y = 0.38;
  body.castShadow = true;
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.14, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.35, metalness: 0.65 })
  );
  band.position.y = 0.52;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.35, 6.5, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 3.25;
  g.add(body, band, beam);
  return g;
}

export function createVendingMachineMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 3.0, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.55 })
  );
  body.position.y = 1.5;
  body.castShadow = true;
  body.receiveShadow = true;

  const sideTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.28, 1.44),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.35 })
  );
  sideTrim.position.y = 2.95;

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 1.45, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  screen.position.set(0, 1.85, 0.68);

  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.42, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  tray.position.set(0, 0.62, 0.68);

  // Overhead cyan beacon so players spot Vending Machines from afar
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.42, 11, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  beacon.position.y = 6.5;

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.46, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  sign.position.set(0, 3.35, 0.1);

  g.add(body, sideTrim, screen, tray, beacon, sign);
  return g;
}


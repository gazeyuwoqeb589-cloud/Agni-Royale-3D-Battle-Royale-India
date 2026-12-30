import * as THREE from 'three';
import { getMapLayout, MapLayoutData } from './islandData';
import { createClockTowerPOI, createFactoryPOI } from './ffLandmarks';
import { createIndianLandmarkMesh } from './landmarks';
import { createVendingMachineMesh } from './models';
import type { MapVariant } from './types';

export interface BuiltIsland {
  root: THREE.Group;
  ocean: THREE.Mesh;
  clouds: THREE.Group;
  zoneWall: THREE.Mesh;
  nextZoneRing: THREE.Mesh;
  minimapBaseCanvas: HTMLCanvasElement;
  layout: MapLayoutData;
  lobbyDecor: THREE.Group;
  snowPoints: THREE.Points;
}

let cachedOceanTex: THREE.CanvasTexture | null = null;
let cachedOceanBump: THREE.CanvasTexture | null = null;
let cachedTerrainTex: THREE.CanvasTexture | null = null;
let cachedTerrainBump: THREE.CanvasTexture | null = null;
let cachedWallTex: THREE.CanvasTexture | null = null;
let cachedWallBump: THREE.CanvasTexture | null = null;

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function getOceanTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (cachedOceanTex && cachedOceanBump) return { map: cachedOceanTex, bump: cachedOceanBump };
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#066d9f';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const x = hash2d(i, 1.3) * 256;
    const y = hash2d(i, 7.9) * 256;
    const w = 26 + hash2d(i, 3.1) * 44;
    const h = 3 + hash2d(i, 5.7) * 5;
    const bright = i % 3 === 0;
    ctx.fillStyle = bright ? 'rgba(125,211,252,0.28)' : 'rgba(3,105,161,0.34)';
    bctx.fillStyle = bright ? 'rgba(235,235,235,0.42)' : 'rgba(35,35,35,0.38)';
    for (const ox of [-256, 0, 256]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, y, w * 0.5, h, 0.14, 0, Math.PI * 2);
      ctx.fill();
      bctx.beginPath();
      bctx.ellipse(x + ox, y, w * 0.5, h, 0.14, 0, Math.PI * 2);
      bctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(24, 24);

  cachedOceanTex = tex;
  cachedOceanBump = bump;
  return { map: tex, bump };
}

function getTerrainDetailTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (cachedTerrainTex && cachedTerrainBump) return { map: cachedTerrainTex, bump: cachedTerrainBump };
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  // Grounded neutral micro-albedo so vertex biome colors stay deep & crisp without white washout
  ctx.fillStyle = '#b4b4b4';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Soft organic soil/turf patches (seamless tiling)
  for (let i = 0; i < 180; i++) {
    const x = hash2d(i, 2.1) * size;
    const y = hash2d(i, 9.4) * size;
    const r = 16 + hash2d(i, 4.3) * 34;
    const light = i % 2 === 0;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, light ? 'rgba(250,248,238,0.16)' : 'rgba(92,98,84,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bg = bctx.createRadialGradient(x, y, 2, x, y, r);
    bg.addColorStop(0, light ? 'rgba(185,185,185,0.22)' : 'rgba(72,72,72,0.22)');
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Crisp grass blades, pebbles, and grit micro-detail
  for (let i = 0; i < 2400; i++) {
    const x = hash2d(i, 11.7) * size;
    const y = hash2d(i, 17.3) * size;
    const isBlade = i % 3 !== 0;
    if (isBlade) {
      const shade = 165 + Math.floor(hash2d(i, 23.1) * 75);
      ctx.fillStyle = `rgb(${shade - 10},${shade + 6},${shade - 16})`;
      ctx.fillRect(x, y, 1.5, 4 + (i % 4));
      bctx.fillStyle = `rgb(${155 + (i % 70)},${155 + (i % 70)},${155 + (i % 70)})`;
      bctx.fillRect(x, y, 2, 4 + (i % 4));
    } else {
      const ps = 2 + (i % 3);
      const v = 110 + (i % 90);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
      ctx.fillRect(x, y, ps, ps);
      bctx.fillStyle = `rgb(${v + 40},${v + 40},${v + 40})`;
      bctx.fillRect(x, y, ps, ps);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(28, 28);

  cachedTerrainTex = tex;
  cachedTerrainBump = bump;
  return { map: tex, bump };
}

function getWallDetailTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (cachedWallTex && cachedWallBump) return { map: cachedWallTex, bump: cachedWallBump };
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#dcd9d2';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, size, size);

  const rowH = 32;
  const brickW = 64;
  for (let y = 0; y < size; y += rowH) {
    const rowIdx = Math.floor(y / rowH);
    const offset = rowIdx % 2 === 0 ? 0 : brickW * 0.5;
    for (let x = -brickW; x < size + brickW; x += brickW) {
      const bx = x + offset;
      const tone = 202 + Math.floor(hash2d(bx * 0.1 + rowIdx, y * 0.1) * 34);
      ctx.fillStyle = `rgb(${tone},${tone - 4},${tone - 10})`;
      ctx.fillRect(bx + 2, y + 2, brickW - 4, rowH - 4);
      // Slight plaster speckle inside each block
      bctx.fillStyle = `rgb(${180 + Math.floor(hash2d(bx, y) * 50)},${180 + Math.floor(hash2d(bx, y) * 50)},${180 + Math.floor(hash2d(bx, y) * 50)})`;
      bctx.fillRect(bx + 2, y + 2, brickW - 4, rowH - 4);
    }
    // Mortar grooves
    ctx.fillStyle = 'rgba(30,41,59,0.22)';
    ctx.fillRect(0, y, size, 3);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, y, size, 3);
  }
  for (let y = 0; y < size; y += rowH) {
    const rowIdx = Math.floor(y / rowH);
    const offset = rowIdx % 2 === 0 ? 0 : brickW * 0.5;
    for (let x = offset; x < size; x += brickW) {
      ctx.fillStyle = 'rgba(30,41,59,0.18)';
      ctx.fillRect(x, y, 3, rowH);
      bctx.fillStyle = '#3c3c3c';
      bctx.fillRect(x, y, 3, rowH);
    }
  }
  // Subtle stucco weathering noise
  for (let i = 0; i < 900; i++) {
    const px = hash2d(i, 5.2) * size;
    const py = hash2d(i, 13.8) * size;
    const a = 0.04 + hash2d(i, 8.1) * 0.07;
    ctx.fillStyle = i % 2 === 0 ? `rgba(15,23,42,${a})` : `rgba(255,250,240,${a})`;
    ctx.fillRect(px, py, 2 + (i % 3), 2 + (i % 2));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  cachedWallTex = tex;
  cachedWallBump = bump;
  return { map: tex, bump };
}

export function buildIsland(variant: MapVariant = 'normal'): BuiltIsland {
  const layout = getMapLayout(variant);
  const { mapSize, radius, structures, trees, rocks, pois, groundHeightAt } = layout;
  const root = new THREE.Group();

  // 0. Dramatic Golden-Hour Tactical Sky Dome + Dual-Layer Sun Corona
  const skyGeo = new THREE.SphereGeometry(Math.max(360, mapSize * 1.45), 32, 20);
  const sunDir = new THREE.Vector3(165, 118, -185).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0a2e63) },
      midColor: { value: new THREE.Color(0x236eb8) },
      horizonColor: { value: new THREE.Color(0xd99652) },
      sunDir: { value: sunDir },
      sunColor: { value: new THREE.Color(0xf5c451) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPosition = wp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vWorldPosition;
      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = dir.y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.06, 0.24, h));
        col = mix(col, topColor, smoothstep(0.18, 0.78, h));
        float hazeBand = exp(-pow(abs(h - 0.02) * 9.0, 2.0));
        col += vec3(0.85, 0.56, 0.28) * hazeBand * 0.16;
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunAmt, 10.0) * 0.18;
        col += sunColor * pow(sunAmt, 42.0) * 0.28;
        col += vec3(1.0, 0.92, 0.7) * pow(sunAmt, 180.0) * 0.45;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  root.add(new THREE.Mesh(skyGeo, skyMat));

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(12, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  sunDisc.position.set(165, 118, -185);
  root.add(sunDisc);

  // Drifting Sunlit Layered Clouds (sculpted warm-grey without white glare)
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    roughness: 0.95,
    emissive: 0x475569,
    emissiveIntensity: 0.08,
  });
  for (let i = 0; i < 24; i++) {
    const cg = new THREE.Group();
    const ang = (i / 24) * Math.PI * 2 + (i % 3) * 0.14;
    const rad = radius * 0.52 + (i % 4) * 38;
    cg.position.set(Math.cos(ang) * rad, 56 + (i % 5) * 8, Math.sin(ang) * rad);
    const s = 0.95 + (i % 3) * 0.42;
    cg.add(new THREE.Mesh(new THREE.SphereGeometry(4.6 * s, 10, 8), cloudMat));
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(3.6 * s, 10, 8), cloudMat);
    p2.position.set(3.9 * s, -0.5 * s, 0.6 * s);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(3.1 * s, 10, 8), cloudMat);
    p3.position.set(-3.6 * s, -0.6 * s, -0.4 * s);
    const p4 = new THREE.Mesh(new THREE.SphereGeometry(2.6 * s, 10, 8), cloudMat);
    p4.position.set(0.8 * s, 1.3 * s, -0.7 * s);
    cg.add(p2, p3, p4);
    cg.scale.set(1.42, 0.52, 1.05);
    clouds.add(cg);
  }
  root.add(clouds);

  // 1. Sparkling Textured Deep Turquoise Ocean with Wave Bump Map
  const oceanMaps = getOceanTexture();
  const oceanGeo = new THREE.PlaneGeometry(mapSize * 3.1, mapSize * 3.1, 18, 18);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0785b8,
    map: oceanMaps.map,
    bumpMap: oceanMaps.bump,
    bumpScale: 0.22,
    roughness: 0.18,
    metalness: 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.16,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -0.35;
  ocean.receiveShadow = true;
  root.add(ocean);

  if (variant === 'normal') {
    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(radius - 4.2, radius + 2.0, 64),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = -0.22;
    root.add(foamRing);
  }

  // 2. Terrain Mesh (biome-colored for Normal Island OR India 28-State Map!)
  const segs = variant === 'india' ? 96 : 76;
  const terrainGeo = new THREE.PlaneGeometry(mapSize, mapSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    if (variant === 'india') {
      if (y < 0.0) {
        cTmp.setHex(0x0c4a6e); // underwater
      } else if (y < 0.45) {
        cTmp.setHex(0xf4d58d); // coastal sand
      } else if (z < -95) {
        cTmp.setHex(0xe2e8f0); // Himalayan snow peaks
      } else if (x < -42 && z > -86 && z < -28) {
        cTmp.setHex(0xeab308); // Rajasthan Thar desert gold
      } else if (Math.hypot(x - 42, z + 18) < 22) {
        cTmp.setHex(0x16a34a); // Jharkhand lush green forests!
      } else if (y > 2.4) {
        cTmp.setHex(0x7ca64e); // Deccan / hills
      } else {
        const wave = Math.sin(x * 0.12) * Math.cos(z * 0.12) * 0.04;
        cTmp.setRGB(0.28 + wave, 0.68 + wave, 0.28 + wave * 0.5);
      }
    } else {
      const dist = Math.hypot(x, z);
      if (y < 0.35 || dist > radius - 16) {
        cTmp.setHex(0xb88940); // rich golden sand (zero glare)
      } else if (dist < 15) {
        cTmp.setHex(0x625d55); // slate stone plaza
      } else if (y > 2.8) {
        cTmp.setHex(0x3a6427); // deep hillside green
      } else {
        const wave = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.04;
        cTmp.setRGB(0.16 + wave, 0.44 + wave, 0.14 + wave * 0.45);
      }
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMaps = getTerrainDetailTexture();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: terrainMaps.map,
      bumpMap: terrainMaps.bump,
      bumpScale: 0.28,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: false,
    })
  );
  terrain.receiveShadow = true;
  root.add(terrain);

  // 3. Structures
  const wallMaps = getWallDetailTexture();
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe5dfd2, roughness: 0.68 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4d2e19, roughness: 0.82 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.34, roughness: 0.12, metalness: 0.62 });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });

  structures.forEach((s) => {
    const g = new THREE.Group();
    const gy = groundHeightAt(s.x, s.z);
    g.position.set(s.x, gy - 0.15, s.z);
    g.rotation.y = s.rotY;

    const hasMasonry = s.kind === 'house' || s.kind === 'tower';
    const wallMat = new THREE.MeshStandardMaterial({
      color: s.wallColor,
      map: hasMasonry ? wallMaps.map : null,
      bumpMap: hasMasonry ? wallMaps.bump : null,
      bumpScale: hasMasonry ? 0.14 : 0,
      roughness: hasMasonry ? 0.8 : 0.68,
      metalness: s.kind === 'container' ? 0.28 : 0.04,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: s.roofColor, roughness: 0.56, metalness: 0.08 });

    if (s.kind === 'house') {
      // REAL ENTERABLE HOUSE: matches islandData.ts hollow 4-wall + doorway + stair + rooftop colliders 100%!
      const t = 0.28;
      const doorHalf = 1.15;
      const doorH = 2.5;
      const frontSegW = Math.max(0.6, s.w * 0.5 - doorHalf);
      const stairW = 1.5;
      const stairLen = s.d + 0.8;

      const plankFloorMat = new THREE.MeshStandardMaterial({ color: 0x6f4526, roughness: 0.86 });
      const roofDeckMat = new THREE.MeshStandardMaterial({ color: 0x475569, map: wallMaps.map, bumpMap: wallMaps.bump, bumpScale: 0.12, roughness: 0.82 });
      const stairMat = new THREE.MeshStandardMaterial({ color: 0x5c2f14, roughness: 0.78 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.42, roughness: 0.28, metalness: 0.55 });

      // Interior wooden floor slab
      const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.1, 0.18, s.d - 0.1), plankFloorMat);
      floorSlab.position.y = 0.09;
      floorSlab.receiveShadow = true;
      g.add(floorSlab);

      // Back wall (-Z)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, t), wallMat);
      backWall.position.set(0, s.h * 0.5, -s.d * 0.5 + t * 0.5);
      backWall.castShadow = true;
      backWall.receiveShadow = true;

      // Left wall (-X)
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(t, s.h, s.d), wallMat);
      leftWall.position.set(-s.w * 0.5 + t * 0.5, s.h * 0.5, 0);
      leftWall.castShadow = true;
      leftWall.receiveShadow = true;

      // Right wall (+X)
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(t, s.h, s.d), wallMat);
      rightWall.position.set(s.w * 0.5 - t * 0.5, s.h * 0.5, 0);
      rightWall.castShadow = true;
      rightWall.receiveShadow = true;

      // Front-left wall (+Z)
      const flWall = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, s.h, t), wallMat);
      flWall.position.set(-(doorHalf + frontSegW * 0.5), s.h * 0.5, s.d * 0.5 - t * 0.5);
      flWall.castShadow = true;
      flWall.receiveShadow = true;

      // Front-right wall (+Z)
      const frWall = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, s.h, t), wallMat);
      frWall.position.set(doorHalf + frontSegW * 0.5, s.h * 0.5, s.d * 0.5 - t * 0.5);
      frWall.castShadow = true;
      frWall.receiveShadow = true;

      // Lintel above wide open 2.3m doorway
      if (s.h > doorH) {
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorHalf * 2, s.h - doorH, t), wallMat);
        lintel.position.set(0, doorH + (s.h - doorH) * 0.5, s.d * 0.5 - t * 0.5);
        g.add(lintel);
      }

      // Warm wooden door frame trim so doorway pops visually!
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH, t + 0.08), doorMat);
      postL.position.set(-doorHalf, doorH * 0.5, s.d * 0.5 - t * 0.5);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH, t + 0.08), doorMat);
      postR.position.set(doorHalf, doorH * 0.5, s.d * 0.5 - t * 0.5);
      const header = new THREE.Mesh(new THREE.BoxGeometry(doorHalf * 2 + 0.28, 0.16, t + 0.1), doorMat);
      header.position.set(0, doorH + 0.06, s.d * 0.5 - t * 0.5);

      const awning = new THREE.Mesh(new THREE.BoxGeometry(doorHalf * 2 + 0.6, 0.18, 0.95), roofMat);
      awning.position.set(0, doorH + 0.28, s.d * 0.5 + 0.44);
      awning.rotation.x = 0.18;

      // Windows on front, side & back walls
      const winW = Math.min(1.1, frontSegW * 0.65);
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.95, t + 0.08), winMat);
      w1.position.set(-(doorHalf + frontSegW * 0.5), s.h * 0.56, s.d * 0.5 - t * 0.5);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.95, t + 0.08), winMat);
      w2.position.set(doorHalf + frontSegW * 0.5, s.h * 0.56, s.d * 0.5 - t * 0.5);
      const wBack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, t + 0.08), winMat);
      wBack.position.set(0, s.h * 0.56, -s.d * 0.5 + t * 0.5);

      // Flat walkable rooftop deck slab at y = s.h
      const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.24, 0.24, s.d + 0.24), roofDeckMat);
      roofDeck.position.y = s.h + 0.04;
      roofDeck.castShadow = true;
      roofDeck.receiveShadow = true;

      // Low parapet cover walls around rooftop edges (leaves +X / -Z stair entrance clear!)
      const pH = 0.72;
      const paraFront = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.24, pH, 0.22), trimMat);
      paraFront.position.set(0, s.h + pH * 0.5 + 0.14, s.d * 0.5 + 0.01);
      const paraBack = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.24, pH, 0.22), trimMat);
      paraBack.position.set(0, s.h + pH * 0.5 + 0.14, -s.d * 0.5 - 0.01);
      const paraLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, pH, s.d + 0.24), trimMat);
      paraLeft.position.set(-s.w * 0.5 - 0.01, s.h + pH * 0.5 + 0.14, 0);

      // Climbable stepped exterior staircase along +X rising from +Z (ground) to -Z (rooftop)!
      const stairX = s.w * 0.5 + stairW * 0.5 + 0.05;
      const stepsCount = 10;
      for (let st = 0; st < stepsCount; st++) {
        const frac = (st + 0.5) / stepsCount;
        const stepZ = stairLen * 0.5 - frac * stairLen;
        const stepH = Math.max(0.22, frac * s.h);
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stairW, stepH, stairLen / stepsCount + 0.06), stairMat);
        stepMesh.position.set(stairX, stepH * 0.5, stepZ);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        g.add(stepMesh);
      }

      // Glowing outer stair handrail for crisp visibility!
      const slopeLen = Math.hypot(stairLen, s.h);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, slopeLen), railMat);
      rail.position.set(stairX + stairW * 0.5 - 0.06, s.h * 0.5 + 0.85, 0);
      rail.rotation.x = Math.atan2(s.h, stairLen);
      const railPostBot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), railMat);
      railPostBot.position.set(stairX + stairW * 0.5 - 0.06, 0.45, stairLen * 0.48);
      const railPostTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), railMat);
      railPostTop.position.set(stairX + stairW * 0.5 - 0.06, s.h + 0.45, -stairLen * 0.48);

      // Rooftop landing bridge connecting top of stairs cleanly to rooftop deck
      const landing = new THREE.Mesh(new THREE.BoxGeometry(stairW + 0.2, 0.24, 1.45), roofDeckMat);
      landing.position.set(stairX, s.h + 0.04, -s.d * 0.5 - 0.1);
      landing.receiveShadow = true;

      g.add(
        backWall,
        leftWall,
        rightWall,
        flWall,
        frWall,
        postL,
        postR,
        header,
        awning,
        w1,
        w2,
        wBack,
        roofDeck,
        paraFront,
        paraBack,
        paraLeft,
        rail,
        railPostBot,
        railPostTop,
        landing
      );
    } else if (s.kind === 'tower') {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), wallMat);
      shaft.position.y = s.h * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      const topDeck = new THREE.Mesh(new THREE.BoxGeometry(s.w + 1.3, 0.6, s.d + 1.3), trimMat);
      topDeck.position.y = s.h;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(s.w * 0.82, 3.4, 4), roofMat);
      spire.rotation.y = Math.PI * 0.25;
      spire.position.y = s.h + 1.95;
      [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
        const cf = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
        cf.position.set(Math.sin(rot) * (s.w * 0.5 + 0.08), s.h - 1.6, Math.cos(rot) * (s.d * 0.5 + 0.08));
        cf.rotation.y = rot;
        g.add(cf);
      });
      g.add(shaft, topDeck, spire);
    } else if (s.kind === 'container') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), wallMat);
      body.position.y = s.h * 0.5;
      body.castShadow = true;
      g.add(body);
      for (let i = -3; i <= 3; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.26, s.h + 0.06, s.d + 0.16), roofMat);
        rib.position.set(i * (s.w * 0.13), s.h * 0.5, 0);
        g.add(rib);
      }
    } else if (s.kind === 'tent') {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(s.w * 0.6, s.h, 4), wallMat);
      tent.rotation.y = Math.PI * 0.25;
      tent.position.y = s.h * 0.5;
      tent.castShadow = true;
      g.add(tent);
    } else if (s.kind === 'sandbag') {
      // Stacked crouch/chest-high tactical sandbag cover wall!
      const bagMatA = new THREE.MeshStandardMaterial({ color: s.wallColor, roughness: 0.92 });
      const bagMatB = new THREE.MeshStandardMaterial({ color: s.roofColor, roughness: 0.94 });
      const cols = Math.max(3, Math.round(s.w / 0.85));
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < cols; col++) {
          const bag = new THREE.Mesh(
            new THREE.BoxGeometry(s.w / cols - 0.06, s.h / 3 - 0.03, s.d * (row === 2 ? 0.72 : 0.95)),
            (row + col) % 2 === 0 ? bagMatA : bagMatB
          );
          const stagger = row % 2 === 1 ? (s.w / cols) * 0.12 : -(s.w / cols) * 0.12;
          bag.position.set(
            -s.w * 0.5 + ((col + 0.5) * s.w) / cols + stagger * 0.5,
            (row + 0.5) * (s.h / 3),
            row % 2 === 0 ? 0.04 : -0.04
          );
          bag.castShadow = true;
          bag.receiveShadow = true;
          g.add(bag);
        }
      }
    } else {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), wallMat);
      crate.position.y = s.h * 0.5;
      crate.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.16, 0.24, s.d + 0.16), roofMat);
      cap.position.y = s.h;
      g.add(crate, cap);
    }
    root.add(g);
  });

  // Landmark 3D Monuments for India 28 States OR Flag Beacons on Normal Island
  pois.forEach((p) => {
    const gy = groundHeightAt(p.x, p.z);
    if (gy < 0.1) return;
    if (variant === 'india' && p.landmark) {
      const lm = createIndianLandmarkMesh(p);
      lm.position.set(p.x, gy - 0.1, p.z);
      root.add(lm);
      return;
    }
    if (variant === 'india') return;
    if (p.name === 'CLOCK TOWER') {
      const ct = createClockTowerPOI();
      ct.position.set(p.x, gy - 0.1, p.z);
      root.add(ct);
      return;
    }
    if (p.name === 'FACTORY') {
      const fac = createFactoryPOI();
      fac.position.set(p.x, gy - 0.1, p.z);
      root.add(fac);
      return;
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 7.5, 6), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    pole.position.set(p.x, gy + 3.75, p.z);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.12), new THREE.MeshBasicMaterial({ color: 0xff6b2b }));
    flag.position.set(p.x + 1.2, gy + 6.9, p.z);
    root.add(pole, flag);
  });

  // 4. Instanced Multi-Tier Trees
  const dummy = new THREE.Object3D();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5433, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.8, 7);
  trunkGeo.translate(0, 1.9, 0);
  const foliageLowGeo = new THREE.ConeGeometry(2.35, 3.2, 8);
  foliageLowGeo.translate(0, 3.9, 0);
  const foliageHighGeo = new THREE.ConeGeometry(1.75, 2.9, 8);
  foliageHighGeo.translate(0, 5.5, 0);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const leafLowInst = new THREE.InstancedMesh(foliageLowGeo, leafMat, trees.length);
  const leafHighInst = new THREE.InstancedMesh(foliageHighGeo, leafMat, trees.length);
  const lc = new THREE.Color();

  trees.forEach((t, i) => {
    const gy = groundHeightAt(t.x, t.z);
    dummy.position.set(t.x, gy - 0.15, t.z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    leafLowInst.setMatrixAt(i, dummy.matrix);
    leafHighInst.setMatrixAt(i, dummy.matrix);
    lc.setHSL(t.kind === 'palm' ? 0.28 + (i % 5) * 0.01 : 0.36 + (i % 4) * 0.01, 0.62, t.kind === 'palm' ? 0.44 : 0.32);
    leafLowInst.setColorAt(i, lc);
    lc.offsetHSL(0.01, 0.04, 0.08);
    leafHighInst.setColorAt(i, lc);
  });
  trunkInst.castShadow = true;
  leafLowInst.castShadow = true;
  leafHighInst.castShadow = true;
  if (leafLowInst.instanceColor) leafLowInst.instanceColor.needsUpdate = true;
  if (leafHighInst.instanceColor) leafHighInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  leafLowInst.computeBoundingSphere();
  leafHighInst.computeBoundingSphere();
  root.add(trunkInst, leafLowInst, leafHighInst);

  // 5. Instanced Rocks
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.88, flatShading: true });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
  rocks.forEach((r, i) => {
    const gy = groundHeightAt(r.x, r.z);
    dummy.position.set(r.x, gy + r.r * 0.25, r.z);
    dummy.rotation.set(i * 0.7, i * 1.3, 0);
    dummy.scale.set(r.r * 1.15, r.r * 0.72, r.r);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  });
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // 5b. Mount Vending Machines across the map!
  layout.vendingMachines.forEach((vm) => {
    const mesh = createVendingMachineMesh();
    const gy = groundHeightAt(vm.x, vm.z);
    mesh.position.set(vm.x, gy, vm.z);
    root.add(mesh);
  });

  // 6. Blue Safe Zone Wall + Next Zone Ring
  const zoneWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 78, 56, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
  );
  zoneWall.position.y = 34;
  root.add(zoneWall);

  const nextZoneRing = new THREE.Mesh(
    new THREE.RingGeometry(0.985, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  nextZoneRing.rotation.x = -Math.PI / 2;
  nextZoneRing.position.y = 2.0;
  root.add(nextZoneRing);

  // 7. Pre-render crisp Minimap Canvas WITH India 28-State labels (or Free Fire POIs)!
  const minimapBaseCanvas = document.createElement('canvas');
  minimapBaseCanvas.width = 220;
  minimapBaseCanvas.height = 220;
  const ctx = minimapBaseCanvas.getContext('2d')!;
  ctx.fillStyle = '#0e7490';
  ctx.fillRect(0, 0, 220, 220);

  const scale = 220 / mapSize;
  for (let py = 0; py < 220; py += 2) {
    for (let px = 0; px < 220; px += 2) {
      const wx = px / scale - mapSize * 0.5;
      const wz = py / scale - mapSize * 0.5;
      const gy = groundHeightAt(wx, wz);
      if (gy < -0.1) continue;
      if (variant === 'india') {
        if (wz < -95) ctx.fillStyle = '#e2e8f0';
        else if (wx < -42 && wz > -86 && wz < -28) ctx.fillStyle = '#eab308';
        else if (Math.hypot(wx - 42, wz + 18) < 22) ctx.fillStyle = '#16a34a';
        else ctx.fillStyle = gy < 0.45 ? '#eed399' : '#4ade80';
      } else {
        ctx.fillStyle = gy < 0.35 ? '#eed399' : Math.hypot(wx, wz) < 15 ? '#cfc7b6' : '#58a84a';
      }
      ctx.fillRect(px, py, 2.3, 2.3);
    }
  }

  structures.forEach((s) => {
    const mx = (s.x + mapSize * 0.5) * scale;
    const my = (s.z + mapSize * 0.5) * scale;
    ctx.fillStyle = s.kind === 'house' || s.kind === 'tower' ? '#334155' : '#64748b';
    ctx.fillRect(mx - s.w * scale * 0.5, my - s.d * scale * 0.5, Math.max(2, s.w * scale), Math.max(2, s.d * scale));
  });

  // Render crisp POI / 28 Indian State Labels + Monument Stars directly on the minimap!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  pois.forEach((p) => {
    const mx = (p.x + mapSize * 0.5) * scale;
    const my = (p.z + mapSize * 0.5) * scale;
    const isJhk = p.name === 'JHARKHAND';
    const isMumbai = p.name === 'MAHARASHTRA';
    if (p.landmark) {
      ctx.beginPath();
      ctx.arc(mx, my - 5, isJhk || isMumbai ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = isMumbai ? '#38bdf8' : '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.font = variant === 'india' ? (isJhk || isMumbai ? '900 7.5px sans-serif' : p.landmark ? '800 6.3px sans-serif' : '700 6px sans-serif') : '800 8px sans-serif';
    ctx.strokeStyle = 'rgba(15,23,42,0.92)';
    ctx.lineWidth = 2.2;
    const text = p.labelShort || p.name;
    ctx.strokeText(text, mx, my + (p.landmark ? 1.5 : 0));
    ctx.fillStyle = isJhk ? '#fef08a' : isMumbai ? '#7dd3fc' : p.landmark ? '#fde68a' : '#ffffff';
    ctx.fillText(text, mx, my + (p.landmark ? 1.5 : 0));
  });

  // Draw glowing cyan/gold Vending Machine (VM) icons on minimap!
  layout.vendingMachines.forEach((vm) => {
    const mx = (vm.x + mapSize * 0.5) * scale;
    const my = (vm.z + mapSize * 0.5) * scale;
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx - 6, my - 5, 12, 10, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 5.5px sans-serif';
    ctx.fillText('VM', mx, my + 0.5);
  });

  // 8. Festive Winter / Christmas Danger Lobby Showcase Decor (visible during lobby phase!)
  const lobbyDecor = new THREE.Group();
  const lx0 = variant === 'india' ? 42 : 0;
  const lz0 = variant === 'india' ? -18 : 10;
  const lgy = groundHeightAt(lx0, lz0);
  lobbyDecor.position.set(lx0, lgy, lz0);

  // Obsidian metallic hero pedestal + frosted ice ring + glowing gold/cyan rim (high-contrast BGMI/FF MAX stage!)
  const stageBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 6.2, 0.38, 40),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.34, metalness: 0.72 })
  );
  stageBase.position.y = -0.06;
  stageBase.receiveShadow = true;
  const snowPad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.4, 0.16, 40),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: terrainMaps.map,
      bumpMap: terrainMaps.bump,
      bumpScale: 0.08,
      roughness: 0.42,
      metalness: 0.48,
      emissive: 0x0f172a,
      emissiveIntensity: 0.25,
    })
  );
  snowPad.position.y = 0.06;
  snowPad.receiveShadow = true;
  const snowRingTrim = new THREE.Mesh(
    new THREE.RingGeometry(4.15, 5.18, 40),
    new THREE.MeshStandardMaterial({ color: 0x5c85ad, roughness: 0.72, metalness: 0.25 })
  );
  snowRingTrim.rotation.x = -Math.PI / 2;
  snowRingTrim.position.y = 0.15;
  const neonRim = new THREE.Mesh(
    new THREE.TorusGeometry(5.25, 0.12, 12, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  neonRim.rotation.x = Math.PI / 2;
  neonRim.position.y = 0.16;
  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.085, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  innerRim.rotation.x = Math.PI / 2;
  innerRim.position.y = 0.16;
  lobbyDecor.add(stageBase, snowPad, snowRingTrim, neonRim, innerRim);

  // Tall Decorated Christmas Tree (behind-left of character so camera frames it cleanly!)
  const treeGroup = new THREE.Group();
  treeGroup.position.set(-2.9, 0.1, -2.5);
  const treeTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 1.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
  );
  treeTrunk.position.y = 0.6;
  treeGroup.add(treeTrunk);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.78 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0x9bb7d4, roughness: 0.85 });
  const ornColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf97316, 0xe879f9];
  const tiers = [
    { r: 1.85, h: 1.9, y: 1.8 },
    { r: 1.45, h: 1.7, y: 2.95 },
    { r: 1.05, h: 1.5, y: 3.95 },
    { r: 0.65, h: 1.2, y: 4.8 },
  ];
  tiers.forEach((tr, ti) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tr.r, tr.h, 10), pineMat);
    cone.position.y = tr.y;
    cone.castShadow = true;
    treeGroup.add(cone);
    // Frosted snow dusting collar
    const cap = new THREE.Mesh(new THREE.ConeGeometry(tr.r * 0.65, tr.h * 0.36, 10), snowCapMat);
    cap.position.y = tr.y + tr.h * 0.3;
    treeGroup.add(cap);
    // Glowing ornaments
    const count = 6 - ti;
    for (let oi = 0; oi < count; oi++) {
      const oa = (oi / count) * Math.PI * 2 + ti * 0.6;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshBasicMaterial({ color: ornColors[(oi + ti) % ornColors.length] })
      );
      orb.position.set(Math.cos(oa) * tr.r * 0.76, tr.y - tr.h * 0.25, Math.sin(oa) * tr.r * 0.76);
      treeGroup.add(orb);
    }
  });
  const starTop = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  starTop.position.y = 5.65;
  treeGroup.add(starTop);
  lobbyDecor.add(treeGroup);

  // Festive Stacked Gift Boxes under the Christmas Tree
  const gifts = [
    { x: -1.8, z: -1.8, s: 0.68, c: 0xef4444, r: 0xfacc15 },
    { x: -3.7, z: -1.6, s: 0.56, c: 0x0284c7, r: 0xffffff },
    { x: -2.6, z: -1.1, s: 0.48, c: 0x9333ea, r: 0xfde047 },
  ];
  gifts.forEach((gf, gi) => {
    const gg = new THREE.Group();
    gg.position.set(gf.x, 0.1 + gf.s * 0.5, gf.z);
    gg.rotation.y = gi * 0.45;
    const gBox = new THREE.Mesh(new THREE.BoxGeometry(gf.s, gf.s, gf.s), new THREE.MeshStandardMaterial({ color: gf.c, roughness: 0.45 }));
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(gf.s + 0.04, gf.s + 0.04, 0.11), new THREE.MeshBasicMaterial({ color: gf.r }));
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.11, gf.s + 0.04, gf.s + 0.04), new THREE.MeshBasicMaterial({ color: gf.r }));
    gg.add(gBox, ribA, ribB);
    lobbyDecor.add(gg);
  });

  // Cute Festive Snowman (behind-right of character!)
  const snowman = new THREE.Group();
  snowman.position.set(2.85, 0.12, -2.25);
  snowman.rotation.y = -0.45;
  const smMat = new THREE.MeshStandardMaterial({ color: 0xb8cbe0, roughness: 0.78 });
  const smBot = new THREE.Mesh(new THREE.SphereGeometry(0.82, 14, 12), smMat);
  smBot.position.y = 0.72;
  smBot.castShadow = true;
  const smMid = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 12), smMat);
  smMid.position.y = 1.72;
  smMid.castShadow = true;
  const smHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), smMat);
  smHead.position.y = 2.48;
  smHead.castShadow = true;
  const carrot = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.44, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
  );
  carrot.rotation.x = Math.PI * 0.5;
  carrot.position.set(0, 2.48, 0.48);
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.09, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.8 })
  );
  scarf.rotation.x = Math.PI * 0.5;
  scarf.position.y = 2.16;
  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.07, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
  );
  hatBrim.position.y = 2.84;
  const hatTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.52, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
  );
  hatTop.position.y = 3.12;
  const hatBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.345, 0.35, 0.1, 14),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  hatBand.position.y = 2.94;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeL.position.set(-0.14, 2.58, 0.36);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeR.position.set(0.14, 2.58, 0.36);
  snowman.add(smBot, smMid, smHead, carrot, scarf, hatBrim, hatTop, hatBand, eyeL, eyeR);
  lobbyDecor.add(snowman);

  // Two glowing Candy-Cane / Holiday Lantern Poles flanking the hero
  [-4.1, 4.1].forEach((px) => {
    const poleG = new THREE.Group();
    poleG.position.set(px, 0.1, -0.4);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 3.6, 8),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );
    pole.position.y = 1.8;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.125, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    stripe.position.y = 2.2;
    const stripe2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.125, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    stripe2.position.y = 1.1;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lamp.position.y = 3.72;
    poleG.add(pole, stripe, stripe2, lamp);
    lobbyDecor.add(poleG);
  });

  // Drifting Winter Snowflake Particles around the lobby stage
  const snowCount = 170;
  const snowPositions = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 28;
    snowPositions[i * 3 + 1] = Math.random() * 14 + 0.4;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 26;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.18, transparent: true, opacity: 0.56, depthWrite: false })
  );
  lobbyDecor.add(snowPoints);
  root.add(lobbyDecor);

  return { root, ocean, clouds, zoneWall, nextZoneRing, minimapBaseCanvas, layout, lobbyDecor, snowPoints };
}

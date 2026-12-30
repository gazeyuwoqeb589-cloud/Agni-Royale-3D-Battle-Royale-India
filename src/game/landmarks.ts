import * as THREE from 'three';
import type { LandmarkKind, PoiDef } from './islandData';

function makeLabelSprite(text: string, highlight = false): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 54;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = highlight ? 'rgba(250, 204, 21, 0.94)' : 'rgba(15, 23, 42, 0.84)';
  ctx.strokeStyle = highlight ? '#0f172a' : '#facc15';
  ctx.lineWidth = 4;
  const r = 14;
  ctx.beginPath();
  ctx.moveTo(r, 6);
  ctx.lineTo(250 - r, 6);
  ctx.quadraticCurveTo(250, 6, 250, 6 + r);
  ctx.lineTo(250, 48 - r);
  ctx.quadraticCurveTo(250, 48, 250 - r, 48);
  ctx.lineTo(r, 48);
  ctx.quadraticCurveTo(6, 48, 6, 48 - r);
  ctx.lineTo(6, 6 + r);
  ctx.quadraticCurveTo(6, 6, r, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = highlight ? '#0f172a' : '#ffffff';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(11.5, 2.45, 1);
  return sprite;
}

function addBox(
  g: THREE.Group,
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number }
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color,
      roughness: opts?.roughness ?? 0.6,
      metalness: opts?.metalness ?? 0.08,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
    })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

export function createIndianLandmarkMesh(poi: PoiDef): THREE.Group {
  const g = new THREE.Group();
  const kind: LandmarkKind = poi.landmark ?? 'ranchi_tower';
  let labelHeight = 14;

  if (kind === 'gateway_mumbai') {
    // Iconic Mumbai Sky Tower (Antilia-style futuristic skyscraper) + Gateway of India arch!
    addBox(g, 9.6, 0.5, 7.6, 0x64748b, 0, 0.25, 0);

    // Tall stepped glass Mumbai Tower on the left/center
    const glassCol = 0x0ea5e9;
    addBox(g, 3.6, 6.0, 3.4, 0x334155, -2.0, 3.25, -0.4, { metalness: 0.5, roughness: 0.28 });
    addBox(g, 3.9, 0.5, 3.7, 0xf8fafc, -2.0, 6.4, -0.4);
    addBox(g, 3.2, 6.2, 3.0, 0x1e293b, -2.0, 9.6, -0.4, { metalness: 0.65, roughness: 0.2 });
    addBox(g, 3.5, 0.5, 3.3, 0x22d3ee, -2.0, 12.8, -0.4, { emissive: 0x06b6d4, emissiveIntensity: 0.55 });
    addBox(g, 2.7, 5.4, 2.5, glassCol, -2.0, 15.6, -0.4, { metalness: 0.72, roughness: 0.16, emissive: 0x0284c7, emissiveIntensity: 0.25 });
    // Helipad top + antenna spire
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.25, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    pad.position.set(-2.0, 18.45, -0.4);
    g.add(pad);
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.2, 4.8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.8 })
    );
    spire.position.set(-2.0, 20.9, -0.4);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    beacon.position.set(-2.0, 23.4, -0.4);
    g.add(spire, beacon);
    // Glowing window strips on Mumbai Tower
    for (let i = 0; i < 4; i++) {
      addBox(g, 3.7, 0.25, 0.2, 0xbae6fd, -2.0, 2.0 + i * 3.8, 1.35, { emissive: 0x38bdf8, emissiveIntensity: 0.65 });
    }

    // Gateway of India Arch right beside the Mumbai Tower
    addBox(g, 1.15, 5.2, 1.5, 0xd9a05b, 1.4, 2.85, 0.8);
    addBox(g, 1.15, 5.2, 1.5, 0xd9a05b, 4.1, 2.85, 0.8);
    addBox(g, 4.1, 1.8, 1.6, 0xe8b976, 2.75, 6.2, 0.8);
    const domeG = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xc28a45, roughness: 0.5 })
    );
    domeG.position.set(2.75, 7.1, 0.8);
    g.add(domeG);
    labelHeight = 25.8;
  } else if (kind === 'taj_mahal') {
    // White marble Taj Mahal with grand onion dome + 4 corner minarets
    addBox(g, 9.2, 1.0, 8.6, 0xf8fafc, 0, 0.5, 0, { roughness: 0.35 });
    addBox(g, 5.2, 3.8, 5.2, 0xffffff, 0, 2.9, 0, { roughness: 0.28 });
    // Arched dark doorway recesses
    addBox(g, 1.6, 2.6, 0.25, 0x334155, 0, 2.3, 2.62);
    addBox(g, 1.6, 2.6, 0.25, 0x334155, 0, 2.3, -2.62);
    // Main onion dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.05, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.08 })
    );
    dome.scale.set(1, 1.15, 1);
    dome.position.set(0, 6.2, 0);
    g.add(dome);
    const finial = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7 })
    );
    finial.position.set(0, 9.2, 0);
    g.add(finial);
    // 4 Corner Minarets
    [
      [-3.9, -3.5], [3.9, -3.5], [-3.9, 3.5], [3.9, 3.5],
    ].forEach(([mx, mz]) => {
      const min = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.45, 7.2, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
      );
      min.position.set(mx, 4.6, mz);
      min.castShadow = true;
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xffffff })
      );
      cap.position.set(mx, 8.3, mz);
      g.add(min, cap);
    });
    labelHeight = 12.6;
  } else if (kind === 'india_gate') {
    // Delhi India Gate triumphal sandstone arch
    addBox(g, 7.8, 0.5, 4.0, 0x94a3b8, 0, 0.25, 0);
    addBox(g, 1.9, 7.8, 2.2, 0xd99b52, -2.1, 4.4, 0);
    addBox(g, 1.9, 7.8, 2.2, 0xd99b52, 2.1, 4.4, 0);
    addBox(g, 6.4, 2.4, 2.3, 0xc8843b, 0, 9.3, 0);
    addBox(g, 6.9, 0.6, 2.6, 0x7c4a1d, 0, 10.7, 0);
    addBox(g, 4.4, 0.9, 1.8, 0xfacc15, 0, 11.4, 0, { metalness: 0.35 });
    labelHeight = 14.5;
  } else if (kind === 'hawa_mahal') {
    // Pink terracotta Jaipur Hawa Mahal honeycomb palace
    addBox(g, 6.8, 0.6, 4.2, 0xfecdd3, 0, 0.3, 0);
    addBox(g, 6.2, 3.0, 2.8, 0xf472b6, 0, 2.1, 0);
    addBox(g, 5.2, 2.6, 2.4, 0xe11d48, 0, 4.9, 0);
    addBox(g, 4.0, 2.2, 2.0, 0xfb7185, 0, 7.3, 0);
    addBox(g, 2.6, 1.6, 1.6, 0xfda4af, 0, 9.2, 0);
    // Glowing arched windows
    for (let r = 0; r < 3; r++) {
      for (let c = -2; c <= 2; c++) {
        addBox(g, 0.55, 0.75, 0.15, 0xfef08a, c * 1.05, 2.2 + r * 2.5, 1.45 - r * 0.2, { emissive: 0xf59e0b, emissiveIntensity: 0.45 });
      }
    }
    labelHeight = 12.6;
  } else if (kind === 'ranchi_tower') {
    // Jharkhand Ranchi Pahari Mandir + Golden Landmark Tower & Flag!
    const hill = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 6.2, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true })
    );
    hill.position.y = 1.6;
    hill.receiveShadow = true;
    g.add(hill);
    addBox(g, 4.2, 3.2, 4.2, 0xfef08a, 0, 4.8, 0);
    const shikhar = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 4.8, 4),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
    );
    shikhar.rotation.y = Math.PI * 0.25;
    shikhar.position.y = 8.8;
    g.add(shikhar);
    // Iconic tall Jharkhand Flag Pole
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 9.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7 })
    );
    pole.position.set(0, 14.5, 0);
    const tri1 = addBox(g, 3.8, 0.7, 0.12, 0xf97316, 1.9, 18.7, 0, { emissive: 0xf97316, emissiveIntensity: 0.35 });
    const tri2 = addBox(g, 3.8, 0.7, 0.12, 0xffffff, 1.9, 18.0, 0);
    const tri3 = addBox(g, 3.8, 0.7, 0.12, 0x16a34a, 1.9, 17.3, 0, { emissive: 0x16a34a, emissiveIntensity: 0.35 });
    tri1.castShadow = false;
    tri2.castShadow = false;
    tri3.castShadow = false;
    g.add(pole);
    labelHeight = 22.0;
  } else if (kind === 'statue_unity') {
    // Gujarat Statue of Unity (tall bronze silhouette statue on pedestal)
    addBox(g, 5.6, 3.4, 5.6, 0x64748b, 0, 1.7, 0);
    addBox(g, 3.8, 2.2, 3.8, 0x475569, 0, 4.5, 0);
    // Bronze Statue figure
    addBox(g, 1.4, 7.6, 1.2, 0x92400e, -0.85, 9.4, 0, { metalness: 0.65, roughness: 0.32 });
    addBox(g, 1.4, 7.6, 1.2, 0x92400e, 0.85, 9.4, 0, { metalness: 0.65, roughness: 0.32 });
    addBox(g, 3.6, 6.2, 1.9, 0xb45309, 0, 15.8, 0, { metalness: 0.7, roughness: 0.3 });
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.72, roughness: 0.28 })
    );
    head.position.set(0, 20.1, 0);
    g.add(head);
    labelHeight = 23.8;
  } else if (kind === 'howrah_bridge') {
    // Kolkata Howrah Bridge iconic steel twin arches
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.38 });
    addBox(g, 12.2, 0.9, 3.2, 0x475569, 0, 1.0, 0);
    addBox(g, 1.2, 7.2, 3.6, 0x1e293b, -4.6, 3.8, 0);
    addBox(g, 1.2, 7.2, 3.6, 0x1e293b, 4.6, 3.8, 0);
    const arch1 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.34, 8, 20, Math.PI), steelMat);
    arch1.position.set(0, 5.2, 1.4);
    const arch2 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.34, 8, 20, Math.PI), steelMat);
    arch2.position.set(0, 5.2, -1.4);
    g.add(arch1, arch2);
    for (let x = -3.2; x <= 3.2; x += 1.6) {
      addBox(g, 0.14, 6.2, 0.14, 0x94a3b8, x, 4.5, 1.4);
      addBox(g, 0.14, 6.2, 0.14, 0x94a3b8, x, 4.5, -1.4);
    }
    labelHeight = 13.0;
  } else if (kind === 'charminar') {
    // Hyderabad Charminar — 4 iconic arched corner minarets
    addBox(g, 5.4, 5.2, 5.4, 0xe7d5b8, 0, 2.6, 0);
    addBox(g, 2.2, 3.4, 5.6, 0x334155, 0, 1.7, 0);
    addBox(g, 5.6, 3.4, 2.2, 0x334155, 0, 1.7, 0);
    [
      [-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5],
    ].forEach(([mx, mz]) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.65, 10.6, 10),
        new THREE.MeshStandardMaterial({ color: 0xf1e4cc, roughness: 0.55 })
      );
      m.position.set(mx, 5.3, mz);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.35 })
      );
      bulb.position.set(mx, 10.9, mz);
      g.add(m, bulb);
    });
    labelHeight = 14.2;
  } else if (kind === 'golden_temple') {
    // Amritsar Golden Temple surrounded by glowing turquoise Sarovar
    addBox(g, 9.2, 0.35, 9.2, 0x06b6d4, 0, 0.18, 0, { roughness: 0.15, emissive: 0x0284c7, emissiveIntensity: 0.25 });
    addBox(g, 4.6, 3.6, 4.6, 0xfacc15, 0, 2.0, 0, { metalness: 0.82, roughness: 0.22, emissive: 0xd97706, emissiveIntensity: 0.25 });
    const gDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.9, roughness: 0.15, emissive: 0xf59e0b, emissiveIntensity: 0.3 })
    );
    gDome.position.set(0, 4.8, 0);
    g.add(gDome);
    labelHeight = 9.8;
  } else if (kind === 'meenakshi_gopuram') {
    // Colorful multi-tier Madurai Meenakshi Temple Gopuram
    const colors = [0x0ea5e9, 0xec4899, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7];
    colors.forEach((col, i) => {
      const s = 1 - i * 0.13;
      addBox(g, 6.2 * s, 1.85, 3.6 * s, col, 0, 1.0 + i * 1.85, 0);
    });
    addBox(g, 2.2, 1.1, 1.4, 0xfde047, 0, 12.2, 0, { metalness: 0.7 });
    labelHeight = 15.6;
  } else if (kind === 'mahabodhi') {
    // Bihar Mahabodhi Temple pyramidal spire
    addBox(g, 6.2, 2.2, 6.2, 0xe8d5b7, 0, 1.1, 0);
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 9.6, 4),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
    );
    spire.rotation.y = Math.PI * 0.25;
    spire.position.y = 7.0;
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 })
    );
    tip.position.y = 12.0;
    g.add(spire, tip);
    labelHeight = 15.0;
  } else if (kind === 'sanchi_stupa') {
    addBox(g, 7.6, 0.8, 7.6, 0xd6cfc2, 0, 0.4, 0);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
    );
    dome.position.y = 0.8;
    const cap = addBox(g, 1.2, 0.9, 1.2, 0xfacc15, 0, 4.2, 0);
    cap.castShadow = false;
    g.add(dome);
    labelHeight = 9.0;
  } else if (kind === 'vidhana_soudha') {
    addBox(g, 9.4, 4.2, 5.2, 0xf8fafc, 0, 2.1, 0);
    addBox(g, 6.2, 1.2, 4.6, 0xe2e8f0, 0, 4.8, 0);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
    );
    dome.position.y = 6.2;
    g.add(dome);
    labelHeight = 11.4;
  } else if (kind === 'assam_bridge') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5, roughness: 0.35 });
    addBox(g, 11.5, 0.8, 2.8, 0x334155, 0, 1.0, 0);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.36, 8, 20, Math.PI), steelMat);
    arch.position.set(0, 1.4, 0);
    g.add(arch);
    addBox(g, 1.1, 6.8, 2.8, 0x0f172a, -4.4, 3.4, 0);
    addBox(g, 1.1, 6.8, 2.8, 0x0f172a, 4.4, 3.4, 0);
    labelHeight = 10.6;
  } else {
    // Goa / Kerala Coastal Lighthouse
    const baseCol = kind === 'goa_lighthouse' ? 0xef4444 : 0x0284c7;
    for (let i = 0; i < 4; i++) {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1 - i * 0.14, 1.24 - i * 0.14, 2.4, 12),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? baseCol : 0xffffff, roughness: 0.4 })
      );
      cyl.position.y = 1.2 + i * 2.4;
      cyl.castShadow = true;
      g.add(cyl);
    }
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lamp.position.y = 10.4;
    g.add(lamp);
    labelHeight = 13.6;
  }

  // Add floating sky label sprite so monuments are instantly spotted!
  if (poi.landmarkLabel) {
    const sprite = makeLabelSprite(poi.landmarkLabel, poi.name === 'JHARKHAND' || poi.name === 'MAHARASHTRA');
    sprite.position.set(0, labelHeight, 0);
    g.add(sprite);
  }

  return g;
}

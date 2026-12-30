import * as THREE from 'three';

function makeClockFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Clock ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
    ctx.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51);
    ctx.stroke();
  }
  // Hands (classic 10:10 iconic pose)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(42, 42);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(94, 48);
  ctx.stroke();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(64, 64, 5.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHazardStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#1e293b';
  for (let x = -32; x < 160; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 14, 32);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Iconic Free Fire Bermuda-style CLOCK TOWER Mansion & Central Spire
export function createClockTowerPOI(): THREE.Group {
  const g = new THREE.Group();

  const creamWall = new THREE.MeshStandardMaterial({ color: 0xeed9b7, roughness: 0.78 });
  const stoneTrim = new THREE.MeshStandardMaterial({ color: 0xc2aa86, roughness: 0.85 });
  const roofRed = new THREE.MeshStandardMaterial({ color: 0xa63f2e, roughness: 0.62 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c353f, roughness: 0.42, metalness: 0.68 });
  const winGlow = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
    roughness: 0.2,
    metalness: 0.5,
  });
  const clockTex = makeClockFaceTexture();
  const clockMat = new THREE.MeshBasicMaterial({ map: clockTex });

  // Stone Courtyard Foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(19, 0.5, 16), stoneTrim);
  base.position.y = 0.25;
  base.receiveShadow = true;
  g.add(base);

  // Left & Right Grand Mansion Wings (leaving open central archway feel!)
  [-5.2, 5.2].forEach((sx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.6, 5.4, 9.2), creamWall);
    wing.position.set(sx, 3.0, -1.0);
    wing.castShadow = true;
    wing.receiveShadow = true;
    g.add(wing);

    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 9.8), roofRed);
    wingRoof.position.set(sx, 5.95, -1.0);
    wingRoof.castShadow = true;
    g.add(wingRoof);

    // Arched dark windows on wing front & back
    [-1.7, 1.7].forEach((wx) => {
      const wF = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.2), winGlow);
      wF.position.set(sx + wx, 3.7, 3.65);
      const wB = wF.clone();
      wB.position.z = -5.65;
      g.add(wF, wB);
    });

    // Twin Symmetrical Front Balconies
    const balc = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 2.2), stoneTrim);
    balc.position.set(sx, 3.6, 4.7);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.85, 0.22), ironMat);
    rail.position.set(sx, 4.15, 5.7);
    g.add(balc, rail);

    // Front Staircases up to balcony level
    for (let st = 0; st < 7; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.52), stoneTrim);
      step.position.set(sx * 0.72, 0.4 + st * 0.48, 7.6 - st * 0.48);
      step.receiveShadow = true;
      g.add(step);
    }
  });

  // Central Upper Bridge over archway
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 7.4), creamWall);
  bridge.position.set(0, 4.6, -1.0);
  bridge.castShadow = true;
  g.add(bridge);

  // Archway pillars framing iconic center passage
  [-2.1, 2.1].forEach((px) => {
    [-3.8, 1.8].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.6, 0.95), stoneTrim);
      col.position.set(px, 2.8, pz);
      col.castShadow = true;
      g.add(col);
    });
  });

  // Classic Central Wooden Double Door frame on ground side
  const crateStack1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), darkWood);
  crateStack1.position.set(-7.6, 0.9, 5.5);
  crateStack1.castShadow = true;
  const crateStack2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), darkWood);
  crateStack2.position.set(7.6, 0.9, 5.4);
  crateStack2.castShadow = true;
  g.add(crateStack1, crateStack2);

  // Towering Iconic Central Clock Tower Shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.9, 13.5, 4.9), creamWall);
  shaft.position.set(0, 9.6, -1.0);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Horizontal decorative cornices
  [8.2, 12.6, 16.3].forEach((cy) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.45, 5.55), stoneTrim);
    band.position.set(0, cy, -1.0);
    g.add(band);
  });

  // 4 Classic Glowing Clock Faces (facing N/S/E/W)
  [
    { x: 0, z: 1.52, ry: 0 },
    { x: 0, z: -3.52, ry: Math.PI },
    { x: 2.52, z: -1.0, ry: Math.PI / 2 },
    { x: -2.52, z: -1.0, ry: -Math.PI / 2 },
  ].forEach((cf) => {
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.55, 24), clockMat);
    face.position.set(cf.x, 14.3, cf.z);
    face.rotation.y = cf.ry;
    g.add(face);
  });

  // Tall Terracotta Pyramidal Clock Spire + Metal Finial
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.9, 5.6, 4), roofRed);
  spire.rotation.y = Math.PI * 0.25;
  spire.position.set(0, 19.2, -1.0);
  spire.castShadow = true;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 2.5, 8), ironMat);
  finial.position.set(0, 22.9, -1.0);
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  orb.position.set(0, 24.1, -1.0);
  g.add(spire, finial, orb);

  // Corner Side Roof Slopes for authentic Free Fire Clock Tower silhouette
  [-5.2, 5.2].forEach((sx) => {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.1, 4), roofRed);
    peak.rotation.y = Math.PI * 0.25;
    peak.scale.set(1.25, 1, 1.55);
    peak.position.set(sx, 7.1, -1.0);
    peak.castShadow = true;
    g.add(peak);
  });

  return g;
}

// Iconic Free Fire Bermuda-style FACTORY Hangar, Smokestack & Elevated Combat Roof!
export function createFactoryPOI(): THREE.Group {
  const g = new THREE.Group();

  const steelWall = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.62, metalness: 0.35 });
  const roofConcrete = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.08 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 });
  const orangeInd = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });
  const yellowBox = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });
  const blueBox = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 });
  const whiteBand = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const hazardMat = new THREE.MeshBasicMaterial({ map: makeHazardStripeTexture() });
  const glassStrip = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.75,
  });

  // Main Concrete Yard Pad
  const yard = new THREE.Mesh(new THREE.BoxGeometry(24, 0.36, 18), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }));
  yard.position.y = 0.18;
  yard.receiveShadow = true;
  g.add(yard);

  // Massive Factory Warehouse Body (Flat combat rooftop at y = 7.4!)
  const body = new THREE.Mesh(new THREE.BoxGeometry(16.5, 7.2, 11.4), steelWall);
  body.position.set(-1.5, 3.8, -0.5);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Yellow/Black Hazard Stripe Band around upper factory wall
  const stripeF = new THREE.Mesh(new THREE.BoxGeometry(16.7, 0.75, 0.18), hazardMat);
  stripeF.position.set(-1.5, 6.75, 5.22);
  const stripeB = stripeF.clone();
  stripeB.position.z = -6.22;
  g.add(stripeF, stripeB);

  // 2 Large Industrial Roll-up Hangar Doors
  [-5.2, 2.2].forEach((dx) => {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.1, 0.26), darkMetal);
    bay.position.set(dx, 2.2, 5.22);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.45, 0.4), orangeInd);
    frame.position.set(dx, 4.35, 5.28);
    g.add(bay, frame);
  });

  // Elevated Concrete Flat Rooftop Deck + Parapet Railings (famous FF Factory Fist-Fight Roof!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.48, 12.2), roofConcrete);
  roof.position.set(-1.5, 7.48, -0.5);
  roof.receiveShadow = true;
  roof.castShadow = true;
  g.add(roof);

  // Parapet Low Cover Walls around Rooftop edges
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.85, 0.4), darkMetal);
  railFront.position.set(-1.5, 8.05, 5.4);
  const railBack = railFront.clone();
  railBack.position.z = -6.4;
  const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.85, 11.4), darkMetal);
  railLeft.position.set(-10.0, 8.05, -0.5);
  const railRight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.85, 11.4), darkMetal);
  railRight.position.set(7.0, 8.05, -0.5);
  g.add(railFront, railBack, railLeft, railRight);

  // Rooftop Industrial Skylights & AC Vents (cover for roof battles!)
  [-5.2, 1.8].forEach((sx) => {
    const sky = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 2.6), glassStrip);
    sky.position.set(sx, 7.95, -1.6);
    g.add(sky);
  });
  const acBox1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 1.9), whiteBand);
  acBox1.position.set(-7.6, 8.35, 2.6);
  acBox1.castShadow = true;
  const acBox2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 1.8), orangeInd);
  acBox2.position.set(4.5, 8.28, 2.6);
  acBox2.castShadow = true;
  g.add(acBox1, acBox2);

  // Iconic Side Steel Staircase / Ramp leading straight onto the Factory Roof!
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.28, 12.2), darkMetal);
  ramp.position.set(8.4, 3.85, -0.5);
  ramp.rotation.x = Math.atan2(7.3, 9.8);
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  g.add(ramp);

  // Towering Red & White Striped Smokestack Chimney (classic FF landmark visible across the map!)
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05 - i * 0.08, 1.15 - i * 0.08, 2.45, 14),
      i % 2 === 0 ? whiteBand : orangeInd
    );
    seg.position.set(-8.8, 8.6 + i * 2.4, -4.8);
    seg.castShadow = true;
    g.add(seg);
  }
  const chimneyRim = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 8, 16), darkMetal);
  chimneyRim.rotation.x = Math.PI / 2;
  chimneyRim.position.set(-8.8, 22.0, -4.8);
  g.add(chimneyRim);

  // Yard Shipping Containers (yellow & blue) + Red Industrial Oil Barrels
  const contY = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.5, 2.5), yellowBox);
  contY.position.set(-6.5, 1.4, 7.6);
  contY.castShadow = true;
  const contB = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.5, 2.5), blueBox);
  contB.position.set(3.2, 1.4, 7.7);
  contB.castShadow = true;
  g.add(contY, contB);

  [
    [10.2, 3.5],
    [10.9, 4.3],
    [10.1, 4.8],
  ].forEach(([bx, bz]) => {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.15, 10),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.5 })
    );
    drum.position.set(bx, 0.72, bz);
    drum.castShadow = true;
    g.add(drum);
  });

  // Water Storage Tank next to smokestack
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 4.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 })
  );
  tank.position.set(-10.8, 2.3, 1.2);
  tank.castShadow = true;
  const tankTop = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.9, 16), orangeInd);
  tankTop.position.set(-10.8, 4.8, 1.2);
  g.add(tank, tankTop);

  return g;
}

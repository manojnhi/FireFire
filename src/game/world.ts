import * as THREE from 'three';
import { ASHEN_CALDERA_LANDMARKS, type BotArchetype, type WeaponId, WEAPONS } from './rules';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  vaultable: boolean;
}

export interface WorldHandles {
  colliders: ColliderBox[];
  raycastTargets: THREE.Object3D[];
  zoneBarrierMesh: THREE.Mesh;
  beaconLightMesh: THREE.Mesh;
  dispose: () => void;
}

export function groundHeightAt(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  // Central caldera terrace stays level around 0..1.2m, coastal perimeter slopes to water
  const gentleRoll =
    Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.85 +
    Math.sin((x + z) * 0.03) * 0.45;
  const ridgeBump = Math.max(0, 1 - Math.hypot(x - 52, z - 48) / 36) * 4.5;
  const quarryDrop = Math.max(0, 1 - Math.hypot(x - 56, z + 48) / 26) * -1.4;
  const centerFlatness = Math.min(1, Math.max(0, (distFromCenter - 16) / 22));
  const coastDrop = distFromCenter > 88 ? (distFromCenter - 88) * 0.28 : 0;
  return (gentleRoll + ridgeBump + quarryDrop) * centerFlatness - coastDrop;
}

function makeProceduralCanvasTexture(
  kind: 'terrain' | 'road' | 'masonry' | 'metal',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'terrain') {
    ctx.fillStyle = '#4e5d3a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i += 1) {
      const h1 = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 78.233 + 4.56) * 29431.7123) % 1;
      const x = Math.floor(h1 * 256);
      const y = Math.floor(h2 * 256);
      ctx.fillStyle = i % 4 === 0 ? '#425031' : i % 4 === 1 ? '#5c6b44' : i % 4 === 2 ? '#545143' : '#485636';
      ctx.fillRect(x, y, 3, 2);
    }
  } else if (kind === 'road') {
    ctx.fillStyle = '#47433e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i += 1) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? '#57534e' : '#3a3632';
      ctx.fillRect(x, y, 4, 2);
    }
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(124, 10, 8, 44);
    ctx.fillRect(124, 138, 8, 44);
  } else if (kind === 'masonry') {
    ctx.fillStyle = '#9b9184';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#736a5f';
    ctx.lineWidth = 2;
    for (let row = 0; row < 8; row += 1) {
      const y = row * 32;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 0 : 32;
      for (let col = 0; col < 4; col += 1) {
        ctx.beginPath();
        ctx.moveTo((col * 64 + offset) % 256, y);
        ctx.lineTo((col * 64 + offset) % 256, y + 32);
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#475569';
    for (let y = 0; y < 256; y += 32) {
      ctx.fillRect(0, y, 256, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  if (kind === 'terrain') {
    tex.repeat.set(22, 22);
  } else if (kind === 'road') {
    tex.repeat.set(1, 14);
  } else {
    tex.repeat.set(2, 2);
  }
  return tex;
}

export function buildAshenCalderaWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): WorldHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const colliders: ColliderBox[] = [];
  const raycastTargets: THREE.Object3D[] = [];
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const terrainTex = makeProceduralCanvasTexture('terrain', maxAniso);
  const roadTex = makeProceduralCanvasTexture('road', maxAniso);
  const masonryTex = makeProceduralCanvasTexture('masonry', maxAniso);
  const metalTex = makeProceduralCanvasTexture('metal', maxAniso);
  disposables.push(terrainTex, roadTex, masonryTex, metalTex);

  // 1. Displaced Island Terrain + Surrounding Sea
  const terrainGeo = new THREE.PlaneGeometry(230, 230, 56, 56);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = !isSoftwareGl;
  scene.add(terrainMesh);
  raycastTargets.push(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Coastal Volcanic Water Ring
  const waterGeo = new THREE.PlaneGeometry(420, 420);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e4f6b,
    roughness: 0.22,
    metalness: 0.2,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -1.6;
  scene.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 2. Curved Roads connecting landmarks (offset Y >= 0.03 above terrain to prevent Z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(roadMat);

  const roadSegments: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: 0, z1: -26, x2: -58, z2: 54 },
    { x1: 0, z1: -26, x2: 56, z2: -48 },
    { x1: 0, z1: -26, x2: -48, z2: -38 },
    { x1: 0, z1: -26, x2: 52, z2: 48 },
  ];
  for (const seg of roadSegments) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const roadGeo = new THREE.PlaneGeometry(5.6, len, 1, 18);
    roadGeo.rotateX(-Math.PI / 2);
    const angle = Math.atan2(dx, dz);
    const mx = (seg.x1 + seg.x2) / 2;
    const mz = (seg.z1 + seg.z2) / 2;
    const rPos = roadGeo.attributes.position;
    for (let i = 0; i < rPos.count; i += 1) {
      const lx = rPos.getX(i);
      const lz = rPos.getZ(i);
      const wx = mx + lx * Math.cos(angle) + lz * Math.sin(angle);
      const wz = mz - lx * Math.sin(angle) + lz * Math.cos(angle);
      rPos.setXYZ(i, wx, groundHeightAt(wx, wz) + 0.06, wz);
    }
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = !isSoftwareGl;
    scene.add(roadMesh);
    disposables.push(roadGeo);
  }

  // Shared Architectural Materials (calibrated roughness contrast >= 0.25)
  const concreteMat = new THREE.MeshStandardMaterial({
    map: masonryTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.05,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    map: metalTex,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.65,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.68,
    metalness: 0.18,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.72,
    metalness: 0.12,
  });
  const accentBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.2,
  });
  disposables.push(concreteMat, darkTrimMat, roofMat, crateMat, accentBeaconMat);

  // 3. Landmark 1: Composite 8-part Signal Relay Tower at (0, y, -26) — visible immediately from spawn (0, 26)!
  const relayGroup = new THREE.Group();
  const relayY = groundHeightAt(0, -26);
  relayGroup.position.set(0, relayY, -26);

  const basePad = new THREE.Mesh(new THREE.BoxGeometry(10, 0.7, 10), concreteMat);
  basePad.position.y = 0.35;
  basePad.castShadow = !isSoftwareGl;
  basePad.receiveShadow = !isSoftwareGl;
  relayGroup.add(basePad);

  const legOffsets = [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 16, 0.55), darkTrimMat);
    leg.position.set(lx * 0.75, 8.3, lz * 0.75);
    leg.rotation.z = lx > 0 ? 0.08 : -0.08;
    leg.rotation.x = lz > 0 ? -0.08 : 0.08;
    leg.castShadow = !isSoftwareGl;
    relayGroup.add(leg);
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 5.6), darkTrimMat);
  deck.position.y = 11.2;
  relayGroup.add(deck);

  const dishHub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 2.4, 12), concreteMat);
  dishHub.position.y = 12.6;
  relayGroup.add(dishHub);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 9.5, 10), darkTrimMat);
  spire.position.y = 18.2;
  relayGroup.add(spire);

  const beaconLightMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), accentBeaconMat);
  beaconLightMesh.position.y = 23.1;
  relayGroup.add(beaconLightMesh);

  scene.add(relayGroup);
  raycastTargets.push(relayGroup);
  for (const [lx, lz] of legOffsets) {
    colliders.push({
      minX: lx * 0.75 - 0.65,
      maxX: lx * 0.75 + 0.65,
      minZ: -26 + lz * 0.75 - 0.65,
      maxZ: -26 + lz * 0.75 + 0.65,
      topY: relayY + 14,
      vaultable: false,
    });
  }

  // 4. Composite Buildings (4-wall framed doorways + roof overhang + interior pillars + crates) at Landmarks
  const addLootBuilding = (bx: number, bz: number, width: number, depth: number, rotY: number) => {
    const by = groundHeightAt(bx, bz);
    const group = new THREE.Group();
    group.position.set(bx, by, bz);
    group.rotation.y = rotY;

    const wallH = 3.6;
    const wallT = 0.55;

    // Concrete foundation
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.4, depth + 0.8), concreteMat);
    floor.position.y = 0.2;
    floor.receiveShadow = !isSoftwareGl;
    group.add(floor);

    // Back wall (solid)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, wallH, wallT), concreteMat);
    backWall.position.set(0, wallH / 2 + 0.4, -depth / 2 + wallT / 2);
    backWall.castShadow = !isSoftwareGl;
    backWall.receiveShadow = !isSoftwareGl;
    group.add(backWall);

    // Side walls
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, depth), concreteMat);
    leftWall.position.set(-width / 2 + wallT / 2, wallH / 2 + 0.4, 0);
    leftWall.castShadow = !isSoftwareGl;
    group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, depth), concreteMat);
    rightWall.position.set(width / 2 - wallT / 2, wallH / 2 + 0.4, 0);
    rightWall.castShadow = !isSoftwareGl;
    group.add(rightWall);

    // Front wall split with framed doorway opening (2.6m wide)
    const segW = (width - 2.6) / 2;
    if (segW > 0.4) {
      const frontL = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, wallT), concreteMat);
      frontL.position.set(-width / 2 + segW / 2, wallH / 2 + 0.4, depth / 2 - wallT / 2);
      frontL.castShadow = !isSoftwareGl;
      group.add(frontL);

      const frontR = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, wallT), concreteMat);
      frontR.position.set(width / 2 - segW / 2, wallH / 2 + 0.4, depth / 2 - wallT / 2);
      frontR.castShadow = !isSoftwareGl;
      group.add(frontR);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, wallT + 0.1), darkTrimMat);
    lintel.position.set(0, wallH - 0.02, depth / 2 - wallT / 2);
    group.add(lintel);

    // Overhanging roof + parapet trim
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 1.1, 0.45, depth + 1.1), roofMat);
    roof.position.y = wallH + 0.62;
    roof.castShadow = !isSoftwareGl;
    group.add(roof);

    const roofUnit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.4), darkTrimMat);
    roofUnit.position.set(-width * 0.2, wallH + 1.25, -depth * 0.15);
    group.add(roofUnit);

    scene.add(group);
    raycastTargets.push(group);

    // Axis-aligned wall colliders approximated in world space (rotY = 0 or PI/2 multiples)
    const cos = Math.abs(Math.cos(rotY));
    const effW = cos > 0.5 ? width : depth;
    const effD = cos > 0.5 ? depth : width;
    // Register perimeter side walls conservatively leaving doorway entry open
    if (cos > 0.5) {
      colliders.push({
        minX: bx - effW / 2,
        maxX: bx + effW / 2,
        minZ: bz - effD / 2 - 0.15,
        maxZ: bz - effD / 2 + wallT + 0.15,
        topY: by + wallH + 0.6,
        vaultable: false,
      });
      colliders.push({
        minX: bx - effW / 2 - 0.15,
        maxX: bx - effW / 2 + wallT + 0.15,
        minZ: bz - effD / 2,
        maxZ: bz + effD / 2,
        topY: by + wallH + 0.6,
        vaultable: false,
      });
      colliders.push({
        minX: bx + effW / 2 - wallT - 0.15,
        maxX: bx + effW / 2 + 0.15,
        minZ: bz - effD / 2,
        maxZ: bz + effD / 2,
        topY: by + wallH + 0.6,
        vaultable: false,
      });
    } else {
      colliders.push({
        minX: bx - effW / 2 - 0.15,
        maxX: bx + effW / 2 + 0.15,
        minZ: bz - effD / 2,
        maxZ: bz - effD / 2 + wallT + 0.25,
        topY: by + wallH + 0.6,
        vaultable: false,
      });
      colliders.push({
        minX: bx - effW / 2 - 0.15,
        maxX: bx + effW / 2 + 0.15,
        minZ: bz + effD / 2 - wallT - 0.25,
        maxZ: bz + effD / 2,
        topY: by + wallH + 0.6,
        vaultable: false,
      });
    }
  };

  addLootBuilding(-56, 52, 9.5, 8.5, 0);
  addLootBuilding(54, -46, 9.0, 8.0, Math.PI / 2);
  addLootBuilding(-46, -36, 9.5, 8.5, 0);
  addLootBuilding(50, 46, 9.0, 8.5, 0);
  addLootBuilding(-18, -8, 7.6, 7.0, 0);
  addLootBuilding(-12, 14, 8.5, 7.5, 0.4);
  addLootBuilding(12, 14, 8.5, 7.5, -0.4);
  addLootBuilding(-16, 2, 8.0, 7.0, Math.PI / 4);
  addLootBuilding(16, 2, 8.0, 7.0, -Math.PI / 4);
  addLootBuilding(0, 36, 10.0, 9.0, 0);
  addLootBuilding(-32, 18, 9.0, 8.0, 0.5);
  addLootBuilding(32, 18, 9.0, 8.0, -0.5);

  // 5. Vaultable Low Cover Clusters (Shipping Containers & Stacked Timber Crates every ~12-18m)
  const addCoverCrate = (cx: number, cz: number, sx: number, sy: number, sz: number, vaultable: boolean) => {
    const cy = groundHeightAt(cx, cz);
    const crateGroup = new THREE.Group();
    crateGroup.position.set(cx, cy, cz);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(sx, sy, sz),
      vaultable ? crateMat : darkTrimMat,
    );
    body.position.y = sy / 2;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = !isSoftwareGl;
    crateGroup.add(body);

    const band = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.08, 0.16, sz + 0.08), darkTrimMat);
    band.position.y = sy * 0.72;
    crateGroup.add(band);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.92, 0.12, sz * 0.92), concreteMat);
    lid.position.y = sy + 0.06;
    crateGroup.add(lid);

    scene.add(crateGroup);
    raycastTargets.push(crateGroup);
    colliders.push({
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2,
      topY: cy + sy + 0.1,
      vaultable,
    });
  };

  const coverSpots: Array<[number, number, number, number, number, boolean]> = [
    [-7, 10, 2.4, 1.15, 1.4, true],
    [8, 6, 2.2, 1.1, 1.6, true],
    [-12, -20, 4.6, 2.5, 2.2, false],
    [14, -22, 4.6, 2.5, 2.2, false],
    [16, 16, 2.5, 1.15, 1.5, true],
    [-22, 24, 3.2, 1.2, 1.6, true],
    [26, -6, 2.6, 1.15, 1.6, true],
    [-32, -12, 4.4, 2.4, 2.2, false],
    [32, 24, 4.4, 2.4, 2.2, false],
    [-8, -48, 2.6, 1.15, 1.6, true],
    [20, -48, 3.2, 1.2, 1.6, true],
    [-38, 36, 2.6, 1.15, 1.6, true],
  ];
  for (const [x, z, sx, sy, sz, v] of coverSpots) {
    addCoverCrate(x, z, sx, sy, sz, v);
  }

  // 6. Instanced Trees (28 instances) & Basalt Rocks (34 instances) along hills and island rim
  const treeCount = 28;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 3.6, 7);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9, metalness: 0 });
  const foliageGeo = new THREE.ConeGeometry(2.1, 4.4, 7);
  foliageGeo.translate(0, 5.1, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f5e36, roughness: 0.82, metalness: 0 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  trunks.castShadow = !isSoftwareGl;
  foliage.castShadow = !isSoftwareGl;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let placedTrees = 0;
  for (let i = 0; i < 90 && placedTrees < treeCount; i += 1) {
    const angle = i * 2.39996;
    const rad = 28 + ((i * 19) % 54);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    // Keep clear of spawn vista corridor (0, 26 -> 0, -26) & landmarks
    if (Math.abs(tx) < 8 && tz > -32 && tz < 34) continue;
    if (ASHEN_CALDERA_LANDMARKS.some((lm) => Math.hypot(tx - lm.x, tz - lm.z) < 12)) continue;

    const ty = groundHeightAt(tx, tz);
    const sc = 0.85 + ((i % 7) * 0.05);
    dummy.position.set(tx, ty, tz);
    dummy.rotation.y = angle;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placedTrees, dummy.matrix);
    foliage.setMatrixAt(placedTrees, dummy.matrix);
    color.setHSL(0.32 + (i % 5) * 0.012, 0.38, 0.25 + (i % 4) * 0.03);
    foliage.setColorAt(placedTrees, color);
    colliders.push({
      minX: tx - 0.55,
      maxX: tx + 0.55,
      minZ: tz - 0.55,
      maxZ: tz + 0.55,
      topY: ty + 6,
      vaultable: false,
    });
    placedTrees += 1;
  }
  trunks.count = placedTrees;
  foliage.count = placedTrees;
  trunks.computeBoundingSphere();
  foliage.computeBoundingSphere();
  scene.add(trunks, foliage);
  raycastTargets.push(trunks);
  disposables.push(trunkGeo, trunkMat, foliageGeo, foliageMat);

  const rockCount = 34;
  const rockGeo = new THREE.DodecahedronGeometry(1.3, 0);
  rockGeo.translate(0, 0.75, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88, metalness: 0.06 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = !isSoftwareGl;
  let placedRocks = 0;
  for (let i = 0; i < 80 && placedRocks < rockCount; i += 1) {
    const angle = i * 1.85 + 0.6;
    const rad = 22 + ((i * 23) % 62);
    const rx = Math.cos(angle) * rad;
    const rz = Math.sin(angle) * rad;
    if (Math.abs(rx) < 9 && rz > -32 && rz < 34) continue;
    const ry = groundHeightAt(rx, rz);
    const sc = 0.85 + (i % 5) * 0.14;
    dummy.position.set(rx, ry - 0.15, rz);
    dummy.rotation.set((i % 3) * 0.2, angle, 0);
    dummy.scale.set(sc * 1.15, sc * 0.85, sc);
    dummy.updateMatrix();
    rocks.setMatrixAt(placedRocks, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x57534e : 0x44403c);
    rocks.setColorAt(placedRocks, color);
    colliders.push({
      minX: rx - 1.1 * sc,
      maxX: rx + 1.1 * sc,
      minZ: rz - 1.0 * sc,
      maxZ: rz + 1.0 * sc,
      topY: ry + 1.2 * sc,
      vaultable: sc < 1.1,
    });
    placedRocks += 1;
  }
  rocks.count = placedRocks;
  rocks.computeBoundingSphere();
  scene.add(rocks);
  raycastTargets.push(rocks);
  disposables.push(rockGeo, rockMat);

  // 7. Translucent Safe Zone Perimeter Ring Barrier
  const zoneGeo = new THREE.CylinderGeometry(1, 1, 38, 48, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0xea580c,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneBarrierMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneBarrierMesh.position.set(2, 14, -16);
  zoneBarrierMesh.scale.set(98, 1, 98);
  zoneBarrierMesh.visible = false;
  scene.add(zoneBarrierMesh);
  disposables.push(zoneGeo, zoneMat);

  return {
    colliders,
    raycastTargets,
    zoneBarrierMesh,
    beaconLightMesh,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

let cachedClothTex: THREE.CanvasTexture | null = null;
function getClothWeaveTexture(): THREE.CanvasTexture {
  if (cachedClothTex) return cachedClothTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 64, 1);
  }
  for (let x = 0; x < 64; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, 0, 1, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cachedClothTex = tex;
  return tex;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getSoftShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedShadowTex = tex;
  return tex;
}

export function createCombatantMesh(options: {
  primaryHex: string;
  accentHex: string;
  archetype?: BotArchetype;
  weaponId: WeaponId;
  isAlly?: boolean;
}): {
  group: THREE.Group;
  upperBody: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bodyMesh: THREE.Mesh;
  telegraphRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const clothTex = getClothWeaveTexture();

  const accentColor = options.isAlly ? '#38bdf8' : options.accentHex;
  const scaleFactor =
    options.archetype === 'bastion' ? 1.12 : options.archetype === 'watcher' ? 0.97 : 1.0;

  // Realistic PBR material library with calibrated roughness & metalness contrast
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.primaryHex,
    map: clothTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: options.archetype === 'bastion' ? 0x26292e : 0x353932,
    map: clothTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x242729,
    map: clothTex,
    roughness: 0.72,
    metalness: 0.1,
  });
  const accentTrimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.44,
    metalness: 0.28,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: options.archetype === 'bastion' ? 0x1f2428 : 0x2f3630,
    roughness: 0.66,
    metalness: 0.14,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99270,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.9,
    metalness: 0.02,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.46,
    metalness: 0.12,
  });
  const goggleMat = new THREE.MeshPhysicalMaterial({
    color: options.isAlly ? 0x0c4a6e : 0x18181b,
    emissive: options.isAlly ? 0x0284c7 : 0x7c2d12,
    emissiveIntensity: options.isAlly ? 0.25 : 0.08,
    roughness: 0.14,
    metalness: 0.55,
    clearcoat: 0.9,
  });
  const gunSteelMat = new THREE.MeshStandardMaterial({
    color: 0x272a30,
    roughness: 0.3,
    metalness: 0.76,
  });
  const gunAccentMat = new THREE.MeshStandardMaterial({
    color: WEAPONS[options.weaponId].colorHex,
    roughness: 0.38,
    metalness: 0.62,
  });

  // Soft radial AO contact shadow grounding beneath boots (no hard flat disc edge)
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: getSoftShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  group.add(shadowDisc);

  // Articulated Left & Right Legs (pivoted cleanly at hip sockets y = 0.88)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.105, 0.88, 0);

    // Muscular tapered thigh
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.25, 6, 12), trouserMat);
    thigh.position.set(0, -0.2, 0);
    legPivot.add(thigh);

    // Side cargo pocket / thigh holster strap
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.12), vestMat);
    pocket.position.set(side * 0.075, -0.22, 0.01);
    legPivot.add(pocket);

    if (side === 1) {
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.095), leatherMat);
      holster.position.set(0.09, -0.19, -0.02);
      legPivot.add(holster);
    }

    // Tactical Knee Pad
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), leatherMat);
    kneePad.scale.set(0.95, 1.15, 0.65);
    kneePad.position.set(0, -0.41, -0.048);
    legPivot.add(kneePad);

    // Calf / Shin
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.24, 6, 12), trouserMat);
    shin.position.set(0, -0.6, 0.01);
    legPivot.add(shin);

    // Sculpted Combat Boot (ankle cuff + rounded toe box + lugged sole flush at y=0)
    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.074, 0.15, 12), leatherMat);
    bootCuff.position.set(0, -0.75, 0.01);
    legPivot.add(bootCuff);

    const bootToe = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.13, 6, 10), leatherMat);
    bootToe.rotation.x = Math.PI / 2;
    bootToe.position.set(0, -0.822, -0.042);
    legPivot.add(bootToe);

    const lugSole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.036, 0.265), vestMat);
    lugSole.position.set(0, -0.862, -0.044);
    legPivot.add(lugSole);

    return legPivot;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  group.add(leftLeg, rightLeg);

  // Upper Body Group (pivoted at pelvis y = 0.86 for natural breathing, crouch & lean)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.86, 0);
  group.add(upperBody);

  // Pelvis & Tactical Utility Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.162, 0.16, 14), trouserMat);
  pelvis.scale.set(1.14, 1, 0.72);
  pelvis.position.y = 0.02;
  upperBody.add(pelvis);

  const utilityBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.065, 14), leatherMat);
  utilityBelt.scale.set(1.16, 1, 0.75);
  utilityBelt.position.y = 0.06;
  upperBody.add(utilityBelt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.03), gunSteelMat);
  beltBuckle.position.set(0, 0.06, -0.125);
  upperBody.add(beltBuckle);

  const rearPouch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), vestMat);
  rearPouch.position.set(0.05, 0.06, 0.13);
  upperBody.add(rearPouch);

  // Anatomical V-Tapered Torso (Broad shoulders, tapered waist)
  const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.15, 0.45, 14), shirtMat);
  bodyMesh.scale.set(1.12, 1, 0.68);
  bodyMesh.position.y = 0.31;
  upperBody.add(bodyMesh);

  // Shirt Collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.11, 0.07, 12), shirtMat);
  collar.position.set(0, 0.545, 0);
  upperBody.add(collar);

  // Kevlar Plate Carrier Vest + Shoulder Straps + Mag Pouches
  const carrierBody = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.174, 0.34, 14), vestMat);
  carrierBody.scale.set(1.06, 1, 0.76);
  carrierBody.position.set(0, 0.32, 0);
  upperBody.add(carrierBody);

  for (const side of [-1, 1] as const) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.08, 0.24), vestMat);
    strap.position.set(side * 0.11, 0.505, 0.0);
    upperBody.add(strap);

    // Front chest ammo pouch
    const chestPouch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.055), leatherMat);
    chestPouch.position.set(side * 0.075, 0.25, -0.145);
    upperBody.add(chestPouch);
  }
  const centerPouch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.055), leatherMat);
  centerPouch.position.set(0, 0.25, -0.148);
  upperBody.add(centerPouch);

  // Compact Tactical Backpack (primary visual read from 3rd-person camera!)
  const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.14), vestMat);
  packMain.position.set(0, 0.32, 0.17);
  upperBody.add(packMain);

  const packTopFlap = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.16, 5, 10), helmetMat);
  packTopFlap.rotation.z = Math.PI / 2;
  packTopFlap.position.set(0, 0.45, 0.165);
  upperBody.add(packTopFlap);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.28, 10), trouserMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.14, 0.18);
  upperBody.add(bedroll);

  // Subtle Outfit Accent Stripe & Radio Whip Antenna on pack
  const packPatch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.02), accentTrimMat);
  packPatch.position.set(0, 0.38, 0.244);
  upperBody.add(packPatch);

  const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.045), gunSteelMat);
  radioBody.position.set(-0.145, 0.41, 0.15);
  upperBody.add(radioBody);

  const radioAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.26, 6), gunSteelMat);
  radioAntenna.position.set(-0.145, 0.59, 0.155);
  radioAntenna.rotation.x = 0.14;
  upperBody.add(radioAntenna);

  // Human Neck + Head + Face + Hair + Ballistic Helmet + Comms Headset
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.066, 0.13, 12), skinMat);
  neck.position.set(0, 0.585, -0.008);
  upperBody.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, -0.015);
  upperBody.add(headGroup);

  // Cranium & sculpted jawline
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), skinMat);
  cranium.scale.set(0.86, 1.02, 0.98);
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.052, 0.105, 12), skinMat);
  jaw.scale.set(0.92, 1, 0.96);
  jaw.position.set(0, -0.068, -0.016);
  headGroup.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 6), skinMat);
  nose.rotation.x = -Math.PI / 2.2;
  nose.position.set(0, -0.015, -0.11);
  headGroup.add(nose);

  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
    ear.scale.set(0.45, 1.0, 0.75);
    ear.position.set(side * 0.096, -0.01, 0.006);
    headGroup.add(ear);

    // Tactical earcup comms protector
    const earcup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), gunSteelMat);
    earcup.rotation.z = Math.PI / 2;
    earcup.position.set(side * 0.108, -0.005, 0.004);
    headGroup.add(earcup);
  }

  // Natural dark hair at nape/sides (visible below helmet back rim)
  const hairNape = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 10), hairMat);
  hairNape.scale.set(0.85, 0.76, 0.85);
  hairNape.position.set(0, -0.015, 0.025);
  headGroup.add(hairNape);

  // Tactical Ballistic Visor / Combat Goggles across eyes
  const goggles = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.048, 14, 1, false, -0.85, 1.7), goggleMat);
  goggles.rotation.y = Math.PI;
  goggles.position.set(0, 0.014, -0.022);
  headGroup.add(goggles);

  // High-cut Tactical Ballistic Helmet Dome + NVG Mount + Accent Patch
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.123, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat,
  );
  helmetShell.scale.set(0.92, 0.96, 1.04);
  helmetShell.position.set(0, 0.014, 0.005);
  helmetShell.rotation.x = -0.08;
  headGroup.add(helmetShell);

  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.024), gunSteelMat);
  nvgMount.position.set(0, 0.056, -0.118);
  headGroup.add(nvgMount);

  const helmetPatch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.016), accentTrimMat);
  helmetPatch.position.set(0, 0.045, 0.122);
  headGroup.add(helmetPatch);

  // Left Articulated Arm (Shoulder + Rolled Sleeve + Forearm + Tactical Glove supporting foregrip)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.245, 0.46, -0.02);

  const leftDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), shirtMat);
  leftArm.add(leftDeltoid);

  const leftUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 10), shirtMat);
  leftUpper.position.set(0.02, -0.12, -0.06);
  leftUpper.rotation.x = 0.52;
  leftUpper.rotation.z = 0.24;
  leftArm.add(leftUpper);

  const leftForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.19, 6, 10), skinMat);
  leftForearm.position.set(0.13, -0.15, -0.22);
  leftForearm.rotation.x = 1.25;
  leftForearm.rotation.z = -0.58;
  leftArm.add(leftForearm);

  const leftGlove = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), leatherMat);
  leftGlove.position.set(0.22, -0.11, -0.36);
  leftArm.add(leftGlove);

  // Ally identification armband on left bicep if AI teammate
  if (options.isAlly) {
    const armband = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 10), accentTrimMat);
    armband.position.set(0.015, -0.09, -0.04);
    armband.rotation.x = 0.52;
    armband.rotation.z = 0.24;
    leftArm.add(armband);
  }
  upperBody.add(leftArm);

  // Right Articulated Arm + Multi-Part Firearm (flared slightly outward so weapon & elbow read clearly in 3rd person)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.255, 0.46, -0.02);

  const rightDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), shirtMat);
  rightArm.add(rightDeltoid);

  const rightUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 10), shirtMat);
  rightUpper.position.set(0.045, -0.12, -0.05);
  rightUpper.rotation.x = 0.48;
  rightUpper.rotation.z = 0.22;
  rightArm.add(rightUpper);

  const rightForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.18, 6, 10), skinMat);
  rightForearm.position.set(0.03, -0.15, -0.2);
  rightForearm.rotation.x = 1.38;
  rightForearm.rotation.z = -0.12;
  rightArm.add(rightForearm);

  const rightGlove = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), leatherMat);
  rightGlove.position.set(0.01, -0.11, -0.3);
  rightArm.add(rightGlove);

  // Detailed Multi-Part Weapon Assembly (Stock, Receiver, Grip, Mag, Barrel, Optic)
  const weaponSpec = WEAPONS[options.weaponId];
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0.01, -0.08, -0.35);
  weaponGroup.rotation.y = 0.08;

  const isPistol = weaponSpec.id === 'kestrel_9';
  const isSniper = weaponSpec.id === 'obsidian_sr';
  const isShotgun = weaponSpec.id === 'cinder_12';
  const receiverLen = isPistol ? 0.2 : isSniper ? 0.42 : 0.34;
  const barrelLen = isPistol ? 0.14 : isSniper ? 0.56 : isShotgun ? 0.42 : 0.36;

  // Receiver body
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.088, receiverLen), gunAccentMat);
  weaponGroup.add(receiver);

  // Pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.052), leatherMat);
  grip.position.set(0, -0.08, 0.04);
  grip.rotation.x = 0.28;
  weaponGroup.add(grip);

  if (!isPistol) {
    // Tactical shoulder stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.095, 0.22), vestMat);
    stock.position.set(0, -0.01, receiverLen / 2 + 0.1);
    weaponGroup.add(stock);

    // Box Magazine (angled forward)
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, isShotgun ? 0.08 : 0.16, 0.068),
      gunSteelMat,
    );
    mag.position.set(0, -0.1, -0.06);
    mag.rotation.x = -0.18;
    weaponGroup.add(mag);
  }

  // Barrel Shroud / Handguard + Precision Barrel
  const shroud = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.03, barrelLen * 0.58, 10),
    vestMat,
  );
  shroud.rotation.x = Math.PI / 2;
  shroud.position.set(0, 0.01, -receiverLen / 2 - barrelLen * 0.28);
  weaponGroup.add(shroud);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, barrelLen, 8),
    gunSteelMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.012, -receiverLen / 2 - barrelLen * 0.5);
  weaponGroup.add(barrel);

  // Top Red-Dot Sight or Sniper Scope
  const opticLen = isSniper ? 0.24 : 0.085;
  const opticRad = isSniper ? 0.026 : 0.019;
  const optic = new THREE.Mesh(new THREE.CylinderGeometry(opticRad, opticRad, opticLen, 10), gunSteelMat);
  optic.rotation.x = Math.PI / 2;
  optic.position.set(0, 0.066, -0.02);
  weaponGroup.add(optic);

  rightArm.add(weaponGroup);
  upperBody.add(rightArm);

  // Attack windup telegraph ring (visible when Watcher/Bastion charges heavy shot)
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.0, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  telegraphRing.visible = false;
  group.add(telegraphRing);

  group.scale.setScalar(scaleFactor);
  return { group, upperBody, leftLeg, rightLeg, leftArm, rightArm, bodyMesh, telegraphRing };
}

export function resolveHorizontalCollision(
  x: number,
  y: number,
  z: number,
  radius: number,
  colliders: ColliderBox[],
): { x: number; z: number; canVault: boolean } {
  let nx = Math.max(-92, Math.min(92, x));
  let nz = Math.max(-92, Math.min(92, z));
  let canVault = false;

  for (const c of colliders) {
    if (y >= c.topY - 0.15) continue;
    const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      if (c.vaultable && c.topY - y < 1.45) {
        canVault = true;
      }
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = radius - dist;
        nx += (dx / dist) * overlap;
        nz += (dz / dist) * overlap;
      } else {
        nx += radius;
      }
    }
  }
  return { x: nx, z: nz, canVault };
}

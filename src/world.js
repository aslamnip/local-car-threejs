import * as THREE from 'three';
import { createAsphaltMaps } from './graphics.js';

export const WORLD_SIZE = 1600;
const TERRAIN_SEGMENTS = 220;
const ROAD_RADIUS_X = 260;
const ROAD_RADIUS_Z = 200;
const ROAD_WIDTH = 16;

// Waterfall right beside the scenic coastal mountain curve (visible soon after starting)
export const WATERFALL_POS = { x: 215, z: -145 };

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    value += amp * (smoothNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.5;
  }
  return value;
}

// Ridged multifractal noise for dramatic mountain peaks
function ridgedNoise(x, z) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    const n = 1.0 - Math.abs(smoothNoise(x * freq, z * freq) * 2 - 1);
    value += n * n * amp;
    freq *= 2.1;
    amp *= 0.5;
  }
  return value;
}

export function getRoadPoint(angle) {
  const wobble = 1 + 0.14 * Math.sin(angle * 3) + 0.08 * Math.cos(angle * 2);
  const x = Math.cos(angle) * ROAD_RADIUS_X * wobble;
  const z = Math.sin(angle) * ROAD_RADIUS_Z * wobble;
  return { x, z };
}

export function getRoadInfo(x, z) {
  const angle = Math.atan2(z / ROAD_RADIUS_Z, x / ROAD_RADIUS_X);
  const { x: targetX, z: targetZ } = getRoadPoint(angle);
  const dist = Math.hypot(x - targetX, z - targetZ);

  // Scenic elevation changes along the coastal highway
  const roadElevation = Math.max(3.2, 6.0 + Math.sin(angle - 0.5) * 4.5 + Math.cos(angle * 2) * 1.8);
  return { dist, roadElevation, angle };
}

export function getTerrainHeight(x, z) {
  const { dist, roadElevation } = getRoadInfo(x, z);

  // Dramatic rolling hills + tall mountain ridges
  const baseHills = fbm(x * 0.004, z * 0.004) * 24;
  const ridges = ridgedNoise(x * 0.0032 + 12.4, z * 0.0032 - 5.1) * 58;
  let h = 2.0 + baseHills + ridges;

  // Raise a tall mountain cliff right behind the waterfall
  const wfDist = Math.hypot(x - (WATERFALL_POS.x - 16), z - (WATERFALL_POS.z - 16));
  if (wfDist < 65) {
    const t = 1 - wfDist / 65;
    h = Math.max(h, 8 + t * t * 44);
  }

  // Coastal ocean drop-off on the outer +X side
  const coastLine = 295 + Math.sin(z * 0.012) * 32;
  if (x > coastLine) {
    const t = Math.min(1, (x - coastLine) / 75);
    h = THREE.MathUtils.lerp(h, -5.5, t * t);
  }

  // Carve & lower terrain bed cleanly under the road so terrain triangles never clip the asphalt
  const halfRoad = ROAD_WIDTH * 0.5;
  if (dist < halfRoad + 5.5) {
    return roadElevation - 0.35;
  }
  if (dist < halfRoad + 26) {
    const blend = (dist - (halfRoad + 5.5)) / 20.5;
    const smooth = blend * blend * (3 - 2 * blend);
    return THREE.MathUtils.lerp(roadElevation - 0.35, h, smooth);
  }

  return h;
}

export function getDriveSurfaceHeight(x, z) {
  const { dist, roadElevation } = getRoadInfo(x, z);
  const terrainY = getTerrainHeight(x, z);
  if (dist < ROAD_WIDTH * 0.5 + 0.4) {
    return roadElevation + 0.12;
  }
  return terrainY;
}

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1e2229';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 22 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp shoulder lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(239, 0, 7, 256);

  // Dashed yellow center divider
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(125, 16, 6, 92);
  ctx.fillRect(125, 148, 6, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 195 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(80, 80);
  return tex;
}

function createWaterfallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.35)');
  grad.addColorStop(0.5, 'rgba(240, 249, 255, 0.92)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 280; i++) {
    const x = Math.random() * 124;
    const y = Math.random() * 256;
    const h = 14 + Math.random() * 42;
    const w = 1.5 + Math.random() * 3.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.random() * 0.6})`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function applyWindShader(material, windUniforms, strength = 0.25, heightScale = 1.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWindStrength;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hFactor = clamp(position.y * ${(1.0 / heightScale).toFixed(3)}, 0.0, 1.5);
      float instPhase = 0.0;
      #ifdef USE_INSTANCING
        instPhase = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.23;
      #endif
      float sway = sin(uTime * 2.2 + instPhase + position.y * 0.6) * uWindStrength * ${strength.toFixed(3)} * hFactor * hFactor;
      float swayZ = cos(uTime * 1.7 + instPhase * 1.3) * uWindStrength * ${(strength * 0.6).toFixed(3)} * hFactor * hFactor;
      transformed.x += sway;
      transformed.z += swayZ;
      `
    );
  };
}

export function createWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const obstacles = []; // { x, z, radius } for car collision

  const windUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  // 1. Dramatic Terrain Mesh with Vertex Colors
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    let r = 0.92;
    let g = 0.98;
    let b = 0.88;
    if (y < 1.6) {
      // Golden coastal sand
      r = 1.25;
      g = 1.15;
      b = 0.85;
    } else if (y > 32) {
      // High rocky mountain peaks
      r = 0.68;
      g = 0.7;
      b = 0.74;
    } else if (y > 20) {
      // Rocky hillside blend
      r = 0.78;
      g = 0.82;
      b = 0.76;
    } else {
      const n = hash2(Math.floor(x * 0.1), Math.floor(z * 0.1));
      const shade = 0.84 + n * 0.28;
      r = shade;
      g = shade * 1.06;
      b = shade * 0.88;
    }
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e38,
    map: createGroundTexture(),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, groundMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // 2. Scenic Loop Highway + Raised Concrete Curbs
  const roadSegments = 240;
  const roadPositions = [];
  const roadUvs = [];
  const roadIndices = [];

  for (let i = 0; i <= roadSegments; i++) {
    const t = i / roadSegments;
    const angle = t * Math.PI * 2;
    const { x: cx, z: cz } = getRoadPoint(angle);
    const { x: nx, z: nz } = getRoadPoint(angle + 0.01);

    const dx = nx - cx;
    const dz = nz - cz;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;

    const y = getRoadInfo(cx, cz).roadElevation + 0.12;
    const halfW = ROAD_WIDTH * 0.5;

    roadPositions.push(cx - px * halfW, y, cz - pz * halfW);
    roadPositions.push(cx + px * halfW, y, cz + pz * halfW);

    roadUvs.push(0, t * 52);
    roadUvs.push(1, t * 52);

    if (i < roadSegments) {
      const base = i * 2;
      roadIndices.push(base, base + 1, base + 2);
      roadIndices.push(base + 1, base + 3, base + 2);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const coastalMaps = createAsphaltMaps('highway');
  const roadMat = new THREE.MeshStandardMaterial({
    map: coastalMaps.map,
    normalMap: coastalMaps.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: coastalMaps.roughnessMap,
    roughness: 0.8,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  // Roadside Steel Guardrail Posts along outer edge (with collision!)
  const guardCount = 160;
  const guardPostGeo = new THREE.BoxGeometry(0.24, 0.95, 0.24);
  guardPostGeo.translate(0, 0.47, 0);
  const guardRailGeo = new THREE.BoxGeometry(0.16, 0.26, 10.6);
  guardRailGeo.translate(0, 0.78, 0);
  const guardMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.28 });

  const guardPostInst = new THREE.InstancedMesh(guardPostGeo, guardMat, guardCount);
  const guardRailInst = new THREE.InstancedMesh(guardRailGeo, guardMat, guardCount);
  guardPostInst.castShadow = true;
  guardRailInst.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < guardCount; i++) {
    const angle = (i / guardCount) * Math.PI * 2;
    const { x: cx, z: cz } = getRoadPoint(angle);
    const { x: nx, z: nz } = getRoadPoint(angle + 0.01);
    const dx = nx - cx;
    const dz = nz - cz;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;

    // Outer edge right along the highway shoulder
    const gx = cx + px * (ROAD_WIDTH * 0.5 + 0.45);
    const gz = cz + pz * (ROAD_WIDTH * 0.5 + 0.45);
    const gy = getRoadInfo(cx, cz).roadElevation + 0.12;
    const yaw = Math.atan2(dx, dz);

    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    guardPostInst.setMatrixAt(i, dummy.matrix);
    guardRailInst.setMatrixAt(i, dummy.matrix);

    obstacles.push({ x: gx, z: gz, radius: 0.9 });
  }
  worldGroup.add(guardPostInst, guardRailInst);

  // 3. Coastal Ocean Water
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c4a6e,
    roughness: 0.1,
    metalness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.9,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);

  // 4. Multi-Tier Realistic Trees with GPU Wind-Swaying Foliage + Collision
  const treeCount = 460;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.48, 3.8, 7);
  trunkGeo.translate(0, 1.9, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.95 });

  const tier1Geo = new THREE.ConeGeometry(2.8, 3.6, 8);
  tier1Geo.translate(0, 4.4, 0);
  const tier2Geo = new THREE.ConeGeometry(2.15, 3.2, 8);
  tier2Geo.translate(0, 6.2, 0);
  const tier3Geo = new THREE.ConeGeometry(1.45, 2.8, 8);
  tier3Geo.translate(0, 7.9, 0);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x2d5a27,
    roughness: 0.82,
    flatShading: true,
  });
  applyWindShader(foliageMat, windUniforms, 0.28, 8.0);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tier1Inst = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
  const tier2Inst = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
  const tier3Inst = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);

  [trunkInst, tier1Inst, tier2Inst, tier3Inst].forEach((inst) => {
    inst.castShadow = true;
    inst.receiveShadow = true;
  });

  let placedTrees = 0;
  let attempts = 0;
  while (placedTrees < treeCount && attempts < 5000) {
    attempts++;
    const x = (hash2(attempts, 1.3) - 0.5) * (WORLD_SIZE * 0.78);
    const z = (hash2(attempts, 7.9) - 0.5) * (WORLD_SIZE * 0.78);
    const { dist } = getRoadInfo(x, z);
    const y = getTerrainHeight(x, z);
    if (dist < ROAD_WIDTH * 0.5 + 6.5 || y < 1.5) continue;

    const scale = 0.8 + hash2(attempts, 3.1) * 1.05;
    dummy.position.set(x, y - 0.15, z);
    dummy.rotation.set(0, hash2(attempts, 5.7) * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    tier1Inst.setMatrixAt(placedTrees, dummy.matrix);
    tier2Inst.setMatrixAt(placedTrees, dummy.matrix);
    tier3Inst.setMatrixAt(placedTrees, dummy.matrix);

    obstacles.push({ x, z, radius: 0.75 * scale });
    placedTrees++;
  }
  [trunkInst, tier1Inst, tier2Inst, tier3Inst].forEach((inst) => {
    inst.count = placedTrees;
  });
  worldGroup.add(trunkInst, tier1Inst, tier2Inst, tier3Inst);

  // 5. Lush Swaying Grass Blades
  const grassCount = 3800;
  const bladeGeo = new THREE.ConeGeometry(0.14, 0.95, 3);
  bladeGeo.translate(0, 0.47, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4d8c3f,
    roughness: 0.85,
  });
  applyWindShader(grassMat, windUniforms, 0.24, 0.95);

  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassInst.receiveShadow = true;

  let placedGrass = 0;
  for (let i = 0; i < 14000 && placedGrass < grassCount; i++) {
    const angle = hash2(i, 11.1) * Math.PI * 2;
    const { x: rx, z: rz } = getRoadPoint(angle);
    const offsetR = ROAD_WIDTH * 0.5 + 1.5 + hash2(i, 33.7) * 55;
    const dirSign = hash2(i, 22.3) > 0.5 ? 1 : -1;
    const gx = rx + Math.cos(angle) * offsetR * dirSign;
    const gz = rz + Math.sin(angle) * offsetR * dirSign;

    const { dist } = getRoadInfo(gx, gz);
    const gy = getTerrainHeight(gx, gz);
    if (dist < ROAD_WIDTH * 0.5 + 1.0 || gy < 1.5) continue;

    const s = 0.7 + hash2(i, 44.1) * 0.9;
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, hash2(i, 55.2) * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  worldGroup.add(grassInst);

  // 6. Swaying Wildflowers
  const flowerCount = 900;
  const flowerGeo = new THREE.DodecahedronGeometry(0.18, 0);
  flowerGeo.translate(0, 0.55, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
  });
  applyWindShader(flowerMat, windUniforms, 0.22, 0.7);

  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [
    new THREE.Color(0xfacc15),
    new THREE.Color(0xf472b6),
    new THREE.Color(0xfef08a),
    new THREE.Color(0xc084fc),
    new THREE.Color(0xfb7185),
  ];

  let placedFlowers = 0;
  for (let i = 0; i < 4500 && placedFlowers < flowerCount; i++) {
    const angle = hash2(i + 900, 14.2) * Math.PI * 2;
    const { x: rx, z: rz } = getRoadPoint(angle);
    const offsetR = ROAD_WIDTH * 0.5 + 1.8 + hash2(i + 900, 39.8) * 35;
    const dirSign = hash2(i + 900, 27.4) > 0.5 ? 1 : -1;
    const fx = rx + Math.cos(angle) * offsetR * dirSign;
    const fz = rz + Math.sin(angle) * offsetR * dirSign;

    const { dist } = getRoadInfo(fx, fz);
    const fy = getTerrainHeight(fx, fz);
    if (dist < ROAD_WIDTH * 0.5 + 1.4 || fy < 1.6) continue;

    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, hash2(i, 61.3) * Math.PI, 0);
    const s = 0.7 + hash2(i, 71.9) * 0.7;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    flowerInst.setColorAt(placedFlowers, flowerPalette[placedFlowers % flowerPalette.length]);
    placedFlowers++;
  }
  flowerInst.count = placedFlowers;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  worldGroup.add(flowerInst);

  // 7. Instanced Rocks + Collision
  const rockCount = 170;
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;

  let placedRocks = 0;
  for (let i = 0; i < 1000 && placedRocks < rockCount; i++) {
    const x = (hash2(i + 500, 2.1) - 0.5) * (WORLD_SIZE * 0.75);
    const z = (hash2(i + 500, 9.4) - 0.5) * (WORLD_SIZE * 0.75);
    const { dist } = getRoadInfo(x, z);
    const y = getTerrainHeight(x, z);
    if (dist < ROAD_WIDTH * 0.5 + 4.5 || y < 0.6) continue;

    const sx = 0.7 + hash2(i, 1.1) * 1.6;
    const sy = 0.5 + hash2(i, 2.2) * 0.9;
    const sz = 0.7 + hash2(i, 3.3) * 1.6;
    dummy.position.set(x, y + sy * 0.35, z);
    dummy.rotation.set(hash2(i, 4.4), hash2(i, 5.5), 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);

    obstacles.push({ x, z, radius: Math.max(sx, sz) * 1.15 });
    placedRocks++;
  }
  rockInst.count = placedRocks;
  worldGroup.add(rockInst);

  // 8. Roadside Street Lamps + Collision
  const lampCount = 28;
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 6.2, 6);
  poleGeo.translate(0, 3.1, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);

  const bulbGeo = new THREE.SphereGeometry(0.28, 8, 8);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);

  for (let i = 0; i < lampCount; i++) {
    const angle = (i / lampCount) * Math.PI * 2;
    const { x: cx, z: cz } = getRoadPoint(angle);
    const { x: nx, z: nz } = getRoadPoint(angle + 0.01);
    const dx = nx - cx;
    const dz = nz - cz;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;

    // Inner side of road
    const lx = cx - px * (ROAD_WIDTH * 0.5 + 1.8);
    const lz = cz - pz * (ROAD_WIDTH * 0.5 + 1.8);
    const ly = getTerrainHeight(lx, lz);

    dummy.position.set(lx, ly, lz);
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, ly + 6.1, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    obstacles.push({ x: lx, z: lz, radius: 0.45 });
  }
  worldGroup.add(poleInst, bulbInst);

  // 9. Scenic Mountain Waterfall (Jharna)
  const wfGroup = new THREE.Group();
  const wfBaseY = getTerrainHeight(WATERFALL_POS.x, WATERFALL_POS.z);
  wfGroup.position.set(WATERFALL_POS.x, wfBaseY - 0.5, WATERFALL_POS.z);
  wfGroup.lookAt(WATERFALL_POS.x + 25, wfBaseY - 0.5, WATERFALL_POS.z + 25);

  const wfTex = createWaterfallTexture();
  const wfStreamMat = new THREE.MeshPhysicalMaterial({
    map: wfTex,
    color: 0xdbeafe,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const wfStream = new THREE.Mesh(new THREE.PlaneGeometry(14, 34, 8, 12), wfStreamMat);
  wfStream.position.set(0, 16, 0);
  wfStream.rotation.x = 0.24;
  wfGroup.add(wfStream);

  const poolMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.1,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.85,
  });
  const poolMesh = new THREE.Mesh(new THREE.CircleGeometry(16, 24), poolMat);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.set(0, 0.45, 5.5);
  wfGroup.add(poolMesh);

  const mistCount = 160;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = (Math.random() - 0.5) * 14;
    mistPos[i * 3 + 1] = Math.random() * 6.5;
    mistPos[i * 3 + 2] = 2 + Math.random() * 6;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    color: 0xf0f9ff,
    size: 1.6,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  wfGroup.add(mistPoints);
  worldGroup.add(wfGroup);

  function updateWorld(dt, elapsed) {
    windUniforms.uTime.value = elapsed;
    waterMesh.position.y = Math.sin(elapsed * 0.9) * 0.08;
    wfTex.offset.y -= dt * 1.55;

    const mArr = mistGeo.attributes.position.array;
    for (let i = 0; i < mistCount; i++) {
      const idx = i * 3;
      mArr[idx + 1] += dt * 1.9;
      if (mArr[idx + 1] > 6.5) {
        mArr[idx + 1] = 0.2;
        mArr[idx] = (Math.random() - 0.5) * 14;
      }
    }
    mistGeo.attributes.position.needsUpdate = true;
  }

  return {
    groundMat,
    roadMat,
    localRoadMat: roadMat,
    facadeMats: [],
    setGraphicsQuality: (quality) => { flowerInst.visible = quality !== 'low'; },
    waterMat,
    foliageMat,
    grassMat,
    flowerInst,
    bulbMat,
    windUniforms,
    obstacles,
    updateWorld,
    updateGrass: () => {},
    fuelStations: [],
  };
}

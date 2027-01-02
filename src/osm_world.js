import * as THREE from 'three';
import { createAsphaltMaps, createFacadeMaps } from './graphics.js';

// Facade materials registry so environment can light windows at night
const facadeMaterials = [];
function facadeMaterial(color, floors, roughness=0.8){
  const maps=createFacadeMaps(floors);
  const mat=new THREE.MeshStandardMaterial({color,map:maps.map,normalMap:maps.normalMap,normalScale:new THREE.Vector2(0.6,0.6),emissive:0xffb45c,emissiveMap:maps.emissiveMap,emissiveIntensity:0,roughness,envMapIntensity:0.35});
  facadeMaterials.push(mat); return mat;
}

const ORIGIN_LAT = 22.5057577;
const ORIGIN_LON = 90.3366172;
const METERS_PER_DEG_LAT = 110574;
const METERS_PER_DEG_LON = 111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

export function latLonToXZ(lat, lon) {
  const x = (lon - ORIGIN_LON) * METERS_PER_DEG_LON;
  const z = -(lat - ORIGIN_LAT) * METERS_PER_DEG_LAT;
  return { x, z };
}

function createBillboardMesh(text, accentColor = '#dc2626') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Clean White Billboard Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 384);

  // Colored top header bar & border
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 74);
  ctx.lineWidth = 10;
  ctx.strokeStyle = accentColor;
  ctx.strokeRect(5, 5, 502, 374);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ জননেতা ও এলাকার শুভেচ্ছা ★', 256, 37, 480);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "Noto Sans Bengali", "Segoe UI", sans-serif';
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 450) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const startY = 215 - ((lines.length - 1) * 46) / 2;
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 256, startY + idx * 46, 465);
  });

  const tex = new THREE.CanvasTexture(canvas);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
}

function createSignboardSprite(text, bgColor = '#0f172a', borderColor = '#fbbf24') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 100, 18);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 56, 470);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(14, 3.1, 1);
  return sprite;
}

function createRoadRibbon(points, width, yOffset, material, uvScale = 0.08) {
  if (points.length < 2) return null;

  const positions = [];
  const uvs = [];
  const indices = [];
  let accumLen = 0;

  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];

    if (i > 0) {
      accumLen += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }

    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;
    const halfW = width * 0.5;

    positions.push(curr.x - px * halfW, yOffset, curr.z - pz * halfW);
    positions.push(curr.x + px * halfW, yOffset, curr.z + pz * halfW);

    uvs.push(0, accumLen * uvScale);
    uvs.push(1, accumLen * uvScale);

    if (i < points.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

function createHighwayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f232b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 5000; i++) {
    const shade = 24 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Tar patches and cracks
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(10,12,16,${0.25 + Math.random() * 0.3})`;
    ctx.fillRect(24 + Math.random() * 200, Math.random() * 256, 14 + Math.random() * 42, 8 + Math.random() * 26);
  }
  ctx.strokeStyle = 'rgba(8,10,14,0.65)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    let cx = 30 + Math.random() * 196;
    let cy = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (Math.random() - 0.5) * 26;
      cy += 12 + Math.random() * 22;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(10, 0, 6, 256);
  ctx.fillRect(240, 0, 6, 256);

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(125, 16, 6, 92);
  ctx.fillRect(125, 148, 6, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createLocalRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3f3f46';
  ctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 2000; i++) {
    const shade = 52 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${shade},${shade},${shade + 3})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = `rgba(24,24,28,${0.2 + Math.random() * 0.3})`;
    ctx.fillRect(12 + Math.random() * 100, Math.random() * 128, 10 + Math.random() * 30, 6 + Math.random() * 18);
  }
  // Dusty dirt shoulders bleeding onto the asphalt edge
  for (let i = 0; i < 700; i++) {
    const edge = Math.random() < 0.5 ? Math.random() * 13 : 115 + Math.random() * 13;
    ctx.fillStyle = 'rgba(168,144,104,0.55)';
    ctx.fillRect(edge, Math.random() * 128, 2.4, 2.4);
  }
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.fillRect(61, 8, 5, 40);
  ctx.fillRect(61, 80, 5, 40);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(4, 0, 3, 128);
  ctx.fillRect(121, 0, 3, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function distToSegments(x, z, segments) {
  let minD = Infinity;
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const vx = s.x2 - s.x1;
    const vz = s.z2 - s.z1;
    const wx = x - s.x1;
    const wz = z - s.z1;
    const lenSq = vx * vx + vz * vz;
    let t = lenSq > 0 ? (wx * vx + wz * vz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const px = s.x1 + t * vx;
    const pz = s.z1 + t * vz;
    const d = Math.hypot(x - px, z - pz);
    if (d < minD) minD = d;
  }
  return minD;
}

// Bright blue pond with 4-sided concrete/brick embankment (চারপাশ বাঁধানো)
function buildPond(pond, pondWaterMat) {
  const group = new THREE.Group();
  group.position.set(pond.x, 0.05, pond.z);
  group.rotation.y = pond.rot || 0;

  // Grassy/soil bank border
  if (pond.triangle) {
    const triShape = new THREE.Shape();
    // Pointing South (+Z) to fit cleanly in the Bakerganj Choumatha wedge
    triShape.moveTo(-pond.w * 0.5, -pond.d * 0.45);
    triShape.lineTo(pond.w * 0.5, -pond.d * 0.45);
    triShape.lineTo(0, pond.d * 0.55);
    triShape.closePath();
    const waterGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.2, bevelEnabled: false });
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeo, pondWaterMat);
    water.position.y = 0.12;
    water.receiveShadow = true;
    group.add(water);
    return group;
  }

  const wallMat = new THREE.MeshStandardMaterial({
    color: pond.paved ? 0xcbd5e1 : 0x4d7c0f,
    roughness: 0.78,
  });
  const wallHeight = pond.paved ? 0.55 : 0.2;
  const wallThick = pond.paved ? 1.1 : 1.4;

  // 4-sided embankment walls around the pond
  const north = new THREE.Mesh(new THREE.BoxGeometry(pond.w + wallThick * 2, wallHeight, wallThick), wallMat);
  north.position.set(0, wallHeight * 0.5, -pond.d * 0.5 - wallThick * 0.5);
  const south = new THREE.Mesh(new THREE.BoxGeometry(pond.w + wallThick * 2, wallHeight, wallThick), wallMat);
  south.position.set(0, wallHeight * 0.5, pond.d * 0.5 + wallThick * 0.5);
  const west = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallHeight, pond.d), wallMat);
  west.position.set(-pond.w * 0.5 - wallThick * 0.5, wallHeight * 0.5, 0);
  const east = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallHeight, pond.d), wallMat);
  east.position.set(pond.w * 0.5 + wallThick * 0.5, wallHeight * 0.5, 0);
  [north, south, west, east].forEach((m) => {
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  });

  // Bright clear blue water
  const water = new THREE.Mesh(new THREE.BoxGeometry(pond.w, 0.22, pond.d), pondWaterMat);
  water.position.y = 0.06;
  water.receiveShadow = true;
  group.add(water);

  return group;
}

function buildPlayground(x, z, w, d, labelText = 'খেলার মাঠ', extra = {}) {
  const group = new THREE.Group();
  group.position.set(x, 0.04, z);
  const item = extra;

  // Lush mowed turf
  const turf = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.08, d),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 })
  );
  turf.receiveShadow = true;
  group.add(turf);

  // White pitch markings
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const borderTop = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 0.25), lineMat);
  borderTop.rotation.x = -Math.PI / 2;
  borderTop.position.set(0, 0.05, -d * 0.5 + 1);
  const borderBot = borderTop.clone();
  borderBot.position.z = d * 0.5 - 1;

  const borderLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.25, d - 2), lineMat);
  borderLeft.rotation.x = -Math.PI / 2;
  borderLeft.position.set(-w * 0.5 + 1, 0.05, 0);
  const borderRight = borderLeft.clone();
  borderRight.position.x = w * 0.5 - 1;

  const midLine = borderLeft.clone();
  midLine.position.x = 0;

  const centerRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.85, 24), lineMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.set(0, 0.05, 0);

  group.add(borderTop, borderBot, borderLeft, borderRight, midLine, centerRing);

  // Two 3D Goalposts (East & West ends)
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.4 });
  [-w * 0.5 + 1.2, w * 0.5 - 1.2].forEach((gx) => {
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), postMat);
    p1.position.set(gx, 1.2, -2.2);
    const p2 = p1.clone();
    p2.position.z = 2.2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 8), postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(gx, 2.4, 0);
    group.add(p1, p2, bar);
  });

  if (item.helipad) {
    const padRing = new THREE.Mesh(new THREE.RingGeometry(4.5, 5.2, 24), lineMat);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(0, 0.06, 0);
    const hLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 4.4), lineMat);
    hLeft.rotation.x = -Math.PI / 2;
    hLeft.position.set(-1.5, 0.06, 0);
    const hRight = hLeft.clone();
    hRight.position.x = 1.5;
    const hBar = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.9), lineMat);
    hBar.rotation.x = -Math.PI / 2;
    hBar.position.set(0, 0.06, 0);
    group.add(padRing, hLeft, hRight, hBar);
  }

  const sign = createSignboardSprite(labelText, '#14532d', '#86efac');
  sign.position.set(0, 6.2, 0);
  group.add(sign);

  return group;
}

// Compound Boundary Wall with Drive-In Entrance Gate (for Schools & Madrasa)
function buildCompoundWall(cx, cz, w, d, gateSide, obstacles, opts = {}) {
  const group = new THREE.Group();
  group.userData.cx = cx;
  group.userData.cz = cz;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
  const h = 2.1;
  const thick = 0.5;
  const gateWidth = 9.0;

  function addWallSeg(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.5) return;
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const isHoriz = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? len : thick, h, isHoriz ? thick : len),
      wallMat
    );
    mesh.position.set(mx, h * 0.5, mz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Collision points along wall segment
    const steps = Math.max(2, Math.ceil(len / 4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      obstacles.push({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, radius: 0.9 });
    }
  }

  function addGatePillars(gx, gz, verticalSide) {
    const offset = gateWidth * 0.5;
    [-offset, offset].forEach((o) => {
      const px = verticalSide ? gx : gx + o;
      const pz = verticalSide ? gz + o : gz;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), pillarMat);
      p.position.set(px, 1.6, pz);
      p.castShadow = true;
      group.add(p);
      obstacles.push({ x: px, z: pz, radius: 0.7 });
    });
  }

  const left = cx - w * 0.5;
  const right = cx + w * 0.5;
  const top = cz - d * 0.5;
  const bottom = cz + d * 0.5;

  // North wall
  if (gateSide === 'north') {
    addWallSeg(left, top, cx - gateWidth * 0.5, top);
    addWallSeg(cx + gateWidth * 0.5, top, right, top);
    addGatePillars(cx, top, false);
  } else {
    addWallSeg(left, top, right, top);
  }

  // South wall
  if (gateSide === 'south') {
    addWallSeg(left, bottom, cx - gateWidth * 0.5, bottom);
    addWallSeg(cx + gateWidth * 0.5, bottom, right, bottom);
    addGatePillars(cx, bottom, false);
  } else {
    addWallSeg(left, bottom, right, bottom);
  }

  // West wall
  if (gateSide === 'west') {
    addWallSeg(left, top, left, cz - gateWidth * 0.5);
    addWallSeg(left, cz + gateWidth * 0.5, left, bottom);
    addGatePillars(left, cz, true);
  } else {
    addWallSeg(left, top, left, bottom);
  }

  // East wall
  if (gateSide === 'east') {
    addWallSeg(right, top, right, cz - gateWidth * 0.5);
    addWallSeg(right, cz + gateWidth * 0.5, right, bottom);
    addGatePillars(right, cz, true);
  } else {
    addWallSeg(right, top, right, bottom);
  }

  // Bangladesh flag at the gate mouth (schools/colleges/madrasas)
  if (opts.flag) {
    const gatePos = {
      north: { x: cx + gateWidth * 0.5 + 1.6, z: top - 1.2 },
      south: { x: cx + gateWidth * 0.5 + 1.6, z: bottom + 1.2 },
      west: { x: left - 1.2, z: cz + gateWidth * 0.5 + 1.6 },
      east: { x: right + 1.2, z: cz + gateWidth * 0.5 + 1.6 },
    }[gateSide];
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 7.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.35 })
    );
    pole.position.set(gatePos.x, 3.75, gatePos.z);
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.6, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x006a4e, roughness: 0.7 })
    );
    cloth.position.set(gatePos.x + 1.3, 6.6, gatePos.z);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 18),
      new THREE.MeshBasicMaterial({ color: 0xf42a41, side: THREE.DoubleSide })
    );
    disc.position.set(gatePos.x + 1.18, 6.6, gatePos.z + 0.06);
    group.add(pole, cloth, disc);
    obstacles.push({ x: gatePos.x, z: gatePos.z, radius: 0.5 });
  }

  return group;
}

function buildSimpleHouse(x, z, opts, obstacles) {
  const {
    w = 7.5,
    d = 6.2,
    floors = 1,
    wallColor = 0xe2e8f0,
    roofColor = 0x991b1b,
    rotY = 0,
    hut = false,
    label = '',
    signBg = '#1e293b',
    signBorder = '#94a3b8',
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const hw = hut ? 5.2 : w;
  const hd = hut ? 4.4 : d;
  const h = hut ? 2.5 : floors === 2 ? 6.8 : 3.6;
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(hw, h, hd),
    hut
      ? new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 })
      : facadeMaterial(wallColor, floors, 0.78)
  );
  wall.position.y = h * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(hw, hd) * (hut ? 0.8 : 0.74), hut ? 2.3 : 1.8, 4),
    new THREE.MeshStandardMaterial({ color: hut ? 0x78350f : roofColor, roughness: hut ? 0.95 : 0.65, metalness: hut ? 0.02 : 0.2 })
  );
  roof.position.y = h + (hut ? 1.15 : 0.9);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);

  if (label) {
    const sign = createSignboardSprite(label, signBg, signBorder);
    sign.position.set(0, h + 3.6, 0);
    group.add(sign);
  }

  obstacles.push({ x, z, radius: Math.max(w, d) * 0.55 });
  return group;
}

function buildLandmarkStructure(item, obstacles) {
  const group = new THREE.Group();
  group.position.set(item.x, 0, item.z);

  if (item.type === 'school') {
    const isThreeStory = item.floors === 3;
    const isTwoStory = item.floors === 2;
    const width = isThreeStory ? 28 : isTwoStory ? 24 : 20;
    const height = isThreeStory ? 11.4 : isTwoStory ? 7.6 : 6.2;
    const wallColor = item.wallColor || (item.whitePink ? 0xfdf2f8 : isThreeStory ? 0xf472b6 : 0xfef3c7);

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 10.5),
      facadeMaterial(wallColor, isThreeStory || isTwoStory ? 2 : 1, 0.72)
    );
    wall.position.set(0, height * 0.5, -5);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    if (isThreeStory || isTwoStory) {
      const floorCount = isThreeStory ? 3 : 2;
      const ledgeColor = item.wallColor === 0xfacc15 ? 0x854d0e : item.wallColor === 0xdc2626 ? 0xfef2f2 : item.whitePink ? 0xf472b6 : 0xfdf2f8;
      const ledgeMat = new THREE.MeshStandardMaterial({ color: ledgeColor, roughness: 0.6 });
      const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.4 });
      for (let f = 0; f < floorCount; f++) {
        const floorY = 1.9 + f * 3.6;
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.35, 11.1), ledgeMat);
        ledge.position.set(0, f * 3.6 + 0.18, -5);
        group.add(ledge);

        for (let w = -8; w <= 8; w += 4) {
          const winFront = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.15), winMat);
          winFront.position.set(w, floorY, 0.28);
          const winBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.15), winMat);
          winBack.position.set(w, floorY, -10.28);
          group.add(winFront, winBack);
        }
      }
    }

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.2, 0.7, 11.6),
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.55 })
    );
    roof.position.set(0, height + 0.35, -5);
    group.add(roof);

    const sign = createSignboardSprite(item.label, isThreeStory ? '#831843' : '#1e3a8a', '#fbcfe8');
    sign.position.set(0, height + 3.6, -5);
    group.add(sign);

    // Campus playground (single boundary+gate+flag built centrally from campusSpecs)
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 12),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.92 })
    );
    field.rotation.x = -Math.PI / 2;
    field.position.set(-5, 0.04, 7.5);
    group.add(field);

    obstacles.push({ x: item.x, z: item.z - 5, radius: width * 0.48 });
  } else if (item.type === 'mosque') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(13, 5.8, 13),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    wall.position.y = 2.9;
    wall.castShadow = true;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.9, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: item.domeColor || 0x15803d, roughness: 0.35, metalness: 0.25 })
    );
    dome.position.y = 5.8;
    const minaret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.85, 12.5, 10),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
    );
    minaret.position.set(5.5, 6.25, 5.5);
    minaret.castShadow = true;
    group.add(wall, dome, minaret);

    const sign = createSignboardSprite(item.label, item.signBg || '#064e3b', '#34d399');
    sign.position.set(0, 12.2, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 8.2 });
  } else if (item.type === 'madrasa') {
    const isRealMadrasa = !/কোচিং|MTW|পল্লী বিদ্যুৎ/.test(item.label || '');
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(16, 4.8, 8.5),
      new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.75 })
    );
    wall.position.set(0, 2.4, isRealMadrasa ? -4 : 0);
    wall.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(17, 0.5, 9.5),
      new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.6 })
    );
    roof.position.set(0, 5.0, isRealMadrasa ? -4 : 0);
    group.add(wall, roof);

    const sign = createSignboardSprite(item.label, '#065f46', '#a7f3d0');
    sign.position.set(0, 8.2, isRealMadrasa ? -4 : 0);
    group.add(sign);

    if (isRealMadrasa) {
      const field = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 10),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.92 })
      );
      field.rotation.x = -Math.PI / 2;
      field.position.set(-4, 0.04, 6.5);
      group.add(field);
    }

    obstacles.push({ x: item.x, z: item.z - (isRealMadrasa ? 4 : 0), radius: 8.5 });
  } else if (item.type === 'church') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(14, 6.5, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
    );
    wall.position.y = 3.25;
    wall.castShadow = true;
    wall.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(11, 4.5, 4),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 })
    );
    roof.position.y = 8.75;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 1.45);
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 13, 4.5),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })
    );
    tower.position.set(0, 6.5, -11);
    tower.castShadow = true;
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.35 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 0.35), crossMat);
    crossV.position.set(0, 14.6, -11);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 0.35), crossMat);
    crossH.position.set(0, 15.0, -11);
    group.add(wall, roof, tower, crossV, crossH);
    const sign = createSignboardSprite(item.label, '#7c2d12', '#fed7aa');
    sign.position.set(0, 12.5, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 10 });
  } else if (item.type === 'temple') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(12, 5.5, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.7 })
    );
    wall.position.y = 2.75;
    wall.castShadow = true;
    wall.receiveShadow = true;
    const shikhara = new THREE.Mesh(
      new THREE.ConeGeometry(4.6, 8.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 })
    );
    shikhara.position.y = 9.7;
    shikhara.castShadow = true;
    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.35 })
    );
    finial.position.y = 14.3;
    group.add(wall, shikhara, finial);
    const sign = createSignboardSprite(item.label, '#7c2d12', '#ffedd5');
    sign.position.set(0, 11.5, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 8.5 });
  } else if (item.type === 'banyan') {
    // Large banyan (বটগাছ): thick trunk, hanging aerial roots, wide canopy.
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.95 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 5.2, 9), trunkMat);
    trunk.position.y = 2.6;
    trunk.castShadow = true;
    group.add(trunk);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.6, 5), trunkMat);
      root.position.set(Math.cos(a) * 2.7, 1.8, Math.sin(a) * 2.7);
      group.add(root);
    }
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.92 });
    [[0, 7.4, 0, 5.6], [3.4, 6.4, 1.2, 3.8], [-3.4, 6.5, -1.0, 3.9], [0.8, 6.2, 3.4, 3.5], [-1.0, 6.3, -3.4, 3.6]].forEach(([cx, cy, cz, r]) => {
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), leafMat);
      canopy.position.set(cx, cy, cz);
      canopy.scale.y = 0.62;
      canopy.castShadow = true;
      group.add(canopy);
    });
    obstacles.push({ x: item.x, z: item.z, radius: 1.7 });
  } else if (item.type === 'hut') {
    // কুঁড়েঘর: mud/bamboo walls, thatch-style pyramid roof, sign on top.
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 2.9, 5.0),
      new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.95 })
    );
    wall.position.y = 1.45;
    wall.castShadow = true;
    wall.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.0, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: 0x8a6a35, roughness: 0.98 })
    );
    roof.position.y = 4.2;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.82);
    roof.castShadow = true;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.0, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.9 })
    );
    door.position.set(0, 1.0, 2.56);
    group.add(wall, roof, door);
    const sign = createSignboardSprite(item.label, '#365314', '#d9f99d');
    sign.position.set(0, 7.4, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 4.2 });
  } else if (item.type === 'shop') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(11, 3.8, 7),
      facadeMaterial(0xf5c98a, 1, 0.85)
    );
    wall.position.y = 1.9;
    wall.castShadow = true;
    const tinRoof = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.35, 8.2),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.45, roughness: 0.5 })
    );
    tinRoof.position.y = 4.0;
    tinRoof.rotation.x = 0.08;
    group.add(wall, tinRoof);

    const sign = createSignboardSprite(item.label, '#7f1d1d', '#fca5a5');
    sign.position.set(0, 6.8, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 6.2 });
  } else if (item.type === 'gate') {
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 });
    const span = 11.0;
    const rotY = item.rotationY || 0;
    group.rotation.y = rotY;

    [-span * 0.5, span * 0.5].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), pillarMat);
      pillar.position.set(px, 3.2, 0);
      pillar.castShadow = true;
      group.add(pillar);
      const wx = item.x + px * Math.cos(rotY);
      const wz = item.z - px * Math.sin(rotY);
      obstacles.push({ x: wx, z: wz, radius: 0.85 });
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.8, 1.5, 1.3), trimMat);
    beam.position.set(0, 6.4, 0);
    beam.castShadow = true;
    group.add(beam);

    const sign = createSignboardSprite(item.label, '#0f766e', '#fef08a');
    sign.position.set(0, 9.2, 0);
    group.add(sign);
  } else if (item.type === 'roadsign') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 5.2, 8), poleMat);
    pole.position.set(0, 2.6, 0);
    group.add(pole);

    const sign = createSignboardSprite(item.label, '#065f46', '#6ee7b7');
    sign.position.set(0, 6.2, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 0.5 });
  } else if (item.type === 'union') {
    // 2-story Maroon Varpasha Union Porishod building on a large compound
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(24, 7.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.7 }) // Maroon
    );
    wall.position.y = 3.8;
    wall.castShadow = true;
    wall.receiveShadow = true;

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(24.6, 0.35, 12.6),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.55 })
    );
    trim.position.y = 3.8;

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(25, 0.6, 13),
      new THREE.MeshStandardMaterial({ color: 0x4c0519, roughness: 0.6 })
    );
    roof.position.y = 7.9;
    group.add(wall, trim, roof);

    const sign = createSignboardSprite(item.label, '#881337', '#fecdd3');
    sign.position.set(0, 11.4, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 13.0 });
  } else if (item.type === 'hospital') {
    // White Hospital / Clinic with Red Cross emblem
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(item.w || 24, 7.6, item.d || 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    wall.position.y = 3.8;
    wall.castShadow = true;
    wall.receiveShadow = true;

    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 });
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 0.25), redMat);
    crossH.position.set(0, 5.8, (item.d || 12) * 0.5 + 0.15);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.8, 0.25), redMat);
    crossV.position.set(0, 5.8, (item.d || 12) * 0.5 + 0.15);
    group.add(wall, crossH, crossV);

    const sign = createSignboardSprite(item.label, '#991b1b', '#fecaca');
    sign.position.set(0, 11.2, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: Math.max(item.w || 24, item.d || 12) * 0.52 });
  } else if (item.type === 'minar') {
    // White Central Shaheed Minar Monument
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })
    );
    base.position.y = 0.4;
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 20),
      new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide })
    );
    sunDisc.position.set(0, 3.8, -0.5);
    [-2.4, 0, 2.4].forEach((px, idx) => {
      const h = idx === 1 ? 6.5 : 4.8;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, h, 0.45), whiteMat);
      col.position.set(px, h * 0.5 + 0.6, 0);
      group.add(col);
    });
    group.add(base, sunDisc);
    const sign = createSignboardSprite(item.label, '#1e293b', '#f8fafc');
    sign.position.set(0, 9.2, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 5.5 });
  } else if (item.type === 'bridge') {
    const rotY = item.rotationY || 0;
    group.rotation.y = rotY;
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });

    if (item.smallBridge) {
      // Small rural culvert/bridge: subtle concrete deck + spaced parapet pillars on both sides (NO canal)
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(15.2, 0.24, 15),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 })
      );
      deck.position.set(0, 0.12, 0);
      deck.receiveShadow = true;
      group.add(deck);

      [-7.8, 7.8].forEach((rx) => {
        [-5.2, 0, 5.2].forEach((rz) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 2.4), railMat);
          post.position.set(rx, 0.65, rz);
          post.castShadow = true;
          group.add(post);
        });
      });
    } else {
      const canal = new THREE.Mesh(
        new THREE.BoxGeometry(110, 0.08, 22),
        new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.1, clearcoat: 0.9 })
      );
      canal.position.set(0, 0.04, 0);
      group.add(canal);

      [-8.5, 8.5].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 46), railMat);
        rail.position.set(rx, 0.7, 0);
        rail.castShadow = true;
        group.add(rail);
      });
    }

    const sign = createSignboardSprite(item.label, '#0369a1', '#e0f2fe');
    sign.position.set(0, 5.8, 0);
    group.add(sign);
  } else if (item.type === 'fuel') {
    // Realistic Petrol Pump / Filling Station (Canopy, 4 Pillars, Fuel Dispensers, Office)
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.3 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 10), canopyMat);
    canopy.position.set(0, 5.2, 0);
    canopy.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.35, 10.2), trimMat);
    band.position.set(0, 5.2, 0);
    group.add(canopy, band);

    [
      [-6.5, -3.6],
      [6.5, -3.6],
      [-6.5, 3.6],
      [6.5, 3.6],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.0, 10), pillarMat);
      p.position.set(px, 2.5, pz);
      p.castShadow = true;
      group.add(p);
    });

    // Two Fuel Pump Dispensers
    [-2.8, 2.8].forEach((fx) => {
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.9, 0.7),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      );
      pump.position.set(fx, 0.95, 0);
      group.add(pump);
    });

    // Station Office behind canopy
    const office = new THREE.Mesh(
      new THREE.BoxGeometry(10, 3.6, 5.5),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
    );
    office.position.set(0, 1.8, -8.5);
    office.castShadow = true;
    group.add(office);

    const sign = createSignboardSprite(item.label, '#1e3a8a', '#facc15');
    sign.position.set(0, 8.4, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z - 8.5, radius: 5.5 });
  } else if (item.type === 'fire') {
    // 2-story Red Fire Service & Civil Defense Station
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(20, 7.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 })
    );
    wall.position.y = 3.8;
    wall.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(21, 0.6, 13),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 })
    );
    roof.position.y = 7.9;
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
    [-4.5, 4.5].forEach((dx) => {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.8, 0.25), doorMat);
      bay.position.set(dx, 1.9, 6.1);
      group.add(bay);
    });
    group.add(wall, roof);
    const sign = createSignboardSprite(item.label, '#7f1d1d', '#fef08a');
    sign.position.set(0, 11.2, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 11 });
  } else if (item.type === 'supermarket') {
    // Long 2-story Bakerganj Pouro Super Market (Image 3 style)
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(14, 7.4, 42),
      facadeMaterial(0xfef3c7, 2, 0.72)
    );
    wall.position.y = 3.7;
    wall.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.45, 42.5),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 })
    );
    band.position.y = 3.8;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.6, 43),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 })
    );
    roof.position.y = 7.7;
    group.add(wall, band, roof);
    const sign = createSignboardSprite(item.label, '#1e3a8a', '#93c5fd');
    sign.position.set(0, 11.0, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 18 });
  } else if (item.type === 'banner') {
    // Tall White Highway Billboard matching the user's sample image (9.5m x 6.8m white board high on steel poles)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    [-2.8, 2.8].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.0, 8), steelMat);
      pole.position.set(px, 3.5, 0);
      pole.castShadow = true;
      group.add(pole);
    });

    const boardMat = createBillboardMesh(item.label, item.bg || '#dc2626');
    const boardBackMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(9.6, 6.8, 0.35), [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      boardMat,
      boardMat,
    ]);
    board.position.set(0, 9.8, 0);
    board.castShadow = true;
    if (item.rotY) group.rotation.y = item.rotY;
    group.add(board);
    obstacles.push({ x: item.x, z: item.z, radius: 1.5 });
  } else if (item.type === 'park') {
    // Sikder Dream Park (সিকদার ড্রিম পার্ক) in the open field west of Aslam Sikder's house road
    // Centered at world (-115, -515); item anchor at (-115, -515)
    const cx = 0;
    const cz = 0;

    // 1) Entrance Arch Gate spanning the approach road at world (-52, -518) => local (63, 0, -3)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(63, 0, -3);
    gateGroup.rotation.y = Math.atan2(-73 - -27.7, -515 - -520.6);
    const gatePillarMat = new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.45 });
    const gateGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    [-5.2, 5.2].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5.6, 10), gatePillarMat);
      pillar.position.set(px, 2.8, 0);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), gateGoldMat);
      cap.position.set(px, 5.8, 0);
      gateGroup.add(pillar, cap);
      obstacles.push({
        x: item.x + 63 + px * Math.cos(gateGroup.rotation.y),
        z: item.z - 3 - px * Math.sin(gateGroup.rotation.y),
        radius: 0.9,
      });
    });
    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.9, 1.0), gateGoldMat);
    archBeam.position.set(0, 5.4, 0);
    gateGroup.add(archBeam);
    const gateSign = createSignboardSprite('সিকদার ড্রিম পার্ক • Sikder Dream Park', '#831843', '#fbcfe8');
    gateSign.position.set(0, 7.2, 0);
    gateGroup.add(gateSign);
    group.add(gateGroup);

    // 2) Lush Central Park Lawn inside the drivable oval loop
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(30, 32),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.88 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(cx, 0.04, cz);
    lawn.receiveShadow = true;
    group.add(lawn);

    // 3) Glowing Dream Fountain in the heart of the park
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const waterGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.2,
    });
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.55, 10, 28), marbleMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.set(cx, 0.45, cz);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(8.0, 8.0, 0.45, 28), waterGlowMat);
    poolWater.position.set(cx, 0.25, cz);
    const midPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 2.4, 14), marbleMat);
    midPedestal.position.set(cx, 1.2, cz);
    const upperBasin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.4, 0.65, 18), marbleMat);
    upperBasin.position.set(cx, 2.4, cz);
    const sprayMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.78,
    });
    const sprayCone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.6, 16, 1, true), sprayMat);
    sprayCone.rotation.x = Math.PI;
    sprayCone.position.set(cx, 4.5, cz);
    group.add(outerRim, poolWater, midPedestal, upperBasin, sprayCone);
    obstacles.push({ x: item.x + cx, z: item.z + cz, radius: 8.8 });

    const parkSign = createSignboardSprite(item.label, '#9d174d', '#fde047');
    parkSign.position.set(cx, 8.6, cz);
    group.add(parkSign);

    // 4) Dreamy Flower Ring, Benches & Warm Lamp Posts around the central lawn
    const flowerColors = [0xf472b6, 0xfacc15, 0xc084fc, 0x38bdf8, 0xffffff];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.4,
    });
    const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const fx = cx + Math.cos(ang) * 14.5;
      const fz = cz + Math.sin(ang) * 14.5;
      const flowerPatch = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.5 })
      );
      flowerPatch.position.set(fx, 0.55, fz);
      group.add(flowerPatch);

      if (i % 2 === 0) {
        // Warm Park Lamp Post along inner loop border
        const lx = cx + Math.cos(ang) * 26;
        const lz = cz + Math.sin(ang) * 22;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 4.4, 8), poleMat);
        post.position.set(lx, 2.2, lz);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), lampMat);
        globe.position.set(lx, 4.55, lz);
        group.add(post, globe);
      }

      if (i % 4 === 1) {
        // Park Bench facing the fountain
        const bx = cx + Math.cos(ang) * 18;
        const bz = cz + Math.sin(ang) * 16;
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.9), benchWoodMat);
        bench.position.set(bx, 0.45, bz);
        bench.rotation.y = -ang + Math.PI / 2;
        group.add(bench);
      }
    }

    // 5) Outer Dream Park Blossom & Palm Trees (clear of the 42x36 drivable oval loop!)
    const trunkMatPark = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const blossomColors = [0xf472b6, 0xe879f9, 0x22c55e, 0xfb7185];
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.12;
      const tx = cx + Math.cos(ang) * 52;
      const tz = cz + Math.sin(ang) * 45;
      // Leave entrance corridor open on the east side toward the main Sikdar Bari road
      if (tx > 36 && Math.abs(tz) < 14) continue;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 4.0, 7), trunkMatPark);
      trunk.position.set(tx, 2.0, tz);
      trunk.castShadow = true;
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.5, 1),
        new THREE.MeshStandardMaterial({
          color: blossomColors[i % blossomColors.length],
          roughness: 0.72,
          flatShading: true,
        })
      );
      canopy.position.set(tx, 5.2, tz);
      canopy.castShadow = true;
      group.add(trunk, canopy);
      obstacles.push({ x: item.x + tx, z: item.z + tz, radius: 1.4 });
    }
  }

  return group;
}


// ---- Visual upgrade: procedural textures (no external assets) ----
function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createGroundTexture() {
  const rand = seededRand(1234567);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);
  // Soft mottled patches (multiplied by season ground colour)
  for (let i = 0; i < 900; i++) {
    const g = 205 + Math.floor(rand() * 50);
    ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 8 + rand() * 42, 6 + rand() * 26, rand() * 3.14, 0, 6.29);
    ctx.fill();
  }
  // Fine grass speckle
  for (let i = 0; i < 26000; i++) {
    const g = 165 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(rand() * 512, rand() * 512, 1.6, 2.6);
  }
  // Dry earth flecks
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = 'rgba(190,190,190,0.5)';
    ctx.fillRect(rand() * 512, rand() * 512, 2.2, 1.6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(360, 360);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFacadeTexture(floors = 2) {
  const rand = seededRand(987654);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, 256, 256);
  // Plaster noise + horizontal floor band
  for (let i = 0; i < 5000; i++) {
    const v = 225 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  ctx.fillStyle = 'rgba(148,120,90,0.55)';
  ctx.fillRect(0, 246, 256, 10);
  if (floors >= 2) {
    ctx.fillStyle = 'rgba(120,90,70,0.35)';
    ctx.fillRect(0, 118, 256, 5);
  }
  // Windows with frames and slight glass gradient
  for (const wx of [28, 104, 180]) {
    for (const wy of floors >= 2 ? [26, 142] : [92]) {
      ctx.fillStyle = '#7c5a3a';
      ctx.fillRect(wx - 3, wy - 3, 54, 72);
      const grad = ctx.createLinearGradient(wx, wy, wx + 48, wy + 66);
      grad.addColorStop(0, '#9fc6dd');
      grad.addColorStop(0.5, '#3d5a6e');
      grad.addColorStop(1, '#22384a');
      ctx.fillStyle = grad;
      ctx.fillRect(wx, wy, 48, 66);
      ctx.fillStyle = '#7c5a3a';
      ctx.fillRect(wx + 22, wy, 4, 66);
      ctx.fillRect(wx, wy + 31, 48, 4);
    }
  }
  if (floors < 2) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(104, 150, 48, 96);
    ctx.fillStyle = '#54382a';
    ctx.fillRect(110, 158, 36, 82);
    ctx.fillStyle = '#d9c27a';
    ctx.beginPath(); ctx.arc(140, 202, 4, 0, 6.29); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTinRoofTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, 0, 2, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + 3, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}



// Bark: vertical fissures/streaks on brown, tiled around trunks
function createBarkTexture() {
  const rand = seededRand(424242);
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b4a30'; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 90; i++) {
    const x = rand() * 128;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(46,30,18,0.75)' : 'rgba(146,110,74,0.7)';
    ctx.lineWidth = 1 + rand() * 3.2;
    ctx.beginPath(); ctx.moveTo(x, -6);
    let cx = x;
    for (let y = 0; y <= 256; y += 32) { cx += (rand() - 0.5) * 7; ctx.lineTo(cx, y); }
    ctx.stroke();
  }
  for (let i = 0; i < 2600; i++) {
    const v = 60 + Math.floor(rand() * 80);
    ctx.fillStyle = `rgba(${v},${v * 0.72 | 0},${v * 0.45 | 0},0.55)`;
    ctx.fillRect(rand() * 128, rand() * 256, 1.8, 3.2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Leaf-cluster alpha texture: pale green (instance tint multiplies it) with
// small transparent gaps so canopies read as foliage, not solid blobs.
function createLeafTexture() {
  const rand = seededRand(777123);
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const g = 165 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgba(${g * 0.62 | 0},${g},${g * 0.5 | 0},0.96)`;
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 3 + rand() * 7, 2 + rand() * 4.5, rand() * 3.14, 0, 6.29);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft radial blob (fake contact shadow under trees)
function createBlobTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10,26,12,0.62)');
  grad.addColorStop(0.62, 'rgba(10,26,12,0.34)');
  grad.addColorStop(1, 'rgba(10,26,12,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Painted bazaar board (mesh texture, Bangla text)
function createBoardTexture(text, bg = '#b91c1c', fg = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
  ctx.lineWidth = 8; ctx.strokeStyle = '#facc15'; ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 82, 470);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// Cheap water ripple normal map (procedural, tileable sine heightfield).
// Animated by scrolling its offset in updateWorld: moving specular/normal
// shimmer + envMap sky reflection, no reflection render target (Low-safe).
function createWaterNormalTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(S, S);
  const height = (x, y) => {
    const u = (x / S) * Math.PI * 2;
    const v = (y / S) * Math.PI * 2;
    return Math.sin(u * 3 + Math.sin(v * 2) * 1.4)
      + Math.sin(v * 4 + Math.sin(u * 3) * 1.1) * 0.7
      + Math.sin((u + v) * 6) * 0.35;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = height((x + 1) % S, y) - height((x - 1 + S) % S, y);
      const dy = height(x, (y + 1) % S) - height(x, (y - 1 + S) % S);
      const inv = 1 / Math.hypot(dx * 0.55, dy * 0.55, 1);
      const i = (y * S + x) * 4;
      img.data[i] = (-dx * 0.55 * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (-dy * 0.55 * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

// Green junction direction board: place name on top, destination lines
// (with computed arrows) below. Mesh texture, Bangla text.
function createDirectionSignTexture(place, lines) {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#065f46'; ctx.fillRect(0, 0, 640, 320);
  ctx.lineWidth = 10; ctx.strokeStyle = '#ffffff'; ctx.strokeRect(8, 8, 624, 304);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 46px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(place, 320, 52, 590);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "Noto Sans Bengali", "Segoe UI", sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, 320, 142 + i * 82, 590));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// Single grass-blade alpha texture for near-player cross planes
function createBladeTexture() {
  const rand = seededRand(31337);
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const bx = 8 + rand() * 112;
    const tipX = bx + (rand() - 0.5) * 34;
    const tipY = 4 + rand() * 44;
    const g = 120 + Math.floor(rand() * 110);
    ctx.fillStyle = `rgba(${g * 0.55 | 0},${g},${g * 0.42 | 0},0.98)`;
    ctx.beginPath();
    ctx.moveTo(bx - 2.6, 128); ctx.lineTo(bx + 2.6, 128); ctx.lineTo(tipX, tipY);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// One grass tuft = tapered solid blades with vertex-colour gradient
function createGrassTuftGeometry() {
  const rand = seededRand(13579);
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const baseCol = [0.55, 0.72, 0.42];
  const tipCol = [1.05, 1.2, 0.72];
  let v = 0;
  for (let b = 0; b < 11; b++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 0.34;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const h = 0.55 + rand() * 0.55;
    const lean = 0.12 + rand() * 0.3;
    const lx = Math.cos(a) * lean;
    const lz = Math.sin(a) * lean;
    const px = -Math.sin(a) * 0.055;
    const pz = Math.cos(a) * 0.055;
    positions.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + lx, h, bz + lz);
    for (let n = 0; n < 3; n++) normals.push(0, 1, 0);
    colors.push(...baseCol, ...baseCol, ...tipCol);
    indices.push(v, v + 1, v + 2);
    v += 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

// Minimal geometry merge (position/normal/uv, indexed) — avoids an addons import
function mergeGeometriesSimple(geos) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let offset = 0;
  geos.forEach((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const pos = ng.getAttribute('position');
    const nor = ng.getAttribute('normal');
    const uv = ng.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      indices.push(offset + i);
    }
    offset += pos.count;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export async function createOsmWorld(scene) {
  const res = await fetch('./src/osm_data.json');
  const osm = await res.json();

  const nodeMap = new Map();
  osm.elements.forEach((el) => {
    if (el.type === 'node') {
      nodeMap.set(el.id, latLonToXZ(el.lat, el.lon));
    }
  });

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const obstacles = [];
  // Chunk/radius loading registry: detail objects toggled by distance to car
  const chunkDetailMeshes = []; // InstancedMeshes to split into spatial chunks
  const chunkGroups = []; // positioned groups (landmarks/houses/walls/ponds)
  const windUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  const terrainSize = 12000;
  const groundGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a38,
    map: createGroundTexture(),
    roughness: 0.94,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  worldGroup.add(groundMesh);

  const highwayMaps = createAsphaltMaps('highway');
  const roadMat = new THREE.MeshStandardMaterial({
    map: highwayMaps.map,
    normalMap: highwayMaps.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: highwayMaps.roughnessMap,
    roughness: 0.8,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });
  const localMaps = createAsphaltMaps('local');
  const localRoadMat = new THREE.MeshStandardMaterial({
    map: localMaps.map,
    normalMap: localMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: localMaps.roughnessMap,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.7,
  });
  // Cheap sky reflection: low roughness + moderate metalness + high
  // envMapIntensity (High has the PMREM sky env; Low has none, so metalness
  // stays moderate and the sky-blue colour + sun specular carry it there).
  // Scrolling ripple normal map (updateWorld) gives the moving shimmer.
  const waterNormalTex = createWaterNormalTexture();
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f7fb8, // sky-reflection blue (season tint applied by environment)
    roughness: 0.06,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.9,
    specularIntensity: 1.2,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    transparent: true,
    opacity: 0.94,
  });
  // Dedicated vibrant sky-blue material for village ponds (same shimmer)
  const pondWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38b6e8,
    roughness: 0.05,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.6,
    specularIntensity: 1.2,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    transparent: true,
    opacity: 0.94,
  });

  const roadSegments = [];
  const trunkPaths = [];
  const riverSegments = [];
  const minimapRoads = [];
  const minimapRivers = [];
  const osmBuildings = [];

  // Lebukhali Nagar boundary rect: non-trunk OSM roads are clipped to it so
  // they terminate cleanly at the wall instead of running into/through it.
  // The only way in is the straight Entrance Avenue (added below, z=3620).
  const NAGAR_RECT = { minX: -690, maxX: 90, minZ: 3240, maxZ: 4140 };
  const clipSegmentToRect = (a, b) => {
    let t0 = 0;
    let t1 = 1;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const p = [-dx, dx, -dz, dz];
    const q = [a.x - NAGAR_RECT.minX, NAGAR_RECT.maxX - a.x, a.z - NAGAR_RECT.minZ, NAGAR_RECT.maxZ - a.z];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) {
        if (q[i] < 0) return null;
      } else {
        const r = q[i] / p[i];
        if (p[i] < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
        if (t0 > t1) return null;
      }
    }
    return [
      { x: a.x + dx * t0, z: a.z + dz * t0 },
      { x: a.x + dx * t1, z: a.z + dz * t1 },
    ];
  };
  const clipRoadToNagar = (pts) => {
    const inside = (pt) =>
      pt.x >= NAGAR_RECT.minX && pt.x <= NAGAR_RECT.maxX && pt.z >= NAGAR_RECT.minZ && pt.z <= NAGAR_RECT.maxZ;
    if (!pts.some(inside) || pts.every(inside)) return [pts];
    const paths = [];
    let current = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const seg = clipSegmentToRect(pts[i], pts[i + 1]);
      if (!seg) {
        current = null;
        continue;
      }
      if (current && Math.hypot(current[current.length - 1].x - seg[0].x, current[current.length - 1].z - seg[0].z) < 0.01) {
        current.push(seg[1]);
      } else {
        current = [seg[0], seg[1]];
        paths.push(current);
      }
    }
    return paths.filter((path) => path.length >= 2);
  };

  osm.elements.forEach((el) => {
    if (el.type !== 'way' || !el.nodes || el.nodes.length < 2) return;
    const pts = el.nodes.map((id) => nodeMap.get(id)).filter(Boolean);
    if (pts.length < 2) return;

    if (el.tags?.highway) {
      // Skip duplicate west carriageway of Payra Bridge
      if (el.id === 996664159 || el.id === 996664161) return;
      // Diagonal Cantonment Road + the short west stub off the highway are
      // replaced by the straight Entrance Avenue at z=3620 (first-plan layout);
      // rendering them would create a second, ungated way into the Nagar.
      if (el.id === 996664148 || el.id === 1555104754) return;
      // Skip small paths/service roads inside the Payra River water span (keep Payra Bridge 280432694!)
      if (el.id !== 280432694 && el.id !== 996664163) {
        const inPayraRiver = pts.some(
          (p) => (p.x > 95 && p.x < 2200 && p.z > 3785 && p.z < 4950) || (p.x > -800 && p.x < 2200 && p.z > 4155 && p.z < 4950)
        );
        if (inPayraRiver) return;
      }
      const isTrunk = el.tags.highway === 'trunk' || el.tags.highway === 'primary';
      const width = el.id === 280432694 ? 20 : isTrunk ? 14 : 7.5;
      const yOff = isTrunk ? 0.14 : 0.1;
      const mat = isTrunk ? roadMat : localRoadMat;
      const roadPaths = isTrunk ? [pts] : clipRoadToNagar(pts);
      roadPaths.forEach((path) => {
        const mesh = createRoadRibbon(path, width, yOff, mat, isTrunk ? 0.06 : 0.1);
        if (mesh) worldGroup.add(mesh);
        for (let i = 0; i < path.length - 1; i++) {
          roadSegments.push({ x1: path[i].x, z1: path[i].z, x2: path[i + 1].x, z2: path[i + 1].z, hw: width / 2 });
        }
        minimapRoads.push({ pts: path, isTrunk });
      });
      if (isTrunk) trunkPaths.push(pts);
    } else if (el.tags?.waterway) {
      const mesh = createRoadRibbon(pts, 75, 0.06, waterMat, 0.04);
      if (mesh) worldGroup.add(mesh);
      for (let i = 0; i < pts.length - 1; i++) {
        riverSegments.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z });
      }
      minimapRivers.push(pts);
    } else if (el.tags?.building) {
      let cx = 0;
      let cz = 0;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      pts.forEach((p) => {
        cx += p.x;
        cz += p.z;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      });
      cx /= pts.length;
      cz /= pts.length;
      const w = THREE.MathUtils.clamp(maxX - minX, 5, 18);
      const d = THREE.MathUtils.clamp(maxZ - minZ, 5, 16);
      osmBuildings.push({ x: cx, z: cz, w, d });
    }
  });

  // Extra local roads:
  // 1) Noya Sikdar Bari small loop road
  // 2) Connecting road Noya Sikdar Bari -> Sikdar Bari Mosque -> Sikdar Bari Govt School
  // 3) Small loop road behind Mosque for আতাকাঠি (বড়) সিকদার বাড়ি
  // 4) Road heading East from (-38.1, -454.3) past আসলাম সিকদার এর বাড়ি
  const extraLocalRoads = [
    [
      { x: 82.2, z: -209.3 },
      { x: 118, z: -204 },
      { x: 124, z: -234 },
      { x: 84, z: -238 },
      { x: 82.2, z: -209.3 },
    ],
    [
      { x: 82.2, z: -209.3 },
      { x: 20, z: -222 },
      { x: -55, z: -242 },
      { x: -67.3, z: -332.1 },
    ],
    [
      { x: -59, z: -258 },
      { x: -102, z: -254 },
      { x: -146, z: -256 },
      { x: -146, z: -296 },
      { x: -96, z: -296 },
      { x: -62, z: -272 },
      { x: -59, z: -258 },
    ],
    // Road to Hasnaina Mosque & Hasnaina Hafezia Madrasa (connects to main road just AFTER Jamina School!)
    [
      { x: -48, z: -19.5 },
      { x: -48, z: 38 },
      { x: -44, z: 88 },
      { x: -18, z: 92 },
    ],
    // Sarder Bari Road (branches North-West from (-96.8, -5.5) west of Jamina School)
    [
      { x: -96.8, z: -5.5 },
      { x: -120, z: -34 },
      { x: -146, z: -50 },
      { x: -172, z: -68 },
      { x: -205, z: -66 },
      { x: -315, z: -84 },
      { x: -425, z: -102 },
      { x: -446, z: -118 },
      { x: -436, z: -165 },
      { x: -440, z: -210 },
    ],
    // Ratna Amin Mohila College Road (branches East right by Bakerganj Pouro Super Market)
    [
      { x: 245, z: -3145 },
      { x: 345, z: -3145 },
      { x: 395, z: -3190 },
      { x: 425, z: -3240 },
    ],
    // Sikder Dream Park Entrance & Drivable Oval Loop (circled open field across from Aslam Sikder's house!)
    [
      { x: -27.7, z: -520.6 },
      { x: -52, z: -518 },
      { x: -73, z: -515 },
    ],
    Array.from({ length: 17 }, (_, idx) => {
      const a = (idx / 16) * Math.PI * 2;
      return {
        x: Math.round((-115 + Math.cos(a) * 42) * 10) / 10,
        z: Math.round((-515 + Math.sin(a) * 36) * 10) / 10,
      };
    }),
    // Zone 1 town lanes connecting existing residential roads (satellite lanes)
    [{ x: 315, z: -3852 }, { x: 340, z: -3905 }, { x: 366, z: -3959 }],
    [{ x: 403, z: -3556 }, { x: 403, z: -3467 }],
    [{ x: 107, z: -3547 }, { x: 60, z: -3585 }, { x: 14, z: -3620 }],
    [{ x: -644, z: -3721 }, { x: -560, z: -3740 }, { x: -477, z: -3782 }],
    // Adorsho Gram road branching EAST from main C&B highway just north of Payra Bridge
    [
      { x: 464, z: 3620 },
      { x: 640, z: 3620 },
      { x: 860, z: 3620 },
    ],
  ];

  extraLocalRoads.forEach((pts) => {
    const mesh = createRoadRibbon(pts, 5.6, 0.105, localRoadMat, 0.12);
    if (mesh) worldGroup.add(mesh);
    for (let i = 0; i < pts.length - 1; i++) {
      roadSegments.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z, hw: 2.8 });
    }
    minimapRoads.push({ pts, isTrunk: false });
  });

  // Lebukhali Nagar straight Entrance Avenue (first-plan layout): main C&B
  // road west shoulder gate (440,3620) -> straight west through the boundary
  // opening (90,3620) -> internal grid. Registered HERE, before the road
  // clearance grid is built, so buildings/trees/lamps keep off these roads.
  const LEB_AVENUE_Z = 3620;
  const lebukhaliRoads = [
    // Entrance Avenue, 12m wide, highway centreline to internal grid
    { pts: [{ x: 468, z: LEB_AVENUE_Z }, { x: -160, z: LEB_AVENUE_Z }], width: 12 },
    // Internal grid roads
    { pts: [{ x: -640, z: 3320 }, { x: -640, z: 3980 }], width: 6.4 },
    { pts: [{ x: -500, z: 3300 }, { x: -500, z: 3900 }], width: 6.4 },
    { pts: [{ x: -640, z: 3450 }, { x: -180, z: 3450 }], width: 6.4 },
    { pts: [{ x: -640, z: 3780 }, { x: -60, z: 3780 }], width: 6.4 },
    { pts: [{ x: -360, z: 3300 }, { x: -360, z: 3620 }], width: 6.4 },
    // South connector: avenue -> z3780 grid -> south internal OSM road
    // (996664155 crosses x=-60 at z~3933), so south blocks connect too
    { pts: [{ x: -60, z: LEB_AVENUE_Z }, { x: -60, z: 3933 }], width: 6.4 },
  ];
  lebukhaliRoads.forEach(({ pts, width }) => {
    const mesh = createRoadRibbon(pts, width, 0.112, localRoadMat, 0.12);
    if (mesh) worldGroup.add(mesh);
    for (let i = 0; i < pts.length - 1; i++) {
      roadSegments.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z, hw: width / 2 });
    }
    minimapRoads.push({ pts, isTrunk: false });
  });

  // ---- Final road sweep helpers ----
  // roadClearInfo: signed clearance from the nearest asphalt EDGE
  // (centreline distance minus that road's half-width) + nearest point.
  // shiftOffRoad pushes a building/pond centre away from the road until
  // its footprint radius clears the asphalt. Nothing sits on a road.
  const sweepStats = { pondsShifted: 0, landmarksShifted: 0, housesShifted: 0 };
  function roadClearInfo(x, z) {
    let best = Infinity;
    let bx = x;
    let bz = z;
    for (let i = 0; i < roadSegments.length; i++) {
      const sg = roadSegments[i];
      if (Math.abs((sg.x1 + sg.x2) / 2 - x) > 160 || Math.abs((sg.z1 + sg.z2) / 2 - z) > 160) continue;
      const vx = sg.x2 - sg.x1;
      const vz = sg.z2 - sg.z1;
      const l2 = vx * vx + vz * vz || 1;
      let t = ((x - sg.x1) * vx + (z - sg.z1) * vz) / l2;
      t = Math.max(0, Math.min(1, t));
      const px = sg.x1 + vx * t;
      const pz = sg.z1 + vz * t;
      const clear = Math.hypot(x - px, z - pz) - (sg.hw || 3.75);
      if (clear < best) { best = clear; bx = px; bz = pz; }
    }
    return { clear: best, px: bx, pz: bz };
  }
  function shiftOffRoad(obj, radius, margin = 1.2) {
    let moved = false;
    for (let iter = 0; iter < 20; iter++) {
      const info = roadClearInfo(obj.x, obj.z);
      if (info.clear >= radius + margin) break;
      let dx = obj.x - info.px;
      let dz = obj.z - info.pz;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) { dx = -1; dz = 0; } else { dx /= len; dz /= len; }
      const push = radius + margin - info.clear + 0.5;
      obj.x += dx * push;
      obj.z += dz * push;
      moved = true;
    }
    return moved;
  }
  // Pond rectangle vs asphalt: sample the perimeter, shift until clear.
  function pondMinClear(p) {
    let mn = Infinity;
    const stepX = Math.max(4, p.w / 6);
    const stepZ = Math.max(4, p.d / 6);
    for (let gx = p.x - p.w / 2; gx <= p.x + p.w / 2 + 0.1; gx += stepX) {
      mn = Math.min(mn, roadClearInfo(gx, p.z - p.d / 2).clear);
      mn = Math.min(mn, roadClearInfo(gx, p.z + p.d / 2).clear);
    }
    for (let gz = p.z - p.d / 2; gz <= p.z + p.d / 2 + 0.1; gz += stepZ) {
      mn = Math.min(mn, roadClearInfo(p.x - p.w / 2, gz).clear);
      mn = Math.min(mn, roadClearInfo(p.x + p.w / 2, gz).clear);
    }
    return mn;
  }
  function shiftPondOffRoad(p) {
    let moved = false;
    for (let iter = 0; iter < 24; iter++) {
      const mn = pondMinClear(p);
      if (mn >= 1.2) break;
      const info = roadClearInfo(p.x, p.z);
      let dx = p.x - info.px;
      let dz = p.z - info.pz;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) { dx = -1; dz = 0; } else { dx /= len; dz /= len; }
      const push = Math.max(4, 1.7 - mn);
      p.x += dx * push;
      p.z += dz * push;
      moved = true;
    }
    return moved;
  }

  const spawnPoint = {
    x: 631.0,
    z: 55.9,
    heading: -Math.PI * 0.5,
  };

  // Blue Ponds (neatly centered clear of road asphalt)
  const ponds = [
    { x: -20, z: 14, w: 11, d: 9, paved: true },    // Small pond inside Jamina School boundary
    { x: -22, z: 58, w: 24, d: 20, paved: false },  // Pond on the LEFT (east) side of Hasnaina Mosque road
    { x: 102, z: -220, w: 14, d: 12, paved: true }, // Noya Sikdar Bari central pond
    { x: -34, z: -258, w: 26, d: 20, paved: true }, // Large paved pond in front of Boro Sikdar Bari & Mosque
    { x: 386, z: -2132, w: 11, d: 8, paved: true },  // Pond inside Ruhitarpar Primary School (NW corner)
    { x: 368, z: -2565, w: 18, d: 28, paved: true }, // Blue pond in front of Helipad Mini Stadium
    { x: 186, z: -3165, w: 46, d: 52, triangle: true }, // 3-corner large blue pond in Bakerganj Choumatha wedge
    // Zone 1 (Bakerganj town) satellite-guided ponds among dense housing
    { x: 620, z: -3650, w: 30, d: 22, paved: false },
    // (pond near FRCJ Young Tech school sat ON the road: removed)
    { x: 80, z: -3300, w: 24, d: 18, paved: true },
    // Zone 2 (Bharpasha-Ruhitarpar-Bottala) satellite: pond frontage breaks
    // along rural N8, no continuous shops; large pond west, ponds both
    // sides toward Bhanga Pol, isolated pond by Mishu Filling (east).
    { x: 385, z: -1950, w: 40, d: 30, paved: false },
    { x: 525, z: -2320, w: 30, d: 22, paved: false },
    { x: 705, z: -1680, w: 34, d: 24, paved: false },
    { x: 515, z: -1040, w: 32, d: 24, paved: false },
    { x: 715, z: -950, w: 36, d: 26, paved: false },
    // Zone 3 (Lakshmipasha-Dadur Hat-Dudholmou) satellite: long pond
    // parallel west of highway, pond/field breaks between the 3 nodes.
    { x: 470, z: 1150, w: 38, d: 190, paved: false },
    { x: 820, z: 820, w: 44, d: 32, paved: false },
    { x: 500, z: 1750, w: 36, d: 28, paved: false },
    { x: 840, z: 1980, w: 52, d: 36, paved: false },
    { x: 490, z: 2480, w: 34, d: 26, paved: false },
    // Zone 4 (Dudholmou->bridge->south bank) satellite: frontage mostly
    // empty fields/ponds; canal east of south hub, ponds by fill plots.
    { x: 720, z: 3220, w: 52, d: 34, paved: false },
    { x: 295, z: 3180, w: 44, d: 30, paved: false },
    { x: 625, z: 5620, w: 34, d: 430, paved: false }, // canal east, south hub
    { x: 320, z: 5420, w: 48, d: 34, paved: false },
    { x: 790, z: 5960, w: 54, d: 38, paved: false },
    // Zone 5 (Kaliganj-Padrishibpur) satellite: grove pond behind Kaliganj
    // Bazar (SE water is the existing canal), pond/field breaks in the
    // rural canal gap, ponds around New Market / St Alfred's, south ponds.
    { x: -2225, z: -2185, w: 44, d: 30, paved: false },
    { x: -2420, z: -1905, w: 44, d: 30, paved: false },
    { x: -2470, z: -1760, w: 52, d: 34, paved: false },
    { x: -2635, z: -1485, w: 38, d: 28, paved: false },
    { x: -2815, z: -1215, w: 42, d: 30, paved: false },
    { x: -3015, z: -1160, w: 44, d: 32, paved: false },
    { x: -3010, z: -760, w: 42, d: 30, paved: false },
    { x: -2985, z: -560, w: 48, d: 34, paved: false },
    // Zone 6 (Sahibganj Kheyaghat) satellite: ponds break up the narrow
    // winding east road; south toward Bhabir Ghat fields/ponds, sparse.
    { x: 1085, z: -3480, w: 46, d: 32, paved: false },
    { x: 1175, z: -3185, w: 40, d: 28, paved: false },
    { x: 1045, z: -3050, w: 52, d: 36, paved: false },
    { x: 1235, z: -2960, w: 48, d: 34, paved: false },
    { x: 1120, z: -3850, w: 44, d: 30, paved: false },
    // Zone 7 (Krishnakathi/Bharpasha west of N8) satellite: household
    // ponds scattered through grove compounds and field country; sparse
    // north, denser canopy around Krishnakathi, south field corners.
    { x: -200, z: -2350, w: 52, d: 36, paved: false },
    { x: 80, z: -2050, w: 44, d: 30, paved: false },
    { x: -60, z: -1650, w: 48, d: 34, paved: false },
    { x: 300, z: -1550, w: 40, d: 28, paved: false },
    { x: -1850, z: 120, w: 46, d: 32, paved: false },
    { x: -1350, z: 180, w: 52, d: 36, paved: false },
    { x: -1050, z: 650, w: 48, d: 34, paved: false },
    { x: -1750, z: 700, w: 44, d: 30, paved: false },
    // Zone 8 (Rangashree) satellite: household ponds in the west grove
    // lanes (Rajapur/Rohomgonj) and pond breaks in the sparse N8 field
    // gap north of town; east side stays river/field, no frontage wall.
    { x: -1500, z: -3100, w: 48, d: 34, paved: false },
    { x: -2180, z: -3680, w: 52, d: 36, paved: false },
    { x: -2400, z: -4300, w: 56, d: 38, paved: false },
    { x: -1250, z: -3950, w: 44, d: 30, paved: false },
    { x: -1950, z: -2900, w: 46, d: 32, paved: false },
    { x: -420, z: -4900, w: 54, d: 36, paved: false },
    { x: 180, z: -5350, w: 50, d: 34, paved: false },
    { x: -380, z: -5750, w: 56, d: 38, paved: false },
  ];
  ponds.forEach((p) => { if (shiftPondOffRoad(p)) sweepStats.pondsShifted++; });
  ponds.forEach((p) => { const g = buildPond(p, pondWaterMat); worldGroup.add(g); chunkGroups.push(g); });

  // Zone 4 satellite fields/fill plots + Adorsho Gram east embankment.
  // Flat patches under road ribbons; bridge/Nagar layout untouched.
  {
    const zone4Fields = [
      { x: 700, z: 3350, w: 190, d: 120, c: 0x6db356 },
      { x: 285, z: 3380, w: 170, d: 150, c: 0x86c15e },
      { x: 730, z: 5420, w: 170, d: 150, c: 0xa8c256 }, // open fill plot, south approach
      { x: 270, z: 5750, w: 190, d: 170, c: 0x57a047 },
      { x: 720, z: 6050, w: 200, d: 130, c: 0x7fb069 },
    ];
    zone4Fields.forEach((f) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(f.w, f.d),
        new THREE.MeshStandardMaterial({ color: f.c, roughness: 0.96 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(f.x, 0.02, f.z);
      m.receiveShadow = true;
      m.userData.isField = true;
      worldGroup.add(m); chunkGroups.push(m);
    });
    const embankment = new THREE.Mesh(
      new THREE.BoxGeometry(18, 1.4, 300),
      new THREE.MeshStandardMaterial({ color: 0x8a7a52, roughness: 0.98 })
    );
    embankment.position.set(898, 0.7, 3620);
    embankment.receiveShadow = true;
    worldGroup.add(embankment); chunkGroups.push(embankment);
  }

  // Zone 5 satellite field clearings: rural gap south of Kaliganj,
  // institutional grove gap, and scattered homestead country to the south.
  // Flat patches sit under road ribbons; St Alfred's field stays separate.
  {
    const zone5Fields = [
      { x: -2385, z: -1815, w: 210, d: 150, c: 0x6db356 },
      { x: -2610, z: -1660, w: 190, d: 130, c: 0x86c15e },
      { x: -3030, z: -1050, w: 180, d: 170, c: 0x57a047 },
      { x: -2690, z: -1010, w: 150, d: 130, c: 0xa8c256 },
      { x: -3035, z: -650, w: 200, d: 170, c: 0x7fb069 },
      { x: -2715, z: -560, w: 150, d: 130, c: 0x6db356 },
    ];
    zone5Fields.forEach((f) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(f.w, f.d),
        new THREE.MeshStandardMaterial({ color: f.c, roughness: 0.96 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(f.x, 0.02, f.z);
      m.receiveShadow = true;
      m.userData.isField = true;
      worldGroup.add(m); chunkGroups.push(m);
    });
  }

  // Zone 6 satellite fields: grove/field country SW of the ghat road and
  // open plots south toward Bhabir Ghat; no invented bazaar frontage.
  {
    const zone6Fields = [
      { x: 1020, z: -3320, w: 190, d: 150, c: 0x6db356 },
      { x: 1180, z: -3680, w: 210, d: 160, c: 0x86c15e },
      { x: 1080, z: -2880, w: 220, d: 170, c: 0x57a047 },
      { x: 1320, z: -3020, w: 190, d: 150, c: 0xa8c256 },
      { x: 980, z: -3980, w: 200, d: 150, c: 0x7fb069 },
    ];
    zone6Fields.forEach((f) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(f.w, f.d),
        new THREE.MeshStandardMaterial({ color: f.c, roughness: 0.96 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(f.x, 0.02, f.z);
      m.receiveShadow = true;
      m.userData.isField = true;
      worldGroup.add(m); chunkGroups.push(m);
    });
    // Sahibganj ghat landing: concrete steps down east of the shelter to
    // a small moored boat. Satellite shows a near-empty landing, tiny
    // structure and boat only -- no shop row. Steps/boat sit off-road.
    const ghat = new THREE.Group();
    ghat.position.set(1258, 0, -3319);
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 7), stepMat);
      step.position.set(4 + i * 3.1, 0.55 - i * 0.16, 0);
      step.receiveShadow = true;
      ghat.add(step);
    }
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(11, 1.1, 2.6), hullMat);
    hull.position.set(22, 0.45, 2);
    hull.rotation.y = 0.5;
    hull.castShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.4, 4), hullMat);
    bow.position.set(27.6, 0.45, -0.6);
    bow.rotation.set(0, Math.PI / 4, -Math.PI / 2);
    bow.scale.set(1, 1, 0.55);
    const boatRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 5.5, 10, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9, side: THREE.DoubleSide })
    );
    boatRoof.position.set(21, 1.0, 2);
    boatRoof.rotation.set(0, 0.5, Math.PI / 2);
    ghat.add(hull, bow, boatRoof);
    worldGroup.add(ghat); chunkGroups.push(ghat);
  }

  // Zone 7 satellite fields: sparse field country north toward the
  // highway, clearings inside the Krishnakathi canopy, and open plots
  // around the south central field. No grid -- irregular village plots.
  {
    const zone7Fields = [
      { x: -350, z: -2450, w: 240, d: 170, c: 0x6db356 },
      { x: 120, z: -2280, w: 200, d: 150, c: 0x86c15e },
      { x: -850, z: -2050, w: 220, d: 160, c: 0xa8c256 },
      { x: -1500, z: -850, w: 210, d: 150, c: 0x57a047 },
      { x: -1150, z: 350, w: 190, d: 140, c: 0x7fb069 },
      { x: -1700, z: 520, w: 180, d: 220, c: 0x6db356 },
      { x: -1200, z: 720, w: 200, d: 150, c: 0x86c15e },
    ];
    zone7Fields.forEach((f) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(f.w, f.d),
        new THREE.MeshStandardMaterial({ color: f.c, roughness: 0.96 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(f.x, 0.02, f.z);
      m.receiveShadow = true;
      m.userData.isField = true;
      worldGroup.add(m); chunkGroups.push(m);
    });
  }

  // Zone 8 satellite fields: paddy/field blocks between west grove
  // homesteads, and the long open field gap along N8 north of town
  // (pale-green west, river fields east). Boalia stand/bridge sit at
  // z~-7100, beyond the terrain edge (z=-6000) -- not added, map not
  // expanded.
  {
    const zone8Fields = [
      { x: -1600, z: -3050, w: 230, d: 160, c: 0x6db356 },
      { x: -2250, z: -3850, w: 210, d: 150, c: 0x86c15e },
      { x: -1350, z: -4250, w: 220, d: 160, c: 0xa8c256 },
      { x: -2050, z: -4400, w: 200, d: 140, c: 0x57a047 },
      { x: -1150, z: -3250, w: 190, d: 140, c: 0x7fb069 },
      { x: -520, z: -4850, w: 260, d: 200, c: 0x86c15e },
      { x: 330, z: -5050, w: 240, d: 190, c: 0x6db356 },
      { x: -500, z: -5500, w: 270, d: 210, c: 0xa8c256 },
      { x: 300, z: -5750, w: 230, d: 180, c: 0x57a047 },
    ];
    zone8Fields.forEach((f) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(f.w, f.d),
        new THREE.MeshStandardMaterial({ color: f.c, roughness: 0.96 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(f.x, 0.02, f.z);
      m.receiveShadow = true;
      m.userData.isField = true;
      worldGroup.add(m); chunkGroups.push(m);
    });
  }

  // Playground / Football Field on the RIGHT (west) side of Hasnaina Mosque Road
  const playground = { x: -72, z: 52, w: 26, d: 22 };
  // Every playground/field rectangle: no grass blades/tufts inside.
  const playgrounds = [
    playground,
    { x: 408, z: -2120, w: 20, d: 14 },
    { x: 425, z: -2565, w: 58, d: 44 },
    { x: 526, z: -4047, w: 64, d: 44 },
    { x: -1450, z: 520, w: 110, d: 76 },
    { x: -320, z: -4055, w: 34, d: 22 },
    { x: 326, z: -3808, w: 22, d: 16 },
    { x: 615, z: -4018, w: 24, d: 16 },
    { x: -2770, z: -885, w: 55, d: 170 },
  ];
  const inPlaygroundRect = (x, z) => playgrounds.some((pg) =>
    Math.abs(x - pg.x) < pg.w * 0.55 && Math.abs(z - pg.z) < pg.d * 0.55);
  { const g = buildPlayground(playground.x, playground.z, playground.w, playground.d); worldGroup.add(g); chunkGroups.push(g); }
  // Ruhitarpar Primary School Field & Helipad Mini Stadium
  { const g = buildPlayground(408, -2120, 20, 14, 'স্কুল মাঠ'); worldGroup.add(g); chunkGroups.push(g); }
  { const g = buildPlayground(425, -2565, 58, 44, 'হ্যালিপ্যাড মিনি স্টেডিয়াম', { helipad: true }); worldGroup.add(g); chunkGroups.push(g); }
  // Zone 1 open ground kept open (satellite): central Eidgah field
  { const g = buildPlayground(526, -4047, 64, 44, 'বাকেরগঞ্জ কেন্দ্রীয় ঈদগাহ'); worldGroup.add(g); chunkGroups.push(g); }
  // Zone 7 satellite: south Krishnakathi open central field, kept clear;
  // mosque/school/temple/bazaar sit at its corners (landmarks below).
  { const g = buildPlayground(-1450, 520, 110, 76, 'কৃষ্ণকাঠি মাঠ'); worldGroup.add(g); chunkGroups.push(g); }

  // Major Landmarks
  const landmarks = [
    { type: 'school', floors: 3, label: 'জামিনা মোহাম্মাদ মাধ্যমিক বিদ্যালয়', x: -5, z: 10, color: '#ec4899' },
    { type: 'mosque', label: 'হাসনাইনা মসজিদ', x: -42, z: 112, domeColor: 0x7e22ce, signBg: '#581c87', color: '#a855f7' },
    { type: 'madrasa', label: 'হাসনাইনা হাফেজিয়া মাদ্রাসা', x: -16, z: 114, color: '#10b981' },
    {
      type: 'gate',
      label: 'আতাকাঠি সিকদার বাড়ি সড়ক গেট',
      x: 37.2,
      z: -40.6,
      rotationY: Math.atan2(-24.9, -94.8),
      color: '#14b8a6',
    },
    { type: 'mosque', label: 'আতাকাঠি সিকদার বাড়ি জামে মসজিদ', x: -68, z: -252, color: '#10b981' },
    { type: 'school', floors: 1, label: 'আতাকাঠি সিকদার বাড়ি সরকারি স্কুল', x: -34, z: -335, color: '#3b82f6' },
    { type: 'shop', label: 'লক্ষীপাশা বাজার', x: 661, z: 132, color: '#ef4444' },
    // Laxmipasha Big Bazar: Named with bazar context for clear mission labels
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 650, z: 36, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 654, z: 74, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 657, z: 102, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 664, z: 162, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 668, z: 192, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 609, z: 38, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 614, z: 86, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 618, z: 118, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 622, z: 150, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'লক্ষীপাশা বাজার - দোকান', x: 628, z: 182, color: '#f97316' },
    { type: 'shop', label: 'শামীম টি স্টোর', x: 598, z: -235, color: '#f97316' },
    // Between Bhangapul and Bharpasha Bottala: no shop row, Munir Bari only
    { type: 'shop', label: 'মুনির বাড়ি', missionName: 'মুনির বাড়ি', x: 618, z: -1005, color: '#65a30d' },
    { type: 'roadsign', label: 'মুনির বাড়ি', x: 642, z: -985, color: '#65a30d' },
    // 3 Shops near Jamina School (EAST side of Sikdar Bari Gate along the main road)
    { type: 'shop', label: 'জনাব আবুল স্টোর', x: 56, z: -44, color: '#f97316' },
    { type: 'shop', label: 'সরদার স্টোর', x: 70, z: -46, color: '#f97316' },
    { type: 'shop', label: 'জনাব সাইফুল স্টোর', x: 62, z: -19, color: '#f97316' },
    // Sikdar Coaching Center on the North-West side of the road at the end of Jamina School
    { type: 'madrasa', label: 'সিকদার কোচিং সেন্টার', x: -34, z: -34, color: '#8b5cf6' },
    // Sikder Dream Park (Drivable scenic park in the open field across from Aslam Sikder's house)
    { type: 'park', label: 'সিকদার ড্রিম পার্ক', missionName: 'সিকদার ড্রিম পার্ক', x: -115, z: -515, color: '#ec4899' },
    // Road Signboard BESIDE the entrance of Sarder Bari Road & Outside Chara Bari Jungle
    { type: 'roadsign', label: 'সরদার বাড়ি রোড', x: -102, z: -28, color: '#10b981' },
    { type: 'roadsign', label: 'ছাড়া বাড়ি জঙ্গল', x: -130, z: -18, color: '#15803d' },
    // Newly expanded area landmarks from wide Google Maps view
    { type: 'school', floors: 1, label: 'লক্ষীপাশা গভঃ প্রাইমারী স্কুল', x: 662, z: -155, color: '#3b82f6' },
    { type: 'roadsign', label: 'আলী মাস্টার সড়ক', x: 615, z: 195, color: '#10b981' },
    { type: 'shop', label: 'আতাকাঠি স্ট্যান্ড (বাজার)', x: -640, z: -28, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'আতাকাঠি বাজার - দোকান', x: -622, z: -24, color: '#f97316' },
    { type: 'shop', label: 'দোকান', missionName: 'আতাকাঠি বাজার - দোকান', x: -658, z: -22, color: '#f97316' },
    { type: 'school', floors: 1, label: 'আতাকাঠি সরকারি প্রাথমিক বিদ্যালয়', x: -608, z: -58, color: '#3b82f6' },
    { type: 'madrasa', label: 'MTW Atakathi Water Grid', x: -465, z: -22, color: '#0ea5e9' },
    // Start-point Pillar Signboard: লক্ষিপাশা - পাদ্রিশীবপুর রোড
    { type: 'roadsign', label: 'লক্ষিপাশা - পাদ্রিশীবপুর রোড', x: 618, z: 66, color: '#facc15' },
    // Eastern area toward Bighai River: Varpasha Union Porishod & neighbors
    { type: 'union', label: 'ভারপাশা ইউনিয়ন পরিষদ (Varpasha Union Porishod)', x: 770, z: 185, color: '#be123c' },
    { type: 'mosque', label: 'খাঁন বাড়ি জামে মসজিদ', x: 698, z: 385, color: '#10b981' },
    { type: 'madrasa', label: 'MTW Lokhipasa 1 Piped Water', x: 845, z: 365, color: '#0ea5e9' },
    // Bhangapul Bridge (small culvert, no canal), Bhangapul Road (WEST) & Jomaddar Bari Road (EAST)
    { type: 'bridge', smallBridge: true, label: 'ভাঙ্গাপুল ব্রিজ', x: 650, z: -610, rotationY: 0.04, color: '#0ea5e9' },
    { type: 'roadsign', label: 'ভাঙ্গাপুল রোড', x: 634, z: -650, color: '#10b981' },
    { type: 'roadsign', label: 'জোমাদ্দার বাড়ি রোড', x: 667, z: -610, color: '#10b981' },
    // Varpasha Bottola, Small Bridge south of Banyan trees (no canal), Mishu Filling Station & Ruhitarpar School (NW corner)
    // Bridge deck aligned with the trunk road heading (~0.20 rad here);
    // the old -0.2 rotation sat crooked across the road.
    { type: 'bridge', smallBridge: true, label: 'ভরপাশা ব্রিজ', x: 515, z: -1790, rotationY: 0.2, color: '#0ea5e9' },
    // South of the bridge, west side of the main road: Kazi Office hut.
    { type: 'hut', label: 'ভরপাশা বটতলা কাজী অফিস', x: 495, z: -1745, color: '#65a30d' },
    // ভরপাশা বটতলা restored at real coords 22.518622, 90.342371 -> x592, z-1422
    // (after Bharpasha Bridge + Ruhitarpar/filling station, before Bhanga Pol):
    // roadside shops both sides + the banyan trees the place is named for.
    { type: 'shop', label: 'ভরপাশা বটতলা', x: 614, z: -1458, color: '#f97316' },
    { type: 'shop', label: 'ভরপাশা বটতলা দোকান', x: 618, z: -1495, color: '#f59e0b' },
    { type: 'shop', label: 'ভরপাশা বটতলা দোকান', x: 555, z: -1465, color: '#22c55e' },
    { type: 'shop', label: 'ভরপাশা বটতলা দোকান', x: 625, z: -1362, color: '#3b82f6' },
    { type: 'banyan', label: '', x: 548, z: -1432, color: '#2f6b2f' },
    { type: 'banyan', label: '', x: 634, z: -1472, color: '#2f6b2f' },
    { type: 'banyan', label: '', x: 552, z: -1512, color: '#2f6b2f' },
    { type: 'banyan', label: '', x: 628, z: -1396, color: '#2f6b2f' },
    { type: 'shop', label: 'রয়্যাল এন্টারপ্রাইজ (RFC)', x: 524, z: -1800, color: '#f97316' },
    { type: 'fuel', label: 'মিশু ফিলিং স্টেশন', x: 398, z: -2142, color: '#3b82f6' }, // main road WEST side, setback + parking
    { type: 'roadsign', label: 'ফিহা ব্রিকস লেন', x: 462, z: -2112, color: '#10b981' },
    { type: 'school', floors: 1, label: 'রুহিতারপাড় প্রাইমারি স্কুল', x: 405, z: -2125, color: '#3b82f6' },
    { type: 'fire', label: 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স স্টেশন', x: 398, z: -2425, color: '#dc2626' },
    { type: 'mosque', label: 'তালুকদার বাড়ি জামে মসজিদ, ভরপাশা', x: 780, z: -1830, color: '#10b981' },
    { type: 'school', floors: 1, label: 'দক্ষিণ ভরপাশা সরকারি প্রাথমিক বিদ্যালয়', x: 190, z: -1780, color: '#3b82f6' },
    { type: 'mosque', label: 'বিশ্বাস বাড়ি নতুন মসজিদ', x: 240, z: -2520, color: '#10b981' },
    { type: 'mosque', label: 'এ বি তালুকদার জামে মসজিদ', x: 880, z: -2380, color: '#10b981' },
    // Bakerganj Choumatha, Pouro Super Market (aligned with 3-corner pond), Ratna Amin Mohila College & neighbors
    { type: 'roadsign', label: 'সঙ্গীতা', x: 145, z: -3180, color: '#facc15' },
    { type: 'shop', label: 'বাকেরগঞ্জ চৌমাথা', x: 272, z: -2995, color: '#f97316' },
    { type: 'supermarket', label: 'বাকেরগঞ্জ পৌর সুপার মার্কেট', x: 214, z: -3120, color: '#3b82f6' },
    { type: 'roadsign', label: 'রত্ন আমিন মহিলা কলেজ রোড', x: 260, z: -3158, color: '#ec4899' },
    { type: 'gate', label: 'রত্ন আমিন মহিলা কলেজ গেট', x: 278, z: -3145, rotationY: Math.PI / 2, color: '#ec4899' },
    { type: 'school', floors: 3, whitePink: true, label: 'রত্ন আমিন মহিলা কলেজ', x: 405, z: -3280, color: '#ec4899' },
    { type: 'madrasa', label: 'বাকেরগঞ্জ পল্লী বিদ্যুৎ সমিতি', x: 425, z: -3060, color: '#3b82f6' },
    { type: 'madrasa', label: 'বাকেরগঞ্জ দারুল উলুম মাদ্রাসা', x: 430, z: -2995, color: '#10b981' },
    { type: 'mosque', label: 'বাইতুশ শরীফ জামে মসজিদ', x: 95, z: -3065, color: '#10b981' },
    { type: 'shop', label: 'শিকদার ফার্নিচার', x: 65, z: -3150, color: '#f97316' },
    { type: 'shop', label: 'সুন্দরবন কুরিয়ার সার্ভিস, বাকেরগঞ্জ', x: -165, z: -3580, color: '#f97316' },
    { type: 'shop', label: 'পাঠাও কুরিয়ার বাকেরগঞ্জ হাব', x: -110, z: -3610, color: '#ef4444' },
    { type: 'shop', label: 'স্টেডফাস্ট কুরিয়ার (Bakerganj Hub)', x: -55, z: -3425, color: '#0ea5e9' },
    { type: 'shop', label: 'গ্রামীণ ব্যাংক, বাকেরগঞ্জ', x: 40, z: -3385, color: '#10b981' },
    { type: 'mosque', label: 'বাকেরগঞ্জ মডেল মসজিদ', x: -680, z: -3580, color: '#10b981' },
    { type: 'hospital', w: 28, d: 14, label: 'বাকেরগঞ্জ উপজেলা স্বাস্থ্য কমপ্লেক্স', x: 997, z: -3655, color: '#ef4444' },
    { type: 'hospital', w: 18, d: 10, label: 'জাহানারা ক্লিনিক অ্যান্ড ডায়াগনস্টিক সেন্টার', x: -560, z: -3700, color: '#ef4444' },
    { type: 'hospital', w: 16, d: 10, label: 'বাকেরগঞ্জ পশু হাসপাতাল', x: 790, z: -3950, color: '#ef4444' },
    { type: 'shop', label: 'বাকেরগঞ্জ গেস্ট হাউস', x: 860, z: -3710, color: '#ec4899' },
    // Zone 6 satellite: ghat at real 22.5357771,90.3487569 -> (1248,-3319),
    // near-empty landing with tiny shelter only, no shop row. Roadside
    // mission stop snaps to the service road ~8m west, still reachable.
    { type: 'hut', label: 'সাহেবগঞ্জ খেয়াঘাট', x: 1248, z: -3319, color: '#0ea5e9' },
    { type: 'shop', label: 'বাকেরগঞ্জ বাস স্ট্যান্ড মার্কেট', x: -406, z: -3893, color: '#f97316' },
    { type: 'shop', label: 'সাকুরা পরিবহন কাউন্টার, বাকেরগঞ্জ', x: -468, z: -4040, color: '#ef4444' },
    { type: 'mosque', label: 'বাকেরগঞ্জ বাস টার্মিনাল মসজিদ', x: -455, z: -3825, color: '#10b981' },
    { type: 'madrasa', label: 'ফিউচার ফোকাস কোচিং সেন্টার', x: -435, z: -3965, color: '#8b5cf6' },
    { type: 'shop', label: 'বি রিভার ক্যাফে (B River Cafe)', x: 41, z: -3958, color: '#f97316' },
    { type: 'roadsign', label: 'সদর রোড (Sadar Rd)', x: -119, z: -3949, color: '#10b981' },
    { type: 'roadsign', label: 'টিএনটি রোড (TnT Road)', x: 115, z: -3580, color: '#10b981' },
    { type: 'mosque', label: 'উত্তর ভরপাশা জামে মসজিদ', x: 385, z: -3720, color: '#10b981' },
    { type: 'mosque', label: 'আল মদিনা জামে মসজিদ', x: 540, z: -3415, color: '#10b981' },
    { type: 'shop', label: 'খান কম্পিউটার ল্যাব', x: 595, z: -3445, color: '#3b82f6' },
    { type: 'minar', label: 'কেন্দ্রীয় শহীদ মিনার, বাকেরগঞ্জ', x: 625, z: -4096, color: '#f8fafc' },
    {
      type: 'bridge',
      label: 'বাকেরগঞ্জ ক্যানেল ব্রিজ',
      x: -347,
      z: -3868,
      rotationY: Math.atan2(-27, -38.7),
      color: '#0ea5e9',
    },
    {
      type: 'bridge',
      label: 'বাকেরগঞ্জ থানা ব্রিজ',
      x: 215,
      z: -3925,
      rotationY: 0.14,
      color: '#0ea5e9',
    },
    { type: 'school', floors: 3, label: 'সরকারি বাকেরগঞ্জ কলেজ', x: -320, z: -4080, color: '#ec4899' },
    { type: 'school', floors: 2, label: 'বাকেরগঞ্জ জেএসইউ মডেল হাই স্কুল', x: 326, z: -3818, color: '#3b82f6' },
    { type: 'school', floors: 2, label: 'বাকেরগঞ্জ সরকারি বালিকা উচ্চ বিদ্যালয়', x: 615, z: -4028, color: '#ec4899' },
    { type: 'madrasa', label: 'বাকেরগঞ্জ ইসলামিয়া ফাজিল মাদ্রাসা', x: 480, z: -3985, color: '#10b981' },
    { type: 'school', floors: 1, label: 'এফ আর সি জে ইয়ং টেক স্কুল', x: -205, z: -3735, color: '#3b82f6' },
    // Bakerganj Police Station, Dak Bunglow & surrounding Bengali landmarks
    { type: 'hospital', w: 22, d: 12, label: 'বাকেরগঞ্জ পুলিশ স্টেশন', x: 168, z: -3965, color: '#1d4ed8' },
    { type: 'shop', label: 'বাকেরগঞ্জ ডাকবাংলো', x: 185, z: -3860, color: '#ec4899' },
    { type: 'shop', label: 'স্পর্শ ট্রেডিং কর্পোরেশন', x: 228, z: -3915, color: '#f97316' },
    { type: 'madrasa', label: 'আইডিয়াল একাডেমিক কেয়ার', x: 280, z: -3955, color: '#8b5cf6' },
    { type: 'shop', label: 'বরিশাল ইব্রাহিম অ্যাম্বুলেন্স', x: 245, z: -3745, color: '#3b82f6' },
    // Zone 1 correction (satellite): Sadar Rd continuous frontage is instanced
    // below; named anchors only here. Bus stand = packed counters/mosque/gas
    // along highway, NOT an open yard. Chaumatha = smaller, broken frontage.
    { type: 'shop', label: 'সদর রোড বাজার', missionName: 'সদর রোড বাজার', x: -60, z: -3985, color: '#f97316' },
    { type: 'shop', label: 'খান মার্কেট, সদর রোড', missionName: 'খান মার্কেট, সদর রোড', x: 90, z: -3952, color: '#22c55e' },
    { type: 'shop', label: 'চৌমাথা বাজার - দোকান', missionName: 'চৌমাথা বাজার - দোকান', x: 300, z: -3025, color: '#f59e0b' },
    { type: 'shop', label: 'চৌমাথা দোকান', x: 352, z: -3052, color: '#3b82f6' },
    { type: 'shop', label: 'চৌমাথা দোকান', x: 415, z: -3018, color: '#ec4899' },
    { type: 'shop', label: 'বাস কাউন্টার', x: -392, z: -3862, color: '#ef4444' },
    { type: 'shop', label: 'বাস কাউন্টার', x: -452, z: -3968, color: '#f59e0b' }, // west side, off asphalt
    { type: 'fuel', label: 'বাকেরগঞ্জ গ্যাস স্টেশন', x: -462, z: -4105, color: '#0ea5e9' }, // west side, setback + parking
    // Expanded-area landmarks from OSM named nodes (west/east/south corridors)
    { type: 'shop', label: 'রহমগঞ্জ বাজার', x: -1780, z: -3339, color: '#f97316' },
    { type: 'shop', label: 'কালিগঞ্জ বাজার', x: -2103, z: -2094, color: '#f97316' },
    { type: 'mosque', label: 'কালিগঞ্জ মসজিদ', x: -2126, z: -2010, color: '#10b981' },
    { type: 'shop', label: 'পাদ্রিশিবপুর নতুন বাজার', x: -2849, z: -1383, color: '#f97316' },
    { type: 'shop', label: 'কালাসকাঠি খেয়াঘাট', x: 1551, z: -3105, color: '#0ea5e9' },
    { type: 'shop', label: 'পাটাবুনিয়া ফেরি ঘাট', x: 4514, z: 2323, color: '#0ea5e9' },
    { type: 'roadsign', label: 'লেবুখালী', x: 507, z: 4764, color: '#facc15' },
    { type: 'shop', label: 'লেবুখালী বাস স্টেশন', x: 428, z: 5684, color: '#f97316' },
    // Zone 4 satellite south-bank hub: density jumps after bridge --
    // bazaar shops both sides, toll office, Pagla bus counters, canal east.
    { type: 'shop', label: 'পায়রা সেতু টোল অফিস', x: 538, z: 5345, color: '#0ea5e9' },
    { type: 'shop', label: 'লেবুখালী বাজার দোকান', x: 532, z: 5460, color: '#f97316' },
    { type: 'shop', label: 'লেবুখালী বাজার দোকান', x: 528, z: 5545, color: '#f59e0b' },
    { type: 'shop', label: 'লেবুখালী বাজার দোকান', x: 530, z: 5800, color: '#22c55e' },
    { type: 'shop', label: 'লেবুখালী বাজার দোকান', x: 422, z: 5480, color: '#3b82f6' },
    { type: 'shop', label: 'লেবুখালী বাজার দোকান', x: 418, z: 5820, color: '#ec4899' },
    { type: 'shop', label: 'পাগলা বাস স্ট্যান্ড কাউন্টার', x: 420, z: 5590, color: '#ef4444' },
    { type: 'shop', label: 'পাগলা বাস কাউন্টার', x: 424, z: 5660, color: '#f59e0b' },
    { type: 'roadsign', label: 'পাগলা বাস স্ট্যান্ড', x: 502, z: 5620, color: '#facc15' },
    { type: 'school', floors: 2, label: 'জনতা কলেজ, দুমকি', x: 4202, z: 4420, color: '#3b82f6' },
    { type: 'roadsign', label: 'দুমকি', x: 5277, z: 5020, color: '#facc15' },
    { type: 'shop', label: 'পুরাতন লঞ্চ ঘাট, বাকেরগঞ্জ', x: 219, z: -4096, color: '#0ea5e9' },
    { type: 'mosque', label: 'বাকেরগঞ্জ উপজেলা জামে মসজিদ', x: 966, z: -3586, color: '#10b981' },
    // Bakerganj City Super Market duplicate removed: footprint sat ON the tertiary road centreline (0.2m); Pouro Super Market (214,-3120) kept.
    { type: 'madrasa', label: 'লেবুখালী দাখিল মাদ্রাসা', x: 1693, z: 5023, color: '#10b981' },
    // দাদুর হাট bazar (22.485363, 90.342732 -> x629, z2255), east of highway
    { type: 'supermarket', label: 'দাদুর হাট বাজার', x: 640, z: 2255, color: '#f97316' },
    { type: 'shop', label: 'দাদুর হাট দোকান', x: 618, z: 2218, color: '#f59e0b' },
    { type: 'shop', label: 'দাদুর হাট দোকান', x: 665, z: 2228, color: '#22c55e' },
    { type: 'shop', label: 'দাদুর হাট দোকান', x: 620, z: 2295, color: '#3b82f6' },
    { type: 'shop', label: 'দাদুর হাট দোকান', x: 668, z: 2290, color: '#ec4899' },
    { type: 'mosque', label: 'দাদুর হাট জামে মসজিদ', x: 700, z: 2252, color: '#10b981' },
    // দুধলমৌ সরকারি প্রাথমিক ও মাধ্যমিক বিদ্যালয়: 2-story Yellow with Boundary Wall
    { type: 'school', floors: 2, wallColor: 0xfacc15, boundary: true, label: 'দুধলমৌ সরকারি প্রাথমিক ও মাধ্যমিক বিদ্যালয়', x: 612, z: 2785, color: '#eab308' },
    // Zone 3 satellite nodes: Lakshmipasha east bazaar mosque; Dudholmou
    // mosque / Naya Rasta east grove village.
    { type: 'mosque', label: 'লক্ষীপাশা জামে মসজিদ', x: 705, z: 118, color: '#10b981' },
    { type: 'mosque', label: 'দুধলমৌ জামে মসজিদ', x: 712, z: 2648, color: '#10b981' },
    { type: 'roadsign', label: 'নয়া রাস্তা', x: 672, z: 2588, color: '#facc15' },
    // Atakathi -> St Alfred's High School And College (3-story Red) & route landmarks
    { type: 'school', floors: 3, wallColor: 0xdc2626, label: 'সেইন্ট আলফ্রেডস হাই স্কুল অ্যান্ড কলেজ', x: -2833, z: -885, color: '#dc2626' },
    { type: 'school', floors: 1, label: 'সেইন্ট আলফ্রেডস প্রাইমারী স্কুল', x: -2765, z: -760, color: '#3b82f6' },
    { type: 'church', label: 'পথ প্রদর্শিকা কুমারী মারিয়া চার্চ', x: -2922, z: -845, color: '#f8fafc' },
    { type: 'school', floors: 2, label: 'লেবুখালী সরকারি হাবিবুল্লাহ মাধ্যমিক বিদ্যালয়', x: 714, z: 4922, color: '#3b82f6' },
    { type: 'school', floors: 1, label: 'কৃষ্ণকাঠি জবেতুন নেসা প্রাইমারি স্কুল', x: -1750, z: -310, color: '#3b82f6' },
    // Zone 7 satellite: south Krishnakathi central-field corners --
    // mosque NW, temple NE, bazaar shops S; school above is the north
    // node. Access spurs auto-build to the nearest lane (no grid).
    { type: 'mosque', label: 'কৃষ্ণকাঠি জামে মসজিদ', x: -1560, z: 430, color: '#10b981' },
    { type: 'temple', label: 'কৃষ্ণকাঠি মন্দির', x: -1340, z: 430, color: '#ea580c' },
    { type: 'shop', label: 'কৃষ্ণকাঠি বাজার', missionName: 'কৃষ্ণকাঠি বাজার', x: -1560, z: 610, color: '#f97316' },
    { type: 'shop', label: 'কৃষ্ণকাঠি বাজার দোকান', x: -1340, z: 610, color: '#f59e0b' },
    { type: 'roadsign', label: 'কৃষ্ণকাঠি', x: -1680, z: -180, color: '#facc15' },
    // Zone 7 gates: Noya Sikdar Bari lane by Jamina, Ansar lane into
    // south Krishnakathi field loop.
    { type: 'gate', label: 'নয়া সিকদার বাড়ি গেট', x: 90, z: -180, rotationY: 0.4, color: '#14b8a6' },
    { type: 'gate', label: 'আনসার রোড গেট', x: -1240, z: 470, rotationY: -0.5, color: '#14b8a6' },
    // Zone 8 satellite: Rangashree UP sits at Kaliganj Bazar (SW node);
    // west interior node is Rohomgonj Bazar + Rajapur school among grove
    // lanes; north N8 gap has only mosque landmark clumps, no frontage.
    { type: 'madrasa', label: 'রঙ্গশ্রী ইউনিয়ন পরিষদ', x: -2240, z: -2180, color: '#0ea5e9' },
    { type: 'roadsign', label: 'রঙ্গশ্রী', x: -1715, z: -3345, color: '#facc15' },
    { type: 'mosque', label: 'রহমগঞ্জ জামে মসজিদ', x: -1835, z: -3285, color: '#10b981' },
    { type: 'shop', label: 'রহমগঞ্জ বাজার দোকান', x: -1745, z: -3375, color: '#f59e0b' },
    { type: 'shop', label: 'রহমগঞ্জ বাজার দোকান', x: -1860, z: -3420, color: '#22c55e' },
    { type: 'school', floors: 1, label: 'রাজাপুর সরকারি প্রাথমিক বিদ্যালয়', x: -2532, z: -4007, color: '#3b82f6' },
    { type: 'mosque', label: 'বড় আউলিয়া দরবার শরীফ মসজিদ', x: -195, z: -5220, color: '#10b981' },
    { type: 'mosque', label: 'হাজী ভেলুখান জামে মসজিদ', x: -30, z: -5480, color: '#10b981' },
    { type: 'mosque', label: 'আতাকাঠি আকন বাড়ি জামে মসজিদ', x: -1150, z: -260, color: '#10b981' },
    { type: 'mosque', label: 'খান জামে মসজিদ', x: -1950, z: -410, color: '#10b981' },
    { type: 'mosque', label: 'বায়তুল মামুর জামে মসজিদ', x: -820, z: -450, color: '#10b981' },
    { type: 'shop', label: 'মোল্লা টি স্টোর', x: -980, z: -480, color: '#f97316' },
    { type: 'shop', label: 'সাইক্লোন শেল্টার', x: -1580, z: -320, color: '#0ea5e9' },
    // Adorsho Gram signboard (East of main C&B road north of Payra Bridge)
    { type: 'roadsign', label: 'আদর্শ গ্রাম', x: 485, z: 3644, color: '#f59e0b' },
    // Tall White Highway Billboards (sample-style) along roadsides
    { type: 'banner', label: 'আসন্ন নির্বাচনে মেম্বার পদপ্রার্থী বড় ভাইকে দোয়া ও ভোট দিন!', x: -334, z: -3805, bg: '#b91c1c', rotY: 0.4 },
    { type: 'banner', label: 'জননেতা ও প্রিয় লিডার বড় ভাইয়ের পক্ষ থেকে শুভেচ্ছা!', x: 310, z: -3040, bg: '#1d4ed8', rotY: 0.25 },
    { type: 'banner', label: 'গর্তমুক্ত রাস্তা চাই — ইজিবাইক ও অটো চালক ঐক্য পরিষদ!', x: 525, z: -1835, bg: '#047857', rotY: 0.15 },
    { type: 'banner', label: 'প্রিয় লিডারের সালাম নিন — চা-সিঙ্গারা ফ্রি (শুধু স্বপ্নে!)', x: 652, z: 120, bg: '#7e22ce', rotY: -0.2 },
    { type: 'banner', label: 'ভোট দিলে রাস্তা চওড়া হবে, না দিলেও গাড়ি চলবে — মেম্বার পদপ্রার্থী', x: 18, z: -38, bg: '#c2410c', rotY: 0 },
  ];
  // Final sweep: no landmark building on any road. Signs/gates/bridges/
  // banners/park sit roadside by design and are exempt.
  {
    const lmRadius = {
      school: 9, mosque: 7.5, madrasa: 8, church: 10, temple: 7, hut: 4,
      shop: 6, union: 12, hospital: 12, minar: 5, fuel: 8.5, fire: 10,
      supermarket: 9, banyan: 2,
    };
    landmarks.forEach((lm) => {
      const r = lmRadius[lm.type];
      if (r && shiftOffRoad(lm, r)) sweepStats.landmarksShifted++;
    });
  }
  landmarks.forEach((lm) => { const g = buildLandmarkStructure(lm, obstacles); worldGroup.add(g); chunkGroups.push(g); });
  // Bus stand parking apron: west side of main road, space in front of
  // counters/market so buses/cars park off the asphalt.
  {
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 250),
      new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.94 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.rotation.z = 0.288;
    apron.position.set(-420, 0.045, -3972);
    apron.receiveShadow = true;
    worldGroup.add(apron);
    chunkGroups.push(apron);
  }

  // Single campus boundary per school/college/madrasa: gate faces nearest road,
  // Bangladesh flag at gate mouth, access road ends at the gate (not centre).
  const campusSpecs = {
    'জামিনা মোহাম্মাদ মাধ্যমিক বিদ্যালয়': { cx: -5, cz: 8, w: 46, d: 34, gate: 'north' },
    'আতাকাঠি সিকদার বাড়ি সরকারি স্কুল': { cx: -32, cz: -335, w: 38, d: 30, gate: 'west' },
    'হাসনাইনা হাফেজিয়া মাদ্রাসা': { cx: -16, cz: 114, w: 34, d: 24, gate: 'north' },
    'লক্ষীপাশা গভঃ প্রাইমারী স্কুল': { cx: 662, cz: -155, w: 42, d: 30, gate: 'west' },
    'আতাকাঠি সরকারি প্রাথমিক বিদ্যালয়': { cx: -608, cz: -58, w: 36, d: 26, gate: 'south' },
    'রুহিতারপাড় প্রাইমারি স্কুল': { cx: 403, cz: -2125, w: 42, d: 30, gate: 'east' },
    'দক্ষিণ ভরপাশা সরকারি প্রাথমিক বিদ্যালয়': { cx: 190, cz: -1780, w: 42, d: 30, gate: 'north' },
    'রত্ন আমিন মহিলা কলেজ': { cx: 405, cz: -3280, w: 48, d: 36, gate: 'south' },
    'বাকেরগঞ্জ দারুল উলুম মাদ্রাসা': { cx: 430, cz: -2995, w: 34, d: 26, gate: 'west' },
    'সরকারি বাকেরগঞ্জ কলেজ': { cx: -320, cz: -4070, w: 66, d: 52, gate: 'west' },
    'বাকেরগঞ্জ জেএসইউ মডেল হাই স্কুল': { cx: 326, cz: -3818, w: 44, d: 34, gate: 'west' },
    'বাকেরগঞ্জ সরকারি বালিকা উচ্চ বিদ্যালয়': { cx: 615, cz: -4028, w: 50, d: 36, gate: 'north' },
    'বাকেরগঞ্জ ইসলামিয়া ফাজিল মাদ্রাসা': { cx: 480, cz: -3985, w: 44, d: 34, gate: 'north' },
    'এফ আর সি জে ইয়ং টেক স্কুল': { cx: -205, cz: -3735, w: 40, d: 30, gate: 'west' },
    'জনতা কলেজ, দুমকি': { cx: 4202, cz: 4420, w: 52, d: 38, gate: 'east' },
    'লেবুখালী দাখিল মাদ্রাসা': { cx: 1693, cz: 5023, w: 34, d: 26, gate: 'east' },
    'দুধলমৌ সরকারি প্রাথমিক ও মাধ্যমিক বিদ্যালয়': { cx: 612, cz: 2785, w: 46, d: 34, gate: 'west' },
    'সেইন্ট আলফ্রেডস হাই স্কুল অ্যান্ড কলেজ': { cx: -2833, cz: -885, w: 46, d: 34, gate: 'east' },
    'সেইন্ট আলফ্রেডস প্রাইমারী স্কুল': { cx: -2765, cz: -760, w: 38, d: 28, gate: 'north' },
    'কৃষ্ণকাঠি জবেতুন নেসা প্রাইমারি স্কুল': { cx: -1750, cz: -310, w: 42, d: 30, gate: 'north' },
    'লেবুখালী সরকারি হাবিবুল্লাহ মাধ্যমিক বিদ্যালয়': { cx: 714, cz: 4922, w: 48, d: 36, gate: 'west' },
    'রাজাপুর সরকারি প্রাথমিক বিদ্যালয়': { cx: -2532, cz: -4007, w: 42, d: 30, gate: 'west' },
  };
  function campusGatePoint(spec) {
    if (spec.gate === 'north') return { x: spec.cx, z: spec.cz - spec.d * 0.5 };
    if (spec.gate === 'south') return { x: spec.cx, z: spec.cz + spec.d * 0.5 };
    if (spec.gate === 'west') return { x: spec.cx - spec.w * 0.5, z: spec.cz };
    return { x: spec.cx + spec.w * 0.5, z: spec.cz };
  }

  // Automatically connect any landmark > 22m from a road with a paved access road.
  // Education landmarks connect to their gate mouth; others to their entrance.
  function nearestRoadPoint(x, z, segLimit = roadSegments.length) {
    let minD = Infinity;
    let bx = x;
    let bz = z;
    for (let i = 0; i < segLimit; i++) {
      const s = roadSegments[i];
      const vx = s.x2 - s.x1;
      const vz = s.z2 - s.z1;
      const wx = x - s.x1;
      const wz = z - s.z1;
      const l2 = vx * vx + vz * vz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / l2)) : 0;
      const px = s.x1 + t * vx;
      const pz = s.z1 + t * vz;
      const d = Math.hypot(x - px, z - pz);
      if (d < minD) {
        minD = d;
        bx = px;
        bz = pz;
      }
    }
    return { dist: minD, x: bx, z: bz };
  }

  const baseRoadSegCount = roadSegments.length;
  landmarks.forEach((lm) => {
    if (lm.type === 'bridge' || lm.type === 'roadsign') return;
    // Upazila Health Complex: driveway aligned with its WEST gate
    // (997,-3655 building, wall gate at x=969) straight out to the road,
    // so entry/exit and hospital respawn use the same connected road.
    if (lm.label === 'বাকেরগঞ্জ উপজেলা স্বাস্থ্য কমপ্লেক্স') {
      const gate = { x: 969, z: -3655 };
      const nr = nearestRoadPoint(940, -3652, baseRoadSegCount);
      const pts = [{ x: nr.x, z: nr.z }, { x: 940, z: -3653 }, gate, { x: 985, z: -3655 }];
      const mesh = createRoadRibbon(pts, 6.4, 0.108, localRoadMat, 0.12);
      if (mesh) worldGroup.add(mesh);
      for (let i = 0; i < pts.length - 1; i++) {
        roadSegments.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z, hw: 3.2 });
      }
      minimapRoads.push({ pts, isTrunk: false });
      return;
    }
    const spec = campusSpecs[lm.label];
    if (spec) {
      const gp = campusGatePoint(spec);
      const nr = nearestRoadPoint(gp.x, gp.z, baseRoadSegCount);
      if (nr.dist > 7) {
        const spurPts = [{ x: nr.x, z: nr.z }, { x: gp.x, z: gp.z }];
        const mesh = createRoadRibbon(spurPts, 5.4, 0.102, localRoadMat, 0.12);
        if (mesh) worldGroup.add(mesh);
        roadSegments.push({ x1: nr.x, z1: nr.z, x2: gp.x, z2: gp.z, hw: 2.7 });
        minimapRoads.push({ pts: spurPts, isTrunk: false });
      }
      return;
    }
    const nr = nearestRoadPoint(lm.x, lm.z, baseRoadSegCount);
    if (nr.dist > 22) {
      const dx = lm.x - nr.x;
      const dz = lm.z - nr.z;
      const len = Math.hypot(dx, dz) || 1;
      const endDist = Math.max(6, len - 13);
      const ex = nr.x + (dx / len) * endDist;
      const ez = nr.z + (dz / len) * endDist;
      const spurPts = [
        { x: nr.x, z: nr.z },
        { x: ex, z: ez },
      ];
      const mesh = createRoadRibbon(spurPts, 5.4, 0.102, localRoadMat, 0.12);
      if (mesh) worldGroup.add(mesh);
      roadSegments.push({ x1: nr.x, z1: nr.z, x2: ex, z2: ez, hw: 2.7 });
      minimapRoads.push({ pts: spurPts, isTrunk: false });
    }
  });

  // One boundary wall + road-facing gate + BD flag per education campus
  Object.values(campusSpecs).forEach((spec) => {
    const g = buildCompoundWall(spec.cx, spec.cz, spec.w, spec.d, spec.gate, obstacles, { flag: true });
    worldGroup.add(g);
    chunkGroups.push(g);
  });
  // Non-education compounds (no flag)
  { const g = buildCompoundWall(770, 185, 52, 38, 'south', obstacles); worldGroup.add(g); chunkGroups.push(g); } // Varpasha Union Porishod
  { const g = buildCompoundWall(997, -3655, 56, 42, 'west', obstacles); worldGroup.add(g); chunkGroups.push(g); } // Upazila Health Complex
  { const g = buildCompoundWall(168, -3965, 38, 28, 'east', obstacles); worldGroup.add(g); chunkGroups.push(g); } // Bakerganj Police Station
  { const g = buildPlayground(-320, -4055, 34, 22, 'কলেজ মাঠ'); worldGroup.add(g); chunkGroups.push(g); }
  { const g = buildPlayground(326, -3808, 22, 16, 'স্কুল মাঠ'); worldGroup.add(g); chunkGroups.push(g); }
  { const g = buildPlayground(615, -4018, 24, 16, 'বালিকা বিদ্যালয় মাঠ'); worldGroup.add(g); chunkGroups.push(g); }
  // St Alfred's playground: long field east of the road, by the waterway
  { const g = buildPlayground(-2770, -885, 55, 170, 'সেন্ট আলফ্রেডস খেলার মাঠ'); worldGroup.add(g); chunkGroups.push(g); }

  // Big River Signboard over Bighai River (Eastern Edge of Map)
  const riverSign = createSignboardSprite('River (বিঘাই নদী)', '#0369a1', '#bae6fd');
  riverSign.scale.set(22, 4.8, 1);
  riverSign.position.set(1460, 12, 220);
  worldGroup.add(riverSign);

  // Single Houses, Noya Sikdar Bari, আতাকাঠি (বড়) সিকদার বাড়ি, & আসলাম সিকদার এর বাড়ি (Blue house on road!)
  const houses = [
    { x: 18, z: -92, floors: 1, wallColor: 0xf1f5f9 },
    { x: 34, z: -110, floors: 1, wallColor: 0xfde68a },
    // Noya Sikdar Bari (neatly arranged around loop road)
    { x: 102, z: -192, floors: 1, wallColor: 0xfef3c7, label: 'আতাকাঠি নয়া সিকদার বাড়ি' },
    { x: 136, z: -210, floors: 2, wallColor: 0xe2e8f0 },
    { x: 138, z: -232, floors: 1, wallColor: 0xfde68a },
    { x: 106, z: -252, floors: 1, wallColor: 0xf1f5f9 },
    { x: 70, z: -230, floors: 2, wallColor: 0xdbeafe },
    // Houses along road to Mosque
    { x: 32, z: -232, floors: 1, wallColor: 0xf1f5f9 },
    { x: -8, z: -236, floors: 1, wallColor: 0xfde68a },
    // আতাকাঠি (বড়) সিকদার বাড়ি (Behind Mosque along its own connected loop road!)
    { x: -94, z: -240, floors: 2, wallColor: 0xfef3c7, label: 'আতাকাঠি (বড়) সিকদার বাড়ি' },
    { x: -116, z: -240, floors: 1, wallColor: 0xf1f5f9 },
    { x: -138, z: -242, floors: 1, wallColor: 0xe2e8f0 },
    { x: -162, z: -260, floors: 2, wallColor: 0xdbeafe },
    { x: -162, z: -288, floors: 1, wallColor: 0xfde68a },
    { x: -138, z: -310, floors: 1, wallColor: 0xf1f5f9 },
    { x: -114, z: -310, floors: 2, wallColor: 0xfef3c7 },
    { x: -90, z: -308, floors: 1, wallColor: 0xe2e8f0 },
    // Houses near Sikdar Bari School
    { x: -72, z: -362, floors: 1, wallColor: 0xf1f5f9 },
    { x: -58, z: -395, floors: 1, wallColor: 0xfde68a },
    // আসলাম সিকদার এর বাড়ি (Exact spot on Way 1557774641 east-going road inside the red circle!)
    {
      x: 34,
      z: -574,
      floors: 1,
      wallColor: 0x3b82f6,
      roofColor: 0x1e40af,
      label: 'আসলাম সিকদার এর বাড়ি',
      signBg: '#1d4ed8',
      signBorder: '#fef08a',
      markerColor: '#ef4444',
    },
    { x: 14, z: -578, floors: 1, wallColor: 0xf1f5f9 },
    { x: 54, z: -572, floors: 1, wallColor: 0xfde68a },
    { x: 32, z: -610, floors: 1, wallColor: 0xe2e8f0 },
    { x: 64, z: -608, floors: 1, wallColor: 0xf1f5f9 },
    // Additional white-marked & circled rural houses from wide Google Maps view
    { x: -165, z: -84, floors: 1, wallColor: 0xf1f5f9 },
    { x: -182, z: -82, floors: 1, wallColor: 0xfde68a },
    { x: -295, z: -96, floors: 1, wallColor: 0xe2e8f0 },
    { x: -375, z: -74, floors: 1, wallColor: 0xf1f5f9 },
    // Sarder Bari (Red-circled houses at the western bend of Sarder Bari Road)
    {
      x: -426,
      z: -86,
      floors: 1,
      wallColor: 0xfef3c7,
      label: 'সর্দার বাড়ি',
      signBg: '#1e293b',
      signBorder: '#fbbf24',
    },
    { x: -414, z: -84, floors: 1, wallColor: 0xf1f5f9 },
    { x: -438, z: -82, floors: 1, wallColor: 0xe2e8f0 },
    { x: -450, z: -218, floors: 1, wallColor: 0xf1f5f9 },
    { x: -195, z: 12, floors: 1, wallColor: 0xe2e8f0 },
    { x: -192, z: 128, floors: 1, wallColor: 0xf1f5f9 },
    { x: -222, z: 175, floors: 1, wallColor: 0xfde68a },
    { x: -640, z: 48, floors: 1, wallColor: 0xfef3c7, label: 'বিশ্বাস বাড়ি, আতাকাঠি' },
    { x: -622, z: 54, floors: 1, wallColor: 0xf1f5f9 },
    { x: -535, z: 10, floors: 1, wallColor: 0xfde68a },
    { x: -390, z: 14, floors: 1, wallColor: 0xf1f5f9 },
    { x: -255, z: 18, floors: 1, wallColor: 0xe2e8f0 },
    { x: -185, z: 36, floors: 1, wallColor: 0xf1f5f9 },
    { x: -195, z: 68, floors: 1, wallColor: 0xfde68a },
    { x: -180, z: 118, floors: 1, wallColor: 0xf1f5f9 },
    { x: 175, z: -28, floors: 1, wallColor: 0xfef3c7, label: 'আঃ জলিল হাওলাদার বাড়ী' },
    { x: 280, z: -65, floors: 1, wallColor: 0xe2e8f0, label: 'Fhakir Bari' },
    { x: 585, z: -32, floors: 1, wallColor: 0xf1f5f9, label: 'গাজী বাড়ি সড়ক' },
    { x: 705, z: 190, floors: 1, wallColor: 0xf1f5f9 },
    { x: 735, z: 205, floors: 1, wallColor: 0xfde68a },
    { x: 1085, z: 285, floors: 1, wallColor: 0xe2e8f0, label: 'এমডি. খলিলুর রহমান' },
    { x: 188, z: -3815, floors: 2, wallColor: 0xfef3c7, label: 'এ. মান্নান রেসিডেন্স' },
    // Adorsho Gram (Zone 4 satellite): neat uniform house rows east of
    // highway, either side of its east road (z=3620), embankment beyond.
    ...[3550, 3690].flatMap((rz) =>
      [545, 585, 625, 665, 705, 745, 785, 825].map((rx) => ({
        x: rx, z: rz, floors: 1, wallColor: 0xf1f5f9, rotY: 0,
      }))
    ),
  ];
  houses.forEach((h) => { if (shiftOffRoad(h, 6)) sweepStats.housesShifted++; });
  houses.forEach((h) => { const g = buildSimpleHouse(h.x, h.z, h, obstacles); worldGroup.add(g); chunkGroups.push(g); });

  // Combine real OSM building footprints + procedural roadside houses along all 5km village roads
  const allAutoHouses = [...osmBuildings];
  for (let i = 0; i < roadSegments.length; i += 2) {
    const s = roadSegments[i];
    const segLen = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
    if (segLen < 18) continue;
    const dx = (s.x2 - s.x1) / segLen;
    const dz = (s.z2 - s.z1) / segLen;
    const px = -dz;
    const pz = dx;
    const side = i % 4 === 0 ? 1 : -1;
    const bx = s.x1 + dx * (segLen * 0.5) + px * side * 15;
    const bz = s.z1 + dz * (segLen * 0.5) + pz * side * 15;
    allAutoHouses.push({ x: bx, z: bz, w: 7 + (i % 4), d: 6 + (i % 3) });
  }

  // Zone 1 ONLY: denser town housing both sides of town roads (satellite:
  // continuous frontage Choumatha/Sadar Rd/bus stand, lanes behind).
  // Other zones keep the sparse village spacing above.
  const inZone1 = (x, z) => x > -780 && x < 1080 && z > -4320 && z < -2820;
  for (let i = 0; i < roadSegments.length; i++) {
    const s = roadSegments[i];
    const mx = (s.x1 + s.x2) / 2; const mz = (s.z1 + s.z2) / 2;
    if (!inZone1(mx, mz)) continue;
    const segLen = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
    if (segLen < 14) continue;
    const dx = (s.x2 - s.x1) / segLen; const dz = (s.z2 - s.z1) / segLen;
    const px = -dz; const pz = dx;
    [0.3, 0.75].forEach((t, k) => {
      [1, -1].forEach((side) => {
        const off = 15 + ((i + k * 3) % 4);
        allAutoHouses.push({
          x: s.x1 + dx * segLen * t + px * side * off,
          z: s.z1 + dz * segLen * t + pz * side * off,
          w: 7 + ((i + k) % 4), d: 6 + ((i + side + 1) % 3), town: true,
        });
      });
    });
  }
  // Sadar Road continuous shop frontage (satellite correction): tightly
  // packed 1-3 storey roofs BOTH sides, densest core, ~600m east from the
  // highway/bus-stand junction. North side solid; south side broken by
  // canal/institutions (gap every 5th plot). Instanced via auto-houses.
  const sadarLine = [
    { x: -330, z: -3886 }, { x: -150, z: -3932 }, { x: 40, z: -3982 },
    { x: 205, z: -4018 }, { x: 262, z: -3882 },
  ];
  for (let i = 0; i < sadarLine.length - 1; i++) {
    const a = sadarLine[i]; const b = sadarLine[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len; const dz = (b.z - a.z) / len;
    const px = -dz; const pz = dx; // px,pz points roughly south on E-W run
    let plot = 0;
    for (let d = 7; d < len - 4; d += 13, plot++) {
      [1, -1].forEach((side) => {
        if (side > 0 && plot % 5 === 3) return; // south gaps: canal/institution
        const off = 13.5;
        allAutoHouses.push({
          x: a.x + dx * d + px * side * off,
          z: a.z + dz * d + pz * side * off,
          w: 11.5, d: 8, town: true, frontage: true,
          rot: Math.atan2(dx, dz) + Math.PI / 2,
        });
      });
    }
  }
  // Canal behind south Sadar frontage (satellite): narrow water strip
  // parallel to the road, south of the shop row.
  {
    const canalPts = sadarLine.slice(0, 4).map((pt) => ({ x: pt.x + 7, z: pt.z + 30 }));
    for (let i = 0; i < canalPts.length - 1; i++) {
      const a = canalPts[i]; const b = canalPts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const canal = new THREE.Mesh(new THREE.PlaneGeometry(len, 7), pondWaterMat);
      canal.rotation.x = -Math.PI / 2;
      canal.rotation.z = -Math.atan2(b.z - a.z, b.x - a.x);
      canal.position.set((a.x + b.x) / 2, 0.06, (a.z + b.z) / 2);
      canal.receiveShadow = true;
      worldGroup.add(canal); chunkGroups.push(canal);
    }
  }
  // Zone 5 satellite bazaar nodes: Kaliganj Bazar is continuous shop-houses
  // on BOTH road edges, several buildings deep on the NW side; Padrishibpur
  // New Market is a second short dense node, larger shed roofs 2-3 deep on
  // the east (canal) side, smaller shops west. Between/after the nodes the
  // filter below thins auto houses to pond/field/grove gaps. Instanced via
  // auto-houses; road/pond/landmark clearance still applies in the filter.
  const zone5Frontage = (line, deepSide, w = 11, d = 8) => {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i]; const b = line[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / len; const dz = (b.z - a.z) / len;
      const px = -dz; const pz = dx;
      let plot = 0;
      for (let dist = 6; dist < len - 4; dist += 12, plot++) {
        [1, -1].forEach((side) => {
          const rows = side === deepSide ? [13.5, 27, 40.5] : [13.5];
          rows.forEach((off, row) => {
            if (row === 2 && plot % 2 === 1) return; // third row only in patches
            allAutoHouses.push({
              x: a.x + dx * dist + px * side * off,
              z: a.z + dz * dist + pz * side * off,
              w, d, town: true, frontage: true, zone5: true,
              rot: Math.atan2(dx, dz) + Math.PI / 2,
            });
          });
        });
      }
    }
  };
  // Kaliganj: line runs NE -> SW, so side +1 is the NW (deep) side.
  zone5Frontage([
    { x: -2018, z: -2288 }, { x: -2064, z: -2233 },
    { x: -2160, z: -2074 }, { x: -2206, z: -1996 },
  ], 1);
  // New Market: line runs west then south, so side -1 is the east (deep) side.
  zone5Frontage([
    { x: -2805, z: -1482 }, { x: -2851, z: -1471 },
    { x: -2886, z: -1431 }, { x: -2896, z: -1312 },
  ], -1, 12.5, 9);
  // Town open ground satellite shows clear: Eidgah, bus terminal yard,
  // Choumatha pond wedge, school/college fields, upazila compound.
  // Bus stand is packed frontage (satellite), no open-yard exclusion.
  const townOpen = [
    { x: 526, z: -4047, r: 52 },
    { x: 186, z: -3165, r: 48 }, { x: -320, z: -4080, r: 48 },
    { x: 615, z: -4028, r: 42 }, { x: 1062, z: -3557, r: 55 },
    { x: 326, z: -3818, r: 38 },
  ];
  const townSeen = [];
  // Zone 2 ONLY (satellite): rural N8 Bharpasha bridge->Ruhitarpar->
  // Bottala->Bhanga Pol has NO continuous frontage. Buildings scattered,
  // set back in groves, long field/pond gaps, tree-lined; clusters only at
  // town edge (north) and Bottala junction. Thin auto houses hard; user
  // placed Bottala shops/banyans/Kazi hut + filling/school are landmarks,
  // untouched by this filter.
  const inZone2 = (x, z) => x > 280 && x < 880 && z > -2820 && z < -620;
  // Zone 3 ONLY (satellite): Lakshmipasha->Dadur Hat->Dudholmou school.
  // No continuous shops; 3 nodes separated by paddy/pond/grove homesteads
  // set back 20-80m. Lakshmipasha small EAST bazaar, west grove sparse;
  // long gaps, west long pond, east fields; Dadur Hat short WEST shop
  // row, east huge paddy; south school dense village strip both sides.
  const inZone3 = (x, z) => x > 280 && x < 1020 && z > -620 && z < 3100;
  // Zone 4 ONLY (satellite): Dudholmou->bridge frontage 60-70% empty
  // fields/ponds; Adorsho rows are explicit houses above; west Nagar grid
  // low-density green (separate, untouched); south bank density jumps.
  const inZone4 = (x, z) => x > -750 && x < 1150 && z >= 3100 && z < 6150;
  // Zone 5 ONLY (satellite): Kaliganj Bazar + Padrishibpur New Market are
  // dense nodes (explicit frontage above); between them a rural canal/
  // pond/field gap, then an institutional grove gap and the quiet
  // St Alfred's school/church/field core, then scattered homesteads south.
  const inZone5 = (x, z) => x > -3250 && x < -1900 && z > -2500 && z < -400;
  // Zone 6 ONLY (satellite): Sahibganj Kheyaghat east of town. Density
  // falls off west->east: town dense, health complex mid, then narrow
  // winding grove road, scattered set-back houses, long gaps; ghat
  // itself near-empty; south Bhabir Ghat fields/ponds sparse; far bank
  // rural. No shop row anywhere on the east road.
  const inZone6 = (x, z) => x >= 700 && x < 1750 && z > -4300 && z < -2700;
  // Zone 7 ONLY (satellite): Krishnakathi/Bharpasha west of N8. Sparse
  // fields north toward highway; medium grove clusters around Dakshin
  // Bharpasha and the Jamina-Lakshmipasha lanes (Jamina school base
  // untouched); densest canopy at Krishnakathi -- dispersed compounds
  // and ponds, no grid; south Krishnakathi open central field with
  // mosque/school/temple/bazaar corners, thinner between corners.
  const inZone7 = (x, z) => x > -1950 && x < 330 && z > -2820 && z < 900;
  // Zone 8 ONLY (satellite): Rangashree. West interior (Rajapur/
  // Rohomgonj) = grove homesteads + ponds along narrow lanes, denser
  // only at the Rohomgonj bazaar node and toward the town fringe;
  // N8 north of town = long sparse field gap, isolated houses and
  // mosque clumps only, river/fields east. Rhythm: dense core ->
  // broken frontage -> open gap -> landmark clump. Boalia is beyond
  // the terrain edge, not modelled.
  const inZone8 = (x, z) =>
    (x > -2750 && x < -700 && z > -4650 && z < -2450) ||
    (x > -900 && x < 1300 && z >= -6000 && z < -4320);
  const filteredOsmBuildings = allAutoHouses.filter((b) => {
    if (inZone1(b.x, b.z) && townOpen.some((o) => Math.hypot(b.x - o.x, b.z - o.z) < o.r)) return false;
    if (!b.town && inZone2(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      const nearBottala = Math.hypot(b.x - 592, b.z + 1422) < 190;
      const townEdge = b.z < -2550;
      // Bhangapul<->Bottala stretch: shops/houses only AT Bottala,
      // Munir Bari landmark in between, otherwise open roadside.
      const bottalaStretch = b.z > -1350 && b.z < -650;
      const keep = nearBottala ? 0.55 : bottalaStretch ? 0.04 : townEdge ? 0.45 : 0.2;
      if (h > keep) return false;
    }
    if (!b.town && inZone3(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      const east = b.x > 640;
      let keep = 0.15; // long paddy/pond/grove gaps between nodes
      if (b.z > -80 && b.z < 300) keep = east ? 0.6 : 0.25; // Lakshmipasha east bazaar
      else if (b.z > 2050 && b.z < 2480) keep = east ? 0.1 : 0.6; // Dadur west row, east paddy
      else if (b.z > 2520 && b.z < 3100) keep = 0.7; // Dudholmou school village strip
      if (h > keep) return false;
    }
    if (!b.town && inZone4(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      let keep = 0.35; // north approach: mostly empty fields/ponds
      if (b.x > 480 && b.z > 3420 && b.z < 3820) keep = 0.2; // Adorsho rows explicit
      else if (b.z >= 5250) keep = (b.x > 330 && b.x < 680) ? 0.8 : 0.4; // south hub jump
      if (h > keep) return false;
    }
    if (!b.town && inZone5(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      let keep = 0.35; // south: scattered homestead groves, no bazaar frontage
      if (b.z < -1980) {
        // Kaliganj node dense; approach roads thin out fast
        keep = Math.hypot(b.x + 2120, b.z + 2095) < 210 ? 0.8 : 0.3;
      } else if (b.z < -1530) {
        keep = 0.16; // rural gap: canal bridge, ponds, fields, grove houses
      } else if (b.z < -1260) {
        // New Market node dense; canal east / grove gap south stays open
        keep = Math.hypot(b.x + 2870, b.z + 1380) < 185 ? 0.75 : 0.25;
      } else if (b.z < -1010) {
        keep = 0.16; // institutional gap: groves, seminary set back east
      } else if (b.z < -700) {
        keep = 0.1; // St Alfred's core: compound west, open field east
      }
      if (h > keep) return false;
    }
    if (!b.town && inZone6(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      let keep = 0.18; // east grove road: scattered set-back, long gaps
      if (b.x < 900) keep = 0.65; // town edge stays dense
      else if (b.x < 1100) keep = 0.4; // health complex mid stretch
      if (b.z > -3050) keep = Math.min(keep, 0.15); // Bhabir Ghat south: fields/ponds
      if (b.x >= 1400) keep = Math.min(keep, 0.15); // far bank rural
      if (Math.hypot(b.x - 1248, b.z + 3319) < 190) keep = 0.08; // ghat near-empty
      if (h > keep) return false;
    }
    if (!b.town && inZone7(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      let keep = 0.35; // dispersed grove compounds, irregular lanes
      if (b.z < -1600) {
        keep = 0.18; // north: sparse fields toward highway
        if (Math.hypot(b.x - 190, b.z + 1780) < 280) keep = 0.5; // Dakshin Bharpasha cluster
      } else if (b.x < -900 && b.z < 300) {
        keep = 0.65; // Krishnakathi: densest canopy, dispersed compounds
      } else if (b.x < -900) {
        keep = 0.3; // south field country, corners are landmarks
        if (Math.hypot(b.x + 1450, b.z - 520) < 240) keep = 0.45; // field-corner settlement
      } else if (b.x > -750 && b.z > -750 && b.z < 450) {
        keep = 0.55; // Jamina-Lakshmipasha lanes: medium grove clusters
      }
      if (h > keep) return false;
    }
    if (!b.town && inZone8(b.x, b.z)) {
      const h = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      let keep;
      if (b.z < -4320) {
        keep = 0.18; // N8 north field gap: isolated houses, long sightlines
        if (Math.hypot(b.x + 195, b.z + 5220) < 210) keep = 0.45; // mosque clump
        if (Math.hypot(b.x + 30, b.z + 5480) < 210) keep = 0.45; // mosque clump
        if (b.x > 250) keep = Math.min(keep, 0.12); // east river fields emptier
      } else {
        keep = 0.35; // west grove lanes: homestead clusters, ponds, fields
        if (Math.hypot(b.x + 1780, b.z + 3339) < 230) keep = 0.6; // Rohomgonj node
        else if (Math.hypot(b.x + 2532, b.z + 4007) < 300) keep = 0.5; // Rajapur
        else if (b.x > -1100) keep = 0.5; // town fringe thickens eastward
      }
      if (h > keep) return false;
    }
    if (b.town) {
      if (townSeen.some((o) => Math.hypot(b.x - o.x, b.z - o.z) < (b.frontage ? 9 : 14))) return false;
      townSeen.push(b);
    }
    const nearLandmark = !b.frontage && landmarks.some((lm) =>
      Math.hypot(b.x - lm.x, b.z - lm.z) < (lm.type === 'gate' ? 42 : 22)
    );
    const nearHouse = houses.some((h) => Math.hypot(b.x - h.x, b.z - h.z) < 16);
    const nearRoad = roadClearInfo(b.x, b.z).clear < Math.max(b.w, b.d) * 0.42 + 0.8;
    const inPond = ponds.some((p) => Math.abs(b.x - p.x) < p.w * 0.8 && Math.abs(b.z - p.z) < p.d * 0.8);
    const inRiver = distToSegments(b.x, b.z, riverSegments) < 52;
    const onBridge = b.x > 380 && b.x < 560 && b.z > 3150 && b.z < 5450;
    const inLebukhaliRiver = (b.x > 100 && b.z > 3790 && b.z < 5040) || (b.z > 4150 && b.z < 5040);
    const inPlayground =
      (Math.abs(b.x - playground.x) < playground.w * 0.7 && Math.abs(b.z - playground.z) < playground.d * 0.7) ||
      // St Alfred's large rectangular field east of the road: kept fully
      // open (satellite), primary school sits at its southern side.
      (b.x > -2810 && b.x < -2730 && b.z > -985 && b.z < -785) ||
      // School/church compound interiors west of the road stay clear of
      // auto houses; boundaries, gates and flags are built separately.
      (b.x > -2865 && b.x < -2800 && b.z > -915 && b.z < -855) ||
      (b.x > -2792 && b.x < -2738 && b.z > -782 && b.z < -738) ||
      (b.x > -2962 && b.x < -2882 && b.z > -888 && b.z < -802) ||
      // South Krishnakathi central field kept fully open (satellite).
      (b.x > -1520 && b.x < -1380 && b.z > 460 && b.z < 580);
    // Entrance Avenue clear corridor: no building centre within 24m of centreline
    const inAvenueCorridor = b.x > -190 && b.x < 480 && Math.abs(b.z - 3620) < 24;
    return !nearLandmark && !nearHouse && !nearRoad && !inPond && !inPlayground && !inRiver && !onBridge && !inLebukhaliRiver && !inAvenueCorridor;
  });
  if (filteredOsmBuildings.length > 0) {
    const bWallGeo = new THREE.BoxGeometry(1, 3.8, 1);
    bWallGeo.translate(0, 1.9, 0);
    const bRoofGeo = new THREE.ConeGeometry(0.75, 1.6, 4);
    bRoofGeo.rotateY(Math.PI / 4);
    bRoofGeo.translate(0, 4.6, 0);

    const bRoofMat = new THREE.MeshStandardMaterial({
      color: 0xa83232,
      map: createTinRoofTexture(),
      roughness: 0.62,
      metalness: 0.25,
    });
    // Mix 1-storey (most rural houses, door facade, lower) and 2-storey (taller, two window rows)
    const oneStorey = [];
    const twoStorey = [];
    filteredOsmBuildings.forEach((b, idx) => {
      const hash = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1;
      (hash < (b.frontage ? 0.3 : b.town ? 0.45 : 0.68) ? oneStorey : twoStorey).push({ ...b, idx });
      obstacles.push({ x: b.x, z: b.z, radius: Math.max(b.w, b.d) * 0.52 });
    });
    window.__houseMix = { one: oneStorey.length, two: twoStorey.length };
    const bDummy = new THREE.Object3D();
    const roofDummy = new THREE.Object3D();
    [[oneStorey, 1, 0.78], [twoStorey, 2, 1.55]].forEach(([list, floors, hScale]) => {
      if (!list.length) return;
      const wallMat = facadeMaterial(0xe8e2d4, floors, 0.82);
      const wallInst = new THREE.InstancedMesh(bWallGeo, wallMat, list.length);
      const roofInst = new THREE.InstancedMesh(bRoofGeo, bRoofMat, list.length);
      wallInst.castShadow = true;
      wallInst.receiveShadow = true;
      list.forEach((b, i) => {
        const rot = b.rot !== undefined ? b.rot : (b.idx * 0.7) % Math.PI;
        bDummy.position.set(b.x, 0, b.z);
        bDummy.rotation.set(0, rot, 0);
        bDummy.scale.set(b.w, hScale, b.d);
        bDummy.updateMatrix();
        wallInst.setMatrixAt(i, bDummy.matrix);
        roofDummy.position.set(b.x, 3.8 * hScale - 4.6 + 0.15, b.z);
        roofDummy.rotation.set(0, rot, 0);
        roofDummy.scale.set(b.w, 1, b.d);
        roofDummy.updateMatrix();
        roofInst.setMatrixAt(i, roofDummy.matrix);
      });
      worldGroup.add(wallInst, roofInst);
      chunkDetailMeshes.push(wallInst, roofInst);
    });
  }

  // White & Yellow Flowers lining BOTH shoulders of Sikdar Bari Road (never on asphalt or in ponds!)
  const flowerCoords = [];
  for (let i = 0; i < roadSegments.length; i++) {
    const s = roadSegments[i];
    // Only decorate the Sikdar Bari corridor from the Gate (-30) up to Aslam's Bari (-620)
    if (s.x1 < -160 || s.x1 > 130 || s.z1 < -625 || s.z1 > -30) continue;

    const segLen = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
    if (segLen < 1) continue;
    const dx = (s.x2 - s.x1) / segLen;
    const dz = (s.z2 - s.z1) / segLen;
    const px = -dz;
    const pz = dx;

    for (let d = 0; d < segLen; d += 4.0) {
      const cx = s.x1 + dx * d;
      const cz = s.z1 + dz * d;
      [4.2, -4.2].forEach((offset) => {
        const fx = cx + px * offset;
        const fz = cz + pz * offset;
        const nearRoad = distToSegments(fx, fz, roadSegments) < 3.7;
        const inPond = ponds.some((p) => Math.abs(fx - p.x) < p.w * 0.58 && Math.abs(fz - p.z) < p.d * 0.58);
        if (!nearRoad && !inPond) {
          flowerCoords.push({ x: fx, z: fz });
        }
      });
    }
  }
  const flowerGeo = new THREE.DodecahedronGeometry(0.26, 0);
  flowerGeo.translate(0, 0.45, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCoords.length);
  const dummy = new THREE.Object3D();
  const whiteCol = new THREE.Color(0xffffff);
  const yellowCol = new THREE.Color(0xfacc15);

  flowerCoords.forEach((fc, idx) => {
    dummy.position.set(fc.x, 0, fc.z);
    dummy.rotation.set(0, idx * 0.6, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(idx, dummy.matrix);
    flowerInst.setColorAt(idx, idx % 2 === 0 ? whiteCol : yellowCol);
  });
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  worldGroup.add(flowerInst);

  // Trees: Dedicated trees around the big paved Sikdar Bari pond + general village trees across 5km map
  const treeCount = 1200;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 3.6, 6);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xb08a68, map: createBarkTexture(), roughness: 0.95 });

  const foliageGeo = new THREE.DodecahedronGeometry(2.4, 1);
  foliageGeo.translate(0, 5.2, 0);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x7fbc66,
    map: createLeafTexture(),
    alphaTest: 0.42,
    roughness: 0.82,
    flatShading: true,
  });

  foliageMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader = `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hFactor = clamp(position.y * 0.14, 0.0, 1.5);
      float instPhase = 0.0;
      #ifdef USE_INSTANCING
        instPhase = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.23;
      #endif
      transformed.x += sin(uTime * 2.2 + instPhase) * uWindStrength * 0.25 * hFactor;
      `
    );
  };

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  trunkInst.castShadow = true;
  foliageInst.castShadow = true;

  let placedTrees = 0;
  // Place neat trees around all 4 sides of the big Sikdar Bari paved pond (-34, -258)
  const pondTrees = [
    { x: -49, z: -270 },
    { x: -34, z: -271 },
    { x: -19, z: -270 },
    { x: -49, z: -246 },
    { x: -19, z: -246 },
    { x: -18, z: -258 },
  ];
  pondTrees.forEach((pt) => {
    dummy.position.set(pt.x, 0, pt.z);
    dummy.rotation.set(0, pt.x, 0);
    dummy.scale.set(1.05, 1.05, 1.05);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    foliageInst.setMatrixAt(placedTrees, dummy.matrix);
    obstacles.push({ x: pt.x, z: pt.z, radius: 0.85 });
    placedTrees++;
  });

  // 4 Large Banyan Trees (বটগাছ) on both sides of Varpasha Bottola (z ≈ -1855)
  const banyanCoords = [
    { x: 486, z: -1845 },
    { x: 486, z: -1868 },
    { x: 518, z: -1845 },
    { x: 518, z: -1868 },
  ];
  banyanCoords.forEach((bc) => {
    dummy.position.set(bc.x, 0, bc.z);
    dummy.rotation.set(0, bc.z, 0);
    dummy.scale.set(2.1, 1.85, 2.1);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    foliageInst.setMatrixAt(placedTrees, dummy.matrix);
    obstacles.push({ x: bc.x, z: bc.z, radius: 1.5 });
    placedTrees++;
  });

  // Dense Jungle West of Sarder Bari Road Board: ছাড়া বাড়ি জঙ্গল (x: -140..-185, z: -10..-45)
  for (let j = 0; j < 22 && placedTrees < treeCount; j++) {
    const jx = -142 - ((j * 7) % 42);
    const jz = -14 - ((j * 11) % 30);
    if (distToSegments(jx, jz, roadSegments) < 6.5) continue;
    const scale = 1.0 + (j % 4) * 0.22;
    dummy.position.set(jx, 0, jz);
    dummy.rotation.set(0, j * 1.1, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    foliageInst.setMatrixAt(placedTrees, dummy.matrix);
    obstacles.push({ x: jx, z: jz, radius: 0.85 * scale });
    placedTrees++;
  }

  for (let i = 0; i < 9500 && placedTrees < treeCount; i++) {
    const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 4200 - 1500;
    const z = ((Math.sin(i * 78.233) * 43758.5453) % 1) * 4200 - 2100;
    const dRoad = distToSegments(x, z, roadSegments);
    const nearLandmark = landmarks.some((lm) => Math.hypot(x - lm.x, z - lm.z) < 26);
    const nearHouse = houses.some((h) => Math.hypot(x - h.x, z - h.z) < 12);
    const inPond = ponds.some((p) => Math.abs(x - p.x) < p.w * 0.75 && Math.abs(z - p.z) < p.d * 0.75);
    const inPlayground =
      Math.abs(x - playground.x) < playground.w * 0.65 && Math.abs(z - playground.z) < playground.d * 0.65;
    if (dRoad < 11 || nearLandmark || nearHouse || inPond || inPlayground) continue;

    const scale = 0.75 + (i % 7) * 0.12;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    foliageInst.setMatrixAt(placedTrees, dummy.matrix);
    obstacles.push({ x, z, radius: 0.8 * scale });
    placedTrees++;
  }
  trunkInst.count = placedTrees;
  foliageInst.count = placedTrees;
  worldGroup.add(trunkInst, foliageInst); chunkDetailMeshes.push(trunkInst, foliageInst);

  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d8c3f });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0 });

  // Faceless Pedestrians walking PARALLEL along road shoulders across the whole map
  const peopleList = [];
  const headGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const torsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  const lowerGeo = new THREE.BoxGeometry(0.38, 0.68, 0.24);
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd69e72, roughness: 0.85 });

  function spawnRoadWalker(seg, tPos, side, topColor, bottomColor, shoulderDist = 5.4) {
    const segLen = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
    if (segLen < 12) return;
    const dx = (seg.x2 - seg.x1) / segLen;
    const dz = (seg.z2 - seg.z1) / segLen;
    const px = -dz;
    const pz = dx;

    const baseX = seg.x1 + dx * (segLen * tPos) + px * side * shoulderDist;
    const baseZ = seg.z1 + dz * (segLen * tPos) + pz * side * shoulderDist;

    const g = new THREE.Group();
    const lower = new THREE.Mesh(lowerGeo, new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.85 }));
    lower.position.y = 0.34;
    const torso = new THREE.Mesh(torsoGeo, new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.8 }));
    torso.position.y = 0.9;
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.38;
    g.add(lower, torso, head);
    g.position.set(baseX, 0, baseZ);
    worldGroup.add(g);

    peopleList.push({
      mesh: g,
      baseX,
      baseZ,
      dx,
      dz,
      walkDir: side > 0 ? 1 : -1,
      walkOffset: 0,
      maxWalk: Math.min(8, segLen * 0.28),
      phase: Math.random() * Math.PI * 2,
    });
  }

  const shirtColors = [0xfef08a, 0x93c5fd, 0xfca5a5, 0xf8fafc, 0x86efac];
  const lungiColors = [0x1e3a8a, 0x7f1d1d, 0x065f46, 0x581c87, 0x334155];

  // Distribute ~70 walkers along road shoulders across the map
  let spawnedWalkers = 0;
  for (let i = 0; i < roadSegments.length && spawnedWalkers < 70; i++) {
    const seg = roadSegments[i];
    const segLen = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
    if (segLen < 18) continue;

    // Near schools/colleges -> spawn students (Girls Pink+Blue, Boys White+Blue)
    const nearSchool =
      Math.hypot(seg.x1 + 5, seg.z1 + 21) < 90 ||
      Math.hypot(seg.x1 + 60, seg.z1 + 335) < 80 ||
      Math.hypot(seg.x1 + 330, seg.z1 + 3950) < 120 ||
      Math.hypot(seg.x1 - 650, seg.z1 + 155) < 90;

    if (!nearSchool && i % 3 !== 0) continue;

    const side = i % 2 === 0 ? 1 : -1;
    const isHighway = seg.x1 > 400 && seg.x2 > 400 && Math.abs(seg.z2 - seg.z1) > Math.abs(seg.x2 - seg.x1);
    const shoulderDist = isHighway ? 8.8 : 5.2;

    if (nearSchool) {
      const isGirl = spawnedWalkers % 2 === 0;
      spawnRoadWalker(seg, 0.5, side, isGirl ? 0xf472b6 : 0xf8fafc, isGirl ? 0x1d4ed8 : 0x1e3a8a, shoulderDist);
    } else {
      spawnRoadWalker(
        seg,
        0.35 + (i % 3) * 0.15,
        side,
        shirtColors[spawnedWalkers % shirtColors.length],
        lungiColors[spawnedWalkers % lungiColors.length],
        shoulderDist
      );
    }
    spawnedWalkers++;
  }

  // ================= Visual upgrade pass (additions only) =================
  // Spatial grid over road segments so clearance checks stay fast on mobile.
  const roadGrid = new Map();
  const GRID_CELL = 60;
  roadSegments.forEach((s) => {
    const minGx = Math.floor(Math.min(s.x1, s.x2) / GRID_CELL);
    const maxGx = Math.floor(Math.max(s.x1, s.x2) / GRID_CELL);
    const minGz = Math.floor(Math.min(s.z1, s.z2) / GRID_CELL);
    const maxGz = Math.floor(Math.max(s.z1, s.z2) / GRID_CELL);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const key = `${gx},${gz}`;
        if (!roadGrid.has(key)) roadGrid.set(key, []);
        roadGrid.get(key).push(s);
      }
    }
  });
  function roadClearance(x, z) {
    const gx = Math.floor(x / GRID_CELL);
    const gz = Math.floor(z / GRID_CELL);
    let minD = Infinity;
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const cell = roadGrid.get(`${ix},${iz}`);
        if (!cell) continue;
        const d = distToSegments(x, z, cell);
        if (d < minD) minD = d;
      }
    }
    return minD;
  }
  const vRand = seededRand(20261229);
  function spotFree(x, z, roadDist, landmarkDist = 20) {
    if (roadClearance(x, z) < roadDist) return false;
    if (landmarks.some((lm) => Math.hypot(x - lm.x, z - lm.z) < landmarkDist)) return false;
    if (houses.some((h) => Math.hypot(x - h.x, z - h.z) < 11)) return false;
    if (ponds.some((p) => Math.abs(x - p.x) < p.w * 0.75 && Math.abs(z - p.z) < p.d * 0.75)) return false;
    if (Math.abs(x - playground.x) < playground.w * 0.7 && Math.abs(z - playground.z) < playground.d * 0.7)
      return false;
    if (x > -2810 && x < -2730 && z > -985 && z < -785) return false; // St Alfred's field
    if (x > -190 && x < 480 && Math.abs(z - 3620) < 16) return false; // Entrance Avenue corridor
    if (distToSegments(x, z, riverSegments) < 46) return false;
    return true;
  }
  // Sample a point beside a random road segment (village corridors, not empty farmland)
  function roadsidePoint(minOff, maxOff) {
    for (let tries = 0; tries < 12; tries++) {
      const s = roadSegments[Math.floor(vRand() * roadSegments.length)];
      const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
      if (len < 6) continue;
      const t = vRand();
      const dx = (s.x2 - s.x1) / len;
      const dz = (s.z2 - s.z1) / len;
      const side = vRand() < 0.5 ? 1 : -1;
      const off = minOff + vRand() * (maxOff - minOff);
      const x = s.x1 + dx * len * t + -dz * side * off;
      const z = s.z1 + dz * len * t + dx * side * off;
      if (Math.abs(x) > 2400 || z > 700 || z < -4600) continue;
      return { x, z };
    }
    return null;
  }

  // --- Extra broadleaf trees: second canopy layer + colour variation ---
  const EXTRA_TREES = 650;
  const extraTrunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, EXTRA_TREES);
  const extraCanopyInst = new THREE.InstancedMesh(foliageGeo, foliageMat, EXTRA_TREES);
  const canopy2Geo = new THREE.DodecahedronGeometry(1.65, 1);
  canopy2Geo.translate(0.9, 6.6, 0.4);
  const extraCanopy2Inst = new THREE.InstancedMesh(canopy2Geo, foliageMat, EXTRA_TREES);
  extraTrunkInst.castShadow = true;
  extraCanopyInst.castShadow = true;
  extraCanopy2Inst.castShadow = true;
  let extraPlaced = 0;
  for (let i = 0; i < 9000 && extraPlaced < EXTRA_TREES; i++) {
    const p = i % 3 === 0 ? roadsidePoint(13, 60) : { x: vRand() * 3600 - 1400, z: vRand() * 5000 - 4500 };
    if (!p || !spotFree(p.x, p.z, 11)) continue;
    const scale = 0.8 + vRand() * 0.85;
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, vRand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale * (0.9 + vRand() * 0.35), scale);
    dummy.updateMatrix();
    extraTrunkInst.setMatrixAt(extraPlaced, dummy.matrix);
    extraCanopyInst.setMatrixAt(extraPlaced, dummy.matrix);
    extraCanopy2Inst.setMatrixAt(extraPlaced, dummy.matrix);
    const tint = new THREE.Color().setHSL(0.29 + vRand() * 0.06, 0.45, 0.72 + vRand() * 0.28);
    extraCanopyInst.setColorAt(extraPlaced, tint);
    extraCanopy2Inst.setColorAt(extraPlaced, tint);
    obstacles.push({ x: p.x, z: p.z, radius: 0.8 * scale });
    extraPlaced++;
  }
  extraTrunkInst.count = extraPlaced;
  extraCanopyInst.count = extraPlaced;
  extraCanopy2Inst.count = extraPlaced;
  if (extraCanopyInst.instanceColor) extraCanopyInst.instanceColor.needsUpdate = true;
  if (extraCanopy2Inst.instanceColor) extraCanopy2Inst.instanceColor.needsUpdate = true;
  worldGroup.add(extraTrunkInst, extraCanopyInst, extraCanopy2Inst); chunkDetailMeshes.push(extraTrunkInst, extraCanopyInst, extraCanopy2Inst);

  // --- Palm / coconut trees (very Bakerganj) ---
  const PALMS = 420;
  const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.3, 7.5, 6);
  palmTrunkGeo.translate(0, 3.75, 0);
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, PALMS);
  // Fronds: 7 flattened, drooping cones merged into one geometry
  const frondParts = [];
  for (let f = 0; f < 7; f++) {
    const cone = new THREE.ConeGeometry(0.55, 4.4, 4);
    cone.scale(1, 1, 0.16);
    cone.translate(0, 2.2, 0);
    cone.rotateX(1.95);
    cone.rotateY((f / 7) * Math.PI * 2);
    cone.translate(0, 7.5, 0);
    frondParts.push(cone);
  }
  const frondGeo = mergeGeometriesSimple(frondParts);
  const palmFrondInst = new THREE.InstancedMesh(frondGeo, foliageMat, PALMS);
  palmTrunkInst.castShadow = true;
  palmFrondInst.castShadow = true;
  let palmsPlaced = 0;
  for (let i = 0; i < 7000 && palmsPlaced < PALMS; i++) {
    const p = roadsidePoint(12, 55);
    if (!p || !spotFree(p.x, p.z, 10.5)) continue;
    const scale = 0.8 + vRand() * 0.55;
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set((vRand() - 0.5) * 0.14, vRand() * Math.PI * 2, (vRand() - 0.5) * 0.14);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(palmsPlaced, dummy.matrix);
    palmFrondInst.setMatrixAt(palmsPlaced, dummy.matrix);
    const tint = new THREE.Color().setHSL(0.31 + vRand() * 0.05, 0.5, 0.78 + vRand() * 0.22);
    palmFrondInst.setColorAt(palmsPlaced, tint);
    obstacles.push({ x: p.x, z: p.z, radius: 0.55 * scale });
    palmsPlaced++;
  }
  palmTrunkInst.count = palmsPlaced;
  palmFrondInst.count = palmsPlaced;
  if (palmFrondInst.instanceColor) palmFrondInst.instanceColor.needsUpdate = true;
  worldGroup.add(palmTrunkInst, palmFrondInst); chunkDetailMeshes.push(palmTrunkInst, palmFrondInst);

  // --- Grass tufts along roadsides + around spawn/school (uses existing grassMat) ---
  grassMat.vertexColors = true;
  grassMat.side = THREE.DoubleSide;
  // Thin blades shade very dark; a soft emissive keeps them readable in daylight
  grassMat.emissive = new THREE.Color(0x33551f);
  grassMat.emissiveIntensity = 0.85;
  grassMat.roughness = 0.95;
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader = `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float gPhase = 0.0;
      #ifdef USE_INSTANCING
        gPhase = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.27;
      #endif
      transformed.x += sin(uTime * 2.6 + gPhase) * uWindStrength * 0.09 * clamp(position.y, 0.0, 1.0);
      `
    );
  };
  const GRASS = 6500;
  const grassInst = new THREE.InstancedMesh(createGrassTuftGeometry(), grassMat, GRASS);
  let grassPlaced = 0;
  for (let i = 0; i < 26000 && grassPlaced < GRASS; i++) {
    let p;
    if (i % 5 === 0) {
      // Dense clusters near spawn + Jamina School so the start area looks lush
      const c = i % 10 === 0 ? spawnPoint : { x: -5, z: 10 };
      p = { x: c.x + (vRand() - 0.5) * 190, z: c.z + (vRand() - 0.5) * 190 };
    } else {
      p = roadsidePoint(8.6, 26);
    }
    if (!p || roadClearance(p.x, p.z) < 8.4) continue;
    if (p.x > 390 && p.x < 540 && p.z > 3180 && p.z < 5380) continue; // Payra bridge deck
    if (ponds.some((pd) => Math.abs(p.x - pd.x) < pd.w * 0.6 && Math.abs(p.z - pd.z) < pd.d * 0.6)) continue;
    if (inPlaygroundRect(p.x, p.z)) continue; // no grass on playgrounds/fields
    const scale = 0.55 + vRand() * 1.05;
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, vRand() * Math.PI, 0);
    dummy.scale.set(scale, scale * (0.8 + vRand() * 0.7), scale);
    dummy.updateMatrix();
    grassInst.setMatrixAt(grassPlaced, dummy.matrix);
    grassPlaced++;
  }
  grassInst.count = grassPlaced;
  grassInst.userData.viewDist = 430;
  worldGroup.add(grassInst); chunkDetailMeshes.push(grassInst);

  // --- Bushes / hedges ---
  const BUSHES = 750;
  const bushGeo = new THREE.DodecahedronGeometry(0.95, 1);
  bushGeo.scale(1.25, 0.72, 1.25);
  bushGeo.translate(0, 0.55, 0);
  const bushInst = new THREE.InstancedMesh(bushGeo, foliageMat, BUSHES);
  bushInst.castShadow = true;
  let bushesPlaced = 0;
  for (let i = 0; i < 9000 && bushesPlaced < BUSHES; i++) {
    const p = roadsidePoint(9.5, 34);
    if (!p || !spotFree(p.x, p.z, 9, 15)) continue;
    const scale = 0.7 + vRand() * 1.5;
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, vRand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    bushInst.setMatrixAt(bushesPlaced, dummy.matrix);
    bushInst.setColorAt(
      bushesPlaced,
      new THREE.Color().setHSL(0.3 + vRand() * 0.05, 0.5, 0.66 + vRand() * 0.3)
    );
    bushesPlaced++;
  }
  bushInst.count = bushesPlaced;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.userData.viewDist = 560;
  worldGroup.add(bushInst); chunkDetailMeshes.push(bushInst);

  // --- Rice-field / crop patches (flat, under road ribbons so they never cover asphalt) ---
  const fieldColors = [0x57a047, 0x6db356, 0x86c15e, 0x4c9440, 0xa8c256, 0x7fb069];
  const FIELDS = 150;
  const fieldGeo = new THREE.PlaneGeometry(1, 1);
  fieldGeo.rotateX(-Math.PI / 2);
  const fieldMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
  const fieldInst = new THREE.InstancedMesh(fieldGeo, fieldMat, FIELDS);
  fieldInst.receiveShadow = true;
  let fieldsPlaced = 0;
  const fieldPlacements = [];
  for (let i = 0; i < 4000 && fieldsPlaced < FIELDS; i++) {
    const p = roadsidePoint(48, 190);
    if (!p || roadClearance(p.x, p.z) < 42) continue;
    if (landmarks.some((lm) => Math.hypot(p.x - lm.x, p.z - lm.z) < 55)) continue;
    if (distToSegments(p.x, p.z, riverSegments) < 70) continue;
    const fRot = (Math.floor(vRand() * 4) * Math.PI) / 2 + (vRand() - 0.5) * 0.2;
    const fW = 34 + vRand() * 46;
    const fD = 26 + vRand() * 40;
    fieldPlacements.push({ x: p.x, z: p.z, w: fW, d: fD, rot: fRot });
    dummy.position.set(p.x, 0.02, p.z);
    dummy.rotation.set(0, fRot, 0);
    dummy.scale.set(fW, 1, fD);
    dummy.updateMatrix();
    fieldInst.setMatrixAt(fieldsPlaced, dummy.matrix);
    fieldInst.setColorAt(fieldsPlaced, new THREE.Color(fieldColors[fieldsPlaced % fieldColors.length]));
    fieldsPlaced++;
  }
  fieldInst.count = fieldsPlaced;
  if (fieldInst.instanceColor) fieldInst.instanceColor.needsUpdate = true;
  fieldInst.userData.viewDist = 1150;
  fieldInst.userData.isField = true;
  worldGroup.add(fieldInst); chunkDetailMeshes.push(fieldInst);

  // --- Street lights along the highway (bulbMat already glows at night via environment) ---
  const lampSpots = [];
  trunkPaths.forEach((pts) => {
    let acc = 0;
    let side = 1;
    for (let i = 1; i < pts.length && lampSpots.length < 240; i++) {
      const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      acc += segLen;
      if (acc < 55) continue;
      acc = 0;
      side *= -1;
      const dx = (pts[i].x - pts[i - 1].x) / (segLen || 1);
      const dz = (pts[i].z - pts[i - 1].z) / (segLen || 1);
      const x = pts[i].x + -dz * side * 9.6;
      const z = pts[i].z + dx * side * 9.6;
      if (roadClearance(x, z) < 8.6) continue;
      lampSpots.push({ x, z, rotY: Math.atan2(-dx * side, -dz * side) });
    }
  });
  if (lampSpots.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 6.4, 6);
    poleGeo.translate(0, 3.2, 0);
    const armGeo = new THREE.BoxGeometry(0.12, 0.12, 2.2);
    armGeo.translate(0, 6.35, 1.0);
    const bulbGeo = new THREE.SphereGeometry(0.24, 10, 8);
    bulbGeo.translate(0, 6.22, 2.0);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.4 });
    const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, lampSpots.length);
    const armInst = new THREE.InstancedMesh(armGeo, steelMat, lampSpots.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampSpots.length);
    poleInst.castShadow = true;
    lampSpots.forEach((l, idx) => {
      dummy.position.set(l.x, 0, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
      armInst.setMatrixAt(idx, dummy.matrix);
      bulbInst.setMatrixAt(idx, dummy.matrix);
      obstacles.push({ x: l.x, z: l.z, radius: 0.4 });
    });
    poleInst.userData.viewDist = 720; armInst.userData.viewDist = 720; bulbInst.userData.viewDist = 720;
    worldGroup.add(poleInst, armInst, bulbInst); chunkDetailMeshes.push(poleInst, armInst, bulbInst);
  }


  // ================= Payra (Lebukhali) Bridge + Lebukhali Nagar =================
  // Bridge carriageways in OSM: x~448..471, z 3219..5256 (north approach -> south toll).
  // Car stays on the flat road ribbon; structure is visual around/above it.
  {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.85 });
    const concreteDark = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9 });
    const cableMat = new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.95 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    // Exact Payra Bridge centerline following Way 280432694: (454.0, 3787.6) -> (465.1, 4927.9) -> (471.1, 5254.5)
    const bridgePts = [
      { x: 454.0, z: 3787.6 },
      { x: 465.1, z: 4927.9 },
      { x: 471.1, z: 5254.5 },
    ];
    const bridgeXAtZ = (z) => {
      if (z <= 4927.9) {
        const t = Math.max(0, Math.min(1, (z - 3787.6) / (4927.9 - 3787.6)));
        return 454.0 + t * (465.1 - 454.0);
      }
      const t = Math.max(0, Math.min(1, (z - 4927.9) / (5254.5 - 4927.9)));
      return 465.1 + t * (471.1 - 465.1);
    };
    const BZ0 = 3760, BZ1 = 5254;

    // White-stone / concrete approach shoulders on BOTH sides of the main C&B road leading to Payra Bridge Gate
    const approachPts = [
      { x: 508.5, z: 3260 },
      { x: 496.5, z: 3354 },
      { x: 489.0, z: 3402 },
      { x: 469.1, z: 3542 },
      { x: 456.8, z: 3683 },
      { x: 454.0, z: 3788 },
    ];
    const approachShoulderMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
    const approachShoulderMesh = createRoadRibbon(approachPts, 34, 0.09, approachShoulderMat, 0.14);
    if (approachShoulderMesh) worldGroup.add(approachShoulderMesh);

    // Vibrant blue Payra River: East side starts at z=3760; West side starts south of Cantonment Road (z=4020) so Lebukhali Nagar entrance stays dry!
    const riverEast = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1260), pondWaterMat);
    riverEast.rotation.x = -Math.PI / 2;
    riverEast.position.set(1425, 0.02, 4390);
    riverEast.receiveShadow = true;
    const riverWestNorth = new THREE.Mesh(new THREE.PlaneGeometry(345, 880), pondWaterMat);
    riverWestNorth.rotation.x = -Math.PI / 2;
    riverWestNorth.position.set(275, 0.02, 4460);
    const riverWestSouth = new THREE.Mesh(new THREE.PlaneGeometry(1400, 880), pondWaterMat);
    riverWestSouth.rotation.x = -Math.PI / 2;
    riverWestSouth.position.set(-255, 0.02, 4590);
    riverWestSouth.receiveShadow = true;
    const riverUnder = new THREE.Mesh(new THREE.PlaneGeometry(70, 1260), pondWaterMat);
    riverUnder.rotation.x = -Math.PI / 2;
    riverUnder.position.set(462, 0.012, 4390);
    worldGroup.add(riverEast, riverWestNorth, riverWestSouth, riverUnder);

    // Very Wide 36m white concrete bridge deck centered on the 20m asphalt bridge ribbon (y=0.06)
    const bridgeDeckMesh = createRoadRibbon(bridgePts, 36, 0.06, whiteMat, 0.1);
    if (bridgeDeckMesh) worldGroup.add(bridgeDeckMesh);

    // Deck edge girders + piers centered on bridgeXAtZ(zc)
    for (let zc = BZ0 + 200; zc < BZ1; zc += 400) {
      const cx = bridgeXAtZ(zc);
      const g = new THREE.Group();
      g.position.set(cx, 0, zc);
      g.userData.viewDist = 1600;
      [-18.2, 18.2].forEach((dx) => {
        const girder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 402), concreteDark);
        girder.position.set(dx, -0.9, 0);
        g.add(girder);
      });
      [-14.5, 14.5].forEach((dx) => {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.5, 9, 10), concreteMat);
        pier.position.set(dx, -4.2, 0);
        g.add(pier);
      });
      const pierBeam = new THREE.Mesh(new THREE.BoxGeometry(33, 2.0, 3.2), concreteMat);
      pierBeam.position.set(0, -1.5, 0);
      g.add(pierBeam);
      worldGroup.add(g); chunkGroups.push(g);
    }

    // White guard barriers along both outer edges of the wide 36m bridge deck
    const barrierGeo = new THREE.BoxGeometry(0.75, 1.15, 11.6);
    barrierGeo.translate(0, 0.58, 0);
    const barrierSpots = [];
    for (let z = BZ0; z < BZ1; z += 12) {
      const cx = bridgeXAtZ(z);
      barrierSpots.push({ x: cx - 17.4, z }, { x: cx + 17.4, z });
    }
    const barrierInst = new THREE.InstancedMesh(barrierGeo, whiteMat, barrierSpots.length);
    barrierSpots.forEach((s, i) => {
      dummy.position.set(s.x, 0.1, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barrierInst.setMatrixAt(i, dummy.matrix);
      barrierInst.setColorAt(i, whiteCol);
    });
    if (barrierInst.instanceColor) barrierInst.instanceColor.needsUpdate = true;
    barrierInst.userData.viewDist = 1100;
    worldGroup.add(barrierInst); chunkDetailMeshes.push(barrierInst);

    // Bridge streetlights along both outer edges (bulbMat glows at night)
    const bLampSpots = [];
    for (let z = BZ0 + 40; z < BZ1; z += 80) bLampSpots.push(z);
    const bPoleGeo = new THREE.CylinderGeometry(0.12, 0.18, 9.5, 6); bPoleGeo.translate(0, 4.75, 0);
    const bArmGeo = new THREE.BoxGeometry(3.2, 0.14, 0.14); bArmGeo.translate(0, 9.4, 0);
    const bBulbGeo = new THREE.SphereGeometry(0.3, 10, 8); bBulbGeo.translate(0, 9.2, 0);
    const steelMat2 = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.4 });
    const bPoleInst = new THREE.InstancedMesh(bPoleGeo, steelMat2, bLampSpots.length * 2);
    const bArmInst = new THREE.InstancedMesh(bArmGeo, steelMat2, bLampSpots.length * 2);
    const bBulbInst = new THREE.InstancedMesh(bBulbGeo, bulbMat, bLampSpots.length * 2);
    let bi = 0, bb = 0;
    bLampSpots.forEach((z) => {
      const cx = bridgeXAtZ(z);
      [-17.5, 17.5].forEach((dx) => {
        dummy.position.set(cx + dx, 0, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bPoleInst.setMatrixAt(bi, dummy.matrix); bArmInst.setMatrixAt(bi, dummy.matrix); bi++;
        const inward = dx < 0 ? 1.4 : -1.4;
        dummy.position.set(cx + dx + inward, 0, z); dummy.updateMatrix();
        bBulbInst.setMatrixAt(bb++, dummy.matrix);
      });
    });
    [bPoleInst, bArmInst, bBulbInst].forEach((m) => { m.userData.viewDist = 1200; worldGroup.add(m); chunkDetailMeshes.push(m); });

    // Two cable-stayed (ঝুলন্ত) pylons centered on bridgeXAtZ(pz)
    [4250, 4820].forEach((pz) => {
      const cx = bridgeXAtZ(pz);
      const g = new THREE.Group();
      g.position.set(cx, 0, pz);
      g.userData.viewDist = 2600;
      const cablePts = [];
      [-18.8, 18.8].forEach((dx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(2.8, 76, 3.8), concreteMat);
        leg.position.set(dx, 38, 0);
        leg.castShadow = true;
        g.add(leg);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.5, 4), redMat);
        cap.position.set(dx, 78.6, 0);
        cap.rotation.y = Math.PI / 4;
        g.add(cap);
        obstacles.push({ x: cx + dx, z: pz, radius: 2.4 });
        // Fan white stay cables from upper pylon to bridge edges in both directions
        for (let k = 0; k < 9; k++) {
          const topY = 44 + k * 3.5;
          const reach = 45 + k * 36;
          [-1, 1].forEach((dir) => {
            cablePts.push(new THREE.Vector3(dx, topY, 0));
            cablePts.push(new THREE.Vector3(dx * 0.9, 1.2, dir * reach));
          });
        }
      });
      // Cross beams high above traffic
      [24, 52].forEach((y) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(40.5, 2.6, 3.4), concreteMat);
        beam.position.set(0, y, 0);
        beam.castShadow = true;
        g.add(beam);
      });
      const cables = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(cablePts),
        cableMat
      );
      g.add(cables);
      worldGroup.add(g);
      chunkGroups.push(g);
    });

    // Very Wide Grand Payra Bridge Gate spanning main C&B road + BOTH white-stone shoulders (56m wide!)
    {
      const gx = bridgeXAtZ(3745);
      const g = new THREE.Group();
      g.position.set(gx, 0, 3745);
      g.userData.viewDist = 2600;
      [-27, 27].forEach((dx) => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.8, 38, 12), concreteMat);
        tower.position.set(dx, 19, 0); tower.castShadow = true; g.add(tower);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), redMat);
        dome.position.set(dx, 38, 0); g.add(dome);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 5.2, 8), yellowMat);
        spire.position.set(dx, 44, 0); g.add(spire);
        obstacles.push({ x: gx + dx, z: 3745, radius: 3.8 });
      });
      [28, 35].forEach((y) => {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(57, 3.4, 3.2), concreteMat);
        arch.position.set(0, y, 0); arch.castShadow = true; g.add(arch);
      });
      const sign = createSignboardSprite('পায়রা সেতু • Payra Bridge', '#14532d', '#facc15');
      sign.scale.set(46, 9.2, 1);
      sign.position.set(0, 44, 0);
      g.add(sign);
      worldGroup.add(g); chunkGroups.push(g);
    }
    // Zone 4 satellite: toll canopy just south of bridge (z~5330).
    {
      const tx = 472;
      const toll = new THREE.Group();
      toll.position.set(tx, 0, 5330);
      toll.userData.viewDist = 1400;
      [-15, 15].forEach((dx) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7, 1.2), concreteMat);
        pillar.position.set(dx, 3.5, 0); pillar.castShadow = true; toll.add(pillar);
        obstacles.push({ x: tx + dx, z: 5330, radius: 1.0 });
      });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(34, 0.7, 12),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.55 }));
      canopy.position.set(0, 7.3, 0); canopy.castShadow = true; toll.add(canopy);
      const tollSign = createSignboardSprite('টোল প্লাজা • Toll Plaza', '#0c4a6e', '#facc15');
      tollSign.scale.set(26, 5.7, 1);
      tollSign.position.set(0, 10.6, 0);
      toll.add(tollSign);
      worldGroup.add(toll); chunkGroups.push(toll);
    }
    console.info('[bridge] Single-road Payra/Lebukhali bridge + blue river added');
  }

  // --- Lebukhali Nagar: interior buildings, lawns, gate, hospital ---
  {
    const cantGroup = new THREE.Group();
    cantGroup.position.set(-260, 0, 3650);
    cantGroup.userData.viewDist = 1700;
    const facade2 = facadeMaterial(0xffffff, 2, 0.75);
    const facade1 = facadeMaterial(0xffffff, 1, 0.75);
    const roofMats = [0x9f1239, 0x065f46, 0x334155, 0x92400e].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })
    );
    const wallTints = [0xffffff, 0xfef3c7, 0xdbeafe, 0xdcfce7, 0xfce7f3];
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x4c9a45, roughness: 0.95 });
    const cRand = seededRand(777001);
    let cantBuildings = 0;

    // Internal grid + Entrance Avenue roads are built earlier (lebukhaliRoads)
    // so the clearance grid knows them before any placement happens.

    // Rows of nice buildings, kept clear of every road + hospital footprint
    for (let gx = -620; gx <= 60; gx += 56) {
      for (let gz = 3340; gz <= 4020; gz += 62) {
        const x = gx + (cRand() - 0.5) * 18;
        const z = gz + (cRand() - 0.5) * 18;
        if (roadClearance(x, z) < 24) continue;
        if (Math.abs(z - 3620) < 26) continue; // Entrance Avenue corridor clear of buildings
        if (x > -340 && x < -170 && z > 3900 && z < 4070) continue; // hospital
        if (cRand() < 0.22) continue; // leave lawns/gaps
        const floors = 5 + Math.floor(cRand() * 6); // 5-10 story tall cantonment buildings
        const w = 20 + cRand() * 12;
        const d = 13 + cRand() * 6;
        const h = floors * 3.4;
        const mat = facade2.clone();
        mat.map = facade2.map.clone();
        mat.map.wrapT = THREE.RepeatWrapping;
        mat.map.repeat.set(1, Math.max(1, floors / 2));
        mat.map.needsUpdate = true;
        mat.color = new THREE.Color(wallTints[Math.floor(cRand() * wallTints.length)]);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        b.position.set(x + 260, h / 2, z - 3650);
        b.rotation.y = (Math.floor(cRand() * 4) * Math.PI) / 2;
        b.castShadow = true; b.receiveShadow = true;
        cantGroup.add(b);
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(w + 1.4, 0.7, d + 1.4),
          roofMats[Math.floor(cRand() * roofMats.length)]
        );
        roof.position.set(x + 260, h + 0.35, z - 3650);
        roof.rotation.y = b.rotation.y;
        cantGroup.add(roof);
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w + 16, d + 16), lawnMat);
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(x + 260, 0.05, z - 3650);
        lawn.receiveShadow = true;
        cantGroup.add(lawn);
        obstacles.push({ x, z, radius: Math.max(w, d) * 0.55 });
        cantBuildings++;
      }
    }

    // Parade ground / lawn + trees inside cantonment
    const parade = buildPlayground(-450, 3650, 90, 60, 'লেবুখালী নগর মাঠ');
    worldGroup.add(parade); chunkGroups.push(parade);
    const cTreeTrunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.22, 0.42, 3.6, 6).translate(0, 1.8, 0), trunkMat, 260
    );
    const cTreeTop = new THREE.InstancedMesh(foliageGeo, foliageMat, 260);
    let cTrees = 0;
    for (let i = 0; i < 3000 && cTrees < 260; i++) {
      const x = -680 + cRand() * 820;
      const z = 3260 + cRand() * 880;
      if (roadClearance(x, z) < 10) continue;
      if (x > -190 && Math.abs(z - 3620) < 16) continue; // Entrance Avenue corridor
      const s = 0.9 + cRand() * 0.7;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, cRand() * 6.28, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      cTreeTrunk.setMatrixAt(cTrees, dummy.matrix);
      cTreeTop.setMatrixAt(cTrees, dummy.matrix);
      obstacles.push({ x, z, radius: 0.85 * s });
      cTrees++;
    }
    cTreeTrunk.count = cTrees; cTreeTop.count = cTrees;
    cTreeTrunk.castShadow = true; cTreeTop.castShadow = true;
    cTreeTrunk.userData.viewDist = 1000; cTreeTop.userData.viewDist = 1000;
    worldGroup.add(cTreeTrunk, cTreeTop); chunkDetailMeshes.push(cTreeTrunk, cTreeTop);

    // Boundary Wall: solid everywhere except the Entrance Avenue opening at (90,3620)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 });
    const addWallWithRoadGaps = (x1, z1, x2, z2) => {
      const totalLen = Math.hypot(x2 - x1, z2 - z1);
      const stepLen = 10;
      const steps = Math.max(1, Math.ceil(totalLen / stepLen));
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const sx1 = x1 + (x2 - x1) * t0;
        const sz1 = z1 + (z2 - z1) * t0;
        const sx2 = x1 + (x2 - x1) * t1;
        const sz2 = z1 + (z2 - z1) * t1;
        const mx = (sx1 + sx2) * 0.5;
        const mz = (sz1 + sz2) * 0.5;
        if (Math.hypot(mx - 90, mz - 3620) < 10) continue; // Only opening: Entrance Avenue (90,3620), 12m wide
        const segLen = Math.hypot(sx2 - sx1, sz2 - sz1);
        const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, 2.6, 0.6), wallMat);
        m.position.set(mx + 260, 1.3, mz - 3650);
        m.rotation.y = -Math.atan2(sz2 - sz1, sx2 - sx1);
        m.castShadow = true;
        cantGroup.add(m);
        for (let k = 0; k <= 2; k++) {
          obstacles.push({ x: sx1 + (sx2 - sx1) * (k / 2), z: sz1 + (sz2 - sz1) * (k / 2), radius: 1.6 });
        }
      }
    };
    addWallWithRoadGaps(-690, 3240, -690, 4140);
    addWallWithRoadGaps(-690, 3240, 90, 3240);
    addWallWithRoadGaps(-690, 4140, 90, 4140);
    addWallWithRoadGaps(90, 3240, 90, 4140);

    // Entrance Avenue corridor fences: boundary opening (90,3620) to the
    // main gate on the C&B road west shoulder (440,3620). Fences sit 15m
    // either side of the avenue centreline, so the corridor is the only way in.
    [3605, 3635].forEach((fz) => {
      for (let fx = 90; fx < 440; fx += 10) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(10, 2.6, 0.6), wallMat);
        m.position.set(fx + 5 + 260, 1.3, fz - 3650);
        m.castShadow = true;
        cantGroup.add(m);
        obstacles.push({ x: fx + 5, z: fz, radius: 2.2 });
      }
    });

    // Main gate beside the C&B road, west shoulder at (440,3620): pillars
    // just outside the 12m avenue, beam + sign above, visible from highway.
    const gate = new THREE.Group();
    gate.position.set(440 + 260, 0, 3620 - 3650);
    [-7.5, 7.5].forEach((dz) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8.5, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.6 }));
      p.position.set(0, 4.25, dz); p.castShadow = true; gate.add(p);
      obstacles.push({ x: 440, z: 3620 + dz, radius: 1.2 });
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 17),
      new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.6 }));
    beam.position.set(0, 8.8, 0); gate.add(beam);
    const gSign = createSignboardSprite('লেবুখালী নগর গেট', '#14532d', '#facc15');
    gSign.scale.set(26, 5.7, 1);
    gSign.position.set(0, 12.4, 0);
    gate.add(gSign);
    cantGroup.add(gate);

    // Junction direction sign on the east shoulder facing highway traffic,
    // right at the avenue turning (opposite the Adorsho Gram road).
    const signGroup = new THREE.Group();
    signGroup.position.set(486 + 260, 0, 3586 - 3650);
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 }));
    signPole.position.set(0, 3.2, 0); signGroup.add(signPole);
    const dirSign = createSignboardSprite('← লেবুখালী নগর গেট', '#14532d', '#facc15');
    dirSign.scale.set(24, 5.2, 1);
    dirSign.position.set(0, 8.4, 0);
    signGroup.add(dirSign);
    cantGroup.add(signGroup);

    // hospital Barishal landmark building (OSM footprint centre ~-257,3985)
    const cmh = buildLandmarkStructure(
      { type: 'hospital', label: 'লেবুখালী নগর হাসপাতাল', x: -257, z: 3985, w: 64, d: 40 }, obstacles
    );
    worldGroup.add(cmh); chunkGroups.push(cmh);

    worldGroup.add(cantGroup); chunkGroups.push(cantGroup);
    console.info(`[lebukhali-nagar] buildings=${cantBuildings} trees=${cTrees}`);
  }


  // ================= Village realism + flavour pass =================
  // Everything here keeps clearance from road centrelines (roadClearance /
  // spotFree), preserves houses/roads/gates, and is instanced + chunk-split
  // (chunkDetailMeshes) or grouped (chunkGroups) for phone performance.
  const flavourCounts = {};
  const inNagarOrBridge = (x, z) =>
    (x > -700 && x < 110 && z > 3230 && z < 4150) || // Lebukhali Nagar interior
    (x > 360 && x < 580 && z > 3100 && z < 5450) || // Payra bridge deck
    (z > 4020 && z < 5050 && x > -960 && x < 2300); // Payra river span
  const clearSpot = (x, z, roadDist, lmDist = 20) =>
    !inNagarOrBridge(x, z) && spotFree(x, z, roadDist, lmDist);
  const fieldPoint = () => ({ x: vRand() * 3600 - 1600, z: vRand() * 5200 - 4600 });

  // Point beside a road (optionally near an anchor), facing the road.
  function roadsideSpot(minOff, maxOff, anchor = null, anchorR = 320) {
    for (let tries = 0; tries < 60; tries++) {
      const s = roadSegments[Math.floor(vRand() * roadSegments.length)];
      const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
      if (len < 8) continue;
      const t = 0.15 + vRand() * 0.7;
      const cx = s.x1 + (s.x2 - s.x1) * t;
      const cz = s.z1 + (s.z2 - s.z1) * t;
      if (anchor && Math.hypot(cx - anchor.x, cz - anchor.z) > anchorR) continue;
      if (Math.abs(cx) > 2600 || cz > 3400 || cz < -4700) continue;
      const dx = (s.x2 - s.x1) / len;
      const dz = (s.z2 - s.z1) / len;
      const side = vRand() < 0.5 ? 1 : -1;
      const off = minOff + vRand() * (maxOff - minOff);
      const x = cx + -dz * side * off;
      const z = cz + dx * side * off;
      if (inNagarOrBridge(x, z)) continue;
      return { x, z, rotY: Math.atan2(cx - x, cz - z) };
    }
    return null;
  }

  const discGeo = new THREE.CircleGeometry(1, 24);
  discGeo.rotateX(-Math.PI / 2);

  // --- Extra ponds (blue reflective discs + earthy rim, field spots) ---
  {
    const NEW_PONDS = 36;
    const rimGeo = new THREE.RingGeometry(0.9, 1.1, 24);
    rimGeo.rotateX(-Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x6d7c3f, roughness: 0.98 });
    const pondInst = new THREE.InstancedMesh(discGeo, pondWaterMat, NEW_PONDS);
    const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, NEW_PONDS);
    let placed = 0;
    for (let i = 0; i < 6000 && placed < NEW_PONDS; i++) {
      const p = i % 2 === 0 ? roadsidePoint(60, 230) : fieldPoint();
      if (!p) continue;
      const r = 7 + vRand() * 9;
      if (roadClearance(p.x, p.z) < r + 7) continue;
      if (!clearSpot(p.x, p.z, r + 7, 46)) continue;
      if (ponds.some((pd) => Math.hypot(p.x - pd.x, p.z - pd.z) < r + 20)) continue;
      const squash = 0.66 + vRand() * 0.42;
      const rot = vRand() * Math.PI;
      dummy.position.set(p.x, 0.045, p.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(r, 1, r * squash);
      dummy.updateMatrix();
      pondInst.setMatrixAt(placed, dummy.matrix);
      dummy.position.y = 0.032;
      dummy.updateMatrix();
      rimInst.setMatrixAt(placed, dummy.matrix);
      ponds.push({ x: p.x, z: p.z, w: r * 1.4, d: r * squash * 1.4 }); // minimap + later clearance
      placed++;
    }
    pondInst.count = placed;
    rimInst.count = placed;
    pondInst.userData.viewDist = 1050;
    rimInst.userData.viewDist = 1050;
    worldGroup.add(pondInst, rimInst);
    chunkDetailMeshes.push(pondInst, rimInst);
    flavourCounts.newPonds = placed;
  }

  // --- Ground colour variation patches (season-neutral muted discs) ---
  {
    const PATCHES = 460;
    const patchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1,
    });
    const patchInst = new THREE.InstancedMesh(discGeo, patchMat, PATCHES);
    const patchColors = [0x4a8a3e, 0x5d9a45, 0x6f9a4a, 0x8a9a52, 0x7a8a48, 0x3f7d38, 0x9aa05a];
    let placed = 0;
    for (let i = 0; i < 9000 && placed < PATCHES; i++) {
      const p = i % 3 === 0 ? fieldPoint() : roadsidePoint(22, 140);
      if (!p || inNagarOrBridge(p.x, p.z)) continue;
      const r = 8 + vRand() * 17;
      if (roadClearance(p.x, p.z) < r * 0.95) continue;
      if (distToSegments(p.x, p.z, riverSegments) < r + 34) continue;
      dummy.position.set(p.x, 0.012 + (placed % 5) * 0.002, p.z);
      dummy.rotation.set(0, vRand() * Math.PI, 0);
      dummy.scale.set(r, 1, r * (0.6 + vRand() * 0.55));
      dummy.updateMatrix();
      patchInst.setMatrixAt(placed, dummy.matrix);
      patchInst.setColorAt(placed, new THREE.Color(patchColors[placed % patchColors.length]));
      placed++;
    }
    patchInst.count = placed;
    if (patchInst.instanceColor) patchInst.instanceColor.needsUpdate = true;
    patchInst.receiveShadow = true;
    patchInst.userData.viewDist = 700;
    worldGroup.add(patchInst);
    chunkDetailMeshes.push(patchInst);
    flavourCounts.groundPatches = placed;
  }

  // --- Dirt/dust strips along road edges (instanced, offset by road class) ---
  {
    const trunkSegKeys = new Set();
    trunkPaths.forEach((pts) => {
      for (let i = 0; i < pts.length - 1; i++) {
        trunkSegKeys.add(
          `${pts[i].x.toFixed(1)},${pts[i].z.toFixed(1)},${pts[i + 1].x.toFixed(1)},${pts[i + 1].z.toFixed(1)}`
        );
      }
    });
    const spots = [];
    roadSegments.forEach((s) => {
      const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
      if (len < 16) return;
      const isTrunk = trunkSegKeys.has(
        `${s.x1.toFixed(1)},${s.z1.toFixed(1)},${s.x2.toFixed(1)},${s.z2.toFixed(1)}`
      );
      const off = isTrunk ? 8.4 : 5.3; // clear of asphalt half-width (7 / 3.75)
      const dx = (s.x2 - s.x1) / len;
      const dz = (s.z2 - s.z1) / len;
      for (let d = 7; d < len - 7; d += 15) {
        if (vRand() < 0.45) continue;
        [1, -1].forEach((side) => {
          const x = s.x1 + dx * d + -dz * side * off;
          const z = s.z1 + dz * d + dx * side * off;
          if (inNagarOrBridge(x, z) || Math.abs(x) > 2600 || z > 3400 || z < -4700) return;
          if (x > -190 && x < 480 && Math.abs(z - 3620) < 17) return; // Entrance Avenue corridor
          if (roadClearance(x, z) < off - 0.9) return; // another road is nearer: skip
          if (ponds.some((pd) => Math.abs(x - pd.x) < pd.w * 0.62 && Math.abs(z - pd.z) < pd.d * 0.62)) return;
          spots.push({ x, z, rotY: Math.atan2(dx, dz) });
        });
      }
    });
    const stripSpots = spots.length > 3400
      ? spots.filter((_, i) => i % Math.ceil(spots.length / 3400) === 0).slice(0, 3400)
      : spots;
    const stripGeo = new THREE.PlaneGeometry(1.9, 13.5);
    stripGeo.rotateX(-Math.PI / 2);
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const stripInst = new THREE.InstancedMesh(stripGeo, stripMat, stripSpots.length);
    const dirtColors = [0xa68a5e, 0x9a7c52, 0xb29468, 0x8f7350];
    stripSpots.forEach((sp, i) => {
      dummy.position.set(sp.x, 0.04, sp.z);
      dummy.rotation.set(0, sp.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripInst.setMatrixAt(i, dummy.matrix);
      stripInst.setColorAt(i, new THREE.Color(dirtColors[i % dirtColors.length]));
    });
    if (stripInst.instanceColor) stripInst.instanceColor.needsUpdate = true;
    stripInst.receiveShadow = true;
    stripInst.userData.viewDist = 640;
    worldGroup.add(stripInst);
    chunkDetailMeshes.push(stripInst);
    flavourCounts.dirtEdgeStrips = stripSpots.length;
  }

  // --- Paddy fields with ail (আইল) borders ---
  {
    const PADDY = 90;
    const paddyGeo = new THREE.PlaneGeometry(1, 1);
    paddyGeo.rotateX(-Math.PI / 2);
    const paddyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
    const paddyInst = new THREE.InstancedMesh(paddyGeo, paddyMat, PADDY);
    const paddyColors = [0x4da653, 0x5cb85e, 0x3f9e4d, 0x6fc46a, 0x57b06b];
    const paddyPlacements = [];
    let placed = 0;
    for (let i = 0; i < 6000 && placed < PADDY; i++) {
      const p = i % 2 === 0 ? roadsidePoint(62, 215) : fieldPoint();
      if (!p || inNagarOrBridge(p.x, p.z)) continue;
      if (roadClearance(p.x, p.z) < 44) continue;
      if (landmarks.some((lm) => Math.hypot(p.x - lm.x, p.z - lm.z) < 58)) continue;
      if (distToSegments(p.x, p.z, riverSegments) < 78) continue;
      if (ponds.some((pd) => Math.hypot(p.x - pd.x, p.z - pd.z) < 34)) continue;
      const rot = (Math.floor(vRand() * 4) * Math.PI) / 2 + (vRand() - 0.5) * 0.16;
      const w = 36 + vRand() * 44;
      const d = 28 + vRand() * 38;
      paddyPlacements.push({ x: p.x, z: p.z, w, d, rot });
      dummy.position.set(p.x, 0.028, p.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(w, 1, d);
      dummy.updateMatrix();
      paddyInst.setMatrixAt(placed, dummy.matrix);
      paddyInst.setColorAt(placed, new THREE.Color(paddyColors[placed % paddyColors.length]));
      placed++;
    }
    paddyInst.count = placed;
    if (paddyInst.instanceColor) paddyInst.instanceColor.needsUpdate = true;
    paddyInst.receiveShadow = true;
    paddyInst.userData.viewDist = 1150;
    worldGroup.add(paddyInst);
    chunkDetailMeshes.push(paddyInst);
    flavourCounts.paddyFields = placed;

    // Ail borders around new paddy + existing crop fields, plus inner lines
    const allFields = [...fieldPlacements, ...paddyPlacements];
    const ailPerField = 6; // 4 borders + 2 inner subdivision lines
    const ailGeo = new THREE.BoxGeometry(1, 0.24, 1);
    ailGeo.translate(0, 0.12, 0);
    const ailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    const ailInst = new THREE.InstancedMesh(ailGeo, ailMat, allFields.length * ailPerField);
    const ailColors = [0x6b7a3a, 0x7a6a42, 0x5f7038];
    let ai = 0;
    allFields.forEach((f) => {
      const cosR = Math.cos(f.rot);
      const sinR = Math.sin(f.rot);
      const put = (lx, lz, sx, sz) => {
        dummy.position.set(f.x + lx * cosR + lz * sinR, 0.02, f.z - lx * sinR + lz * cosR);
        dummy.rotation.set(0, f.rot, 0);
        dummy.scale.set(sx, 1, sz);
        dummy.updateMatrix();
        ailInst.setMatrixAt(ai, dummy.matrix);
        ailInst.setColorAt(ai, new THREE.Color(ailColors[ai % ailColors.length]));
        ai++;
      };
      put(0, -f.d / 2, f.w, 0.6);
      put(0, f.d / 2, f.w, 0.6);
      put(-f.w / 2, 0, 0.6, f.d);
      put(f.w / 2, 0, 0.6, f.d);
      put(-f.w / 6, 0, 0.45, f.d);
      put(f.w / 6, 0, 0.45, f.d);
    });
    ailInst.count = ai;
    if (ailInst.instanceColor) ailInst.instanceColor.needsUpdate = true;
    ailInst.userData.viewDist = 920;
    worldGroup.add(ailInst);
    chunkDetailMeshes.push(ailInst);
    flavourCounts.ailBorders = ai;
  }

  // --- House yard dirt patches + a tree near houses where safe ---
  const houseTreeSpots = [];
  {
    const yardHosts = [...houses, ...filteredOsmBuildings.filter((_, i) => i % 2 === 0)];
    const YARDS = 420;
    const yardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1,
    });
    const yardInst = new THREE.InstancedMesh(discGeo, yardMat, YARDS);
    const yardColors = [0xa89068, 0x9c825c, 0xb39a70, 0x8f7a55];
    let placed = 0;
    yardHosts.forEach((h, hi) => {
      if (placed >= YARDS) return;
      const ang = (hi * 2.399) % (Math.PI * 2);
      const x = h.x + Math.cos(ang) * 8.5;
      const z = h.z + Math.sin(ang) * 8.5;
      if (inNagarOrBridge(x, z) || roadClearance(x, z) < 6.5) return;
      if (ponds.some((pd) => Math.abs(x - pd.x) < pd.w * 0.6 && Math.abs(z - pd.z) < pd.d * 0.6)) return;
      const r = 6 + (hi % 5);
      dummy.position.set(x, 0.022, z);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(r, 1, r * 0.78);
      dummy.updateMatrix();
      yardInst.setMatrixAt(placed, dummy.matrix);
      yardInst.setColorAt(placed, new THREE.Color(yardColors[placed % yardColors.length]));
      placed++;
    });
    yardInst.count = placed;
    if (yardInst.instanceColor) yardInst.instanceColor.needsUpdate = true;
    yardInst.receiveShadow = true;
    yardInst.userData.viewDist = 700;
    worldGroup.add(yardInst);
    chunkDetailMeshes.push(yardInst);
    flavourCounts.houseYards = placed;

    // One mango/banana beside a house when a clear spot exists
    yardHosts.forEach((h, hi) => {
      if (houseTreeSpots.length >= 240) return;
      for (let k = 0; k < 6; k++) {
        const ang = hi * 1.7 + k * 1.05;
        const dist = 10.5 + (k % 3) * 1.8;
        const x = h.x + Math.cos(ang) * dist;
        const z = h.z + Math.sin(ang) * dist;
        if (inNagarOrBridge(x, z) || roadClearance(x, z) < 8.5) continue;
        if (landmarks.some((lm) => Math.hypot(x - lm.x, z - lm.z) < 18)) continue;
        if (houses.some((hh) => Math.hypot(x - hh.x, z - hh.z) < 8)) continue;
        if (ponds.some((pd) => Math.abs(x - pd.x) < pd.w * 0.65 && Math.abs(z - pd.z) < pd.d * 0.65)) continue;
        houseTreeSpots.push({
          x, z, type: hi % 2 === 0 ? 'mango' : 'banana',
          scale: 0.85 + (hi % 4) * 0.12, rot: ang,
        });
        break;
      }
    });
    flavourCounts.houseTrees = houseTreeSpots.length;
  }

  // --- Tree variety: mango round / coconut tall / banana / betel slim ---
  const varietySpots = [...houseTreeSpots];
  {
    const targets = { mango: 260, coconut: 200, banana: 220, betel: 180 };
    Object.entries(targets).forEach(([type, target]) => {
      let placed = 0;
      for (let i = 0; i < 9000 && placed < target; i++) {
        const p = i % 3 === 0 ? fieldPoint() : roadsidePoint(12, 72);
        if (!p || !clearSpot(p.x, p.z, 10.5, 22)) continue;
        if (varietySpots.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 5)) continue;
        varietySpots.push({
          x: p.x, z: p.z, type,
          scale: 0.8 + vRand() * 0.55, rot: vRand() * Math.PI * 2,
          tilt: (vRand() - 0.5) * 0.1,
        });
        placed++;
      }
      flavourCounts[`trees_${type}`] = placed;
    });

    const mangoTrunkGeo = new THREE.CylinderGeometry(0.34, 0.58, 2.7, 7);
    mangoTrunkGeo.translate(0, 1.35, 0);
    const mangoCanopyGeo = mergeGeometriesSimple([
      new THREE.SphereGeometry(2.9, 10, 8).scale(1.28, 0.78, 1.28).translate(0, 4.7, 0),
      new THREE.SphereGeometry(2.0, 9, 7).scale(1.15, 0.75, 1.15).translate(1.7, 3.9, 0.6),
      new THREE.SphereGeometry(1.85, 9, 7).scale(1.15, 0.75, 1.15).translate(-1.6, 4.0, -0.5),
    ]);
    const coconutTrunkGeo = new THREE.CylinderGeometry(0.15, 0.3, 10.5, 6);
    coconutTrunkGeo.translate(0, 5.25, 0);
    const bananaTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.3, 6);
    bananaTrunkGeo.translate(0, 1.15, 0);
    const bananaTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7a9a4e, roughness: 0.9 });
    const bananaLeafParts = [];
    for (let f = 0; f < 8; f++) {
      const leaf = new THREE.ConeGeometry(0.85, 3.7, 4);
      leaf.scale(1, 1, 0.16);
      leaf.translate(0, 1.85, 0);
      leaf.rotateX(2.02);
      leaf.rotateY((f / 8) * Math.PI * 2);
      leaf.translate(0, 2.35, 0);
      bananaLeafParts.push(leaf);
    }
    const bananaLeafGeo = mergeGeometriesSimple(bananaLeafParts);
    const betelTrunkGeo = new THREE.CylinderGeometry(0.09, 0.17, 11, 5);
    betelTrunkGeo.translate(0, 5.5, 0);

    // part: [geometry, material, scaleFn(spot)->[sx,sy,sz], tintHue|null]
    const typeParts = {
      mango: [
        [mangoTrunkGeo, trunkMat, (s) => [s, s, s], null],
        [mangoCanopyGeo, foliageMat, (s) => [s, s, s], 0.3],
      ],
      coconut: [
        [coconutTrunkGeo, trunkMat, (s) => [s, s, s], null],
        [frondGeo, foliageMat, (s) => [s * 1.05, s * 1.4, s * 1.05], 0.32],
      ],
      banana: [
        [bananaTrunkGeo, bananaTrunkMat, (s) => [s, s, s], null],
        [bananaLeafGeo, foliageMat, (s) => [s, s, s], 0.27],
      ],
      betel: [
        [betelTrunkGeo, trunkMat, (s) => [s, s, s], null],
        [frondGeo, foliageMat, (s) => [s * 0.58, s * 1.47, s * 0.58], 0.33],
      ],
    };
    Object.entries(typeParts).forEach(([type, parts]) => {
      const spots = varietySpots.filter((v) => v.type === type);
      if (!spots.length) return;
      parts.forEach(([geo, mat, scaleFn, tintHue]) => {
        const inst = new THREE.InstancedMesh(geo, mat, spots.length);
        inst.castShadow = true;
        spots.forEach((sp, i) => {
          const [sx, sy, sz] = scaleFn(sp.scale);
          dummy.position.set(sp.x, 0, sp.z);
          dummy.rotation.set(sp.tilt || 0, sp.rot, (sp.tilt || 0) * 0.6);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          if (tintHue !== null) {
            inst.setColorAt(i, new THREE.Color().setHSL(
              tintHue + ((i * 37) % 10) * 0.006, 0.5, 0.78 + ((i * 53) % 10) * 0.022
            ));
          }
        });
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.userData.viewDist = 900;
        worldGroup.add(inst);
        chunkDetailMeshes.push(inst);
      });
      spots.forEach((sp) => obstacles.push({ x: sp.x, z: sp.z, radius: 0.6 * sp.scale }));
    });
  }

  // --- Soft blob shadows under all trees (existing instanced + variety) ---
  {
    const blobSpots = [];
    const _bm = new THREE.Matrix4();
    [[trunkInst, 3.1], [extraTrunkInst, 3.1], [palmTrunkInst, 2.5]].forEach(([inst, r]) => {
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, _bm);
        const sc = Math.hypot(_bm.elements[0], _bm.elements[2]) || 1;
        blobSpots.push({ x: _bm.elements[12], z: _bm.elements[14], r: r * sc });
      }
    });
    const blobR = { mango: 4.4, coconut: 2.7, banana: 2.5, betel: 1.7 };
    varietySpots.forEach((v) => blobSpots.push({ x: v.x, z: v.z, r: blobR[v.type] * v.scale }));
    const blobMat = new THREE.MeshBasicMaterial({
      map: createBlobTexture(), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3,
    });
    const blobInst = new THREE.InstancedMesh(discGeo, blobMat, blobSpots.length);
    blobSpots.forEach((b, i) => {
      dummy.position.set(b.x, 0.055, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.r, 1, b.r);
      dummy.updateMatrix();
      blobInst.setMatrixAt(i, dummy.matrix);
    });
    blobInst.renderOrder = 1;
    blobInst.userData.viewDist = 620;
    worldGroup.add(blobInst);
    chunkDetailMeshes.push(blobInst);
    flavourCounts.blobShadows = blobSpots.length;
  }

  // --- Flavour props: tea stalls, bazaar boards, rickshaw/van, mosque, fuel ---
  const bazaarAnchors = [
    { x: 640, z: 110, label: 'লক্ষীপাশা বাজার' },
    { x: -640, z: -28, label: 'আতাকাঠি বাজার' },
    { x: 640, z: 2255, label: 'দাদুর হাট বাজার' },
    { x: 260, z: -3040, label: 'বাকেরগঞ্জ বাজার' },
    { x: -2849, z: -1383, label: 'পাদ্রিশিবপুর বাজার' },
    { x: 535, z: -1843, label: 'ভরপাশা বটতলা' },
  ];
  const propWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 });
  const propTinMat = new THREE.MeshStandardMaterial({ color: 0x9fb4c0, metalness: 0.45, roughness: 0.5 });

  function buildTeaStall(label, roofColor) {
    const g = new THREE.Group();
    [[-1.7, -1.1], [1.7, -1.1], [-1.7, 1.1], [1.7, 1.1]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 6), propWoodMat);
      post.position.set(px, 1.25, pz);
      g.add(post);
    });
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 0.12, 3.1),
      new THREE.MeshStandardMaterial({ color: roofColor, metalness: 0.35, roughness: 0.55 })
    );
    roof.position.set(0, 2.62, 0);
    roof.rotation.x = 0.14;
    roof.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.9, 0.1), propWoodMat);
    back.position.set(0, 1.05, -1.12);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.95, 0.8), propWoodMat);
    counter.position.set(0, 0.48, 0.75);
    counter.castShadow = true;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.45), propWoodMat);
    bench.position.set(0, 0.52, 1.85);
    const kettle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.26, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0xc0c8ce, metalness: 0.7, roughness: 0.35 })
    );
    kettle.position.set(-1.1, 1.17, 0.75);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.5, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7 })
    );
    crate.position.set(1.95, 0.25, 0.9);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.06),
      new THREE.MeshStandardMaterial({ map: createBoardTexture(label, '#065f46'), side: THREE.DoubleSide, roughness: 0.6 })
    );
    board.position.set(0, 2.15, 1.18);
    g.add(roof, back, counter, bench, kettle, crate, board);
    return g;
  }

  function buildRickshaw(hoodColor) {
    const g = new THREE.Group();
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.4, roughness: 0.45 });
    const mkWheel = (x, z) => {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 18), wheelMat);
      w.position.set(x, 0.42, z);
      return w;
    };
    g.add(mkWheel(-0.62, -0.55), mkWheel(0.62, -0.55), mkWheel(0, 0.95));
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.18, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.75 })
    );
    seat.position.set(0, 0.95, -0.45);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.75, 0.14), seat.material);
    backrest.position.set(0, 1.35, -0.88);
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: hoodColor, roughness: 0.7, side: THREE.DoubleSide })
    );
    hood.scale.set(0.78, 0.85, 0.95);
    hood.position.set(0, 1.55, -0.5);
    hood.rotation.x = -0.35;
    hood.castShadow = true;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.4), wheelMat);
    saddle.position.set(0, 1.02, 0.42);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), frameMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.18, 0.82);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 6), frameMat);
    frame.rotation.x = Math.PI / 2 - 0.18;
    frame.position.set(0, 0.62, 0.15);
    g.add(seat, backrest, hood, saddle, bar, frame);
    return g;
  }

  function buildVan() {
    const g = new THREE.Group();
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 });
    [[-0.7, -0.8], [0.7, -0.8], [0, 1.15]].forEach(([x, z]) => {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 8, 18), wheelMat);
      w.position.set(x, 0.44, z);
      g.add(w);
    });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 2.3), propWoodMat);
    bed.position.set(0, 0.82, -0.35);
    bed.castShadow = true;
    [-0.82, 0.82].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 2.3), propWoodMat);
      rail.position.set(x, 1.08, -0.35);
      g.add(rail);
    });
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 9, 7),
      new THREE.MeshStandardMaterial({ color: 0xd6c49a, roughness: 0.95 })
    );
    sack.scale.set(1, 0.72, 1.25);
    sack.position.set(0, 1.12, -0.7);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.42), wheelMat);
    seat.position.set(0, 1.0, 0.72);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), wheelMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.16, 1.05);
    g.add(bed, sack, seat, bar);
    return g;
  }

  function placeProp(group, spot, obstacleR, viewDist = 680) {
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = spot.rotY;
    group.userData.viewDist = viewDist;
    worldGroup.add(group);
    chunkGroups.push(group);
    if (obstacleR) obstacles.push({ x: spot.x, z: spot.z, radius: obstacleR });
  }

  {
    const stallLabels = ['চা স্টল', 'মা চা ঘর', 'ভাই ভাই চা স্টল', 'টং দোকান'];
    const stallRoofs = [0xb91c1c, 0x2563eb, 0x047857, 0xd97706];
    let stalls = 0;
    for (let i = 0; i < 400 && stalls < 14; i++) {
      const anchor = bazaarAnchors[stalls % bazaarAnchors.length];
      const spot = roadsideSpot(10.5, 15, anchor, 420) || roadsideSpot(10.5, 15);
      if (!spot || !clearSpot(spot.x, spot.z, 9.5, 17)) continue;
      placeProp(buildTeaStall(stallLabels[stalls % 4], stallRoofs[stalls % 4]), spot, 2.3);
      stalls++;
    }
    flavourCounts.teaStalls = stalls;

    const boardColors = ['#b91c1c', '#1d4ed8', '#047857', '#b45309', '#7e22ce', '#0f766e'];
    let boards = 0;
    bazaarAnchors.forEach((anchor, ai2) => {
      for (let k = 0; k < 2; k++) {
        for (let tries = 0; tries < 90; tries++) {
          const spot = roadsideSpot(10, 16, anchor, 540);
          if (!spot || !clearSpot(spot.x, spot.z, 9, 13)) continue;
          const g = new THREE.Group();
          [-2.2, 2.2].forEach((px) => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 7), propWoodMat);
            post.position.set(px, 1.8, 0);
            g.add(post);
          });
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(5.8, 1.8, 0.14),
            new THREE.MeshStandardMaterial({
              map: createBoardTexture(anchor.label, boardColors[(ai2 + k) % boardColors.length]),
              roughness: 0.6,
            })
          );
          board.position.set(0, 3.9, 0);
          board.castShadow = true;
          g.add(board);
          placeProp(g, spot, 0.6, 760);
          boards++;
          break;
        }
      }
    });
    flavourCounts.bazaarBoards = boards;

    let rickshaws = 0;
    let vans = 0;
    for (let i = 0; i < 500 && (rickshaws < 10 || vans < 8); i++) {
      const anchor = bazaarAnchors[i % bazaarAnchors.length];
      const spot = roadsideSpot(9.5, 14.5, anchor, 400);
      if (!spot || !clearSpot(spot.x, spot.z, 8.8, 18)) continue;
      if (rickshaws < 10 && i % 2 === 0) {
        placeProp(buildRickshaw([0xdc2626, 0x2563eb, 0x059669][rickshaws % 3]), spot, 1.4, 560);
        rickshaws++;
      } else if (vans < 8) {
        placeProp(buildVan(), spot, 1.5, 560);
        vans++;
      }
    }
    flavourCounts.rickshaws = rickshaws;
    flavourCounts.vans = vans;
  }

  // Distant white mosque landmark (dome + tall minaret, no humans)
  {
    let spot = null;
    for (let i = 0; i < 6000 && !spot; i++) {
      const p = fieldPoint();
      if (!clearSpot(p.x, p.z, 36, 70)) continue;
      if (houses.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < 34)) continue;
      if (distToSegments(p.x, p.z, riverSegments) < 95) continue;
      spot = { x: p.x, z: p.z, rotY: vRand() * Math.PI * 2 };
    }
    if (spot) {
      const g = new THREE.Group();
      const whiteMat2 = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.6 });
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.25 });
      const hall = new THREE.Mesh(new THREE.BoxGeometry(17, 7.5, 15), whiteMat2);
      hall.position.y = 3.75;
      hall.castShadow = true;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(5.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), greenMat
      );
      dome.position.y = 7.5;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 8), greenMat);
      finial.position.y = 13.1;
      g.add(hall, dome, finial);
      [[-7.4, -6.4], [7.4, -6.4], [-7.4, 6.4], [7.4, 6.4]].forEach(([px, pz]) => {
        const cd = new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), greenMat
        );
        cd.position.set(px, 7.5, pz);
        g.add(cd);
      });
      const winMat = new THREE.MeshStandardMaterial({ color: 0x1e3a3a, roughness: 0.3, metalness: 0.3 });
      for (let wx = -6; wx <= 6; wx += 3) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.4, 0.16), winMat);
        win.position.set(wx, 3.6, 7.58);
        g.add(win);
      }
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 25, 12), whiteMat2);
      minaret.position.set(10.5, 12.5, 6.5);
      minaret.castShadow = true;
      const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.7, 12), greenMat);
      balcony.position.set(10.5, 20.5, 6.5);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.2, 12), greenMat);
      cap.position.set(10.5, 27.2, 6.5);
      const sign = createSignboardSprite('জামে মসজিদ', '#064e3b', '#34d399');
      sign.position.set(0, 15.5, 0);
      g.add(minaret, balcony, cap, sign);
      placeProp(g, spot, 11.5, 1900);
      flavourCounts.distantMosque = 1;
      flavourCounts.mosqueAt = `${Math.round(spot.x)},${Math.round(spot.z)}`;
    }
  }

  // Fuel stations: existing Mishu + 2 new, all signed '⛽ জ্বালানি'
  const fuelStations = [{ x: 398, z: -2142, name: 'মিশু ফিলিং স্টেশন' }]; // west side
  {
    const existingSign = createSignboardSprite('⛽ জ্বালানি', '#1e3a8a', '#facc15');
    existingSign.scale.set(11, 2.4, 1);
    existingSign.position.set(398, 11.5, -2142);
    const signGroup = new THREE.Group();
    signGroup.position.set(398, 0, -2142);
    existingSign.position.set(0, 11.5, 0);
    signGroup.add(existingSign);
    signGroup.userData.viewDist = 900;
    worldGroup.add(signGroup);
    chunkGroups.push(signGroup);

    function buildFuelStation(name) {
      const g = new THREE.Group();
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(21, 16),
        new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.92 })
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(0, 0.035, 0);
      apron.receiveShadow = true;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(15, 1.0, 9.5),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.3 })
      );
      canopy.position.set(0, 5.4, 1);
      canopy.castShadow = true;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(15.2, 0.4, 9.7),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
      );
      band.position.set(0, 5.05, 1);
      g.add(apron, canopy, band);
      [[-6.2, -2.8], [6.2, -2.8], [-6.2, 4.8], [6.2, 4.8]].forEach(([px, pz]) => {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.27, 0.31, 5.2, 10),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
        );
        pillar.position.set(px, 2.6, pz);
        g.add(pillar);
      });
      [-2.7, 2.7].forEach((px) => {
        const pump = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 1.85, 0.68),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
        );
        pump.position.set(px, 0.93, 1);
        pump.castShadow = true;
        const face = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.7, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
        );
        face.position.set(px, 1.35, 1.38);
        g.add(pump, face);
      });
      const office = new THREE.Mesh(
        new THREE.BoxGeometry(10, 3.6, 5.2),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
      );
      office.position.set(0, 1.8, -6.8);
      office.castShadow = true;
      const totemPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 7.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 })
      );
      totemPole.position.set(8.6, 3.8, 5.6);
      const totem = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 1.9, 0.18),
        new THREE.MeshStandardMaterial({
          map: createBoardTexture('⛽ জ্বালানি', '#1e3a8a'), roughness: 0.5,
        })
      );
      totem.position.set(8.6, 7.6, 5.6);
      const sign = createSignboardSprite(`${name} • ⛽ জ্বালানি`, '#1e3a8a', '#facc15');
      sign.position.set(0, 9.2, 0);
      g.add(office, totemPole, totem, sign);
      return g;
    }

    [
      { name: 'লক্ষীপাশা ফিলিং স্টেশন', anchor: { x: 640, z: 40 }, maxX: 605 },
      { name: 'বাকেরগঞ্জ ফিলিং স্টেশন', anchor: { x: 300, z: -3040 }, maxX: 210 },
    ].forEach(({ name, anchor, maxX }) => {
      let spot = null;
      for (let tries = 0; tries < 2400 && !spot; tries++) {
        const cand = roadsideSpot(20, 30, anchor, 310);
        // Gas stations on the WEST side of the main road, with setback.
        if (!cand || cand.x > maxX || !clearSpot(cand.x, cand.z, 15.5, 34)) continue;
        spot = cand;
      }
      if (spot) {
        placeProp(buildFuelStation(name), spot, 7.5, 1100);
        fuelStations.push({ x: Math.round(spot.x), z: Math.round(spot.z), name });
      }
    });
    flavourCounts.fuelStations = fuelStations.length;
  }

  // --- Junction direction signs, speed breakers, motor workshops ---
  // Signs/workshops sit roadside-clear (offset past the asphalt edge and
  // clearSpot-checked against every road centreline); breakers sit ON
  // village (non-trunk) roads near schools/bazaars. Interfaces for main:
  // world.speedBreakers [{x,z,r}], world.workshops [{x,z,name}].
  const speedBreakers = [];
  const workshops = [];
  {
    const trunkSegKeys2 = new Set();
    const trunkSegList = [];
    trunkPaths.forEach((pts) => {
      for (let i = 0; i < pts.length - 1; i++) {
        trunkSegKeys2.add(
          `${pts[i].x.toFixed(1)},${pts[i].z.toFixed(1)},${pts[i + 1].x.toFixed(1)},${pts[i + 1].z.toFixed(1)}`
        );
        trunkSegList.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z });
      }
    });
    const isTrunkSeg = (s) => trunkSegKeys2.has(
      `${s.x1.toFixed(1)},${s.z1.toFixed(1)},${s.x2.toFixed(1)},${s.z2.toFixed(1)}`
    );
    const placedRoadside = []; // signs/workshops keep apart from each other

    // Best roadside spot near an anchor: sample points along nearby road
    // segments, offset perpendicular past the asphalt edge, nearest first,
    // first one passing clearSpot wins. rotY faces the road.
    function roadsideCandidate(anchor, { offLocal, offTrunk, clearRoad, clearLm, maxDist }) {
      const cands = [];
      for (const s of roadSegments) {
        const vx = s.x2 - s.x1;
        const vz = s.z2 - s.z1;
        const len = Math.hypot(vx, vz);
        if (len < 6) continue;
        let t = ((anchor.x - s.x1) * vx + (anchor.z - s.z1) * vz) / (len * len);
        t = Math.max(0, Math.min(1, t));
        const nearD = Math.hypot(anchor.x - (s.x1 + vx * t), anchor.z - (s.z1 + vz * t));
        if (nearD > maxDist) continue;
        const dx = vx / len;
        const dz = vz / len;
        const off = isTrunkSeg(s) ? offTrunk : offLocal;
        for (const along of [0, 20, -20, 42, -42, 68, -68]) {
          const tt = t + along / len;
          if (tt < 0.02 || tt > 0.98) continue;
          const px = s.x1 + vx * tt;
          const pz = s.z1 + vz * tt;
          for (const side of [1, -1]) {
            const x = px + -dz * side * off;
            const z = pz + dx * side * off;
            cands.push({
              x, z, rotY: Math.atan2(px - x, pz - z),
              anchorDist: Math.hypot(x - anchor.x, z - anchor.z),
            });
          }
        }
      }
      cands.sort((a, b) => a.anchorDist - b.anchorDist);
      let tested = 0;
      for (const c of cands) {
        if (c.anchorDist > maxDist + 30 || tested > 260) break;
        if (placedRoadside.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 20)) continue;
        tested++;
        if (clearSpot(c.x, c.z, clearRoad, clearLm)) return c;
      }
      return null;
    }

    // Arrow for a destination as seen by a driver facing the board:
    // board front (+Z local) faces the road, so the viewer looks along
    // rotY+PI; left/right/straight from that viewpoint.
    function dirArrow(spot, dest) {
      const view = spot.rotY + Math.PI;
      const fx = Math.sin(view);
      const fz = Math.cos(view);
      const dx = dest.x - spot.x;
      const dz = dest.z - spot.z;
      const d = Math.hypot(dx, dz) || 1;
      const fwd = (dx * fx + dz * fz) / d;
      const left = (dx * fz - dz * fx) / d; // viewer-left component
      if (Math.abs(left) > 0.55 && Math.abs(left) > Math.abs(fwd)) return left > 0 ? '←' : '→';
      return '↑';
    }

    const signPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.45 });
    const junctions = [
      { place: 'লক্ষীপাশা মোড়', x: 640, z: 110, dests: [['বাকেরগঞ্জ', 260, -3040], ['আতাকাঠি', -640, -28]] },
      { place: 'আতাকাঠি স্ট্যান্ড', x: -640, z: -28, dests: [['লক্ষীপাশা', 640, 110], ['পাদ্রিশিবপুর', -2849, -1383]] },
      { place: 'ভরপাশা বটতলা', x: 535, z: -1843, dests: [['বাকেরগঞ্জ', 260, -3040], ['লক্ষীপাশা', 640, 110]] },
      { place: 'বাকেরগঞ্জ চৌমাথা', x: 272, z: -2995, dests: [['লক্ষীপাশা', 640, 110], ['লেবুখালী', 507, 4764]] },
      { place: 'দাদুর হাট মোড়', x: 640, z: 2255, dests: [['লেবুখালী', 507, 4764], ['লক্ষীপাশা', 640, 110]] },
      { place: 'পাদ্রিশিবপুর বাজার', x: -2849, z: -1383, dests: [['আতাকাঠি', -640, -28], ['বাকেরগঞ্জ', 260, -3040]] },
    ];
    let junctionSigns = 0;
    junctions.forEach((j) => {
      const spot = roadsideCandidate(j, {
        offLocal: 8.8, offTrunk: 11.2, clearRoad: 8.2, clearLm: 13, maxDist: 130,
      });
      if (!spot) return;
      const lines = j.dests.map(([name, dx, dz]) => `${name} ${dirArrow(spot, { x: dx, z: dz })}`);
      const g = new THREE.Group();
      [-2.6, 2.6].forEach((px) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.4, 7), signPoleMat);
        pole.position.set(px, 2.2, 0);
        g.add(pole);
      });
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 3.0, 0.14),
        new THREE.MeshStandardMaterial({
          map: createDirectionSignTexture(j.place, lines), roughness: 0.55,
        })
      );
      board.position.set(0, 3.9, 0);
      board.castShadow = true;
      g.add(board);
      placeProp(g, spot, 0.5, 880);
      placedRoadside.push(spot);
      junctionSigns++;
    });
    flavourCounts.junctionSigns = junctionSigns;

    // Speed breakers: centre of the nearest village road to each
    // school/bazaar anchor, spaced apart, clear of trunk junctions.
    const breakerAnchors = [
      ...bazaarAnchors,
      ...landmarks.filter((lm) => lm.type === 'school'),
    ];
    const breakerSpots = []; // {x,z,heading}
    breakerAnchors.forEach((anchor) => {
      if (breakerSpots.length >= 12) return;
      let best = null;
      for (const s of roadSegments) {
        if (isTrunkSeg(s)) continue;
        const vx = s.x2 - s.x1;
        const vz = s.z2 - s.z1;
        const lenSq = vx * vx + vz * vz;
        if (lenSq < 36) continue;
        let t = ((anchor.x - s.x1) * vx + (anchor.z - s.z1) * vz) / lenSq;
        t = Math.max(0.06, Math.min(0.94, t));
        const px = s.x1 + vx * t;
        const pz = s.z1 + vz * t;
        const d = Math.hypot(px - anchor.x, pz - anchor.z);
        if (d > 85 || (best && d >= best.d)) continue;
        best = { x: px, z: pz, d, heading: Math.atan2(vx, vz) };
      }
      if (!best) return;
      if (inNagarOrBridge(best.x, best.z)) return;
      if (best.x > -190 && best.x < 480 && Math.abs(best.z - 3620) < 16) return; // Entrance Avenue
      if (distToSegments(best.x, best.z, trunkSegList) < 16) return; // not at a trunk junction
      if (breakerSpots.some((b) => Math.hypot(b.x - best.x, b.z - best.z) < 220)) return;
      breakerSpots.push(best);
    });
    if (breakerSpots.length) {
      // One instanced striped bump: alternating yellow/black blocks across
      // the village-road width, aligned to each road's heading.
      const STRIPES = 7;
      const stripeGeo = new THREE.BoxGeometry(0.92, 0.18, 0.9);
      const stripeMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
      const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, breakerSpots.length * STRIPES);
      const stripeColors = [new THREE.Color(0xfacc15), new THREE.Color(0x1f2937)];
      let si = 0;
      breakerSpots.forEach((b) => {
        const cosH = Math.cos(b.heading);
        const sinH = Math.sin(b.heading);
        for (let k = 0; k < STRIPES; k++) {
          const across = (k - (STRIPES - 1) / 2) * 0.94;
          dummy.position.set(b.x + cosH * across, 0.17, b.z - sinH * across);
          dummy.rotation.set(0, b.heading, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          stripeInst.setMatrixAt(si, dummy.matrix);
          stripeInst.setColorAt(si, stripeColors[k % 2]);
          si++;
        }
        speedBreakers.push({ x: Math.round(b.x * 10) / 10, z: Math.round(b.z * 10) / 10, r: 3.4 });
      });
      if (stripeInst.instanceColor) stripeInst.instanceColor.needsUpdate = true;
      stripeInst.receiveShadow = true;
      stripeInst.userData.viewDist = 720;
      worldGroup.add(stripeInst);
      chunkDetailMeshes.push(stripeInst);
    }
    flavourCounts.speedBreakers = speedBreakers.length;

    // Motor workshops (repair points): open-front shed + signboard,
    // roadside near bazaars. world.workshops is the repair interface.
    function buildWorkshop(name) {
      const g = new THREE.Group();
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(11.5, 9.5),
        new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.95 })
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(0, 0.035, 1.6);
      apron.receiveShadow = true;
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 });
      const back = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.4, 0.18), wallMat);
      back.position.set(0, 1.7, -3.4);
      back.castShadow = true;
      [-4.55, 4.55].forEach((px) => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 6.8), wallMat);
        side.position.set(px, 1.7, 0);
        side.castShadow = true;
        g.add(side);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.7, 7), signPoleMat);
        post.position.set(px, 1.85, 3.35);
        g.add(post);
      });
      const dark = new THREE.Mesh(
        new THREE.PlaneGeometry(8.8, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 1 })
      );
      dark.position.set(0, 1.6, -3.28);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.14, 7.9), propTinMat);
      roof.position.set(0, 3.85, 0);
      roof.rotation.x = 0.1;
      roof.castShadow = true;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 1.5, 0.14),
        new THREE.MeshStandardMaterial({
          map: createBoardTexture('🔧 মোটর ওয়ার্কশপ', '#7c2d12'), roughness: 0.6,
        })
      );
      board.position.set(0, 4.75, 3.2);
      board.castShadow = true;
      // Tyre stack + oil drums + work bench inside the open front
      const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
      for (let i = 0; i < 3; i++) {
        const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 8, 18), tyreMat);
        tyre.rotation.x = Math.PI / 2;
        tyre.position.set(-3.4, 0.2 + i * 0.36, 1.9);
        tyre.castShadow = true;
        g.add(tyre);
      }
      [[3.6, 0x1d4ed8], [4.35, 0xb91c1c]].forEach(([px, col]) => {
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.35 })
        );
        drum.position.set(px, 0.46, 2.1);
        drum.castShadow = true;
        g.add(drum);
      });
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.8), propWoodMat);
      bench.position.set(0.6, 0.43, -2.4);
      bench.castShadow = true;
      const sign = createSignboardSprite(name, '#7c2d12', '#fed7aa');
      sign.position.set(0, 7.0, 0);
      g.add(apron, back, dark, roof, board, bench, sign);
      return g;
    }
    [
      { name: 'ভাই ভাই মোটর ওয়ার্কশপ', anchor: { x: 640, z: 110 } },
      { name: 'বাকেরগঞ্জ অটো ওয়ার্কশপ', anchor: { x: 260, z: -3040 } },
      { name: 'ভরপাশা মোটর গ্যারেজ', anchor: { x: 535, z: -1843 } },
    ].forEach(({ name, anchor }) => {
      const spot = roadsideCandidate(anchor, {
        offLocal: 14.5, offTrunk: 17.5, clearRoad: 12.5, clearLm: 25, maxDist: 190,
      });
      if (!spot) return;
      placeProp(buildWorkshop(name), spot, 4.6, 920);
      placedRoadside.push(spot);
      workshops.push({
        x: Math.round(spot.x * 10) / 10,
        z: Math.round(spot.z * 10) / 10,
        name,
      });
    });
    flavourCounts.workshops = workshops.length;
  }

  // --- Near-player grass blades (cross planes, wind sway) ---
  // World-anchored cells: blades are deterministic per 10m cell, so a cell's
  // grass always sits in exactly the same spots. Only cells entering the
  // radius are filled and only cells leaving it are cleared; existing
  // blades never move or jump (the old refill re-randomised all 600 blades
  // every 14m, which read as the whole field popping). Radius 90m (High) /
  // 80m (Low) with a shader scale-fade from 55m to 95m, so edge blades
  // shrink in/out smoothly instead of appearing. One InstancedMesh;
  // per-cell density is the Low/High tradeoff.
  const GRASS_CELL = 10;
  const GRASS_RADIUS = { high: 90, low: 80 };
  const GRASS_PER_CELL = { high: 10, low: 3 };
  const GRASS_CAPACITY = 3200;
  const nearGrassUniforms = { uPlayerPos: { value: new THREE.Vector2(spawnPoint.x, spawnPoint.z) } };
  const nearGrassMat = new THREE.MeshLambertMaterial({
    map: createBladeTexture(), alphaTest: 0.36, side: THREE.DoubleSide,
    emissive: 0x2a4a1c, emissiveIntensity: 0.5,
  });
  nearGrassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uPlayerPos = nearGrassUniforms.uPlayerPos;
    shader.vertexShader = 'uniform float uTime;\nuniform float uWindStrength;\nuniform vec2 uPlayerPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float ngPhase = 0.0;
      #ifdef USE_INSTANCING
        ngPhase = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.29;
        float ngDist = distance(instanceMatrix[3].xz, uPlayerPos);
        float ngFade = 1.0 - smoothstep(55.0, 95.0, ngDist);
        transformed *= ngFade;
      #endif
      transformed.x += sin(uTime * 2.2 + ngPhase) * uWindStrength * 0.07 * clamp(position.y * 1.6, 0.0, 1.0);`
    );
  };
  const nearGrassGeo = mergeGeometriesSimple([
    new THREE.PlaneGeometry(0.9, 0.66).translate(0, 0.33, 0),
    new THREE.PlaneGeometry(0.9, 0.66).translate(0, 0.33, 0).rotateY(Math.PI / 2),
  ]);
  const nearGrassInst = new THREE.InstancedMesh(nearGrassGeo, nearGrassMat, GRASS_CAPACITY);
  nearGrassInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  nearGrassInst.frustumCulled = false;
  worldGroup.add(nearGrassInst);

  // Coarse road-point grid so grass cell clearance stays cheap
  const roadPointGrid = new Map();
  roadSegments.forEach((s) => {
    const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
    const steps = Math.max(1, Math.ceil(len / 6));
    for (let i = 0; i <= steps; i++) {
      const x = s.x1 + ((s.x2 - s.x1) * i) / steps;
      const z = s.z1 + ((s.z2 - s.z1) * i) / steps;
      const key = `${Math.floor(x / 30)},${Math.floor(z / 30)}`;
      if (!roadPointGrid.has(key)) roadPointGrid.set(key, []);
      roadPointGrid.get(key).push([x, z]);
    }
  });
  function approxRoadDist(x, z) {
    const gx = Math.floor(x / 30);
    const gz = Math.floor(z / 30);
    let minD = Infinity;
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const cell = roadPointGrid.get(`${ix},${iz}`);
        if (!cell) continue;
        for (const [px, pz] of cell) {
          const d = Math.hypot(x - px, z - pz);
          if (d < minD) minD = d;
        }
      }
    }
    return minD;
  }

  let nearGrassQuality = 'high';
  const nearGrassLast = { x: Infinity, z: Infinity };
  const grassCells = new Map(); // "cx,cz" -> [instance indices]
  const grassFreeSlots = [];
  let grassNextSlot = 0;
  let grassCenterCell = null;
  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < GRASS_CAPACITY; i++) nearGrassInst.setMatrixAt(i, zeroMatrix);

  function fillGrassCell(cx, cz, perCell) {
    // Deterministic per cell: same seed -> same blades, every visit.
    const rand = seededRand(
      (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ 0x9e3779b9) >>> 0
    );
    const slots = [];
    for (let i = 0; i < 28 && slots.length < perCell; i++) {
      const px = cx * GRASS_CELL + rand() * GRASS_CELL;
      const pz = cz * GRASS_CELL + rand() * GRASS_CELL;
      const rot = rand() * Math.PI;
      const scale = 0.8 + rand() * 0.75;
      const scaleY = scale * (0.85 + rand() * 0.6);
      if (px > 380 && px < 560 && pz > 3100 && pz < 5450) continue; // bridge deck
      if (approxRoadDist(px, pz) < 8.6) continue; // >= ~5.6m true clearance
      if (ponds.some((pd) => Math.abs(px - pd.x) < pd.w * 0.58 && Math.abs(pz - pd.z) < pd.d * 0.58)) continue;
      if (inPlaygroundRect(px, pz)) continue; // no grass on playgrounds/fields
      const slot = grassFreeSlots.length ? grassFreeSlots.pop() : grassNextSlot++;
      if (slot >= GRASS_CAPACITY) break;
      dummy.position.set(px, 0, pz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(scale, scaleY, scale);
      dummy.updateMatrix();
      nearGrassInst.setMatrixAt(slot, dummy.matrix);
      slots.push(slot);
    }
    grassCells.set(`${cx},${cz}`, slots);
  }

  function updateGrass(x, z, quality) {
    const qualityChanged = Boolean(quality) && quality !== nearGrassQuality;
    if (quality) nearGrassQuality = quality;
    nearGrassLast.x = x;
    nearGrassLast.z = z;
    nearGrassUniforms.uPlayerPos.value.set(x, z);
    const pcx = Math.floor(x / GRASS_CELL);
    const pcz = Math.floor(z / GRASS_CELL);
    if (!qualityChanged && grassCenterCell
      && grassCenterCell[0] === pcx && grassCenterCell[1] === pcz) return;
    grassCenterCell = [pcx, pcz];
    if (qualityChanged) {
      // Density/radius change: rebuild the whole patch once.
      grassCells.forEach((slots) => slots.forEach((slot) => {
        nearGrassInst.setMatrixAt(slot, zeroMatrix);
        grassFreeSlots.push(slot);
      }));
      grassCells.clear();
    }
    const radius = GRASS_RADIUS[nearGrassQuality];
    const perCell = GRASS_PER_CELL[nearGrassQuality];
    const cellR = Math.ceil(radius / GRASS_CELL);
    const wanted = new Set();
    for (let cx = pcx - cellR; cx <= pcx + cellR; cx++) {
      for (let cz = pcz - cellR; cz <= pcz + cellR; cz++) {
        const ccx = cx * GRASS_CELL + GRASS_CELL / 2;
        const ccz = cz * GRASS_CELL + GRASS_CELL / 2;
        if (Math.hypot(ccx - x, ccz - z) <= radius) wanted.add(`${cx},${cz}`);
      }
    }
    // Clear only cells that left the radius; fill only cells that entered.
    grassCells.forEach((slots, key) => {
      if (!wanted.has(key)) {
        slots.forEach((slot) => {
          nearGrassInst.setMatrixAt(slot, zeroMatrix);
          grassFreeSlots.push(slot);
        });
        grassCells.delete(key);
      }
    });
    wanted.forEach((key) => {
      if (!grassCells.has(key)) {
        const [cx, cz] = key.split(',').map(Number);
        fillGrassCell(cx, cz, perCell);
      }
    });
    nearGrassInst.count = GRASS_CAPACITY;
    nearGrassInst.instanceMatrix.needsUpdate = true;
  }
  updateGrass(spawnPoint.x, spawnPoint.z, 'high');
  flavourCounts.nearGrassHigh = GRASS_PER_CELL.high;
  flavourCounts.nearGrassLow = GRASS_PER_CELL.low;
  flavourCounts.nearGrassRadius = GRASS_RADIUS.high;
  console.info('[flavour]', JSON.stringify(flavourCounts), 'fuelStations=', JSON.stringify(fuelStations));


  // --- Clouds (instanced puffs, slow drift in updateWorld) ---
  const CLOUD_PUFFS = 150;
  const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    transparent: true,
    opacity: 0.82,
    flatShading: true,
  });
  const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUD_PUFFS);
  const cloudBase = [];
  for (let i = 0; i < CLOUD_PUFFS; i++) {
    const cluster = Math.floor(i / 5);
    const cx = ((cluster * 733) % 3400) - 1500;
    const cz = ((cluster * 1171) % 5200) - 4600;
    cloudBase.push({
      x: cx + (vRand() - 0.5) * 46,
      y: 125 + vRand() * 55,
      z: cz + (vRand() - 0.5) * 30,
      s: 13 + vRand() * 20,
    });
  }
  worldGroup.add(cloudInst);
  function layoutClouds(elapsed) {
    cloudBase.forEach((c, idx) => {
      const drift = ((elapsed * 1.6 + c.x + 1700) % 3400) - 1700;
      dummy.position.set(drift, c.y, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.s * 1.7, c.s * 0.42, c.s);
      dummy.updateMatrix();
      cloudInst.setMatrixAt(idx, dummy.matrix);
    });
    cloudInst.instanceMatrix.needsUpdate = true;
  }
  layoutClouds(0);
  console.info(
    `[visual] extraTrees=${extraPlaced} palms=${palmsPlaced} grass=${grassPlaced} bushes=${bushesPlaced} fields=${fieldsPlaced} lamps=${lampSpots.length}`
  );


  // ================= Chunk / radius loading =================
  // Split map-wide InstancedMeshes into spatial chunks; only chunks near the
  // car render. Distant ground/roads/water stay as raw field + sky/fog colours
  // (season/time driven), detail pops in under fog as the car approaches.
  const CHUNK_CELL = 600;
  const chunkEntries = []; // {obj, cx, cz, viewDist}
  const fieldChunks = [];
  const _m4 = new THREE.Matrix4();
  const _col = new THREE.Color();
  chunkDetailMeshes.forEach((inst) => {
    const viewDist = inst.userData.viewDist || 900;
    const buckets = new Map();
    for (let i = 0; i < inst.count; i++) {
      inst.getMatrixAt(i, _m4);
      const x = _m4.elements[12];
      const z = _m4.elements[14];
      const key = `${Math.floor(x / CHUNK_CELL)},${Math.floor(z / CHUNK_CELL)}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(i);
    }
    buckets.forEach((indices, key) => {
      const [gx, gz] = key.split(',').map(Number);
      const chunk = new THREE.InstancedMesh(inst.geometry, inst.material, indices.length);
      chunk.castShadow = inst.castShadow;
      chunk.receiveShadow = inst.receiveShadow;
      const baseColors = inst.instanceColor ? [] : null;
      indices.forEach((srcIdx, dstIdx) => {
        inst.getMatrixAt(srcIdx, _m4);
        chunk.setMatrixAt(dstIdx, _m4);
        if (inst.instanceColor) {
          inst.getColorAt(srcIdx, _col);
          chunk.setColorAt(dstIdx, _col);
          baseColors.push(_col.clone());
        }
      });
      if (chunk.instanceColor) chunk.instanceColor.needsUpdate = true;
      chunk.frustumCulled = false;
      worldGroup.add(chunk);
      chunkEntries.push({ obj: chunk, cx: (gx + 0.5) * CHUNK_CELL, cz: (gz + 0.5) * CHUNK_CELL, viewDist });
      if (inst.userData.isField) fieldChunks.push({ chunk, baseColors });
    });
    worldGroup.remove(inst);
    inst.dispose();
  });
  chunkGroups.forEach((g) => {
    chunkEntries.push({ obj: g, cx: g.userData.cx ?? g.position.x, cz: g.userData.cz ?? g.position.z, viewDist: g.userData.viewDist || 950 });
  });
  let qualityViewScale = 1.15;
  let lastChunkX = Infinity;
  let lastChunkZ = Infinity;
  let visibleChunks = 0;
  function updateChunks(carX, carZ, force = false) {
    if (!force && Math.hypot(carX - lastChunkX, carZ - lastChunkZ) < 45) return;
    lastChunkX = carX;
    lastChunkZ = carZ;
    visibleChunks = 0;
    chunkEntries.forEach((e) => {
      const d = Math.hypot(e.cx - carX, e.cz - carZ);
      e.obj.visible = d < e.viewDist * qualityViewScale + CHUNK_CELL * 0.72;
      if (e.obj.visible) visibleChunks++;
    });
  }
  // Road sweep verification: count anything still on asphalt.
  {
    const lmRadius = { school: 9, mosque: 7.5, madrasa: 8, church: 10, temple: 7, hut: 4, shop: 6, union: 12, hospital: 12, minar: 5, fuel: 8.5, fire: 10, supermarket: 9, banyan: 2 };
    let violations = 0;
    ponds.forEach((p) => { if (pondMinClear(p) < 0.5) violations++; });
    landmarks.forEach((lm) => {
      const r = lmRadius[lm.type];
      if (r && roadClearInfo(lm.x, lm.z).clear < r) violations++;
    });
    houses.forEach((h) => { if (roadClearInfo(h.x, h.z).clear < 6) violations++; });
    sweepStats.violations = violations;
    console.info('[roadsweep]', JSON.stringify(sweepStats));
  }
  updateChunks(spawnPoint.x, spawnPoint.z, true);
  console.info(`[chunks] entries=${chunkEntries.length} visibleAtSpawn=${visibleChunks}`);

  // Season visuals beyond material colours: winter whitens fields + grass glow
  function setSeasonVisuals(seasonName) {
    const winter = seasonName === 'winter';
    grassMat.emissive.setHex(winter ? 0x9fb4c8 : 0x33551f);
    grassMat.emissiveIntensity = winter ? 0.55 : 0.85;
    // Near blades follow the season too (blade texture is green, so tint it):
    // winter snow-white, autumn yellow-brown, rainy dark green, summer green.
    const nearTint = { winter: [0xf4f8fc, 0xaebfd2, 0.6], autumn: [0xe0aa4e, 0x6b4a1c, 0.45],
      rainy: [0x86b884, 0x1e4020, 0.5], summer: [0xffffff, 0x2a4a1c, 0.5] }[seasonName]
      || [0xffffff, 0x2a4a1c, 0.5];
    nearGrassMat.color.setHex(nearTint[0]);
    nearGrassMat.emissive.setHex(nearTint[1]);
    nearGrassMat.emissiveIntensity = nearTint[2];
    const snow = new THREE.Color(0xf1f5f9);
    fieldChunks.forEach(({ chunk, baseColors }) => {
      if (!baseColors) return;
      baseColors.forEach((c, i) => chunk.setColorAt(i, winter ? snow : c));
      if (chunk.instanceColor) chunk.instanceColor.needsUpdate = true;
    });
  }

  // Low = ekebare low (short view distance, no flowers/clouds detail);
  // High = ekebare high (long view distance, everything on).
  function setGraphicsQuality(quality, carPos) {
    const low = quality === 'low';
    qualityViewScale = low ? 0.5 : 1.15;
    flowerInst.visible = !low;
    cloudInst.visible = !low;
    windUniforms.uWindStrength.value = low ? 0 : 1.0;
    // Low also cuts near-player grass density (10 -> 3 blades/cell, radius
    // 90 -> 80m; chunk view scale above already halves detail draw distance).
    if (carPos) {
      updateGrass(carPos.x, carPos.z, quality);
      updateChunks(carPos.x, carPos.z, true);
    } else {
      updateGrass(nearGrassLast.x, nearGrassLast.z, quality);
    }
  }

  let lastCloudLayout = -1;
  function updateWorld(dt, elapsed, carPos) {
    windUniforms.uTime.value = elapsed;
    // Water shimmer: scroll the shared ripple normal map + breathe the
    // reflection strength. Two uniform writes/frame, no extra passes.
    waterNormalTex.offset.set((elapsed * 0.016) % 1, (elapsed * 0.010) % 1);
    const shimmer = 0.5 + 0.5 * Math.sin(elapsed * 0.8);
    waterMat.envMapIntensity = 1.65 + shimmer * 0.5;
    pondWaterMat.envMapIntensity = 1.4 + shimmer * 0.4;
    waterMat.normalScale.setScalar(0.45 + shimmer * 0.2);
    // Clouds drift slowly: relayout ~8x/s, not every frame (matrix upload).
    if (elapsed - lastCloudLayout > 0.12) {
      lastCloudLayout = elapsed;
      layoutClouds(elapsed);
    }
    if (carPos) { updateChunks(carPos.x, carPos.z); } // grass: main.js, throttled
    peopleList.forEach((p) => {
      // Walk strictly PARALLEL to the road shoulder
      p.walkOffset += p.walkDir * 1.15 * dt;
      if (Math.abs(p.walkOffset) > p.maxWalk) {
        p.walkDir *= -1;
      }
      p.mesh.position.x = p.baseX + p.dx * p.walkOffset;
      p.mesh.position.z = p.baseZ + p.dz * p.walkOffset;
      p.mesh.rotation.y = Math.atan2(p.dx * p.walkDir, p.dz * p.walkDir);
      p.mesh.position.y = Math.abs(Math.sin(elapsed * 4.5 + p.phase)) * 0.06;
      if (carPos) p.mesh.visible = Math.hypot(p.mesh.position.x - carPos.x, p.mesh.position.z - carPos.z) < 650;
    });
  }

  function isBlockedByWater(x, z) {
    // Wide bridge deck corridor stays drivable; everywhere else river water blocks the car
    const onBridgeDeck = x > 432 && x < 495 && z > 3720 && z < 5280;
    if (onBridgeDeck) return false;
    if (distToSegments(x, z, riverSegments) < 58) {
      return distToSegments(x, z, roadSegments) >= 9;
    }
    // Payra River span (east starts z=3760; west starts south of Cantonment Road z=4020)
    if ((x > 454 && z > 3760 && z < 5010) || (x > 105 && x <= 454 && z > 4020 && z < 5010) || (x > -950 && z > 4155 && z < 5010)) return true;
    return false;
  }

  return {
    groundMat,
    roadMat,
    localRoadMat,
    facadeMats: facadeMaterials,
    waterMat,
    pondWaterMat,
    speedBreakers, // [{x,z,r}] village-road bumps near schools/bazaars
    workshops, // [{x,z,name}] repair points (roadside, signboarded)
    foliageMat,
    grassMat,
    flowerInst,
    bulbMat,
    windUniforms,
    obstacles,
    roadSegments,
    trunkPaths,
    isBlockedByWater,
    spawnPoint,
    minimapRoads,
    minimapRivers,
    minimapPonds: ponds,
    landmarks: [...landmarks, ...houses.filter((h) => h.markerColor).map((h) => ({ x: h.x, z: h.z, color: h.markerColor }))],
    updateWorld,
    updateGrass,
    fuelStations,
    flavourCounts,
    setSeasonVisuals,
    setGraphicsQuality,
    chunkStats: () => ({ entries: chunkEntries.length, visible: visibleChunks }),
  };
}

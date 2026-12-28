import * as THREE from 'three';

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
function buildCompoundWall(cx, cz, w, d, gateSide, obstacles) {
  const group = new THREE.Group();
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
    label = '',
    signBg = '#1e293b',
    signBorder = '#94a3b8',
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const h = floors === 2 ? 6.8 : 3.6;
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.78 })
  );
  wall.position.y = h * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.74, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.65, metalness: 0.2 })
  );
  roof.position.y = h + 0.9;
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
    const width = isThreeStory ? 28 : 20;
    const height = isThreeStory ? 11.4 : 6.2;
    const wallColor = item.whitePink ? 0xfdf2f8 : isThreeStory ? 0xf472b6 : 0xfef3c7;

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 10.5),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.72 })
    );
    wall.position.y = height * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    if (isThreeStory) {
      const ledgeColor = item.whitePink ? 0xf472b6 : 0xfdf2f8;
      const ledgeMat = new THREE.MeshStandardMaterial({ color: ledgeColor, roughness: 0.6 });
      const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.4 });
      for (let f = 0; f < 3; f++) {
        const floorY = 1.9 + f * 3.6;
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.35, 11.1), ledgeMat);
        ledge.position.y = f * 3.6 + 0.18;
        group.add(ledge);

        for (let w = -10; w <= 10; w += 4) {
          const winFront = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.15), winMat);
          winFront.position.set(w, floorY, 5.28);
          const winBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.15), winMat);
          winBack.position.set(w, floorY, -5.28);
          group.add(winFront, winBack);
        }
      }
    }

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.2, 0.7, 11.6),
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.55 })
    );
    roof.position.y = height + 0.35;
    group.add(roof);

    const sign = createSignboardSprite(item.label, isThreeStory ? '#831843' : '#1e3a8a', '#fbcfe8');
    sign.position.set(0, height + 3.6, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: width * 0.52 });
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
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(16, 4.8, 8.5),
      new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.75 })
    );
    wall.position.y = 2.4;
    wall.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(17, 0.5, 9.5),
      new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.6 })
    );
    roof.position.y = 5.0;
    group.add(wall, roof);

    const sign = createSignboardSprite(item.label, '#065f46', '#a7f3d0');
    sign.position.set(0, 8.2, 0);
    group.add(sign);
    obstacles.push({ x: item.x, z: item.z, radius: 9.0 });
  } else if (item.type === 'shop') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(11, 3.8, 7),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 })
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
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 })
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
  }

  return group;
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
  const windUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  const terrainSize = 12000;
  const groundGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a38,
    roughness: 0.94,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  worldGroup.add(groundMesh);

  const roadMat = new THREE.MeshStandardMaterial({
    map: createHighwayTexture(),
    roughness: 0.72,
    metalness: 0.1,
  });
  const localRoadMat = new THREE.MeshStandardMaterial({
    map: createLocalRoadTexture(),
    roughness: 0.85,
    metalness: 0.05,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.92,
  });
  // Dedicated vibrant blue material for village ponds so they stay unmistakably blue
  const pondWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92,
  });

  const roadSegments = [];
  const trunkPaths = [];
  const riverSegments = [];
  const minimapRoads = [];
  const minimapRivers = [];
  const osmBuildings = [];

  osm.elements.forEach((el) => {
    if (el.type !== 'way' || !el.nodes || el.nodes.length < 2) return;
    const pts = el.nodes.map((id) => nodeMap.get(id)).filter(Boolean);
    if (pts.length < 2) return;

    if (el.tags?.highway) {
      const isTrunk = el.tags.highway === 'trunk' || el.tags.highway === 'primary';
      const width = isTrunk ? 14 : 7.5;
      const yOff = isTrunk ? 0.14 : 0.1;
      const mat = isTrunk ? roadMat : localRoadMat;
      const mesh = createRoadRibbon(pts, width, yOff, mat, isTrunk ? 0.06 : 0.1);
      if (mesh) worldGroup.add(mesh);

      for (let i = 0; i < pts.length - 1; i++) {
        roadSegments.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z });
      }
      if (isTrunk) trunkPaths.push(pts);
      minimapRoads.push({ pts, isTrunk });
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
  ];

  extraLocalRoads.forEach((pts) => {
    const mesh = createRoadRibbon(pts, 5.6, 0.105, localRoadMat, 0.12);
    if (mesh) worldGroup.add(mesh);
    for (let i = 0; i < pts.length - 1; i++) {
      roadSegments.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z });
    }
    minimapRoads.push({ pts, isTrunk: false });
  });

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
  ];
  ponds.forEach((p) => worldGroup.add(buildPond(p, pondWaterMat)));

  // Playground / Football Field on the RIGHT (west) side of Hasnaina Mosque Road
  const playground = { x: -72, z: 52, w: 26, d: 22 };
  worldGroup.add(buildPlayground(playground.x, playground.z, playground.w, playground.d));
  // Ruhitarpar Primary School Field & Helipad Mini Stadium
  worldGroup.add(buildPlayground(408, -2120, 20, 14, 'স্কুল মাঠ'));
  worldGroup.add(buildPlayground(425, -2565, 58, 44, 'হ্যালিপ্যাড মিনি স্টেডিয়াম', { helipad: true }));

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
    // 3 Shops near Jamina School (EAST side of Sikdar Bari Gate along the main road)
    { type: 'shop', label: 'জনাব আবুল স্টোর', x: 56, z: -44, color: '#f97316' },
    { type: 'shop', label: 'সরদার স্টোর', x: 70, z: -46, color: '#f97316' },
    { type: 'shop', label: 'জনাব সাইফুল স্টোর', x: 62, z: -19, color: '#f97316' },
    // Sikdar Coaching Center on the North-West side of the road at the end of Jamina School
    { type: 'madrasa', label: 'সিকদার কোচিং সেন্টার', x: -34, z: -34, color: '#8b5cf6' },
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
    { type: 'roadsign', label: 'জোমাদ্দার বাড়ি রোড', x: 668, z: -616, color: '#10b981' },
    // Varpasha Bottola, Small Bridge south of Banyan trees (no canal), Mishu Filling Station & Ruhitarpar School (NW corner)
    { type: 'bridge', smallBridge: true, label: 'ভরপাশা ব্রিজ', x: 515, z: -1790, rotationY: -0.2, color: '#0ea5e9' },
    { type: 'shop', label: 'ভরপাশা বটতলা', x: 522, z: -1855, color: '#f97316' },
    { type: 'shop', label: 'রয়্যাল এন্টারপ্রাইজ (RFC)', x: 524, z: -1800, color: '#f97316' },
    { type: 'fuel', label: 'মিশু ফিলিং স্টেশন', x: 472, z: -2142, color: '#3b82f6' },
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
    { type: 'shop', label: 'সাহেবগঞ্জ খেয়াঘাট', x: 220, z: -3620, color: '#0ea5e9' },
    { type: 'shop', label: 'বাকেরগঞ্জ বাস স্ট্যান্ড মার্কেট', x: -406, z: -3893, color: '#f97316' },
    { type: 'shop', label: 'সাকুরা পরিবহন কাউন্টার, বাকেরগঞ্জ', x: -445, z: -4040, color: '#ef4444' },
    { type: 'mosque', label: 'বাকেরগঞ্জ বাস টার্মিনাল মসজিদ', x: -455, z: -3825, color: '#10b981' },
    { type: 'madrasa', label: 'ফিউচার ফোকাস কোচিং সেন্টার', x: -435, z: -3965, color: '#8b5cf6' },
    { type: 'shop', label: 'বি রিভার ক্যাফে (B River Cafe)', x: 40, z: -3965, color: '#f97316' },
    { type: 'roadsign', label: 'সদর রোড (Sadar Rd)', x: -120, z: -3955, color: '#10b981' },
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
    { type: 'mosque', label: 'বরিশাল জামে মসজিদ', x: 175, z: -3785, color: '#10b981' },
    // Tall White Highway Billboards (sample-style) along roadsides
    { type: 'banner', label: 'আসন্ন নির্বাচনে মেম্বার পদপ্রার্থী বড় ভাইকে দোয়া ও ভোট দিন!', x: -334, z: -3805, bg: '#b91c1c', rotY: 0.4 },
    { type: 'banner', label: 'জননেতা ও প্রিয় লিডার বড় ভাইয়ের পক্ষ থেকে শুভেচ্ছা!', x: 310, z: -3040, bg: '#1d4ed8', rotY: 0.25 },
    { type: 'banner', label: 'গর্তমুক্ত রাস্তা চাই — ইজিবাইক ও অটো চালক ঐক্য পরিষদ!', x: 525, z: -1835, bg: '#047857', rotY: 0.15 },
    { type: 'banner', label: 'প্রিয় লিডারের সালাম নিন — চা-সিঙ্গারা ফ্রি (শুধু স্বপ্নে!)', x: 652, z: 120, bg: '#7e22ce', rotY: -0.2 },
    { type: 'banner', label: 'ভোট দিলে রাস্তা চওড়া হবে, না দিলেও গাড়ি চলবে — মেম্বার পদপ্রার্থী', x: 18, z: -38, bg: '#c2410c', rotY: 0 },
  ];
  landmarks.forEach((lm) => worldGroup.add(buildLandmarkStructure(lm, obstacles)));

  // Automatically connect any landmark > 22m from a road with a paved access road to its entrance
  function nearestRoadPoint(x, z) {
    let minD = Infinity;
    let bx = x;
    let bz = z;
    for (let i = 0; i < roadSegments.length; i++) {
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

  landmarks.forEach((lm) => {
    if (lm.type === 'bridge' || lm.type === 'roadsign') return;
    const nr = nearestRoadPoint(lm.x, lm.z);
    if (nr.dist > 22) {
      // Stop 13m before the building center so the road ends cleanly at the entrance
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
      roadSegments.push({ x1: nr.x, z1: nr.z, x2: ex, z2: ez });
      minimapRoads.push({ pts: spurPts, isTrunk: false });
    }
  });

  // Boundary Walls with Open Drive-In Gates (aligned directly with connecting roads)
  worldGroup.add(buildCompoundWall(-5, 8, 46, 34, 'north', obstacles));      // Jamina School Compound (north gate at x=-5, z=-9)
  worldGroup.add(buildCompoundWall(-32, -335, 38, 30, 'west', obstacles));    // Sikdar Bari Govt School Compound
  worldGroup.add(buildCompoundWall(-16, 114, 34, 24, 'north', obstacles));    // Hasnaina Madrasa Compound
  worldGroup.add(buildCompoundWall(-608, -58, 36, 26, 'south', obstacles));   // Atakathi Govt Primary School Compound
  worldGroup.add(buildCompoundWall(770, 185, 52, 38, 'south', obstacles));    // Large Varpasha Union Porishod Compound
  // Bakerganj Schools, Colleges & Hospital Compounds with Open Gates + Playgrounds!
  worldGroup.add(buildCompoundWall(-320, -4070, 66, 52, 'south', obstacles)); // Bakerganj Govt. College Compound
  worldGroup.add(buildPlayground(-320, -4055, 34, 22, 'কলেজ মাঠ'));
  worldGroup.add(buildCompoundWall(326, -3818, 44, 34, 'west', obstacles));   // Bakerganj JSU Model High School (clear of road)
  worldGroup.add(buildPlayground(326, -3808, 22, 16, 'স্কুল মাঠ'));
  worldGroup.add(buildCompoundWall(615, -4028, 50, 36, 'north', obstacles)); // Bakerganj Govt Girls School (South of road)
  worldGroup.add(buildPlayground(615, -4018, 24, 16, 'বালিকা বিদ্যালয় মাঠ'));
  worldGroup.add(buildCompoundWall(480, -3985, 44, 34, 'north', obstacles)); // Bakerganj Islamia Fazil Madrasa (South of road)
  worldGroup.add(buildCompoundWall(-205, -3735, 40, 30, 'west', obstacles)); // Fr CJ Young Tech School
  worldGroup.add(buildCompoundWall(997, -3655, 56, 42, 'west', obstacles));  // Upazila Health Complex Compound
  worldGroup.add(buildCompoundWall(168, -3965, 38, 28, 'east', obstacles));  // Bakerganj Police Station Compound
  worldGroup.add(buildCompoundWall(403, -2125, 42, 30, 'south', obstacles)); // Ruhitarpar Primary School Compound (NW corner)
  worldGroup.add(buildCompoundWall(405, -3280, 48, 36, 'south', obstacles)); // Ratna Amin Mohila College Compound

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
  ];
  houses.forEach((h) => worldGroup.add(buildSimpleHouse(h.x, h.z, h, obstacles)));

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

  const filteredOsmBuildings = allAutoHouses.filter((b) => {
    const nearLandmark = landmarks.some((lm) =>
      Math.hypot(b.x - lm.x, b.z - lm.z) < (lm.type === 'gate' ? 42 : 22)
    );
    const nearHouse = houses.some((h) => Math.hypot(b.x - h.x, b.z - h.z) < 16);
    const nearRoad = distToSegments(b.x, b.z, roadSegments) < 9.5;
    const inPond = ponds.some((p) => Math.abs(b.x - p.x) < p.w * 0.8 && Math.abs(b.z - p.z) < p.d * 0.8);
    const inPlayground =
      Math.abs(b.x - playground.x) < playground.w * 0.7 && Math.abs(b.z - playground.z) < playground.d * 0.7;
    return !nearLandmark && !nearHouse && !nearRoad && !inPond && !inPlayground;
  });
  if (filteredOsmBuildings.length > 0) {
    const bWallGeo = new THREE.BoxGeometry(1, 3.8, 1);
    bWallGeo.translate(0, 1.9, 0);
    const bRoofGeo = new THREE.ConeGeometry(0.75, 1.6, 4);
    bRoofGeo.rotateY(Math.PI / 4);
    bRoofGeo.translate(0, 4.6, 0);

    const bWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });
    const bRoofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.68 });

    const bWallInst = new THREE.InstancedMesh(bWallGeo, bWallMat, filteredOsmBuildings.length);
    const bRoofInst = new THREE.InstancedMesh(bRoofGeo, bRoofMat, filteredOsmBuildings.length);
    bWallInst.castShadow = true;
    bWallInst.receiveShadow = true;

    const bDummy = new THREE.Object3D();
    filteredOsmBuildings.forEach((b, idx) => {
      bDummy.position.set(b.x, 0, b.z);
      bDummy.rotation.set(0, (idx * 0.7) % Math.PI, 0);
      bDummy.scale.set(b.w, 1, b.d);
      bDummy.updateMatrix();
      bWallInst.setMatrixAt(idx, bDummy.matrix);
      bRoofInst.setMatrixAt(idx, bDummy.matrix);
      obstacles.push({ x: b.x, z: b.z, radius: Math.max(b.w, b.d) * 0.52 });
    });
    worldGroup.add(bWallInst, bRoofInst);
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
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.95 });

  const foliageGeo = new THREE.DodecahedronGeometry(2.4, 1);
  foliageGeo.translate(0, 5.2, 0);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x2d5a27,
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
  worldGroup.add(trunkInst, foliageInst);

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

  function updateWorld(dt, elapsed) {
    windUniforms.uTime.value = elapsed;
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
    });
  }

  function isBlockedByWater(x, z) {
    // Prevent driving into OSM rivers (east edge / Bighai River)
    return distToSegments(x, z, riverSegments) < 38;
  }

  return {
    groundMat,
    roadMat,
    waterMat,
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
  };
}

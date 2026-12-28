import * as THREE from 'three';

function createThreeWheelerMesh(isCng, bodyColor) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.45,
    metalness: 0.35,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: isCng ? 0x1e293b : 0xf8fafc,
    roughness: 0.75,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    transparent: true,
    opacity: 0.7,
  });

  // Lower chassis
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 2.55), bodyMat);
  base.position.set(0, 0.52, 0);
  base.castShadow = true;
  group.add(base);

  // Front tapered nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.65), bodyMat);
  nose.position.set(0, 0.52, 1.35);
  group.add(nose);

  // Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.58, 0.08), glassMat);
  windshield.position.set(0, 1.08, 1.15);
  windshield.rotation.x = -0.22;
  group.add(windshield);

  // Canopy roof + 4 slim pillars
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 2.35), canopyMat);
  roof.position.set(0, 1.56, -0.05);
  roof.castShadow = true;
  group.add(roof);

  [
    [-0.6, 0.95],
    [0.6, 0.95],
    [-0.6, -1.15],
    [0.6, -1.15],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 6), canopyMat);
    post.position.set(px, 1.15, pz);
    group.add(post);
  });

  // Single Front Headlight
  const hl = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.4 })
  );
  hl.position.set(0, 0.58, 1.68);
  group.add(hl);

  // 3 Wheels (1 front center, 2 rear left/right)
  const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [0, 0.26, 1.32],
    [-0.68, 0.26, -0.95],
    [0.68, 0.26, -0.95],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    group.add(w);
  });

  return group;
}

export function createTraffic(scene, trunkPaths = []) {
  // Flatten & sort main N8 Highway points from South (+Z) to North (-Z)
  const allPts = [];
  trunkPaths.forEach((pts) => {
    pts.forEach((p) => allPts.push(p));
  });
  allPts.sort((a, b) => b.z - a.z);

  // Deduplicate close points
  const path = [];
  for (const p of allPts) {
    if (path.length === 0 || Math.hypot(p.x - path[path.length - 1].x, p.z - path[path.length - 1].z) > 8) {
      path.push(p);
    }
  }

  const vehicles = [];
  if (path.length < 2) {
    return { update: () => [], vehicles };
  }

  // Compute cumulative distances along N8
  const cumDist = [0];
  for (let i = 1; i < path.length; i++) {
    cumDist.push(cumDist[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  }
  const totalLen = cumDist[cumDist.length - 1];

  function samplePath(distAlong) {
    const d = ((distAlong % totalLen) + totalLen) % totalLen;
    let idx = 0;
    while (idx < cumDist.length - 2 && cumDist[idx + 1] < d) idx++;
    const segLen = cumDist[idx + 1] - cumDist[idx] || 1;
    const t = (d - cumDist[idx]) / segLen;
    const p1 = path[idx];
    const p2 = path[idx + 1];
    const x = p1.x + (p2.x - p1.x) * t;
    const z = p1.z + (p2.z - p1.z) * t;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x, z, dirX: dx / len, dirZ: dz / len };
  }

  const easyBikeColors = [0x0284c7, 0x2563eb, 0xdc2626, 0xeab308];
  const count = 12;

  for (let i = 0; i < count; i++) {
    const isCng = i % 3 === 0;
    const color = isCng ? 0x15803d : easyBikeColors[i % easyBikeColors.length];
    const mesh = createThreeWheelerMesh(isCng, color);
    scene.add(mesh);

    const dir = i % 2 === 0 ? 1 : -1;
    vehicles.push({
      mesh,
      dist: (i / count) * totalLen,
      speed: (isCng ? 12.5 : 9.8) + (i % 3) * 1.1, // ~35–48 KM/H
      dir,
      laneOffset: dir > 0 ? 3.4 : -3.4,
      x: 0,
      z: 0,
      radius: 1.35,
    });
  }

  function update(dt) {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      v.dist += v.dir * v.speed * dt;
      const sample = samplePath(v.dist);
      const px = -sample.dirZ;
      const pz = sample.dirX;

      v.x = sample.x + px * v.laneOffset;
      v.z = sample.z + pz * v.laneOffset;
      v.mesh.position.set(v.x, 0.14, v.z);
      v.mesh.rotation.y = Math.atan2(sample.dirX * v.dir, sample.dirZ * v.dir);
    }
    return vehicles;
  }

  return { update, vehicles };
}

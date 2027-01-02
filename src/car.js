import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { getDriveSurfaceHeight, getRoadInfo, getRoadPoint, WORLD_SIZE } from './world.js';
import { createGlowTexture } from './graphics.js';

function createSportsCarBody(bodyMat, glassMat, trimMat) {
  const group = new THREE.Group();

  // Sleek aerodynamic side profile extruded across car width
  const shape = new THREE.Shape();
  shape.moveTo(-2.22, 0.28); // Rear bumper bottom
  shape.lineTo(2.15, 0.24);  // Front splitter
  shape.quadraticCurveTo(2.3, 0.38, 2.22, 0.56); // Nose tip
  shape.quadraticCurveTo(1.75, 0.76, 1.05, 0.84); // Sloped hood
  shape.lineTo(0.32, 1.24);  // Windshield
  shape.quadraticCurveTo(-0.25, 1.32, -0.95, 1.18); // Coupe roofline
  shape.lineTo(-1.82, 0.92); // Fastback rear glass
  shape.lineTo(-2.22, 0.84); // Rear decklid
  shape.lineTo(-2.28, 0.44); // Rear fascia
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.88,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  // Center width along X and orient length along +Z
  extrudeGeo.translate(0, 0, -0.94);
  extrudeGeo.rotateY(-Math.PI / 2);

  const mainShell = new THREE.Mesh(extrudeGeo, bodyMat);
  mainShell.castShadow = true;
  mainShell.receiveShadow = true;
  group.add(mainShell);

  // Tinted Panoramic Windshield & Side Greenhouse
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.38, 1.78), glassMat);
  cabinGlass.position.set(0, 1.04, -0.22);
  cabinGlass.rotation.x = 0.04;
  group.add(cabinGlass);

  // Front Splitter, Side Canards & Side Skirts
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.06, 0.42), trimMat);
  splitter.position.set(0, 0.22, 2.22);
  group.add(splitter);

  [-1.06, 1.06].forEach((x) => {
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.28), trimMat);
    canard.position.set(x, 0.3, 2.16);
    group.add(canard);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 2.55), trimMat);
    skirt.position.set(x * 0.96, 0.24, 0);
    group.add(skirt);
  });

  // Sculpted Widebody Wheel Fenders & Dark Wheel Wells
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 });
  [
    { x: -0.98, z: 1.42 },
    { x: 0.98, z: 1.42 },
    { x: -0.98, z: -1.42 },
    { x: 0.98, z: -1.42 },
  ].forEach(({ x, z }) => {
    const fender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.54, 0.26, 16, 1, false, 0, Math.PI),
      bodyMat
    );
    fender.rotation.z = Math.PI / 2;
    fender.rotation.x = Math.PI / 2;
    fender.position.set(x, 0.46, z);
    fender.castShadow = true;
    group.add(fender);

    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 14), wellMat);
    well.rotation.z = Math.PI / 2;
    well.position.set(x * 0.92, 0.42, z);
    group.add(well);
  });

  // Side Air Intake Scoops & Hood Vents
  [-0.96, 0.96].forEach((x) => {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.65), trimMat);
    scoop.position.set(x, 0.62, -0.55);
    group.add(scoop);
  });

  [-0.42, 0.42].forEach((x) => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.38), trimMat);
    vent.position.set(x, 0.82, 1.32);
    vent.rotation.x = 0.14;
    group.add(vent);
  });

  // Front Grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 0.08), trimMat);
  grille.position.set(0, 0.38, 2.26);
  group.add(grille);

  // Rear Diffuser + Vertical Aero Fins + Dual Exhausts
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 0.26), trimMat);
  diffuser.position.set(0, 0.3, -2.24);
  group.add(diffuser);

  [-0.72, -0.24, 0.24, 0.72].forEach((x) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.34), trimMat);
    fin.position.set(x, 0.26, -2.26);
    group.add(fin);
  });

  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.95, roughness: 0.15 });
  [-0.62, -0.48, 0.48, 0.62].forEach((x) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 10), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, 0.3, -2.32);
    group.add(pipe);
  });

  // Aerodynamic Rear Wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.055, 0.34), trimMat);
  wing.position.set(0, 1.1, -2.08);
  wing.castShadow = true;
  group.add(wing);

  [-0.58, 0.58].forEach((x) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.16), trimMat);
    strut.position.set(x, 0.96, -2.05);
    group.add(strut);
  });

  // Side Mirrors
  [-1.04, 1.04].forEach((x) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.15), bodyMat);
    mirror.position.set(x, 0.92, 0.58);
    group.add(mirror);
  });

  return group;
}

// --- Garage body variants (procedural; shown instead of the GLB) ---
// All variants share the caller's body/glass/trim/light materials, so
// setPaintColor() and the headlight/taillight emissive logic apply as-is.
// Forward is +Z, matching the sports body and the wheel layout.
function variantBox(parent, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Side profile (points are [z, y], front first) extruded across the width.
function variantProfile(parent, mat, points, width) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], i) => {
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // shape X (length) -> +Z, extrusion -> X
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function variantLights(group, mats, frontZ, rearZ, halfWidth, y) {
  const { headlightMat, taillightMat, trimMat } = mats;
  [-halfWidth, halfWidth].forEach((x) => {
    variantBox(group, headlightMat, 0.4, 0.13, 0.07, x, y, frontZ);
    variantBox(group, taillightMat, 0.42, 0.12, 0.07, x, y + 0.04, rearZ);
    variantBox(group, trimMat, 0.08, 0.07, 0.16, Math.sign(x) * (halfWidth + 0.32), y + 0.42, frontZ - 1.55); // mirrors
  });
  variantBox(group, trimMat, halfWidth * 1.15, 0.2, 0.06, 0, y - 0.16, frontZ); // grille
  variantBox(group, trimMat, halfWidth * 2 + 0.55, 0.16, 0.14, 0, 0.34, frontZ - 0.02); // front bumper
  variantBox(group, trimMat, halfWidth * 2 + 0.55, 0.16, 0.14, 0, 0.36, rearZ + 0.02); // rear bumper
}

function createSedanBody(mats) {
  const { bodyMat, glassMat, trimMat } = mats;
  const group = new THREE.Group();
  variantProfile(group, bodyMat, [
    [2.24, 0.3], [2.3, 0.6], [1.6, 0.76], [0.8, 0.82], [0.38, 1.26],
    [-0.72, 1.32], [-1.28, 0.9], [-2.26, 0.88], [-2.3, 0.42], [-2.24, 0.3],
  ], 1.8);
  variantBox(group, glassMat, 1.94, 0.4, 1.6, 0, 1.08, -0.18); // greenhouse (wider than shell)
  variantBox(group, bodyMat, 1.78, 0.07, 1.15, 0, 1.31, -0.18); // roof panel
  [-0.97, 0.97].forEach((x) => {
    variantBox(group, trimMat, 0.04, 0.07, 3.4, x, 0.52, 0); // side trim
    variantBox(group, trimMat, 0.04, 0.05, 0.34, x, 0.84, 0.28); // door handles
    variantBox(group, trimMat, 0.04, 0.05, 0.34, x, 0.84, -0.72);
  });
  variantLights(group, mats, 2.34, -2.34, 0.66, 0.64);
  return group;
}

function createPickupBody(mats) {
  const { bodyMat, glassMat, trimMat } = mats;
  const group = new THREE.Group();
  // Lower body up to the beltline, full length (hood + bed sides base).
  variantProfile(group, bodyMat, [
    [2.28, 0.3], [2.32, 0.74], [1.5, 0.9], [-2.3, 0.92], [-2.32, 0.42], [-2.26, 0.3],
  ], 1.86);
  // Cab (front half) with glass band and roof.
  variantProfile(group, bodyMat, [
    [1.38, 0.86], [0.98, 1.46], [-0.08, 1.46], [-0.24, 0.86],
  ], 1.72);
  variantBox(group, glassMat, 1.86, 0.42, 1.06, 0, 1.2, 0.46); // wider than cab shell
  variantBox(group, bodyMat, 1.74, 0.07, 1.12, 0, 1.47, 0.44);
  // Open cargo bed behind the cab.
  variantBox(group, trimMat, 1.6, 0.05, 1.92, 0, 0.94, -1.3); // bed floor
  [-0.89, 0.89].forEach((x) => {
    variantBox(group, bodyMat, 0.12, 0.42, 1.98, x, 1.12, -1.3); // bed walls
    variantBox(group, trimMat, 0.14, 0.06, 1.98, x, 1.35, -1.3); // bed rails
    variantBox(group, trimMat, 0.04, 0.07, 3.2, x * 1.12, 0.52, 0.2); // side trim
  });
  variantBox(group, bodyMat, 1.86, 0.42, 0.1, 0, 1.12, -2.28); // tailgate
  variantBox(group, bodyMat, 1.72, 0.42, 0.08, 0, 1.12, -0.32); // bed front wall
  variantLights(group, mats, 2.36, -2.38, 0.68, 0.68);
  return group;
}

function createMicroBody(mats) {
  const { bodyMat, glassMat, trimMat } = mats;
  const group = new THREE.Group();
  // Tall, short microbus silhouette.
  variantProfile(group, bodyMat, [
    [1.74, 0.32], [1.8, 0.98], [1.5, 1.74], [-1.52, 1.8], [-1.78, 1.52], [-1.78, 0.4], [-1.72, 0.32],
  ], 1.6);
  variantBox(group, glassMat, 1.74, 0.56, 2.72, 0, 1.34, -0.08); // window band (wider than shell)
  variantBox(group, bodyMat, 1.66, 0.08, 3.1, 0, 1.81, -0.08); // roof
  [-0.87, 0.87].forEach((x) => {
    variantBox(group, trimMat, 0.04, 0.08, 3.2, x, 0.62, 0); // side stripe
    variantBox(group, trimMat, 0.04, 0.85, 0.05, x, 0.95, 0.62); // sliding-door seam
    variantBox(group, trimMat, 0.04, 0.05, 0.3, x, 1.02, 0.34); // door handle
  });
  variantLights(group, mats, 1.84, -1.84, 0.56, 0.82);
  return group;
}

export function createCar(scene, options = {}) {
  const isFlatWorld = Boolean(options.flatWorld);
  let customSpawn = options.spawnPoint || null;
  const carRoot = new THREE.Group();
  const chassis = new THREE.Group();
  carRoot.add(chassis);

  // High-Gloss PBR Clearcoat Automotive Paint
  // Initial paint: pearl white (garage swatches can still change it)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f8,
    metalness: 0.18,
    roughness: 0.3,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.7,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.45,
    roughness: 0.45,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    metalness: 0.1,
    roughness: 0.04,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
    transparent: true,
    opacity: 0.82,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.3,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e1e,
    emissiveIntensity: 0.3,
  });

  const bodyMesh = createSportsCarBody(bodyMat, glassMat, trimMat);
  chassis.add(bodyMesh);

  // Garage variants: built once, hidden until setBodyStyle() picks one.
  // They share bodyMat, so setPaintColor() recolours them too.
  const variantMats = { bodyMat, glassMat, trimMat, headlightMat, taillightMat };
  const variantGroups = {
    sedan: createSedanBody(variantMats),
    pickup: createPickupBody(variantMats),
    micro: createMicroBody(variantMats),
  };
  Object.values(variantGroups).forEach((g) => {
    g.visible = false;
    chassis.add(g);
  });

  // Cockpit Dashboard, Digital Cluster, A-Pillars & Steering Wheel (Inside View)
  const proceduralLights = [];
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.24, 0.48), dashMat);
  dashboard.position.set(0, 0.86, 0.48);
  chassis.add(dashboard);

  const clusterScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.11, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
  );
  clusterScreen.position.set(0, 0.96, 0.3);
  chassis.add(clusterScreen);

  [-0.74, 0.74].forEach((x) => {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), dashMat);
    aPillar.position.set(x, 1.08, 0.56);
    aPillar.rotation.x = -0.58;
    chassis.add(aPillar);
    proceduralLights.push(aPillar);
  });

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.025, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4 })
  );
  steeringWheel.position.set(0, 0.94, 0.26);
  steeringWheel.rotation.x = -0.35;
  chassis.add(steeringWheel);

  // Sleek LED Headlights + Full-Width LED Taillight Bar
  [-0.72, 0.72].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.1), headlightMat);
    hl.position.set(x, 0.56, 2.24);
    hl.rotation.y = x > 0 ? -0.18 : 0.18;
    chassis.add(hl);
    proceduralLights.push(hl);
  });

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.07, 0.08), taillightMat);
  tailBar.position.set(0, 0.74, -2.26);
  chassis.add(tailBar);
  proceduralLights.push(tailBar);

  // SpotLight Beams for Evening / Night Driving
  const leftBeam = new THREE.SpotLight(0xeef6ff, 0, 120, Math.PI / 4.5, 0.45, 1.15);
  leftBeam.position.set(-0.7, 0.65, 2.2);
  leftBeam.target.position.set(-0.7, 0.0, 28);
  chassis.add(leftBeam, leftBeam.target);

  const rightBeam = new THREE.SpotLight(0xeef6ff, 0, 120, Math.PI / 4.5, 0.45, 1.15);
  rightBeam.position.set(0.7, 0.65, 2.2);
  rightBeam.target.position.set(0.7, 0.0, 28);
  chassis.add(rightBeam, rightBeam.target);

  // Headlight/taillight glow sprites (bloom picks these up on High)
  const glowTex = createGlowTexture();
  const headGlowMat = new THREE.SpriteMaterial({
    map: glowTex, color: 0xcfe8ff, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const tailGlowMat = new THREE.SpriteMaterial({
    map: glowTex, color: 0xff2a2a, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  [-0.72, 0.72].forEach((x) => {
    const spr = new THREE.Sprite(headGlowMat);
    spr.position.set(x, 0.56, 2.32);
    spr.scale.set(0.85, 0.45, 1);
    chassis.add(spr);
  });
  const tailGlow = new THREE.Sprite(tailGlowMat);
  tailGlow.position.set(0, 0.74, -2.34);
  tailGlow.scale.set(1.25, 0.34, 1);
  chassis.add(tailGlow);

  // Visible headlight cones at night (fake volumetrics, additive)
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xbfd9ff, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  [-0.7, 0.7].forEach((x) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 9, 18, 1, true), coneMat);
    cone.rotation.x = -Math.PI / 2 - 0.045;
    cone.position.set(x, 0.55, 2.2 + 4.5);
    chassis.add(cone);
  });

  // 4 Detailed Wheels (Rubber Tire + Alloy Rim + Spokes)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.92, roughness: 0.16 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });

  const wheelMeshes = [];
  const frontSteerPivots = [];
  const wheelPivots = []; // { pivot, front, side } for per-body-style layout

  const wheelPositions = [
    { x: -1.0, z: 1.42, front: true },
    { x: 1.0, z: 1.42, front: true },
    { x: -1.0, z: -1.42, front: false },
    { x: 1.0, z: -1.42, front: false },
  ];

  wheelPositions.forEach(({ x, z, front }) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.38, z);

    const wheelGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.31, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(rim);

    // 5-Spoke Detail
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.44), rimMat);
      spoke.rotation.x = (s / 5) * Math.PI;
      wheelGroup.add(spoke);
    }

    // Red Brake Caliper
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), caliperMat);
    caliper.position.set(x > 0 ? -0.06 : 0.06, 0.08, -0.1);
    pivot.add(caliper);

    pivot.add(wheelGroup);
    carRoot.add(pivot);
    wheelMeshes.push(wheelGroup);
    wheelPivots.push({ pivot, front, side: Math.sign(x) });
    if (front) frontSteerPivots.push(pivot);
  });

  // Wheel spray in rain (High detail; toggled by graphics quality)
  const SPRAY = 240;
  const sprayPos = new Float32Array(SPRAY * 3);
  const sprayVel = new Float32Array(SPRAY * 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({
    color: 0xcfe4f5, size: 0.07, transparent: true, opacity: 0.22, depthWrite: false,
  }));
  spray.visible = false;
  spray.frustumCulled = false;
  carRoot.add(spray);
  let sprayQuality = 'high';
  let isRaining = false;
  let currentSeason = 'summer';

  // Soft particle plume (dust cloud / engine smoke): big radial sprites
  // recycled behind/above the car, local space like the wheel spray.
  function createPlume(count, color, size, opacity) {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const life = new Float32Array(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      map: createGlowTexture(), color, size, transparent: true, opacity,
      depthWrite: false,
    }));
    points.visible = false;
    points.frustumCulled = false;
    carRoot.add(points);
    return { points, geo, pos, vel, life, count };
  }
  // Dust cloud behind the car on dry off-road (not winter, not rain)
  const dust = createPlume(90, 0xb99a6b, 1.5, 0.16);
  for (let i = 0; i < dust.count; i++) {
    dust.pos[i * 3] = (Math.random() - 0.5) * 2.2;
    dust.pos[i * 3 + 1] = 0.2 + Math.random() * 1.1;
    dust.pos[i * 3 + 2] = -1.6 - Math.random() * 6;
    dust.life[i] = Math.random() * 1.4;
  }
  // Engine smoke from the hood when damage > 50
  const smoke = createPlume(70, 0x8a8f94, 0.95, 0.22);
  for (let i = 0; i < smoke.count; i++) {
    smoke.pos[i * 3] = (Math.random() - 0.5) * 0.7;
    smoke.pos[i * 3 + 1] = 0.9 + Math.random() * 1.6;
    smoke.pos[i * 3 + 2] = 1.7 - Math.random() * 2.4;
    smoke.life[i] = Math.random() * 1.6;
  }

  scene.add(carRoot);

  // Tire marks: pooled instanced dark quads laid at the rear wheels only on
  // hard brake / drift / handbrake, fading out over ~25s. One draw call.
  const MARK_CAP = 600;
  const markMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false });
  const markInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32, 1.1).rotateX(-Math.PI / 2), markMat, MARK_CAP);
  markInst.frustumCulled = false;
  markInst.renderOrder = 2;
  const markAge = new Float32Array(MARK_CAP).fill(999);
  const markDummy = new THREE.Object3D();
  const markZero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MARK_CAP; i++) markInst.setMatrixAt(i, markZero);
  let markCursor = 0;
  let markAcc = 0;
  scene.add(markInst);

  // Soft radial contact shadow directly under the car so tires always feel planted on asphalt
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d');
  const sgrad = sctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  sgrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sgrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.42)');
  sgrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 4.95),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  carRoot.add(contactShadow);

  // Load real BMW i8 .glb model asynchronously (procedural car acts as instant fallback)
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  let selectedPaintHex = '#f4f6f8';
  const bmwPaintMaterials = [];
  // Procedural car above is the instant placeholder: visible and drivable
  // from the first frame; the GLB swaps in whenever it arrives.
  let modelReady = false;
  bodyMesh.visible = true;

  // Garage body style: 'default' = GLB (procedural sports body until it
  // loads); any other style shows its procedural variant and hides the GLB,
  // even if the GLB finishes loading after the style was picked.
  let bodyStyle = 'default';
  let glbModel = null;

  function applyBodyStyleVisibility() {
    const isDefault = bodyStyle === 'default';
    Object.entries(variantGroups).forEach(([style, group]) => {
      group.visible = style === bodyStyle;
    });
    if (glbModel) glbModel.visible = isDefault && modelReady;
    bodyMesh.visible = isDefault && !modelReady;
    // Cockpit bits show for the procedural fallback and the variants
    // (inside view), but not over the GLB's own interior.
    const cockpitVisible = !(isDefault && modelReady);
    dashboard.visible = cockpitVisible;
    clusterScreen.visible = cockpitVisible;
    steeringWheel.visible = cockpitVisible;
    // Sports-body light bars/a-pillars only suit the fallback body;
    // variants carry their own lights, the GLB has its own.
    proceduralLights.forEach((m) => { m.visible = isDefault && !modelReady; });
    // Procedural wheels serve the fallback + variants; the GLB has its own.
    // The microbus gets a shorter, narrower, smaller-wheeled stance.
    const micro = bodyStyle === 'micro';
    wheelPivots.forEach(({ pivot, front, side }) => {
      pivot.visible = cockpitVisible;
      pivot.position.set(
        side * (micro ? 0.8 : 1.0),
        micro ? 0.32 : 0.38,
        (front ? 1 : -1) * (micro ? 1.12 : 1.42)
      );
      pivot.scale.setScalar(micro ? 0.84 : 1);
    });
  }

  gltfLoader.load(
    './src/bmw_i8.glb',
    (gltf) => {
      const model = gltf.scene;
      // Measure raw bounds
      const rawBox = new THREE.Box3().setFromObject(model);
      const rawSize = rawBox.getSize(new THREE.Vector3());

      // If longest horizontal axis is X instead of Z, rotate 90 deg so car faces along Z
      if (rawSize.x > rawSize.z * 1.15) {
        model.rotation.y = Math.PI / 2;
      }

      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      // Scale uniformly so car length is 4.55m
      const targetLen = 4.55;
      const scale = targetLen / (Math.max(size.x, size.z) || 1);
      model.scale.setScalar(scale);

      model.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(model);
      const scaledCenter = scaledBox.getCenter(new THREE.Vector3());

      model.position.x -= scaledCenter.x;
      model.position.z -= scaledCenter.z;
      model.position.y -= scaledBox.min.y + 0.025; // Plant tires firmly on asphalt (no floating!)

      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((mat) => {
            if (!mat) return;
            if ('envMapIntensity' in mat) mat.envMapIntensity = 1.4;
            const n = (mat.name || '').toLowerCase();
            const isExcluded = /glass|window|tire|tyre|wheel|rim|chrome|light|lamp|black|interior|seat|grille/.test(n);
            const isLightBody = mat.color && mat.color.r > 0.55 && mat.color.g > 0.55 && mat.color.b > 0.55;
            if (!isExcluded && (n.includes('paint') || n.includes('body') || isLightBody)) {
              if (!bmwPaintMaterials.includes(mat)) bmwPaintMaterials.push(mat);
            }
          });
        }
      });

      // Apply selected paint (default white) + clearcoat-style gloss to GLB paint
      bmwPaintMaterials.forEach((m) => {
        m.color.set(selectedPaintHex);
        if ('metalness' in m) m.metalness = 0.18; // dielectric clearcoat paint: white must stay white
        if ('roughness' in m) m.roughness = 0.32;
        if ('envMapIntensity' in m) m.envMapIntensity = 1.7;
        m.needsUpdate = true;
      });

      // Swap in the GLB unless a garage variant is selected (then it stays
      // hidden until the style returns to 'default'). SpotLights stay active.
      glbModel = model;
      chassis.add(model);
      modelReady = true;
      applyBodyStyleVisibility();
    },
    undefined,
    (err) => {
      console.warn('BMW i8 GLB load fallback:', err);
    }
  );

  const state = {
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    steerAngle: 0,
    lightsMode: 'auto',
    gripFactor: 1.0,
    fuel: 100,
    hasEngineTune: false,
    hasNitro: false,
    hasEcoTank: false,
    is2xSpeed: false,
    speedFactor: 1, // 0.5 limiter / 1 normal / 2 fast (player top-speed cap only)
    bodyStyle: 'default', // 'default' | 'sedan' | 'pickup' | 'micro'
    offroad: 0, // effective 0..1 surface roughness (smoothed; see setSurface)
    offroadTarget: 0, // last value handed to setSurface(), 0..1
    drift: 0, // drift amount 0..1 (magnitude)
    driftSlip: 0, // signed drift -1..1 (+ = slipping into a left steer)
    steerLimit: 0.58, // current speed-sensitive steering lock, radians
    damage: 0, // 0..100 derived from hits (see applyImpactDamage)
    hits: 0, // counted impacts: <=10 nothing, 11 white smoke, 13 black, 15 fire
    damageMode: 'taxi', // 'race' = damage OFF, 'police' = criminal ram free
    bump: 0, // speed-breaker impulse: main sets ~1 on crossing, car decays it
  };
  let driftSlip = 0; // signed, smoothed; mirrored into state each update
  let bumpPhase = 0; // off-road chassis shake phase
  let damageCooldown = 0; // s; one damage tick per impact, not per scrape frame
  let breakerAmp = 0; // accepted speed-breaker bounce amplitude
  let breakerAge = 99; // s since the bounce started (decay clock)
  let bumpWritten = 0; // last state.bump value we wrote (decay echo guard)

  function clearDrift() {
    driftSlip = 0;
    state.drift = 0;
    state.driftSlip = 0;
    state.bump = 0;
    breakerAmp = 0;
    breakerAge = 99;
    bumpWritten = 0;
    chassis.rotation.y = 0;
    chassis.position.y = 0;
  }

  // Hit-count damage (user rule): 10 hits = nothing at all, 11th hit =
  // white smoke, 13-14 = black smoke, 15th = fire -> blast -> hospital.
  // Light bumps (<~18 km/h) don't even count. Race mode: damage OFF.
  // Police mode: ramming the criminal is free (bust meter handles it);
  // wall/tree hits still count. Repair resets hits + damage to 0.
  function syncDamageFromHits() {
    const h = state.hits;
    state.damage = h >= 15 ? 95 : h >= 13 ? 80 : h >= 11 ? 60 : h * 2;
  }
  function applyImpactDamage(impactSpeed, kind) {
    if (state.damageMode === 'race') return;
    if (state.damageMode === 'police' && kind === 'criminal') return;
    if (impactSpeed < 5 || damageCooldown > 0) return;
    state.hits = Math.min(15, (Number(state.hits) || 0) + 1);
    syncDamageFromHits();
    damageCooldown = 1.0;
  }

  function resetPosition() {
    clearDrift();
    if (customSpawn) {
      state.x = customSpawn.x;
      state.z = customSpawn.z;
      state.heading = customSpawn.heading || 0;
      state.speed = 0;
      state.steerAngle = 0;
      carRoot.position.set(state.x, 0.14, state.z);
      carRoot.rotation.set(0, state.heading, 0);
      return;
    }
    // Spawn directly on the scenic coastal highway facing the mountains & waterfall curve
    const startAngle = -0.15;
    const p1 = getRoadPoint(startAngle);
    const p2 = getRoadPoint(startAngle - 0.04);
    state.x = p1.x;
    state.z = p1.z;
    state.heading = Math.atan2(p2.x - p1.x, p2.z - p1.z);
    state.speed = 0;
    state.steerAngle = 0;
    const y = getDriveSurfaceHeight(state.x, state.z);
    carRoot.position.set(state.x, y, state.z);
    carRoot.rotation.set(0, state.heading, 0);
  }
  resetPosition();

  function setPaintColor(hex) {
    selectedPaintHex = hex;
    bodyMat.color.set(hex); // procedural fallback + all garage variants
    bmwPaintMaterials.forEach((m) => {
      m.color.set(hex);
      m.needsUpdate = true;
    });
  }

  // Surface roughness under the car: 0 = paved road, 1 = fully off-road.
  // Call it whenever the surface changes (or every frame); update() eases
  // state.offroad toward it so grip/top-speed/bumps never snap. On the
  // coastal map the built-in road-distance estimate is merged in as a
  // floor, so off-road feel works there even if this is never called.
  function setSurface(offroad01) {
    const value = Number(offroad01);
    state.offroadTarget = Number.isFinite(value)
      ? THREE.MathUtils.clamp(value, 0, 1)
      : 0;
    return state.offroadTarget;
  }

  // Garage body style. 'default' = GLB sports car; 'sedan' | 'pickup' |
  // 'micro' show the matching procedural variant and hide the GLB.
  // Unknown values fall back to 'default'. Returns the applied style;
  // persisting the choice is the caller's job.
  function setBodyStyle(style) {
    bodyStyle = Object.prototype.hasOwnProperty.call(variantGroups, style)
      ? style
      : 'default';
    state.bodyStyle = bodyStyle;
    applyBodyStyleVisibility();
    return bodyStyle;
  }

  function update(dt, input, isDark, obstacles = [], isBlockedByWater = null) {
    // Speed limiter: 0.5X caps player top speed at ~70 KM/H for narrow roads,
    // 1X = 140 KM/H, 2X = 250 KM/H. Only the player's cap changes; mission
    // timers and traffic keep normal time (not slow motion).
    // Effective surface: the caller's setSurface() value, merged with the
    // coastal map's built-in road-distance estimate (the old ">9.5m from
    // the road" slowdown, now graded 7.5m -> 13m instead of a cliff).
    // Eased so leaving/joining the road never snaps the physics.
    let coastalOffroad = 0;
    let roadDist = 0;
    if (!isFlatWorld) {
      roadDist = getRoadInfo(state.x, state.z).dist;
      const t = THREE.MathUtils.clamp((roadDist - 7.5) / 5.5, 0, 1);
      coastalOffroad = t * t * (3 - 2 * t);
    }
    const offroadGoal = Math.max(state.offroadTarget, coastalOffroad);
    const surfaceRate = offroadGoal > state.offroad ? 2.4 : 3.2;
    state.offroad += (offroadGoal - state.offroad) * (1 - Math.exp(-dt * surfaceRate));
    if (Math.abs(offroadGoal - state.offroad) < 0.001) state.offroad = offroadGoal;
    const offroad = state.offroad;

    // Damage: clamp (external repair sets 0), tick the impact cooldown.
    // Above 75 (black-smoke stage) the engine limps, easing to -30% at 100.
    state.hits = Math.max(0, Math.min(15, Number(state.hits) || 0));
    syncDamageFromHits();
    if (damageCooldown > 0) damageCooldown -= dt;
    const damageFactor = state.damage > 75
      ? 1 - 0.3 * ((state.damage - 75) / 25)
      : 1;

    const factor = state.speedFactor || 1;
    const baseMax = (factor >= 2 ? (state.hasEngineTune ? 77.8 : 69.45) : 38.89 * factor)
      * damageFactor;
    const nitroActive = state.hasNitro && input.nitro && state.fuel > 2;
    // Off-road: top speed and acceleration fall to ~55% at offroad = 1.
    const surfaceTopFactor = 1 - 0.45 * offroad;
    const maxSpeed = state.fuel <= 0
      ? 5.5 * (1 - 0.3 * offroad)
      : (nitroActive ? baseMax * 1.15 : baseMax) * surfaceTopFactor;
    const maxReverse = -18 * (1 - 0.35 * offroad);
    const accel = (nitroActive ? 46 : factor >= 2 ? 38 : factor <= 0.5 ? 20 : 28)
      * (1 - 0.45 * offroad) * damageFactor;
    const brakeForce = 42;
    const drag = 5.2 + 9 * offroad; // coasting drag, much heavier off-road

    // Drain fuel gradually while driving
    if (Math.abs(state.speed) > 1.5 && state.fuel > 0) {
      const drainRate = (state.hasEcoTank ? 0.08 : 0.16) * (nitroActive ? 2.2 : 1.0);
      state.fuel = Math.max(0, state.fuel - drainRate * dt);
    }

    let isBraking = false;
    if (input.up) {
      if (state.speed < maxSpeed) state.speed += accel * dt;
    } else if (input.down) {
      if (state.speed > 1.5) {
        state.speed -= brakeForce * dt;
        isBraking = true;
      } else if (state.speed > maxReverse) {
        state.speed -= accel * 0.65 * dt;
      }
    } else {
      const sign = Math.sign(state.speed);
      state.speed -= sign * Math.min(Math.abs(state.speed), drag * dt);
      if (Math.abs(state.speed) < 0.15) state.speed = 0;
    }

    if (input.space) {
      isBraking = true;
      const sign = Math.sign(state.speed);
      state.speed -= sign * Math.min(Math.abs(state.speed), brakeForce * 1.15 * dt);
    }

    // Rolling resistance off-road, plus the coastal map's original
    // far-from-road slowdown (kept, now merged into the surface model).
    let resistance = 3.4 * offroad;
    if (!isFlatWorld && roadDist > 9.5 && Math.abs(state.speed) > 20) {
      resistance += Math.abs(state.speed) * 0.32;
    }
    if (resistance > 0 && state.speed !== 0) {
      const sign = Math.sign(state.speed);
      state.speed -= sign * Math.min(Math.abs(state.speed), resistance * dt);
    }

    // Soft cap: entering grass (or dropping the limiter) bleeds speed down
    // to the new top speed instead of clamping in one frame.
    const capDecel = (10 + 16 * offroad) * dt;
    if (state.speed > maxSpeed) state.speed = Math.max(maxSpeed, state.speed - capDecel);
    if (state.speed < maxReverse) state.speed = Math.min(maxReverse, state.speed + capDecel);

    // Speed-sensitive steering: light and wide at parking speed, heavy and
    // narrow at highway speed. Both the lock and the response rate shrink
    // smoothly with speed (frame-rate independent exponential smoothing).
    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const absSpeed = Math.abs(state.speed);
    const speedRatio = THREE.MathUtils.clamp(absSpeed / 38.89, 0, 1.8); // 1 = 140 km/h
    const maxSteer = 0.58 / (1 + 2.6 * Math.pow(speedRatio, 1.15));
    state.steerLimit = maxSteer;
    const steerRate = THREE.MathUtils.lerp(10, 4.5, Math.min(1, speedRatio));
    state.steerAngle += (targetSteer * maxSteer - state.steerAngle)
      * (1 - Math.exp(-dt * steerRate));
    if (targetSteer === 0 && Math.abs(state.steerAngle) < 0.001) state.steerAngle = 0;

    const speedFactor = Math.min(1, absSpeed / 8);
    const turnDir = state.speed >= 0 ? 1 : -1;

    // Light drift: a hard steer at speed (or the handbrake) breaks the rear
    // loose a little. driftSlip is signed; it builds slower than it recovers,
    // and releasing/counter-steering or slowing down always brings it back.
    const steerDemand = Math.abs(targetSteer)
      * THREE.MathUtils.clamp((absSpeed - 11) / 18, 0, 1);
    const handbrakeDemand = input.space
      ? 0.8 * THREE.MathUtils.clamp((absSpeed - 8) / 16, 0, 1)
      : 0;
    const driftDemand = Math.min(1, Math.max(steerDemand, handbrakeDemand)
      * (1 + 0.15 * offroad));
    const driftGoal = Math.sign(targetSteer || state.steerAngle) * driftDemand;
    const driftRate = Math.abs(driftGoal) > Math.abs(driftSlip) ? 3.2 : 5.5;
    driftSlip += (driftGoal - driftSlip) * (1 - Math.exp(-dt * driftRate));
    if (Math.abs(driftSlip) < 0.002) driftSlip = 0;
    state.driftSlip = driftSlip;
    state.drift = Math.abs(driftSlip);
    // Drifting scrubs a little speed, which helps it recover on its own.
    if (driftSlip !== 0 && state.speed !== 0) {
      const sign = Math.sign(state.speed);
      state.speed -= sign * Math.min(absSpeed, absSpeed * 0.16 * state.drift * dt);
    }

    // Heading response: the smaller high-speed lock is partly compensated by
    // a higher turn gain, and an active drift rotates the car further into
    // the turn. Off-road grip is a little lower.
    const turnGain = 2.1 * (1 + 0.4 * Math.min(1.2, speedRatio));
    const grip = state.gripFactor * (1 - 0.18 * offroad);
    state.heading += (state.steerAngle * turnGain + driftSlip * 0.22)
      * speedFactor * turnDir * grip * dt;

    // Proposed movement
    const prevX = state.x;
    const prevZ = state.z;
    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;

    // Prevent driving into rivers (stops at riverbank)
    let didCollide = false;
    if (isBlockedByWater && isBlockedByWater(state.x, state.z)) {
      state.x = prevX;
      state.z = prevZ;
      if (Math.abs(state.speed) > 4) didCollide = true;
      applyImpactDamage(Math.abs(state.speed), 'wall');
      state.speed *= -0.25;
    }

    // Collision Detection against Trees, Rocks, Guardrails & Street Lamps
    const carRadius = 1.65;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const dx = state.x - obs.x;
      const dz = state.z - obs.z;
      const minDist = carRadius + obs.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        state.x += nx * overlap;
        state.z += nz * overlap;
        if (Math.abs(state.speed) > 4) didCollide = true;
        applyImpactDamage(Math.abs(state.speed), obs.kind || 'wall');
        // Impact bounce & speed loss
        state.speed *= -0.3;
      }
    }

    // Keep inside world bounds (5km radius for OSM map, WORLD_SIZE for coastal)
    const limit = isFlatWorld ? 4800 : WORLD_SIZE * 0.45;
    state.x = THREE.MathUtils.clamp(state.x, -limit, limit);
    state.z = THREE.MathUtils.clamp(state.z, -limit, limit);

    const y = isFlatWorld ? 0.11 : getDriveSurfaceHeight(state.x, state.z);
    if (!isFlatWorld && y < 0.25) {
      // Shallow water resistance
      state.speed *= 1 - 1.8 * dt;
    }

    const sampleDist = 1.6;
    const fx = state.x + Math.sin(state.heading) * sampleDist;
    const fz = state.z + Math.cos(state.heading) * sampleDist;
    const rx = state.x + Math.cos(state.heading) * 1.0;
    const rz = state.z - Math.sin(state.heading) * 1.0;

    const frontY = isFlatWorld ? 0.14 : getDriveSurfaceHeight(fx, fz);
    const rightY = isFlatWorld ? 0.14 : getDriveSurfaceHeight(rx, rz);

    const pitch = Math.atan2(y - frontY, sampleDist);
    const roll = Math.atan2(rightY - y, 1.0);

    carRoot.position.set(state.x, Math.max(0.15, y), state.z);
    carRoot.rotation.order = 'YXZ';
    carRoot.rotation.y = state.heading;
    carRoot.rotation.x = THREE.MathUtils.lerp(carRoot.rotation.x, pitch, Math.min(1, dt * 10));
    carRoot.rotation.z = THREE.MathUtils.lerp(carRoot.rotation.z, roll, Math.min(1, dt * 10));

    // Chassis attitude: accel/brake pitch, cornering roll, drift yaw slip
    // (nose points into the turn while travel lags), and off-road bumps.
    // Bump amplitude scales with roughness and speed; frequency with speed,
    // so it settles to nothing when parked or back on tarmac.
    bumpPhase += dt * (7 + absSpeed * 0.85);
    const bumpAmp = offroad * Math.min(1, absSpeed / 9);
    const bumpY = (Math.sin(bumpPhase * 2.1) * 0.04 + Math.sin(bumpPhase * 3.7) * 0.018) * bumpAmp;
    const bumpPitch = Math.sin(bumpPhase * 2.6 + 1.3) * 0.022 * bumpAmp;
    const bumpRoll = Math.sin(bumpPhase * 3.1 + 0.6) * 0.03 * bumpAmp;

    // Speed-breaker bounce: main sets state.bump (~1) once on crossing;
    // accept it as an impulse (0.55s retrigger guard), then decay it back
    // through state.bump so main can read the remaining amplitude.
    breakerAge += dt;
    // Only a fresh external raise counts (not our own decaying echo)
    if (state.bump > 0.02 && breakerAge > 0.55 && state.bump > bumpWritten + 0.05) {
      breakerAmp = THREE.MathUtils.clamp(state.bump, 0, 1.5);
      breakerAge = 0;
      if (Math.abs(state.speed) > 8) state.speed *= 1 - 0.04 * breakerAmp;
    }
    const breakerDecay = Math.exp(-breakerAge * 4.2);
    state.bump = breakerAge < 2 ? breakerAmp * Math.exp(-breakerAge * 3.2) : 0;
    if (state.bump < 0.005) state.bump = 0;
    bumpWritten = state.bump;
    const breakerY = breakerAmp * 0.28 * Math.sin(breakerAge * 14) * breakerDecay;
    const breakerPitch = breakerAmp * 0.05 * Math.sin(breakerAge * 14 + 0.6) * breakerDecay;

    const targetPitch = (input.up ? -0.025 : 0) + (isBraking ? 0.035 : 0) + bumpPitch + breakerPitch;
    const targetRoll = -state.steerAngle * speedFactor * 0.08 + bumpRoll;
    chassis.rotation.x = THREE.MathUtils.lerp(chassis.rotation.x, targetPitch, Math.min(1, dt * 8));
    chassis.rotation.z = THREE.MathUtils.lerp(chassis.rotation.z, targetRoll, Math.min(1, dt * 8));
    chassis.rotation.y = driftSlip * 0.22 * speedFactor;
    chassis.position.y += (bumpY + breakerY - chassis.position.y) * Math.min(1, dt * 14);

    const spinDelta = (state.speed * dt) / 0.38;
    wheelMeshes.forEach((w) => {
      w.rotation.x += spinDelta;
    });
    frontSteerPivots.forEach((p) => {
      p.rotation.y = state.steerAngle * 0.7;
    });
    steeringWheel.rotation.z = -state.steerAngle * 2.2;

    const headlightsOn = state.lightsMode === 'on' || (state.lightsMode === 'auto' && (isDark || isRaining));
    const targetBeam = headlightsOn ? 55 : 0;
    leftBeam.intensity = targetBeam;
    rightBeam.intensity = targetBeam;
    headlightMat.emissiveIntensity = headlightsOn ? 2.2 : 0;
    taillightMat.emissiveIntensity = isBraking ? 2.4 : headlightsOn ? 1.1 : 0;
    headGlowMat.opacity = headlightsOn ? 0.4 : 0;
    tailGlowMat.opacity = isBraking ? 0.3 : headlightsOn ? 0.15 : 0;
    // Cones near-invisible on a clear night; only rain/fog makes them show.
    coneMat.opacity += ((headlightsOn ? (isRaining ? 0.02 : 0.005) : 0) - coneMat.opacity) * Math.min(1, dt * 6);

    // Wheel spray by season/surface: rain = water, winter = snow powder,
    // off-road = dirt/dust. Low quality sprays half the particles.
    const scrubbingNow = Math.abs(state.speed) > 8
      && ((isBraking && Math.abs(state.speed) > 14) || state.drift > 0.35 || input.space);
    // Spray ONLY when tires scrub (hard brake / drift / handbrake).
    // Normal driving — road or off-road, any speed — raises nothing.
    const sprayMode = !scrubbingNow ? null
      : currentSeason === 'winter' ? 'snow'
      : isRaining ? 'rain'
      : 'dirt';
    const spraying = Boolean(sprayMode) && Math.abs(state.speed) > 7;
    spray.visible = spraying;
    if (spraying) {
      const look = { rain: [0xcfe4f5, 0.07, 0.22], snow: [0xffffff, 0.1, 0.5], dirt: [0x9a7b52, 0.09, 0.4] }[sprayMode];
      spray.material.color.setHex(look[0]);
      spray.material.size = look[1];
      spray.material.opacity = look[2];
      sprayGeo.setDrawRange(0, sprayQuality === 'high' ? SPRAY : SPRAY / 2);
      for (let i = 0; i < SPRAY; i++) {
        const j = i * 3;
        sprayPos[j] += sprayVel[j] * dt;
        sprayPos[j + 1] += sprayVel[j + 1] * dt;
        sprayPos[j + 2] += sprayVel[j + 2] * dt;
        sprayVel[j + 1] -= 9.5 * dt;
        if (sprayPos[j + 1] < 0.02) {
          const side = i % 2 === 0 ? -0.95 : 0.95;
          sprayPos[j] = side + (Math.random() - 0.5) * 0.3;
          sprayPos[j + 1] = 0.12;
          sprayPos[j + 2] = -1.55;
          sprayVel[j] = (Math.random() - 0.5) * 1.6;
          sprayVel[j + 1] = 1.2 + Math.random() * 2.2;
          sprayVel[j + 2] = -Math.abs(state.speed) * (0.22 + Math.random() * 0.2);
        }
      }
      sprayGeo.attributes.position.needsUpdate = true;
    }

    // Dust cloud: dry off-road only (winter = snow spray, rain = wet spray,
    // both handled above; no dust then). Bigger/softer than the dirt spray,
    // trailing and billowing behind the rear wheels.
    // Dust only with a reason: hard brake/drift/handbrake scrubbing, or
    // genuinely fast off-road. Normal paved/slow driving raises nothing.
    const dusting = currentSeason !== 'winter' && currentSeason !== 'rainy' && !isRaining
      && scrubbingNow;
    dust.points.visible = dusting;
    if (dusting) {
      const dustT = Math.min(1, Math.abs(state.speed) / 22) * Math.max(offroad, scrubbingNow ? 0.55 : 0);
      dust.points.material.opacity = 0.07 + dustT * 0.15;
      dust.points.material.size = 1.15 + dustT * 0.9;
      dust.geo.setDrawRange(0, sprayQuality === 'high' ? dust.count : dust.count >> 1);
      for (let i = 0; i < dust.count; i++) {
        const j = i * 3;
        dust.life[i] -= dt;
        dust.pos[j] += dust.vel[j] * dt;
        dust.pos[j + 1] += dust.vel[j + 1] * dt;
        dust.pos[j + 2] += dust.vel[j + 2] * dt;
        dust.vel[j] *= 1 - 0.7 * dt; // billow outward, then settle
        dust.vel[j + 1] += (0.25 - dust.vel[j + 1]) * dt * 1.6;
        if (dust.life[i] <= 0 || dust.pos[j + 2] < -10) {
          const side = i % 2 === 0 ? -0.95 : 0.95;
          dust.pos[j] = side + (Math.random() - 0.5) * 0.5;
          dust.pos[j + 1] = 0.22 + Math.random() * 0.25;
          dust.pos[j + 2] = -1.7;
          dust.vel[j] = side * (0.5 + Math.random() * 0.9);
          dust.vel[j + 1] = 0.7 + Math.random() * 0.9;
          dust.vel[j + 2] = -Math.abs(state.speed) * (0.3 + Math.random() * 0.22);
          dust.life[i] = 0.9 + Math.random() * 0.9;
        }
      }
      dust.geo.attributes.position.needsUpdate = true;
    }

    // Staged smoke, deliberately SMALL (never a huge white cloud):
    // 55-74 light grey wisp, 75-91 black smoke, 92+ fire-orange plume.
    const smoking = state.damage >= 55;
    smoke.points.visible = smoking;
    if (smoking) {
      const smokeT = Math.min(1, (state.damage - 55) / 45);
      const onFire = state.damage >= 92;
      smoke.points.material.opacity = onFire ? 0.34 : state.damage >= 75 ? 0.24 : 0.11;
      smoke.points.material.size = onFire ? 0.72 : state.damage >= 75 ? 0.58 : 0.42;
      if (onFire) smoke.points.material.color.setRGB(1.0, 0.42 + Math.random() * 0.18, 0.08);
      else if (state.damage >= 75) smoke.points.material.color.setRGB(0.13, 0.13, 0.14);
      else smoke.points.material.color.setRGB(0.92, 0.93, 0.95); // white smoke (11-12 hits)
      smoke.geo.setDrawRange(0, sprayQuality === 'high' ? smoke.count : smoke.count >> 1);
      for (let i = 0; i < smoke.count; i++) {
        const j = i * 3;
        smoke.life[i] -= dt;
        smoke.pos[j] += smoke.vel[j] * dt;
        smoke.pos[j + 1] += smoke.vel[j + 1] * dt;
        smoke.pos[j + 2] += smoke.vel[j + 2] * dt;
        smoke.vel[j + 1] += 0.55 * dt; // hot smoke keeps rising
        if (smoke.life[i] <= 0 || smoke.pos[j + 1] > 2.5) {
          smoke.pos[j] = (Math.random() - 0.5) * 0.7;
          smoke.pos[j + 1] = 0.92;
          smoke.pos[j + 2] = 1.75 + (Math.random() - 0.5) * 0.4;
          smoke.vel[j] = (Math.random() - 0.5) * 0.35;
          smoke.vel[j + 1] = 1.1 + Math.random() * 0.8 + smokeT * 0.7;
          smoke.vel[j + 2] = -Math.abs(state.speed) * 0.42 - 0.3;
          smoke.life[i] = 0.65 + Math.random() * 0.55;
        }
      }
      smoke.geo.attributes.position.needsUpdate = true;
    }

    // Lay tire marks only when the tires are really scrubbing: hard brake at
    // speed, drift, or handbrake. Normal driving leaves nothing.
    const scrubbing = scrubbingNow;
    if (scrubbing) {
      markAcc += Math.abs(state.speed) * dt;
      if (markAcc > 1.0) {
        markAcc = 0;
        const sinH = Math.sin(state.heading), cosH = Math.cos(state.heading);
        for (const side of [-0.95, 0.95]) {
          const wx = state.x + cosH * side + sinH * -1.55;
          const wz = state.z - sinH * side + cosH * -1.55;
          markDummy.position.set(wx, 0.06, wz);
          markDummy.rotation.set(0, state.heading, 0);
          markDummy.scale.set(1, 1, 1);
          markDummy.updateMatrix();
          markInst.setMatrixAt(markCursor, markDummy.matrix);
          markAge[markCursor] = 0;
          markCursor = (markCursor + 1) % MARK_CAP;
        }
        markInst.instanceMatrix.needsUpdate = true;
      }
    }
    // Fade marks over ~25s (shared opacity steps via scale shrink at end of life)
    let markDirty = false;
    for (let i = 0; i < MARK_CAP; i++) {
      if (markAge[i] > 25) continue;
      markAge[i] += dt;
      if (markAge[i] > 25) { markInst.setMatrixAt(i, markZero); markDirty = true; }
    }
    if (markDirty) markInst.instanceMatrix.needsUpdate = true;
    markMat.color.setHex(currentSeason === 'winter' ? 0x3a4656 : 0x111111);

    return {
      speedKmh: Math.round(Math.abs(state.speed) * 3.6),
      isReversing: state.speed < -0.5,
      isBraking,
      didCollide,
      fuel: Math.round(state.fuel),
      position: carRoot.position,
      heading: state.heading,
      offroad: state.offroad, // effective 0..1 (setSurface + coastal merge)
      drift: state.drift, // 0..1 magnitude
      driftSlip: state.driftSlip, // signed -1..1
      steerAngle: state.steerAngle,
      damage: Math.round(state.damage),
      hits: state.hits, // 0..15 counted impacts
      bump: state.bump, // remaining speed-breaker bounce amplitude
      bodyStyle,
    };
  }

  function teleport(x, z, heading) {
    clearDrift();
    state.x = x;
    state.z = z;
    state.heading = heading;
    state.speed = 0;
    state.steerAngle = 0;
    carRoot.position.set(x, 0.15, z);
    carRoot.rotation.set(0, heading, 0);
  }

  return {
    mesh: carRoot,
    state,
    update,
    resetPosition,
    teleport,
    setPaintColor,
    getPaintColor: () => selectedPaintHex,
    setSurface,
    setBodyStyle,
    getBodyStyle: () => bodyStyle,
    // Car is created before the world (so the GLB loads in parallel);
    // the world hands over its spawn point once built.
    setSpawnPoint: (spawn) => { customSpawn = spawn; resetPosition(); },
    isModelReady: () => modelReady,
    setGraphicsQuality: (quality) => { sprayQuality = quality; },
    setRaining: (raining) => { isRaining = Boolean(raining); },
    setSeason: (season) => { currentSeason = season || 'summer'; },
  };
}

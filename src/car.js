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

  scene.add(carRoot);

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

      // Hide procedural fallback body, light bars & wheels (keep SpotLights active!)
      bodyMesh.visible = false;
      dashboard.visible = false;
      clusterScreen.visible = false;
      steeringWheel.visible = false;
      proceduralLights.forEach((m) => {
        m.visible = false;
      });
      frontSteerPivots.forEach((p) => {
        p.visible = false;
      });
      wheelMeshes.forEach((w) => {
        if (w.parent) w.parent.visible = false;
      });

      chassis.add(model);
      modelReady = true;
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
  };

  function resetPosition() {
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
    bodyMat.color.set(hex);
    bmwPaintMaterials.forEach((m) => {
      m.color.set(hex);
      m.needsUpdate = true;
    });
  }

  function update(dt, input, isDark, obstacles = [], isBlockedByWater = null) {
    // Speed limiter: 0.5X caps player top speed at ~70 KM/H for narrow roads,
    // 1X = 140 KM/H, 2X = 250 KM/H. Only the player's cap changes; mission
    // timers and traffic keep normal time (not slow motion).
    const factor = state.speedFactor || 1;
    const baseMax = factor >= 2 ? (state.hasEngineTune ? 77.8 : 69.45) : 38.89 * factor;
    const nitroActive = state.hasNitro && input.nitro && state.fuel > 2;
    const maxSpeed = state.fuel <= 0 ? 5.5 : nitroActive ? baseMax * 1.15 : baseMax;
    const maxReverse = -18;
    const accel = nitroActive ? 46 : factor >= 2 ? 38 : factor <= 0.5 ? 20 : 28;
    const brakeForce = 42;
    const drag = 5.2;

    // Drain fuel gradually while driving
    if (Math.abs(state.speed) > 1.5 && state.fuel > 0) {
      const drainRate = (state.hasEcoTank ? 0.08 : 0.16) * (nitroActive ? 2.2 : 1.0);
      state.fuel = Math.max(0, state.fuel - drainRate * dt);
    }

    let isBraking = false;
    if (input.up) {
      state.speed += accel * dt;
    } else if (input.down) {
      if (state.speed > 1.5) {
        state.speed -= brakeForce * dt;
        isBraking = true;
      } else {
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

    state.speed = THREE.MathUtils.clamp(state.speed, maxReverse, maxSpeed);

    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const maxSteer = 0.52;
    state.steerAngle = THREE.MathUtils.lerp(state.steerAngle, targetSteer * maxSteer, Math.min(1, dt * 8));

    const speedFactor = Math.min(1, Math.abs(state.speed) / 8);
    const turnDir = state.speed >= 0 ? 1 : -1;
    state.heading += state.steerAngle * speedFactor * turnDir * 2.1 * state.gripFactor * dt;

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

    const targetPitch = (input.up ? -0.025 : 0) + (isBraking ? 0.035 : 0);
    const targetRoll = -state.steerAngle * speedFactor * 0.08;
    chassis.rotation.x = THREE.MathUtils.lerp(chassis.rotation.x, targetPitch, Math.min(1, dt * 8));
    chassis.rotation.z = THREE.MathUtils.lerp(chassis.rotation.z, targetRoll, Math.min(1, dt * 8));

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

    // Rain spray kicked up behind the rear wheels at speed
    const spraying = isRaining && sprayQuality === 'high' && Math.abs(state.speed) > 7;
    spray.visible = spraying;
    if (spraying) {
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

    if (!isFlatWorld) {
      const { dist } = getRoadInfo(state.x, state.z);
      if (dist > 9.5 && Math.abs(state.speed) > 20) {
        state.speed *= 1 - 0.32 * dt;
      }
    }

    return {
      speedKmh: Math.round(Math.abs(state.speed) * 3.6),
      isReversing: state.speed < -0.5,
      isBraking,
      didCollide,
      fuel: Math.round(state.fuel),
      position: carRoot.position,
      heading: state.heading,
    };
  }

  function teleport(x, z, heading) {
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
    // Car is created before the world (so the GLB loads in parallel);
    // the world hands over its spawn point once built.
    setSpawnPoint: (spawn) => { customSpawn = spawn; resetPosition(); },
    isModelReady: () => modelReady,
    setGraphicsQuality: (quality) => { sprayQuality = quality; },
    setRaining: (raining) => { isRaining = Boolean(raining); },
  };
}

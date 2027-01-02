import * as THREE from 'three';
import { buildTrunkPath } from './roadgraph.js';

// Race + Police modes (Real Area only).
// Race: player + 3 AI, checkpoints, countdown, live position, finish
// reward. Routes rotate highway -> village -> bridge after each finished
// race; setRaceRoute('highway'|'village'|'bridge') pins one route and
// setRaceRoute('auto') resumes rotation. Highway = C&B/N8 trunk run,
// village = small-road graph route, bridge = trunk run across Payra Bridge.
// Police: siren car chases a fleeing criminal who prefers small village
// roads; catch by staying close (bust meter) or contact damage. No
// shooting/blood. Fail on timeout or losing him for too long. Difficulty
// level (localStorage 'ld3d-police-level', 1..10) rises on each catch and
// drops by one on escape, so a too-hard level is never a permanent wall.

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const nightGlassMats = [];
const nightHeadMats = [];
const nightTailMats = [];
let modesNight = false;
function setModesNight(isDark) {
  if (Boolean(isDark) === modesNight) return;
  modesNight = Boolean(isDark);
  nightGlassMats.forEach((m) => { m.emissiveIntensity = modesNight ? 0.85 : 0; });
  nightHeadMats.forEach((m) => { m.emissiveIntensity = modesNight ? 2.6 : 0; });
  nightTailMats.forEach((m) => { m.emissiveIntensity = modesNight ? 1.6 : 0; });
}
function createAICarMesh(color, police = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: police ? 0xf8fafc : color, roughness: 0.35, metalness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a, roughness: 0.12, transparent: true, opacity: 0.8,
    emissive: 0xffb45c, emissiveIntensity: 0, // cabin light at night
  });
  nightGlassMats.push(glassMat);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  g.add(box(1.9, 0.55, 4.4, bodyMat, 0, 0.55, 0));
  g.add(box(1.7, 0.5, 2.1, glassMat, 0, 1.05, -0.15));
  if (police) {
    g.add(box(1.94, 0.3, 4.44, darkMat, 0, 0.42, 0)); // blue band
  } else {
    g.add(box(1.7, 0.08, 0.5, bodyMat, 0, 1.02, -2.05)); // spoiler
  }
  [[-0.85, 1.45], [0.85, 1.45], [-0.85, -1.45], [0.85, -1.45]].forEach(([x, z]) => {
    const geo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14);
    geo.rotateZ(Math.PI / 2);
    const w = new THREE.Mesh(geo, tireMat);
    w.position.set(x, 0.36, z);
    g.add(w);
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0,
  });
  nightHeadMats.push(headMat);
  [-0.6, 0.6].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), headMat);
    hl.position.set(x, 0.62, 2.22);
    g.add(hl);
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d, emissive: 0xff1e1e, emissiveIntensity: 0,
  });
  nightTailMats.push(tailMat);
  g.add(box(1.3, 0.12, 0.07, tailMat, 0, 0.62, -2.22));
  g.visible = false;
  return g;
}

function createSirenBar() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626, emissive: 0xff2222, emissiveIntensity: 0.4,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb, emissive: 0x2266ff, emissiveIntensity: 0.4,
  });
  g.add(box(0.55, 0.16, 0.3, redMat, -0.3, 0, 0));
  g.add(box(0.55, 0.16, 0.3, blueMat, 0.3, 0, 0));
  g.position.set(0, 1.42, -0.1);
  g.visible = false;
  return { group: g, redMat, blueMat };
}

export function createModes(scene, world, graph, car, hooks = {}) {
  const trunk = buildTrunkPath(world.trunkPaths || []);
  const racers = [0xdc2626, 0x2563eb, 0xf59e0b].map((c) => {
    const mesh = createAICarMesh(c);
    scene.add(mesh);
    return { mesh, dist: 0, speed: 0, baseSpeed: 25, lane: 0, x: 0, z: 0, radius: 1.7, finished: false };
  });
  const criminal = {
    mesh: createAICarMesh(0x111827),
    x: 0, z: 0, heading: 0, speed: 0, radius: 1.7,
    path: [], pathIdx: 0, targetNode: null,
  };
  scene.add(criminal.mesh);
  const siren = createSirenBar();
  car.mesh.add(siren.group);

  // Criminal marker: bobbing red cone + ground ring so he is easy to spot
  // in the 3D view, not just on the minimap.
  const crimMarker = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(1.1, 2.4, 16);
  coneGeo.rotateX(Math.PI);
  const crimCone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  crimCone.position.y = 5.2;
  crimMarker.add(crimCone);
  const crimRingGeo = new THREE.RingGeometry(2.6, 3.3, 28);
  crimRingGeo.rotateX(-Math.PI / 2);
  const crimRing = new THREE.Mesh(crimRingGeo, new THREE.MeshBasicMaterial({
    color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.85,
  }));
  crimRing.position.y = 0.3;
  crimMarker.add(crimRing);
  crimMarker.visible = false;
  scene.add(crimMarker);

  // Checkpoint ring (race) / target ring (police reuses same visual language)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9,
  });
  const ringGeo = new THREE.RingGeometry(4.2, 5.6, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.26;
  ring.visible = false;
  scene.add(ring);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15, transparent: true, opacity: 0.16,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const beamGeo = new THREE.CylinderGeometry(4.2, 4.2, 30, 24, 1, true);
  beamGeo.translate(0, 15, 0);
  ring.add(new THREE.Mesh(beamGeo, beamMat));

  let mode = 'taxi';
  let state = 'idle'; // idle | countdown | running | finished
  let countdown = 0;
  let elapsed = 0;
  let result = null;

  // Race state. Racers/player progress = metres along racePath (polyline),
  // whatever route built it, so AI/checkpoints work the same on all routes.
  const RACE_ROUTES = ['highway', 'village', 'bridge'];
  const ROUTE_META = {
    highway: { name: '🛣️ C&B Highway', rewards: [300, 200, 120, 60], aiBase: 33, cornerMax: 38, cornerMin: 24 },
    village: { name: '🏘️ Village Roads', rewards: [250, 170, 100, 50], aiBase: 24.5, cornerMax: 30, cornerMin: 15 },
    bridge: { name: '🌉 Payra Bridge Run', rewards: [400, 280, 160, 80], aiBase: 33.5, cornerMax: 38, cornerMin: 24 },
  };
  let raceRoute = 'highway'; // route the next race will use (rotates/pinned)
  let activeRaceRoute = 'highway'; // route of the race in progress
  let raceRoutePinned = false;
  let racePath = [];
  let raceCum = [0];
  let raceLength = 0;
  let checkpoints = []; // [{x, z, at}] at = metres along racePath
  let nextCheckpoint = 0;
  let playerProgress = 0;

  // Police state
  const POLICE_LEVEL_KEY = 'ld3d-police-level';
  const POLICE_MAX_LEVEL = 10;
  let policeLevel = 1;
  try {
    policeLevel = Math.max(1, Math.min(POLICE_MAX_LEVEL,
      parseInt(localStorage.getItem(POLICE_LEVEL_KEY), 10) || 1));
  } catch (e) { /* storage unavailable: level 1 */ }
  function savePoliceLevel() {
    try { localStorage.setItem(POLICE_LEVEL_KEY, String(policeLevel)); } catch (e) { /* ignore */ }
  }
  // Scaling knobs for the current level (t = 0 at level 1, capped at 9).
  function policeTuning() {
    const t = Math.min(policeLevel - 1, POLICE_MAX_LEVEL - 1);
    return {
      t,
      topSpeed: 19 + Math.min(6, t * 0.8), // 68 -> 90 KM/H, player cap 140
      accel: 10 + Math.min(6, t * 0.7),
      turnRate: 2.2 + Math.min(0.9, t * 0.12),
      sharpSlow: 0.45 + Math.min(0.2, t * 0.025),
      mediumSlow: 0.65 + Math.min(0.18, t * 0.022),
      routeCandidates: 14 + Math.min(16, t * 2),
      trunkPenalty: Math.max(2.5, 7 - t * 0.5), // high levels use highway too
      bustRate: Math.max(10.5, 16 - t * 0.6),
      lostLimit: Math.max(8, 12 - t * 0.4),
      timeLimit: 180 + Math.min(90, t * 10),
      reward: 250 + t * 50,
    };
  }
  let bustMeter = 0; // 0..100, fills while close
  let damage = 0; // 0..100 from contact
  let lostTimer = 0;
  let policeTimer = 0;

  function hideAll() {
    racers.forEach((r) => { r.mesh.visible = false; });
    criminal.mesh.visible = false;
    ring.visible = false;
    siren.group.visible = false;
    crimMarker.visible = false;
  }

  function setRaceRoute(route) {
    if (route === 'auto' || route === null || route === undefined) {
      raceRoutePinned = false;
      return raceRoute;
    }
    if (!RACE_ROUTES.includes(route)) return raceRoute;
    raceRoute = route;
    raceRoutePinned = true;
    return raceRoute;
  }

  function buildRacePath(points) {
    racePath = points.filter((pt, i) => i === 0
      || Math.hypot(pt.x - points[i - 1].x, pt.z - points[i - 1].z) > 2);
    raceCum = [0];
    for (let i = 1; i < racePath.length; i++) {
      raceCum.push(raceCum[i - 1]
        + Math.hypot(racePath[i].x - racePath[i - 1].x, racePath[i].z - racePath[i - 1].z));
    }
    raceLength = raceCum[raceCum.length - 1] || 0;
  }

  // Point + direction at `d` metres along racePath (extrapolates past ends
  // so AI can grid up slightly behind the start line).
  function sampleRacePath(d) {
    if (!racePath.length) return { x: 0, z: 0, dirX: 0, dirZ: 1 };
    if (racePath.length === 1) return { x: racePath[0].x, z: racePath[0].z, dirX: 0, dirZ: 1 };
    let i = 0;
    if (d <= 0) i = 0;
    else if (d >= raceLength) i = racePath.length - 2;
    else {
      let lo = 0;
      let hi = raceCum.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (raceCum[mid] <= d) lo = mid; else hi = mid;
      }
      i = lo;
    }
    const a = racePath[i];
    const b = racePath[i + 1];
    const segLen = raceCum[i + 1] - raceCum[i] || 1;
    const t = (d - raceCum[i]) / segLen;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * t, z: a.z + dz * t, dirX: dx / len, dirZ: dz / len };
  }

  // Player progress along racePath; search window around last progress so a
  // path that passes near itself cannot teleport progress across the map.
  function nearestRaceProgress(x, z) {
    let bestD = playerProgress;
    let bestDistSq = Infinity;
    const search = (from, to) => {
      for (let i = 0; i < racePath.length - 1; i++) {
        if (raceCum[i + 1] < from || raceCum[i] > to) continue;
        const a = racePath[i];
        const b = racePath[i + 1];
        const vx = b.x - a.x;
        const vz = b.z - a.z;
        const l2 = vx * vx + vz * vz || 1;
        let t = ((x - a.x) * vx + (z - a.z) * vz) / l2;
        t = Math.max(0, Math.min(1, t));
        const px = a.x + t * vx;
        const pz = a.z + t * vz;
        const dSq = (x - px) ** 2 + (z - pz) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestD = raceCum[i] + t * (raceCum[i + 1] - raceCum[i]);
        }
      }
    };
    search(playerProgress - 280, playerProgress + 380);
    if (bestDistSq === Infinity) search(-Infinity, Infinity);
    return bestD;
  }

  // Arc-length dist of the trunk point nearest latitude z. Trunk dist 0 is
  // the far south end and grows northward, so a larger z = smaller dist.
  function trunkDistAtZ(z) {
    let best = 0;
    let minD = Infinity;
    for (let i = 0; i < trunk.path.length; i++) {
      const d = Math.abs(trunk.path[i].z - z);
      if (d < minD) { minD = d; best = i; }
    }
    return trunk.cum[best];
  }

  function trunkRacePoints(startDist, finishDist) {
    // trunk.sample: dist 0 = far south (bridge end), total = far north.
    // Travel is southward, so points run startDist -> finishDist.
    const pts = [];
    for (let d = startDist; d > finishDist; d -= 40) {
      const sm = trunk.sample(d);
      pts.push({ x: sm.x, z: sm.z });
    }
    const end = trunk.sample(finishDist);
    pts.push({ x: end.x, z: end.z });
    return pts;
  }

  function villageRacePoints() {
    // Small-road route through the graph: trunk edges penalised x8, target
    // a destination whose road route is roughly 1.3-2.4 km.
    if (!graph || !graph.shortestPath || !graph.randomNodeNear) return null;
    const spawn = world.spawnPoint;
    let best = null;
    for (let tries = 0; tries < 8; tries++) {
      const node = graph.randomNodeNear(spawn.x, spawn.z, 650, 1100);
      const path = graph.shortestPath(spawn.x, spawn.z, node.x, node.z, 8);
      if (!path || path.length < 4) continue;
      let len = 0;
      for (let i = 1; i < path.length; i++) {
        len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
      }
      if (!best || Math.abs(len - 1800) < Math.abs(best.len - 1800)) best = { path, len };
      if (len >= 1300 && len <= 2400) break;
    }
    return best && best.len > 500 ? best.path.map((pt) => ({ x: pt.x, z: pt.z })) : null;
  }

  function startRace() {
    const spawnDist = trunk.nearestDist(world.spawnPoint.x, world.spawnPoint.z);
    if (raceRoute === 'village') {
      const pts = villageRacePoints();
      if (pts) buildRacePath(pts);
      else raceRoute = 'highway'; // graph unavailable: fall back, stay honest in info
    }
    if (raceRoute === 'bridge') {
      // Inside the playable map: start north of Payra Bridge (z~3400, by
      // Lebukhali Nagar gate) and finish in Lebukhali (z~5600, before the
      // bus station). The old finish used the trunk's far south end
      // (z~7005), ~1 km past the terrain edge (z=6000) with no ground/detail.
      const finishDist = trunkDistAtZ(5600);
      const startDist = trunkDistAtZ(3400);
      buildRacePath(trunkRacePoints(startDist, finishDist));
    } else if (raceRoute === 'highway') {
      // Original run: from spawn latitude south toward the bridge, 2.6 km.
      const finishDist = Math.max(120, spawnDist - 2600);
      const startDist = Math.min(trunk.total - 80, finishDist + 2600);
      buildRacePath(trunkRacePoints(startDist, finishDist));
    }

    activeRaceRoute = raceRoute;
    const cpEvery = raceRoute === 'village' ? 400 : 520;
    checkpoints = [];
    for (let d = cpEvery; d < raceLength - 220; d += cpEvery) {
      const sm = sampleRacePath(d);
      checkpoints.push({ x: sm.x, z: sm.z, at: d });
    }
    const fin = sampleRacePath(raceLength);
    checkpoints.push({ x: fin.x, z: fin.z, at: raceLength });
    nextCheckpoint = 0;
    playerProgress = 0;

    const start = sampleRacePath(0);
    const heading = Math.atan2(start.dirX, start.dirZ);
    const rx = start.dirZ; // right of travel direction
    const rz = -start.dirX;
    const laneHalf = raceRoute === 'village' ? 2.2 : 3.4;
    car.teleport(start.x + rx * laneHalf, start.z + rz * laneHalf, heading);
    const lanes = [-laneHalf, laneHalf, -laneHalf];
    const meta = ROUTE_META[raceRoute];
    racers.forEach((r, i) => {
      r.dist = 6 - i * 9; // staggered grid, slight head start like before
      r.lane = lanes[i];
      r.baseSpeed = meta.aiBase + i * 1.5; // highway ~119-130 KM/H vs player 140 cap
      r.speed = 0;
      r.finished = false;
      r.mesh.visible = true;
      placeRacer(r);
    });
    ring.visible = true;
    moveRingToCheckpoint();
    state = 'countdown';
    countdown = 3.2;
    elapsed = 0;
    result = null;
  }

  function placeRacer(r) {
    const sm = sampleRacePath(r.dist);
    r.x = sm.x + sm.dirZ * r.lane;
    r.z = sm.z - sm.dirX * r.lane;
    r.mesh.position.set(r.x, 0.14, r.z);
    r.mesh.rotation.y = Math.atan2(sm.dirX, sm.dirZ);
  }

  function moveRingToCheckpoint() {
    if (nextCheckpoint >= checkpoints.length) {
      ring.visible = false;
      return;
    }
    const cp = checkpoints[nextCheckpoint];
    ring.position.set(cp.x, 0.26, cp.z);
    ringMat.color.setHex(nextCheckpoint === checkpoints.length - 1 ? 0x22c55e : 0xfacc15);
    beamMat.color.copy(ringMat.color);
  }

  function startPolice() {
    car.resetPosition();
    siren.group.visible = true;
    // Criminal starts ~180m away on a (preferably small) road.
    const node = graph.randomNodeNear(car.state.x, car.state.z,
      150 + policeTuning().t * 10, 240 + policeTuning().t * 14);
    criminal.x = node.x;
    criminal.z = node.z;
    criminal.speed = 0;
    criminal.path = [];
    criminal.pathIdx = 0;
    criminal.mesh.visible = true;
    criminal.mesh.position.set(criminal.x, 0.14, criminal.z);
    crimMarker.visible = true;
    crimMarker.position.set(criminal.x, 0, criminal.z);
    bustMeter = 0;
    damage = 0;
    lostTimer = 0;
    policeTimer = policeTuning().timeLimit;
    ring.visible = false;
    state = 'countdown';
    countdown = 1.2;
    elapsed = 0;
    result = null;
  }

  function start(nextMode) {
    mode = nextMode;
    hideAll();
    state = 'idle';
    result = null;
    if (mode === 'race') startRace();
    else if (mode === 'police') startPolice();
  }

  function stop() {
    mode = 'taxi';
    state = 'idle';
    hideAll();
  }

  function finishRace(playerPos) {
    const ahead = racers.filter((r) => r.dist > playerProgress).length;
    const position = ahead + 1;
    const meta = ROUTE_META[raceRoute];
    const reward = meta.rewards[position - 1] || meta.rewards[3];
    state = 'finished';
    result = {
      title: position === 1 ? '🏆 Race Won!' : `🏁 Finished ${position}${['st', 'nd', 'rd', 'th'][position - 1]}`,
      detail: `${meta.name} • Time ${elapsed.toFixed(1)}s • Reward +৳${reward}`,
      reward,
      route: raceRoute,
      routeName: meta.name,
      position,
    };
    // Rotate to the next route for the following race unless pinned.
    if (!raceRoutePinned) {
      raceRoute = RACE_ROUTES[(RACE_ROUTES.indexOf(raceRoute) + 1) % RACE_ROUTES.length];
    }
    if (hooks.onReward) hooks.onReward(reward);
    if (hooks.onFinish) hooks.onFinish(result);
  }

  function updateRace(dt, playerPos) {
    playerProgress = nearestRaceProgress(playerPos.x, playerPos.z);
    const meta = ROUTE_META[activeRaceRoute];
    racers.forEach((r) => {
      if (r.finished) return;
      // Rubber-banding: AI eases off when ahead of the player, pushes when
      // behind, so the race stays close but beatable at the 140 cap.
      const gap = r.dist - playerProgress; // >0 AI ahead
      const rubber = THREE.MathUtils.clamp(-gap * 0.012, -3.5, 4.5);
      // Corner slowing: look ahead on the route, brake for bends.
      const here = sampleRacePath(r.dist);
      const lookAhead = activeRaceRoute === 'village' ? 55 : 90;
      const aheadPt = sampleRacePath(Math.min(raceLength, r.dist + lookAhead));
      const bend = Math.abs(here.dirX * aheadPt.dirZ - here.dirZ * aheadPt.dirX);
      const cornerCap = THREE.MathUtils.clamp(
        meta.cornerMax - bend * 55, meta.cornerMin, meta.cornerMax);
      const target = Math.min(r.baseSpeed + rubber, cornerCap);
      r.speed += THREE.MathUtils.clamp(target - r.speed, -18 * dt, 13 * dt);
      r.dist += r.speed * dt;
      if (r.dist >= raceLength) {
        r.dist = raceLength;
        r.finished = true;
      }
      placeRacer(r);
    });
    // Checkpoint pass (within 30m of ring centre); last checkpoint = finish.
    if (nextCheckpoint < checkpoints.length) {
      const cp = checkpoints[nextCheckpoint];
      if (Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z) < 30) {
        nextCheckpoint++;
        if (hooks.onCheckpoint) hooks.onCheckpoint(nextCheckpoint, checkpoints.length);
        moveRingToCheckpoint();
        if (nextCheckpoint >= checkpoints.length) finishRace(playerPos);
      }
    }
    if (state === 'running' && playerProgress >= raceLength - 12) {
      finishRace(playerPos);
    }
    const position = racers.filter((r) => r.dist > playerProgress).length + 1;
    const cp = checkpoints[Math.min(nextCheckpoint, checkpoints.length - 1)];
    return {
      badge: `RACE ${position}/4`,
      label: nextCheckpoint < checkpoints.length
        ? `Checkpoint ${nextCheckpoint + 1}/${checkpoints.length} • ${meta.name}`
        : 'Finish!',
      dist: Math.max(0, Math.round(raceLength - playerProgress)),
      route: activeRaceRoute,
      routeName: meta.name,
      position,
      checkpoint: Math.min(nextCheckpoint + 1, checkpoints.length),
      checkpointsTotal: checkpoints.length,
      targetX: cp ? cp.x : undefined,
      targetZ: cp ? cp.z : undefined,
    };
  }

  function criminalPickRoute(playerPos) {
    // Flee away from player, preferring small roads. Higher levels sample
    // more candidates, weight distance from the player more (less random),
    // aim farther away, and are more willing to use the highway.
    const tune = policeTuning();
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < tune.routeCandidates; i++) {
      const node = graph.randomNodeNear(criminal.x, criminal.z,
        260 + tune.t * 15, 520 + tune.t * 25);
      const away = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
      const score = away * (1 + tune.t * 0.06)
        + Math.random() * Math.max(40, 120 - tune.t * 8);
      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    criminal.path = graph.shortestPath(criminal.x, criminal.z, best.x, best.z, tune.trunkPenalty);
    criminal.pathIdx = 0;
  }

  function updatePolice(dt, playerPos, playerSpeedKmh) {
    const tune = policeTuning();
    policeTimer -= dt;
    const distToPlayer = Math.hypot(criminal.x - playerPos.x, criminal.z - playerPos.z);

    if (!criminal.path.length || criminal.pathIdx >= criminal.path.length) {
      criminalPickRoute(playerPos);
    }
    const wp = criminal.path[Math.min(criminal.pathIdx, criminal.path.length - 1)];
    if (wp) {
      const dx = wp.x - criminal.x;
      const dz = wp.z - criminal.z;
      const d = Math.hypot(dx, dz);
      if (d < 6) {
        criminal.pathIdx++;
      } else {
        // Speed: brisk on straights, slower when the next turn is sharp.
        const nextWp = criminal.path[Math.min(criminal.pathIdx + 1, criminal.path.length - 1)];
        let turnSlow = 1;
        if (nextWp) {
          const a1 = Math.atan2(dx, dz);
          const a2 = Math.atan2(nextWp.x - wp.x, nextWp.z - wp.z);
          let da = Math.abs(a2 - a1);
          if (da > Math.PI) da = Math.PI * 2 - da;
          turnSlow = da > 1.1 ? tune.sharpSlow : da > 0.6 ? tune.mediumSlow : 1;
        }
        const targetSpeed = tune.topSpeed * turnSlow; // 68 KM/H at Lv1, 90 at Lv10
        criminal.speed += THREE.MathUtils.clamp(targetSpeed - criminal.speed, -20 * dt, tune.accel * dt);
        const targetHeading = Math.atan2(dx, dz);
        let dh = targetHeading - criminal.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        criminal.heading += THREE.MathUtils.clamp(dh, -tune.turnRate * dt, tune.turnRate * dt);
        criminal.x += Math.sin(criminal.heading) * criminal.speed * dt;
        criminal.z += Math.cos(criminal.heading) * criminal.speed * dt;
      }
    }
    criminal.mesh.position.set(criminal.x, 0.14, criminal.z);
    criminal.mesh.rotation.y = criminal.heading;
    crimMarker.position.set(criminal.x, 0, criminal.z);
    crimCone.position.y = 5.2 + Math.sin(elapsed * 4) * 0.5;
    crimCone.rotation.y = elapsed * 2.5;

    // Siren flash.
    const flash = Math.sin(elapsed * 14) > 0;
    siren.redMat.emissiveIntensity = flash ? 3.2 : 0.3;
    siren.blueMat.emissiveIntensity = flash ? 0.3 : 3.2;

    // Bust meter fills while close; contact adds damage. Either wins.
    if (distToPlayer < 16) bustMeter = Math.min(100, bustMeter + dt * tune.bustRate);
    else bustMeter = Math.max(0, bustMeter - dt * 5);
    if (distToPlayer < 4.6 && playerSpeedKmh > 18) {
      damage = Math.min(100, damage + dt * 55);
      criminal.speed *= 0.92;
    }
    if (distToPlayer > 380) lostTimer += dt;
    else lostTimer = Math.max(0, lostTimer - dt * 2);

    if (bustMeter >= 100 || damage >= 100) {
      const reward = tune.reward;
      const clearedLevel = policeLevel;
      policeLevel = Math.min(POLICE_MAX_LEVEL, policeLevel + 1);
      savePoliceLevel();
      state = 'finished';
      result = {
        title: '🚓 অপরাধী ধরা পড়েছে!',
        detail: `Level ${clearedLevel} cleared • Time ${elapsed.toFixed(1)}s • Reward +৳${reward}`
          + (policeLevel > clearedLevel ? ` • Next: Level ${policeLevel}` : ' • Max level!'),
        reward,
        level: clearedLevel,
        nextLevel: policeLevel,
      };
      criminal.speed = 0;
      crimMarker.visible = false;
      if (hooks.onReward) hooks.onReward(reward);
      if (hooks.onFinish) hooks.onFinish(result);
    } else if (policeTimer <= 0 || lostTimer > tune.lostLimit) {
      const failedLevel = policeLevel;
      policeLevel = Math.max(1, policeLevel - 1);
      savePoliceLevel();
      state = 'finished';
      result = {
        title: '💨 অপরাধী পালিয়ে গেছে',
        detail: (lostTimer > tune.lostLimit ? 'You lost him. ' : 'Time up. ')
          + (policeLevel < failedLevel
            ? `Level drops to ${policeLevel}. Try again!`
            : 'Try again!'),
        reward: 0,
        level: failedLevel,
        nextLevel: policeLevel,
      };
      if (hooks.onFinish) hooks.onFinish(result);
    }

    const meter = Math.round(Math.max(bustMeter, damage));
    return {
      badge: `POLICE Lv${policeLevel}`,
      label: `ধরুন! Bust ${meter}% • ${Math.max(0, Math.ceil(policeTimer))}s`,
      dist: Math.round(distToPlayer),
      level: policeLevel,
      bustMeter: meter,
      timeLeft: Math.max(0, Math.ceil(policeTimer)),
      targetX: criminal.x,
      targetZ: criminal.z,
    };
  }

  function update(dt, playerPos, playerSpeedKmh = 0) {
    if (mode !== 'race' && mode !== 'police') return null;
    if (state === 'countdown') {
      countdown -= dt;
      if (countdown <= 0) state = 'running';
      const cp = mode === 'race' ? checkpoints[nextCheckpoint] : null;
      return {
        badge: mode === 'race' ? 'RACE' : `POLICE Lv${policeLevel}`,
        label: (countdown > 0.4 ? `Ready… ${Math.ceil(countdown)}` : 'GO!')
          + (mode === 'race' ? ` • ${ROUTE_META[activeRaceRoute].name}` : ''),
        dist: mode === 'police'
          ? Math.round(Math.hypot(criminal.x - playerPos.x, criminal.z - playerPos.z))
          : Math.round(raceLength),
        route: mode === 'race' ? activeRaceRoute : undefined,
        routeName: mode === 'race' ? ROUTE_META[activeRaceRoute].name : undefined,
        level: mode === 'police' ? policeLevel : undefined,
        targetX: mode === 'police' ? criminal.x : (cp ? cp.x : undefined),
        targetZ: mode === 'police' ? criminal.z : (cp ? cp.z : undefined),
        countdown: true,
      };
    }
    if (state !== 'running') return null;
    elapsed += dt;
    return mode === 'race'
      ? updateRace(dt, playerPos)
      : updatePolice(dt, playerPos, playerSpeedKmh);
  }

  function obstacles() {
    if (state !== 'running' && state !== 'countdown') return [];
    if (mode === 'race') return racers.map((r) => ({ x: r.x, z: r.z, radius: r.radius, kind: 'racer' }));
    if (mode === 'police') return [{ x: criminal.x, z: criminal.z, radius: criminal.radius, kind: 'criminal' }];
    return [];
  }

  return {
    start,
    stop,
    update,
    obstacles,
    setNight: setModesNight,
    get mode() { return mode; },
    get state() { return state; },
    get inputLocked() { return state === 'countdown'; },
    get result() { return result; },
    get racers() { return racers; },
    get criminalPos() { return { x: criminal.x, z: criminal.z }; },
    get checkpointPos() {
      if (mode !== 'race' || nextCheckpoint >= checkpoints.length) return null;
      const cp = checkpoints[nextCheckpoint];
      return { x: cp.x, z: cp.z, isFinish: nextCheckpoint === checkpoints.length - 1 };
    },
    setRaceRoute,
    get raceRoute() { return raceRoute; },
    get routeName() {
      return ROUTE_META[mode === 'race' ? activeRaceRoute : raceRoute].name;
    },
    get level() { return policeLevel; },
    get policeLevel() { return policeLevel; },
    setPoliceLevel(n) {
      policeLevel = Math.max(1, Math.min(POLICE_MAX_LEVEL, Math.round(n) || 1));
      savePoliceLevel();
      return policeLevel;
    },
  };
}

import * as THREE from 'three';
import { buildTrunkPath } from './roadgraph.js';

// Race + Police modes (Real Area only).
// Race: player + 3 AI on the big C&B/N8 road toward Payra Bridge,
// checkpoints, countdown, live position, finish reward.
// Police: siren car chases a fleeing criminal who prefers small village
// roads; catch by staying close (bust meter) or contact damage. No
// shooting/blood. Fail on timeout or losing him for too long.

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function createAICarMesh(color, police = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: police ? 0xf8fafc : color, roughness: 0.35, metalness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a, roughness: 0.12, transparent: true, opacity: 0.8,
  });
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
  [-0.6, 0.6].forEach((x) => {
    const hl = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.2 })
    );
    hl.position.set(x, 0.62, 2.22);
    g.add(hl);
  });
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

  // Race state
  let raceStartDist = 0;
  let raceFinishDist = 0;
  let checkpoints = [];
  let nextCheckpoint = 0;
  let playerProgress = 0;

  // Police state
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

  function startRace() {
    // Start on the C&B road near spawn latitude, race south (+dist is
    // northward in trunk sampling, so race toward decreasing dist/bridge).
    // trunk.sample: dist 0 = far south (bridge end), total = far north.
    // Player spawn z~56; find its dist, race south toward the bridge.
    const spawnDist = trunk.nearestDist(world.spawnPoint.x, world.spawnPoint.z);
    raceFinishDist = Math.max(120, spawnDist - 2600);
    raceStartDist = Math.min(trunk.total - 80, raceFinishDist + 2600);
    checkpoints = [];
    for (let d = raceStartDist - 520; d > raceFinishDist + 200; d -= 520) checkpoints.push(d);
    checkpoints.push(raceFinishDist);
    nextCheckpoint = 0;
    playerProgress = raceStartDist;

    const start = trunk.sample(raceStartDist);
    const heading = Math.atan2(-start.dirX, -start.dirZ); // toward bridge (south)
    // Grid: player right lane, AI staggered left/right/ahead slightly.
    const px = -start.dirZ;
    const pz = start.dirX;
    car.teleport(start.x + px * 3.4, start.z + pz * 3.4, heading);
    const lanes = [-3.4, 3.4, -3.4];
    racers.forEach((r, i) => {
      r.dist = raceStartDist - i * 9 - 4;
      r.lane = lanes[i];
      r.baseSpeed = 33 + i * 1.5; // ~119-130 KM/H vs player 140 cap (1x)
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
    const s = trunk.sample(r.dist);
    r.x = s.x + -s.dirZ * r.lane;
    r.z = s.z + s.dirX * r.lane;
    r.mesh.position.set(r.x, 0.14, r.z);
    r.mesh.rotation.y = Math.atan2(-s.dirX, -s.dirZ);
  }

  function moveRingToCheckpoint() {
    if (nextCheckpoint >= checkpoints.length) {
      ring.visible = false;
      return;
    }
    const s = trunk.sample(checkpoints[nextCheckpoint]);
    ring.position.set(s.x, 0.26, s.z);
    ringMat.color.setHex(nextCheckpoint === checkpoints.length - 1 ? 0x22c55e : 0xfacc15);
    beamMat.color.copy(ringMat.color);
  }

  function startPolice() {
    car.resetPosition();
    siren.group.visible = true;
    // Criminal starts ~180m away on a (preferably small) road.
    const node = graph.randomNodeNear(car.state.x, car.state.z, 150, 240);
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
    policeTimer = 180;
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
    const ahead = racers.filter((r) => r.dist < playerProgress).length;
    const position = ahead + 1;
    const reward = [300, 200, 120, 60][position - 1] || 60;
    state = 'finished';
    result = {
      title: position === 1 ? '🏆 Race Won!' : `🏁 Finished ${position}${['st', 'nd', 'rd', 'th'][position - 1]}`,
      detail: `Time ${elapsed.toFixed(1)}s • Reward +৳${reward}`,
      reward,
    };
    if (hooks.onReward) hooks.onReward(reward);
    if (hooks.onFinish) hooks.onFinish(result);
  }

  function updateRace(dt, playerPos) {
    // Player progress = trunk dist (smaller = closer to bridge/finish).
    playerProgress = trunk.nearestDist(playerPos.x, playerPos.z);
    racers.forEach((r) => {
      if (r.finished) return;
      // Rubber-banding: AI eases off when far ahead, pushes when behind,
      // so the race stays close but beatable at the player's 140 cap.
      const gap = playerProgress - r.dist; // >0 player behind
      const rubber = THREE.MathUtils.clamp(gap * 0.012, -4.5, 3.5);
      // Corner slowing: look ahead on the trunk path, brake for bends
      // (reasonable, not crawling — floor is ~86 KM/H).
      const here = trunk.sample(r.dist);
      const aheadPt = trunk.sample(Math.max(raceFinishDist, r.dist - 90));
      const bend = Math.abs(here.dirX * aheadPt.dirZ - here.dirZ * aheadPt.dirX);
      const cornerCap = THREE.MathUtils.clamp(38 - bend * 55, 24, 38);
      const target = Math.min(r.baseSpeed + rubber, cornerCap);
      r.speed += THREE.MathUtils.clamp(target - r.speed, -18 * dt, 13 * dt);
      r.dist -= r.speed * dt;
      if (r.dist <= raceFinishDist) {
        r.dist = raceFinishDist;
        r.finished = true;
      }
      placeRacer(r);
    });
    // Checkpoint pass (within 26m of ring centre).
    if (nextCheckpoint < checkpoints.length) {
      const s = trunk.sample(checkpoints[nextCheckpoint]);
      if (Math.hypot(playerPos.x - s.x, playerPos.z - s.z) < 30) {
        nextCheckpoint++;
        if (hooks.onCheckpoint) hooks.onCheckpoint(nextCheckpoint, checkpoints.length);
        moveRingToCheckpoint();
      }
    }
    const position = racers.filter((r) => r.dist < playerProgress).length + 1;
    if (playerProgress <= raceFinishDist + 12) {
      finishRace(playerPos);
    }
    return {
      badge: `RACE ${position}/4`,
      label: nextCheckpoint < checkpoints.length
        ? `Checkpoint ${nextCheckpoint + 1}/${checkpoints.length}`
        : 'Finish!',
      dist: Math.max(0, Math.round(playerProgress - raceFinishDist)),
    };
  }

  function criminalPickRoute(playerPos) {
    // Flee away from player, preferring small roads (trunk penalty x7).
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < 14; i++) {
      const node = graph.randomNodeNear(criminal.x, criminal.z, 260, 520);
      const away = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
      const score = away + Math.random() * 120;
      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    criminal.path = graph.shortestPath(criminal.x, criminal.z, best.x, best.z, 7);
    criminal.pathIdx = 0;
  }

  function updatePolice(dt, playerPos, playerSpeedKmh) {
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
          turnSlow = da > 1.1 ? 0.45 : da > 0.6 ? 0.65 : 1;
        }
        const targetSpeed = 19 * turnSlow; // ~68 KM/H max, catchable
        criminal.speed += THREE.MathUtils.clamp(targetSpeed - criminal.speed, -20 * dt, 10 * dt);
        const targetHeading = Math.atan2(dx, dz);
        let dh = targetHeading - criminal.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        criminal.heading += THREE.MathUtils.clamp(dh, -2.2 * dt, 2.2 * dt);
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
    if (distToPlayer < 16) bustMeter = Math.min(100, bustMeter + dt * 16);
    else bustMeter = Math.max(0, bustMeter - dt * 5);
    if (distToPlayer < 4.6 && playerSpeedKmh > 18) {
      damage = Math.min(100, damage + dt * 55);
      criminal.speed *= 0.92;
    }
    if (distToPlayer > 380) lostTimer += dt;
    else lostTimer = Math.max(0, lostTimer - dt * 2);

    if (bustMeter >= 100 || damage >= 100) {
      const reward = 250;
      state = 'finished';
      result = {
        title: '🚓 অপরাধী ধরা পড়েছে!',
        detail: `Time ${elapsed.toFixed(1)}s • Reward +৳${reward}`,
        reward,
      };
      criminal.speed = 0;
      crimMarker.visible = false;
      if (hooks.onReward) hooks.onReward(reward);
      if (hooks.onFinish) hooks.onFinish(result);
    } else if (policeTimer <= 0 || lostTimer > 12) {
      state = 'finished';
      result = {
        title: '💨 অপরাধী পালিয়ে গেছে',
        detail: lostTimer > 12 ? 'You lost him. Try again!' : 'Time up. Try again!',
        reward: 0,
      };
      if (hooks.onFinish) hooks.onFinish(result);
    }

    const meter = Math.round(Math.max(bustMeter, damage));
    return {
      badge: 'POLICE',
      label: `ধরুন! Bust ${meter}% • ${Math.max(0, Math.ceil(policeTimer))}s`,
      dist: Math.round(distToPlayer),
      targetX: criminal.x,
      targetZ: criminal.z,
    };
  }

  function update(dt, playerPos, playerSpeedKmh = 0) {
    if (mode !== 'race' && mode !== 'police') return null;
    if (state === 'countdown') {
      countdown -= dt;
      if (countdown <= 0) state = 'running';
      return {
        badge: mode === 'race' ? 'RACE' : 'POLICE',
        label: countdown > 0.4 ? `Ready… ${Math.ceil(countdown)}` : 'GO!',
        dist: mode === 'police'
          ? Math.round(Math.hypot(criminal.x - playerPos.x, criminal.z - playerPos.z)) : 0,
        targetX: mode === 'police' ? criminal.x : undefined,
        targetZ: mode === 'police' ? criminal.z : undefined,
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
    if (mode === 'race') return racers;
    if (mode === 'police') return [criminal];
    return [];
  }

  return {
    start,
    stop,
    update,
    obstacles,
    get mode() { return mode; },
    get state() { return state; },
    get inputLocked() { return state === 'countdown'; },
    get result() { return result; },
    get racers() { return racers; },
    get criminalPos() { return { x: criminal.x, z: criminal.z }; },
    get checkpointPos() {
      if (mode !== 'race' || nextCheckpoint >= checkpoints.length) return null;
      const s = trunk.sample(checkpoints[nextCheckpoint]);
      return { x: s.x, z: s.z, isFinish: nextCheckpoint === checkpoints.length - 1 };
    },
  };
}

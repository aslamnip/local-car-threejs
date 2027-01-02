import * as THREE from 'three';

const WALLET_KEY = 'hd3d_wallet_tk';

function snapToRoad(x, z, roadSegments) {
  if (!roadSegments || roadSegments.length === 0) return { x, z };
  let bestX = x;
  let bestZ = z;
  let minD = Infinity;
  for (let i = 0; i < roadSegments.length; i++) {
    const s = roadSegments[i];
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
    if (d < minD) {
      minD = d;
      bestX = px;
      bestZ = pz;
    }
  }
  return { x: bestX, z: bestZ, dist: minD };
}

function buildRoadGraph(roadSegments) {
  const nodes = [];
  const adj = [];
  const edgesRaw = [];

  function getOrAddNode(x, z) {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 3.0) return i;
    }
    const idx = nodes.length;
    nodes.push({ x, z });
    adj.push([]);
    return idx;
  }

  for (let i = 0; i < roadSegments.length; i++) {
    const s = roadSegments[i];
    const a = getOrAddNode(s.x1, s.z1);
    const b = getOrAddNode(s.x2, s.z2);
    if (a !== b) edgesRaw.push([a, b]);
  }

  // Split any edge that passes within 3.5m of another node (fixes T-junctions!)
  const finalEdges = [];
  for (let i = 0; i < edgesRaw.length; i++) {
    const [a, b] = edgesRaw[i];
    const ax = nodes[a].x;
    const az = nodes[a].z;
    const bx = nodes[b].x;
    const bz = nodes[b].z;
    const vx = bx - ax;
    const vz = bz - az;
    const l2 = vx * vx + vz * vz;
    const splits = [];

    if (l2 > 1) {
      for (let k = 0; k < nodes.length; k++) {
        if (k === a || k === b) continue;
        const wx = nodes[k].x - ax;
        const wz = nodes[k].z - az;
        const t = (wx * vx + wz * vz) / l2;
        if (t > 0.02 && t < 0.98) {
          const px = ax + t * vx;
          const pz = az + t * vz;
          if (Math.hypot(nodes[k].x - px, nodes[k].z - pz) < 3.5) {
            splits.push({ idx: k, t });
          }
        }
      }
    }

    if (splits.length === 0) {
      finalEdges.push([a, b]);
    } else {
      splits.sort((p, q) => p.t - q.t);
      let prev = a;
      for (const sp of splits) {
        if (sp.idx !== prev) finalEdges.push([prev, sp.idx]);
        prev = sp.idx;
      }
      if (b !== prev) finalEdges.push([prev, b]);
    }
  }

  for (const [a, b] of finalEdges) {
    const w = Math.hypot(nodes[b].x - nodes[a].x, nodes[b].z - nodes[a].z);
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  }

  function nearestNode(x, z) {
    let best = 0;
    let minD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d = (nodes[i].x - x) ** 2 + (nodes[i].z - z) ** 2;
      if (d < minD) {
        minD = d;
        best = i;
      }
    }
    return best;
  }

  function shortestPath(startX, startZ, endX, endZ) {
    if (nodes.length === 0) return [{ x: endX, z: endZ }];
    const startIdx = nearestNode(startX, startZ);
    const endIdx = nearestNode(endX, endZ);
    if (startIdx === endIdx) return [{ x: endX, z: endZ }];

    const n = nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    dist[startIdx] = 0;
    // A* with a real binary heap (was O(n^2) scan every 0.8s = 1s hitch).
    const ex = nodes[endIdx].x;
    const ez = nodes[endIdx].z;
    const heur = (i) => Math.hypot(nodes[i].x - ex, nodes[i].z - ez);
    const heapD = [heur(startIdx)];
    const heapI = [startIdx];
    const push = (d, i) => {
      heapD.push(d); heapI.push(i);
      let c = heapD.length - 1;
      while (c > 0) {
        const par = (c - 1) >> 1;
        if (heapD[par] <= heapD[c]) break;
        [heapD[par], heapD[c]] = [heapD[c], heapD[par]];
        [heapI[par], heapI[c]] = [heapI[c], heapI[par]];
        c = par;
      }
    };
    while (heapD.length) {
      const topD = heapD[0];
      const u = heapI[0];
      const lastD = heapD.pop();
      const lastI = heapI.pop();
      if (heapD.length) {
        heapD[0] = lastD; heapI[0] = lastI;
        let c = 0;
        for (;;) {
          const l = c * 2 + 1; const r = l + 1;
          let m = c;
          if (l < heapD.length && heapD[l] < heapD[m]) m = l;
          if (r < heapD.length && heapD[r] < heapD[m]) m = r;
          if (m === c) break;
          [heapD[m], heapD[c]] = [heapD[c], heapD[m]];
          [heapI[m], heapI[c]] = [heapI[c], heapI[m]];
          c = m;
        }
      }
      if (done[u]) continue;
      done[u] = 1;
      if (u === endIdx) break;
      const edges = adj[u];
      for (let j = 0; j < edges.length; j++) {
        const e = edges[j];
        const alt = dist[u] + e.w;
        if (alt < dist[e.to]) {
          dist[e.to] = alt;
          prev[e.to] = u;
          push(alt + heur(e.to), e.to);
        }
      }
    }
    if (prev[endIdx] === -1) return [{ x: endX, z: endZ }];
    const path = [];
    let curr = endIdx;
    while (curr !== -1) {
      path.push(nodes[curr]);
      curr = prev[curr];
    }
    path.reverse();
    path.push({ x: endX, z: endZ });
    return path;
  }

  return { shortestPath, nodes, adj, nearestNode };
}

export function createMissionManager(scene, landmarks = [], roadSegments = []) {
  const roadGraph = buildRoadGraph(roadSegments);
  let activeRoute = [];
  let lastRouteUpdate = -10;
  let lastRouteX = Infinity;
  let lastRouteZ = Infinity;
  let lastRouteTarget = null;
  // Pick-up/drop points MUST lie on a road: every stop is snapped onto the
  // nearest road segment centreline; landmarks with no road are excluded.
  let stops = landmarks
    .filter((lm) => lm.label && lm.type !== 'bridge' && lm.type !== 'roadsign')
    .map((lm) => {
      const snapped = snapToRoad(lm.x, lm.z, roadSegments);
      return {
        label: lm.missionName || lm.label,
        x: snapped.x,
        z: snapped.z,
        roadDist: snapped.dist,
      };
    })
    .filter((st) => Number.isFinite(st.roadDist));

  const startSnapped = snapToRoad(626, 56, roadSegments);
  const startStop = {
    label: 'লক্ষিপাশা মোড় (Start)',
    x: startSnapped.x,
    z: startSnapped.z,
  };

  // Reachable stops only: keep stops in the spawn road component. Places
  // across the river / on disconnected road fragments stay in the map as
  // scenery but must never become taxi/delivery/bus targets (no ferry, no
  // new connections). Excluded: Patabunia ferry ghat, Janata College Dumki,
  // Lebukhali Habibullah School, Ratna Amin Mohila College x2.
  if (roadGraph.nodes.length > 0) {
    const seen = new Set([roadGraph.nearestNode(startStop.x, startStop.z)]);
    const queue = [...seen];
    while (queue.length) {
      const u = queue.pop();
      for (const e of roadGraph.adj[u]) {
        if (!seen.has(e.to)) { seen.add(e.to); queue.push(e.to); }
      }
    }
    const before = stops.length;
    const excluded = stops.filter(
      (st) => !seen.has(roadGraph.nearestNode(st.x, st.z))
    );
    if (excluded.length && excluded.length < before) {
      stops = stops.filter((st) => seen.has(roadGraph.nearestNode(st.x, st.z)));
      console.info(
        `[missions] stops ${before} -> ${stops.length}, excluded unreachable:`,
        excluded.map((st) => st.label).join(' | ')
      );
    }
  }

  let walletTk = Number(localStorage.getItem(WALLET_KEY) || '0');
  let missionCount = 0;
  // Mission variety rotates in order: taxi (first/default) -> delivery -> bus.
  const MISSION_ORDER = ['taxi', 'delivery', 'bus'];
  const MISSION_META = {
    taxi: { title: '🚕 Taxi', icon: '🚕', pickupColor: 0x22c55e, dropColor: 0xf59e0b },
    delivery: { title: '📦 Delivery', icon: '📦', pickupColor: 0x38bdf8, dropColor: 0xa855f7 },
    bus: { title: '🚌 Bus Route', icon: '🚌', pickupColor: 0x2563eb, dropColor: 0x2563eb },
  };
  let missionType = 'taxi';
  let busStops = [];
  let busStopIdx = 0;
  let phase = 'pickup'; // 'pickup' | 'dropoff' | 'stop' (bus)
  let pickupStop = startStop;
  const jaminaSnapped = snapToRoad(-5, -21, roadSegments);
  let dropStop = stops.find((s) => s.label.includes('জামিনা')) || {
    label: 'জামিনা মোহাম্মাদ মাধ্যমিক বিদ্যালয়',
    x: jaminaSnapped.x,
    z: jaminaSnapped.z,
  };
  let currentReward = 10;
  let bonusTimeLeft = 45;
  let taxiEnabled = true;

  // GTA SA-Style Tall Glowing Checkpoint Ring + Vertical Cylinder
  const ringGeo = new THREE.RingGeometry(3.6, 5.0, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const beaconRing = new THREE.Mesh(ringGeo, ringMat);
  beaconRing.position.y = 0.24;
  scene.add(beaconRing);

  const beamGeo = new THREE.CylinderGeometry(3.6, 3.6, 26, 24, 1, true);
  beamGeo.translate(0, 13, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconBeam = new THREE.Mesh(beamGeo, beamMat);
  beaconRing.add(beaconBeam);

  // Waiting Passenger inside the Pickup Marker
  const passengerGroup = new THREE.Group();
  const pLegs = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.7, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a })
  );
  pLegs.position.y = 0.35;
  const pBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.6, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 })
  );
  pBody.position.y = 0.95;
  const pHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xd69e72 })
  );
  pHead.position.y = 1.44;
  passengerGroup.add(pLegs, pBody, pHead);
  beaconRing.add(passengerGroup);

  // Delivery package prop (brown box + tape cross), shown at package pickup.
  const packageGroup = new THREE.Group();
  const parcel = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.65, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 })
  );
  parcel.position.y = 0.34;
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });
  const tapeA = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.67, 0.18), tapeMat);
  tapeA.position.y = 0.34;
  const tapeB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.67, 0.87), tapeMat);
  tapeB.position.y = 0.34;
  packageGroup.add(parcel, tapeA, tapeB);
  packageGroup.visible = false;
  beaconRing.add(packageGroup);

  // Bus-stop sign prop (pole + blue sign), shown at every bus stop.
  const busSignGroup = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.4 })
  );
  pole.position.y = 1.3;
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.8, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.35 })
  );
  signBoard.position.y = 2.45;
  const signStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.22, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 })
  );
  signStripe.position.y = 2.45;
  busSignGroup.add(pole, signBoard, signStripe);
  busSignGroup.position.x = 2.2;
  busSignGroup.visible = false;
  beaconRing.add(busSignGroup);

  // 3D Floating GTA / Crazy-Taxi Style Directional Arrow above the Car
  const navArrow = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0, // arrow glow OFF (user play-test: green bloom too strong)
    roughness: 0.3,
  });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 1.1), arrowMat);
  shaft.position.z = -0.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 4), arrowMat);
  tip.rotation.x = Math.PI / 2;
  tip.rotation.y = Math.PI / 4;
  tip.position.z = 0.55;
  navArrow.add(shaft, tip);
  scene.add(navArrow);

  function setTaxiEnabled(val) {
    taxiEnabled = val;
    beaconRing.visible = val;
    navArrow.visible = val;
    // Re-enabling resumes the current mission (rotation advances only on
    // completion), so a fresh session / return to Taxi mode still starts
    // with whatever mission was next in the taxi -> delivery -> bus cycle.
  }

  function pickTwoStops(minGap = 80) {
    if (stops.length < 2) return null;
    let best = null;
    for (let tries = 0; tries < 60; tries++) {
      const a = stops[Math.floor(Math.random() * stops.length)];
      const b = stops[Math.floor(Math.random() * stops.length)];
      if (a === b) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (!best || d > best.d) best = { a, b, d };
      if (d >= minGap) return { a, b, d };
    }
    return best;
  }

  function pickBusStops() {
    // 3 distinct stops, pairwise well separated where the map allows.
    let best = null;
    for (let tries = 0; tries < 80; tries++) {
      const pool = [...stops];
      const picked = [];
      while (picked.length < 3 && pool.length) {
        picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      if (picked.length < 3) break;
      const gaps = [
        Math.hypot(picked[1].x - picked[0].x, picked[1].z - picked[0].z),
        Math.hypot(picked[2].x - picked[1].x, picked[2].z - picked[1].z),
        Math.hypot(picked[2].x - picked[0].x, picked[2].z - picked[0].z),
      ];
      const minGap = Math.min(...gaps);
      if (!best || minGap > best.minGap) best = { picked, minGap, routeDist: gaps[0] + gaps[1] };
      if (minGap >= 150) break;
    }
    return best;
  }

  // Builds the next mission of the given type (default: advance rotation).
  function pickNextMission(nextType) {
    if (stops.length < 2) return;
    missionType = nextType
      || MISSION_ORDER[(MISSION_ORDER.indexOf(missionType) + 1) % MISSION_ORDER.length];
    if (missionType === 'bus' && stops.length >= 3) {
      const picked = pickBusStops();
      if (picked) {
        busStops = picked.picked;
        busStopIdx = 0;
        phase = 'stop';
        currentReward = Math.max(45, Math.min(180,
          Math.round(picked.routeDist * 0.04 + 30 + Math.random() * 20)));
        bonusTimeLeft = Math.max(60, Math.round(picked.routeDist * 0.08 + 45));
        return;
      }
      missionType = 'taxi'; // not enough stops for a bus route: fall back
    }
    const pair = pickTwoStops(80);
    if (!pair) return;
    pickupStop = pair.a;
    dropStop = pair.b;
    phase = 'pickup';
    if (missionType === 'delivery') {
      currentReward = Math.max(20, Math.min(150,
        Math.round(pair.d * 0.05 + 15 + Math.random() * 25)));
    } else {
      currentReward = Math.max(15, Math.min(120,
        Math.round(pair.d * 0.04 + 10 + Math.random() * 25)));
    }
  }

  function getActiveTarget() {
    if (missionType === 'bus' && busStops.length) {
      return busStops[Math.min(busStopIdx, busStops.length - 1)];
    }
    return phase === 'pickup' ? pickupStop : dropStop;
  }

  function missionLabel(target) {
    if (missionType === 'bus') return `Bus stop ${busStopIdx + 1}/${busStops.length || 3}: ${target.label}`;
    if (missionType === 'delivery') {
      return phase === 'pickup'
        ? `Pick up package at ${target.label}`
        : `Deliver package to ${target.label}`;
    }
    return phase === 'pickup'
      ? `Pick up passenger at ${target.label}`
      : `Drop passenger at ${target.label}`;
  }

  function makeInfo(target, dist, enabled = true) {
    const meta = MISSION_META[missionType];
    const totalStops = missionType === 'bus' ? (busStops.length || 3) : 2;
    const stopIndex = missionType === 'bus'
      ? busStopIdx + 1
      : (phase === 'pickup' ? 1 : 2);
    return {
      enabled,
      type: missionType,
      missionType,
      title: meta.title,
      icon: meta.icon,
      label: enabled ? missionLabel(target) : 'Free Roam',
      phase,
      phaseLabel: missionType === 'bus'
        ? `STOP ${stopIndex}/${totalStops}`
        : (phase === 'pickup' ? 'PICKUP' : 'DROP'),
      target: { x: target.x, z: target.z, label: target.label },
      targetLabel: enabled ? target.label : 'Free Roam',
      distanceM: Math.round(dist),
      dist: Math.round(dist),
      rewardTk: enabled ? currentReward : 0,
      reward: enabled ? currentReward : 0,
      bonusTimeLeft: enabled ? Math.ceil(bonusTimeLeft) : 0,
      walletTk,
      missionCount,
      stopIndex,
      totalStops,
      targetX: target.x,
      targetZ: target.z,
      route: activeRoute,
    };
  }

  function completeMission(completedLabel, onMissionEvent) {
    const completedType = missionType;
    const speedBonus = bonusTimeLeft > 0 ? 20 : 0;
    const earned = currentReward + speedBonus;
    walletTk += earned;
    localStorage.setItem(WALLET_KEY, String(walletTk));
    missionCount++;
    pickNextMission(); // rotate taxi -> delivery -> bus -> taxi ...
    if (onMissionEvent) {
      onMissionEvent('dropped_off', completedLabel, earned, speedBonus,
        { type: completedType, nextType: missionType });
    }
  }

  function update(carPos, elapsed, dt, onMissionEvent) {
    if (!taxiEnabled) {
      return makeInfo({ x: carPos.x, z: carPos.z, label: 'Free Roam' }, 0, false);
    }

    let target = getActiveTarget();
    beaconRing.position.set(target.x, 0.24, target.z);
    const pulse = 1 + Math.sin(elapsed * 4.5) * 0.1;
    beaconRing.scale.set(pulse, 1, pulse);

    const meta = MISSION_META[missionType];
    const colorHex = phase === 'pickup' ? meta.pickupColor : meta.dropColor;
    ringMat.color.setHex(colorHex);
    beamMat.color.setHex(colorHex);
    arrowMat.color.setHex(colorHex);
    arrowMat.emissive.setHex(0x000000);
    passengerGroup.visible = missionType === 'taxi' && phase === 'pickup';
    packageGroup.visible = missionType === 'delivery' && phase === 'pickup';
    busSignGroup.visible = missionType === 'bus';
    if (passengerGroup.visible) {
      passengerGroup.position.y = Math.abs(Math.sin(elapsed * 5)) * 0.22;
    }
    if (packageGroup.visible) {
      packageGroup.position.y = Math.abs(Math.sin(elapsed * 5)) * 0.15;
      packageGroup.rotation.y = elapsed * 1.2;
    }

    // Recompute route only when target changes, car moved >55m since last
    // route, or every 5s — not on a fixed ~1s timer (that caused the hitch).
    if (
      activeRoute.length === 0 ||
      target !== lastRouteTarget ||
      Math.hypot(carPos.x - lastRouteX, carPos.z - lastRouteZ) > 55 ||
      elapsed - lastRouteUpdate > 5
    ) {
      lastRouteUpdate = elapsed;
      lastRouteX = carPos.x;
      lastRouteZ = carPos.z;
      lastRouteTarget = target;
      activeRoute = roadGraph.shortestPath(carPos.x, carPos.z, target.x, target.z);
    }

    // Point 3D arrow directly toward the active Pickup/Drop-off target (clean & predictable)
    navArrow.position.set(carPos.x, carPos.y + 2.7 + Math.sin(elapsed * 3) * 0.08, carPos.z);
    navArrow.rotation.y = Math.atan2(target.x - carPos.x, target.z - carPos.z);

    // Speed-bonus timer: taxi/delivery counts from pickup, bus from route start.
    if ((phase === 'dropoff' || missionType === 'bus') && bonusTimeLeft > 0) {
      bonusTimeLeft = Math.max(0, bonusTimeLeft - dt);
    }

    let dist = Math.hypot(carPos.x - target.x, carPos.z - target.z);
    if (dist < 11) {
      if (missionType === 'bus') {
        if (busStopIdx < busStops.length - 1) {
          busStopIdx++;
          const next = getActiveTarget();
          if (onMissionEvent) {
            onMissionEvent('bus_stop', next.label, currentReward, 0,
              { type: missionType, stopIndex: busStopIdx + 1, totalStops: busStops.length });
          }
        } else {
          completeMission(target.label, onMissionEvent);
        }
      } else if (phase === 'pickup') {
        phase = 'dropoff';
        const dropDist = Math.hypot(dropStop.x - pickupStop.x, dropStop.z - pickupStop.z);
        bonusTimeLeft = Math.max(25, Math.round(dropDist * 0.08 + 18));
        if (onMissionEvent) {
          onMissionEvent('picked_up', dropStop.label, currentReward, 0, { type: missionType });
        }
      } else {
        completeMission(target.label, onMissionEvent);
      }
      // Reflect the new target immediately (next stop / next mission).
      target = getActiveTarget();
      dist = Math.hypot(carPos.x - target.x, carPos.z - target.z);
      beaconRing.position.set(target.x, 0.24, target.z);
    }

    return makeInfo(target, dist);
  }

  function addTk(amount) {
    walletTk += amount;
    localStorage.setItem(WALLET_KEY, String(walletTk));
    return walletTk;
  }

  function spendTk(amount) {
    if (walletTk < amount) return false;
    walletTk -= amount;
    localStorage.setItem(WALLET_KEY, String(walletTk));
    return true;
  }

  return {
    update,
    spendTk,
    addTk,
    setTaxiEnabled,
    getActiveTarget,
    stops,
    getActiveRoute: () => activeRoute,
    get type() { return missionType; },
    get missionType() { return missionType; },
    get taxiEnabled() {
      return taxiEnabled;
    },
    get walletTk() {
      return walletTk;
    },
  };
}

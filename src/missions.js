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
  return { x: bestX, z: bestZ };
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
    const visited = new Uint8Array(n);
    dist[startIdx] = 0;

    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      let bestD = Infinity;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && dist[i] < bestD) {
          bestD = dist[i];
          u = i;
        }
      }
      if (u === -1 || u === endIdx) break;
      visited[u] = 1;

      const edges = adj[u];
      for (let j = 0; j < edges.length; j++) {
        const e = edges[j];
        const alt = dist[u] + e.w;
        if (alt < dist[e.to]) {
          dist[e.to] = alt;
          prev[e.to] = u;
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

  return { shortestPath };
}

export function createMissionManager(scene, landmarks = [], roadSegments = []) {
  const roadGraph = buildRoadGraph(roadSegments);
  let activeRoute = [];
  let lastRouteUpdate = -10;
  const stops = landmarks
    .filter((lm) => lm.label && lm.type !== 'bridge' && lm.type !== 'roadsign')
    .map((lm) => {
      const snapped = snapToRoad(lm.x, lm.z, roadSegments);
      return {
        label: lm.missionName || lm.label,
        x: snapped.x,
        z: snapped.z,
      };
    });

  const startStop = {
    label: 'লক্ষিপাশা মোড় (Start)',
    x: 626,
    z: 56,
  };

  let walletTk = Number(localStorage.getItem(WALLET_KEY) || '0');
  let missionCount = 0;
  let phase = 'pickup'; // 'pickup' | 'dropoff'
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

  // 3D Floating GTA / Crazy-Taxi Style Directional Arrow above the Car
  const navArrow = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.6,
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
    const wasOff = !taxiEnabled;
    taxiEnabled = val;
    beaconRing.visible = val;
    navArrow.visible = val;
    if (val && wasOff) {
      pickNextRandomMission();
    }
  }

  function pickNextRandomMission() {
    if (stops.length < 2) return;
    const pIdx = Math.floor(Math.random() * stops.length);
    let dIdx = Math.floor(Math.random() * stops.length);
    while (dIdx === pIdx || Math.hypot(stops[dIdx].x - stops[pIdx].x, stops[dIdx].z - stops[pIdx].z) < 80) {
      dIdx = Math.floor(Math.random() * stops.length);
      if (stops.length < 3) break;
    }
    pickupStop = stops[pIdx];
    dropStop = stops[dIdx];
    const dist = Math.hypot(dropStop.x - pickupStop.x, dropStop.z - pickupStop.z);
    currentReward = Math.max(15, Math.min(120, Math.round(dist * 0.04 + 10 + Math.random() * 25)));
    phase = 'pickup';
  }

  function getActiveTarget() {
    return phase === 'pickup' ? pickupStop : dropStop;
  }

  function update(carPos, elapsed, dt, onMissionEvent) {
    if (!taxiEnabled) {
      return {
        enabled: false,
        phase,
        targetLabel: 'Free Roam',
        distanceM: 0,
        rewardTk: 0,
        bonusTimeLeft: 0,
        walletTk,
        missionCount,
        targetX: carPos.x,
        targetZ: carPos.z,
      };
    }

    const target = getActiveTarget();
    beaconRing.position.set(target.x, 0.24, target.z);
    const pulse = 1 + Math.sin(elapsed * 4.5) * 0.1;
    beaconRing.scale.set(pulse, 1, pulse);

    const colorHex = phase === 'pickup' ? 0x22c55e : 0xf59e0b;
    ringMat.color.setHex(colorHex);
    beamMat.color.setHex(colorHex);
    arrowMat.color.setHex(colorHex);
    arrowMat.emissive.setHex(colorHex);
    passengerGroup.visible = phase === 'pickup';
    if (passengerGroup.visible) {
      passengerGroup.position.y = Math.abs(Math.sin(elapsed * 5)) * 0.22;
    }

    // Recompute shortest road route every 0.6s (fast on ~350 road nodes)
    if (elapsed - lastRouteUpdate > 0.6 || activeRoute.length === 0) {
      lastRouteUpdate = elapsed;
      activeRoute = roadGraph.shortestPath(carPos.x, carPos.z, target.x, target.z);
    }

    // Pick the next road waypoint at least 14m ahead (never pointing backward at a passed node)
    let steerTarget = target;
    if (activeRoute.length > 1) {
      let closestIdx = 0;
      let minD = Infinity;
      for (let i = 0; i < activeRoute.length; i++) {
        const d = Math.hypot(activeRoute[i].x - carPos.x, activeRoute[i].z - carPos.z);
        if (d < minD) {
          minD = d;
          closestIdx = i;
        }
      }
      for (let i = closestIdx; i < activeRoute.length; i++) {
        const wp = activeRoute[i];
        if (Math.hypot(wp.x - carPos.x, wp.z - carPos.z) > 14) {
          steerTarget = wp;
          break;
        }
      }
    }

    // Position 3D guidance arrow above the car pointing along the ROAD route
    navArrow.position.set(carPos.x, carPos.y + 2.7 + Math.sin(elapsed * 3) * 0.08, carPos.z);
    navArrow.rotation.y = Math.atan2(steerTarget.x - carPos.x, steerTarget.z - carPos.z);

    if (phase === 'dropoff' && bonusTimeLeft > 0) {
      bonusTimeLeft = Math.max(0, bonusTimeLeft - dt);
    }

    const dist = Math.hypot(carPos.x - target.x, carPos.z - target.z);
    if (dist < 11) {
      if (phase === 'pickup') {
        phase = 'dropoff';
        const dropDist = Math.hypot(dropStop.x - pickupStop.x, dropStop.z - pickupStop.z);
        bonusTimeLeft = Math.max(25, Math.round(dropDist * 0.08 + 18));
        if (onMissionEvent) onMissionEvent('picked_up', dropStop.label, currentReward);
      } else {
        const speedBonus = bonusTimeLeft > 0 ? 20 : 0;
        const earned = currentReward + speedBonus;
        walletTk += earned;
        localStorage.setItem(WALLET_KEY, String(walletTk));
        missionCount++;
        pickNextRandomMission();
        if (onMissionEvent) onMissionEvent('dropped_off', pickupStop.label, earned, speedBonus);
      }
    }

    return {
      enabled: true,
      phase,
      targetLabel: target.label,
      distanceM: Math.round(dist),
      rewardTk: currentReward,
      bonusTimeLeft: Math.ceil(bonusTimeLeft),
      walletTk,
      missionCount,
      targetX: target.x,
      targetZ: target.z,
      route: activeRoute,
    };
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
    setTaxiEnabled,
    getActiveTarget,
    getActiveRoute: () => activeRoute,
    get taxiEnabled() {
      return taxiEnabled;
    },
    get walletTk() {
      return walletTk;
    },
  };
}

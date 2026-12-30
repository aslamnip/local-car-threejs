import * as THREE from 'three';
import { buildTrunkPath } from './roadgraph.js';

// Sparse traffic (user rule: light traffic only, never obstruct driving).
// - Buses: ONLY big C&B/N8 trunk road.
// - Easy-bike/auto: small village roads (graph walk).
// - ONE Honda (motorbike, faceless helmet rider) + ONE bicycle (simple
//   rider): play-test vehicles, sparse and easily removable.
// Vehicles only exist near the player; far ones despawn/teleport ahead.
// Even fewer in Race/Police mode and on Low graphics.

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
const glassMat = new THREE.MeshStandardMaterial({
  color: 0x0f172a, roughness: 0.15, transparent: true, opacity: 0.75,
});
function wheel(r, w = 0.18) {
  const g = new THREE.CylinderGeometry(r, r, w, 12);
  g.rotateZ(Math.PI / 2);
  return new THREE.Mesh(g, tireMat);
}

function createBusMesh(color) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  g.add(box(2.5, 1.5, 9.6, bodyMat, 0, 1.25, 0));
  g.add(box(2.54, 0.85, 9.0, glassMat, 0, 2.25, 0)); // window band
  g.add(box(2.56, 0.35, 9.64, whiteMat, 0, 2.85, 0)); // roof
  g.add(box(2.3, 0.7, 0.15, glassMat, 0, 2.0, 4.82)); // windshield
  [-0.85, 0.85].forEach((x) => {
    const hl = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.2 })
    );
    hl.position.set(x, 0.95, 4.85);
    g.add(hl);
  });
  [[-1.15, 3.2], [1.15, 3.2], [-1.15, -3.2], [1.15, -3.2]].forEach(([x, z]) => {
    const w = wheel(0.52, 0.34);
    w.position.set(x, 0.52, z);
    g.add(w);
  });
  return g;
}

function createThreeWheelerMesh(isCng, bodyColor) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.35 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: isCng ? 0x1e293b : 0xf8fafc, roughness: 0.75 });
  group.add(box(1.35, 0.55, 2.55, bodyMat, 0, 0.52, 0));
  group.add(box(0.95, 0.55, 0.65, bodyMat, 0, 0.52, 1.35));
  const windshield = box(1.05, 0.58, 0.08, glassMat, 0, 1.08, 1.15);
  windshield.rotation.x = -0.22;
  group.add(windshield);
  group.add(box(1.36, 0.1, 2.35, canopyMat, 0, 1.56, -0.05));
  [[-0.6, 0.95], [0.6, 0.95], [-0.6, -1.15], [0.6, -1.15]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 6), canopyMat);
    post.position.set(px, 1.15, pz);
    group.add(post);
  });
  const hl = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.2 })
  );
  hl.position.set(0, 0.58, 1.68);
  group.add(hl);
  [[0, 1.32], [-0.68, -0.95], [0.68, -0.95]].forEach(([wx, wz]) => {
    const w = wheel(0.26);
    w.position.set(wx, 0.26, wz);
    group.add(w);
  });
  return group;
}

// Simple faceless rider: helmet sphere (no face), torso, arms to bars, legs.
function createRider(shirtColor, helmetColor) {
  const g = new THREE.Group();
  const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10),
    new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.35 })
  );
  helmet.position.set(0, 1.52, 0.02);
  helmet.castShadow = true;
  g.add(helmet);
  const torso = box(0.38, 0.55, 0.24, shirt, 0, 1.12, -0.05);
  torso.rotation.x = 0.28;
  g.add(torso);
  [-0.24, 0.24].forEach((x) => {
    const arm = box(0.1, 0.1, 0.55, shirt, x, 1.22, 0.22);
    arm.rotation.x = 0.5;
    g.add(arm);
    const leg = box(0.13, 0.13, 0.6, pants, x * 0.8, 0.72, 0.12);
    leg.rotation.x = -0.35;
    g.add(leg);
    const shin = box(0.11, 0.45, 0.11, pants, x * 0.8, 0.42, 0.3);
    g.add(shin);
  });
  return g;
}

function createHondaMesh() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
  [[0, 0.62], [0, -0.62]].forEach(([x, z]) => {
    const w = wheel(0.31, 0.09);
    w.position.set(x, 0.31, z);
    g.add(w);
  });
  const tank = box(0.34, 0.3, 0.75, red, 0, 0.72, 0.08);
  tank.rotation.x = -0.12;
  g.add(tank);
  g.add(box(0.3, 0.12, 0.7, dark, 0, 0.82, -0.38)); // seat
  g.add(box(0.08, 0.55, 0.08, dark, 0, 0.62, 0.58)); // front fork
  g.add(box(0.55, 0.06, 0.06, dark, 0, 0.98, 0.52)); // handlebar
  const hl = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.3 })
  );
  hl.position.set(0, 0.82, 0.66);
  g.add(hl);
  const rider = createRider(0x0f766e, 0x2563eb);
  rider.position.set(0, 0.12, -0.18);
  g.add(rider);
  return g;
}

function createBicycleMesh() {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45, metalness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
  [[0, 0.55], [0, -0.55]].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 20), dark);
    w.rotation.y = Math.PI / 2;
    w.position.set(x, 0.34, z);
    g.add(w);
  });
  const frame = box(0.05, 0.05, 0.95, green, 0, 0.62, 0);
  frame.rotation.x = 0.1;
  g.add(frame);
  g.add(box(0.05, 0.5, 0.05, green, 0, 0.5, -0.42));
  g.add(box(0.05, 0.55, 0.05, dark, 0, 0.62, 0.5));
  g.add(box(0.5, 0.05, 0.05, dark, 0, 0.95, 0.48));
  g.add(box(0.24, 0.06, 0.3, dark, 0, 0.88, -0.4)); // saddle
  const rider = createRider(0x7c3aed, 0xf59e0b);
  rider.position.set(0, 0.18, -0.3);
  g.add(rider);
  return g;
}

export function createTraffic(scene, trunkPaths = [], graph = null) {
  const trunk = buildTrunkPath(trunkPaths);
  const vehicles = [];
  let densityScale = 1; // mode/quality multiplier (race/police/low => fewer)

  function addVehicle(kind, mesh, speed, radius) {
    mesh.visible = false;
    scene.add(mesh);
    const v = {
      kind, mesh, speed, radius, x: 0, z: 0,
      dist: Math.random() * Math.max(1, trunk.total),
      dir: Math.random() < 0.5 ? 1 : -1,
      node: null, target: null, prevNode: null, heading: 0, active: false,
    };
    vehicles.push(v);
    return v;
  }

  // Buses: big road only, just two.
  if (trunk.total > 100) {
    addVehicle('bus', createBusMesh(0x15803d), 13.5, 3.4);
    addVehicle('bus', createBusMesh(0x1d4ed8), 12.5, 3.4);
  }
  // Easy-bikes/autos on small roads.
  const easyColors = [0x0284c7, 0xdc2626, 0xeab308];
  for (let i = 0; i < 3; i++) {
    addVehicle('easybike', createThreeWheelerMesh(i === 0, i === 0 ? 0x15803d : easyColors[i]), 7.5 + i, 1.35);
  }
  // Play-test two-wheelers: exactly one each.
  addVehicle('honda', createHondaMesh(), 11, 0.8);
  addVehicle('bicycle', createBicycleMesh(), 4.2, 0.7);

  function maxActive() {
    // Sparse caps: full ~5 nearby, race/police/low fewer.
    return Math.max(2, Math.round(vehicles.length * densityScale));
  }

  function placeBusNear(v, player) {
    const base = trunk.nearestDist(player.x, player.z);
    v.dist = base + v.dir * (200 + Math.random() * 180);
    v.active = true;
    v.mesh.visible = true;
  }

  function placeGraphNear(v, player) {
    if (!graph || graph.nodes.length === 0) return;
    const node = graph.randomNodeNear(player.x, player.z, 160, 340);
    v.node = graph.nearestNode(node.x, node.z);
    v.x = node.x;
    v.z = node.z;
    v.target = null;
    v.prevNode = null;
    v.active = true;
    v.mesh.visible = true;
  }

  function update(dt, playerPos) {
    const obstacles = [];
    if (!playerPos) return obstacles;
    const cap = maxActive();
    let activeCount = 0;
    for (const v of vehicles) {
      const dPlayer = Math.hypot(v.x - playerPos.x, v.z - playerPos.z);
      if (v.active && dPlayer > 620) {
        v.active = false;
        v.mesh.visible = false;
      }
      if (!v.active) {
        if (activeCount < cap && Math.random() < dt * 0.25) {
          if (v.kind === 'bus') placeBusNear(v, playerPos);
          else placeGraphNear(v, playerPos);
        } else {
          continue;
        }
      }
      activeCount++;
      if (activeCount > cap) {
        v.active = false;
        v.mesh.visible = false;
        continue;
      }

      if (v.kind === 'bus') {
        v.dist += v.dir * v.speed * dt;
        if (v.dist < 60 || v.dist > trunk.total - 60) v.dir *= -1;
        const s = trunk.sample(v.dist);
        const lane = v.dir > 0 ? 3.6 : -3.6;
        v.x = s.x + -s.dirZ * lane;
        v.z = s.z + s.dirX * lane;
        v.mesh.position.set(v.x, 0.14, v.z);
        v.mesh.rotation.y = Math.atan2(s.dirX * v.dir, s.dirZ * v.dir);
      } else if (graph) {
        // Graph walk: head to a neighbouring node, prefer continuing straight.
        if (!v.target) {
          const edges = graph.adj[v.node] || [];
          if (edges.length === 0) {
            v.active = false;
            v.mesh.visible = false;
            continue;
          }
          // Easy-bikes/honda/bicycle avoid trunk edges when a choice exists.
          const local = edges.filter((e) => !e.trunk);
          let pool = local.length ? local : edges;
          // Never backtrack to the previous node unless it is a dead end.
          const forward = pool.filter((e) => e.to !== v.prevNode);
          if (forward.length) pool = forward;
          // Prefer the straightest continuation (smallest heading change),
          // with a little randomness among near-straight options.
          const here = graph.nodes[v.node];
          let best = null;
          let bestScore = -Infinity;
          for (const e of pool) {
            const n = graph.nodes[e.to];
            const ang = Math.atan2(n.x - here.x, n.z - here.z);
            let dh = ang - v.heading;
            while (dh > Math.PI) dh -= Math.PI * 2;
            while (dh < -Math.PI) dh += Math.PI * 2;
            const score = Math.cos(dh) + Math.random() * 0.35;
            if (score > bestScore) { bestScore = score; best = e; }
          }
          v.target = best.to;
        }
        const t = graph.nodes[v.target];
        const dx = t.x - v.x;
        const dz = t.z - v.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.5) {
          v.prevNode = v.node;
          v.node = v.target;
          v.target = null;
        } else {
          const step = Math.min(d, v.speed * dt);
          v.x += (dx / d) * step;
          v.z += (dz / d) * step;
          const targetHeading = Math.atan2(dx, dz);
          let dh = targetHeading - v.heading;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          v.heading += dh * Math.min(1, dt * 4);
        }
        v.mesh.position.set(v.x, 0.14, v.z);
        v.mesh.rotation.y = v.heading;
      }
      if (dPlayer < 130) obstacles.push(v);
    }
    return obstacles;
  }

  return {
    update,
    vehicles,
    setDensity(mode, quality) {
      densityScale = 1;
      if (mode === 'race' || mode === 'police') densityScale *= 0.45;
      if (quality === 'low') densityScale *= 0.6;
    },
  };
}

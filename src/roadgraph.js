// Shared road graph for AI vehicles (race / police chase / sparse traffic).
// Nodes merge within 3m; edges split at T-junctions (same approach as the
// taxi mission router). Edge cost can penalise trunk/highway segments so the
// police-mode criminal prefers small village roads.
export function buildRoadGraph(roadSegments = [], trunkPaths = []) {
  const trunkSegs = [];
  trunkPaths.forEach((pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      trunkSegs.push({ x1: pts[i].x, z1: pts[i].z, x2: pts[i + 1].x, z2: pts[i + 1].z });
    }
  });
  function distToSeg(px, pz, s) {
    const vx = s.x2 - s.x1;
    const vz = s.z2 - s.z1;
    const l2 = vx * vx + vz * vz || 1;
    let t = ((px - s.x1) * vx + (pz - s.z1) * vz) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (s.x1 + t * vx), pz - (s.z1 + t * vz));
  }
  function isTrunkMid(x, z) {
    for (let i = 0; i < trunkSegs.length; i++) {
      if (distToSeg(x, z, trunkSegs[i]) < 9) return true;
    }
    return false;
  }

  const nodes = [];
  const adj = [];
  const grid = new Map();
  const cell = 6;
  function getOrAddNode(x, z) {
    const gx = Math.floor(x / cell);
    const gz = Math.floor(z / cell);
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const list = grid.get(`${ix},${iz}`);
        if (!list) continue;
        for (const i of list) {
          if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 3.0) return i;
        }
      }
    }
    const idx = nodes.length;
    nodes.push({ x, z });
    adj.push([]);
    const key = `${gx},${gz}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(idx);
    return idx;
  }

  const edgesRaw = [];
  for (const s of roadSegments) {
    const a = getOrAddNode(s.x1, s.z1);
    const b = getOrAddNode(s.x2, s.z2);
    if (a !== b) edgesRaw.push([a, b]);
  }

  // Split edges passing near another node (T-junctions), grid-accelerated.
  const finalEdges = [];
  for (const [a, b] of edgesRaw) {
    const ax = nodes[a].x;
    const az = nodes[a].z;
    const bx = nodes[b].x;
    const bz = nodes[b].z;
    const vx = bx - ax;
    const vz = bz - az;
    const l2 = vx * vx + vz * vz;
    const splits = [];
    if (l2 > 1) {
      const steps = Math.max(1, Math.ceil(Math.sqrt(l2) / cell));
      const seen = new Set();
      for (let st = 0; st <= steps; st++) {
        const px = ax + (vx * st) / steps;
        const pz = az + (vz * st) / steps;
        const gx = Math.floor(px / cell);
        const gz = Math.floor(pz / cell);
        for (let ix = gx - 1; ix <= gx + 1; ix++) {
          for (let iz = gz - 1; iz <= gz + 1; iz++) {
            const list = grid.get(`${ix},${iz}`);
            if (!list) continue;
            for (const k of list) {
              if (k === a || k === b || seen.has(k)) continue;
              seen.add(k);
              const t = ((nodes[k].x - ax) * vx + (nodes[k].z - az) * vz) / l2;
              if (t > 0.02 && t < 0.98) {
                const qx = ax + t * vx;
                const qz = az + t * vz;
                if (Math.hypot(nodes[k].x - qx, nodes[k].z - qz) < 3.5) splits.push({ idx: k, t });
              }
            }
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
    const trunk = isTrunkMid((nodes[a].x + nodes[b].x) / 2, (nodes[a].z + nodes[b].z) / 2);
    adj[a].push({ to: b, w, trunk });
    adj[b].push({ to: a, w, trunk });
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

  // Dijkstra with a binary heap. trunkPenalty > 1 makes highway edges costly.
  function shortestPath(sx, sz, ex, ez, trunkPenalty = 1) {
    if (nodes.length === 0) return [{ x: ex, z: ez }];
    const start = nearestNode(sx, sz);
    const end = nearestNode(ex, ez);
    if (start === end) return [{ x: ex, z: ez }];
    const n = nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    dist[start] = 0;
    // A* + real binary heap (previous linear-scan 'heap' was O(n^2)).
    const tx = nodes[end].x;
    const tz = nodes[end].z;
    const heur = (i) => Math.hypot(nodes[i].x - tx, nodes[i].z - tz);
    const heapD = [heur(start)];
    const heapI = [start];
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
      if (u === end) break;
      for (const e of adj[u]) {
        const alt = dist[u] + e.w * (e.trunk ? trunkPenalty : 1);
        if (alt < dist[e.to]) {
          dist[e.to] = alt;
          prev[e.to] = u;
          push(alt + heur(e.to), e.to);
        }
      }
    }
    if (prev[end] === -1) return [{ x: ex, z: ez }];
    const path = [];
    let cur = end;
    while (cur !== -1) {
      path.push(nodes[cur]);
      cur = prev[cur];
    }
    path.reverse();
    return path;
  }

  // Random node whose straight-line distance from (x,z) is in [minD, maxD].
  function randomNodeNear(x, z, minD, maxD) {
    // Sample instead of scanning every node + allocating a candidate list
    // (criminal route picking called this 14x in a row).
    for (let tries = 0; tries < 240; tries++) {
      const i = Math.floor(Math.random() * nodes.length);
      if (adj[i].length === 0) continue;
      const d = Math.hypot(nodes[i].x - x, nodes[i].z - z);
      if (d >= minD && d <= maxD) return nodes[i];
    }
    for (let i = 0; i < nodes.length; i++) {
      if (adj[i].length === 0) continue;
      const d = Math.hypot(nodes[i].x - x, nodes[i].z - z);
      if (d >= minD && d <= maxD) return nodes[i];
    }
    return nodes[nearestNode(x, z)];
  }

  return { nodes, adj, nearestNode, shortestPath, randomNodeNear, isTrunkMid };
}

// Sorted, deduplicated trunk (C&B / N8) centreline with arc-length sampling,
// shared by race route + bus traffic.
export function buildTrunkPath(trunkPaths = []) {
  const all = [];
  trunkPaths.forEach((pts) => pts.forEach((p) => all.push(p)));
  all.sort((a, b) => b.z - a.z); // south (+Z) to north (-Z)
  const path = [];
  for (const p of all) {
    if (!path.length || Math.hypot(p.x - path[path.length - 1].x, p.z - path[path.length - 1].z) > 8) {
      path.push(p);
    }
  }
  const cum = [0];
  for (let i = 1; i < path.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  }
  const total = cum[cum.length - 1] || 0;
  function sample(dAlong) {
    const d = Math.max(0, Math.min(total, dAlong));
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const seg = cum[lo + 1] - cum[lo] || 1;
    const t = (d - cum[lo]) / seg;
    const a = path[lo];
    const b = path[Math.min(lo + 1, path.length - 1)];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * t, z: a.z + dz * t, dirX: dx / len, dirZ: dz / len };
  }
  function nearestDist(x, z) {
    let best = 0;
    let minD = Infinity;
    for (let i = 0; i < path.length; i++) {
      const d = (path[i].x - x) ** 2 + (path[i].z - z) ** 2;
      if (d < minD) {
        minD = d;
        best = i;
      }
    }
    return cum[best];
  }
  return { path, cum, total, sample, nearestDist };
}

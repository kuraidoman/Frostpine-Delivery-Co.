import type { Vec2 } from './types';
import { ROAD_LOOP_POINTS, ROAD_SPUR_PATHS, STOPS } from './world';

interface GraphNode {
  id: number;
  x: number;
  z: number;
  neighbors: Array<{ to: number; cost: number }>;
}

function buildRoadGraph(): GraphNode[] {
  const nodes: GraphNode[] = [];

  const addNode = (x: number, z: number): number => {
    // Merge vertices closer than 2.5m so spurs join the main loop cleanly
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 2.5) {
        return i;
      }
    }
    const id = nodes.length;
    nodes.push({ id, x, z, neighbors: [] });
    return id;
  };

  const connect = (a: number, b: number) => {
    if (a === b) return;
    const cost = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
    if (!nodes[a].neighbors.some((n) => n.to === b)) {
      nodes[a].neighbors.push({ to: b, cost });
    }
    if (!nodes[b].neighbors.some((n) => n.to === a)) {
      nodes[b].neighbors.push({ to: a, cost });
    }
  };

  // Add main road loop
  const loopIds = ROAD_LOOP_POINTS.map((p) => addNode(p.x, p.z));
  for (let i = 0; i < loopIds.length; i++) {
    connect(loopIds[i], loopIds[(i + 1) % loopIds.length]);
  }

  // Add shortcut spurs and join their endpoints cleanly to the nearest loop nodes
  for (const spur of ROAD_SPUR_PATHS) {
    const spurIds = spur.map((p) => addNode(p.x, p.z));
    for (let i = 0; i < spurIds.length - 1; i++) {
      connect(spurIds[i], spurIds[i + 1]);
    }
    for (const endId of [spurIds[0], spurIds[spurIds.length - 1]]) {
      const endNode = nodes[endId];
      let bestLoopId = -1;
      let bestD = Infinity;
      for (const lid of loopIds) {
        if (lid === endId) continue;
        const d = Math.hypot(nodes[lid].x - endNode.x, nodes[lid].z - endNode.z);
        if (d < bestD) {
          bestD = d;
          bestLoopId = lid;
        }
      }
      if (bestLoopId !== -1 && bestD < 12) {
        connect(endId, bestLoopId);
      }
    }
  }

  // Connect each delivery stop pad to its nearest 1–2 road nodes
  for (const stop of STOPS) {
    const sid = addNode(stop.x, stop.z);
    const sorted = nodes
      .filter((n) => n.id !== sid)
      .map((n) => ({ id: n.id, d: Math.hypot(n.x - stop.x, n.z - stop.z) }))
      .sort((a, b) => a.d - b.d);
    if (sorted[0]) connect(sid, sorted[0].id);
  }

  return nodes;
}

const ROAD_GRAPH = buildRoadGraph();

function nearestGraphNode(x: number, z: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (const node of ROAD_GRAPH) {
    const d = Math.hypot(node.x - x, node.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = node.id;
    }
  }
  return best;
}

// Dijkstra shortest path along the connected driving lanes
export function findRoadRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): Vec2[] {
  const startId = nearestGraphNode(fromX, fromZ);
  const endId = nearestGraphNode(toX, toZ);

  const n = ROAD_GRAPH.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);

  dist[startId] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < bestD) {
        bestD = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endId) break;
    visited[u] = 1;

    for (const edge of ROAD_GRAPH[u].neighbors) {
      const alt = dist[u] + edge.cost;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = u;
      }
    }
  }

  const path: Vec2[] = [];
  let cur = endId;
  while (cur !== -1) {
    path.push({ x: ROAD_GRAPH[cur].x, z: ROAD_GRAPH[cur].z });
    if (cur === startId) break;
    cur = prev[cur];
  }
  path.reverse();

  // Prepend player position and append exact destination pad
  const full: Vec2[] = [{ x: fromX, z: fromZ }];
  for (const pt of path) {
    const last = full[full.length - 1];
    if (Math.hypot(pt.x - last.x, pt.z - last.z) > 2.5) {
      full.push(pt);
    }
  }
  const tail = full[full.length - 1];
  if (Math.hypot(toX - tail.x, toZ - tail.z) > 1.5) {
    full.push({ x: toX, z: toZ });
  }

  return full;
}

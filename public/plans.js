// [east, south, elevation, width, depth, ceiling]. Every corridor connects
// two aligned centres. The first three links carry the vault and moving doors.
const layouts = [
  // Blackthorn: raised great hall between two galleries and a sunken crypt.
  [
    [
      [-19, -17, 3],
      [0, -17, 3, 12, 12, 8],
      [19, -17, 3],
      [-19, 0, 3, 12, 14],
      [0, 0, 3, 16, 14, 9],
      [19, 0, 3, 12, 14],
      [-19, 20],
      [0, 20, 0, 16, 12, 8],
      [19, 20],
      [0, -37, 0, 14, 12],
    ],
    [
      [1, 9, 3],
      [4, 3, 4],
      [4, 5, 4],
      [7, 4, 5],
      [4, 1, 4],
      [0, 3],
      [2, 5],
      [3, 6],
      [5, 8],
      [6, 7],
      [7, 8],
    ],
  ],
  // Mercy: a wide east-west triage spine with orthogonal ward fingers.
  [
    [
      [-22, -16],
      [0, -16, 0, 14, 12],
      [22, -16],
      [-22, 0, 0, 12, 12],
      [0, 0, 0, 20, 10],
      [22, 0],
      [-22, 16],
      [0, 16, 0, 12, 10],
      [22, 16],
      [0, -32],
    ],
    [
      [1, 9],
      [3, 4, 5],
      [4, 5, 5],
      [0, 3],
      [2, 5],
      [3, 6],
      [5, 8],
      [0, 1],
      [1, 4],
      [4, 7, 4],
      [7, 8],
    ],
  ],
  // School: a cloister surrounding an open quad, with a detached bell tower.
  [
    [
      [-20, -20],
      [0, -20, 0, 16, 12, 8],
      [20, -20],
      [-20, 0, 0, 12, 16],
      [0, 18, 0, 16, 12, 8],
      [20, 0],
      [-20, 18],
      [0, 34],
      [20, 18],
      [0, -42, 4, 12, 12, 9],
    ],
    [
      [1, 9],
      [0, 3],
      [5, 8],
      [0, 1],
      [1, 2],
      [2, 5],
      [3, 6],
      [6, 4, 4],
      [4, 8, 4],
      [7, 4, 4],
    ],
  ],
  // Larkspur: a branching floor with a nursery loft above the day room.
  [
    [
      [-17, -20, 3],
      [0, -20, 3],
      [17, -20, 3],
      [-17, 0],
      [0, 0, 0, 12, 12, 7],
      [17, 0],
      [-33, 0],
      [0, 15],
      [33, 0],
      [0, -40, 6],
    ],
    [
      [1, 9],
      [3, 0],
      [5, 2],
      [3, 4],
      [4, 5],
      [4, 1, 3.4],
      [0, 1],
      [1, 2],
      [3, 6],
      [5, 8],
      [7, 4],
    ],
  ],
  // Vault 09: staggered cell blocks connected by a descending central shaft.
  [
    [
      [-34, 0, -3],
      [0, -19, -6],
      [18, -19, -6],
      [-18, 0, -3],
      [0, 0, -3, 12, 12, 6],
      [18, 0, -3],
      [-18, 20],
      [0, 20],
      [34, 0, -3],
      [0, -35, -6],
    ],
    [
      [1, 9],
      [3, 4],
      [4, 5],
      [7, 4, 3.6],
      [4, 1, 3.6],
      [7, 6],
      [6, 3],
      [0, 3],
      [5, 8],
      [5, 2],
      [2, 1],
    ],
  ],
];
function build([coordinates, links], site) {
  const rooms = coordinates.map(
    ([x, z, y = 0, w = 12, h = 12, roof = site === 4 ? 4.8 : 6], id) => ({
      id,
      x,
      z,
      y,
      w,
      h,
      roof,
      ports: [],
    }),
  );
  const walls = [],
    doors = [],
    zones = [...rooms],
    edges = [];
  const half = (r, dx) => (dx ? r.w : r.h) / 2;
  const halls = links.map(([a, b, width = site === 4 ? 2.7 : 3.2], i) => {
    const A = rooms[a],
      B = rooms[b],
      dx = Math.sign(B.x - A.x),
      dz = Math.sign(B.z - A.z);
    const len =
      Math.abs(A.x - B.x) + Math.abs(A.z - B.z) - half(A, dx) - half(B, dx);
    if (Math.abs(dx) + Math.abs(dz) !== 1 || len <= 0)
      throw Error("Invalid passage");
    const x0 = A.x + dx * half(A, dx),
      z0 = A.z + dz * half(A, dx);
    const x = x0 + (dx * len) / 2,
      z = z0 + (dz * len) / 2;
    const hall = {
      x,
      z,
      x0,
      z0,
      dx,
      dz,
      len,
      width,
      w: dx ? len : width,
      h: dx ? width : len,
      a,
      b,
      id: zones.length,
      y: A.y,
      rise: B.y - A.y,
    };
    zones.push(hall);
    for (const side of [-1, 1])
      walls.push({
        x: x + (dz * side * width) / 2,
        z: z + (dx * side * width) / 2,
        w: dx ? len : 0.32,
        h: dx ? 0.32 : len,
        hall,
        y: Math.min(A.y, B.y),
        roof: 5 + Math.abs(hall.rise),
      });
    for (const end of [0, 1]) {
      const r = end ? B : A,
        sign = end ? -1 : 1,
        X = x0 + dx * len * end,
        Z = z0 + dz * len * end;
      r.ports.push({
        dx: sign * dx,
        dz: sign * dz,
        width,
        to: end ? a : b,
        x: X,
        z: Z,
      });
      const door = i < 3 && !end ? i : -1;
      if (door >= 0)
        doors.push({
          x: X,
          z: Z,
          w: dx ? 0.36 : width,
          h: dx ? width : 0.36,
          y: r.y,
        });
      edges.push({
        u: r.id,
        v: hall.id,
        x: X,
        z: Z,
        dx: sign * dx,
        dz: sign * dz,
        door,
      });
    }
    return hall;
  });
  for (const r of rooms)
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const gap = r.ports.find((p) => p.dx === dx && p.dz === dz)?.width || 0;
      const span = dx ? r.h : r.w,
        dim = gap ? (span - gap) / 2 : span;
      for (const side of gap ? [-1, 1] : [0]) {
        const off = (side * (dim + gap)) / 2;
        walls.push({
          x: r.x + (dx * r.w) / 2 + dz * off,
          z: r.z + (dz * r.h) / 2 + dx * off,
          w: dx ? 0.32 : dim,
          h: dx ? dim : 0.32,
          y: r.y,
          roof: r.roof,
        });
      }
    }
  const bounds = (axis) => {
    const size = axis === "x" ? "w" : "h",
      lo = Math.min(...rooms.map((r) => r[axis] - r[size] / 2)),
      hi = Math.max(...rooms.map((r) => r[axis] + r[size] / 2));
    return [(lo + hi) / 2, hi - lo + 5];
  };
  // Precompute one next portal per zone pair for each door configuration.
  const routes = [0, 1, 2, 3].map((mode) => {
    const adj = zones.map(() => []);
    for (const e of edges) {
      if ((e.door === 0 && mode !== 3) || (e.door > 0 && mode === e.door))
        continue;
      for (const s of [1, -1])
        adj[s === 1 ? e.u : e.v].push({
          id: s === 1 ? e.v : e.u,
          x: e.x + s * e.dx * 0.8,
          z: e.z + s * e.dz * 0.8,
        });
    }
    return adj.map((_, start) => {
      const queue = [start],
        first = [];
      first[start] = true;
      for (const u of queue)
        for (const v of adj[u])
          if (!first[v.id]) {
            first[v.id] = u === start ? v : first[u];
            queue.push(v.id);
          }
      return first;
    });
  });
  return {
    rooms,
    walls,
    doors,
    halls,
    zones,
    routes,
    bx: bounds("x"),
    bz: bounds("z"),
  };
}
export const plans = layouts.map(build);
export function zoneAt(p, site = 0) {
  const zones = plans[site].zones;
  for (const r of zones)
    if (
      Math.abs(p.x - r.x) <= r.w / 2 + 0.00001 &&
      Math.abs(p.z - r.z) <= r.h / 2 + 0.00001
    )
      return r;
}
export function heightAt(p, site = 0) {
  const r = zoneAt(p, site);
  if (!r) return 0;
  return r.rise
    ? r.y + (r.rise * ((p.x - r.x0) * r.dx + (p.z - r.z0) * r.dz)) / r.len
    : r.y;
}
export function route(g, p, a) {
  const site = a.site || 0,
    u = zoneAt(g, site),
    v = zoneAt(p, site);
  if (!u || !v || u === v) return p;
  return plans[site].routes[a.phase ? 3 : a.block || 0][u.id][v.id] || g;
}

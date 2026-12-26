import { plans, zoneAt } from "./plans.js";
import { sites } from "./sites.js";
export const roles = ["Nature", "Fire", "Ice", "Future"],
  colors = ["#80e59d", "#ff9464", "#85e2ff", "#ce9aff"];
export const powers = [
  "Grow a living bridge",
  "Melt the iron chains",
  "Freeze the spillway",
  "Override the gravity field",
];
export const compass = ["North", "East", "South", "West"],
  sigils = ["Crown", "Eye", "Rose", "Key"];
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const ring = (r) => directions.map(([x, z]) => ({ x: x * r, z: z * r }));
export const near = ring(5),
  far = ring(15);
export const names = [
  "Library",
  "Chapel",
  "Nursery",
  "Dining hall",
  "Grand hall",
  "Portraits",
  "Study",
  "Foyer",
  "Conservatory",
  "Crypt",
];
export function center(i, site = 0) {
  const { x, z } = plans[site].rooms[i];
  return { x, z };
}
export function roomAt(p, site = 0) {
  const r = zoneAt(p, site);
  if (!r) return 7;
  if (r.id < 10) return r.id;
  return (p.x - r.x) * r.dx + (p.z - r.z) * r.dz < 0 ? r.a : r.b;
}
const stores = sites.map((s, site) => {
  const c = center(9, site);
  return {
    relics: [0, 2, 6, 8].map((room, i) => ({
      ...center(room, site),
      room,
      label: (s.items || [
        "A scorched letter",
        "A cracked rattle",
        "A brass watch",
        "A mourning veil",
      ])[i],
    })),
    seals: ring(3.6).map(({ x, z }, i) => ({
      x: x + c.x,
      z: z + c.z,
      label: sigils[i],
    })),
    batteries: [3, 5].map((i) => ({
      ...center(i, site),
      z: center(i, site).z + 2.7,
    })),
  };
});
export const inventory = (site = 0) => stores[site];
export const { relics, seals, batteries } = stores[0];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function shut(i, state) {
  return i === 0 ? state.phase === 0 : state.block === i;
}
export const blocked = (p, w, r) =>
  Math.abs(p.x - w.x) < w.w / 2 + r && Math.abs(p.z - w.z) < w.h / 2 + r;
export function valid(p, state, r = 0.34) {
  if (state.four) {
    const d = Math.hypot(p.x, p.z);
    if (d > 18.4) return false;
    if (d > 8 && d < 12) {
      if (Math.min(Math.abs(p.x), Math.abs(p.z)) > 1.8) return false;
      const i =
        Math.abs(p.x) > Math.abs(p.z) ? (p.x > 0 ? 1 : 3) : p.z > 0 ? 2 : 0;
      if (state.phase === 0 && !state.links[i]) return false;
    }
    return true;
  }
  const { walls, doors } = plans[state.site || 0];
  if (!zoneAt(p, state.site)) return false;
  return (
    !walls.some((w) => blocked(p, w, r)) &&
    !doors.some((w, i) => shut(i, state) && blocked(p, w, r))
  );
}
export function slide(p, dx, dz, state) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14));
  for (let i = 0; i < n; i++) {
    const x = p.x,
      z = p.z;
    p.x += dx / n;
    if (!valid(p, state)) p.x = x;
    p.z += dz / n;
    if (!valid(p, state)) p.z = z;
  }
}
export function targets(a) {
  const { relics, seals, batteries } = inventory(a.site);
  if (a.four)
    return (a.phase === 0 || a.phase === 3 ? near : far).map((p, i) => ({
      ...p,
      label:
        compass[i] + " · " + ["Conduit", "Mirror", "Oath", "Anchor"][a.phase],
    }));
  return [
    ...relics.map((r, i) => (a.found[i] ? null : r)),
    ...seals.map((s) => (a.phase === 1 ? s : null)),
    ...batteries.map((b) => ({ ...b, label: "Recharge lamp" })),
  ];
}
export function nearest(p, arr, limit = 2.05) {
  let selected = -1;
  arr.forEach((o, i) => {
    if (o && distance(p, o) < limit) {
      selected = i;
      limit = distance(p, o);
    }
  });
  return selected;
}

// Clip the camera arm against walls and sealed passages before smoothing.
export function armLimit(p, dx, dz, a, limit) {
  if (a.four) return limit;
  const { walls, doors } = plans[a.site || 0];
  const hit = (w) => {
    const x = w.x - p.x,
      z = w.z - p.z,
      rx = w.w / 2 + 0.22,
      rz = w.h / 2 + 0.22;
    const u = dx || 1e-9,
      v = dz || 1e-9;
    const left = (x - rx) / u,
      right = (x + rx) / u,
      top = (z - rz) / v,
      bottom = (z + rz) / v;
    const near = Math.max(0, Math.min(left, right), Math.min(top, bottom));
    if (near <= Math.min(Math.max(left, right), Math.max(top, bottom)))
      limit = Math.min(limit, near);
  };
  for (const w of walls) hit(w);
  for (let i = 0; i < doors.length; i++) if (shut(i, a)) hit(doors[i]);
  return limit;
}

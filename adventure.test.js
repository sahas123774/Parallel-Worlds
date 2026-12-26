import { plans, heightAt, zoneAt } from "./public/plans.js";
import { inventory } from "./public/atlas.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { io } from "socket.io-client";
import { spawn } from "node:child_process";
import {
  armLimit,
  center,
  roomAt,
  valid,
  slide,
  far,
  near,
  roles,
  seals,
  batteries,
  relics,
  distance,
} from "./public/atlas.js";
import { start, motion, clue, action, tick, waypoint } from "./modes.js";
const setup = (n, four = false) => {
  const r = {
    players: Array.from({ length: n }, (_, i) => ({
      id: String(i),
      name: "Person " + i,
    })),
    four,
  };
  start(r, 100);
  return r;
};
function use(r, p, point, t = 200) {
  Object.assign(p, point);
  return action(r, p, t);
}
test("four realities: power swaps, linked mirrors, bad oath, timeout and cooperative finale", () => {
  for (let trial = 0; trial < 35; trial++) {
    const r = setup(4, true),
      s = r.s;
    assert.ok(!valid({ x: 0, z: -9 }, s));
    const who = (k) => r.players.find((o) => o.role === k);
    assert.match(clue(r, who(0)), /Fire/);
    tick(r, 121000, 0.1);
    assert.ok(r.players.every((p, i) => p.role !== i));
    assert.equal(new Set(r.players.map((p) => p.role)).size, 4);
    for (let i = 0; i < 4; i++) use(r, who(i), near[r.assign[i]]);
    assert.equal(s.phase, 1);
    assert.ok(valid({ x: 0, z: -9 }, s));
    for (const k of [3, 1]) use(r, who(k), far[k]);
    assert.equal(s.phase, 2);
    const bad = (r.order[0] + 1) % 4;
    use(r, who(bad), far[bad]);
    assert.equal(s.errors, 1);
    for (const k of r.order) use(r, who(k), far[k]);
    assert.equal(s.phase, 3);
    use(r, who(0), near[r.assign[0]], 1000);
    tick(r, 11100, 0.1);
    assert.equal(s.charges.length, 0);
    for (const p of r.players.slice(0, 3))
      use(r, p, near[r.assign[p.role]], 12000);
    const first = r.players[0];
    Object.assign(first, { x: 0, z: 0 });
    const last = r.players[3];
    use(r, last, near[r.assign[last.role]], 12100);
    assert.equal(s.end, null);
    use(r, first, near[r.assign[first.role]], 12200);
    assert.equal(s.end, "won");
  }
});
test("mansion: crypt is sealed, walls shift, wrong seal draws ghost, rescue and group exit", () => {
  for (let n = 2; n <= 6; n++) {
    const r = setup(n),
      s = r.s,
      [p, q] = r.players;
    assert.ok(!valid(plans[0].doors[0], s));
    for (const o of relics) use(r, p, o);
    assert.equal(s.phase, 1);
    assert.ok(valid(plans[0].doors[0], s));
    const bad = (r.order[0] + 1) % 4;
    use(r, p, seals[bad]);
    assert.equal(s.errors, 1);
    for (const k of r.order) use(r, p, seals[k]);
    assert.equal(s.phase, 2);
    Object.assign(p, center(7));
    q.down = true;
    tick(r, 500, 0.05);
    assert.equal(s.end, null);
    Object.assign(p, { x: q.x, z: q.z });
    action(r, p, 700);
    assert.ok(!q.down);
    for (const o of r.players) Object.assign(o, center(7));
    tick(r, 750, 0.05);
    assert.equal(s.end, "won");
  }
});
test("pathfinding through each changing floor plan", () => {
  for (let site = 0; site <= 4; site++)
    for (const [phase, block] of [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
    ])
      for (let i = 0; i < (phase ? 10 : 9); i++)
        for (let j = 0; j < (phase ? 10 : 9); j++) {
          const g = center(i, site),
            p = center(j, site),
            a = { phase, block, site };
          for (let k = 0; k < 1400 && distance(g, p) > 0.4; k++) {
            const v = waypoint(g, p, a),
              d = Math.max(0.16, distance(g, v));
            slide(g, (0.16 * (v.x - g.x)) / d, (0.16 * (v.z - g.z)) / d, a);
          }
          assert.ok(
            distance(g, p) < 0.5,
            "site " + site + " from " + i + " to " + j + ", block " + block,
          );
        }
});
test("ghost hears a sprint, drains lamps, captures all and permits restart", () => {
  const r = setup(2),
    [p, q] = r.players;
  r.ghost.sleep = 0;
  p.noise = 30000;
  q.light = false;
  tick(r, 10000, 0.1);
  assert.equal(r.ghost.target, p.id);
  assert.ok(p.battery < 100);
  p.battery = 20;
  use(r, p, batteries[0]);
  assert.equal(p.battery, 100);
  for (const o of r.players) {
    Object.assign(r.ghost, { x: o.x, z: o.z, sleep: 0 });
    tick(r, 13000, 0.05);
    assert.ok(o.down);
  }
  assert.equal(r.s.end, "lost");
  start(r, 15000);
  assert.ok(!p.down && !q.down);
});
test("reject teleport and prevent wall tunneling", () => {
  const r = setup(3),
    p = r.players[0];
  assert.equal(motion(r, p, { x: 0, z: -24, yaw: 1 }, 110), true);
  Object.assign(p, { x: 4, z: 14.8 });
  motion(r, p, { x: 4, z: 12.5, yaw: 1 }, 900);
  assert.equal(roomAt(p), 7);
});
test(
  "live rooms, host control, player caps and role delivery",
  { timeout: 20000 },
  async (t) => {
    const child = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "0" },
    });
    t.after(() => child.kill());
    const port = await new Promise((resolve) =>
      child.stdout.once("data", (d) =>
        resolve(String(d).trim().split(" ").pop()),
      ),
    );
    function connect() {
      const s = io("http://localhost:" + port + "/adventure", {
        forceNew: true,
      });
      t.after(() => s.disconnect());
      return s;
    }
    const wait = (s, k = "session") =>
      new Promise((resolve) => s.once(k, resolve));
    for (const n of [4, 6]) {
      const list = Array.from({ length: n + 1 }, connect),
        host = list[0];
      host.emit("enter", { four: n === 4, site: 4 });
      const { code } = await wait(host);
      host.emit("begin");
      assert.match(await wait(host, "notice"), /More/);
      for (const s of list.slice(1, n)) {
        s.emit("enter", { code });
        await Promise.all([wait(host), wait(s)]);
      }
      list[n].emit("enter", { code });
      assert.match(await wait(list[n], "notice"), /full/);
      host.emit("begin");
      const replies = await Promise.all(list.slice(0, n).map((s) => wait(s)));
      assert.ok(
        replies.every(
          (v) =>
            v.state.phase === 0 &&
            v.players.length === n &&
            v.state.site === (n === 4 ? 0 : 4),
        ),
      );
      if (n === 4) assert.equal(new Set(replies.map((v) => v.clue)).size, 4);
      host.disconnect();
      const v = await wait(list[1]);
      assert.equal(v.state, null);
      assert.equal(v.players[0].id, list[1].id);
    }
  },
);
test("new locations can finish and apply separate rules", () => {
  for (let site = 1; site <= 4; site++) {
    const r = setup(2);
    const { relics, seals } = inventory(site);
    r.site = site;
    start(r, 0);
    const [p, q] = r.players;
    tick(r, 1000, 1);
    assert.equal(p.battery, site === 1 ? 98.92 : 99.46);
    if (site === 4) {
      Object.assign(r.ghost, center(4, site));
      tick(r, 14000, 0.1);
      assert.ok(r.ghost.target);
    }
    if (site === 3) {
      use(r, p, relics[r.assign[1]]);
      assert.ok(!r.s.found.some(Boolean));
      assert.equal(r.s.errors, 1);
    }
    for (const k of r.assign) use(r, p, relics[k]);
    if (site === 2) assert.equal(p.noise, 10200);
    assert.equal(r.s.phase, 1);
    for (const k of r.order) use(r, p, seals[k]);
    assert.equal(r.s.phase, 2);
    for (const o of [p, q]) Object.assign(o, center(7, site));
    tick(r, 500, 0.1);
    assert.equal(r.s.end, "won");
  }
});
test("camera clips at actual wall, moving doors and secret passage", () => {
  for (const [site, plan] of plans.entries()) {
    const a = { phase: 0, site, block: 0 };
    const p = plan.rooms[7];
    assert.ok(armLimit({ x: p.x, z: p.z + p.h / 2 - 2 }, 0, 1, a, 3) < 2);
    for (const [i, d] of plan.doors.entries()) {
      const { dx, dz } = plan.halls[i],
        q = { x: d.x - 2 * dx, z: d.z - 2 * dz };
      assert.ok(armLimit(q, dx, dz, { ...a, block: i }, 3) < 2);
      assert.equal(armLimit(q, dx, dz, { ...a, phase: 1 }, 3), 3);
    }
  }
});
test("stair surfaces connect elevations continuously in both directions", () => {
  let count = 0;
  for (const [site, plan] of plans.entries())
    for (const h of plan.halls) {
      if (!h.rise) continue;
      count++;
      for (const sign of [-1, 1]) {
        const start = sign === 1 ? h.a : h.b,
          p = center(start, site),
          end = center(sign === 1 ? h.b : h.a, site);
        const state = { site, phase: 1, block: 0 };
        for (let i = 0; i < 300 && distance(p, end) > 0.1; i++) {
          const old = heightAt(p, site);
          slide(p, sign * h.dx * 0.1, sign * h.dz * 0.1, state);
          assert.ok(
            valid(p, state) && Math.abs(old - heightAt(p, site)) < 0.06,
          );
        }
        assert.ok(distance(p, end) < 0.12);
        assert.equal(heightAt(p, site), plan.rooms[sign === 1 ? h.b : h.a].y);
      }
    }
  assert.ok(count >= 10);
});

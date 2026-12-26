import { turn } from "./public/story.js";
import { shift, danger } from "./engine.js";
import { lock, candidates } from "./locks.js";
import test from "node:test";
import assert from "node:assert/strict";
import { begin, act, advance } from "./engine.js";
import {
  past,
  present,
  lanes,
  chapters,
  station,
  targets,
} from "./public/story.js";
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
function step(r, p, x, d) {
  const count = Math.ceil(Math.hypot(x - p.x, d - p.d) / 0.25),
    start = { ...p };
  for (let n = 1; n <= count; n++) {
    const result = advance(
      r,
      p,
      {
        x: start.x + ((x - start.x) * n) / count,
        d: start.d + ((d - start.d) * n) / count,
        a: 0,
        y: 0,
      },
      p.t + 55,
    );
    assert.notEqual(result, "sync");
    if (result === "change") break;
  }
}
for (const { id: level, title, types } of chapters)
  test(title, () => {
    const q = { role: past },
      p = { role: present },
      r = { players: [q, p], level };
    begin(r);
    for (const [i, type] of types.entries()) {
      const a = r.state,
        s = r.s;
      assert.equal(i, a.i);
      assert.equal(s.type, type);
      assert.ok(act(r, q, 1));
      for (const digit of r.puzzle.answer) {
        const who = turn(a) < 2 ? q : p;
        if (who.realm !== turn(a)) shift(r, who, Date.now());
        step(r, who, lanes[digit - 1], s.d - 4);
        assert.equal(act(r, who, digit - 1), undefined);
      }
      assert.ok(a.open);
      if (type === "hold") {
        if (a.held) step(r, q, 0, s.d - 9);
        assert.ok(!a.held);
        step(r, q, lanes[a.lane], s.d - 4);
        assert.ok(a.held);
      }
      const x = lanes[a.lane];
      step(r, p, x, s.d - 2);
      if (s.form === "dig" || s.form === "tree") {
        act(r, p, 4);
        assert.ok(a.used);
      }
      step(r, p, x, s.d + 6.3);
    }
    assert.ok(r.state.complete);
    step(r, p, 0, r.s.d + 14);
    assert.ok(act(r, q, 5));
    act(r, p, 5);
    assert.ok(r.state.ending);
  });
test(
  "one private pair, independent clues, co-op and disconnect recovery",
  { timeout: 12000 },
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
    const make = () => {
      const s = io("http://localhost:" + port, { forceNew: true });
      t.after(() => s.disconnect());
      return s;
    };
    const a = make(),
      b = make(),
      c = make(),
      wait = (s, k = "state") => new Promise((r) => s.once(k, r));
    a.emit("room", { role: past });
    const { code } = await wait(a);
    b.emit("room", { code });
    const lobby = await wait(b);
    assert.equal(lobby.you.role, present);
    c.emit("room", { code });
    assert.match(await wait(c, "note"), /taken/);
    a.emit("start");
    const [aa, bb] = await Promise.all([wait(a), wait(b)]);
    assert.ok(bb.state);
    assert.ok(aa.clues.length && bb.clues.length);
    assert.equal(aa.you.realm, 0);
    assert.equal(bb.you.realm, 2);
    a.emit("shift", aa.state.epoch);
    const [ac, bc] = await Promise.all([wait(a), wait(b)]);
    assert.equal(ac.you.realm, 1);
    assert.equal(bc.other.realm, 1);
    b.emit("chat", "Clue one");
    assert.equal((await wait(a, "chat")).text, "Clue one");
    a.disconnect();
    const ended = await wait(b);
    assert.equal(ended.you.host, true);
    assert.equal(ended.state, null);
  },
);

test("500 unique solutions need BOTH clues", () => {
  for (let i = 0; i < 500; i++) {
    const { answer, halves } = lock(i % 20, i % 5);
    const pool = candidates(answer.length);
    for (const group of halves)
      assert.ok(
        pool.filter((row) => group.every((c) => c.test(row))).length > 1,
      );
    assert.deepEqual(
      pool.filter((row) => halves.flat().every((c) => c.test(row))),
      [answer],
    );
  }
});
test("wrong sequence, escape, three strikes and checkpoint", () => {
  const r = { level: 0, players: [{ role: past }, { role: present }] };
  begin(r);
  let time = Date.now();
  for (let i = 0; i < 4; i++) {
    const p = r.players[i % 2];
    p.realm = turn(r.state);
    p.x = 0;
    p.d = 10;
    act(r, p, 1);
  }
  assert.ok(r.state.hunt);
  assert.equal(r.state.fails, 1);
  shift(r, r.players[1], time);
  assert.ok(!r.state.hunt);
  for (let i = 0; i < 3; i++) {
    time += 50000;
    danger(r, time);
    assert.ok(r.state.hunt);
    danger(r, time + 9000);
  }
  assert.ok(r.state.death);
  assert.equal(r.state.epoch, 2);
});

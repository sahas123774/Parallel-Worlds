import { lock } from "./locks.js";
import {
  chapters,
  station,
  turn,
  realms,
  lanes,
  targets,
  constrain,
  past,
  present,
} from "./public/story.js";
export const distance = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
export function begin(r, i = 0) {
  r.state = {
    i,
    level: r.level,
    open: false,
    input: [],
    fails: 0,
    scar: 0,
    hint: "",
    used: false,
    lane: -1,
    step: 0,
    complete: false,
    ending: false,
    epoch: (r.state?.epoch || 0) + 1,
  };
  r.s = station(r.level, i);
  r.puzzle = lock(r.level, i);
  r.state.size = r.puzzle.answer.length;
  r.next = Date.now() + 40000 - r.level * 750;
  r.state.hunt = null;
  r.hunter = i % 2;

  for (const p of r.players)
    Object.assign(p, {
      realm: p.role === past ? 0 : 2,
      x: 0,
      d: i ? r.s.d - 14 : 1,
      y: 0,
      a: 0,
      credit: 1,
      t: performance.now(),
    });
}
export function act(r, p, id) {
  const a = r.state,
    s = r.s,
    spot = targets(s, a, p.role).find((o) => o.id === id);
  if (!spot || distance(p, spot) > 2.65) return "Move closer to the marker.";
  if (id === 5) {
    if (p.role !== present) return "The Seeker must enter first.";
    a.ending = true;
    return;
  }
  if (id === 4) {
    a.used = true;
    if (s.form === "tree") {
      p.x = lanes[a.lane];
      p.d = s.d - 1.5;
      p.credit = 3;
    }
    return;
  }
  if (a.hunt?.role === p.role) return "Shift out of danger first.";
  if (p.realm !== turn(a))
    return "The next pulse belongs to " + realms[turn(a)] + ".";
  a.input.push(id + 1);
  if (a.input.length !== a.size) return;
  if (!a.input.every((v, j) => v === r.puzzle.answer[j])) {
    a.fails++;
    a.input = [];
    hunt(r, Date.now(), p);
    if (a.fails >= 2) a.hint = "First rune · " + r.puzzle.answer[0];
    return "The lock rejected your sequence.";
  }
  a.open = true;
  a.hunt = null;
  a.lane = id;
  a.held =
    s.type !== "hold" ||
    distance(
      r.players.find((o) => o.role === past),
      s.spots[id],
    ) <= 2.35;
}
export function hunt(r, now, victim) {
  const a = r.state;
  if (a.open || a.hunt) return;
  const p = victim || r.players[r.hunter++ % 2];
  a.hunt = {
    role: p.role,
    realm: p.realm,
    until: now + Math.max(4600, 8500 - a.level * 190),
  };
}
export function danger(r, now) {
  const a = r.state;
  if (!a || a.open) return false;
  if (!a.hunt) {
    if (now < r.next) return false;
    hunt(r, now);
    return true;
  }
  if (now < a.hunt.until) return false;
  a.scar++;
  a.input = [];
  a.hunt = null;
  r.next = now + 33000;
  if (a.scar >= 3) {
    begin(r, a.i);
    r.state.death = true;
  }
  return true;
}
export function shift(r, p, now) {
  p.realm ^= 1;
  if (r.state.hunt?.role === p.role) {
    r.state.hunt = null;
    r.next = now + 40000 - r.level * 750;
  }
}
export function advance(r, p, pos, now = performance.now()) {
  const a = r.state,
    s = r.s;
  if (a.ending || ![pos.x, pos.d, pos.y, pos.a].every(Number.isFinite)) return;
  p.credit = Math.min(3, p.credit + Math.max(0, now - p.t) * 0.009);
  p.t = now;
  const dist = distance(p, pos);
  if (dist > p.credit + 0.01) return "sync";
  p.credit -= dist;
  const before = { x: pos.x, d: pos.d };
  constrain(pos, s, a, p.role, p.d);
  Object.assign(p, {
    x: pos.x,
    d: pos.d,
    y: Math.min(4, Math.max(0, pos.y)),
    a: pos.a,
  });
  if (s.type === "hold" && a.open && !a.complete && p.role === past) {
    const held = distance(p, s.spots[a.lane]) <= 2.35;
    if (held !== a.held) {
      a.held = held;
      if (!held)
        constrain(
          r.players.find((o) => o.role === present),
          s,
          a,
          present,
        );
      return "change";
    }
  }
  if (p.role === present && !a.complete && a.open && p.d >= s.d + 6) {
    if (a.i + 1 === chapters[r.level].types.length) {
      a.complete = true;
      for (const o of r.players) {
        o.x = 0;
        o.d = s.d + 7;
      }
      a.epoch++;
    } else begin(r, a.i + 1);
    return "change";
  }
  if (distance(p, before) > 0.15) return "sync";
}

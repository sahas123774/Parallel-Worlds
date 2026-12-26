import { plans, route } from "./public/plans.js";
import { sites } from "./public/sites.js";
import { randomInt } from "node:crypto";
import {
  roles,
  powers,
  compass,
  sigils,
  center,
  roomAt,
  blocked,
  shut,
  distance,
  slide,
  nearest,
  targets,
  near,
  far,
} from "./public/atlas.js";
function shuffle() {
  const a = [0, 1, 2, 3];
  for (let j = 3; j; j--) {
    const k = randomInt(j + 1);
    [a[j], a[k]] = [a[k], a[j]];
  }
  return a;
}
function orderClues(seq, labels) {
  const [a, b, c, d] = seq.map((i) => labels[i]);
  // b immediately before c, a before b, d after c -> exactly one ordering.
  return [
    b + " comes immediately before " + c + ".",
    a + " precedes " + b + ".",
    d + " follows " + c + ".",
    a + " and " + d + " are not adjacent.",
  ];
}
const journals = [
  "The estate register lists six daughters. Every photograph shows seven.",
  "Under the cradle someone scratched “Mother locked the seventh below the chapel.”",
  "The watch stopped when the girl vanished. Someone wound it yesterday.",
  "Inside the veil is a note. “Return my name to the earth, and I will let you leave.”",
];
export function start(r, t) {
  const f = r.four;
  r.order = shuffle();
  r.assign = shuffle();
  r.proof = orderClues(r.order, f ? roles : sigils);
  r.s = {
    four: f,
    site: r.site || 0,
    phase: 0,
    builders: [-1, -1, -1, -1],
    links: [false, false, false, false],
    lights: [true, false, true, false],
    found: [false, false, false, false],
    block: 0,
    steps: [],
    expires: 0,
    end: null,
    errors: 0,
    rotation: t + 120000,
    charges: [],
    notes: [],
    started: t,
  };
  r.ghost = {
    ...center(1, r.site),
    sleep: t + 13500,
    target: null,
    last: 0,
    patrol: 0,
  };
  r.players.forEach((p, i) =>
    Object.assign(p, {
      x: ((i % 3) - 1) * (f ? 1.5 : 1.05),
      z: (f ? 0 : center(7, r.site).z) + Math.floor(i / 3) * 1.6,
      yaw: 0,
      role: i,
      down: false,
      safe: t + 8000,
      battery: 100,
      light: true,
      noise: 0,
      credit: 2,
      at: t,
      flash: 0,
    }),
  );
}
export function clue(r, p) {
  const a = r.s;
  if (!a) return "";
  if (!a.four)
    return a.phase === 0
      ? a.site === 3
        ? "Next keepsake in " +
          sites[3].rooms[
            [0, 2, 6, 8][r.assign[a.found.filter(Boolean).length]]
          ] +
          "."
        : a.site
          ? sites[a.site].rule
          : "The great hall is upstairs. Avoid the woman in white."
      : a.phase === 1
        ? r.proof
            .filter((_, i) => i % r.players.length === r.players.indexOf(p))
            .join(" ") || "Scout the halls and guard your teammates."
        : "Return to " +
          (sites[a.site].rooms?.[7] || "the foyer") +
          ". Rescue the fallen.";
  if (a.phase === 0 || a.phase === 3) {
    const n = (p.role + 1) % 4;
    return (
      "Tell " +
      roles[n] +
      " to use the " +
      compass[r.assign[n]] +
      " " +
      (a.phase === 0 ? "conduit." : "anchor.")
    );
  }
  if (a.phase === 1)
    return (
      "Your mirror is " +
      compass[p.role] +
      ". Change it and both adjacent lights. All four must glow."
    );
  return (
    r.proof[p.role] +
    " Strike the " +
    compass[p.role] +
    " oath when it is your turn."
  );
}
function rotate(r, t) {
  const shift = randomInt(1, 4);
  for (const p of r.players) p.role = (p.role + shift) % 4;
  r.s.rotation = t + 120000;
}
function transform(r, t) {
  const a = r.s;
  a.steps = [];
  a.charges = [];
  a.expires = 0;
  if (a.phase === 3) {
    a.end = "won";
    return "The four skies fuse. The missing crew answer your call.";
  }
  a.phase++;
  rotate(r, t);
  if (a.phase === 3) r.assign = shuffle();
  return [
    "",
    "The bridges hold. The engine has exchanged your worlds.",
    "Four mirrors ignite. Speak the crew’s oath in order.",
    "The crew are alive. Bind the anchors before the station falls.",
  ][a.phase];
}
function occupied(r) {
  return r.s.charges.filter((i) =>
    r.players.some((p) => r.assign[p.role] === i && distance(p, near[i]) < 2.5),
  );
}
function fourAction(r, p, i, t) {
  const a = r.s,
    k = p.role;
  if (i < 0) return "Move closer to a marked station.";
  if (a.phase === 0 || a.phase === 3) {
    if (r.assign[k] !== i) {
      a.errors++;
      return "The socket rejects your power. Ask for your destination.";
    }
    if (a.phase === 0) {
      if (a.links[i]) return "Already restored.";
      a.builders[k] = i;
      a.links[i] = true;
      if (a.links.every(Boolean)) return transform(r, t);
      return roles[k] + " · " + powers[k] + " · " + compass[i];
    }
    if (t > a.expires) {
      a.charges = [];
      a.expires = 0;
    }
    a.charges = occupied(r);
    if (!a.expires) a.expires = t + 10000;
    if (!a.charges.includes(i)) a.charges.push(i);
    if (a.charges.length === 4) return transform(r, t);
    return compass[i] + " anchor charged. Stay there.";
  }
  if (i !== k) return "Your world controls the " + compass[k] + " station.";
  if (a.phase === 1) {
    for (const j of [k, (k + 1) % 4, (k + 3) % 4]) a.lights[j] = !a.lights[j];
    if (a.lights.every(Boolean)) return transform(r, t);
    return compass[i] + " mirror turned.";
  }
  if (r.order[a.steps.length] !== k) {
    a.steps = [];
    a.errors++;
    return "The oath breaks. Start the sequence again.";
  }
  a.steps.push(k);
  if (a.steps.length === 4) return transform(r, t);
  return roles[k] + " answered.";
}
export function action(r, p, t) {
  const a = r.s;
  if (!a || a.end || p.down) return;
  if (!a.four) {
    const hurt = r.players.find(
      (o) =>
        o.down &&
        distance(p, o) < 2.4 &&
        roomAt(p, r.site) === roomAt(o, r.site),
    );
    if (hurt) {
      hurt.down = false;
      hurt.safe = t + 6500;
      return hurt.name + " is back on their feet.";
    }
  }
  const i = nearest(p, targets(a));
  if (a.four) return fourAction(r, p, i, t);
  if (i < 0) return "Approach an object or a fallen player.";
  if (i >= 8) {
    p.battery = 100;
    p.light = true;
    return "The lamp is charged.";
  }
  if (i < 4) {
    if (a.site === 3 && r.assign[a.found.filter(Boolean).length] !== i) {
      p.noise = t + 9000;
      r.ghost.sleep = 0;
      a.errors++;
      return "Wrong verse. The nurse heard you.";
    }
    a.found[i] = true;
    a.notes.push((sites[a.site].notes || journals)[i]);
    p.noise = t + (a.site === 2 ? 10000 : 4100);
    const { doors } = plans[a.site];
    const next = a.block === 1 ? 2 : 1;
    if (
      !r.players.some((o) => blocked(o, doors[next], 0.6)) &&
      !blocked(r.ghost, doors[next], 0.6)
    )
      a.block = next;
    if (a.found.every(Boolean)) {
      a.phase = 1;
      a.block = 0;
      if (a.site)
        return "The northern passage opens. Follow the map to the four seals.";
      return "The chapel wall slides open. Bring the family seals to the crypt.";
    }
    return a.notes.at(-1);
  }
  const j = i - 4;
  if (j !== r.order[a.steps.length]) {
    a.steps = [];
    a.errors++;
    r.ghost.sleep = 0;
    p.noise = t + 8500;
    return "Wrong seal. She heard that. Start again.";
  }
  a.steps.push(j);
  if (a.steps.length === 4) {
    a.phase = 2;
    r.ghost.sleep = t + 7000;
    if (a.site) return "The seals release. Run south and get everyone out.";
    return "Her name was Elin. Run south. Everyone must reach the foyer.";
  }
  return sigils[j] + " accepted.";
}
export function motion(r, p, v, t) {
  if (!r.s || r.s.end || p.down || ![v?.x, v?.z, v?.yaw].every(Number.isFinite))
    return;
  const d = distance(p, v);
  p.credit = Math.min(2.8, p.credit + Math.max(0, t - p.at) * 0.0074);
  p.at = t;
  if (d > p.credit + 0.01) return true;
  p.credit -= d;
  slide(p, v.x - p.x, v.z - p.z, r.s);
  p.yaw = v.yaw;
  p.light = !!v.light && p.battery > 0;
  if (v.run && d > 0.05) p.noise = t + 2000;
  return distance(p, v) > 0.12;
}
// Door-centre routing keeps the pursuer inside the connected rooms.
export const waypoint = route;
export function tick(r, t, dt) {
  const a = r.s;
  if (!a || a.end) return;
  if (r.four) {
    if (a.phase === 3 && a.expires) {
      const kept = occupied(r);
      if (t > a.expires) {
        a.charges = [];
        a.expires = 0;
        return "Anchors expired. Stand at all four before striking.";
      }
      if (kept.length !== a.charges.length) {
        a.charges = kept;
        return "Anchor abandoned.";
      }
    }
    if (t > a.rotation && !a.expires) {
      rotate(r, t);
      return "Reality shift. Check your new power and clue.";
    }
    return;
  }
  const g = r.ghost;
  for (const p of r.players)
    if (!p.down && p.light) {
      p.battery = Math.max(0, p.battery - dt * (a.site === 1 ? 1.08 : 0.54));
      if (!p.battery) p.light = false;
    }
  if (
    a.phase === 2 &&
    r.players.every((p) => !p.down && distance(p, center(7, a.site)) < 4.8)
  ) {
    a.end = "won";
    if (a.site) return "You escaped together.";
    return "The front door opens. The seventh portrait is empty.";
  }
  if (t < g.sleep) return;
  const live = r.players.filter((p) => !p.down);
  const prey = live
    .filter(
      (p) =>
        p.safe < t &&
        distance(p, g) <
          (p.noise > t ? 42 : p.light ? (a.site === 4 ? 30 : 15) : 5),
    )
    .sort((a, b) => distance(a, g) - distance(b, g))[0];
  g.target = prey?.id || null;
  const patrol = [0, 6, 8, 2, 4, 7, 3, 5];
  let target = prey || center(patrol[g.patrol], a.site);
  if (!prey && distance(g, target) < 1)
    g.patrol = (g.patrol + 1) % patrol.length;
  const v = waypoint(g, target, a),
    step = Math.min(
      1,
      ((prey ? 2.25 + a.phase * 0.25 : 1.32) * dt) /
        Math.max(0.01, distance(g, v)),
    );
  slide(g, (v.x - g.x) * step, (v.z - g.z) * step, a);
  if (
    prey &&
    distance(g, prey) < 1.16 &&
    roomAt(g, r.site) === roomAt(prey, r.site)
  ) {
    prey.down = true;
    g.sleep = t + 5500;
    g.target = null;
    Object.assign(g, center(1, a.site));
    if (live.length === 1) {
      a.end = "lost";
      return "No one made it out.";
    }
    return prey.name + " has fallen. Approach and press E to revive.";
  }
}
const profile = (p) => ({
  id: p.id,
  name: p.name,
  body: p.body,
  role: p.role,
  x: p.x,
  z: p.z,
  down: p.down,
});
export function setup(io) {
  const ns = io.of("/adventure"),
    rooms = new Map();
  function sync(r, msg = "") {
    for (const p of r.players)
      p.sock.emit("session", {
        id: p.id,
        code: r.code,
        players: r.players.map(profile),
        four: r.four,
        site: r.site,
        state: r.s,
        msg,
        clue: r.s ? clue(r, p) : "",
        time: Date.now(),
      });
  }
  ns.on("connection", (sock) => {
    let r,
      p,
      n = 0,
      last = 0;
    const warn = (m) => sock.emit("notice", m);
    sock.use((_, next) => {
      if (Date.now() - last > 1000) {
        last = Date.now();
        n = 0;
      }
      if (++n < 75) next();
    });
    sock.on("enter", (v) => {
      if (r || !v) return;
      let code = String(v.code || "")
        .trim()
        .toUpperCase();
      if (code) {
        const found = rooms.get(code);
        if (!found) return warn("No such code. Check the mode and host.");
        if (found.s) return warn("That team is already playing.");
        if (found.players.length >= (found.four ? 4 : 6))
          return warn("Room full.");
        r = found;
      } else {
        if (rooms.size >= 400) return warn("Server busy.");
        const four = v.four === true;
        do {
          code =
            (four ? "R" : "M") +
            "-" +
            Array.from(
              { length: 5 },
              () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
            ).join("");
        } while (rooms.has(code));
        r = {
          code,
          four,
          site: !four && Number.isInteger(v.site) && sites[v.site] ? v.site : 0,
          players: [],
          s: null,
        };
        rooms.set(code, r);
      }
      p = {
        id: sock.id,
        sock,
        name:
          String(v.name || "Explorer")
            .replace(/[<>]/g, "")
            .trim()
            .slice(0, 16) || "Explorer",
        body: v.body === "F" ? "F" : "M",
      };
      r.players.push(p);
      sock.join(code);
      sync(r);
    });
    sock.on("begin", () => {
      if (!r || p !== r.players[0] || (r.s && !r.s.end)) return;
      if (r.players.length < (r.four ? 4 : 2))
        return warn("More players needed.");
      start(r, Date.now());
      sync(r);
    });
    sock.on("walk", (v) => {
      if (motionSafe(v)) sock.emit("adjust", { x: p.x, z: p.z });
    });
    function motionSafe(v) {
      return r && motion(r, p, v, Date.now());
    }
    sock.on("use", () => {
      if (!r?.s || Date.now() - p.used < 260) return;
      p.used = Date.now();
      const msg = action(r, p, p.used);
      if (msg) sync(r, msg);
    });
    sock.on("flare", () => {
      if (!r?.s || r.four || p.down || r.s.end) return;
      if (p.battery < 20 || Date.now() - p.flash < 5500)
        return warn("Flash needs 20% charge and a 6 second cooldown.");
      p.flash = Date.now();
      p.battery -= 20;
      if (
        distance(p, r.ghost) < 10 &&
        roomAt(p, r.site) === roomAt(r.ghost, r.site)
      ) {
        r.ghost.sleep = p.flash + 4600;
        r.ghost.target = null;
        sync(r, "The flash stunned her. Move now.");
      } else warn("No ghost in this room. 20% lamp used.");
      sock.emit("flash");
    });
    sock.on("say", (text) => {
      if (
        !r ||
        typeof text !== "string" ||
        !text.trim() ||
        Date.now() - p.sent < 350
      )
        return;
      p.sent = Date.now();
      ns.to(r.code).emit("said", p.name + " · " + text.trim().slice(0, 140));
    });
    sock.on("disconnect", () => {
      if (!r) return;
      r.players = r.players.filter((o) => o !== p);
      if (!r.players.length) rooms.delete(r.code);
      else {
        r.s = null;
        sync(r, p.name + " disconnected. Invite a replacement to restart.");
      }
    });
  });
  let before = Date.now();
  setInterval(() => {
    const t = Date.now(),
      dt = Math.min(0.13, (t - before) / 1000);
    before = t;
    for (const r of rooms.values()) {
      if (!r.s || r.s.end) continue;
      const msg = tick(r, t, dt);
      if (msg) sync(r, msg);
      const g = r.ghost;
      ns.to(r.code).volatile.emit(
        "poses",
        r.players.map((p) => [
          p.id,
          Math.round(p.x * 100),
          Math.round(p.z * 100),
          Math.round(p.yaw * 100),
          Math.ceil(p.battery),
          p.light,
        ]),
        r.four ? null : [g.x, g.z, g.target, g.sleep > t],
      );
    }
  }, 67).unref();
}

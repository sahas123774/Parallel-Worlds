import { zoneAt } from "./plans.js";
import { sites } from "./sites.js";
let site = sites[0],
  choice = 0;
import {
  roles,
  powers,
  near,
  far,
  colors,
  sigils,
  names,
  roomAt,
  compass,
  targets,
  nearest,
  slide,
  distance,
} from "./atlas.js";
import { map } from "./map.js";
const $ = (i) => document.getElementById(i),
  params = new URLSearchParams(location.search),
  invite = (params.get("room") || "").toUpperCase(),
  sock = io("/adventure");
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let four = invite ? invite.startsWith("R-") : params.get("mode") === "four";
let data,
  a,
  team = new Map(),
  me,
  enemy,
  stage,
  loading,
  offset = 0,
  view = "form",
  quality = localStorage.advQuality || "Auto",
  sound = localStorage.advSound !== "off",
  pitch = -0.04,
  drag = false,
  keys = new Set(),
  ctx,
  toastTimer,
  chatAt = 0,
  last = 0,
  sent = 0,
  hudAt = 0,
  stepAt = 0,
  beatAt = 0,
  hauntAt = 0;
const bed = new Audio("/atm.mp3"),
  roar = new Audio("/roar.mp3");
bed.loop = true;
bed.volume = 0.35;
roar.volume = 0.45;
function audio() {
  try {
    ctx ??= new AudioContext();
    ctx.resume();
  } catch {}
  if (sound && view === "play") bed.play().catch(() => {});
  else {
    bed.pause();
    roar.pause();
  }
}
function tone(hz, end, time = 0.32, volume = 0.05, pan = 0) {
  if (!ctx || !sound) return;
  const g = ctx.createGain(),
    o = ctx.createOscillator(),
    s = ctx.createStereoPanner(),
    t = ctx.currentTime;
  o.type = "triangle";
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(end, t + time);
  g.gain.value = volume;
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  s.pan.value = pan;
  o.connect(g).connect(s).connect(ctx.destination);
  o.start();
  o.stop(t + time);
}
function fright() {
  if (sound) {
    roar.currentTime = 0;
    roar.play().catch(() => {});
  }
}
function text(node, str) {
  if (node.textContent !== str) node.textContent = str;
}
function toast(msg) {
  clearTimeout(toastTimer);
  $("toast").textContent = msg;
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 3900);
}
function flash() {
  $("light").className = "";
  void $("light").offsetWidth;
  $("light").className = "pulse";
  tone(820, 47, 0.67);
}
function clear() {
  keys.clear();
  drag = false;
}
function menu(mode, html) {
  view = mode;
  clear();
  document.exitPointerLock?.();
  $("hud").hidden = true;
  $("menu").innerHTML =
    '<div class="cover ' +
    (four ? "four" : "house") +
    '"></div><article><small>Parallel Worlds　/　' +
    (four ? "Four Realities" : "Haunted Mansion") +
    "</small>" +
    html +
    '<a class="button" href="/">←　All modes</a></article>';
  if (ctx) audio();
}
function initial() {
  menu(
    "form",
    "<h1>" +
      (four ? "Four Realities" : "Haunted Mansion") +
      "</h1><p>" +
      (four
        ? "Four expedition members disappeared inside a collapsing star. Each of you controls a different world. Restore the sky engine and bring them home."
        : "Investigate a haunting with friends. The host chooses the location.") +
      "</p><small>" +
      (four ? "Exactly four players" : "2–6 players") +
      "　·　Switch view with C</small><form>" +
      (four
        ? ""
        : '<div id="destination"><label><small>Haunted location</small><select id="site">' +
          sites
            .map((s, i) => '<option value="' + i + '">' + s.title + "</option>")
            .join("") +
          '</select></label><p id="siteInfo"></p></div>') +
      '<div class="row"><label><small>Name</small><input required maxlength="16" id="name" value="' +
      escape(localStorage.advName || "") +
      '" placeholder="Explorer"></label><label><small>Character</small><select id="body"><option value="M">Man</option><option value="F">Woman</option></select></label></div><label><small>Joining a friend? Enter their room code</small><input id="code" value="' +
      escape(invite) +
      '" maxlength="7" placeholder="Leave blank to host"></label><button class="primary" id="enter"></button></form><button id="info">Controls & graphics</button>',
  );
  $("body").value = localStorage.advBody || "M";
  const code = $("code");
  if (!four) {
    const list = $("site");
    list.value = String(choice);
    list.onchange = () => {
      choice = +list.value;
      site = sites[choice];
      $("siteInfo").textContent =
        site.intro + " " + site.layout + " " + site.rule;
    };
    list.onchange();
  }
  code.addEventListener("input", () => {
    if ($("destination")) $("destination").hidden = !!code.value.trim();
  });
  if ($("destination")) $("destination").hidden = !!code.value.trim();
  code.oninput = () =>
    ($("enter").textContent = code.value.trim()
      ? "Join room　→"
      : "Create room　→");
  code.oninput();
  $("info").onclick = () => {
    localStorage.advName = $("name").value;
    localStorage.advBody = $("body").value;
    options(false);
  };
  $("menu").querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (!sock.connected) return toast("Waiting for server connection…");
    audio();
    localStorage.advName = $("name").value;
    localStorage.advBody = $("body").value;
    sock.emit("enter", {
      four,
      code: code.value,
      site: choice,
      body: $("body").value,
      name: $("name").value,
    });
  };
}
function options(live) {
  menu(
    "options",
    "<h1>Field guide</h1><p>WASD to walk, Shift to run. Click the scene for mouse look, or drag. Arrow keys turn. E interacts. Enter opens chat. M opens the map and journal. Tab returns to options.</p><p>" +
      (four
        ? "Trade private clues with Enter. Powers change at each phase and every two minutes. Check your color after a shift."
        : "F toggles your lamp. Sprinting and light attract the ghost. Q fires a defensive flash within the same room. Recharge at blue markers. E revives a teammate.") +
      '</p><label><small>Graphics</small><select id="quality"><option>Auto</option><option>Lite</option><option>High</option></select></label><button id="sound">Sound · ' +
      (sound ? "On" : "Off") +
      '</button><button class="primary" id="back">' +
      (live ? "Resume · Online play continues" : "Back") +
      "</button>",
  );
  $("quality").value = quality;
  $("quality").onchange = (e) => {
    localStorage.advQuality = quality = e.target.value;
    stage?.quality(quality);
  };
  $("sound").onclick = () => {
    localStorage.advSound = (sound = !sound) ? "on" : "off";
    audio();
    $("sound").textContent = "Sound · " + (sound ? "On" : "Off");
    tone(340, 180);
  };
  $("back").onclick = live ? play : initial;
}
function lobby() {
  const host = data.players[0].id === data.id,
    enough = data.players.length >= (four ? 4 : 2);
  menu(
    "lobby",
    "<h1>" +
      (four ? "The expedition" : site.title) +
      '</h1><div class="row"><h2>' +
      data.code +
      '</h2><button id="copy">Copy invite</button></div><p>' +
      data.players.length +
      " / " +
      (four ? 4 : 6) +
      " connected · " +
      (four ? "All four required" : "At least two required") +
      '</p><div class="slots">' +
      data.players
        .map(
          (o, j) =>
            "<div><span>" +
            escape(o.name) +
            (o.id === data.id ? " (you)" : "") +
            "</span><b>" +
            (four ? roles[j] : j ? "Investigator" : "Host") +
            "</b></div>",
        )
        .join("") +
      "</div>" +
      (host
        ? '<button class="primary" id="start" ' +
          (enough ? "" : "disabled") +
          ">Begin　→</button>"
        : "<p>Waiting for the host to begin…</p>") +
      "<p>WASD move · Click to look · E interact · Enter chat · M map</p>",
  );
  $("copy").onclick = async () => {
    const link = location.origin + "/?room=" + data.code;
    try {
      await navigator.clipboard.writeText(link);
      toast("Invite copied");
    } catch {
      prompt("Share the room URL", link);
    }
  };
  if (host)
    $("start").onclick = () => {
      audio();
      sock.emit("begin");
    };
}
function ending() {
  const won = a.end === "won";
  menu(
    "end",
    "<h1>" +
      (won
        ? four
          ? "All skies aligned"
          : site.end
        : "The haunting continues") +
      "</h1><p>" +
      (won
        ? four
          ? "Four figures step off the bridges. The captain checks her watch. Only ten seconds have passed for her. Beyond the ring, the first sunrise touches all four worlds at once."
          : site.final
        : "At dawn another team finds your journal. The final page contains their names.") +
      "</p><p>" +
      Math.round((Date.now() + offset - a.started) / 1000) +
      " seconds　·　" +
      a.errors +
      " mistakes</p>" +
      (data.players[0].id === data.id
        ? '<button class="primary" id="again">Play again</button>'
        : "<p>Waiting for host to restart</p>"),
  );
  if ($("again")) $("again").onclick = () => sock.emit("begin");
}
function play() {
  view = "play";
  $("menu").innerHTML = "";
  $("hud").hidden = false;
  $("line").hidden = true;
  $("atlas").hidden = true;
  last = performance.now();
  audio();
  refresh();
}
function refresh() {
  const role = me.role,
    phase = a.phase;
  const title = four
    ? [
        "Repair the rifts",
        "Balance the mirrors",
        "The broken oath",
        "Bring them home",
      ][phase]
    : [site.act, "Break the seals", "All or none"][phase];
  const job = four
    ? [
        powers[role] +
          " at your assigned inner conduit. Ask the team which one. " +
          a.links.filter(Boolean).length +
          "/4 restored.",
        "Outer ring · " +
          compass
            .map((c, i) => c[0] + " " + (a.lights[i] ? "●" : "○"))
            .join("　") +
          "　● = lit",
        "Agree on the order. Activate each world’s outer station once. " +
          (a.steps.map((i) => roles[i]).join(" → ") || "No oaths yet."),
        "Stand at your assigned inner anchor and press E together. Stay there. " +
          a.charges.length +
          "/4 charged.",
      ][phase]
    : [
        "Find four " +
          site.goal +
          ". Press M for the map. " +
          a.found.filter(Boolean).length +
          "/4 recovered.",
        "Enter " +
          (site.rooms || names)[9] +
          " north of " +
          (site.rooms || names)[1] +
          ". Activate all four seals once in the correct order. " +
          a.steps.map((i) => sigils[i]).join(" → "),
        "Reach " +
          (site.rooms || names)[7] +
          " with every survivor. Nobody stays behind.",
      ][phase];
  $("objective").innerHTML =
    "<small>" +
    (four
      ? "Act " + (phase + 1) + " / 4　·　" + roles[role]
      : site.title + "　·　Act " + (phase + 1) + " / 3") +
    "</small><h3>" +
    title +
    "</h3><p>" +
    job +
    "</p><em>" +
    escape(data.clue) +
    "</em>";
  $("keys").textContent =
    "E use　 M map　 F light　 " +
    (four ? "" : "Q flash　 ") +
    "Enter chat　 Tab options";
  $("team").innerHTML =
    "<b>Your team</b>" +
    Array.from(team.values())
      .map(
        (o) =>
          '<div style="color:' +
          (o.down ? "#ff7968" : four ? colors[o.role] : "#eee8d9") +
          '">' +
          escape(o.name) +
          (o.id === me.id ? " (you)" : "") +
          "　" +
          (four ? roles[o.role] : o.down ? "DOWN" : "◆") +
          "</div>",
      )
      .join("");
  $("book").innerHTML =
    "<small>Field journal　 /　 M to close</small><h3>" +
    title +
    "</h3><p>" +
    job +
    "</p><p>" +
    escape(data.clue) +
    "</p>" +
    (four
      ? "<p>North is up. Outer stations sit across the bridges. Every phase and every two minutes, powers move to another player. Keep sharing clues.</p><p>✦ Transmission " +
        (phase + 1) +
        " / 4</p><p>" +
        [
          "The distress call repeats every two minutes. On the third loop the captain whispers, “Our bridge is still here. We can see you on the other side.”",
          "Across the gap, each mirror shows the same astronaut at a different age. The captain was the youngest when the expedition left.",
          "Four voices return, each speaking a single line of the old oath. The last voice belongs to a child. The engine is running backwards.",
          "“Stand where we stood.” For ten seconds the station can hold both crews in the same year. Let go too early and the signal slips away.",
        ][phase] +
        "</p>"
      : "<p>" +
        site.layout +
        " " +
        site.rule +
        (a.site === 1 ? "" : " Gold arrows point upstairs.") +
        "</p><p>Blue markers refill the lamp. Use Q in the ghost’s room to stun her for 4.6 seconds. Turn off the lamp and walk quietly to avoid detection. Reach a fallen friend and press E.</p>" +
        a.notes.map((n) => "<p>✦ " + n + "</p>").join(""));
}
sock.on("session", async (v) => {
  const reset = !a || !!a.end || v.state?.started !== a.started,
    prior = a;
  data = v;
  site = sites[v.site || 0];
  a = v.state;
  four = v.four;
  offset = v.time - Date.now();
  if (v.msg) toast(v.msg);
  if (
    v.site === 2 &&
    prior &&
    a &&
    a.found.filter(Boolean).length > prior.found.filter(Boolean).length
  ) {
    tone(870, 840, 1.4, 0.065);
    tone(1740, 1690, 0.92, 0.025);
  }
  if (!a) {
    if (stage) {
      stage.dispose();
      stage = null;
    }
    return lobby();
  }
  if (a.end) return ending();
  if (reset) {
    team = new Map();
    enemy = null;
    pitch = -0.04;
    clear();
    $("feed").innerHTML = "";
  }
  for (const o of v.players) {
    const old = team.get(o.id);
    if (old) Object.assign(old, { role: o.role, down: o.down });
    else
      team.set(o.id, {
        ...o,
        tx: o.x,
        tz: o.z,
        yaw: 0,
        ty: 0,
        speed: 0,
        walk: 0,
        battery: 100,
        light: true,
      });
  }
  me = team.get(data.id);
  if (!stage) {
    try {
      loading ??= import("./scenery.js");
      const lib = await loading;
      if (!data.state) return;
      if (!stage)
        stage = lib.createStage(
          $("stage"),
          four,
          data.players,
          me.id,
          quality,
          v.site || 0,
        );
    } catch (e) {
      console.error(e);
      return toast(
        "3D could not start. Check WebGL 2 and hardware acceleration, then refresh.",
      );
    }
  }
  if (data !== v) return;
  if (view !== "play" && view !== "options") play();
  else refresh();
  if (!prior || prior.phase !== a.phase) flash();
  else if (prior.errors < a.errors) tone(144, 30, 0.65, 0.11);
  else tone(380, 650, 0.18, 0.043);
});
sock.on("notice", toast);
sock.on("disconnect", () => {
  if (data) {
    menu(
      "lost",
      '<h1>Connection lost</h1><p>Return to the lobby using the room code, or create another room.</p><button onclick="location.reload()">Reconnect</button>',
    );
  }
});
sock.on("flash", flash);
sock.on("adjust", (o) => {
  if (me) {
    me.x = o.x;
    me.z = o.z;
  }
});
sock.on("poses", (poses, g) => {
  if (!a || a.end) return;
  for (const [id, x, z, yaw, b, l] of poses) {
    const o = team.get(id);
    if (!o) continue;
    if (o !== me)
      Object.assign(o, { tx: x / 100, tz: z / 100, ty: yaw / 100, light: l });
    if (o.battery === 0 && b > 0) o.light = true;
    o.battery = b;
    if (b <= 0) o.light = false;
  }
  if (g) {
    if (!enemy) enemy = { x: g[0], z: g[1] };
    if (
      g[2] === me.id &&
      enemy.target !== me.id &&
      performance.now() - hauntAt > 8000
    ) {
      hauntAt = performance.now();
      fright();
    }
    Object.assign(enemy, { tx: g[0], tz: g[1], target: g[2], sleep: g[3] });
    if (g[3]) {
      enemy.x = g[0];
      enemy.z = g[1];
    }
  }
});
sock.on("said", (msg) => {
  const line = document.createElement("div");
  line.textContent = msg;
  $("feed").append(line);
  if ($("feed").childElementCount > 5) $("feed").firstChild.remove();
  chatAt = performance.now();
  tone(510, 720);
});
const walk = () =>
  sock.emit("walk", {
    x: me.x,
    z: me.z,
    yaw: me.yaw,
    light: me.light,
    run: keys.has("ShiftLeft") || keys.has("ShiftRight"),
  });
window.onkeydown = (e) => {
  if (view === "options" && a && !a.end && e.code === "Tab") {
    e.preventDefault();
    play();
    return;
  }
  if (view !== "play") return;
  if (!$("line").hidden) {
    if (["Enter", "Escape"].includes(e.key)) {
      if (e.key === "Enter") sock.emit("say", $("line").value);
      $("line").value = "";
      $("line").hidden = true;
      $("line").blur();
    }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (["Tab", "Enter", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Tab") {
    options(true);
    return;
  }
  if (e.code === "Enter") {
    clear();
    document.exitPointerLock?.();
    $("line").hidden = false;
    $("line").focus();
    return;
  }
  if (e.code === "KeyM" || (e.code === "Escape" && !$("atlas").hidden)) {
    $("atlas").hidden = !$("atlas").hidden;
    clear();
    return;
  }
  if (!$("atlas").hidden || me.down) return;
  keys.add(e.code);
  if (e.code === "KeyE") {
    walk();
    sock.emit("use");
  }
  if (e.code === "KeyF") {
    me.light = me.battery > 0 && !me.light;
    walk();
    tone(1100, 130, 0.09);
  }
  if (e.code === "KeyQ" && !four) sock.emit("flare");
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = clear;
$("hud").onmousedown = (e) => {
  if (e.target === $("line") || !$("atlas").hidden) return;
  drag = true;
  audio();
  try {
    $("hud")
      .requestPointerLock?.()
      ?.catch(() => {});
  } catch {}
};
window.onmouseup = () => (drag = false);
window.onmousemove = (e) => {
  if (
    view === "play" &&
    (document.pointerLockElement || drag) &&
    $("atlas").hidden
  ) {
    me.yaw += e.movementX * 0.0024;
    pitch = Math.max(-1.22, Math.min(1.14, pitch - e.movementY * 0.0024));
  }
};
function frame(now) {
  requestAnimationFrame(frame);
  if (view !== "play" || !stage || !me || !a || a.end) return;
  const real = Math.max(0, (now - last) / 1000),
    dt = Math.min(0.09, real),
    down = (k) => +keys.has(k);
  last = now;
  me.yaw += (down("ArrowRight") - down("ArrowLeft")) * dt * 2.3;
  const dx = down("KeyD") - down("KeyA"),
    dy = down("KeyW") - down("KeyS"),
    run = down("ShiftLeft") || down("ShiftRight"),
    vel = ((run ? 6.55 : 3.8) * dt) / Math.max(1, Math.hypot(dx, dy)),
    C = Math.cos(me.yaw),
    S = Math.sin(me.yaw);
  const x = me.x,
    z = me.z;
  if (!me.down) slide(me, vel * (dx * C + dy * S), vel * (dx * S - dy * C), a);
  me.speed = Math.hypot(x - me.x, z - me.z) / Math.max(0.001, dt);
  me.walk += me.speed * dt * 2.32;
  if (now - sent >= 49) {
    walk();
    sent = now;
  }
  if (me.speed > 1 && now - stepAt > (run ? 266 : 430)) {
    stepAt = now;
    tone(four ? 135 : 97, 30, 0.16, 0.052, Math.sin(me.walk) * 0.4);
  }
  const blend = 1 - Math.exp(-dt * 15);
  for (const o of team.values())
    if (o !== me) {
      o.speed = Math.min(7, Math.hypot(o.tx - o.x, o.tz - o.z) * 14);
      o.x += (o.tx - o.x) * blend;
      o.z += (o.tz - o.z) * blend;
      o.yaw +=
        Math.atan2(Math.sin(o.ty - o.yaw), Math.cos(o.ty - o.yaw)) * blend;
    }
  if (enemy) {
    enemy.x += (enemy.tx - enemy.x) * blend;
    enemy.z += (enemy.tz - enemy.z) * blend;
  }
  const fps = stage.draw(me, team, enemy, a, real, now * 0.001, pitch);
  if (now - hudAt < 80) return;
  hudAt = now;
  const close = enemy && !enemy.sleep ? distance(me, enemy) : 99;
  const target = enemy?.target === me.id && !enemy.sleep;
  if (close < 10 && now - beatAt > 330 + close * 56) {
    beatAt = now;
    tone(69, 24, 0.28, 0.16);
    tone(
      213,
      87,
      0.5,
      0.039,
      Math.max(
        -1,
        Math.min(1, ((enemy.x - x) * C + (enemy.z - z) * S) / close || 0),
      ),
    );
  }
  $("hud").classList.toggle("danger", close < 6 || target);
  const seconds = Math.max(
    0,
    Math.ceil(((a.expires || a.rotation) - Date.now() - offset) / 1000),
  );
  text(
    $("alarm"),
    me.down
      ? "Fallen · ask a teammate to revive you"
      : four
        ? a.expires
          ? "Keep all anchors occupied · " + seconds + "s"
          : seconds < 10
            ? "Worlds shifting · " + seconds + "s"
            : ""
        : target
          ? "She hears you · Q to flash"
          : close < 6
            ? "She is close"
            : "",
  );
  const ts = targets(a),
    i = nearest(me, ts);
  const save =
    !four &&
    Array.from(team.values()).some(
      (o) =>
        o.down &&
        distance(me, o) < 2.4 &&
        roomAt(o, a.site) === roomAt(me, a.site),
    );
  text(
    $("prompt"),
    me.down
      ? ""
      : save
        ? "E　·　Revive"
        : i !== -1
          ? "E　·　" + ts[i].label
          : !document.pointerLockElement && !drag
            ? "Click to look　·　Esc frees mouse"
            : "",
  );
  const here = four ? null : zoneAt(me, a.site);
  text(
    $("stats"),
    (fps ? fps + " FPS　/　" : "") +
      (four
        ? roles[me.role] + "　·　" + seconds + "s"
        : (here?.rise ? "Stairs" : (site.rooms || names)[roomAt(me, a.site)]) +
          "　·　Lamp " +
          me.battery +
          "%"),
  );
  $("feed").hidden = now - chatAt > 17000 && $("line").hidden;
  if ($("atlas").hidden) map($("radar"), a, me, team, enemy, false);
  if (!$("atlas").hidden) map($("map"), a, me, team, enemy, true);
}
initial();
requestAnimationFrame(frame);

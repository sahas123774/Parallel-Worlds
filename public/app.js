import {
  turn,
  realms,
  past,
  present,
  chapters,
  station,
  targets,
  constrain,
  lanes,
} from "./story.js";
const $ = (id) => document.getElementById(id),
  menu = $("menu"),
  socket = io(),
  ls = localStorage;
const safe = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const num = (n) => String(n).padStart(2, "0"),
  opt = (v, label, cur) =>
    '<option value="' +
    v +
    '" ' +
    (cur == v ? "selected" : "") +
    ">" +
    safe(label) +
    "</option>";
let world,
  loading,
  data,
  a,
  s,
  p,
  partner,
  notimer,
  view = "home",
  pinList = [],
  locked = false,
  epoch = 0,
  quality = ls.riftQuality || "Auto",
  sound = ls.riftSound !== "off",
  torch = false,
  yaw = 0,
  pitch = 0.13,
  drag = false,
  keys = new Set(),
  last = 0,
  sent = 0,
  chatTime = 0,
  stepTime = 0,
  frames = 0,
  ft = 0,
  fps = 0,
  context;
const invite = new URLSearchParams(location.search).get("room") || "";
function note(msg) {
  $("note").textContent = msg;
  clearTimeout(notimer);
  notimer = setTimeout(() => ($("note").textContent = ""), 3400);
}
function fx(from, to, len = 0.18, volume = 0.05, type = "sine") {
  if (!sound || !context) return;
  const o = context.createOscillator(),
    g = context.createGain(),
    t = context.currentTime;
  o.type = type;
  o.frequency.value = from;
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.value = volume;
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(context.destination);
  o.start();
  o.stop(t + len);
}
let wind;
const bed = new Audio("/atm.mp3"),
  growl = new Audio("/roar.mp3");
bed.loop = true;
bed.volume = 0.44;
growl.volume = 0.65;
let questBottom = 300;
new ResizeObserver(() => {
  questBottom = $("quest").getBoundingClientRect().bottom;
}).observe($("quest"));
let clock = 0,
  lastBeat = 0,
  underAttack = false;
function roar() {
  if (!sound || view !== "play") return;
  growl.currentTime = 0;
  growl.play().catch(() => {});
}
function hiss(freq, duration, volume, pan = 0) {
  if (!context || !sound) return;
  const t = context.currentTime,
    b = context.createBuffer(
      1,
      Math.ceil(duration * context.sampleRate),
      context.sampleRate,
    );
  const z = b.getChannelData(0);
  for (let i = 0; i < z.length; i++) z[i] = Math.random() * 2 - 1;
  const src = context.createBufferSource(),
    g = context.createGain(),
    filter = context.createBiquadFilter(),
    side = context.createStereoPanner();
  src.buffer = b;
  side.pan.value = pan;
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.frequency.exponentialRampToValueAtTime(freq * 0.18, t + duration);
  g.gain.value = volume;
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter).connect(side).connect(g).connect(context.destination);
  src.start();
}
function ambience() {
  if (view === "play" && sound) bed.play().catch(() => {});
  else {
    bed.pause();
    growl.pause();
  }

  if (!context) return;
  if (!wind) {
    const buf = context.createBuffer(
        1,
        context.sampleRate * 4,
        context.sampleRate,
      ),
      air = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < air.length; i++) {
      v = v * 0.976 + (Math.random() - 0.5) * 0.18;
      air[i] = v;
    }
    const src = context.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = context.createBiquadFilter();
    filter.frequency.value = 470;
    wind = context.createGain();
    wind.gain.value = 0;
    src.connect(filter).connect(wind).connect(context.destination);
    src.start();
  }
  wind.gain.setTargetAtTime(
    view === "play" && sound ? 0.067 : 0,
    context.currentTime,
    0.35,
  );
}
function initAudio() {
  try {
    context ??= new AudioContext();
    context.resume();
  } catch {}
}
function prepare() {
  if (!loading)
    loading = import("./world.js")
      .then((m) => {
        world = m.createWorld($("world"));
      })
      .catch((err) => {
        console.error(err);
        note(
          "WebGL 2 could not start. Enable hardware acceleration and refresh.",
        );
        throw err;
      });
  return loading;
}
function screen(name, body, front = false) {
  view = name;
  ambience();
  keys.clear();
  document.exitPointerLock?.();
  $("game").hidden = true;
  menu.className = front ? "" : "panel";
  menu.innerHTML =
    '<header><div class="mark"><i class="seal"></i> The Hollow Choir</div><a href="/" class="homeLink">All modes</a></header><main class="' +
    (front ? "front" : "") +
    '">' +
    body +
    "</main>" +
    (front
      ? "<footer><span>Two players　 /　 Online co-op</span><span>Wild　 •　 Inferno　 •　 Frost　 •　 Nexus</span></footer>"
      : "");
  if ($("back"))
    $("back").onclick = () => {
      if (data) socket.emit("leave");
      data = null;
      a = null;
      home();
    };
}
const back =
  '<button class="flat" id="back" type="button">←　Main menu</button>';
function home() {
  screen(
    "home",
    '<h1>PARALLEL<br><span>WORLDS</span></h1><p class="subtitle">Four worlds. Two survivors. One thing listening.</p><div class="actions"><button class="primary" id="new">Create room <b>→</b></button><button id="join">Join room <b>＋</b></button><div class="row"><button id="how" class="flat">How to play</button><button class="flat" id="settings">Settings</button></div></div>',
    true,
  );
  $("new").onclick = () => form(false);
  $("join").onclick = () => form(true);
  $("how").onclick = () =>
    screen(
      "help",
      '<small>Field notes</small><h2>The Hollow Choir</h2><p>Each lock uses all three digits at least once. P1 means the first digit. Exact matches count only digits in the right position. Share clues with Enter.</p><p>Take turns. Walk to a numbered altar and press E in the requested world. R switches worlds. When hunted, shift before the countdown ends. Three hits reset the lock.</p><p>Warden controls Wild and Inferno. Seeker controls Frost and Nexus, crosses the restored path and seals the tower.</p><p class="rule">WASD · Move　 Shift · Run　 Space · Jump<br>E · Interact　 Q · Hold to see your partner<br>F · Light　 Enter · Chat　 Esc · Free mouse<br>Click the scene to look around, or drag to turn.<br>Tab · Options and leave room</p>' +
        back,
    );
  $("settings").onclick = () => {
    screen(
      "settings",
      "<small>Preferences</small><h2>Settings</h2>" + options() + back,
    );
    bindOptions();
  };
}
function options() {
  return (
    '<label><small>Graphics</small><select id="quality">' +
    ["Auto", "High", "Lite"].map((q) => opt(q, q, quality)).join("") +
    '</select></label><p>Auto adjusts 3D resolution during play. Lite reduces resolution and disables shadows.</p><button id="sound" class="full">Sound effects · ' +
    (sound ? "On" : "Off") +
    "</button>"
  );
}
function bindOptions() {
  $("quality").onchange = (e) => {
    ls.riftQuality = quality = e.target.value;
    if (data?.state && data.other) world?.set(data, quality);
  };
  $("sound").onclick = () => {
    sound = !sound;
    ls.riftSound = sound ? "on" : "off";
    $("sound").textContent = "Sound effects · " + (sound ? "On" : "Off");
    fx(550, 260);
  };
}
function form(join) {
  screen(
    "form",
    "<small>Private session　 /　 2 players</small><h2>" +
      (join ? "Join room" : "Create room") +
      '</h2><form><label><small>Your name</small><input id="name" required maxlength="18" placeholder="Traveler" value="' +
      safe(ls.riftName || "") +
      '"></label><div class="row"><label><small>Traveler</small><select id="body">' +
      opt("M", "Man", ls.riftBody) +
      opt("F", "Woman", ls.riftBody) +
      "</select></label>" +
      (join
        ? '<label><small>Room code</small><input id="code" minlength="6" maxlength="6" required value="' +
          safe(invite) +
          '"></label>'
        : '<label><small>Role</small><select id="role">' +
          opt(past, "Warden · Wild / Inferno", ls.riftRole) +
          opt(present, "Seeker · Frost / Nexus", ls.riftRole) +
          "</select></label>") +
      "</div>" +
      (join
        ? "<p>Your partner has chosen the other role.</p>"
        : '<label><small>Chapter · select or resume</small><select id="level">' +
          chapters
            .map((c, i) =>
              opt(i, num(i + 1) + "　" + c.title, ls.riftChapter || 0),
            )
            .join("") +
          "</select></label>") +
      '<button class="primary">' +
      (join ? "Join room" : "Open lobby") +
      "　→</button></form>" +
      back,
  );
  menu.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (!socket.connected)
      return note("Connecting to the server. Try again shortly.");
    initAudio();
    if (sound) {
      bed
        .play()
        .then(() => {
          if (view !== "play") bed.pause();
        })
        .catch(() => {});
    }
    prepare();
    $("messages").replaceChildren();
    ls.riftName = $("name").value;
    ls.riftBody = $("body").value;
    if (!join) ls.riftRole = $("role").value;
    socket.emit("room", {
      name: ls.riftName,
      body: ls.riftBody,
      role: ls.riftRole,
      level: +($("level")?.value || 0),
      code: $("code")?.value.trim().toUpperCase() || "",
    });
  };
}
function lobby() {
  const { you, other, code, level } = data,
    c = chapters[level];
  screen(
    "lobby",
    "<small>Chapter " +
      num(level + 1) +
      " / 20</small><h2>" +
      c.title +
      "</h2><p>" +
      c.line +
      '</p><div class="row rule"><div class="code">' +
      code +
      '</div><button id="copy">Copy invite</button></div><div class="rule"><strong>' +
      safe(you.name) +
      "</strong> · " +
      you.role +
      "　(you)<br>" +
      (other
        ? safe(other.name) + " · " + other.role
        : "Waiting for your partner…") +
      "</div>" +
      (you.host
        ? '<button id="start" class="primary full" ' +
          (!other ? "disabled" : "") +
          ">Begin chapter　→</button>"
        : "<p>Waiting for the host to begin.</p>") +
      back,
  );
  $("copy").onclick = async () => {
    const link = location.origin + "/?room=" + code;
    try {
      await navigator.clipboard.writeText(link);
      note("Invite link copied");
    } catch {
      window.prompt("Share this invite link", link);
    }
  };
  if ($("start")) $("start").onclick = () => socket.emit("start");
}
function ending() {
  const last = a.level === 19;
  ls.riftChapter = last ? 0 : a.level + 1;
  screen(
    "ending",
    "<small>Chapter " +
      num(a.level + 1) +
      " complete</small><h2>" +
      (last ? "The silence" : "Rift sealed") +
      "</h2><p>" +
      (last
        ? "The four skies collapse into one. You count two shadows on the road home. Behind you, a third set of footsteps starts again."
        : "Next　·　" + chapters[a.level + 1].title) +
      "</p>" +
      (last
        ? ""
        : data.you.host
          ? '<button class="primary full" id="next">Next chapter　→</button><button class="full" id="swap">Swap roles and continue</button>'
          : "<p>Waiting for the host to continue.</p>") +
      back,
  );
  if ($("next")) {
    $("next").onclick = () => socket.emit("next", false);
    $("swap").onclick = () => socket.emit("next", true);
  }
}
function pause() {
  screen(
    "pause",
    "<small>Room " +
      data.code +
      " · Online play continues</small><h2>Options</h2>" +
      options() +
      '<button class="primary full" id="resume">Resume</button>' +
      back,
  );
  bindOptions();
  $("resume").onclick = play;
}
function play() {
  view = "play";
  ambience();
  menu.innerHTML = "";
  $("game").hidden = false;
  $("say").hidden = true;
  refresh();
}
function refresh() {
  const w = data.you.role === past,
    realm = data.you.realm,
    need = turn(a);
  const mine = w === need < 2,
    hold = s.type === "hold",
    wait = hold && !a.held;
  const phase = a.complete
    ? w
      ? "The Seeker must enter the tower."
      : "Reach the clock tower and press E."
    : a.open
      ? w
        ? hold
          ? "Stand on the marked seal until the Seeker crosses."
          : "Path restored. Guide the Seeker across."
        : wait
          ? "Wait for the Warden on the seal."
          : s.form === "dig" && a.used
            ? "Cross through the arch."
            : s.goal + "."
      : mine
        ? realm === need
          ? "Your turn · E at the correct altar"
          : "Your turn · R to enter " + realms[need]
        : "Partner’s turn · " + realms[need];
  $("quest").innerHTML =
    "<small>" +
    num(a.level + 1) +
    " / 20　·　Lock " +
    (a.i + 1) +
    " / " +
    chapters[a.level].types.length +
    "</small><h3>" +
    chapters[a.level].title +
    "</h3>" +
    (!a.open
      ? '<div class="digits">' +
        Array.from(
          { length: a.size },
          (_, j) =>
            '<b class="' +
            (j === a.input.length ? "next" : "") +
            '">' +
            (a.input[j] || "·") +
            "</b>",
        ).join("") +
        '</div><p>Use 1, 2 and 3 at least once each. P1 = first slot. Share clues with Enter.</p><div class="lines">' +
        data.clues.map(safe).join("<br>") +
        "</div>" +
        (a.hint ? "<p>" + a.hint + "</p>" : "")
      : "") +
    "<em>" +
    phase +
    "</em>";
  $("era").innerHTML =
    safe(data.you.role) +
    "<b>" +
    realms[realm] +
    "</b>R → " +
    realms[realm ^ 1] +
    "<br><span>" +
    safe(data.other.name) +
    " · " +
    realms[data.other.realm] +
    "</span><br>Scars " +
    a.scar +
    ' / 3<div id="fps"></div>';
  $("guide").textContent =
    "WASD Move　 Shift Run　 E Use　 R Shift world　 Q Echo　 F Light　 Enter Chat　 Tab Options";
  pinList = targets(s, a, data.you.role);
  if (!w && a.open && !a.complete && !pinList.length)
    pinList = [{ x: lanes[a.lane], d: s.d + 6.1, label: "Cross here", id: -1 }];
  if (w && a.open && !a.complete && hold)
    pinList = [{ ...s.spots[a.lane], label: "Hold position", id: -1 }];
  $("pins").innerHTML = pinList
    .map(() => '<div class="pin"><span></span></div>')
    .join("");
}
socket.on("state", async (packet) => {
  const prev = a,
    previousRealm = data?.you.realm;
  clock = packet.clock - Date.now();
  data = packet;
  a = packet.state;
  if (!a) return lobby();
  if (a.ending) return ending();
  await prepare();
  if (data !== packet) return;
  s = station(a.level, a.i);
  ls.riftChapter = a.level;
  const reset = !prev || prev.epoch !== a.epoch || !p || epoch !== a.epoch;
  if (!reset && previousRealm !== data.you.realm) {
    hiss(3300, 1, 0.22);
    fx(115, 42, 0.7, 0.11, "triangle");
  }
  if (a.hunt && !prev?.hunt) {
    roar();
    hiss(750, 1.8, 0.25, a.hunt.role === data.you.role ? -0.6 : 0.6);
  }
  if (a.scar > prev?.scar || (reset && a.death)) {
    roar();
    note(
      reset
        ? "Three scars. The lock has changed."
        : "Caught. Your sequence was erased.",
    );
  }
  if (a.input.length > prev?.input.length)
    fx(170 + 60 * a.input.at(-1), 98, 0.5, 0.12, "triangle");
  if (a.open && !prev?.open) {
    hiss(1350, 1.6, 0.36);
    fx(80, 28, 1.7, 0.14);
  }
  if (prev?.held && !a.held && !reset) {
    p.d = data.you.d;
    p.x = data.you.x;
  }

  if (reset) {
    frames = 0;
    ft = performance.now();
    epoch = a.epoch;
    yaw = 0;
    pitch = 0.13;
    partner = null;
    keys.clear();
    sent = 0;
    p = { x: data.you.x, d: data.you.d, y: 0, a: 0, vy: 0, speed: 0 };
    last = performance.now();
  }
  if (prev?.open && !a.open && !reset) {
    p.x = data.you.x;
    p.d = data.you.d;
    note("Seal released. Return to the marker.");
  }
  if (prev && !prev.open && a.open && data.you.role === present)
    note(
      s.form === "tree"
        ? "The roots awaken. Approach the trunk."
        : s.form === "water"
          ? "The waters are receding."
          : "The crossing has opened.",
    );
  if ((!prev?.open && a.open) || reset) {
    $("pulse").className = "";
    void $("pulse").offsetWidth;
    $("pulse").className = "flash";
    fx(120, 660, 1, 0.09);
  }
  if (!prev?.used && a.used && s.form === "tree" && data.you.role === present) {
    p.climbing = true;
    p.climbTime = 0;
    p.x = lanes[a.lane];
    p.d = s.d - 1.5;
  }
  world.set(data, quality);
  if (view === "pause") return;
  if (view !== "play") play();
  else refresh();
});
socket.on("note", note);
socket.on("sync", (q) => {
  if (q.epoch === epoch && p) {
    p.x = q.x;
    p.d = q.d;
  }
});
socket.on("echo", (q) => {
  if (q.epoch === epoch) partner = q;
});
socket.on("disconnect", () => {
  a = data = null;
  home();
  note("Connection lost. Rejoin the room when connected.");
});
socket.on("chat", (m) => {
  const line = document.createElement("div"),
    name = document.createElement("b");
  name.textContent = m.name + "　";
  line.append(name, document.createTextNode(m.text));
  $("messages").append(line);
  if ($("messages").childElementCount > 4) $("messages").firstChild.remove();
  chatTime = performance.now();
  fx(470, 680);
});
function nearest() {
  return pinList
    .filter((o) => o.id >= 0 && Math.hypot(p.x - o.x, p.d - o.d) < 2.38)
    .sort(
      (x, y) =>
        Math.hypot(p.x - x.x, p.d - x.d) - Math.hypot(p.x - y.x, p.d - y.d),
    )[0];
}
function move() {
  socket.emit("move", { x: p.x, d: p.d, y: p.y, a: p.a, epoch });
}
window.onkeydown = (e) => {
  if (view === "pause" && e.code === "Tab") {
    e.preventDefault();
    play();
    return;
  }
  if (view !== "play") return;
  if (!$("say").hidden) {
    if (["Enter", "Escape"].includes(e.key)) {
      if (e.key === "Enter") socket.emit("chat", $("say").value);
      $("say").value = "";
      $("say").hidden = true;
      $("say").blur();
    }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (["Tab", "Space", "Enter"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Enter") {
    keys.clear();
    document.exitPointerLock?.();
    $("say").hidden = false;
    $("say").focus();
    return;
  }
  if (e.code === "Tab") {
    pause();
    return;
  }
  if (e.code === "KeyR") socket.emit("shift", epoch);
  if (e.code === "KeyF") {
    torch = !torch;
    hiss(5300, 0.08, 0.18);
  }
  if (e.code === "Space" && p.y <= 0 && !p.climbing) {
    p.vy = 5.6;
    fx(120, 40);
  }
  if (e.code === "KeyE" && !p.climbing) {
    const o = nearest();
    if (o) {
      move();
      socket.emit("act", o.id, epoch);
      fx(460, 220);
    }
  }
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  drag = false;
};
$("game").onmousedown = (e) => {
  if (e.target === $("say")) return;
  drag = true;
  initAudio();
  try {
    $("game")
      .requestPointerLock?.()
      ?.catch(() => {});
  } catch {}
};
window.onmouseup = () => (drag = false);
document.onpointerlockchange = () => (locked = !!document.pointerLockElement);
window.onmousemove = (e) => {
  if (view === "play" && (locked || drag)) {
    yaw -= e.movementX * 0.0027;
    pitch = Math.max(-0.18, Math.min(0.81, pitch + e.movementY * 0.0022));
  }
};
const down = (k) => +keys.has(k);
function frame(now) {
  requestAnimationFrame(frame);
  if (view !== "play" || !p || !a) return;
  const realDt = Math.max(0, (now - last) / 1000),
    dt = Math.min(0.1, realDt);
  last = now;
  if (keys.has("ArrowLeft")) yaw += dt * 2;
  if (keys.has("ArrowRight")) yaw -= dt * 2;
  const side = down("KeyD") - down("KeyA"),
    fwd = down("KeyW") - down("KeyS"),
    mag = Math.hypot(side, fwd);
  const speed =
    (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 7 : 4.25) /
    Math.max(1, mag);
  const x = p.x,
    d = p.d;
  if (p.climbing) {
    const u = Math.min(1, (p.climbTime += dt) / 2.4);
    p.d = s.d - 1.5 + Math.max(0, u - 0.34) * 8.7;
    p.y = 4.16 * Math.min(1, u / 0.39, (1 - u) / 0.28);
    p.a = 0;
    p.vy = 0;
    if (u >= 1) p.climbing = false;
  } else {
    p.x += (side * Math.cos(yaw) - fwd * Math.sin(yaw)) * speed * dt;
    p.d += (fwd * Math.cos(yaw) + side * Math.sin(yaw)) * speed * dt;
    if (mag) {
      const dir = yaw - Math.atan2(side, fwd) - p.a;
      p.a +=
        Math.atan2(Math.sin(dir), Math.cos(dir)) * (1 - Math.exp(-dt * 16));
    }
    p.vy -= 15 * dt;
    p.y = Math.max(0, p.y + p.vy * dt);
    if (!p.y) p.vy = 0;
    constrain(p, s, a, data.you.role, d);
  }
  p.speed = Math.hypot(x - p.x, d - p.d) / Math.max(0.001, dt);
  if (now - sent > 49) {
    move();
    sent = now;
  }
  if (p.speed > 1 && !p.y && now - stepTime > (p.speed > 5 ? 292 : 401)) {
    stepTime = now;
    hiss([580, 790, 2800, 1700][data.you.realm], 0.22, 0.12);
    fx(100, 32, 0.1, 0.028, "triangle");
  }
  const attack = a.hunt?.role === data.you.role,
    remaining = a.hunt
      ? Math.max(0, (a.hunt.until - Date.now() - clock) / 1000)
      : 0;
  const warn = a.hunt
    ? attack
      ? "IT SEES YOU　·　PRESS R　 " + remaining.toFixed(1)
      : "YOUR PARTNER IS HUNTED"
    : "";
  if ($("warning").textContent !== warn) $("warning").textContent = warn;
  $("game").classList.toggle("hunted", attack);
  if (attack && now - lastBeat > 320 + remaining * 63) {
    lastBeat = now;
    fx(84, 33, 0.26, 0.19, "triangle");
    setTimeout(() => fx(62, 35, 0.19, 0.12), 125);
    hiss(630, 0.46, 0.11, Math.sin(now * 0.002));
  }
  world.draw(
    p,
    partner,
    dt,
    now * 0.001,
    yaw,
    pitch,
    keys.has("KeyQ"),
    torch,
    realDt,
    attack ? Math.max(0.05, 1 - remaining / 9) : 0,
  );
  pinList.forEach((o, i) => {
    const v = world.project(o.x, o.id < 0 ? 1.25 : 1.69, o.d),
      el = $("pins").children[i],
      dist = Math.hypot(o.x - p.x, o.d - p.d);
    el.style.left =
      Math.max(88, Math.min(innerWidth - 88, v.behind ? innerWidth / 2 : v.x)) +
      "px";
    el.style.top =
      Math.max(
        75,
        Math.min(innerHeight * 0.76, v.behind ? innerHeight * 0.74 : v.y),
      ) + "px";
    if (
      !v.behind &&
      v.x < Math.min(315, innerWidth * 0.27) + innerWidth * 0.02 + 56 &&
      v.y < questBottom + 50
    )
      el.style.top = questBottom + 54 + "px";
    if (v.behind && pinList.length > 1) el.style.left = 20 + 30 * i + "%";
    const label =
      (v.behind ? "↶ Turn around · " : "") +
      o.label +
      "　" +
      Math.round(dist) +
      "m";
    if (el.firstChild.textContent !== label) el.firstChild.textContent = label;
  });
  const o = nearest(),
    msg = p.climbing
      ? "Climbing the hollow tree"
      : o
        ? "E　·　" + (o.id < 3 ? "Strike / " : "") + o.label
        : !locked && !drag && p.speed < 0.1
          ? "Click to look around　·　Esc releases mouse"
          : "";
  if ($("prompt").textContent !== msg) $("prompt").textContent = msg;
  $("messages").hidden = now - chatTime > 14000 && $("say").hidden;
  frames++;
  if (now - ft > 1000) {
    fps = Math.round((1000 * frames) / (now - ft));
    frames = 0;
    ft = now;
    $("fps").textContent = fps + " FPS";
  }
}
if (invite) form(true);
else home();
requestAnimationFrame(frame);

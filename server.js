import { setup } from "./modes.js";
import express from "express";
import { createServer } from "node:http";
import { randomInt } from "node:crypto";
import { Server } from "socket.io";
import { begin, act, advance, danger, shift } from "./engine.js";
import { chapters, past, present } from "./public/story.js";
const app = express(),
  http = createServer(app),
  io = new Server(http, { maxHttpBufferSize: 4096 });
setup(io);
app.use(express.static("public"));
app.use("/three", express.static("node_modules/three/build"));
app.get("/health", (_, res) => res.send("OK"));
const rooms = new Map();
function code() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let id;
  do {
    id = Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join(
      "",
    );
  } while (rooms.has(id));
  return id;
}
const profile = (p) => ({
  name: p.name,
  role: p.role,
  realm: p.realm,
  body: p.body,
  host: p.host,
  x: p.x,
  d: p.d,
});
function sync(r) {
  for (const p of r.players)
    p.socket.emit("state", {
      code: r.code,
      level: r.level,
      you: profile(p),
      other: profileOrNull(r.players.find((o) => o !== p)),
      state: r.state,
      clock: Date.now(),
      clues: r.state
        ? r.puzzle.halves[p.role === past ? 0 : 1].map((c) => c.line)
        : [],
    });
}
function profileOrNull(p) {
  return p ? profile(p) : null;
}
io.on("connection", (socket) => {
  let r,
    p,
    windowStart = 0,
    n = 0;
  socket.use((_, next) => {
    if (Date.now() - windowStart > 1000) {
      n = 0;
      windowStart = Date.now();
    }
    if (++n < 90) next();
  });
  const note = (m) => socket.emit("note", m);
  socket.on("room", (data) => {
    if (r || !data) return;
    let id = String(data.code || "")
      .trim()
      .toUpperCase();
    if (id) {
      const existing = rooms.get(id);
      if (!existing) return note("Room not found. Check the code.");
      if (existing.players.length === 2) return note("Both roles are taken.");
      r = existing;
    } else {
      if (rooms.size >= 500) return note("Server busy. Try later.");
      id = code();
      r = {
        code: id,
        level: chapters[data.level]?.id ?? 0,
        players: [],
        state: null,
      };
      rooms.set(id, r);
    }
    const host = !r.players.length;
    const role = host
      ? data.role === past
        ? past
        : present
      : r.players[0].role === past
        ? present
        : past;
    p = {
      host,
      role,
      socket,
      name:
        String(data.name || "")
          .trim()
          .slice(0, 18) || "Traveler",
      body: data.body === "F" ? "F" : "M",
    };
    r.players.push(p);
    socket.join(id);
    sync(r);
  });
  socket.on("start", () => {
    if (!p?.host || r.players.length !== 2 || r.state) return;
    begin(r);
    sync(r);
  });
  socket.on("next", (swap) => {
    if (!p?.host || !r.state?.ending || r.players.length !== 2) return;
    if (r.level >= chapters.length - 1) return;
    if (swap === true)
      for (const o of r.players) o.role = o.role === past ? present : past;
    r.level++;
    begin(r);
    sync(r);
  });
  socket.on("move", (pos) => {
    if (!r?.state || r.players.length !== 2 || pos?.epoch !== r.state.epoch)
      return;
    const res = advance(r, p, pos);
    if (res === "sync")
      socket.emit("sync", { x: p.x, d: p.d, epoch: r.state.epoch });
    if (res === "change") sync(r);
    else
      socket.to(r.code).volatile.emit("echo", {
        x: p.x,
        d: p.d,
        y: p.y,
        a: p.a,
        epoch: r.state.epoch,
      });
  });
  socket.on("shift", (epoch) => {
    if (
      !r?.state ||
      r.state.epoch !== epoch ||
      r.state.ending ||
      Date.now() - p.lastShift < 280
    )
      return;
    p.lastShift = Date.now();
    shift(r, p, p.lastShift);
    sync(r);
  });
  socket.on("act", (id, epoch) => {
    if (!r?.state || r.players.length !== 2 || r.state.epoch !== epoch) return;
    const msg = act(r, p, id);
    if (msg) note(msg);
    sync(r);
  });
  socket.on("chat", (m) => {
    if (
      !r ||
      typeof m !== "string" ||
      !m.trim() ||
      Date.now() - (p.sent || 0) < 400
    )
      return;
    p.sent = Date.now();
    io.to(r.code).emit("chat", { name: p.name, text: m.trim().slice(0, 150) });
  });
  function leave() {
    if (!r) return;
    socket.leave(r.code);
    r.players = r.players.filter((o) => o !== p);
    if (!r.players.length) rooms.delete(r.code);
    else {
      const o = r.players[0];
      o.host = true;
      r.state = null;
      sync(r);
      o.socket.emit(
        "note",
        "Partner left. Invite them back to restart this chapter.",
      );
    }
    r = null;
    p = null;
  }
  socket.on("leave", leave);
  socket.on("disconnect", leave);
});
setInterval(() => {
  for (const r of rooms.values()) if (danger(r, Date.now())) sync(r);
}, 150).unref();
http.listen(process.env.PORT || 3000, () =>
  console.log("Parallel Worlds ready on port " + http.address().port),
);

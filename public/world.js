import * as T from "/three/three.module.js";
import { past, chapters, lanes, station, point } from "./story.js";
import { traveler } from "./traveler.js";
const tau = Math.PI * 2,
  clamp = T.MathUtils.clamp;
function add(g, o, x = 0, y = 0, z = 0) {
  g.add(o);
  o.position.set(x, y, z);
  return o;
}
const group = (g, ...p) => add(g, new T.Group(), ...p);
const cache = new Map(),
  loader = new T.TextureLoader();
function material(c) {
  if (c.isMaterial) return c;
  if (!cache.has(c))
    cache.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.92 }));
  return cache.get(c);
}
function tex(file, color, u = 1, v = 1) {
  const map = loader.load("/" + file + ".jpg");
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(u, v);
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({ color, map });
}
const wall = tex("stone_wall_02", 0xbfbcb2, 2, 2),
  wood = tex("wood_planks", 0xc89a73, 1, 2),
  stone = tex("mossy_rock", 0xc9c9bd),
  soil = tex("forest_floor", 0xb6a58b, 7, 5),
  path = tex("rocky_terrain_02", 0xb1a490, 2, 5),
  snow = tex("rocky_terrain_02", 0xffffff, 5, 4);
const boxGeo = new T.BoxGeometry(),
  cylGeo = new T.CylinderGeometry(1, 1, 1, 12),
  coneGeo = new T.ConeGeometry(1, 1, 8),
  ballGeo = new T.IcosahedronGeometry(1, 1),
  planeGeo = new T.PlaneGeometry();
const gold = new T.MeshBasicMaterial({ color: 0xffd58a }),
  blue = new T.MeshBasicMaterial({ color: 0x8ae8ff }),
  dark = 0x1b2326;
function mesh(g, geo, c, x, y, z, w, h, d) {
  const m = add(g, new T.Mesh(geo, material(c)), x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const box = (g, ...p) => mesh(g, boxGeo, ...p),
  cyl = (g, c, x, y, z, w, h) => mesh(g, cylGeo, c, x, y, z, w, h, w),
  ball = (g, ...p) => mesh(g, ballGeo, ...p),
  cone = (g, c, x, y, z, w, h) => mesh(g, coneGeo, c, x, y, z, w, h, w);
function plane(g, c, x, y, z, w, h) {
  const o = mesh(g, planeGeo, c, x, y, z, w, h, 1);
  o.rotation.x = -Math.PI / 2;
  o.castShadow = false;
  return o;
}
function canvasMap(fn, n = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  fn(c.getContext("2d"), n);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const haze = canvasMap((c, n) => {
  const f = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  f.addColorStop(0, "white");
  f.addColorStop(0.18, "#ffffff70");
  f.addColorStop(1, "#ffffff00");
  c.fillStyle = f;
  c.fillRect(0, 0, n, n);
}, 64);
const contact = new T.MeshBasicMaterial({
  map: haze,
  transparent: true,
  depthWrite: false,
  color: 0x030301,
  opacity: 0.95,
});
const cover = canvasMap((ctx, n) => {
  const rnd = seeded(834);
  for (let i = 0; i < 100; i++) {
    const x = rnd() * n,
      h = (0.15 + rnd() * 0.82) * n;
    ctx.fillStyle = ["#adb05c", "#797744", "#687038", "#af9151"][i % 4];
    ctx.beginPath();
    ctx.moveTo(x - 4, n);
    ctx.lineTo(x + (rnd() - 0.5) * 104, n - h);
    ctx.lineTo(x + 6, n);
    ctx.fill();
  }
});
const grass = foliage(cover, 0xeeeecc);
const skyMap = loader.load("/dawn.jpg");
skyMap.colorSpace = T.SRGBColorSpace;
function glow(g, x, y, z, size, col = 0xffb851) {
  const m = add(
    g,
    new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        transparent: true,
        color: col,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    x,
    y,
    z,
  );
  m.scale.setScalar(size);
  return m;
}
function seeded(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const leaves = canvasMap((ctx, n) => {
  const rand = seeded(654);
  ctx.fillStyle = "white";
  for (let i = 0; i < 180; i++) {
    const a = rand() * tau,
      r = Math.sqrt(rand()) * 0.41 * n;
    ctx.beginPath();
    ctx.ellipse(
      n * 0.5 + Math.cos(a) * r,
      n * 0.5 + Math.sin(a) * r,
      5 + rand() * 16,
      6 + rand() * 12,
      a,
      0,
      tau,
    );
    ctx.fill();
  }
});
const needle = canvasMap((c, n) => {
  const rand = seeded(105);
  c.strokeStyle = "white";
  function branch(x, y, len, a, level) {
    const X = x + len * Math.cos(a),
      Y = y + len * Math.sin(a);
    c.lineWidth = level * 1.3 + 0.75;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
    if (level)
      for (let i = 0; i < 8; i++) {
        const f = i / 8;
        branch(
          x + (X - x) * f,
          y + (Y - y) * f,
          len * (0.26 + rand() * 0.24),
          a + (i % 2 ? 1 : -1) * (0.47 + rand() * 0.38),
          level - 1,
        );
      }
  }
  for (let i = 0; i < 26; i++) {
    const y = i * 8 + 15;
    for (let j of [-1, 1])
      branch(
        128,
        y,
        (12 + y * 0.36) * (0.76 + rand() * 0.24),
        j > 0 ? 0.37 : Math.PI - 0.37,
        3,
      );
  }
});
function foliage(map, c) {
  return new T.MeshLambertMaterial({
    map,
    color: c,
    alphaTest: 0.39,
    side: T.DoubleSide,
  });
}
const pine = [0x354f32, 0x162e28, 0x62713b, 0x90a5ae].map((c) =>
    foliage(needle, c),
  ),
  crowns = [0xa46120, 0xc99746, 0x465b34, 0x596d46].map((c) =>
    foliage(leaves, c),
  );
function tree(g, x, z, h, rnd, fall = false, white = false) {
  cyl(g, wood, x, h * 0.36, z, h * 0.019, h * 0.74);
  if (!fall) {
    const c = pine[white ? 3 : Math.floor(rnd() * 3)];
    for (let i = 0; i < 3; i++)
      mesh(g, planeGeo, c, x, h * 0.54, z, h * 0.61, h, 1).rotation.y =
        i * 1.047;
  } else {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        l = h * (0.24 + rnd() * 0.15);
      const b = cyl(
        g,
        wood,
        x + Math.cos(a) * l * 0.31,
        h * 0.59,
        z + Math.sin(a) * l * 0.31,
        h * 0.011,
        l,
      );
      b.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(Math.cos(a), 1.2, Math.sin(a)).normalize(),
      );
      for (let j = 0; j < 3; j++)
        mesh(
          g,
          planeGeo,
          crowns[Math.floor(rnd() * 2)],
          x + Math.cos(a) * l * 0.64,
          h * (0.68 + rnd() * 0.18),
          z + Math.sin(a) * l * 0.64,
          h * 0.47,
          h * 0.44,
          1,
        ).rotation.y = j * 1.047;
    }
  }
}
function batch(g) {
  const sets = new Map();
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert();
  g.traverse((m) => {
    if (!m.isMesh) return;
    const k = m.material.uuid + m.geometry.uuid;
    if (!sets.has(k)) sets.set(k, []);
    sets.get(k).push(m);
  });
  g.clear();
  for (const a of sets.values()) {
    const m = new T.InstancedMesh(a[0].geometry, a[0].material, a.length);
    m.castShadow = a[0].castShadow;
    m.receiveShadow = true;
    a.forEach((o, i) =>
      m.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)),
    );
    g.add(m);
  }
}
function lamp(g, x, z, on) {
  cyl(g, dark, x, 1.13, z, 0.06, 2.26);
  cyl(g, dark, x, 2.25, z, 0.21, 0.1);
  cyl(g, on ? gold : wood, x, 2.5, z, 0.16, 0.46);
  cone(g, dark, x, 2.85, z, 0.29, 0.32);
  if (on) glow(g, x, 2.51, z, 2.7);
}
function house(g, x, z, rnd, old, tower = false) {
  const h = tower ? 19 : 4 + rnd() * 5,
    w = tower ? 6 : 7;
  box(g, wall, x, h / 2, z, w, h, 6);
  box(g, dark, x, h, z, w + 0.6, 0.4, 6.4);
  const roof = cone(
    g,
    0x383638,
    x,
    h + (tower ? 4 : 1.65),
    z,
    w * 0.81,
    tower ? 8 : 3.3,
  );
  roof.geometry = roof4;
  roof.rotation.y = Math.PI * 0.25;
  for (const a of [-1, 1]) {
    box(g, stone, x + a * (w * 0.5 - 0.1), h * 0.5, z + 3, 0.46, h, 0.48);
    for (let y = 2; y < h - 3; y += 3) {
      box(g, old ? gold : dark, x + a * 1.65, y, z + 3, 0.88, 1.65, 0.14);
      box(g, dark, x + a * 1.65, y, z + 3, 0.09, 1.7, 0.2);
      box(g, dark, x + a * 1.65, y + 0.27, z + 3, 0.93, 0.085, 0.2);
    }
  }
  box(g, wood, x, 1.57, z + 3, 1.9, 3.14, 0.15);
  if (tower) {
    const c = group(g, x, h - 3.2, z + 3.1);
    cyl(c, dark, 0, 0, 0, 2.12, 0.23).rotation.x = Math.PI / 2;
    cyl(c, gold, 0, 0, 0.11, 1.87, 0.1).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const t = (i * tau) / 12;
      box(
        c,
        dark,
        Math.sin(t) * 1.6,
        Math.cos(t) * 1.6,
        0.2,
        0.09,
        0.34,
        0.06,
      ).rotation.z = -t;
    }
    box(c, dark, 0, 0.65, 0.24, 0.11, 1.4, 0.08);
    box(c, dark, 0.44, 0.25, 0.25, 0.13, 1.1, 0.09).rotation.z = -1.05;
  }
}
const roof4 = new T.ConeGeometry(1, 1, 4);
function dispose(g) {
  g.traverse((m) => {
    if (m.isInstancedMesh) m.dispose();
    if (m.isSprite) m.material.dispose();
  });
  g.removeFromParent();
}
function terrain(g, level, old) {
  const { biome: b, types } = chapters[level],
    rnd = seeded(70 + level * 279);
  const end = point(types.length - 1) + 14;
  const stat = group(g);
  for (let i = -1; i <= types.length; i++) {
    const d = point(i) + 3;
    plane(stat, b === 5 ? snow : soil, 0, -0.025, -d, 46, 24.05);
    plane(stat, b === 5 ? snow : path, 0, 0, -d, 6, 24.02);
    for (let j = 0; j < 255; j++) {
      const edge = (j % 2 ? 1 : -1) * (2.24 + rnd() * 9.3),
        z = -d + 24 * rnd() - 12,
        h = (0.14 + rnd() * 0.47) * Math.min(1, Math.abs(edge) * 0.18);
      if (b !== 5)
        mesh(
          stat,
          planeGeo,
          grass,
          edge,
          h * 0.4,
          z,
          h * 2.5,
          h,
          1,
        ).rotation.y = rnd() * Math.PI;
      if (j % 4 === 0)
        ball(
          stat,
          stone,
          Math.sign(edge) * (2.97 + rnd() * 0.95),
          -0.13,
          z,
          0.24 + rnd() * 0.46,
          0.11 + rnd() * 0.155,
          0.26 + rnd() * 0.57,
        );
    }
    for (let k = 0; k < 30; k++) {
      const side = rnd() < 0.5 ? -1 : 1,
        x = side * (10.9 + rnd() * 28),
        z = -d + 24 * rnd() - 12,
        h = 6 + rnd() * 14;
      if (k < 20) tree(stat, x, z, h, rnd, old && b === 0 && k < 6, b === 5);
      if (k < 22)
        ball(
          stat,
          b === 5 ? 0xbfcad0 : stone,
          x * 0.95,
          -1,
          z,
          1 + rnd() * 3,
          2 + rnd() * 5,
          3,
        ).rotation.z = rnd();
      const px = side * (3 + rnd() * 7);
      ball(
        stat,
        stone,
        px,
        -0.07,
        z,
        0.07 + rnd() * 0.34,
        0.07 + rnd() * 0.19,
        0.11 + rnd() * 0.26,
      );
      if (k < 4) ball(stat, stone, x * 1.8, 0, z - 27, 16, 10 + rnd() * 34, 17);
    }
    if (b === 2 || b === 3 || b === 4)
      for (const sign of [-1, 1])
        house(stat, sign * 15, -d, rnd, old, b === 4 && i === 0);
    if (b === 1)
      for (let j of [-1, 1]) {
        plane(stat, 0x467a7f, j * 15, 0.05, -d, 10, 24);
        house(stat, j * 18, -d - 6, rnd, old);
      }
    if (b === 3)
      for (const sign of [-1, 1]) {
        box(stat, dark, sign * 0.85, 0.035, -d, 0.1, 0.08, 24);
        for (let j = -11; j < 12; j += 2)
          box(stat, wood, 0, 0.014, j - d, 2.8, 0.04, 0.32);
      }
  }
  house(stat, 0, -end - 4, rnd, old, true);
  batch(stat);
  for (let i = 0; i < types.length; i++) {
    const d = point(i);
    for (const side of [-1, 1]) lamp(g, side * 8.7, -d + 4, true);
  }
  glow(g, 0, 1.8, -end, 5, 0xffc37c);
}
function obstacle(g, s, old, lit, lane, used) {
  const { d, form } = s,
    rnd = seeded(d * 32),
    x = lanes[lane] ?? 0;
  const m = group(g, 0, 0, -d),
    stat = group(m);
  const barrier = form === "tree" || form === "gate" || form === "dig";
  if (barrier) {
    for (let i = -10; i <= 10; i += 2) {
      const l = Math.abs(i);
      if (l > 2 && l !== 6)
        for (let j = 0; j < 6; j++) {
          const w = 1.35 * rnd() + 0.5;
          mesh(
            stat,
            planeGeo,
            crowns[old ? 3 : 2],
            i + rnd() - 0.5,
            3.95 - rnd() * 1.1,
            0.48,
            w,
            w * 1.4,
            1,
          ).rotation.z = rnd();
        }
      if (
        lit &&
        Math.abs(i - x) < 2 &&
        (form === "gate" || (form === "dig" && used))
      )
        continue;
      box(stat, wall, i, 1.8, -0.7, 2, 3.6, 1.55);
      box(stat, stone, i, 3.68, -0.7, 2.08, 0.21, 1.71);
    }
    for (const a of lanes) {
      for (const j of [-1, 1])
        box(stat, stone, a + j * 1.64, 2, 0.2, 0.42, 4, 0.65);
      box(stat, stone, a, 4, 0.17, 3.8, 0.49, 0.73);
      if (form !== "tree" && !(lit && a === x && (used || form === "gate")))
        box(stat, wood, a, 1.81, 0.12, 2.86, 3.62, 0.13);
    }
  } else if (form === "rail") {
    for (const j of [1.25, 3.3]) box(stat, dark, 0, 0.13, -j, 24, 0.25, 0.13);
    for (let i = 0; i < 3; i++)
      if (!lit || i !== lane) {
        const a = lanes[i];
        box(stat, 0x632e22, a, 1.84, -2.4, 5.94, 2.7, 3);
        box(stat, dark, a, 3.24, -2.4, 6, 0.23, 3.1);
        for (let k = -2; k <= 2; k++)
          box(stat, wood, a + k, 1.82, -0.87, 0.08, 2.63, 0.11);
        for (const j of [-2, 2])
          cyl(stat, dark, a + j, 0.55, -1, 0.56, 0.3).rotation.x =
            Math.PI * 0.5;
      }
  } else {
    plane(
      stat,
      form === "water" ? 0x356270 : 0x152832,
      0,
      0.074,
      -2.45,
      23,
      6.6,
    );
    for (let i = 0; i < 28; i++)
      box(
        stat,
        0x51737b,
        rnd() * 20 - 10,
        0.085,
        -rnd() * 6,
        0.3 + rnd() * 1.5,
        0.008,
        0.038,
      );
    for (const i of lanes) {
      for (const j of [-1, 1])
        for (const z of [0.85, -5.7])
          cyl(stat, wood, i + j * 1.58, 0.69, z, 0.107, 1.38);
      if (i === x && lit) {
        for (let k = 0; k <= 17; k++) {
          if (form === "water")
            ball(stat, stone, i, 0.025, -5.4 + k * 0.37, 1.64, 0.17, 0.54);
          else box(stat, wood, i, 0.12, -5.4 + k * 0.37, 3.1, 0.21, 0.35);
        }
        if (form === "bridge")
          for (let j of [-1, 1])
            box(stat, wood, i + 1.58 * j, 1.19, -2.35, 0.14, 0.14, 6.7);
      }
    }
  }
  for (const [i, a] of lanes.entries()) {
    cyl(stat, stone, a, 0.1, 4, 0.94, 0.2);
    cyl(stat, dark, a, 0.21, 4, 0.78, 0.08);
    cyl(stat, stone, a, 0.63, 4, 0.47, 0.89);
    cyl(stat, dark, a, 1.1, 4, 0.63, 0.12);
    const light = lit && i === lane ? blue : gold;
    for (let j = 0; j <= i; j++)
      box(
        stat,
        light,
        a + (j - i * 0.5) * 0.17,
        0.68,
        4.475,
        0.045,
        0.44,
        0.04,
      );
    cyl(stat, light, a, 1.19, 4, 0.46, 0.034);
    for (let side of [-1, 1])
      cone(stat, dark, a + side * 0.5, 1.42, 4, 0.11, 0.7).rotation.z =
        -side * 0.24;
    const jewel = mesh(stat, gem, light, a, 1.61, 4, 0.16, 0.32, 0.16);
    glow(m, a, 1.61, 4, 1.78, lit && i === lane ? 0x67faff : 0xffa53d);
  }
  batch(stat);
  let grow;
  if (lit) {
    if (form === "tree") {
      grow = group(m, x, 0, 1.05);
      tree(grow, 0, 0, old ? 1.9 : 10, rnd, true);
      if (!old)
        for (let i = 0; i < 9; i++)
          cyl(grow, wood, 0, 0.36 + i * 0.43, 0.19, 0.53, 0.11);
    }
    if (form === "dig" && !used)
      box(m, 0x915624, x, 0.22, 1.5, 0.84, 0.43, 0.5);
    for (let j of [-1, 1]) glow(m, x + j * 1.36, 1, 0.86, 2.6, 0x7bffff);
  }
  return grow;
}
const gem = new T.OctahedronGeometry(1);
function realmProps(g, j, accent) {
  const rnd = seeded(1247 + j),
    lit = new T.MeshBasicMaterial({ color: accent });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const z = rnd() * 23 - 10,
        x = side * (8.8 + rnd() * 3.7),
        h = 1 + rnd() * 6;
      if (j === 0) {
        cyl(g, wood, x, h * 0.44, z, 0.23, h);
        for (let k = 0; k < 3; k++) {
          const m = cyl(g, wood, x + side * 0.35 * k, 0.45, z, 0.14, 3);
          m.rotation.z = side * (0.5 + k * 0.28);
        }
        for (let k = 0; k < 4; k++)
          ball(
            g,
            lit,
            x + rnd() - 0.5,
            rnd() * 1.9,
            z + rnd(),
            0.04,
            0.05,
            0.04,
          );
      } else if (j === 1) {
        cone(g, 0x271d21, x, h * 0.36, z, 0.97, h).rotation.z = side * 0.18;
        box(
          g,
          lit,
          x - 0.22 * side,
          h * 0.32,
          z + 0.44,
          0.052,
          h * 0.66,
          0.05,
        ).rotation.z = side * 0.18;
        box(g, lit, side * (7.7 + rnd()), 0.03, z, 0.09, 0.05, 3).rotation.y =
          rnd() - 0.5;
      } else if (j === 2) {
        mesh(
          g,
          gem,
          i % 4 ? 0x82c2da : lit,
          x,
          h * 0.33,
          z,
          0.84,
          h * 0.64,
          0.68,
        ).rotation.z = side * (rnd() - 0.4);
      } else {
        box(g, dark, x, h * 0.62, z, 0.56, h, 0.52);
        box(g, lit, x - 0.3 * side, h * 0.62, z, 0.044, h, 0.084);
        mesh(g, gem, lit, x, h + 1.4, z, 0.19, 0.29, 0.19);
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = side * 8.9,
        z = -i * 7 + 7;
      box(g, stone, x, 3.6, z, 1, 7.2, 1);
      for (const y of [1, 6.6, 7.1]) box(g, dark, x, y, z, 1.38, 0.27, 1.38);
      box(g, lit, x, 5, z + 0.53, 0.067, 1.92, 0.04);
      box(g, stone, x * 0.75, 8.7, z, 5.8, 0.63, 0.8).rotation.z = -side * 0.61;
    }
  }
  batch(g);
}
export function createWorld(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: localStorage.riftQuality === "High",
    powerPreference: "high-performance",
  });
  const camera = new T.PerspectiveCamera(57, 1, 0.08, 195),
    scene = new T.Scene();
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  T.DefaultLoadingManager.onLoad = () => {
    renderer.shadowMap.needsUpdate = true;
  };
  const sky = add(
    scene,
    new T.Mesh(
      new T.SphereGeometry(158, 40, 24),
      new T.MeshBasicMaterial({ map: skyMap, side: T.BackSide, fog: false }),
    ),
  );
  const ambient = add(scene, new T.HemisphereLight(0xffffff, 0xa99a80, 1.65)),
    sun = add(scene, new T.DirectionalLight(0xffddad, 2.4));
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    bottom: -24,
    top: 24,
    near: 0.1,
    far: 110,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00055;
  sun.shadow.normalBias = 0.04;
  scene.add(sun.target);
  const light = add(scene, new T.PointLight(0xffc981, 7, 9, 1.6));
  const watcher = group(scene);
  const ink = new T.MeshBasicMaterial({ color: 0x08070b }),
    eyes = new T.MeshBasicMaterial({ color: 0xffefc4 });
  const spine = group(watcher);
  ball(spine, ink, 0, 2.42, 0, 0.37, 0.88, 0.27);
  cone(spine, ink, 0, 1.56, 0, 0.68, 2.86);
  ball(spine, ink, 0, 3.41, 0, 0.224, 0.346, 0.194);
  function bone(parent, x, y, X, Y, r) {
    const limb = cyl(
      parent,
      ink,
      (x + X) / 2,
      (y + Y) / 2,
      0,
      r,
      Math.hypot(X - x, Y - y),
    );
    limb.rotation.z = -Math.atan2(X - x, Y - y);
  }
  const arms = [];
  for (const sign of [-1, 1]) {
    const arm = group(spine, sign * 0.33, 2.94, 0);
    arms.push(arm);
    bone(arm, 0, 0, sign * 0.53, -1.06, 0.105);
    bone(arm, sign * 0.53, -1.06, sign * 0.67, -2.05, 0.062);
    for (let k = 0; k < 4; k++)
      bone(
        arm,
        sign * 0.67,
        -2.05,
        sign * (0.52 + 0.09 * k),
        -2.43 - 0.074 * (k % 2),
        0.018,
      );
    ball(spine, eyes, sign * 0.085, 3.41, 0.18, 0.038, 0.018, 0.025);
    glow(spine, sign * 0.085, 3.41, 0.2, 0.43, 0xff4e21);
    bone(spine, sign * 0.14, 3.54, sign * 0.69, 3.98, 0.05);
    bone(spine, sign * 0.69, 3.98, sign * 0.83, 4.42, 0.033);
    for (let k = 0; k < 4; k++) {
      const x = sign * (0.26 + 0.117 * k),
        y = 3.63 + 0.096 * k;
      bone(spine, x, y, x + sign * (k % 2 ? 0.037 : 0.19), y + 0.34, 0.024);
    }
  }
  for (let i = 0; i < 18; i++)
    bone(
      spine,
      0.43 * Math.cos(i * 2.42),
      1.93,
      0.72 * Math.cos(i * 2.42),
      0.08 + (i % 6) * 0.14,
      0.056,
    );
  const aura = glow(watcher, 0, 2, -0.56, 7, 0xbf2916);
  const terrainVariants = [],
    tints = [0x8cffa4, 0xff5422, 0x92efff, 0xce86ff];
  let realm = -1,
    beacons = [];
  const beam = add(scene, new T.SpotLight(0xffedcd, 0, 28, 0.36, 0.68, 1.37));
  scene.add(beam.target);
  const mist = Array.from({ length: 12 }, (_, j) => {
    const v = glow(scene, 0, 0.42, 0, 1);
    v.scale.set(12, 1.9, 1);
    v.material.opacity = 0.12;
    return v;
  });
  const lanterns = [-1, 1].map(() =>
    add(scene, new T.PointLight(0xffaf58, 12, 7, 1.7)),
  );
  const dustGeo = new T.BufferGeometry(),
    dustPos = new Float32Array(600 * 3);
  for (let i = 0; i < dustPos.length; i++)
    dustPos[i] = (Math.random() - 0.5) * 34;
  dustGeo.setAttribute("position", new T.BufferAttribute(dustPos, 3));
  const dust = add(
    scene,
    new T.Points(
      dustGeo,
      new T.PointsMaterial({
        size: 0.064,
        transparent: true,
        opacity: 0.66,
        map: haze,
        depthWrite: false,
      }),
    ),
  );
  let landscape,
    section,
    actor,
    echo,
    shadow,
    s,
    worldKey = "",
    key = "",
    grow,
    start = 0,
    quality = "",
    old,
    scale = 1,
    width = 0,
    height = 0,
    frames = 0,
    elapsed = 0,
    wasOpen = false;
  function set(data, q) {
    const a = data.state,
      k = [a.level, data.you.role, data.you.body, data.other.body].join();
    old = data.you.role === past;
    if (q !== quality) {
      quality = q;
      renderer.shadowMap.enabled = q !== "Lite";
      renderer.shadowMap.needsUpdate = true;
      width = 0;
      scale = 1;
    }
    if (k !== worldKey) {
      if (landscape) {
        dispose(landscape);
        for (const o of [actor, echo]) {
          o.traverse((m) => {
            if (m.isMesh) {
              m.geometry.dispose();
              m.material.dispose();
            }
          });
          o.removeFromParent();
        }
      }
      landscape = group(scene);
      terrain(landscape, a.level, old);
      actor = add(scene, traveler(data.you.body === "F", old));
      echo = add(scene, traveler(data.other.body === "F", !old, true));
      actor.traverse((m) => (m.castShadow = false));
      shadow = plane(landscape, contact, 0, 0.048, 0, 1.52, 1.17);
      const snow = chapters[a.level].biome === 5;
      scene.fog = new T.FogExp2(
        old ? (snow ? 0xd2d8df : 0xffdaac) : snow ? 0x65889a : 0x385875,
        old ? 0.021 : 0.031,
      );
      sky.material.color.set(old ? 0xffebbf : 0x5084be);
      sun.color.set(old ? 0xffdb98 : 0xa4d8ff);
      sun.intensity = old ? 3.4 : 1.88;
      ambient.color.set(old ? 0xfff3e1 : 0xb0dbff);
      ambient.groundColor.set(old ? 0xbb9079 : 0x455575);
      ambient.intensity = old ? 1.97 : 1.5;
      dust.material.color.set(snow ? 0xffffff : old ? 0xffdc85 : 0x9fd7fe);
      dust.material.size = snow ? 0.15 : 0.083;
      light.color.set(old ? 0xffbd69 : 0xffd99c);
      worldKey = k;
      key = "";
      wasOpen = false;
    }
    if (realm !== data.you.realm) {
      realm = data.you.realm;
      if (!terrainVariants[realm]) {
        const g = group(scene);
        terrainVariants[realm] = g;
        realmProps(g, realm, tints[realm]);
      }
      terrainVariants.forEach((g, j) => (g.visible = j === realm));
    }
    const tint = tints[realm];
    scene.fog.color.set([0x284139, 0x7a2a18, 0x476986, 0x382053][realm]);
    scene.fog.density = [0.044, 0.052, 0.046, 0.05][realm];
    sky.material.color.set([0x54705d, 0xb34429, 0x628ab7, 0x74439e][realm]);
    ambient.color.set([0xbee6cf, 0xff9579, 0xbbeaff, 0xddbeff][realm]);
    ambient.intensity = 1.45;
    sun.color.set(tint);
    sun.intensity = 1.95;
    dust.material.color.set(tint);
    dust.material.size = realm === 2 ? 0.16 : 0.105;
    lanterns.forEach((m) => {
      m.color.set(tint);
      m.intensity = 27;
    });
    mist.forEach((m) => m.material.color.set(tint));
    const sk = [a.level, a.i, a.open, a.lane, a.used, a.complete, old].join();
    if (sk === key) return;
    key = sk;
    if (section) dispose(section);
    section = group(scene);
    s = station(a.level, a.i);
    grow = a.complete
      ? null
      : obstacle(section, s, old, a.open, a.lane, a.used);
    if (!wasOpen && a.open) start = performance.now() / 1000;
    wasOpen = a.open;
    watcher.position.set(a.i % 2 === 0 ? 7 : -7, 0, -s.d + 1);
    lanterns.forEach((l, i) => l.position.set(i ? 8.7 : -8.7, 2.34, -s.d + 4));
    sun.position.set(-22, 35, -s.d - 24);
    sun.target.position.set(0, 0, -s.d);
    renderer.shadowMap.needsUpdate = true;
  }
  function draw(p, partner, dt, t, yaw, pitch, vision, torch, realDt, attack) {
    if (!actor) return;
    frames++;
    elapsed += Math.min(realDt, 0.45);
    if (elapsed > 2) {
      if (quality === "Auto") {
        const rate = frames / elapsed;
        if (rate < 26 && renderer.shadowMap.enabled) {
          renderer.shadowMap.enabled = false;
          renderer.shadowMap.needsUpdate = true;
        }
        const next = clamp(
          scale + (rate < 25 ? -0.22 : rate < 44 ? -0.1 : rate > 57 ? 0.05 : 0),
          0.53,
          1,
        );
        if (scale !== next) {
          scale = next;
          width = 0;
        }
      }
      frames = elapsed = 0;
    }
    if (width !== innerWidth || height !== innerHeight) {
      width = innerWidth;
      height = innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const pixels =
        quality === "High" ? 3200000 : quality === "Lite" ? 660000 : 1750000;
      renderer.setDrawingBufferSize(
        width,
        height,
        scale *
          Math.min(devicePixelRatio, Math.sqrt(pixels / (width * height))),
      );
    }
    const lurking = Math.sin(t * 0.49) > 0.85;
    watcher.visible = attack > 0 || lurking;
    if (attack) {
      const dist = 9 - attack * 8.46;
      watcher.position.set(
        p.x - Math.sin(yaw) * dist + Math.cos(yaw) * 0.59 * Math.sin(4 * t),
        0,
        -p.d - Math.cos(yaw) * dist,
      );
      watcher.rotation.y = yaw;
      watcher.scale.setScalar(1.12 - attack * 0.21);
    } else {
      watcher.position.set(s.d % 3 ? 6.7 : -6.7, 0, -s.d + 2);
      watcher.rotation.y = 0;
      watcher.scale.setScalar(1);
    }
    spine.rotation.z = 0.048 * Math.sin(t * 3.4);
    arms.forEach(
      (arm, i) => (arm.rotation.x = 0.52 * Math.sin(t * 5 + i * Math.PI)),
    );
    aura.material.opacity = attack ? 0.52 : 0.09;
    terrainVariants[realm].position.z = -s.d + 7;
    mist.forEach((m, i) => {
      m.position.set(
        Math.sin(i * 1.47 + t * 0.2) * 8,
        0.46 + 0.26 * Math.sin(i + t),
        -s.d + 16 - i * 1.74,
      );
    });

    actor.position.set(p.x, p.y, -p.d);
    actor.rotation.y = p.a;
    actor.tick(dt, p.speed, t, p.y > 0.3, p.climbing);
    shadow.position.set(p.x, 0.048, -p.d);
    echo.visible = vision && !!partner;
    if (echo.visible) {
      const dest = new T.Vector3(partner.x, partner.y, -partner.d);
      if (echo.position.distanceTo(dest) > 6) echo.position.copy(dest);
      const speed = Math.min(6, echo.position.distanceTo(dest) * 11);
      echo.position.lerp(dest, 1 - Math.exp(-dt * 14));
      echo.rotation.y = partner.a;
      echo.tick(dt, speed, t, partner.y > 0.4, false);
    }
    const ahead = p.d - s.d;
    const lift = p.y * (p.climbing ? 0.94 : 0.42);
    const rad = 4.25 * Math.cos(pitch);
    camera.position.set(
      p.x + Math.sin(yaw) * rad,
      2.07 + lift + Math.sin(pitch) * 4.25,
      -p.d + Math.cos(yaw) * rad,
    );
    camera.lookAt(
      p.x - 0.46 * Math.sin(yaw),
      1.32 + lift,
      -p.d - 0.46 * Math.cos(yaw),
    );
    // Keep the camera in the opening while walking through an arch.
    if (
      ["gate", "dig", "rail"].includes(s.form) &&
      ahead > -0.9 &&
      ahead < 6 &&
      Math.cos(yaw) > 0.2
    ) {
      camera.position.x = p.x;
      camera.position.y = Math.min(3.15, camera.position.y);
      camera.lookAt(p.x, 1.35, -p.d - 0.35);
    }
    if (
      s.form === "tree" &&
      ahead > 2 &&
      ahead < 6 &&
      !p.climbing &&
      camera.position.z > -s.d - 2
    ) {
      camera.position.set(p.x, p.y + 1.89, -p.d + Math.max(0.36, ahead - 2));
      camera.lookAt(p.x, 1.42, -p.d - 0.6);
    }
    if (p.climbing) {
      camera.position.set(p.x + 3.7, p.y + 2.3, -p.d + 4.6);
      camera.lookAt(p.x, 1.22 + p.y, -p.d);
    }
    actor.visible = document.documentElement.dataset.camera !== "eyes";
    if (!actor.visible) {
      camera.position.set(p.x, p.y + 1.62, -p.d);
      camera.rotation.set(-pitch, yaw, 0, "YXZ");
    }
    sky.position.copy(camera.position);
    dust.position.set(
      p.x + Math.sin(t * 0.24) * 2,
      2 + Math.cos(t * 0.6),
      -p.d,
    );
    dust.rotation.y = t * 0.035;
    if (grow) {
      const was = grow.scale.x;
      grow.scale.setScalar(0.04 + 0.96 * clamp((t - start) / 1.3, 0, 1) ** 0.7);
      if (was < 1 && grow.scale.x === 1) renderer.shadowMap.needsUpdate = true;
    }
    light.position.set(p.x + 0.52, 1.7 + p.y, -p.d - 1);
    light.intensity = (torch ? 13 : old ? 2 : 4) + 0.32 * Math.sin(9 * t);
    beam.position.set(p.x + 0.25, 1.48 + p.y, -p.d);
    beam.target.position.set(
      p.x - 12 * Math.sin(yaw),
      1.28 - 7 * pitch,
      -p.d - 12 * Math.cos(yaw),
    );
    beam.intensity = torch ? 92 : 0;
    if (attack) light.intensity *= 0.62 + 0.31 * Math.sin(t * 7);
    dust.position.y +=
      realm === 2 ? 3 * Math.cos(t) : realm === 1 ? 2 * Math.sin(t) : 0;
    renderer.render(scene, camera);
  }
  const v = new T.Vector3();
  function project(x, y, d) {
    v.set(x, y, -d).project(camera);
    return {
      x: ((v.x + 1) * innerWidth) / 2,
      y: ((1 - v.y) * innerHeight) / 2,
      behind: v.z > 1 || v.z < 0,
    };
  }
  return { set, draw, project };
}

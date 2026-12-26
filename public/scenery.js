import { plans, heightAt, zoneAt } from "./plans.js";
import { sites } from "./sites.js";
import { inventory, armLimit } from "./atlas.js";
import * as T from "/three/three.module.js";
import { traveler } from "./traveler.js";
import {
  shut,
  near,
  far,
  colors,
  directions,
  names,
  distance,
} from "./atlas.js";
const tau = Math.PI * 2;
const cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12),
  orb = new T.IcosahedronGeometry(1, 1),
  gem = new T.OctahedronGeometry(),
  tip = new T.ConeGeometry(1, 1, 10),
  panel = new T.PlaneGeometry(),
  hoop = new T.TorusGeometry(1, 0.022, 6, 64);
const loader = new T.TextureLoader(),
  cache = new Map();
function mat(c) {
  if (c.isMaterial) return c;
  if (!cache.has(c)) cache.set(c, new T.MeshLambertMaterial({ color: c }));
  return cache.get(c);
}
function texture(file, color, w, h) {
  const map = loader.load("/" + file + ".jpg");
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(w, h);
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, color, roughness: 0.72 });
}
function paint(w, h, draw) {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  draw(a.getContext("2d"), w, h);
  const map = new T.CanvasTexture(a);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function add(g, o, x = 0, y = 0, z = 0) {
  g.add(o);
  o.position.set(x, y, z);
  return o;
}
const group = (g, ...args) => add(g, new T.Group(), ...args);
function obj(g, geo, c, x, y, z, w = 1, h = w, d = w) {
  const m = add(g, new T.Mesh(geo, mat(c)), x, y, z);
  m.scale.set(w, h, d);
  return m;
}
const box = (g, ...a) => obj(g, cube, ...a),
  cyl = (g, c, x, y, z, w, h) => obj(g, cylinder, c, x, y, z, w, h, w),
  ball = (g, ...a) => obj(g, orb, ...a);
const ring = (g, c, x, y, z, w) => {
  const m = obj(g, hoop, c, x, y, z, w);
  m.rotation.x = Math.PI / 2;
  return m;
};
const basic = (c) => new T.MeshBasicMaterial({ color: c });
const steel = 0x242127,
  bronze = 0x996644,
  brass = 0xe0ac68,
  oak = 0x482b23,
  black = 0x151218,
  red = 0x711727;
const gold = basic(0xffc37b),
  lit = colors.map(basic),
  bricks = texture("stone_wall_02", 0xa3978a, 3, 2),
  rock = texture("mossy_rock", 0xa79b97, 1, 1),
  wood = texture("wood_planks", 0xc79b83, 3, 3);
const puff = paint(128, 128, (c) => {
  const f = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  f.addColorStop(0, "white");
  f.addColorStop(0.24, "#ffffff66");
  f.addColorStop(1, "#ffffff00");
  c.fillStyle = f;
  c.fillRect(0, 0, 128, 128);
});
function glow(g, x, y, z, w, color = 0xff8933, h = w, opacity = 0.74) {
  const m = add(
    g,
    new T.Sprite(
      new T.SpriteMaterial({
        map: puff,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    x,
    y,
    z,
  );
  m.scale.set(w, h, 1);
  return m;
}
// Bake static decorations once. Each material is drawn as one mesh per zone.
const fabric = new T.MeshLambertMaterial({ vertexColors: true });
function bakeBody(g) {
  for (const child of [...g.children]) if (child.isGroup) bakeBody(child);
  const pieces = g.children.filter((x) => x.isMesh);
  if (pieces.length < 2) return;
  const part = group(g);
  part.add(...pieces);
  batch(part, true);
}
function batch(g, colored = false) {
  const buckets = new Map(),
    inv = new T.Matrix4(),
    tmp = new T.Vector3(),
    normal = new T.Matrix3();
  g.updateWorldMatrix(true, true);
  inv.copy(g.matrixWorld).invert();
  g.traverse((m) => {
    if (!m.isMesh) return;
    const material = colored ? fabric : m.material;
    let b = buckets.get(material);
    if (!b) {
      b = { p: [], n: [], u: [], i: [], colors: [] };
      buckets.set(material, b);
    }
    const { position: p, normal: n, uv: u } = m.geometry.attributes,
      idx = m.geometry.index,
      offset = b.p.length / 3;
    const tr = inv.clone().multiply(m.matrixWorld);
    normal.getNormalMatrix(tr);
    for (let j = 0; j < p.count; j++) {
      tmp.fromBufferAttribute(p, j).applyMatrix4(tr);
      b.p.push(tmp.x, tmp.y, tmp.z);
      tmp.fromBufferAttribute(n, j).applyNormalMatrix(normal);
      b.n.push(tmp.x, tmp.y, tmp.z);
      if (colored) {
        const c = m.material.color;
        b.colors.push(c.r, c.g, c.b);
      } else b.u.push(u.getX(j), u.getY(j));
    }
    for (let j = 0; j < (idx ? idx.count : p.count); j++)
      b.i.push(offset + (idx ? idx.getX(j) : j));
  });
  g.clear();
  for (const [m, b] of buckets) {
    const geo = new T.BufferGeometry();
    for (const [name, a, size] of [
      ["position", b.p, 3],
      ["normal", b.n, 3],
      colored ? ["color", b.colors, 3] : ["uv", b.u, 2],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(a, size));
    geo.setIndex(b.i);
    add(g, new T.Mesh(geo, m));
  }
}
function label(g, text, x, y, z, size = 2.6) {
  const map = paint(512, 100, (c) => {
    c.font = "bold 40px Georgia";
    c.textAlign = "center";
    c.fillStyle = "#fff4cf";
    c.shadowColor = "black";
    c.shadowBlur = 10;
    c.fillText(text, 256, 65, 490);
  });
  const o = add(
    g,
    new T.Sprite(
      new T.SpriteMaterial({ map, transparent: true, depthWrite: false }),
    ),
    x,
    y,
    z,
  );
  o.scale.set(size, size * 0.2, 1);
  return o;
}
function candle(g, x, y, z) {
  cyl(g, brass, x, y + 0.06, z, 0.095, 0.12);
  cyl(g, 0xe9ce9f, x, y + 0.22, z, 0.049, 0.29);
  ball(g, gold, x, y + 0.43, z, 0.036, 0.093, 0.036);
}
const stain = new T.MeshBasicMaterial({
  map: paint(256, 512, (c) => {
    c.fillStyle = "#210f19";
    c.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 17; y++)
      for (let i = 0; i < 8; i++) {
        c.fillStyle = ["#90233a", "#471631", "#7f384b", "#8f603d", "#1f415e"][
          (i * 13 + y * 3 + i * y) % 5
        ];
        c.fillRect(i * 32 + 2, y * 32 + 2, 29, 29);
      }
    c.strokeStyle = "#f59a5d";
    c.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.ellipse(128, 173, 104, 35, (i * tau) / 12, 0, tau);
      c.stroke();
    }
    c.strokeStyle = "#160d13";
    c.lineWidth = 10;
    for (let x = 0; x <= 256; x += 64) {
      c.beginPath();
      c.moveTo(x, 512);
      c.lineTo(x, 221);
      c.quadraticCurveTo(x, 117, 128, 8);
      c.stroke();
    }
    c.strokeRect(3, 3, 250, 506);
  }),
});
const portrait = new T.MeshLambertMaterial({
  map: paint(256, 384, (c) => {
    const f = c.createRadialGradient(127, 137, 16, 125, 180, 218);
    f.addColorStop(0, "#cd966e");
    f.addColorStop(1, "#211216");
    c.fillStyle = f;
    c.fillRect(0, 0, 256, 384);
    c.fillStyle = "#171117";
    c.beginPath();
    c.ellipse(128, 142, 68, 86, 0, 0, tau);
    c.fill();
    c.beginPath();
    c.moveTo(58, 144);
    c.lineTo(190, 144);
    c.lineTo(243, 384);
    c.lineTo(18, 384);
    c.fill();
    c.fillStyle = "#ffdba6";
    c.fillRect(102, 137, 8, 4);
    c.fillRect(151, 137, 8, 4);
  }),
});
function venue(site) {
  const tint = sites[site].color,
    neon = basic(tint);
  const weathered = paint(512, 512, (c) => {
    c.fillStyle = ["", "#68999c", "#273d38", "#7971a0", "#52545b"][site];
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 11000; i++) {
      c.fillStyle = i % 2 ? "#16141220" : "#fff9ea14";
      c.fillRect(
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 6,
        Math.random() * 4,
      );
    }
    c.fillStyle = "#13101460";
    for (let i = 0; i < 512; i += site === 4 ? 128 : 64) {
      c.fillRect(i, 0, 3, 512);
      if (site !== 2) c.fillRect(0, i, 512, 3);
    }
  });
  weathered.wrapS = weathered.wrapT = T.RepeatWrapping;
  weathered.repeat.set(2, 2);
  const tile = new T.MeshStandardMaterial({ map: weathered, roughness: 0.42 });
  const sign = new T.MeshLambertMaterial({
    map: paint(512, 320, (c) => {
      c.fillStyle = ["", "#09232b", "#193734", "#31233e", "#230f12"][site];
      c.fillRect(0, 0, 512, 320);
      c.strokeStyle = c.fillStyle = [
        "",
        "#8bfcf7",
        "#ffebbb",
        "#ffe0fc",
        "#ff8562",
      ][site];
      c.lineWidth = 4;
      c.strokeRect(10, 10, 492, 300);
      c.textAlign = "center";
      c.font = "bold 32px Georgia";
      c.fillText(
        ["", "MERCY   +   03:17", "BRIAR HILL", "LARKSPUR", "VAULT    /    09"][
          site
        ],
        256,
        69,
      );
      if (site === 1) {
        c.beginPath();
        for (let x = 36; x < 476; x++) {
          const j = x % 100;
          c.lineTo(
            x,
            161 + (j === 30 ? -65 : j === 34 ? 42 : Math.sin(x * 0.16) * 6),
          );
        }
        c.stroke();
      }
      if (site === 2) {
        c.font = "italic 41px Georgia";
        c.fillText("30 + 1 = ?", 256, 161);
        c.fillRect(110, 146, 292, 4);
      }
      if (site === 3) {
        for (let j = 0; j < 4; j++) {
          const x = 130 + j * 83;
          c.beginPath();
          c.arc(x, 133, 19, 0, tau);
          c.fill();
          c.fillRect(x - 5, 148, 10, 46);
          c.fillRect(x - 42, 162, 84, 5);
        }
      }
      if (site === 4) {
        for (let j = 0; j < 3; j++) {
          c.beginPath();
          c.arc(256, 163, 22 + j * 19, 0, tau);
          c.stroke();
        }
        c.fillRect(244, 150, 24, 24);
      }
      c.font = "22px monospace";
      c.fillText(
        ["", "VITAL SIGNS", "DO NOT ANSWER", "GOOD NIGHT", "KEEP LIGHTS OFF"][
          site
        ],
        256,
        261,
      );
    }),
  });
  return {
    tile,
    decorate(d, i) {
      for (const j of [-1, 1]) {
        const x = j * 3.61;
        box(d, steel, x, 2.83, -5.69, 3.14, 2.21, 0.16);
        obj(d, panel, sign, x, 2.83, -5.593, 3.24, 2.05);
        box(d, steel, j * 2, 5.37, 0, 0.59, 0.2, 4.55);
        box(d, neon, j * 2, 5.245, 0, 0.41, 0.06, 4.3);
        for (const k of [-1, 1]) {
          const x = j * 4.52,
            z = k * 3.32;
          if (site === 1) {
            box(d, steel, x, 0.55, z, 1.36, 0.14, 2.85);
            box(d, 0xb2c4bc, x, 0.73, z, 1.32, 0.22, 2.72);
            box(d, 0x587b83, x, 0.9, z + 0.43, 1.34, 0.15, 1.91);
            box(d, 0xe8dac9, x, 0.94, z - 1, 0.95, 0.18, 0.44);
            for (let v of [-1, 1])
              for (let b of [-1, 1])
                cyl(d, steel, x + 0.54 * v, 0.41, z + 1.34 * b, 0.06, 0.82);
            cyl(d, steel, x - j * 0.73, 1.17, z - 1, 0.033, 2.35);
            box(d, 0xacc7bc, x - j * 0.73, 2, z - 1, 0.24, 0.45, 0.12);
          } else if (site === 2) {
            for (const q of [-0.67, 0.67]) {
              box(d, oak, x, 0.91, z + q, 1.43, 0.11, 0.66);
              for (const v of [-1, 1])
                box(d, steel, x + v * 0.52, 0.46, z + q, 0.12, 0.91, 0.48);
              box(d, 0xb88a50, x, 0.49, z + q + 0.49, 0.63, 0.12, 0.42);
              box(d, oak, x, 0.69, z + q + 0.7, 0.63, 0.91, 0.08);
              box(d, 0xe4cfac, x, 0.98, z + q, 0.43, 0.03, 0.37).rotation.y =
                0.3 * j;
            }
          } else if (site === 3) {
            box(d, oak, x, 0.55, z, 1.23, 0.22, 2.19);
            box(d, 0xe9d0d6, x, 0.7, z, 1.21, 0.13, 2.13);
            for (const v of [-1, 1]) {
              box(d, oak, x + 0.58 * v, 1.28, z, 0.09, 0.11, 2.31);
              for (let q = -5; q <= 5; q++)
                cyl(d, oak, x + 0.58 * v, 0.87, z + 0.21 * q, 0.034, 0.81);
              box(d, oak, x, 0.68, z + v * 1.1, 1.25, 1.36, 0.11);
            }
            ball(d, 0x956544, x, 0.95, z, 0.26, 0.26, 0.24);
            for (const v of [-1, 1]) ball(d, oak, x + 0.18 * v, 1.12, z, 0.11);
          } else {
            box(d, steel, x, 1.46, z, 1.03, 2.92, 1.7);
            for (let q = 0; q < 9; q++) {
              box(
                d,
                0x45454a,
                x - j * 0.52,
                0.29 + 0.29 * q,
                z,
                0.05,
                0.24,
                1.53,
              );
              box(
                d,
                neon,
                x - j * 0.555,
                0.3 + 0.29 * q,
                z + 0.44,
                0.04,
                0.052,
                0.33,
              );
            }
            for (let q = 0; q < 3; q++)
              cyl(d, bronze, x + j * 0.55, 2.8, z + q * 0.31, 0.12, 5.6);
          }
        }
      }
      if (site === 2 || site === 3) {
        cyl(d, bronze, 0, 4.87, 0, 0.03, 1.62);
        obj(
          d,
          tip,
          site === 2 ? brass : 0x8b456b,
          0,
          4.07,
          0,
          0.58,
          0.59,
          0.58,
        );
        ball(d, neon, 0, 3.8, 0, 0.23);
      }
    },
  };
}
function landmark(d, site, i, accent) {
  // Built-in fixtures for public spaces, kept clear of the routes through the centre.
  if (site === 1) {
    for (const side of [-1, 1]) {
      const x = side * 4;
      for (let n = -2; n <= 2; n++)
        box(d, 0x879da0, x, 4.95, 2.1 * n, 1.65, 0.14, 1.98);
      for (let n = -1; n <= 1; n++)
        box(d, accent, x, 4.86, n * 3, 0.65, 0.05, 2.4);
      box(d, 0x447072, x, 0.55, -4.3, 3, 1.1, 1.13);
      box(d, 0xbcd4cc, x, 1.17, -4.3, 3.15, 0.14, 1.2);
      box(d, steel, x, 1.58, -4.48, 0.9, 0.62, 0.12);
      box(d, accent, x, 1.58, -4.41, 0.81, 0.49, 0.02);
      box(d, steel, x, 1.83, -5.65, 2.7, 3.64, 0.28);
      for (const [w, h] of [
        [1.6, 0.42],
        [0.42, 1.6],
      ])
        box(d, accent, x, 2.6, -5.49, w, h, 0.05);
      for (let u = -1; u <= 1; u++)
        box(d, 0x8eaba9, x + u * 0.81, 0.58, 4.69, 0.76, 1.16, 0.92);
    }
  } else if (site === 2) {
    // Paired locker banks leading to a clock over the assembly arch.
    for (const side of [-1, 1]) {
      for (let j = -5; j <= 5; j++) {
        if (i !== 7 && Math.abs(j) < 2) continue;
        const z = j * 0.96,
          x = side * 5.43;
        box(d, j % 2 ? 0x35484e : 0x4a6466, x, 1.22, z, 0.68, 2.44, 0.93);
        for (let k = 0; k < 3; k++)
          box(d, black, x - side * 0.35, 2.2 - k * 0.1, z, 0.032, 0.044, 0.53);
        box(d, brass, x - side * 0.39, 1.2, z + 0.26, 0.05, 0.24, 0.07);
      }
      for (const x of [2.6, 4.83]) {
        cyl(d, 0xbc9e70, side * x, 2.82, -4.85, 0.19, 5.64);
        for (const y of [0.24, 3.4, 4.8])
          cyl(d, brass, side * x, y, -4.85, 0.28, 0.23);
      }
      for (let j = 0; j < 5; j++)
        box(
          d,
          side > 0 ? 0x622735 : 0x253856,
          side * 3.75,
          3.64 - j * 0.38,
          -5.36,
          1.62 - 0.11 * j,
          0.4,
          0.08,
        );
    }
    box(d, oak, 0, 4.03, -4.83, 11, 0.37, 0.46);
    cyl(d, brass, 0, 4.88, -4.65, 0.8, 0.17).rotation.x = Math.PI / 2;
    cyl(d, gold, 0, 4.88, -4.54, 0.68, 0.05).rotation.x = Math.PI / 2;
    for (let j = 0; j < 12; j++)
      box(
        d,
        oak,
        0.55 * Math.cos((j * tau) / 12),
        4.88 + 0.55 * Math.sin((j * tau) / 12),
        -4.5,
        0.06,
        0.1,
        0.04,
      ).rotation.z = (j * tau) / 12;
    box(d, steel, -0.2, 4.88, -4.46, 0.44, 0.065, 0.03);
    box(d, steel, 0, 5.09, -4.46, 0.064, 0.49, 0.03);
  } else if (site === 3) {
    for (const s of [-1, 1]) {
      box(d, wood, s * 3, 4.55, 0, 6.74, 0.24, 12).rotation.z = -s * 0.415;
      for (let j = -2; j <= 2; j++)
        box(d, oak, s * 2.98, 4.34, j * 2.35, 6.6, 0.24, 0.19).rotation.z =
          -s * 0.415;
      for (let j = 0; j < 6; j++) {
        box(d, oak, s * 4.11, 0.15 + j * 0.39, -5.22, 2.57, 0.09, 0.77);
        for (let k = -2; k <= 2; k++)
          box(
            d,
            [0x793645, 0x434872, brass][(k + j + 3) % 3],
            s * 4.11 + k * 0.41,
            0.36 + j * 0.39,
            -5.19,
            0.34,
            0.32,
            0.33,
          );
      }
      box(d, oak, s * 4.74, 0.49, 3.55, 1.06, 0.17, 3.22);
      box(d, wood, s * 5.2, 0.86, 3.55, 0.14, 1.38, 3.22);
    }
    for (let k = -4; k <= 4; k++) {
      const y = 3.2 + (0.84 * Math.abs(k)) / 4;
      cyl(d, bronze, k * 0.54, (5 + y) / 2, -2, 0.011, 5 - y);
      obj(d, gem, k % 2 ? accent : gold, k * 0.54, y, -2, 0.13, 0.24, 0.13);
    }
  } else {
    // Steel pressure rings, recessed lift deck and hazard stripes.
    cyl(d, steel, 0, 0.014, 0, 3.78, 0.028);
    for (const r of [2.9, 3.48])
      ring(d, r > 3 ? accent : bronze, 0, 0.04, 0, r);
    for (let j = 0; j < 32; j++) {
      const t = (j * tau) / 32;
      box(
        d,
        j % 2 ? brass : black,
        3.21 * Math.sin(t),
        0.044,
        3.21 * Math.cos(t),
        0.56,
        0.03,
        0.33,
      ).rotation.y = t + 0.25;
    }
    for (let n = 0; n < 3; n++) {
      const z = -5.42 + n * 1.65;
      for (let k = -4; k <= 4; k++) {
        const t = (k * Math.PI) / 8;
        box(
          d,
          k % 2 ? steel : 0x626568,
          2.51 * Math.sin(t),
          1.53 + 2.51 * Math.cos(t),
          z,
          1.02,
          0.41,
          0.49,
        ).rotation.z = -t;
        box(
          d,
          accent,
          2.28 * Math.sin(t),
          1.53 + 2.28 * Math.cos(t),
          z,
          0.78,
          0.04,
          0.3,
        ).rotation.z = -t;
      }
      for (const s of [-1, 1])
        box(d, steel, s * 2.5, 0.76, z, 0.43, 1.53, 0.49);
    }
  }
}

function manor(scene, site) {
  const place = site ? venue(site) : null;
  const trim = site ? (site === 2 ? oak : steel) : oak;

  const staticSet = group(scene),
    g = staticSet,
    icons = [],
    lights = [],
    drapes = [],
    zones = [];
  const rug = texture("wood_planks", 0x841a2b, 1, 2);
  const plan = plans[site],
    { walls, doors } = plan;
  const { relics, seals, batteries } = inventory(site);
  const accent = basic(sites[site].color);
  const floor = place?.tile || wood;
  const casing = [bronze, 0x63868b, oak, 0x694238, steel][site];
  const roofMaterial = [oak, 0x28373d, oak, wood, steel][site];
  const quad = site === 2;
  // The school has an exterior quadrangle behind barred openings.
  if (quad) {
    box(g, 0x233632, 0, -0.16, 0, 30, 0.3, 30);
    cyl(g, bricks, 0, 0.45, 0, 3.2, 0.9);
    cyl(g, bronze, 0, 0.98, 0, 3.35, 0.15);
    for (let i = 0; i < 9; i++) {
      const x = 8 * Math.sin(i * 2.4),
        z = 8 * Math.cos(i * 2.4);
      cyl(g, oak, x, 3, z, 0.37, 6);
      for (let j = 0; j < 4; j++)
        ball(
          g,
          j % 2 ? 0x234236 : 0x142927,
          x + Math.cos(j * 2),
          5 + j * 0.72,
          z + Math.sin(j * 2),
          2.6,
          2.4,
          2.6,
        );
    }
  }
  for (const w of walls) {
    const side = w.w < w.h,
      groupY = group(g, w.x, w.y, w.z);
    const pane =
      quad &&
      ((Math.abs(w.x) >= 13 && Math.abs(w.x) < 15 && Math.abs(w.z) < 14) ||
        (Math.abs(w.z) >= 12 && Math.abs(w.z) < 15 && Math.abs(w.x) < 14));
    const slab = (c, y, h, extra = 0) =>
      box(
        groupY,
        c,
        0,
        y,
        0,
        w.w + (side ? extra : 0),
        h,
        w.h + (side ? 0 : extra),
      );
    if (pane) {
      slab(bricks, 0.41, 0.82);
      slab(bricks, (w.roof + 4) / 2, w.roof - 4);
      for (let m = -0.45; m <= 0.46; m += 0.1)
        box(groupY, bronze, m * w.w, 2.4, m * w.h, 0.075, 3.2, 0.075);
    } else slab(place?.tile || bricks, w.roof / 2, w.roof);
    if (!w.hall) {
      slab(trim, 0.48, 0.96, 0.045);
      for (const y of [0.16, 1, w.roof - 0.28]) slab(casing, y, 0.12, 0.095);
    }
  }
  for (const h of plan.halls) {
    const b = group(g, h.x0, h.y, h.z0);
    b.rotation.y = Math.atan2(h.dx, h.dz);
    const W = h.width,
      L = h.len,
      H = h.rise,
      steps = Math.round(Math.abs(H) * 6) || 1;
    const top = Math.max(0, H) + (site === 4 ? 4 : 5);
    box(b, roofMaterial, 0, top, L / 2, W, 0.16, L);
    if (H) {
      const low = H > 0 ? 0 : L;
      box(b, roofMaterial, 0, top - Math.abs(H) / 2, low, W, Math.abs(H), 0.2);
    }
    for (let j = 0; j < steps; j++) {
      const y = ((j + 0.5) * H) / steps,
        z = ((j + 0.5) * L) / steps;
      box(
        b,
        site === 4 ? steel : floor,
        0,
        y - 0.14,
        z,
        W,
        0.28,
        L / steps + 0.002,
      );
      if (H) {
        box(
          b,
          site === 0 ? rug : site === 3 ? wood : casing,
          0,
          y + 0.004,
          z,
          W * 0.6,
          0.008,
          L / steps,
        );
        box(
          b,
          j % 3 === 0 ? accent : brass,
          0,
          y + 0.012,
          z - ((Math.sign(H) * L) / steps) * 0.46,
          W - 0.36,
          0.02,
          0.037,
        );
      }
    }
    for (const side of [-1, 1]) {
      const x = (W / 2 - 0.235) * side;
      const rail = box(
        b,
        site === 4 ? accent : brass,
        x,
        H / 2 + 0.91,
        L / 2,
        0.09,
        0.095,
        Math.hypot(L, H),
      );
      rail.rotation.x = -Math.atan2(H, L);
      for (let j = 0; j <= Math.floor(L); j++) {
        const f = j / Math.floor(L);
        if (H) cyl(b, casing, x, H * f + 0.45, L * f, 0.041, 0.93);
        if (j % 3 === 0)
          box(
            b,
            casing,
            x,
            top / 2 + (f * H) / 2,
            L * f,
            0.18,
            top - f * H,
            0.18,
          );
      }
      if (site === 4)
        for (let k = 0; k < 3; k++)
          box(
            b,
            k ? bronze : steel,
            x * 0.7,
            top - 0.3 - k * 0.19,
            L / 2,
            0.16,
            0.16,
            L,
          );
    }
    if (site === 1)
      for (const x of [-1, 1])
        box(b, accent, x, top - 0.2, L / 2, 0.16, 0.1, L);
  }
  for (const w of doors) {
    const o = group(scene, w.x, w.y, w.z);
    box(o, site === 4 ? steel : wood, 0, 2, 0, w.w, 4, w.h);
    for (const y of [0.34, 1.6, 3.4])
      box(o, brass, 0, y, 0, w.w + 0.05, 0.09, w.h + 0.05);
    drapes.push(o);
  }
  for (const room of plan.rooms) {
    const { id: i, x, z, w, h, roof, y } = room,
      r = group(scene, x, y, z),
      decor = group(r),
      shell = group(g, x, y, z);
    zones.push(r);
    box(shell, site === 0 && i === 9 ? bricks : floor, 0, -0.1, 0, w, 0.2, h);
    box(shell, roofMaterial, 0, roof, 0, w, 0.22, h);
    if (!site) box(shell, rug, 0, 0.008, 0, 3, 0.012, h - 0.05);
    for (const sign of [-1, 1]) {
      box(shell, casing, sign * 1.46, 0.02, 0, 0.048, 0.02, h);
      if (site === 0 || site === 3) {
        // Trusses over the nursery and the high nave of the great hall.
        for (let z = -h / 2 + 1; z < h / 2; z += 3.4) {
          box(shell, oak, sign * (w / 2 - 0.41), roof / 2, z, 0.25, roof, 0.25);
          box(
            shell,
            casing,
            sign * (w / 2 - 1.34),
            roof - 1,
            z,
            0.23,
            2.8,
            0.22,
          ).rotation.z = (sign * Math.PI) / 4;
        }
      }
      if (site === 1) {
        box(shell, accent, sign * (w / 2 - 1.1), roof - 0.22, 0, 0.13, 0.12, h);
        for (let k = -1; k <= 1; k += 2)
          box(
            shell,
            steel,
            sign * (w / 2 - 0.65),
            roof / 2,
            k * (h / 2 - 0.56),
            0.73,
            roof,
            0.71,
          );
      }
      if (site === 4) {
        for (let z = -h / 2 + 0.5; z < h / 2; z += 2.8) {
          box(
            shell,
            0x4d5052,
            sign * (w / 2 - 0.42),
            roof / 2,
            z,
            0.25,
            roof,
            0.3,
          );
          box(
            shell,
            steel,
            sign * (w / 2 - 1),
            roof - 0.85,
            z,
            0.3,
            2.15,
            0.29,
          ).rotation.z = (sign * Math.PI) / 4;
        }
        box(shell, accent, sign * 1.3, roof - 0.38, 0, 0.09, 0.16, h);
      }
    }
    if (site === 0 || site === 3)
      for (let k = -h / 2 + 1; k < h / 2; k += 3.4)
        box(shell, oak, 0, roof - 0.19, k, w, 0.32, 0.3);
    decor.scale.set(w / 12, roof / 6, h / 12);
    if (place) {
      if (i === 7 || (i === 4 && site !== 4) || (site === 3 && i === 9))
        landmark(decor, site, i, accent);
      else place.decorate(decor, i);
      lights.push(glow(r, 0, 4.74, 0, 5, sites[site].color, 2.8));
    } else {
      for (const side of [-1, 1]) {
        const X = side * 3.55;
        const art = i === 1 || i === 9 || i === 7;
        box(decor, bronze, X, 3.1, -5.75, 2.39, 3.55, 0.14);
        obj(decor, panel, art ? stain : portrait, X, 3.1, -5.665, 2.19, 3.37);
        if (i === 0 || i === 6 || i === 3) {
          box(decor, oak, 5.58, 2, X, 0.38, 4, 3.7);
          for (let k = 0; k < 6; k++) {
            box(decor, bronze, 5.46, 0.4 + 0.6 * k, X, 0.66, 0.08, 3.75);
            for (let j = 0; j < 16; j++)
              box(
                decor,
                [red, 0x182627, 0x523934][(k + j) % 3],
                5.32,
                0.7 + 0.6 * k,
                X - 1.63 + j * 0.214,
                0.29,
                0.38 + 0.1 * Math.sin(j * 34),
                0.178,
              );
          }
        }
        if (i === 8 || i === 2 || i === 5) {
          box(decor, wood, -5.44, 0.49, X, 0.67, 0.98, 3.22);
          for (let k = -2; k < 3; k++) {
            candle(decor, -5.4, 1, X + k * 0.45);
            ball(decor, steel, -5.46, 1.29, X + k * 0.48, 0.12, 0.17, 0.12);
          }
        }
        if (i === 4 || i === 1 || i === 9) {
          for (let j of [-1, 1]) {
            cyl(decor, bricks, side * 4.64, 2.8, j * 4.67, 0.42, 5.6);
            for (const y of [0.27, 4.81])
              cyl(decor, brass, side * 4.64, y, j * 4.67, 0.61, 0.3);
          }
        }
      }
      // Hanging chandelier, carved ceiling and door signage.
      cyl(decor, bronze, 0, 5.06, 0, 0.046, 1.78);
      for (const h of [4, 4.35])
        ring(decor, brass, 0, h, 0, h === 4 ? 1.17 : 0.66);
      for (let j = 0; j < 10; j++) {
        const a = (tau * j) / 10,
          X = Math.cos(a),
          Z = Math.sin(a);
        candle(decor, X * 1.16, 4, Z * 1.16);
        obj(decor, gem, brass, X * 1.16, 3.78, Z * 1.16, 0.064, 0.21, 0.064);
      }
      ball(decor, gold, 0, 4.05, 0, 0.18, 0.27, 0.18);
      lights.push(glow(r, 0, 4, 0, 4.6, 0xffb04a, 2.5));
    }
    for (const port of room.ports) {
      const { dx: u, dz: v, width: W, to } = port;
      const frame = group(shell, (u * w) / 2, 0, (v * h) / 2);
      frame.rotation.y = Math.atan2(-u, -v);
      const bottom = site === 4 ? 3.45 : 4;
      box(
        frame,
        casing,
        0,
        (roof + bottom) / 2,
        0,
        W + 0.24,
        roof - bottom,
        0.39,
      );
      for (const j of [-1, 1]) {
        box(frame, casing, (j * W) / 2, bottom / 2, 0, 0.25, bottom, 0.41);
        if (!site) {
          candle(frame, j * (W / 2 + 0.16), 1.65, 0.28);
          box(
            frame,
            brass,
            j * (W / 2 - 0.34),
            bottom - 0.33,
            0,
            0.14,
            1.05,
            0.4,
          ).rotation.z = (-j * Math.PI) / 4;
        }
        if (site === 4)
          box(frame, accent, j * (W / 2 - 0.14), 1.3, 0, 0.035, 2.5, 0.1);
      }
      box(
        frame,
        site === 1 ? accent : brass,
        0,
        bottom - 0.05,
        0,
        W + 0.21,
        0.12,
        0.49,
      );
      const dy = plan.rooms[to].y - y;
      label(
        r,
        (dy > 0 ? "↑ " : dy < 0 ? "↓ " : "") + (sites[site].rooms || names)[to],
        u * (w / 2 - 0.36),
        site === 2 && [4, 7].includes(i) && v === -1
          ? 3.45
          : site === 4 && i === 7
            ? 3.08
            : bottom + 0.24,
        v * (h / 2 - 0.36),
        3.35,
      );
    }
    batch(decor);
  }
  batch(g);
  for (const [i, o] of [...relics, ...seals, ...batteries].entries()) {
    const h = group(scene, o.x, heightAt(o, site), o.z);
    cyl(h, rock, 0, 0.49, 0, 0.4, 0.98);
    cyl(h, bronze, 0, 1, 0, 0.56, 0.1);
    const jewel = obj(
      h,
      gem,
      i < 4 ? gold : i < 8 ? lit[i - 4] : lit[2],
      0,
      1.52,
      0,
      0.17,
      0.34,
      0.17,
    );
    glow(h, 0, 1.43, 0, 1.9, i < 4 ? 0xff9b49 : 0x76ceff);
    label(h, o.label || "Lamp oil", 0, 2.19, 0);
    icons.push([h, jewel]);
  }
  const ghost = group(scene);
  const cloth = new T.MeshLambertMaterial({
    color: [0xd1d2d6, 0x9de2d6, 0x29202b, 0xe2b7dc, 0x691e21][site],
    emissive: 0x37363b,
    side: T.DoubleSide,
  });
  const skirt = obj(
    ghost,
    new T.CylinderGeometry(0.17, 0.56, 1.68, 22, 8, true),
    cloth,
    0,
    1.19,
    0,
    1,
  );
  const pos = skirt.geometry.attributes.position;
  for (let j = 0; j < pos.count; j++) {
    const k = 1 + 0.075 * Math.sin(j * 2.1);
    pos.setXYZ(
      j,
      pos.getX(j) * k,
      pos.getY(j) + 0.09 * Math.sin(j * 1.37),
      pos.getZ(j) * k,
    );
  }
  ball(ghost, cloth, 0, 1.96, 0, 0.295, 0.38, 0.21);
  ball(ghost, 0x120e18, 0, 2.41, 0, 0.202, 0.276, 0.19);
  const arms = [];
  for (const j of [-1, 1]) {
    ball(ghost, gold, j * 0.074, 2.42, 0.167, 0.024, 0.012, 0.02);
    const arm = group(ghost, j * 0.25, 2.12, 0);
    arms.push(arm);
    cyl(arm, cloth, 0, -0.47, 0, 0.072, 0.94);
    ball(arm, 0x21181d, 0, -0.99, 0, 0.054, 0.176, 0.07);
    for (let k = 0; k < 6; k++) {
      const m = cyl(
        ghost,
        0x15121b,
        j * (0.12 + k * 0.018),
        2.01,
        0.12,
        0.029,
        0.87 + 0.29 * Math.sin(k),
      );
      m.rotation.z = 0.095 * j;
    }
  }
  glow(ghost, 0, 1.7, -0.15, 2.36, 0x9bc6ff, 4.3, 0.39);
  const echo = add(scene, ghost.clone()),
    veil = new T.MeshBasicMaterial({
      color: 0xbfdeff,
      transparent: true,
      depthWrite: false,
    });
  echo.traverse((m) => {
    if (m.isMesh) m.material = veil;
    if (m.isSprite) m.visible = false;
  });
  let seen = false;
  return (a, me, t, enemy) => {
    const pulse = (t + me.role * 4.75) % 29;
    echo.visible =
      pulse < 1.3 &&
      !me.down &&
      enemy &&
      !enemy.sleep &&
      distance(me, enemy) > 9;
    if (echo.visible) {
      if (!seen) {
        const heading = me.yaw + (me.role % 2 ? -0.68 : 0.68);
        echo.position.set(
          me.x + Math.sin(heading) * 3,
          0,
          me.z - Math.cos(heading) * 3,
        );
        echo.rotation.y = -heading;
      }
      veil.opacity = 0.41 * Math.sin((Math.PI * pulse) / 1.3);
      echo.position.y = heightAt(me, site) + 0.14 * pulse;
    }
    seen = echo.visible;
    drapes.forEach((v, i) => (v.visible = shut(i, a)));
    zones.forEach((v, i) => (v.visible = distance(me, plan.rooms[i]) < 26));
    icons.forEach(([v, m], i) => {
      v.visible =
        distance(v.position, me) < 18 &&
        (i < 4 ? !a.found[i] : i < 8 ? a.phase === 1 : true);
      m.rotation.y = t * 1.6;
      m.position.y = 1.54 + 0.1 * Math.sin(t * 2 + i);
    });
    lights.forEach(
      (l, i) => (l.material.opacity = 0.59 + 0.11 * Math.sin(10 * t + i)),
    );
    ghost.visible = !!enemy && !enemy.sleep;
    if (ghost.visible) {
      ghost.position.set(
        enemy.x,
        heightAt(enemy, site) + 0.09 * Math.sin(3 * t),
        enemy.z,
      );
      ghost.rotation.y = Math.atan2(me.x - enemy.x, me.z - enemy.z);
      ghost.rotation.z = 0.045 * Math.sin(t * 4);
      arms.forEach((o, j) => {
        o.rotation.x = -0.73 - 0.59 * Math.sin(3 * t + j);
        o.rotation.z = (j ? 1 : -1) * 0.27;
      });
    }
  };
}
function temple(scene) {
  const g = group(scene),
    bridges = [],
    shrines = [],
    rings = [],
    effects = [];
  const sky = loader.load("/dawn.jpg");
  sky.colorSpace = T.SRGBColorSpace;
  const skyMesh = obj(
    scene,
    new T.SphereGeometry(110, 48, 22),
    new T.MeshBasicMaterial({
      map: sky,
      color: 0xafa2ce,
      side: T.BackSide,
      fog: false,
    }),
    0,
    0,
    0,
    1,
  );
  cyl(g, bricks, 0, -1, 0, 8.5, 2);
  for (const r of [1.82, 2.1, 4.6, 7.5]) ring(g, brass, 0, 0.025, 0, r);
  const relic = group(scene, 0, 6, 0);
  obj(relic, gem, gold, 0, 0, 0, 0.71, 1.62, 0.71);
  glow(relic, 0, 0, 0, 6, 0xffce83);
  for (let i = 0; i < 4; i++)
    rings.push(ring(relic, lit[i], 0, 0, 0, 1.75 + i * 0.37));
  const base = new T.RingGeometry(11.65, 18.8, 80);
  obj(g, base, bricks, 0, 0, 0, 1).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const [dx, dz] = directions[i],
      c = lit[i],
      tone = colors[i];
    const bridge = group(scene, 10 * dx, 0, 10 * dz);
    bridge.rotation.y = (-i * Math.PI) / 2;
    const floor = [wood, bricks, 0x77bcd8, steel][i];
    for (let j = -5; j <= 5; j++) {
      box(bridge, floor, 0, -0.127, 0.42 * j, 3.96, 0.25, 0.394);
      if (i === 2 || i === 3)
        box(bridge, c, 0, 0.008, 0.42 * j, 3.8, 0.014, 0.033);
    }
    for (const j of [-1, 1]) {
      box(bridge, c, 1.91 * j, 0.05, 0, 0.075, 0.11, 4.61);
      if (i === 0)
        for (let k = -4; k <= 4; k++)
          ball(bridge, 0x38753d, 1.92 * j, 0.23, k * 0.52, 0.36, 0.33, 0.42);
    }
    batch(bridge);
    bridges.push(bridge);
    for (const radius of [5, 15]) {
      const h = group(scene, dx * radius, 0, dz * radius);
      cyl(h, bronze, 0, 0.15, 0, 1.1, 0.29);
      cyl(h, rock, 0, 0.56, 0, 0.59, 0.78);
      cyl(h, brass, 0, 1, 0, 0.75, 0.14);
      const m = obj(h, gem, c, 0, 1.82, 0, 0.31, 0.73, 0.31);
      const flame = glow(h, 0, 1.73, 0, 3.4, tone);
      const band = ring(h, c, 0, 1.72, 0, 0.69);
      label(h, ["NORTH", "EAST", "SOUTH", "WEST"][i], 0, 3.05, 0, 2.16);
      shrines.push({ m, band, flame, i, radius });
    }
    const side = group(g, dx * 17, 0, dz * 17);
    side.rotation.y = (-i * Math.PI) / 2;
    for (let j of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const x = j * (3 + k * 2.22),
          z = k * 0.92,
          h = 7 + Math.sin(k * 43) * 2.2;
        cyl(side, bricks, x, h / 2, z, 0.65, h);
        cyl(side, bronze, x, h, z, 0.89, 0.43);
        cyl(side, bronze, x, 0.28, z, 0.9, 0.55);
        box(side, c, x, h * 0.59, z + 0.67, 0.069, 2, 0.065);
        box(side, rock, x, h + 0.5, z, 2.68, 0.78, 1.68);
      }
      for (let k = 0; k < 10; k++) {
        const x = j * (1.3 + k * 0.85),
          z = -2 + Math.sin(76 * k) * 1.31,
          h = 2 + Math.abs(Math.sin(k * 51)) * 6;
        if (i === 0) {
          cyl(side, wood, x, h / 2, z, 0.33, h);
          for (let u = 0; u < 3; u++)
            ball(
              side,
              u === 0 ? 0x38582c : 0x466b39,
              x + Math.sin(k + u),
              h + 0.48 * u,
              z,
              2.1,
              1.36,
              1.71,
            );
        } else if (i === 1) {
          obj(side, tip, rock, x, h * 0.36, z, 1, h, 0.92);
          box(side, c, x, h * 0.31, z + 0.46, 0.067, h * 0.66, 0.09);
        } else if (i === 2)
          obj(
            side,
            gem,
            k % 4 === 1 ? c : 0x5a9cad,
            x,
            h * 0.38,
            z,
            0.9,
            h * 0.86,
            0.75,
          ).rotation.z = j * 0.32;
        else {
          box(side, steel, x, h * 0.66, z, 0.77, h, 0.77);
          box(side, c, x, h * 0.66, z + 0.42, 0.089, h, 0.08);
        }
      }
    }
    const beam = cyl(side, c, 0, 6, -2, 0.08, 12);
    glow(scene, dx * 18, 5, dz * 18, 6, tone, 15, 0.48);
  }
  for (let i = 0; i < 58; i++) {
    const a = i * 2.4,
      d = 27 + 14 * Math.sin(2.65 * i) ** 2;
    obj(
      g,
      tip,
      rock,
      d * Math.sin(a),
      -5,
      d * Math.cos(a),
      5,
      17 + 14 * Math.sin(i),
      6,
    );
  }
  batch(g);
  const clouds = Array.from({ length: 20 }, (_, i) =>
    glow(
      scene,
      10 * Math.cos(i * 2.4),
      -0.9,
      10 * Math.sin(i * 2.4),
      11,
      colors[i % 4],
      2.3,
      0.25,
    ),
  );
  return (a, me, t) => {
    relic.rotation.y = 0.29 * t;
    relic.position.y = 6 + 0.28 * Math.sin(t);
    rings.forEach((o, i) => {
      o.rotation.x = t * (0.16 + i * 0.035) + i;
      o.rotation.y = 0.6 * i + t * 0.22;
    });
    skyMesh.material.color.set(
      [0xc4ffdc, 0xffac82, 0xb1deff, 0xd1aeff][me.role],
    );
    bridges.forEach((o, k) => {
      const i = a.builders[k];
      o.visible = i >= 0;
      if (o.visible) {
        const [x, z] = directions[i];
        o.position.set(10 * x, 0, 10 * z);
        o.rotation.y = (-i * Math.PI) / 2;
      }
    });
    for (const { m, i, radius, flame, band } of shrines) {
      const active = radius === (a.phase === 0 || a.phase === 3 ? 5 : 15);
      const on = [
        a.links[i],
        a.lights[i],
        a.steps.includes(i),
        a.charges.includes(i),
      ][a.phase];
      m.rotation.y = t + i;
      m.position.y = 1.91 + 0.12 * Math.sin(t * 2 + i);
      m.material = on ? gold : active ? lit[i] : mat(steel);
      band.visible = active;
      band.rotation.z = Math.sin(t + i) * 0.63;
      flame.visible = active;
      flame.material.opacity = on ? 1 : 0.44;
    }
    clouds.forEach((m, i) => (m.position.y = -0.96 + 0.48 * Math.sin(t + i)));
  };
}
export function createStage(canvas, four, profiles, id, setting, site = 0) {
  const renderer = new T.WebGLRenderer({
    canvas,
    powerPreference: "high-performance",
    antialias: setting === "High",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(76, 1, 0.055, 135);
  scene.background = new T.Color(0x090912);
  scene.fog = new T.FogExp2(four ? 0x493f62 : 0x170e17, four ? 0.026 : 0.061);
  const ambient = add(
    scene,
    new T.HemisphereLight(
      four ? 0xffefe1 : 0xadc3ed,
      four ? 0x526582 : 0x59352c,
      four ? 1.62 : 1.07,
    ),
  );
  const sun = add(
    scene,
    new T.DirectionalLight(0xffd09e, four ? 2 : 0.48),
    -9,
    14,
    7,
  );
  const lamp = add(scene, new T.PointLight(0xffaa57, 24, 10, 1.6));
  const rim = add(scene, new T.PointLight(0xff764a, 8, 12, 1.5));
  const beam = add(scene, new T.SpotLight(0xffedce, 90, 22, 0.49, 0.67, 1.25));
  scene.add(beam.target);
  const update = four ? temple(scene) : manor(scene, site);
  if (!four) {
    lamp.color.set(sites[site].color);
    if (site) rim.color.set(sites[site].color);
  }
  let arm = 0;
  const local = add(
    scene,
    traveler(profiles.find((o) => o.id === id).body === "F", false, false),
  );
  bakeBody(local);
  const shadow = obj(
    scene,
    panel,
    new T.MeshBasicMaterial({
      map: puff,
      color: 0x000000,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
    0,
    0.04,
    0,
    2.1,
    1.45,
  );
  shadow.rotation.x = -Math.PI / 2;

  const others = profiles
    .filter((o) => o.id !== id)
    .map((o) => {
      const body = add(scene, traveler(o.body === "F", false, false));
      bakeBody(body);
      return { id: o.id, body, tag: label(scene, o.name, 0, 0, 0, 2) };
    });
  const motes = new T.BufferGeometry(),
    pts = [];
  for (let i = 0; i < 310; i++)
    pts.push(
      Math.random() * 20 - 10,
      Math.random() * 8 - 4,
      Math.random() * 20 - 10,
    );
  motes.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  const dust = add(
    scene,
    new T.Points(
      motes,
      new T.PointsMaterial({
        map: puff,
        transparent: true,
        opacity: 0.69,
        size: 0.068,
        depthWrite: false,
        color: 0xffc790,
      }),
    ),
  );
  let quality = setting,
    scale = setting === "Auto" ? 0.9 : 1,
    w = 0,
    h = 0,
    elapsed = 0,
    frames = 0,
    fps = 0;
  function draw(me, team, enemy, state, dt, t, pitch) {
    frames++;
    elapsed += Math.min(0.45, dt);
    if (elapsed > 1.65) {
      fps = Math.round(frames / elapsed);
      if (quality === "Auto") {
        const next = T.MathUtils.clamp(
          scale + (fps < 27 ? -0.2 : fps < 46 ? -0.08 : fps > 58 ? 0.04 : 0),
          0.51,
          1,
        );
        if (next !== scale) {
          scale = next;
          w = 0;
        }
      }
      elapsed = frames = 0;
    }
    if (w !== innerWidth || h !== innerHeight) {
      w = innerWidth;
      h = innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const budget =
        quality === "High" ? 3000000 : quality === "Lite" ? 425000 : 1550000;
      renderer.setDrawingBufferSize(
        w,
        h,
        scale * Math.min(devicePixelRatio, Math.sqrt(budget / (w * h))),
      );
    }
    const sine = Math.sin(me.yaw),
      cos = Math.cos(me.yaw),
      sway = Math.min(me.speed, 4) * 0.009 * Math.sin(me.walk);
    const level = four ? 0 : heightAt(me, site);
    camera.position.set(me.x, level + (me.down ? 0.57 : 1.61 + sway), me.z);
    camera.rotation.set(pitch, -me.yaw, 0, "YXZ");
    const follow = document.documentElement.dataset.camera === "back";
    local.visible = shadow.visible = false;
    if (follow) {
      const limit = armLimit(me, -sine, cos, state, 3.24);
      arm = Math.min(limit, arm + (limit - arm) * (1 - Math.exp(-dt * 10)));
      if (arm > 0.42) {
        const lift = Math.min(
          1.23,
          arm * (0.34 - Math.min(0.35, pitch) * 0.44),
        );
        camera.position.x -= sine * arm;
        camera.position.z += cos * arm;
        camera.position.y += lift;
        if (!four)
          camera.position.y = Math.min(
            heightAt(camera.position, site) + 3.09,
            Math.max(heightAt(camera.position, site) + 0.54, camera.position.y),
          );
        camera.rotation.x = Math.max(
          -0.92,
          Math.min(0.65, pitch * 0.8 - Math.atan2(lift, arm + 1.6)),
        );
        local.visible = shadow.visible = arm > 0.94;
        local.position.set(me.x, level + 0.025, me.z);
        local.rotation.y = -me.yaw;
        local.scale.y = me.down ? 0.29 : 1;
        shadow.position.set(me.x, level + 0.045, me.z);
        local.tick(Math.min(dt, 0.07), me.speed, t, 0, false);
      }
    } else arm = 0;
    for (const { id, body, tag } of others) {
      const o = team.get(id);
      if (!o) continue;
      const dx = o.x - me.x,
        dz = o.z - me.z;
      const behind = dz * cos - dx * sine;
      const obstructing =
        follow &&
        behind > 0 &&
        behind < arm + 0.35 &&
        Math.abs(dx * cos + dz * sine) < 0.62;
      const visible = !obstructing && distance(me, o) < (four ? 31 : 15);
      tag.visible = body.visible = visible;
      if (!visible) continue;
      const elevation = four ? 0 : heightAt(o, site);
      body.position.set(o.x, elevation + 0.025, o.z);
      body.rotation.set(0, -o.yaw, 0);
      body.scale.y = o.down ? 0.29 : 1;
      body.tick(Math.min(0.07, dt), o.speed || 0, t, 0, false);
      const width = Math.min(
        2,
        Math.max(
          0.77,
          Math.hypot(o.x - camera.position.x, o.z - camera.position.z) * 0.39,
        ),
      );
      tag.scale.set(width, width * 0.2, 1);
      tag.position.set(o.x, elevation + (o.down ? 0.98 : 2.18), o.z);
    }
    beam.position.set(me.x + 0.15 * cos, level + 1.42, me.z + 0.15 * sine);
    beam.target.position.set(
      me.x + sine * 7,
      level + 1.58 + Math.tan(pitch) * 7,
      me.z - cos * 7,
    );
    beam.intensity = me.light && !me.down ? (four ? 29 : 89) : 0;
    lamp.position.set(me.x, 3.85, me.z);
    if (four) {
      dust.material.color.set(colors[me.role]);
      lamp.color.set(colors[me.role]);
      lamp.intensity = 27;
      scene.fog.color.set(colors[me.role]).multiplyScalar(0.33);
      rim.position.set(0, 4, 0);
      rim.intensity = 42;
    } else {
      const c = zoneAt(me, site) || me;
      lamp.position.set(c.x, level + 3.76, c.z);
      lamp.intensity =
        (19 + 1.5 * Math.sin(t * 7)) *
        (enemy && !enemy.sleep && distance(me, enemy) < 6 ? 0.68 : 1);
      rim.position.set(me.x, level + 1.69, me.z);
      rim.intensity = me.light ? 3 : 0.82;
    }
    dust.position.copy(camera.position);
    dust.rotation.y = t * 0.03;
    dust.visible = quality !== "Lite";
    update(state, me, t, enemy);
    renderer.render(scene, camera);
    return fps;
  }
  return {
    draw,
    quality(v) {
      quality = v;
      w = 0;
      scale = 1;
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

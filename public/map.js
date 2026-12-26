import { plans } from "./plans.js";
import { sites } from "./sites.js";
import {
  names,
  colors,
  near,
  far,
  targets,
  shut,
  roomAt,
  distance,
} from "./atlas.js";
export function map(canvas, a, me, team, g, large) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  c.clearRect(0, 0, w, h);
  const { rooms, halls, bx, bz, walls, doors } = plans[a.site || 0];
  const scale = a.four ? Math.min(w, h) / 42 : Math.min(w / bx[1], h / bz[1]);
  const X = (x) => w * 0.5 + (x - (a.four ? 0 : bx[0])) * scale,
    Z = (z) => h * 0.5 + (z - (a.four ? 0 : bz[0])) * scale;
  function dot(x, z, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(X(x), Z(z), r, 0, Math.PI * 2);
    c.fill();
  }
  function label(str, x, z, col = "#e8dfcf", font = large ? 14 : 10) {
    c.font = "600 " + font + "px Segoe UI, Arial";
    c.fillStyle = col;
    c.textAlign = "center";
    c.fillText(str, X(x), Z(z));
  }
  if (a.four) {
    dot(0, 0, 18.5 * scale, "#414753");
    dot(0, 0, 12 * scale, "#0c111b");
    dot(0, 0, 8 * scale, "#434a59");
    near.forEach((n, i) => {
      const u = far[i];
      c.beginPath();
      c.moveTo(X(n.x), Z(n.z));
      c.lineTo(X(u.x), Z(u.z));
      c.lineWidth = scale * 2.9;
      c.strokeStyle = a.links[i] ? colors[i] : "#151f2c";
      c.stroke();
      label("NESW"[i], u.x * 1.25, u.z * 1.25 + 0.8);
    });
  } else {
    for (const r of halls) {
      c.fillStyle = r.rise ? "#986d3e" : "#283d4a";
      c.fillRect(X(r.x - r.w / 2), Z(r.z - r.h / 2), r.w * scale, r.h * scale);
      if (r.rise) {
        c.strokeStyle = "#ffdf92";
        c.lineWidth = large ? 1.7 : 0.85;
        for (let k = 1; k <= 4; k++) {
          const d = r.len * (k / 5 - 0.5),
            u = r.width * 0.34,
            sign = Math.sign(r.rise);
          c.beginPath();
          for (const j of [-1, 0, 1]) {
            const v = d + (j ? 0 : 0.73 * sign);
            c.lineTo(
              X(r.x + r.dx * v + r.dz * j * u),
              Z(r.z + r.dz * v - r.dx * j * u),
            );
          }
          c.stroke();
        }
      }
    }
    (sites[a.site || 0].rooms || names).forEach((name, i) => {
      const p = rooms[i];
      c.fillStyle = i === roomAt(me, a.site) ? "#585044" : "#1d2b37";
      c.fillRect(X(p.x - p.w / 2), Z(p.z - p.h / 2), p.w * scale, p.h * scale);
      label(
        large ? name : i === 7 ? "EXIT" : name.slice(0, 3).toUpperCase(),
        p.x,
        p.z - 2.25,
        "#f6dfc7",
        large ? Math.min(14, scale * 1.68) : Math.min(9, scale * 3),
      );
    });
    for (const v of [...walls, ...doors.filter((o, i) => shut(i, a))]) {
      c.fillStyle = doors.includes(v) ? "#ff7251" : "#afbac4";
      c.fillRect(
        X(v.x - v.w / 2),
        Z(v.z - v.h / 2),
        Math.max(1.6, v.w * scale),
        Math.max(1.6, v.h * scale),
      );
    }
    if (g && !g.sleep && distance(g, me) < 12)
      dot(g.x, g.z, large ? 7 : 4, "#f04455");
  }
  targets(a).forEach((v, i) => {
    if (!v) return;
    const color = a.four ? colors[i] : i >= 8 ? "#65d9fc" : "#ffbc56";
    dot(v.x, v.z, large ? 7 : 4, color);
    if (large)
      label(
        v.label,
        v.x,
        v.z + 1.88,
        color,
        a.four ? 12 : Math.min(12, scale * 1.46),
      );
  });
  for (const o of team.values()) {
    const color = o.down
      ? "#ff5266"
      : o.id === me.id
        ? "#fff"
        : a.four
          ? colors[o.role]
          : "#a9ffdb";
    dot(o.x, o.z, large ? 7 : 4, color);
    if (large) label(o.name, o.x, o.z - 1.1, color, 13);
  }
  c.save();
  c.translate(X(me.x), Z(me.z));
  c.rotate(me.yaw);
  c.beginPath();
  c.moveTo(0, -13);
  c.lineTo(6, 5);
  c.lineTo(0, 2);
  c.lineTo(-6, 5);
  c.closePath();
  c.fillStyle = "white";
  c.strokeStyle = "#0b1017";
  c.lineWidth = 2;
  c.stroke();
  c.fill();
  c.restore();
}

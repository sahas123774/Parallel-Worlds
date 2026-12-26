import * as T from "/three/three.module.js";
// Tailored cross sections, measured in metres. Forward is local -Z.
export function traveler(female, old, ghost = false) {
  const root = new T.Group(),
    parts = [],
    skin = 0x995b40,
    leather = 0x37251c,
    boot = 0x191619,
    hair = 0x231714,
    brass = 0xb88644,
    cloth = old ? 0x63432c : 0x28434d,
    shirt = old ? 0x45372e : 0x172532,
    pants = old ? 0x372e2a : 0x202a31;
  const mats = new Map(),
    phantom = new T.MeshBasicMaterial({
      color: old ? 0xffbe6b : 0x95ebff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
  function put(g, m, x = 0, y = 0, z = 0) {
    g.add(m);
    m.position.set(x, y, z);
    return m;
  }
  const group = (g, ...p) => put(g, new T.Group(), ...p);
  function piece(g, geo, c, ...args) {
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          roughness: c === brass ? 0.33 : 0.88,
          metalness: c === brass ? 0.7 : 0,
        }),
      );
    const o = put(g, new T.Mesh(geo, ghost ? phantom : mats.get(c)), ...args);
    o.castShadow = !ghost;
    return o;
  }
  const sph = new T.SphereGeometry(1, 14, 10),
    cube = new T.BoxGeometry();
  function ball(g, c, x, y, z, w, h, d) {
    const o = piece(g, sph, c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function box(g, c, x, y, z, w, h, d) {
    const o = piece(g, cube, c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function shape(g, c, rows) {
    const a = [],
      ix = [],
      N = 18;
    rows.forEach(([y, w, d, z = 0], j) => {
      for (let i = 0; i < N; i++) {
        const t = (2 * Math.PI * i) / N;
        a.push(Math.sin(t) * w, y, Math.cos(t) * d + z);
        if (j) {
          const k = (j - 1) * N + i,
            l = (j - 1) * N + ((i + 1) % N);
          ix.push(k, l, k + N, l, l + N, k + N);
        }
      }
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    return piece(g, geo, c);
  }
  const hips = group(root, 0, 0.955, 0),
    body = group(hips),
    head = group(body, 0, 0.674, -0.034),
    w = female ? 0.91 : 1;
  if (female) root.scale.setScalar(0.957);
  shape(body, cloth, [
    [-0.09, 0.18, 0.115],
    [-0.022, 0.19, 0.128],
    [0.05, 0.171, 0.12],
    [0.09, 0.174, 0.13],
    [0.15, 0.164 * w, 0.115],
    [0.26, 0.189 * w, 0.133],
    [0.33, 0.201 * w, 0.14],
    [0.41, 0.218 * w, 0.145, -0.012],
    [0.465, 0.224 * w, 0.129],
    [0.507, 0.196 * w, 0.106],
    [0.55, 0.09, 0.091],
    [0.555, 0.01, 0.01],
  ]);
  ball(body, pants, 0, -0.022, 0, 0.183, 0.112, 0.123);
  shape(body, leather, [
    [0.033, 0.183, 0.136],
    [0.082, 0.18, 0.133],
  ]);
  box(body, brass, 0, 0.059, -0.137, 0.065, 0.039, 0.009);
  if (old)
    shape(body, cloth, [
      [-0.326, 0.25, 0.195, 0.028],
      [-0.306, 0.25, 0.195, 0.026],
      [-0.1, 0.21, 0.154],
      [0.035, 0.179, 0.132],
    ]);
  ball(body, skin, 0, 0.556, -0.026, 0.076, 0.116, 0.08);
  shape(body, shirt, [
    [0.493, 0.16, 0.123],
    [0.532, 0.145, 0.124],
    [0.564, 0.12, 0.114],
    [0.582, 0.114, 0.11],
  ]);
  shape(head, skin, [
    [-0.106, 0.028, 0.042, -0.055],
    [-0.091, 0.055, 0.071, -0.033],
    [-0.05, 0.077, 0.083, -0.02],
    [0.003, 0.085, 0.1, -0.008],
    [0.04, 0.085, 0.101],
    [0.085, 0.08, 0.088],
    [0.12, 0.05, 0.063],
    [0.13, 0, 0],
  ]);
  ball(head, hair, 0, 0.066, 0.019, 0.096, 0.088, 0.117);
  ball(head, hair, 0, 0.012, 0.06, 0.088, 0.082, 0.069);
  ball(head, skin, 0, -0.018, -0.111, 0.015, 0.028, 0.019);
  ball(head, 0x653a2b, 0, -0.056, -0.103, 0.025, 0.005, 0.006);
  for (let side of [-1, 1]) {
    ball(head, skin, side * 0.085, -0.012, 0, 0.014, 0.026, 0.016);
    ball(head, 0x291913, side * 0.036, 0.002, -0.101, 0.013, 0.006, 0.006);
    ball(head, hair, side * 0.034, 0.02, -0.101, 0.023, 0.005, 0.007);
    ball(head, hair, side * 0.077, 0.039, 0.008, 0.017, 0.056, 0.061);
  }
  if (old) {
    shape(head, 0x392a20, [
      [0.049, 0.157, 0.175],
      [0.06, 0.16, 0.172],
      [0.063, 0.11, 0.129],
      [0.15, 0.097, 0.111],
      [0.161, 0.089, 0.104],
      [0.165, 0, 0],
    ]);
    shape(head, boot, [
      [0.062, 0.113, 0.132],
      [0.091, 0.11, 0.128],
    ]);
  }
  const tail = group(head, 0, 0.042, 0.119);
  if (female) {
    ball(tail, hair, 0, -0.075, 0.025, 0.044, 0.125, 0.052).rotation.x = -0.28;
    ball(tail, hair, 0, -0.182, 0.045, 0.031, 0.093, 0.036);
  } else ball(head, hair, 0, -0.087, -0.053, 0.058, 0.028, 0.054);
  box(body, shirt, 0, 0.28, 0.166, 0.317, 0.373, 0.125);
  ball(body, old ? 0x75442a : 0x38494a, 0, 0.265, 0.219, 0.18, 0.215, 0.083);
  box(body, leather, 0, 0.231, 0.272, 0.244, 0.135, 0.056);
  ball(body, shirt, 0, 0.388, 0.224, 0.179, 0.084, 0.087);
  for (let side of [-1, 1]) {
    const s = side;
    box(body, leather, s * 0.119, 0.277, 0.294, 0.026, 0.31, 0.016);
    box(body, brass, s * 0.119, 0.292, 0.306, 0.033, 0.031, 0.008);
    box(
      body,
      leather,
      s * 0.151,
      0.332,
      -0.096,
      0.035,
      0.39,
      0.044,
    ).rotation.x = 0.09;
    box(body, leather, s * 0.184, 0.062, 0.02, 0.055, 0.113, 0.114);
    const leg = group(hips, s * 0.097, 0, 0),
      knee = group(leg, 0, -0.445, 0),
      ankle = group(knee, 0, -0.42, 0);
    shape(leg, pants, [
      [-0.48, 0.067, 0.069],
      [-0.414, 0.079, 0.08],
      [-0.385, 0.073, 0.075],
      [-0.36, 0.08, 0.081],
      [-0.27, 0.085, 0.096],
      [-0.12, 0.098, 0.113],
      [0, 0.091, 0.109],
      [0.052, 0.078, 0.081],
    ]);
    shape(knee, pants, [
      [-0.355, 0.059, 0.064],
      [-0.29, 0.068, 0.071],
      [-0.27, 0.062, 0.067],
      [-0.18, 0.076, 0.084, 0.015],
      [-0.12, 0.08, 0.084, 0.016],
      [-0.04, 0.069, 0.077],
      [0.021, 0.074, 0.076],
    ]);
    ball(knee, pants, 0, 0, -0.016, 0.073, 0.073, 0.071);
    shape(ankle, leather, [
      [-0.04, 0.068, 0.082],
      [0.06, 0.059, 0.067],
      [0.147, 0.072, 0.086],
      [0.158, 0.073, 0.087],
    ]);
    ball(ankle, boot, 0, -0.036, -0.052, 0.073, 0.052, 0.143);
    box(ankle, boot, 0, -0.074, -0.046, 0.13, 0.03, 0.242);
    const arm = group(body, s * 0.214 * w, 0.44, 0),
      elbow = group(arm, 0, -0.298, 0);
    arm.rotation.z = s * 0.126;
    shape(arm, cloth, [
      [-0.323, 0.055, 0.067],
      [-0.263, 0.065, 0.079],
      [-0.22, 0.066, 0.068],
      [-0.152, 0.07, 0.073],
      [-0.06, 0.071, 0.088],
      [0.005, 0.07, 0.081],
      [0.048, 0.047, 0.069],
      [0.063, 0.005, 0.01],
    ]);
    ball(elbow, cloth, 0, 0, 0, 0.062, 0.067, 0.07);
    shape(elbow, cloth, [
      [-0.251, 0.047, 0.05],
      [-0.222, 0.056, 0.056],
      [-0.17, 0.053, 0.057],
      [-0.12, 0.065, 0.069],
      [-0.062, 0.066, 0.071],
      [0.016, 0.058, 0.062],
    ]);
    ball(elbow, leather, 0, -0.308, 0, 0.04, 0.086, 0.05);
    ball(elbow, leather, -s * 0.027, -0.3, -0.041, 0.018, 0.042, 0.02);
    if (side === -1) box(elbow, brass, -0.05, -0.217, 0, 0.021, 0.046, 0.045);
    parts.push({ s, arm, elbow, leg, knee, ankle });
  }
  let phase = 0,
    pace = 0;
  root.tick = (dt, speed, t, air, climb) => {
    pace += (Math.min(1, speed / 4) - pace) * (1 - Math.exp(-14 * dt));
    phase += dt * (climb ? 8 : 6 + speed * 1.15);
    const stride = Math.cos(phase) * pace;
    hips.position.y =
      0.955 +
      (Math.abs(Math.sin(phase)) * 0.052 - 0.035) * pace +
      0.004 * Math.sin(t * 2.3);
    body.rotation.x = -0.12 * pace - 0.04;
    body.rotation.y = -stride * 0.15;
    head.rotation.y = stride * 0.1;
    tail.rotation.x = 0.18 * stride;
    for (const { s, arm, elbow, leg, knee, ankle } of parts) {
      leg.rotation.x = air ? s * 0.39 + 0.28 : s * stride * 0.63 + 0.12 * pace;
      knee.rotation.x = air
        ? -0.77
        : -0.09 - Math.max(0, s * Math.sin(phase)) * 1.01 * pace;
      ankle.rotation.x = -knee.rotation.x * 0.47;
      arm.rotation.x = climb
        ? 2.25 + s * 0.62 * Math.cos(phase)
        : air
          ? -0.6 * s
          : -s * stride * 0.56 - 0.17;
      elbow.rotation.x = 0.33 + pace * 0.59;
    }
  };
  return root;
}

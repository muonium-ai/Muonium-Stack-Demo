import * as T from 'three188';

export const sets = {
  classic: 'Classic',
  deco: 'Art Deco',
  lotus: 'Lotus Court',
  crystal: 'Glacier',
  orbit: 'Orbit',
  nordic: 'Nordic',
};

function finish(color, metalness = 0.08, roughness = 0.33, emissive = 0) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, emissive });
}

const palettes = {
  deco: [finish(0xffdf9a, 0.38), finish(0x262329, 0.32), finish(0xe8a349, 0.58)],
  lotus: [finish(0xc5f2d8, 0.12, 0.19), finish(0x85172a, 0.18, 0.21), finish(0xf4bf56, 0.5)],
  crystal: [finish(0x9deaff, 0.26, 0.17), finish(0x523290, 0.32, 0.19), finish(0xb9c5fb, 0.55)],
  orbit: [
    finish(0xf3f4ff, 0.28),
    finish(0x1d2542, 0.36),
    finish(0x6bf7ff, 0.15, 0.2, 0x0a8398),
    finish(0xff8941, 0.1, 0.23, 0xc32800),
  ],
  nordic: [finish(0xffcd8d, 0.02, 0.59), finish(0x572f20, 0.02, 0.56), finish(0xf4af59, 0.13, 0.48)],
};

// Dimensions are in board squares, with each piece centred on its foot.
export function sculpt(set, type, side) {
  const group = new T.Group();
  const [light, dark, accent, alternate] = palettes[set];
  const body = side === 'w' ? light : dark;
  const trim = side === 'b' && alternate ? alternate : accent;
  function add(geometry, y, material = body, x = 0, z = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function column(bottom, top, base, height, material = body, sides = 36) {
    const mesh = add(new T.CylinderGeometry(top, bottom, height, sides), base + height / 2, material);
    if (sides === 4) mesh.rotation.y = Math.PI / 4;
    return mesh;
  }
  const block = (w, h, d, y, mat, x, z) => add(new T.BoxGeometry(w, h, d), y, mat, x, z);
  const ball = (r, y, mat, x, z) => add(new T.SphereGeometry(r, 24, 16), y, mat, x, z);
  const jewel = (r, y, mat, x, z) => add(new T.OctahedronGeometry(r), y, mat, x, z);
  function ring(r, y, thickness = 0.022, mat = trim) {
    const mesh = add(new T.TorusGeometry(r, thickness, 8, 36), y, mat);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function turn(points, mat = body) {
    return add(
      new T.LatheGeometry(
        points.map(([r, y]) => new T.Vector2(r, y)),
        40,
      ),
      0,
      mat,
    );
  }
  function circle(n, r, build) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const mesh = build(r * Math.sin(a), r * Math.cos(a), i);
      mesh.rotation.y += a;
    }
  }
  function cross(y, material = trim) {
    block(0.085, 0.31, 0.085, y, material);
    block(0.25, 0.075, 0.09, y + 0.035, material);
  }
  function horse(y, outline, depth, bevel) {
    const profile = new T.Shape(outline.map(([x, h]) => new T.Vector2(x, h)));
    profile.closePath();
    add(
      new T.ExtrudeGeometry(profile, {
        depth,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 3,
      }),
      y,
      body,
      0,
      -depth / 2,
    );
    group.rotation.y = side === 'w' ? 2.83 : -0.31;
  }
  const h = { p: 0.52, n: 0.39, r: 0.66, b: 0.8, q: 0.91, k: 1.01 }[type];
  const pawn = type === 'p';
  if (set === 'deco') {
    // Stepped octagonal plinth, fluted shaft and geometric capitals.
    const step = (a, b, y, d, mat) => column(a, b, y, d, mat, 8);
    step(0.385, 0.385, 0, 0.09);
    step(0.362, 0.362, 0.09, 0.035, trim);
    step(0.33, 0.33, 0.125, 0.08);
    step(0.285, 0.175, 0.205, h - 0.205);
    circle(8, 0.213, (x, z) => block(0.038, h - 0.23, 0.028, h / 2 + 0.095, trim, x, z));
    step(0.25, 0.25, h - 0.045, 0.055, trim);
    step(0.264, 0.264, h + 0.01, 0.064);
    if (pawn) {
      step(0.16, 0.245, h + 0.074, 0.13);
      step(0.245, 0.12, h + 0.204, 0.13);
    } else if (type === 'r') {
      step(0.26, 0.355, h + 0.07, 0.12);
      circle(4, 0.228, (x, z) => block(0.235, 0.215, 0.18, h + 0.275, body, x, z));
    } else if (type === 'n') {
      horse(
        h + 0.06,
        [
          [-0.23, 0],
          [-0.23, 0.46],
          [-0.085, 0.68],
          [0.13, 0.8],
          [0.13, 0.65],
          [0.365, 0.4],
          [0.275, 0.29],
          [0.04, 0.37],
          [0.17, 0],
        ],
        0.26,
        0.016,
      );
      for (const s of [-1, 1]) block(0.12, 0.039, 0.019, h + 0.58, trim, 0.087, s * 0.147);
    } else if (type === 'b') {
      step(0.205, 0.205, h + 0.07, 0.14);
      step(0.205, 0, h + 0.21, 0.39);
      step(0.21, 0.21, h + 0.195, 0.035, trim);
    } else if (type === 'q') {
      step(0.175, 0.295, h + 0.07, 0.24);
      circle(8, 0.245, (x, z, i) => block(0.082, i % 2 ? 0.135 : 0.235, 0.08, h + 0.34, trim, x, z));
      jewel(0.136, h + 0.34);
    } else {
      step(0.22, 0.22, h + 0.07, 0.14);
      step(0.183, 0.183, h + 0.21, 0.075, trim);
      step(0.14, 0.14, h + 0.285, 0.07);
      cross(h + 0.465, body);
    }
  } else if (set === 'lotus') {
    // Lacquered turned bases, scalloped collars and onion domes.
    turn([
      [0, 0],
      [0.32, 0],
      [0.36, 0.05],
      [0.35, 0.115],
      [0.26, 0.17],
      [0.275, 0.2],
      [0.215, 0.24],
      [0.15, h - 0.07],
      [0.25, h],
      [0.2, h + 0.045],
      [0, h + 0.045],
    ]);
    ring(0.338, 0.116);
    ring(0.24, h);
    const dome = (base, r, height, mat) =>
      turn(
        [
          [0, base],
          [r * 0.68, base],
          [r, base + height * 0.25],
          [r * 0.96, base + height * 0.48],
          [r * 0.58, base + height * 0.74],
          [0.025, base + height],
          [0, base + height],
        ],
        mat,
      );
    if (pawn) {
      dome(h + 0.025, 0.229, 0.365);
      ball(0.05, h + 0.405, trim);
    } else if (type === 'n') {
      horse(
        h + 0.035,
        [
          [-0.21, 0],
          [-0.26, 0.25],
          [-0.24, 0.47],
          [-0.13, 0.63],
          [0.04, 0.69],
          [0.13, 0.84],
          [0.16, 0.64],
          [0.35, 0.4],
          [0.31, 0.31],
          [0.21, 0.3],
          [0.035, 0.4],
          [0.04, 0.24],
          [0.2, 0],
        ],
        0.19,
        0.042,
      );
      for (const s of [-1, 1]) {
        ball(0.033, h + 0.57, trim, 0.13, s * 0.135);
        block(0.042, 0.34, 0.025, h + 0.49, trim, -0.006, s * 0.135).rotation.z = 0.43;
      }
      for (let i = 0; i < 5; i++) ball(0.073, h + 0.29 + i * 0.089, trim, -0.25 + 0.009 * i * i, 0);
    } else if (type === 'r') {
      column(0.27, 0.28, h, 0.28);
      column(0.28, 0.378, h + 0.22, 0.085, trim);
      column(0.375, 0.183, h + 0.305, 0.117);
      column(0.24, 0.08, h + 0.42, 0.1);
      ball(0.061, h + 0.537, trim);
    } else {
      const king = type === 'k';
      const bishop = type === 'b';
      const radius = bishop ? 0.18 : 0.25;
      circle(8, radius * 0.74, (x, z) => {
        const petal = ball(0.095, h + 0.084, trim, x, z);
        petal.scale.set(0.73, 1.7, 0.72);
        petal.rotation.x = 0.55;
        return petal;
      });
      dome(h + 0.115, radius, bishop ? 0.36 : 0.33);
      if (king) cross(h + 0.51);
      else if (bishop) ball(0.055, h + 0.48, trim);
      else ring(0.128, h + 0.374, 0.026);
    }
  } else if (set === 'crystal') {
    const prism = (a, b, y, d, mat) => column(a, b, y, d, mat, 6);
    prism(0.3, 0.375, 0, 0.09);
    prism(0.375, 0.27, 0.09, 0.105);
    prism(0.27, 0.27, 0.195, 0.03, trim);
    prism(0.27, 0.154, 0.225, h - 0.225);
    prism(0.154, 0.25, h, 0.095);
    if (type === 'n') {
      horse(
        h + 0.08,
        [
          [-0.2, 0],
          [-0.29, 0.36],
          [-0.16, 0.64],
          [0.085, 0.79],
          [0.11, 0.61],
          [0.36, 0.35],
          [0.23, 0.24],
          [0.03, 0.31],
          [0.17, 0],
        ],
        0.22,
        0.006,
      );
      for (let i = 0; i < 3; i++)
        jewel(0.097, h + 0.35 + i * 0.123, trim, -0.267 + i * 0.04).scale.y = 1.75;
      for (const s of [-1, 1]) jewel(0.045, h + 0.535, trim, 0.079, s * 0.12);
    } else if (type === 'r') {
      prism(0.25, 0.32, h + 0.09, 0.135);
      circle(6, 0.236, (x, z) => {
        const tip = jewel(0.117, h + 0.263, body, x, z);
        tip.scale.y = 1.6;
        return tip;
      });
    } else if (pawn) {
      jewel(0.26, h + 0.235);
    } else {
      const king = type === 'k';
      const bishop = type === 'b';
      const r = bishop ? 0.216 : 0.255;
      prism(0.25, r, h + 0.09, 0.115);
      prism(r, 0, h + 0.205, king ? 0.175 : 0.34);
      if (king) cross(h + 0.453);
      if (!bishop)
        circle(6, 0.221, (x, z) => {
          const shard = jewel(0.105, h + 0.201, trim, x, z);
          shard.scale.y = king ? 1.45 : 2.35;
          shard.rotation.x = 0.32;
          return shard;
        });
      if (bishop) ring(0.19, h + 0.25, 0.022).rotation.x = 1.02;
    }
  } else if (set === 'orbit') {
    // Ceramic shells, dark visor glass and luminous identification bands.
    const glass = palettes.orbit[1];
    column(0.31, 0.35, 0, 0.08);
    column(0.35, 0.35, 0.08, 0.046, trim);
    column(0.35, 0.245, 0.126, 0.1);
    column(0.22, 0.145, 0.226, h - 0.226, glass);
    column(0.25, 0.22, 0.245, h - 0.245);
    ring(0.213, h - 0.025, 0.028);
    if (type === 'n') {
      horse(
        h,
        [
          [-0.2, 0],
          [-0.22, 0.44],
          [-0.075, 0.68],
          [0.13, 0.74],
          [0.165, 0.585],
          [0.35, 0.37],
          [0.3, 0.27],
          [0.005, 0.32],
          [0.18, 0],
        ],
        0.225,
        0.037,
      );
      for (const s of [-1, 1]) {
        block(0.32, 0.06, 0.026, h + 0.435, trim, 0.132, s * 0.15).rotation.z = -0.18;
        ball(0.105, h + 0.36, glass, -0.115, s * 0.13);
        ball(0.062, h + 0.36, trim, -0.115, s * 0.201);
      }
    } else if (type === 'r') {
      column(0.23, 0.33, h, 0.14);
      column(0.29, 0.29, h + 0.14, 0.155, glass);
      ring(0.29, h + 0.2);
      circle(4, 0.235, (x, z) => block(0.21, 0.18, 0.18, h + 0.335, body, x, z));
    } else {
      const r = pawn ? 0.255 : 0.283;
      ball(r, h + 0.182);
      column(r + 0.004, r + 0.004, h + 0.112, 0.127, glass);
      ring(r + 0.006, h + 0.18, 0.021);
      if (type === 'b') {
        ring(0.355, h + 0.195, 0.025).rotation.x = 0.79;
        ball(0.063, h + 0.493, trim);
      } else if (type === 'q') {
        ring(0.312, h + 0.372, 0.032);
        circle(6, 0.292, (x, z) => ball(0.051, h + 0.402, trim, x, z));
      } else if (type === 'k') cross(h + 0.485);
    }
  } else {
    // Broad, smoothly turned Scandinavian silhouettes.
    turn([
      [0, 0],
      [0.28, 0],
      [0.335, 0.028],
      [0.35, 0.075],
      [0.342, 0.14],
      [0.295, 0.207],
      [0.255, 0.244],
      [0.212, h - 0.085],
      [0.195, h],
      [0, h],
    ]);
    const inlay = side === 'w' ? dark : light;
    ring(0.334, 0.14, 0.016, inlay);
    if (pawn) ball(0.224, h + 0.15);
    if (type === 'r') {
      column(0.2, 0.315, h - 0.03, 0.12);
      column(0.315, 0.315, h + 0.09, 0.09);
      circle(4, 0.216, (x, z) => block(0.247, 0.14, 0.154, h + 0.245, body, x, z));
    }
    if (type === 'n') {
      horse(
        h - 0.025,
        [
          [-0.16, 0],
          [-0.19, 0.46],
          [-0.09, 0.635],
          [0.045, 0.7],
          [0.15, 0.77],
          [0.18, 0.6],
          [0.33, 0.4],
          [0.26, 0.34],
          [0.005, 0.385],
          [0.14, 0],
        ],
        0.21,
        0.068,
      );
      for (const s of [-1, 1]) ball(0.035, h + 0.493, inlay, 0.118, s * 0.17);
    }
    if (type === 'b') {
      ball(0.205, h + 0.16).scale.y = 1.55;
      ring(0.201, h + 0.156, 0.022, inlay).rotation.x = 1.02;
    }
    if (type === 'q' || type === 'k') {
      column(0.195, 0.305, h, 0.23);
      column(0.305, 0.305, h + 0.23, 0.055, inlay);
      if (type === 'q') ball(0.189, h + 0.27);
      else cross(h + 0.417, inlay);
    }
  }
  if (pawn) group.scale.setScalar(0.84);
  return group;
}

import * as T from 'three188';
import { sculpt } from './sets.js';

const finish = (color, metalness = 0.12, roughness = 0.28) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const materials = { w: finish(0xffedca), b: finish(0x203344, 0.25), trim: finish(0xe8b45f, 0.65) };

function makePiece(type, side) {
  const group = new T.Group();
  const body = materials[side];
  function add(geometry, x, y, z, material = body) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const turn = (points) =>
    add(
      new T.LatheGeometry(
        points.map(([r, h]) => new T.Vector2(r, h)),
        40,
      ),
      0,
      0,
      0,
    );
  const bead = (r, h) => add(new T.SphereGeometry(r, 24, 16), 0, h, 0);
  const band = (r, h) => {
    add(new T.TorusGeometry(r, 0.015, 8, 40), 0, h, 0, materials.trim).rotation.x = Math.PI / 2;
  };
  const neck = { p: 0.54, r: 0.62, n: 0.38, b: 0.78, q: 0.9, k: 0.96 }[type];
  turn([
    [0, 0],
    [0.31, 0],
    [0.345, 0.025],
    [0.35, 0.08],
    [0.34, 0.105],
    [0.31, 0.13],
    [0.3, 0.16],
    [0.316, 0.18],
    [0.31, 0.21],
    [0.26, 0.24],
    [0.215, 0.27],
    [0.17, neck * 0.65 + 0.08],
    [0.14, neck - 0.04],
    [0.155, neck],
    [0.235, neck + 0.035],
    [0.24, neck + 0.065],
    [0.205, neck + 0.095],
    [0, neck + 0.095],
  ]);
  band(0.314, 0.133);
  if (type === 'p') {
    bead(0.222, 0.79);
    group.scale.setScalar(0.85);
  } else if (type === 'r') {
    turn([
      [0, 0.69],
      [0.24, 0.69],
      [0.29, 0.81],
      [0.29, 0.91],
      [0, 0.91],
    ]);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      add(new T.BoxGeometry(0.16, 0.14, 0.12), 0.23 * Math.sin(a), 0.96, 0.23 * Math.cos(a)).rotation.y =
        a;
    }
  } else if (type === 'n') {
    const profile = new T.Shape();
    profile.moveTo(-0.24, 0.46);
    profile.bezierCurveTo(-0.24, 0.87, -0.19, 1.08, 0.08, 1.14);
    profile.lineTo(0.17, 1.25);
    profile.lineTo(0.18, 1.1);
    profile.lineTo(0.38, 0.84);
    profile.lineTo(0.31, 0.74);
    profile.lineTo(0.08, 0.83);
    profile.quadraticCurveTo(0.05, 0.68, 0.22, 0.46);
    profile.closePath();
    add(
      new T.ExtrudeGeometry(profile, {
        depth: 0.18,
        bevelSize: 0.04,
        bevelThickness: 0.045,
        bevelSegments: 4,
      }),
      0,
      0,
      -0.09,
    );
    for (const sign of [-1, 1])
      add(new T.SphereGeometry(0.029, 12, 10), 0.137, 1, sign * 0.132, materials.trim);
    group.rotation.y = side === 'w' ? 2.85 : -0.29;
  } else if (type === 'b') {
    turn([
      [0, 0.86],
      [0.15, 0.86],
      [0.21, 0.98],
      [0.2, 1.055],
      [0.16, 1.14],
      [0.04, 1.28],
      [0, 1.29],
    ]);
    bead(0.066, 1.29);
    band(0.2, 0.868);
  } else if (type === 'q') {
    turn([
      [0, 0.97],
      [0.16, 0.97],
      [0.19, 1.08],
      [0.29, 1.28],
      [0.26, 1.3],
      [0.18, 1.19],
      [0, 1.19],
    ]);
    band(0.2, 1.1);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      add(new T.SphereGeometry(0.048, 12, 8), 0.265 * Math.sin(a), 1.31, 0.265 * Math.cos(a));
    }
    bead(0.115, 1.31);
  } else {
    turn([
      [0, 1],
      [0.185, 1],
      [0.25, 1.17],
      [0.25, 1.21],
      [0.125, 1.27],
      [0, 1.27],
    ]);
    band(0.25, 1.18);
    add(new T.BoxGeometry(0.09, 0.34, 0.095), 0, 1.425, 0);
    add(new T.BoxGeometry(0.265, 0.088, 0.095), 0, 1.47, 0);
  }
  return group;
}

// Share all geometry and materials across moves, promotions and resets.
const models = new Map();
export function piece({ type, color }, set = 'classic') {
  const key = set + ':' + color + type;
  if (!models.has(key))
    models.set(key, set === 'classic' ? makePiece(type, color) : sculpt(set, type, color));
  return models.get(key).clone();
}

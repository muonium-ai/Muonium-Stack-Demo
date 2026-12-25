import * as T from 'three188';
import { piece } from './pieces.js';

const files = 'abcdefgh';
const pos = (square) => new T.Vector3(files.indexOf(square[0]) - 3.5, 0, 4.5 - Number(square[1]));
const flat = (color, opacity = 1) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
const solid = (color, metalness = 0.06) =>
  new T.MeshStandardMaterial({ color, metalness, roughness: 0.46 });

export function createBoard(canvas, select, exportView = null) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(exportView ? 1 : Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(28, 1, 0.1, 90);
  const pieces = new T.Group(),
    markers = new T.Group(),
    squares = new T.Group();
  scene.add(pieces, markers, squares, new T.HemisphereLight(0xe9f5ff, 0x97826a, 1.55));
  const key = new T.DirectionalLight(0xffefd6, 2.05);
  key.position.set(-4, 9, 4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.5, far: 24 });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 3;
  const rim = new T.DirectionalLight(0xc6edff, 2.7);
  rim.position.set(3, 4, -6);
  scene.add(key, rim);
  function slab(width, height, y, material) {
    const mesh = new T.Mesh(new T.BoxGeometry(width, height, width), material);
    mesh.position.y = y;
    scene.add(mesh);
    return mesh;
  }
  const gold = solid(0xd7a856, 0.5);
  slab(8.66, 0.15, -0.32, solid(0x0e191e));
  slab(8.78, 0.045, -0.227, gold);
  slab(8.8, 0.2, -0.105, solid(0x192c32)).receiveShadow = true;
  slab(8.055, 0.028, -0.014, gold);
  const tile = new T.BoxGeometry(1, 0.024, 1);
  const colors = [solid(0xe0d6b9), solid(0x42736e)];
  for (let i = 0; i < 64; i++) {
    const rank = Math.floor(i / 8),
      file = i % 8;
    const mesh = new T.Mesh(tile, colors[(rank + file) % 2]);
    mesh.name = files[file] + (8 - rank);
    mesh.position.copy(pos(mesh.name));
    mesh.position.y = -0.01;
    mesh.receiveShadow = true;
    squares.add(mesh);
  }
  // Print coordinates on all four edges of the frame.
  const labels = document.createElement('canvas');
  labels.width = labels.height = 2048;
  const ctx = labels.getContext('2d');
  ctx.fillStyle = '#f4da9f';
  ctx.font = '500 43px Georgia';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(1024, 1024);
  const unit = 2048 / 8.8;
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 8; i++) {
      ctx.fillText(files[side ? 7 - i : i].toUpperCase(), (i - 3.5) * unit, 4.2 * unit);
      ctx.fillText(String(side ? i + 1 : 8 - i), -4.2 * unit, (i - 3.5) * unit);
    }
    ctx.rotate(Math.PI);
  }
  const map = new T.CanvasTexture(labels);
  map.colorSpace = T.SRGBColorSpace;
  const lettering = new T.Mesh(
    new T.PlaneGeometry(8.8, 8.8),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  lettering.rotation.x = -Math.PI / 2;
  scene.add(lettering);
  const shade = new T.Mesh(new T.PlaneGeometry(32, 32), new T.ShadowMaterial({ opacity: 0.37 }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = -0.42;
  shade.receiveShadow = true;
  scene.add(shade);
  const box = new T.BoxGeometry(1, 0.012, 1),
    dot = new T.CylinderGeometry(0.116, 0.116, 0.018, 32);
  const ring = new T.RingGeometry(0.38, 0.46, 44).rotateX(-Math.PI / 2);
  const tint = {
    last: flat(0xfbd45e, 0.47),
    active: flat(0xffc33c, 0.85),
    check: flat(0xf35140, 0.85),
    dot: flat(0x072c28, 0.74),
    capture: flat(0xffc143),
  };
  function mark(square, kind) {
    const mesh = new T.Mesh(kind === 'dot' ? dot : kind === 'capture' ? ring : box, tint[kind]);
    mesh.position.copy(pos(square));
    mesh.position.y = kind === 'dot' ? 0.029 : 0.012 + markers.children.length * 0.0002;
    markers.add(mesh);
  }
  let pieceSet = exportView?.pieceSet ?? 'classic';
  let position;
  let yaw = exportView?.yaw ?? 0,
    elevation = exportView?.elevation ?? 0.9,
    zoom = 1,
    flight = null,
    frame = 0;
  let onRender;
  function draw(timestamp, progress) {
    frame = 0;
    if (flight) {
      const t = progress ?? Math.min(1, (performance.now() - flight.start) / 250);
      flight.mesh.position.lerpVectors(flight.from, flight.to, t * t * (3 - 2 * t));
      flight.mesh.position.y = 0.42 * Math.sin(t * Math.PI);
      if (t === 1) flight = null;
      else invalidate();
    }
    renderer.render(scene, camera);
    onRender?.(timestamp, Boolean(flight));
  }
  function invalidate() {
    if (!exportView && !frame) frame = requestAnimationFrame(draw);
  }
  function view() {
    const w = exportView ? canvas.width : canvas.clientWidth,
      h = exportView ? canvas.height : canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    const direction = new T.Vector3(
      Math.sin(yaw) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(yaw) * Math.cos(elevation),
    );
    camera.position.copy(direction);
    camera.lookAt(0, 0, 0);
    const inverse = camera.quaternion.clone().invert();
    let distance = 0;
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    for (const x of [-4.42, 4.42])
      for (const z of [-4.42, 4.42])
        for (const y of [-0.42, 1.45]) {
          const point = new T.Vector3(x, y, z).applyQuaternion(inverse);
          distance = Math.max(
            distance,
            point.z + Math.max(Math.abs(point.x) / camera.aspect, Math.abs(point.y)) / slope,
          );
        }
    camera.position.copy(direction).multiplyScalar((distance * 1.035) / zoom);
    camera.updateProjectionMatrix();
    invalidate();
  }
  if (exportView) {
    renderer.setSize(canvas.width, canvas.height, false);
    view();
  } else
    new ResizeObserver(() => {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      view();
    }).observe(canvas);
  const ray = new T.Raycaster();
  function hit(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    const target = ray.intersectObjects([pieces, squares], true)[0]?.object;
    return target?.parent === pieces || target?.parent === squares ? target.name : target?.parent.name;
  }
  let drag;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, elevation };
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    yaw = drag.yaw - dx * 0.009;
    elevation = T.MathUtils.clamp(drag.elevation + dy * 0.008, 0.42, Math.PI / 2 - 0.001);
    view();
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (!drag || !e.isPrimary) return;
    if (!drag.moved) select(hit(e));
    drag = null;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = T.MathUtils.clamp(zoom - e.deltaY * 0.001, 0.75, 1.6);
    view();
  };
  return {
    getView() {
      return { yaw, elevation, pieceSet };
    },
    renderFrame(progress) {
      draw(0, progress);
    },
    disposeExport() {
      if (!exportView) return;
      renderer.dispose();
      renderer.forceContextLoss();
    },
    setPieces(set) {
      if (pieceSet === set) return;
      pieceSet = set;
      // Keep the moving piece attached to its current animation.
      for (const model of [...pieces.children]) {
        const replacement = piece(model.userData.piece, set);
        replacement.userData.piece = model.userData.piece;
        replacement.name = model.name;
        replacement.position.copy(model.position);
        if (flight?.mesh === model) flight.mesh = replacement;
        pieces.remove(model);
        pieces.add(replacement);
      }
      invalidate();
    },
    observeFrames(callback) {
      onRender = callback;
    },
    flip() {
      yaw += Math.PI;
      view();
    },
    top() {
      yaw = Math.round(yaw / Math.PI) * Math.PI;
      elevation = Math.PI / 2 - 0.001;
      zoom = 1;
      view();
    },
    reset() {
      yaw = 0;
      elevation = 0.9;
      zoom = 1;
      view();
    },
    update(game, selected, last, animate) {
      if (position !== game.fen()) {
        position = game.fen();
        pieces.clear();
        flight = null;
        for (const p of game.board().flat().filter(Boolean)) {
          const mesh = piece(p, pieceSet);
          mesh.userData.piece = p;
          mesh.name = p.square;
          mesh.position.copy(pos(p.square));
          pieces.add(mesh);
          if (
            animate &&
            p.square === last.to &&
            (exportView || !matchMedia('(prefers-reduced-motion: reduce)').matches)
          )
            flight = { mesh, from: pos(last.from), to: pos(last.to), start: performance.now() };
        }
      }
      markers.clear();
      if (last) {
        mark(last.from, 'last');
        mark(last.to, 'last');
      }
      if (game.inCheck()) mark(game.findPiece({ type: 'k', color: game.turn() })[0], 'check');
      if (selected) {
        mark(selected, 'active');
        for (const move of game.moves({ square: selected, verbose: true }))
          mark(move.to, move.captured ? 'capture' : 'dot');
      }
      invalidate();
    },
  };
}

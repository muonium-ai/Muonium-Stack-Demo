import * as T from 'three188';
import { piece } from './pieces.js';
import { sets } from './sets.js';

const key = 'muonium.chess3d.set';

function buildCards(container, choose) {
  // Render once on first open. Only the lightweight preview images stay in the dialog.
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(600, 240);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2.88, 2.88, 1.152, -1.152, 0.1, 25);
  camera.position.set(0, 3.7, 10);
  camera.lookAt(0, 0.75, 0);
  const keyLight = new T.DirectionalLight(0xfff4e5, 2.1);
  keyLight.position.set(-3, 5, 4);
  const edge = new T.DirectionalLight(0xe1f5ff, 3);
  edge.position.set(3, 4, -4);
  const lineup = new T.Group();
  scene.add(lineup, keyLight, edge, new T.HemisphereLight(0xf4f7ff, 0xbba893, 1.55));
  try {
    for (const [id, title] of Object.entries(sets)) {
      lineup.clear();
      [...'rnkqbp'].forEach((type, i) => {
        const model = piece({ type, color: i % 2 ? 'b' : 'w' }, id);
        model.position.x = (i - 2.5) * 0.87;
        lineup.add(model);
      });
      renderer.render(scene, camera);
      const card = document.createElement('button');
      card.dataset.set = id;
      const preview = new Image();
      preview.alt = '';
      preview.src = renderer.domElement.toDataURL();
      card.append(preview, title);
      card.onclick = () => choose(id);
      container.append(card);
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

export function setupGallery(board) {
  const gallery = document.getElementById('gallery');
  const cards = document.getElementById('setCards');
  const trigger = document.getElementById('chooseSet');
  const name = document.getElementById('setName');
  let active = 'classic';
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(sets, saved)) active = saved;
  } catch {
    /* Browsers can block persistent storage. */
  }
  function apply(id) {
    board.setPieces(id);
    active = id;
    name.textContent = sets[id];
    trigger.title = 'Chess set · ' + sets[id];
  }
  apply(active);
  trigger.onclick = () => {
    if (!cards.childElementCount)
      buildCards(cards, (id) => {
        apply(id);
        gallery.close();
        try {
          localStorage.setItem(key, id);
        } catch {
          /* Keep the session choice. */
        }
      });
    for (const card of cards.children) card.setAttribute('aria-pressed', card.dataset.set === active);
    gallery.showModal();
    cards.querySelector('[aria-pressed=true]').focus();
  };
  document.getElementById('closeGallery').onclick = () => gallery.close();
}

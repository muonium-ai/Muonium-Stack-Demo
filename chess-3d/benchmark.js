import { REVISION } from 'three188';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const format = (number) => number.toFixed(2);

function summarize(label, moves, elapsed, frames, intervals) {
  intervals.sort((a, b) => a - b);
  const active = intervals.reduce((a, b) => a + b, 0);
  const p95 = intervals[Math.ceil(intervals.length * 0.95) - 1];
  return [
    label,
    moves,
    format(elapsed / 1000),
    format((moves * 1000) / elapsed),
    frames,
    format((frames * 1000) / elapsed),
    active ? format((intervals.length * 1000) / active) : '–',
    p95 ? format(p95) : '–',
  ];
}

export async function runBenchmark(board, player, displayReplay) {
  const canvas = document.querySelector('canvas');
  const main = document.querySelector('main');
  const status = document.querySelector('#status');
  const speed = document.querySelector('#speed');
  const size = () => canvas.width + ' × ' + canvas.height;
  const resolution = size();
  let interrupted = document.hidden;
  const interrupt = () => {
    interrupted = true;
  };
  document.addEventListener('visibilitychange', interrupt);
  const rows = [];
  main.inert = true;
  function check() {
    if (interrupted || size() !== resolution)
      throw new Error('Keep tab visible and size fixed, then reload.');
  }
  try {
    // Warm the scene and the replay UI before collecting samples.
    for (let i = 0; i < 6; i++) {
      player.step(1);
      await nextFrame();
    }
    const delay = Math.min(...Array.from(speed.options, (option) => Number(option.value)));
    speed.value = String(delay);
    player.delay = delay;
    const game = player.games.findIndex((g) => g.move_count >= 50);
    for (const mode of ['3× autoplay', 'Back-to-back', 'No animation']) {
      const instant = mode === 'No animation';
      const timed = mode === '3× autoplay';
      const target = instant ? 600 : 36;
      let moves = 0,
        frames = 0,
        previous = null;
      const intervals = [];
      player.playing = false;
      player.onFrame = (state, animate) => {
        displayReplay(state, animate && !instant);
        status.textContent = mode + ' · ' + moves + ' / ' + target;
      };
      player.open(game);
      await nextFrame();
      await nextFrame();
      const start = performance.now();
      await new Promise((resolve, reject) => {
        function advance() {
          check();
          if (moves === target) return resolve();
          if (!player.finished) moves++;
          player.step(1);
        }
        board.observeFrames((timestamp, moving) => {
          frames++;
          if (previous !== null) intervals.push(timestamp - previous);
          previous = moving || instant ? timestamp : null;
          if (moving || timed) return;
          try {
            advance();
          } catch (error) {
            reject(error);
          }
        });
        if (timed) {
          // Sample whole timer periods, including idle gaps, using Autoplay's own scheduler.
          const render = player.onFrame;
          player.playing = true;
          player.onFrame = (state, animate) => {
            try {
              check();
              moves++;
              render(state, animate);
              if (moves === target) {
                player.playing = false;
                setTimeout(resolve, delay);
              }
            } catch (error) {
              player.playing = false;
              reject(error);
            }
          };
          player.step(1);
        } else advance();
      });
      check();
      const elapsed = performance.now() - start;
      board.observeFrames(null);
      rows.push(summarize(mode, moves, elapsed, frames, intervals));
    }
  } finally {
    clearTimeout(player.timer);
    player.playing = false;
    board.observeFrames(null);
    document.removeEventListener('visibilitychange', interrupt);
    main.inert = false;
    player.onFrame = displayReplay;
    player.open(0);
  }
  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'width:min(820px,95vw);overflow:auto';
  dialog.innerHTML = `<h2>Three.js r${REVISION} · 3D chess</h2>
    <p>${resolution} pixels · WebGL 2 · Shadows and antialiasing on</p>
    <table style="width:100%;text-align:right;border-spacing:8px"><thead><tr>
    <th>Test</th><th>Moves</th><th>Seconds</th><th>Moves/s</th><th>Frames</th><th>Avg FPS</th><th>Active FPS</th><th>p95 ms</th>
    </tr></thead><tbody></tbody></table>
    <p>Average FPS includes idle time. Active FPS and p95 frame intervals exclude gaps between animations. No animation draws each position once, including game starts.</p>
    <form method="dialog"><button class="gold">Close</button></form>`;
  for (const row of rows) {
    const tr = dialog.querySelector('tbody').insertRow();
    for (const value of row) tr.insertCell().textContent = value;
  }
  document.body.append(dialog);
  dialog.showModal();
}

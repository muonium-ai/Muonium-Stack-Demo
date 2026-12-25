import { Chess } from 'chess.js';
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import { createBoard } from './board.js';

const fps = 30;

// Round cumulative timestamps so fractional frame periods (e.g. 450 ms) never drift.
export function frameAt(ply, delay) {
  return Math.round((ply * delay * fps) / 1000);
}

function compose(canvas, surface, game) {
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.scale(canvas.height / 720, canvas.height / 720);
  const bg = ctx.createRadialGradient(420, 300, 10, 420, 300, 840);
  bg.addColorStop(0, '#29484e');
  bg.addColorStop(1, '#091218');
  const text = (value, y, font, color = '#f6f4e9') => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(value, 906, y, 340);
  };
  return (ply, move, final) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.drawImage(surface, 0, 0, 865, 720);
    ctx.fillStyle = '#efce8f';
    ctx.fillRect(906, 145, 48, 3);
    text('MUONIUM   /   CHESS', 125, 'bold 17px sans-serif', '#efce8f');
    text(game.event, 193, '19px sans-serif', '#c0d3d6');
    text('WHITE', 264, 'bold 14px sans-serif', '#9fb9bf');
    text(game.white, 303, '32px Georgia');
    text('BLACK', 362, 'bold 14px sans-serif', '#9fb9bf');
    text(game.black, 401, '32px Georgia');
    const result = final && game.result && game.result !== '*';
    text(
      result ? 'RESULT' : 'MOVE  ' + ply + ' / ' + game.moves.length,
      510,
      'bold 16px sans-serif',
      '#efce8f',
    );
    text(
      result ? game.result : move ? Math.ceil(ply / 2) + (ply % 2 ? '. ' : '... ') + move.san : 'Start',
      570,
      '44px Georgia',
    );
    ctx.fillStyle = '#ffffff25';
    ctx.fillRect(906, 615, 310, 4);
    ctx.fillStyle = '#efce8f';
    ctx.fillRect(906, 615, (310 * ply) / game.moves.length, 4);
  };
}

export async function exportVideo(game, height, delay, signal, progress) {
  const width = (height * 16) / 9;
  const bitrate = height === 1080 ? 6000000 : 3200000;
  const options = { width, height, bitrate, frameRate: fps };
  if (!(await canEncodeVideo('avc', options))) {
    throw new Error('H.264 encoding is unavailable. Try Chrome or Safari on localhost or HTTPS.');
  }
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const surface = document.createElement('canvas');
  surface.width = Math.round((height * 865) / 720);
  surface.height = height;
  const output = new Output({ target: new BufferTarget(), format: new Mp4OutputFormat() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate });
  output.addVideoTrack(source, { frameRate: fps });
  const board = createBoard(surface, null, game.view);
  try {
    const chess = new Chess();
    const paint = compose(canvas, surface, game);
    const total = 2 * fps + frameAt(game.moves.length, delay);
    let frame = 0;
    let lastYield = performance.now();
    async function write(count) {
      for (let i = 0; i < count; i++) {
        signal.throwIfAborted();
        await source.add(frame / fps, 1 / fps);
        frame++;
        if (performance.now() - lastYield > 80) {
          progress(frame / total);
          await new Promise((resolve) => setTimeout(resolve, 0));
          lastYield = performance.now();
        }
      }
    }
    await output.start();
    board.update(chess, null, null, false);
    board.renderFrame(1);
    paint(0, null, false);
    await write(fps);
    let move;
    for (const [i, san] of game.moves.entries()) {
      move = chess.move(san);
      board.update(chess, null, move, true);
      const duration = frameAt(i + 1, delay) - frameAt(i, delay);
      const moving = Math.min(8, duration);
      for (let step = 1; step <= moving; step++) {
        board.renderFrame(step / moving);
        paint(i + 1, move, false);
        await write(1);
      }
      await write(duration - moving);
    }
    board.renderFrame(1);
    paint(game.moves.length, move, true);
    await write(fps);
    progress(1);
    await output.finalize();
    return new Blob([output.target.buffer], { type: 'video/mp4' });
  } finally {
    board.disposeExport();
    if (output.state === 'started') await output.cancel();
  }
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Autoplay } from '../chess-3d/autoplay.js';
import { DEFAULT_POSITION } from 'chess.js';

function library(...games) {
  return {
    listGames: () => games.map((_, id) => ({ id })),
    getReplay(id, options) {
      assert.equal(options.useCache, false);
      return { moves: games[id], fens: [DEFAULT_POSITION] };
    },
    close() {
      this.closed = true;
    },
  };
}

test('autoplay crosses collections, loops and cancels pending timers', (t) => {
  const timers = new Map();
  let id = 0;
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => {
    timers.set(++id, { callback, delay });
    return id;
  });
  t.mock.method(globalThis, 'clearTimeout', (key) => timers.delete(key));
  function tick() {
    assert.equal(timers.size, 1);
    const { callback } = timers.get(id);
    timers.delete(id);
    callback();
  }
  const dbs = { carlsen: library(['e4', 'e5']), anand: library(['d4']) };
  const player = new Autoplay(dbs, () => {}, assert.fail);
  player.queue('all', false);
  tick();
  assert.equal(player.history[0].san, 'e4');
  player.playing = false;
  player.refresh();
  assert.equal(timers.size, 0);
  player.step(-1);
  assert.equal(player.position.fen(), DEFAULT_POSITION);
  player.playing = true;
  player.delay = 300;
  player.refresh();
  assert.equal(timers.get(id).delay, 300);
  tick();
  tick();
  assert.equal(player.finished, true);
  tick();
  assert.equal(player.info.source, 'anand');
  tick();
  assert.equal(player.history[0].san, 'd4');
  tick();
  assert.equal(player.info.source, 'carlsen');
  player.close();
  assert.equal(timers.size, 0);
  assert.ok(dbs.carlsen.closed && dbs.anand.closed);
});

test('shuffle includes every game once and respects collection filters', () => {
  const player = new Autoplay(
    { carlsen: library(['e4'], ['c4']), anand: library(['d4']) },
    () => {},
    assert.fail,
  );
  player.playing = false;
  player.queue('all', true);
  assert.deepEqual(player.games.map((g) => g.source + g.id).sort(), ['anand0', 'carlsen0', 'carlsen1']);
  player.queue('carlsen', false);
  player.open(-1);
  assert.equal(player.index, 1);
  assert.deepEqual(player.moves, ['c4']);
  player.close();
});

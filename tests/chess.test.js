import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import { createGameDb, createGameDbFromPgn } from '../web/src/db.js';
import { DB_SCHEMA, INSERT_GAME, gameRow, splitGames } from '../web/src/pgn.js';
import { precomputeSearchTable } from '../web/src/search.js';
import { createReplayer } from '../web/src/replay.js';
import { benchmarkReplays } from '../web/src/benchmark.js';

const SQL = await initSqlJs();
const first = '[Event "Cup 2020"]\n[Date "2001.??.??"]\n\n1. e4 e5 2. Nf3 ; d6\n2... Nc6 *';
const second = '[Event "Cup 2020"]\n\n1. d4 (1. e4) d5 *';

test('PGN comments and variations stay out of replays and dates drive search', async () => {
  const db = await createGameDbFromPgn({ pgnText: first + '\r\n\r\n' + second });
  try {
    assert.deepEqual(db.getReplay(0).moves, ['e4', 'e5', 'Nf3', 'Nc6']);
    assert.deepEqual(db.getReplay(1).moves, ['d4', 'd5']);
    const search = precomputeSearchTable(db.listGames());
    assert.deepEqual(search.years, [2001]);
    assert.deepEqual(search.rows.map(r => r.year), [2001, null]);
    assert.equal(splitGames('1. e4 {\n[Event "comment"]\n} e5 *').length, 1);
  } finally {
    db.close();
  }
});

test('custom position with Black to move preserves the initial FEN', () => {
  const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 17';
  const row = gameRow(`[SetUp "1"]\n[FEN "${fen}"]\n\n17... Kd7 18. e4 *`, 0);
  assert.deepEqual(JSON.parse(row[7]), ['Kd7', 'e4']);
  assert.equal(JSON.parse(row[8])[0], fen);
});

test('failed imports close SQLite and leave the current database usable', async t => {
  const close = t.mock.method(SQL.Database.prototype, 'close');
  const db = await createGameDbFromPgn({ pgnText: first });
  await assert.rejects(createGameDbFromPgn({
    pgnText: first + '\n\n[Event "Bad"]\n\n1. e4 e5 2. Bh6 *',
  }), /Game 2/);
  assert.equal(close.mock.callCount(), 1);
  assert.equal(db.getReplay(0).moves[0], 'e4');
  db.close();
  assert.equal(close.mock.callCount(), 2);
});

test('rebuilt SQLite at the same URL cannot return stale games or replays', async t => {
  const storage = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value),
  } });
  t.after(() => delete globalThis.localStorage);
  let bytes;
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  for (const [pgn, move, year] of [[first, 'e4', 2001], [second, 'd4', null]]) {
    const source = new SQL.Database();
    source.run(DB_SCHEMA);
    source.run(INSERT_GAME, gameRow(pgn, 0));
    bytes = source.export();
    source.close();
    const db = await createGameDb({ dbUrl: '/same.sqlite' });
    assert.equal(db.listGames()[0].year, year);
    assert.equal(db.getReplay(0).moves[0], move);
    db.close();
  }
  assert.ok(storage.size > 0);
});

test('regular benchmark replays each game and detects wrong positions', async () => {
  const db = await createGameDbFromPgn({ pgnText: first + '\n\n' + second });
  const games = db.listGames();
  const calls = [];
  const options = { db, games, onProgress() {}, yieldFrame() {} };
  const stats = await benchmarkReplays({ ...options, replay(start, moves) {
    const { fens } = db.getReplay(calls.length);
    assert.equal(start, fens[0]);
    calls.push(moves);
    return fens.at(-1);
  } });
  assert.deepEqual(calls, ['e4 e5 Nf3 Nc6', 'd4 d5']);
  assert.equal(stats.totalMoves, 6);
  assert.equal(stats.completed, 2);
  await assert.rejects(benchmarkReplays({ ...options, replay: () => '' }), /mismatch/);
  db.close();
});

test('pausing and resuming during an arrow leaves one playback loop', async t => {
  const pending = new Map();
  let id = 0;
  t.mock.method(globalThis, 'setTimeout', fn => { pending.set(++id, fn); return id; });
  t.mock.method(globalThis, 'clearTimeout', key => pending.delete(key));
  const fire = key => {
    const fn = pending.get(key);
    pending.delete(key);
    return fn();
  };
  const player = createReplayer({
    boardRenderer: { renderBoard() {}, renderArrow() {}, hideArrow() {} },
    statusEl: {},
  });
  const row = gameRow(first, 0);
  player.loadReplay({ moves: JSON.parse(row[7]), fens: JSON.parse(row[8]) });
  player.play();
  const tick = fire(1);
  player.togglePlay();
  assert.equal(player.isPlaying(), false);
  player.togglePlay();
  fire(2);
  await tick;
  assert.equal(pending.size, 1);
  player.pause();
  assert.equal(pending.size, 0);
});

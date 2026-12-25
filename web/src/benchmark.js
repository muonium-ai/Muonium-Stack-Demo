// Wall time includes SQLite reads, JSON decoding, WASM replay and UI yields.
export async function benchmarkReplays({ db, games, replay, onProgress, yieldFrame }) {
  const started = performance.now();
  let lastUpdate = started;
  let completed = 0;
  let totalMoves = 0;
  const stats = () => ({ completed, totalMoves, elapsedSec: (performance.now() - started) / 1000 });
  for (const game of games) {
    const { moves, fens } = db.getReplay(game.id, { useCache: false });
    if (moves.length !== game.move_count || fens.length !== moves.length + 1) {
      throw new Error(`Incomplete replay for game ${game.id}`);
    }
    const finalFen = replay(fens[0], moves.join(' '));
    if (finalFen !== fens.at(-1)) {
      throw new Error(`Final position mismatch for game ${game.id}`);
    }
    completed++;
    totalMoves += moves.length;
    if (performance.now() - lastUpdate >= 50 && completed < games.length) {
      onProgress(stats());
      await yieldFrame();
      lastUpdate = performance.now();
    }
  }
  return stats();
}

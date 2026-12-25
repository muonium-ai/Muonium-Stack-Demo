export function precomputeSearchTable(games) {
  const rows = games.map((game) => {
    const year = game.year ?? null;
    const text = [
      game.id,
      game.event,
      game.white_player,
      game.black_player,
      game.result,
      year ?? 'unknown',
    ]
      .join(' ')
      .toLowerCase();

    return {
      id: Number(game.id),
      event: game.event ?? '?',
      white: game.white_player ?? '?',
      black: game.black_player ?? '?',
      year,
      text,
    };
  });

  const whites = Array.from(new Set(rows.map((row) => row.white))).sort((a, b) =>
    a.localeCompare(b),
  );
  const blacks = Array.from(new Set(rows.map((row) => row.black))).sort((a, b) =>
    a.localeCompare(b),
  );
  const years = Array.from(new Set(rows.map((row) => row.year).filter((year) => year !== null))).sort(
    (a, b) => b - a,
  );

  return { rows, whites, blacks, years };
}

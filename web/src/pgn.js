import { Chess } from 'chess.js';

export const DB_SCHEMA = `
CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY,
  event TEXT,
  year INTEGER,
  white_player TEXT,
  black_player TEXT,
  result TEXT,
  move_count INTEGER,
  moves_json TEXT,
  fens_json TEXT
);

CREATE TABLE IF NOT EXISTS eco_lines (
  id INTEGER PRIMARY KEY,
  eco_code TEXT,
  opening_name TEXT,
  variation_name TEXT,
  move_count INTEGER,
  moves_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_eco_lines_opening ON eco_lines(opening_name);
CREATE INDEX IF NOT EXISTS idx_eco_lines_move_count ON eco_lines(move_count);
`;

export const INSERT_GAME = `
  INSERT INTO games (
    id, event, year, white_player, black_player, result, move_count, moves_json, fens_json
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

export function splitGames(text) {
  const games = [];
  let start = 0;
  let inComment = false;
  let hasMoves = false;
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  for (const { 0: line, index } of normalized.matchAll(/^.+$/gm)) {
    if (!inComment && /^\s*\[\w+\s+"/.test(line)) {
      if (hasMoves) {
        games.push(normalized.slice(start, index).trim());
        start = index;
        hasMoves = false;
      }
      continue;
    }
    for (const ch of line) {
      if (inComment) {
        if (ch === '}') inComment = false;
      } else if (ch === ';') break;
      else if (ch === '{') inComment = true;
      else if (ch.trim()) hasMoves = true;
    }
  }
  if (normalized) games.push(normalized.slice(start).trim());
  return games;
}

export function gameRow(pgn, id) {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
    const { Event, Date: date, White, Black, Result } = chess.getHeaders();
    const year = /^(\d{4})(?:\.|$)/.exec(date ?? '');
    const history = chess.history({ verbose: true });
    const moves = history.map(move => move.san);
    const fens = [history[0]?.before ?? chess.fen(), ...history.map(move => move.after)];
    return [id, Event, year ? Number(year[1]) : null, White, Black, Result,
      moves.length, JSON.stringify(moves), JSON.stringify(fens)];
  } catch (error) {
    throw new Error(`Game ${id + 1}: ${error.message}`, { cause: error });
  }
}

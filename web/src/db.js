import initSqlJs from 'sql.js';
import { DB_SCHEMA, INSERT_GAME, splitGames, gameRow } from './pgn.js';
import { MiniRedisCache } from './cache.js';

function rowsFromQuery(db, sql) {
  const stmt = db.prepare(sql);
  const rows = [];

  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }

  stmt.free();
  return rows;
}

async function fetchSqliteBytes(dbUrl, onProgress) {
  const response = await fetch(dbUrl, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Failed to fetch SQLite DB: ${response.status}`);
  }

  const totalBytes = Number(response.headers.get('content-length') ?? 0);
  if (!response.body || totalBytes === 0) {
    const fallback = new Uint8Array(await response.arrayBuffer());
    if (onProgress) {
      onProgress({ phase: 'download', loadedBytes: fallback.length, totalBytes: fallback.length });
    }
    return fallback;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (!value) {
      continue;
    }

    chunks.push(value);
    loadedBytes += value.length;
    if (onProgress) {
      onProgress({ phase: 'download', loadedBytes, totalBytes });
    }
  }

  const merged = new Uint8Array(loadedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
}

function assertSqliteSignature(bytes) {
  const signature = [
    0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33,
    0x00,
  ];

  if (!bytes || bytes.length < signature.length) {
    throw new Error('Downloaded DB is empty or truncated');
  }

  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[index] !== signature[index]) {
      throw new Error('Downloaded file is not a valid SQLite database');
    }
  }
}

function countGames(db) {
  const stmt = db.prepare('SELECT COUNT(*) AS total FROM games');
  let totalGames = 0;
  if (stmt.step()) {
    const row = stmt.getAsObject();
    totalGames = Number(row.total ?? 0);
  }
  stmt.free();
  return totalGames;
}

function getRegularBenchmarkSummary(db) {
  const stmt = db.prepare(`
    SELECT
      COUNT(*) AS total_games,
      COALESCE(SUM(move_count), 0) AS total_moves
    FROM games
  `);

  let summary = { totalGames: 0, totalMoves: 0 };
  if (stmt.step()) {
    const row = stmt.getAsObject();
    summary = {
      totalGames: Number(row.total_games ?? 0),
      totalMoves: Number(row.total_moves ?? 0),
    };
  }

  stmt.free();
  return summary;
}

function createGameDbAdapter(db, cacheNamespace) {
  const cache = cacheNamespace ? new MiniRedisCache(cacheNamespace) : new Map();
  const regularBenchmarkSummary = getRegularBenchmarkSummary(db);

  return {
    close() {
      db.close();
    },

    listGames() {
      const cached = cache.get('all');
      if (Array.isArray(cached) && cached.length > 0) {
        return cached;
      }

      const rows = rowsFromQuery(
        db,
        `
          SELECT id, event, year, white_player, black_player, result, move_count
          FROM games
          ORDER BY id
        `,
      );
      cache.set('all', rows);
      return rows;
    },

    getReplay(id, { useCache = true } = {}) {
      const cacheKey = `replay:${id}`;
      const cached = useCache && cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const row = rowsFromQuery(
        db,
        `
          SELECT moves_json, fens_json
          FROM games
          WHERE id = ${Number(id)}
          LIMIT 1
        `,
      )[0];

      if (!row) {
        return { moves: [], fens: [] };
      }

      const replay = {
        moves: JSON.parse(row.moves_json),
        fens: JSON.parse(row.fens_json),
      };
      if (useCache) cache.set(cacheKey, replay);
      return replay;
    },

    getRegularBenchmarkSummary() {
      return regularBenchmarkSummary;
    },

    listEcoLines() {
      const cached = cache.get('eco_lines');
      if (Array.isArray(cached)) {
        return cached;
      }

      const rows = rowsFromQuery(
        db,
        `
          SELECT id, eco_code, opening_name, variation_name, move_count, moves_json
          FROM eco_lines
          ORDER BY move_count ASC, id ASC
        `,
      ).map((row) => ({
        id: Number(row.id),
        eco_code: String(row.eco_code ?? ''),
        opening_name: String(row.opening_name ?? ''),
        variation_name: String(row.variation_name ?? ''),
        move_count: Number(row.move_count ?? 0),
        moves: JSON.parse(row.moves_json ?? '[]'),
      }));

      cache.set('eco_lines', rows);
      return rows;
    },
  };
}

export async function createGameDb({ dbUrl = `${import.meta.env.BASE_URL}data/anand.sqlite`, onProgress }) {
  const SQL = await initSqlJs({
    locateFile: (file) => `${import.meta.env.BASE_URL}${file}`,
  });

  for (let attempt = 0; attempt < 2; attempt++) {
    const url = attempt ? `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}v=${Date.now()}` : dbUrl;
    const bytes = await fetchSqliteBytes(url, onProgress);
    assertSqliteSignature(bytes);
    const digest = await globalThis.crypto?.subtle?.digest('SHA-256', bytes);
    const namespace = digest ? `games-v4:${Array.from(new Uint8Array(digest)).join('-')}` : null;
    const db = new SQL.Database(bytes);
    try {
      const total = countGames(db);
      if (total) {
        if (!db.exec("SELECT 1 FROM pragma_table_info('games') WHERE name = 'year'").length) {
          throw new Error('Outdated game database. Run npm run db:build and reload.');
        }
        onProgress?.({ phase: 'games', loaded: total, total });
        return createGameDbAdapter(db, namespace);
      }
    } catch (error) {
      db.close();
      throw error;
    }
    db.close();
  }
  throw new Error('SQLite contains no games. Run npm run db:build and restart the dev server.');
}

export async function createGameDbFromPgn({ pgnText, onProgress }) {
  const games = splitGames(String(pgnText ?? ''));
  if (!games.length) throw new Error('PGN file is empty.');
  const SQL = await initSqlJs({
    locateFile: (file) => `${import.meta.env.BASE_URL}${file}`,
  });
  const db = new SQL.Database();
  try {
    db.run(DB_SCHEMA);
    const stmt = db.prepare(INSERT_GAME);
    let inserted = 0;
    try {
      for (const [index, pgn] of games.entries()) {
        const row = gameRow(pgn, index);
        if (row[6] > 0) {
          row[0] = inserted++;
          stmt.run(row);
        }
        if ((index + 1) % 25 === 0 || index + 1 === games.length) {
          onProgress?.({ phase: 'parse', loaded: index + 1, total: games.length });
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
    } finally {
      stmt.free();
    }
    if (!inserted) throw new Error('Invalid PGN: no playable games found.');
    onProgress?.({ phase: 'games', loaded: inserted, total: inserted });
    // Each upload owns a private cache that expires with its database.
    return createGameDbAdapter(db, null);
  } catch (error) {
    db.close();
    throw error;
  }
}

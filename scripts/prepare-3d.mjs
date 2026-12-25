import { existsSync } from 'node:fs';

if (['carlsen', 'anand'].some((name) => !existsSync(`public/data/${name}.sqlite`))) {
  await import('./build-games-db.mjs');
}

# Muonium-Stack-Demo

Rust + WASM chess replay demo using Muonium stack concepts.

**[Live Demo](https://muonium-ai.github.io/Muonium-Stack-Demo/)**

## 3D chess

Choose **3D Chess** on the replay page or open `/Muonium-Stack-Demo/chess-3d/` on the local Vite server. For a standalone session after `npm ci`, run `npm run chess:3d`. The 3D page requires WebGL 2. The standalone command builds missing game databases on first launch and does not require Rust.

- Open the knight menu in the header or append `?sets=1` to preview Classic, Art Deco, Lotus Court, Glacier, Orbit and Nordic. Switching models keeps the current position and camera. The browser remembers your choice.
- Choose **Autoplay games** or append `?autoplay=1` to the 3D URL. Playback loops through Carlsen and then Anand. Filter by collection or shuffle the playlist. Enter a one-based game number and press Enter to jump.
- Adjust playback from 0.5× to 3×, pause, step through moves or skip games. **Return to game** restores the playable board.

- Select a piece and then a highlighted destination. Drag to orbit and scroll to zoom. Flip, Overhead and Reset view change the camera.
- Play White against Stockfish at depth 8 or choose Two players to share the board. Basic CPU appears if Stockfish cannot respond.
- Undo takes back the last turn against the computer or a single move in local play. Starting a new game clears the current game.
- The page imports Three.js r188 through the pinned `three188` alias. The physics playground keeps its own Three.js version.

### Export an MP4

Choose **Export MP4** in the 3D header (download icon on small screens). Autoplay exports the entire selected game. Live play exports the moves made up to the moment you open the dialog. Choose 720p or 1080p and a speed, then select **Create MP4** followed by **Download MP4**. Closing the dialog resumes a previously running replay.

The browser renders a silent 30 fps H.264 video locally using WebCodecs and Mediabunny. Use a browser with H.264 encoding on localhost or HTTPS. The export keeps the piece set and camera angle, fits the whole board in view, and includes a second each for the opening and closing positions. The file stays in memory until you download and close the dialog.

### 3D playback benchmark

Open the 3D page with `?benchmark=1` and keep the tab visible at a fixed size for about 31 seconds. For production measurements run `npm run build` and `npm run preview` first. The benchmark warms up the board and measures 36 half-moves at 3×, 36 with consecutive full animations, then 600 with one position per frame and no animation. Only 3× is a normal playback setting among these tests.

The results count Three.js render calls in browser animation frames. Active FPS and the 95th percentile frame interval exclude idle gaps. Average FPS includes them. Browser refresh rate, drawing buffer size and hardware affect results. These measurements exclude database startup and do not measure uncapped GPU throughput.

## What is implemented

- Browser-based chess replay UI with transport controls (start/prev/play/next/end), random autoplay, and PGN move viewer sync
- Move-arrow visualization with top-level toggle (`Move arrow`)
- Opening classification system powered by ECO lines:
	- Dedicated `eco_lines` table in generated SQLite datasets
	- Live opening name at game start and variant name as moves progress
	- Top-level toggle (`Opening names`), enabled by default
- Search modal with filters (White/Black/Year/text), direct game ID open/play, and result list
- Counts tab in search modal (players/tournaments/years with pagination)
- In-browser PGN upload (drag/drop or file picker), with parsing/import progress and in-memory SQLite creation
- Multi-dataset selector in header (`PGN`) for switching bundled datasets (Carlsen/Anand)
- Benchmarking tools:
	- Regular benchmark (SQLite reads, JSON decoding, Rust/WASM replay and final position checks, including browser yield time)
	- Visual benchmark (live progress, pause/resume, stop)
	- Hide button for benchmark panel
- Theme system with runtime switcher + persistence (Default, Midnight, Forest, Ocean, Sunset), including themed board/pieces/buttons
- Rust WASM replay engine integration and build-time PGN → SQLite generation
- Streamed SQLite loading in browser with progress updates
- Content-based browser cache for bundled games. Uploaded games stay in memory.
- MuonVec adapter seam for vector search over game metadata
- Grafeo adapter seam with `@grafeo-db/wasm` package

## Repository layout

- `wasm-core/` - Rust WASM chess parsing and replay engine
- `web/src/` - Frontend app, DB/cache/vector/graph adapters
- `chess/games/` - Source PGN datasets (Anand, Carlsen)
- `chess/eco.pgn` - ECO opening/variation reference lines used for live classification
- `vendor/` - Muonium and Grafeo submodule targets

## Isolated playground demo handoff

Physics playground handoff docs and runbooks are in:

- `simulations/playground/docs/README.md`

Quick commands:

```bash
make -C simulations/playground dev
make -C simulations/playground build
make -C simulations/playground bench
```

## Setup (macOS)

```bash
chmod +x scripts/setup.sh
./scripts/setup.sh
```

If your Rust installation is from Homebrew (without `rustup`), install rustup first so `wasm-pack` can find the `wasm32-unknown-unknown` target.

## Run

```bash
npm run dev
```

Open the local URL printed by Vite.

`npm run dev` no longer runs `db:build`. If PGN/DB generation changed, run:

```bash
npm run db:build
```

Stockfish WASM assets are synced locally to `public/stockfish/` during `npm run dev`, `npm run dev:full`, and `npm run build`.
To refresh them manually:

```bash
npm run stockfish:sync
```

Vite dev/preview are configured with COOP/COEP headers required by `stockfish.wasm` WebAssembly threads.
If you change Vite config, restart the dev server before testing Play tab engine status.

Or use full startup:

```bash
npm run dev:full
```

## Chess regression tests

Run `npm test` after installing dependencies. Run `npm run dev:full` on a fresh checkout or after the game schema changes. Existing SQLite files without a year column need a rebuild.

The importer reads the PGN Date tag for year filters and honors custom starting positions. An invalid move rejects the import and reports the game number. The previous dataset remains available.

## CLI Benchmark

Run the benchmark from terminal (defaults to Magnus Carlsen dataset):

```bash
npm run bench:cli
```

Options:

```bash
npm run bench:cli -- --dataset carlsen --mode parse --limit 0
```

- `--dataset`: `carlsen` (default), `anand`, or absolute path to `.sqlite`
- `--mode`: `summary`, `parse` (default), or `replay`
- `--limit`: number of games to benchmark (`0` means all games)

## Rust CLI Benchmark

Native Rust benchmark (default: Magnus Carlsen PGN):

```bash
npm run bench:rust
```

Options:

```bash
npm run bench:rust -- --dataset carlsen --mode replay --limit 1000
```

- `--dataset`: `carlsen` (default), `anand`, or path to `.pgn`
- `--mode`: `parse` (default) or `replay`
- `--limit`: number of games to benchmark (`0` means all games)

## Stockfish Benchmark

Run PGN parsing + Stockfish search benchmark (default: first Carlsen game, depth 1):

```bash
npm run bench:stockfish
```

Options:

```bash
npm run bench:stockfish -- --dataset carlsen --games 3 --game-index 0 --depth 4
```

- `--dataset`: `carlsen` (default), `anand`, or path to `.pgn`
- `--games`: number of games to benchmark (default `1`)
- `--game-index`: start index within dataset (default `0`)
- `--depth`: Stockfish search depth per game (default `1`)
- `--engine`: engine binary path/name (default `stockfish`)

## Make Tasks

```bash
make build
make dev
```

`make build`/`npm run build` now generate `public/data/anand.sqlite` from PGN first, then build WASM + web assets.

## Notes

- Submodule URLs for Muonium repositories are configured in `.gitmodules`.
- If private repository access is required, authenticate Git before running setup.
- Grafeo source is included as a submodule target and browser bindings are added via npm.

import { Autoplay } from './autoplay.js';
import { Chess } from 'chess.js';
import { createStockfishService } from '../web/src/stockfish.js';
import { createBoard } from './board.js';
import { setupGallery } from './gallery.js';

const $ = (id) => document.getElementById(id);
const paths = {
  play: 'M6 4 20 12 6 20Z',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  prev: 'M5 5v14M19 5 8 12l11 7Z',
  next: 'M19 5v14M5 5l11 7-11 7Z',
  back: 'm15 5-7 7 7 7',
  forward: 'm9 5 7 7-7 7',
  out: 'M5 19 19 5M6 5h13v13',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  flip: 'M3 8h17l-4-4M21 16H4l4 4',
  top: 'M3 3h18v18H3zM3 12h18M12 3v18',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  cpu: 'M3 4h18v13H3zM12 17v4M8 21h8',
  people: 'M2 20v-2a5 4 0 0 1 12 0v2M8 4a3.5 3.5 0 1 0 .01 0M16 4a3.5 3.5 0 0 1 0 7M17 14q5 1 5 6',
  history: 'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v6l3 2',
  undo: 'M9 5 3 11l6 6M4 11h9q8 0 8 8',
  plus: 'M12 4v16M4 12h16',
};
for (const i of document.querySelectorAll('[data-icon]')) {
  i.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[i.dataset.icon]}"/></svg>`;
}

const game = new Chess();
const engine = createStockfishService();
const icons = { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕' };
let computer = true,
  selected = null,
  generation = 0,
  fallback = false;
let board, player;
let watching = false;
try {
  board = createBoard(document.querySelector('canvas'), select);
} catch (error) {
  $('status').textContent = 'WebGL 2 unavailable. Try 2D replay.';
  throw error;
}

setupGallery(board);

function status() {
  const side = game.turn() === 'w' ? 'White' : 'Black';
  if (game.isCheckmate()) return `Checkmate · ${side === 'White' ? 'Black' : 'White'} wins`;
  if (game.isStalemate()) return 'Draw · Stalemate';
  if (game.isInsufficientMaterial()) return 'Draw · Insufficient material';
  if (game.isThreefoldRepetition()) return 'Draw · Threefold repetition';
  if (game.isDraw()) return 'Draw · Fifty-move rule';
  const thinking = computer && game.turn() === 'b';
  const turn = thinking ? 'Computer thinking…' : side + ' to move';
  return game.inCheck() ? 'Check · ' + turn : turn;
}

function render(animate = false) {
  if (watching) return;
  const history = game.history({ verbose: true });
  showPosition(game, history, status(), game.isGameOver(), animate);
  $('cpu').setAttribute('aria-pressed', computer);
  $('local').setAttribute('aria-pressed', !computer);
  $('b').querySelector('strong').textContent = computer
    ? fallback
      ? 'Basic CPU'
      : 'Stockfish'
    : 'Player 2';
  $('w').querySelector('strong').textContent = computer ? 'You' : 'Player 1';
  $('undo').disabled = !history.length;
}

function showPosition(position, history, message, finished, animate) {
  board.update(position, selected, history.at(-1), animate);
  $('status').classList.toggle('black', position.turn() === 'b');
  $('status').textContent = message;
  for (const side of ['w', 'b']) {
    $(side).classList.toggle('active', !finished && position.turn() === side);
    $(side).querySelector('.taken').textContent = history
      .filter((m) => m.color === side && m.captured)
      .map((m) => icons[m.captured])
      .join('');
  }
  $('count').textContent = history.length;
  const list = $('moves');
  list.replaceChildren();
  for (let i = 0; i < history.length; i += 2) {
    const row = document.createElement('div');
    const number = document.createElement('span');
    number.textContent = i / 2 + 1 + '.';
    row.append(number, history[i].san);
    if (history[i + 1]) {
      const black = document.createElement('div');
      black.textContent = history[i + 1].san;
      row.append(black);
    }
    list.append(row);
  }
  list.scrollTop = list.scrollHeight;
}

function select(square) {
  if (watching) return;
  if (game.isGameOver() || (computer && game.turn() === 'b')) return;
  const target =
    selected && game.moves({ square: selected, verbose: true }).find((m) => m.to === square);
  if (target?.promotion) {
    $('promotion').dataset.to = square;
    $('promotion').showModal();
  } else if (target) {
    play(target);
  } else {
    selected = square && square !== selected && game.get(square)?.color === game.turn() ? square : null;
    board.update(game, selected, game.history({ verbose: true }).at(-1));
  }
}

for (const type of ['q', 'r', 'b', 'n']) {
  const button = document.createElement('button');
  button.value = type;
  button.textContent = icons[type];
  $('promotion').querySelector('form').append(button);
}
$('promotion').onclose = () => {
  const promotion = $('promotion').returnValue;
  $('promotion').returnValue = '';
  if (promotion) play({ from: selected, to: $('promotion').dataset.to, promotion });
};

function play(move) {
  game.move(move);
  selected = null;
  render(true);
  if (computer && game.turn() === 'b' && !game.isGameOver()) reply(++generation);
}

async function reply(token) {
  const uciMoves = game.history({ verbose: true }).map((m) => m.lan);
  await new Promise((resolve) => setTimeout(resolve, 350));
  if (token !== generation) return;
  let move;
  try {
    if (!(await engine.init())) throw new Error(engine.getLastError());
    if (token !== generation) return;
    const { bestMove } = await engine.getBestMove({ uciMoves, depth: 8 });
    if (token !== generation) return;
    move = game.moves({ verbose: true }).find((m) => m.lan === bestMove);
    if (!move) throw new Error('Invalid engine reply');
    fallback = false;
  } catch (error) {
    if (token !== generation) return;
    console.warn('Stockfish unavailable, using local move selection', error);
    fallback = true;
    const legal = game.moves({ verbose: true });
    move =
      legal.find((m) => m.san.endsWith('#')) ??
      legal.find((m) => m.captured) ??
      legal[Math.floor(Math.random() * legal.length)];
  }
  play(move);
}

function reset(mode) {
  generation++;
  computer = mode;
  game.reset();
  selected = null;
  render();
}

function requestGame(mode) {
  if (!game.history().length || game.isGameOver()) return reset(mode);
  $('confirm').returnValue = '';
  $('confirm').onclose = () => {
    if ($('confirm').returnValue === 'ok') reset(mode);
  };
  $('confirm').showModal();
}

$('new').onclick = () => requestGame(computer);
$('cpu').onclick = () => {
  if (!computer) requestGame(true);
};
$('local').onclick = () => {
  if (computer) requestGame(false);
};
$('undo').onclick = () => {
  generation++;
  selected = null;
  game.undo();
  if (computer && game.turn() === 'b') game.undo();
  render();
};
$('flip').onclick = board.flip;
$('top').onclick = board.top;
$('reset').onclick = board.reset;
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled) $('full').hidden = true;
render();

function displayReplay(current, animate) {
  const { info, index, history, moves, position, finished, playing, games } = current;
  const side = position.turn() === 'w' ? 'White' : 'Black';
  const result = { '1-0': 'White wins', '0-1': 'Black wins', '1/2-1/2': 'Draw' }[info.result];
  const message = finished
    ? (result || 'Game over') + ' · ' + info.result
    : (playing ? '' : 'Paused · ') + side + ' to move';
  $('w').querySelector('strong').textContent = info.white_player;
  $('b').querySelector('strong').textContent = info.black_player;
  $('event').textContent = [info.year, info.event].filter(Boolean).join(' · ');
  $('event').title = $('event').textContent;
  $('number').max = games.length;
  if (document.activeElement !== $('number')) $('number').value = index + 1;
  $('total').textContent = 'of ' + games.length.toLocaleString('en-US');
  $('ply').textContent = history.length + ' / ' + moves.length;
  $('pause').textContent = playing ? 'Pause' : 'Play';
  $('back').disabled = !history.length;
  showPosition(position, history, message, finished, animate);
}

function queue() {
  player.queue($('collection').value, $('shuffle').getAttribute('aria-pressed') === 'true');
}

function exitReplay() {
  player?.close();
  player = null;
  watching = false;
  document.querySelector('aside').classList.remove('watching');
  $('library').hidden = $('transport').hidden = true;
  $('watch').querySelector('span').textContent = 'Autoplay games';
  render();
}

$('watch').onclick = async () => {
  if (player) return exitReplay();
  const databases = {};
  const label = $('watch').querySelector('span');
  $('watch').disabled = true;
  $('exportGame').disabled = true;
  try {
    const { createGameDb } = await import('../web/src/db.js');
    for (const source of ['carlsen', 'anand']) {
      label.textContent = 'Loading ' + (source === 'carlsen' ? 'Carlsen…' : 'Anand…');
      databases[source] = await createGameDb({
        dbUrl: `${import.meta.env.BASE_URL}data/${source}.sqlite`,
      });
    }
    player = new Autoplay(databases, displayReplay, (error) => {
      console.error(error);
      $('status').textContent = 'Replay failed · Try the next game';
      $('pause').textContent = 'Play';
    });
    player.delay = Number($('speed').value);
    selected = null;
    watching = true;
    document.querySelector('aside').classList.add('watching');
    $('library').hidden = $('transport').hidden = false;
    label.textContent = 'Return to game';
    if (benchmark) {
      player.playing = false;
      queue();
      const { runBenchmark } = await import('./benchmark.js');
      await runBenchmark(board, player, displayReplay).catch((error) => {
        console.error(error);
        $('status').textContent = 'Benchmark stopped · ' + error.message;
      });
    } else queue();
  } catch (error) {
    console.error(error);
    if (!player) for (const db of Object.values(databases)) db.close();
    exitReplay();
    $('status').textContent = 'Library unavailable · Run npm run db:build';
  } finally {
    $('watch').disabled = false;
    $('exportGame').disabled = false;
  }
};

$('collection').onchange = queue;
$('shuffle').onclick = () => {
  const button = $('shuffle');
  button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
  queue();
};
$('speed').onchange = () => {
  player.delay = Number($('speed').value);
  player.refresh();
};
$('number').onkeydown = (e) => {
  if (e.key === 'Enter') e.target.blur();
};
$('number').onchange = (e) => {
  if (e.target.value && e.target.validity.valid) player.open(e.target.valueAsNumber - 1);
  e.target.value = player.index + 1;
};
$('number').onblur = () => {
  if (player) $('number').value = player.index + 1;
};
$('pause').onclick = () => {
  player.playing = !player.playing;
  player.refresh();
};
$('prevGame').onclick = () => player.open(player.index - 1);
$('nextGame').onclick = () => player.open(player.index + 1);
for (const [id, direction] of [
  ['back', -1],
  ['forward', 1],
]) {
  $(id).onclick = () => {
    player.playing = false;
    player.step(direction);
  };
}

const params = new URLSearchParams(location.search);
const benchmark = params.get('benchmark') === '1';
if (benchmark || params.get('autoplay') === '1') $('watch').click();
if (!benchmark && params.get('sets') === '1') $('chooseSet').click();

const videoDialog = $('videoDialog');
let snapshot, encoding, downloadUrl, resumeReplay;

function describeVideo() {
  const count = snapshot.moves.length;
  const seconds = 2 + (count * Number($('videoSpeed').value)) / 1000;
  $('videoStatus').textContent = count
    ? `${count} moves · ${seconds.toFixed(1)} seconds · 30 fps · Silent`
    : 'Play a move or choose Autoplay games to export a replay.';
  $('makeVideo').disabled = !count;
}

$('exportGame').onclick = () => {
  resumeReplay = player?.playing;
  if (player) {
    player.playing = false;
    player.refresh();
  }
  snapshot = {
    moves: player ? [...player.moves] : game.history(),
    white: $('w').querySelector('strong').textContent,
    black: $('b').querySelector('strong').textContent,
    event: player ? $('event').textContent : 'Muonium Chess',
    result: player
      ? player.info.result
      : game.isCheckmate()
        ? game.turn() === 'w'
          ? '0-1'
          : '1-0'
        : game.isDraw()
          ? '1/2-1/2'
          : '',
    view: board.getView(),
  };
  $('videoGame').textContent =
    snapshot.white + ' vs ' + snapshot.black + (player ? ' · Full replay' : ' · Moves played so far');
  $('videoSpeed').value = String(player?.delay ?? 900);
  $('makeVideo').hidden = false;
  $('saveVideo').hidden = true;
  $('resolution').disabled = $('videoSpeed').disabled = false;
  describeVideo();
  videoDialog.showModal();
};
$('videoSpeed').onchange = describeVideo;

function cancelVideo() {
  if (encoding) encoding.abort();
  else videoDialog.close();
}
$('cancelVideo').onclick = cancelVideo;
videoDialog.oncancel = (e) => {
  e.preventDefault();
  cancelVideo();
};
videoDialog.onclose = () => {
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = null;
  snapshot = null;
  if (resumeReplay && player) {
    player.playing = true;
    player.refresh();
  }
};

$('makeVideo').onclick = async () => {
  encoding = new AbortController();
  const progress = $('videoProgress');
  const status = $('videoStatus');
  progress.value = 0;
  progress.hidden = false;
  $('cancelVideo').textContent = 'Cancel';
  $('makeVideo').disabled = $('resolution').disabled = $('videoSpeed').disabled = true;
  status.textContent = 'Preparing the video…';
  try {
    const { exportVideo } = await import('./video.js');
    const blob = await exportVideo(
      snapshot,
      Number($('resolution').value),
      Number($('videoSpeed').value),
      encoding.signal,
      (value) => {
        progress.value = value;
        status.textContent =
          value === 1 ? 'Finishing MP4…' : 'Rendering · ' + Math.floor(value * 100) + '%';
      },
    );
    encoding.signal.throwIfAborted();
    downloadUrl = URL.createObjectURL(blob);
    $('saveVideo').href = downloadUrl;
    $('saveVideo').download =
      ('Chess-' + snapshot.white + '-vs-' + snapshot.black).replace(/[^\p{L}\p{N}-]+/gu, '-') + '.mp4';
    $('makeVideo').hidden = true;
    $('saveVideo').hidden = false;
    status.textContent = 'Ready to download · ' + (blob.size / 1e6).toFixed(1) + ' MB';
  } catch (error) {
    status.textContent = encoding.signal.aborted
      ? 'Export canceled.'
      : 'Export failed. ' + error.message;
    $('makeVideo').disabled = $('resolution').disabled = $('videoSpeed').disabled = false;
  } finally {
    encoding = null;
    progress.hidden = true;
    $('cancelVideo').textContent = 'Close';
  }
};

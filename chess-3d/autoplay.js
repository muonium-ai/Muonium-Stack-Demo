import { Chess } from 'chess.js';

// Keep only the current replay in memory, even when playing the entire library.
export class Autoplay {
  constructor(databases, onFrame, onError) {
    this.databases = databases;
    this.onFrame = onFrame;
    this.onError = onError;
    this.delay = 900;
    this.playing = true;
    this.library = Object.entries(databases).flatMap(([source, db]) =>
      db.listGames().map((game) => ({ ...game, source })),
    );
  }

  queue(source, shuffle) {
    this.games = this.library.filter((game) => source === 'all' || game.source === source);
    if (shuffle) {
      for (let i = this.games.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.games[i], this.games[j]] = [this.games[j], this.games[i]];
      }
    }
    this.open(0);
  }

  open(index) {
    this.index = (index + this.games.length) % this.games.length;
    this.info = this.games[this.index];
    const { moves, fens } = this.databases[this.info.source].getReplay(this.info.id, {
      useCache: false,
    });
    this.position = new Chess(fens[0]);
    this.moves = moves;
    this.history = [];
    this.refresh();
  }

  get finished() {
    return this.history.length === this.moves.length;
  }

  step(direction) {
    if (direction < 0) {
      if (!this.history.length) return;
      this.position.undo();
      this.history.pop();
    } else {
      if (this.finished) return this.open(this.index + 1);
      this.history.push(this.position.move(this.moves[this.history.length]));
    }
    this.refresh(direction > 0);
  }

  refresh(animate = false) {
    clearTimeout(this.timer);
    this.onFrame(this, animate);
    if (!this.playing) return;
    this.timer = setTimeout(
      () => {
        try {
          this.step(1);
        } catch (error) {
          this.playing = false;
          this.onError(error);
        }
      },
      this.finished ? 2200 : this.delay,
    );
  }

  close() {
    clearTimeout(this.timer);
    this.playing = false;
    for (const db of Object.values(this.databases)) db.close();
  }
}

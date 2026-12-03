// Boot and the one loop: the clock ticks once a second while a round is being
// played, and every render paints the state. The game moves between four phases:
// how-to-play, play, round end and game over.
//
// ?seed=N fixes the phrase and thread shuffle. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_ROUND_LOST,
  EVENT_ROUND_SOLVED,
  PHASE_GAME_OVER,
  PHASE_HOWTO,
  PHASE_PLAY,
  PHASE_ROUND_END,
  createGame,
} from './state.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const stage = document.getElementById('stage');
const game = createGame(createRandom(seed));
let paused = false;
/** When the how-to panel was opened mid-round, Start returns to that round. */
let returnToPlay = false;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

game.state.best = readBest();

function refreshBest() {
  if (game.state.score > game.state.best) {
    game.state.best = game.state.score;
    saveBest(game.state.best);
  }
}

/** The first thread still unsolved, so a bare letter key always has a target. */
function firstOpenGlyph() {
  if (game.state.cipher === null) return null;
  const open = game.state.cipher.threads.find((thread) => thread.guessed === null);
  return open === undefined ? null : open.glyph;
}

const renderer = createRenderer(stage, {
  onStart() {
    if (returnToPlay) {
      returnToPlay = false;
      game.state.phase = PHASE_PLAY;
      paused = false;
      renderer.render(game.state);
      renderer.announce('Playing.');
      return;
    }
    game.startGame();
    paused = false;
    renderer.clearSelection();
    renderer.render(game.state);
    renderer.announce('Playing. Guess the letter behind a thread.');
  },
  onNext() {
    game.nextRound();
    paused = false;
    renderer.clearSelection();
    renderer.render(game.state);
  },
  onPlayAgain() {
    game.startGame();
    paused = false;
    renderer.clearSelection();
    renderer.render(game.state);
  },
  onGuessLetter(letter) {
    const glyph = renderer.selectedGlyph ?? firstOpenGlyph();
    if (glyph === null) return;
    game.guess(glyph, letter);
    refreshBest();
    renderer.render(game.state);
  },
  onHint() {
    game.hint();
    refreshBest();
    renderer.render(game.state);
  },
  onShowHowto() {
    returnToPlay = game.state.phase === PHASE_PLAY;
    if (returnToPlay) paused = true;
    game.state.phase = PHASE_HOWTO;
    renderer.render(game.state);
  },
});

function runShot(name) {
  stageShot(name, game);
  refreshBest();
  let painted = 0;
  function paint() {
    renderer.render(game.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();

  function startFromOverlay() {
    if (game.state.phase === PHASE_HOWTO) {
      if (returnToPlay) {
        returnToPlay = false;
        game.state.phase = PHASE_PLAY;
        paused = false;
      } else {
        game.startGame();
        paused = false;
        renderer.clearSelection();
      }
    } else if (game.state.phase === PHASE_ROUND_END) {
      game.nextRound();
      paused = false;
      renderer.clearSelection();
    } else if (game.state.phase === PHASE_GAME_OVER) {
      game.startGame();
      paused = false;
      renderer.clearSelection();
    }
    renderer.render(game.state);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) startFromOverlay();
    else if (actions & ACTION_HINT) {
      game.hint();
      refreshBest();
      renderer.render(game.state);
    } else if (actions & ACTION_PAUSE && game.state.phase === PHASE_PLAY) {
      paused = !paused;
      renderer.announce(paused ? 'Paused.' : 'Playing.');
      renderer.render(game.state);
    }
    const letter = input.takeLetter();
    if (letter !== null && game.state.phase === PHASE_PLAY && !paused) {
      const glyph = renderer.selectedGlyph ?? firstOpenGlyph();
      if (glyph !== null) {
        game.guess(glyph, letter);
        refreshBest();
        renderer.render(game.state);
      }
    }
  }

  // Input is polled ten times a second so a keypress answers at once; the clock
  // ticks on its own one-second interval.
  window.setInterval(handleActions, 100);
  window.setInterval(() => {
    if (game.state.phase === PHASE_PLAY && !paused) {
      const events = game.tick();
      if (events & (EVENT_ROUND_SOLVED | EVENT_ROUND_LOST)) refreshBest();
      renderer.render(game.state);
    }
  }, 1000);

  // Leaving the tab pauses a running round rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state.phase === PHASE_PLAY) paused = true;
  });

  renderer.announce('Loomcode. Press Enter or click Start weaving to play.');
  renderer.render(game.state);
}

if (shot) runShot(shot);
else runGame();

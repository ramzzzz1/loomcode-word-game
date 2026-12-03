// The game's state, with no drawing and no browser in it: which round is being
// played, the cipher of that round, the threads left, the score, the clock, and
// the history of guesses. step() ticks the clock; the caller reacts to the events
// it returns. Nothing here allocates after createGame returns.

import { ROUNDS, ROUND_SECONDS, SCORE, THREADS } from './config.js';
import { PHRASES_BY_ROUND } from './phrases.js';
import { pick } from './random.js';
import { cipherSolved, guessLetter, revealedCount, useHint, weaveCipher } from './cipher.js';

export const EVENT_NONE = 0;
export const EVENT_RIGHT = 1;
export const EVENT_WRONG = 2;
export const EVENT_ROUND_SOLVED = 4;
export const EVENT_ROUND_LOST = 8;
export const EVENT_HINT = 16;
export const EVENT_GAME_OVER = 32;

export const PHASE_HOWTO = 'howto';
export const PHASE_PLAY = 'play';
export const PHASE_ROUND_END = 'round-end';
export const PHASE_GAME_OVER = 'game-over';

export function createGame(random) {
  const state = {
    phase: PHASE_HOWTO,
    round: 1,
    score: 0,
    best: 0,
    threadsLeft: THREADS,
    secondsLeft: ROUND_SECONDS,
    cipher: null,
    roundScore: 0,
    roundSolved: false,
    lastGuess: null,
    hintUsed: false,
    totalLetters: 0,
    lettersShown: 0,
  };

  function startRound(round) {
    state.round = round;
    state.threadsLeft = THREADS;
    state.secondsLeft = ROUND_SECONDS;
    state.roundScore = 0;
    state.roundSolved = false;
    state.lastGuess = null;
    state.hintUsed = false;
    state.cipher = weaveCipher(pick(random, PHRASES_BY_ROUND[round - 1]), random);
    state.totalLetters = state.cipher.phrase.replace(/ /g, '').length;
    state.lettersShown = revealedCount(state.cipher);
    state.phase = PHASE_PLAY;
  }

  function startGame() {
    state.score = 0;
    startRound(1);
  }

  function addPoints(points) {
    state.score = Math.max(0, state.score + points);
    state.roundScore = Math.max(0, state.roundScore + points);
  }

  function finishRound(solved) {
    state.roundSolved = solved;
    if (solved) {
      const timeBonus = Math.round(state.secondsLeft) * SCORE.perSecondLeft;
      addPoints(SCORE.roundSolved + timeBonus);
    }
    state.phase = PHASE_ROUND_END;
    return solved && state.round === ROUNDS ? EVENT_GAME_OVER : EVENT_NONE;
  }

  /** Guess `letter` for the thread wearing `glyph`. Returns the events that fired. */
  function guess(glyph, letter) {
    if (state.phase !== PHASE_PLAY || state.cipher === null) return EVENT_NONE;
    const result = guessLetter(state.cipher, glyph, letter);
    state.lastGuess = { glyph, letter, outcome: result.outcome, points: result.points };
    state.lettersShown = revealedCount(state.cipher);
    if (result.outcome === 'repeat') return EVENT_NONE;
    if (result.outcome === 'wrong') {
      addPoints(result.points);
      state.threadsLeft -= 1;
      if (state.threadsLeft <= 0) {
        finishRound(false);
        return EVENT_WRONG | EVENT_ROUND_LOST;
      }
      return EVENT_WRONG;
    }
    addPoints(result.points);
    if (result.outcome === 'solved') {
      const over = finishRound(true);
      return EVENT_RIGHT | EVENT_ROUND_SOLVED | over;
    }
    return EVENT_RIGHT;
  }

  /** Reveal one thread for the hint cost. Returns the events that fired. */
  function hint() {
    if (state.phase !== PHASE_PLAY || state.cipher === null) return EVENT_NONE;
    if (state.score < SCORE.hintCost) return EVENT_NONE;
    const thread = useHint(state.cipher);
    if (thread === null) return EVENT_NONE;
    addPoints(-SCORE.hintCost);
    state.hintUsed = true;
    state.lastGuess = { glyph: thread.glyph, letter: thread.letter, outcome: 'hint', points: -SCORE.hintCost };
    state.lettersShown = revealedCount(state.cipher);
    if (cipherSolved(state.cipher)) {
      const over = finishRound(true);
      return EVENT_HINT | EVENT_ROUND_SOLVED | over;
    }
    return EVENT_HINT;
  }

  /** One second of clock. Returns EVENT_ROUND_LOST when time runs out. */
  function tick() {
    if (state.phase !== PHASE_PLAY) return EVENT_NONE;
    state.secondsLeft = Math.max(0, state.secondsLeft - 1);
    if (state.secondsLeft === 0) {
      finishRound(false);
      return EVENT_ROUND_LOST;
    }
    return EVENT_NONE;
  }

  function nextRound() {
    if (state.round >= ROUNDS) {
      state.phase = PHASE_GAME_OVER;
      return;
    }
    startRound(state.round + 1);
  }

  return { state, startGame, startRound, guess, hint, tick, nextRound };
}

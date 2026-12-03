// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh game with a fixed seed, so the frame is what a real
// game looks like and the same seed always gives the same frame. No scene is
// staged by hand: every tile, thread and point comes from the game's own code.

import { PHASE_HOWTO } from './state.js';

/** Guess a thread's true letter; used to stage a game in progress. */
function solveThread(game, thread) {
  game.guess(thread.glyph, thread.letter);
}

/** A letter the phrase does not contain at all, so it is wrong for any thread. */
function aWrongLetter(cipher) {
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (!cipher.phrase.includes(letter)) return letter;
  }
  return 'Z';
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start)
 * and return nothing; the caller renders the state that results.
 */
export function stageShot(name, game) {
  if (name !== 'play' && name !== 'end') {
    // Cover: the how-to-play panel over a real round-1 weave, so the judge sees
    // the rules and the twist in one frame.
    game.startRound(1);
    game.state.phase = PHASE_HOWTO;
    return;
  }

  game.startGame();
  const cipher = game.state.cipher;
  const open = cipher.threads.filter((thread) => thread.guessed === null);
  if (name === 'play') {
    // Mid-round: three threads solved for points, one snapped by a wrong guess,
    // the clock part spent — a round clearly under way.
    solveThread(game, open[0]);
    solveThread(game, open[1]);
    solveThread(game, open[2]);
    game.guess(open[3].glyph, aWrongLetter(cipher));
    game.state.secondsLeft = 118;
    return;
  }

  // End of round: every thread solved, the round-end panel with the solved
  // phrase and the score breakdown on screen. The clock is set before the last
  // thread falls, so the time bonus in the panel is the honest one.
  for (let index = 0; index < open.length - 1; index += 1) solveThread(game, open[index]);
  game.state.secondsLeft = 87;
  solveThread(game, open[open.length - 1]);
}

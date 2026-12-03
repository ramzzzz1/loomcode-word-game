// The wordplay itself: a phrase woven into coloured threads. Every distinct letter
// of the phrase hides behind one thread (a glyph + a colour); the player guesses
// which letter each thread stands for. A thread solved right frees every tile that
// wears it; a thread guessed wrong snaps. Nothing here touches the screen: it only
// knows letters, threads and guesses.

import { ANCHORS, GLYPHS, SCORE, THREAD_COLORS } from './config.js';
import { shuffled } from './random.js';

/** The result of one guess: what happened, and how many points it is worth. */
export const GUESS_RIGHT = 'right';
export const GUESS_WRONG = 'wrong';
export const GUESS_REPEAT = 'repeat';
export const GUESS_SOLVED = 'solved';

/**
 * Weave `phrase` into threads. `random` shuffles which glyph each letter wears, so
 * the same phrase looks different every game. Returns the cipher: one thread per
 * distinct letter, each with its glyph, colour, frequency, the letter it hides,
 * the letter guessed for it (or null), and the letters already tried and wrong.
 */
export function weaveCipher(phrase, random) {
  const letters = [];
  const counts = new Map();
  for (const char of phrase) {
    if (char === ' ') continue;
    counts.set(char, (counts.get(char) ?? 0) + 1);
    if (!letters.includes(char)) letters.push(char);
  }
  const glyphs = shuffled(random, GLYPHS);
  const threads = letters.map((letter, index) => ({
    letter,
    glyph: glyphs[index],
    color: THREAD_COLORS[index % THREAD_COLORS.length],
    count: counts.get(letter),
    guessed: null,
    wrongTries: [],
    anchor: false,
  }));

  // Two anchors, free: the most frequent letters start revealed, so the player is
  // never staring at a wall of glyphs with no way in.
  const byFrequency = threads.slice().sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter));
  for (let index = 0; index < Math.min(ANCHORS, byFrequency.length); index += 1) {
    byFrequency[index].guessed = byFrequency[index].letter;
    byFrequency[index].anchor = true;
  }
  return { phrase, threads };
}

/** The thread hiding `letter`, or null when the phrase has no such letter. */
export function threadForLetter(cipher, letter) {
  for (const thread of cipher.threads) if (thread.letter === letter) return thread;
  return null;
}

/** The thread wearing `glyph`, or null. */
export function threadForGlyph(cipher, glyph) {
  for (const thread of cipher.threads) if (thread.glyph === glyph) return thread;
  return null;
}

/** True when every thread of the cipher has been guessed right. */
export function cipherSolved(cipher) {
  return cipher.threads.every((thread) => thread.guessed === thread.letter);
}

/** How many letters of the phrase are showing (anchors plus solved threads). */
export function revealedCount(cipher) {
  let shown = 0;
  for (const thread of cipher.threads) if (thread.guessed === thread.letter) shown += thread.count;
  return shown;
}

/**
 * Guess that the thread wearing `glyph` stands for `letter`. Returns the outcome
 * and the points it earns (negative for a wrong guess). A letter already given to
 * another thread, a repeat of a wrong try, and a guess on a solved thread are all
 * repeats: they cost nothing and change nothing.
 */
export function guessLetter(cipher, glyph, letter) {
  const thread = threadForGlyph(cipher, glyph);
  if (thread === null || thread.guessed !== null) return { outcome: GUESS_REPEAT, points: 0, thread };
  for (const other of cipher.threads) {
    if (other.guessed === letter) return { outcome: GUESS_REPEAT, points: 0, thread };
  }
  if (thread.wrongTries.includes(letter)) return { outcome: GUESS_REPEAT, points: 0, thread };
  if (thread.letter === letter) {
    thread.guessed = letter;
    const points = SCORE.perThread + SCORE.perOccurrence * thread.count;
    return { outcome: cipherSolved(cipher) ? GUESS_SOLVED : GUESS_RIGHT, points, thread };
  }
  thread.wrongTries.push(letter);
  return { outcome: GUESS_WRONG, points: SCORE.wrongGuess, thread };
}

/**
 * Spend a hint: reveal the most frequent unsolved thread, for a points cost. The
 * caller checks the cost; this only does the reveal. Returns the thread, or null
 * when nothing is left to reveal.
 */
export function useHint(cipher) {
  const open = cipher.threads.filter((thread) => thread.guessed === null);
  if (open.length === 0) return null;
  open.sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter));
  const thread = open[0];
  thread.guessed = thread.letter;
  return thread;
}

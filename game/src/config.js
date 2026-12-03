// Every tuning number and colour in one place. LOOMCODE plays in a fixed 1280x720
// logical area; the page scales it to the window, so no rule below depends on the
// screen size.
export const FIELD = { width: 1280, height: 720 };

/** A game is this many rounds; each round hides one phrase behind its threads. */
export const ROUNDS = 5;
/** Seconds on the clock for one round. */
export const ROUND_SECONDS = 150;
/** Threads a player may snap in one round before the round is lost. */
export const THREADS = 3;
/** Anchor letters revealed for free when a round starts. */
export const ANCHORS = 2;

/** Points for solving one thread: a flat part plus a part per hidden letter it frees. */
export const SCORE = {
  perOccurrence: 10,
  perThread: 15,
  wrongGuess: -10,
  hintCost: 40,
  roundSolved: 100,
  perSecondLeft: 2,
};

/** The glyphs a hidden letter can wear. Each is paired with a thread colour below. */
export const GLYPHS = ['◆', '●', '▲', '■', '✚', '✦', '⬟', '⬢', '✕', '❖', '⬥', '⬣', '✜', '◐', '⬡', '✤', '⬤', '⬧', '✛', '⬫', '◈', '⬙', '✢', '⬬', '⬭', '⬮'];

/** One thread colour per glyph, in the same order as GLYPHS. */
export const THREAD_COLORS = [
  '#f2c94c', '#4fc3f7', '#e5534b', '#7ee787', '#c792ea', '#ff9f6e',
  '#5eead4', '#f472b6', '#a3e635', '#fbbf24', '#38bdf8', '#fb7185',
  '#34d399', '#facc15', '#818cf8', '#f472b6', '#22d3ee', '#fb923c',
  '#a78bfa', '#4ade80', '#f87171', '#60a5fa', '#e879f9', '#fde047',
  '#2dd4bf', '#fda4af',
];

export const PALETTE = {
  backdrop: '#14101f',
  board: '#1d1830',
  panel: '#261f3d',
  panelEdge: '#3a2f5e',
  tile: '#2e2547',
  tileEdge: '#4a3d73',
  text: '#f4f1ff',
  muted: '#a89ec7',
  gold: '#f2c94c',
  green: '#7ee787',
  red: '#ff6b6b',
  blue: '#4fc3f7',
  hint: '#c792ea',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total is kept between visits (this browser only). */
export const BEST_KEY = 'loomcode.best';

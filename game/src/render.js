// Drawing only: the game's state and the current phase in, DOM out. The stage is
// a fixed 1280x720 box scaled to the window, so text stays crisp at any size.
// Feedback follows the game-feel tiers: a solved thread pops its tiles (small
// overshoot, back ease), a snapped thread shakes the board, a solved round flashes
// the stage gold-green. Every effect returns to its rest state on its own.

import { PHASE_GAME_OVER, PHASE_HOWTO, PHASE_PLAY, PHASE_ROUND_END } from './state.js';
import { ROUNDS, SCORE, THREADS } from './config.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const HOWTO_RULES = [
  '<b>Every hidden word is woven into threads.</b> Each letter hides behind one coloured thread — a glyph like ◆ or ●. The same thread always means the same letter.',
  '<b>Guess the letter behind a thread.</b> Click a thread (or a tile), then type a letter or tap the alphabet. Right: every tile wearing that thread unravels, with points. Wrong: a thread snaps.',
  '<b>Three snapped threads end the round.</b> The frequency count (×n) under each thread is your clue — in English, E and T show up most. Two anchor letters start revealed, free.',
  '<b>Solve the whole phrase before the clock runs out.</b> Faster rounds pay a time bonus. Five rounds, longer weaves each time — the best total wins.',
];

/** Format seconds as m:ss. */
function clock(seconds) {
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

export function createRenderer(stage, hooks) {
  const status = document.getElementById('status');
  let selectedGlyph = null;
  let lastGuessSeen = null;

  stage.innerHTML = `
    <header>
      <div class="logo">LOOM<span>CODE</span></div>
      <div class="hud">
        <div>ROUND <b id="hud-round">–</b></div>
        <div>SCORE <b id="hud-score">0</b></div>
        <div>BEST <b id="hud-best">0</b></div>
        <div>TIME <b id="hud-time">2:30</b></div>
      </div>
      <div class="threads" id="hud-threads"></div>
    </header>
    <div id="phrase"></div>
    <div id="board"></div>
    <div id="controls">
      <div id="alphabet"></div>
      <div id="side">
        <button class="action" id="hint-button">💡 Hint (−${SCORE.hintCost})</button>
        <button class="action gold" id="howto-button">❔ How to play</button>
      </div>
    </div>
    <div id="feedback"></div>
    <div id="progress"></div>
    <div id="overlay"></div>`;

  const phraseEl = stage.querySelector('#phrase');
  const boardEl = stage.querySelector('#board');
  const alphabetEl = stage.querySelector('#alphabet');
  const feedbackEl = stage.querySelector('#feedback');
  const progressEl = stage.querySelector('#progress');
  const overlayEl = stage.querySelector('#overlay');

  function announce(message) {
    status.textContent = message;
  }

  function flash(kind) {
    stage.classList.remove('flash-good', 'flash-bad');
    void stage.offsetWidth;
    stage.classList.add(kind === 'good' ? 'flash-good' : 'flash-bad');
  }

  function floatPoints(text, bad) {
    const float = document.createElement('div');
    float.className = `float-points${bad ? ' bad' : ''}`;
    float.textContent = text;
    float.style.left = '560px';
    float.style.top = '210px';
    stage.appendChild(float);
    window.setTimeout(() => float.remove(), 1050);
  }

  function selectGlyph(glyph) {
    selectedGlyph = glyph;
    renderSelection();
  }

  function renderSelection() {
    for (const tile of phraseEl.querySelectorAll('.tile')) {
      tile.classList.toggle('selected', tile.dataset.glyph === selectedGlyph);
    }
    for (const card of boardEl.querySelectorAll('.thread')) {
      card.classList.toggle('selected', card.dataset.glyph === selectedGlyph);
    }
  }

  function drawPhrase(cipher) {
    phraseEl.innerHTML = '';
    if (cipher === null) return;
    const words = cipher.phrase.split(' ');
    for (const word of words) {
      const wordEl = document.createElement('span');
      wordEl.className = 'word';
      for (const letter of word) {
        const thread = cipher.threads.find((item) => item.letter === letter);
        const tile = document.createElement('span');
        tile.className = 'tile';
        tile.dataset.glyph = thread.glyph;
        if (thread.guessed === thread.letter) {
          tile.textContent = thread.letter;
          tile.classList.add(thread.anchor ? 'anchor' : 'solved');
        } else {
          tile.textContent = thread.glyph;
          tile.style.color = thread.color;
        }
        wordEl.appendChild(tile);
      }
      phraseEl.appendChild(wordEl);
    }
  }

  function drawBoard(cipher) {
    boardEl.innerHTML = '';
    if (cipher === null) return;
    for (const thread of cipher.threads) {
      const card = document.createElement('div');
      card.className = 'thread';
      card.dataset.glyph = thread.glyph;
      if (thread.guessed === thread.letter) card.classList.add('solved');
      const solved = thread.guessed === thread.letter;
      card.innerHTML = `
        <div class="glyph" style="color:${thread.color}">${thread.glyph}</div>
        <div class="meta">appears ×${thread.count}</div>
        <div class="letter${solved ? '' : ' unknown'}">${solved ? thread.letter : '?'}</div>
        <div class="wrong">${thread.wrongTries.join(' · ')}</div>`;
      boardEl.appendChild(card);
    }
  }

  function drawAlphabet(cipher) {
    alphabetEl.innerHTML = '';
    const used = new Set();
    if (cipher !== null) {
      for (const thread of cipher.threads) {
        if (thread.guessed !== null) used.add(thread.guessed);
      }
    }
    for (const letter of ALPHABET) {
      const key = document.createElement('button');
      key.className = 'key';
      key.textContent = letter;
      key.disabled = used.has(letter);
      alphabetEl.appendChild(key);
    }
  }

  function drawOverlay(state) {
    overlayEl.innerHTML = '';
    if (state.phase === PHASE_HOWTO) {
      overlayEl.innerHTML = `
        <div class="overlay"><div class="panel">
          <h1>LOOM<span>CODE</span></h1>
          <p class="tagline">Weave the hidden words back together — one thread, one letter at a time.</p>
          <ol>${HOWTO_RULES.map((rule) => `<li>${rule}</li>`).join('')}</ol>
          <p class="controls"><b>Controls:</b> click a thread or tile, then type A–Z or tap the alphabet · <b>H</b> hint (−${SCORE.hintCost} pts) · <b>P</b> pause · <b>Enter</b> start</p>
          <button class="big-button" id="start-button">▶&nbsp; Start weaving</button>
        </div></div>`;
      overlayEl.querySelector('#start-button').addEventListener('click', hooks.onStart);
      return;
    }
    if (state.phase === PHASE_ROUND_END) {
      const solved = state.roundSolved;
      const timeBonus = solved ? Math.round(state.secondsLeft) * SCORE.perSecondLeft : 0;
      overlayEl.innerHTML = `
        <div class="overlay"><div class="panel">
          <h2>${solved ? '🧵 Round woven!' : '💥 Threads snapped!'}</h2>
          <p class="phrase-reveal">${state.cipher.phrase}</p>
          <p class="breakdown">
            Round points: <b>+${Math.max(0, state.roundScore - (solved ? SCORE.roundSolved + timeBonus : 0))}</b><br>
            ${solved ? `Solved bonus: <b>+${SCORE.roundSolved}</b> · Time bonus: <b>+${timeBonus}</b><br>` : ''}
            Total score: <b>${state.score}</b> · Best: <b>${state.best}</b>
          </p>
          <button class="big-button" id="next-button">${state.round >= ROUNDS ? 'See results ▶' : 'Next round ▶'}</button>
        </div></div>`;
      overlayEl.querySelector('#next-button').addEventListener('click', hooks.onNext);
      return;
    }
    if (state.phase === PHASE_GAME_OVER) {
      overlayEl.innerHTML = `
        <div class="overlay"><div class="panel">
          <h2>🏆 Loom complete!</h2>
          <p class="tagline">Five phrases, five weaves — here is how the loom judged you.</p>
          <p class="total">Final score: <b>${state.score}</b> · Best: <b>${state.best}</b></p>
          <button class="big-button" id="again-button">↻&nbsp; Weave again</button>
        </div></div>`;
      overlayEl.querySelector('#again-button').addEventListener('click', hooks.onPlayAgain);
    }
  }

  function drawFeedback(state) {
    const guess = state.lastGuess;
    if (guess === null) {
      feedbackEl.textContent = 'Pick a thread, then guess its letter.';
      feedbackEl.className = '';
      return;
    }
    if (guess === lastGuessSeen) return;
    lastGuessSeen = guess;
    if (guess.outcome === 'right' || guess.outcome === 'solved') {
      feedbackEl.textContent = `✓ ${guess.letter} is ${guess.glyph}! +${guess.points} pts`;
      feedbackEl.className = 'good';
      flash('good');
      floatPoints(`+${guess.points}`, false);
      for (const tile of phraseEl.querySelectorAll(`.tile[data-glyph="${guess.glyph}"]`)) tile.classList.add('pop');
      announce(`${guess.letter} revealed. Plus ${guess.points} points.`);
    } else if (guess.outcome === 'wrong') {
      feedbackEl.textContent = `✗ ${guess.letter} is not ${guess.glyph} — a thread snapped! ${guess.points} pts`;
      feedbackEl.className = 'bad';
      flash('bad');
      floatPoints(`${guess.points}`, true);
      for (const tile of phraseEl.querySelectorAll(`.tile[data-glyph="${guess.glyph}"]`)) tile.classList.add('shake');
      for (const card of boardEl.querySelectorAll(`.thread[data-glyph="${guess.glyph}"]`)) card.classList.add('shake');
      announce(`Wrong. A thread snapped. ${state.threadsLeft} threads left.`);
    } else if (guess.outcome === 'hint') {
      feedbackEl.textContent = `💡 Hint: ${guess.glyph} is ${guess.letter} (−${SCORE.hintCost} pts)`;
      feedbackEl.className = '';
      announce(`Hint revealed ${guess.letter}.`);
    }
  }

  /** Paint one frame from the game state. */
  function render(state) {
    stage.querySelector('#hud-round').textContent = `${state.round}/${ROUNDS}`;
    stage.querySelector('#hud-score').textContent = state.score;
    stage.querySelector('#hud-best').textContent = state.best;
    const timeEl = stage.querySelector('#hud-time');
    timeEl.textContent = clock(state.secondsLeft);
    timeEl.classList.toggle('low', state.secondsLeft <= 30 && state.phase === PHASE_PLAY);
    const threadsEl = stage.querySelector('#hud-threads');
    threadsEl.innerHTML = '';
    for (let index = 0; index < THREADS; index += 1) {
      const spool = document.createElement('span');
      spool.textContent = '🧵';
      if (index >= state.threadsLeft) spool.className = 'gone';
      threadsEl.appendChild(spool);
    }
    drawPhrase(state.cipher);
    drawBoard(state.cipher);
    drawAlphabet(state.cipher);
    stage.querySelector('#hint-button').disabled = state.phase !== 'play' || state.score < SCORE.hintCost;
    progressEl.textContent = state.cipher === null
      ? ''
      : `Letters revealed: ${state.lettersShown}/${state.totalLetters} · Threads left: ${state.threadsLeft} · Round ${state.round} of ${ROUNDS}`;
    drawFeedback(state);
    renderSelection();
    drawOverlay(state);
  }

  function resize() {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }

  phraseEl.addEventListener('click', (event) => {
    const tile = event.target.closest('.tile');
    if (tile !== null && !tile.classList.contains('solved') && !tile.classList.contains('anchor')) selectGlyph(tile.dataset.glyph);
  });
  boardEl.addEventListener('click', (event) => {
    const card = event.target.closest('.thread');
    if (card !== null && !card.classList.contains('solved')) selectGlyph(card.dataset.glyph);
  });
  alphabetEl.addEventListener('click', (event) => {
    const key = event.target.closest('.key');
    if (key !== null && !key.disabled) hooks.onGuessLetter(key.textContent);
  });
  stage.querySelector('#hint-button').addEventListener('click', hooks.onHint);
  stage.querySelector('#howto-button').addEventListener('click', hooks.onShowHowto);

  window.addEventListener('resize', resize);
  resize();

  return {
    render,
    selectGlyph,
    get selectedGlyph() { return selectedGlyph; },
    clearSelection() { selectedGlyph = null; },
    announce,
  };
}

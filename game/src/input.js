// Keyboard and pointer input. One-shot presses (start, next, hint, pause) are
// queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. Letter keys guess for the selected
// thread; without a selection, the first unsolved thread is picked for the player.

export const ACTION_CONFIRM = 1;
export const ACTION_HINT = 2;
export const ACTION_PAUSE = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const HINT = new Set(['KeyH']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput() {
  let actions = 0;
  let letter = null;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (HINT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HINT;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (/^Key[A-Z]$/.test(event.code)) {
      if (!event.repeat) letter = event.code.slice(3);
    } else return;
    event.preventDefault();
  });

  // A key released while the tab is hidden never sends keyup: there is no held
  // state here, so nothing to clear on blur.

  return {
    /** The letter key pressed since the last call, or null. */
    takeLetter() {
      const taken = letter;
      letter = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

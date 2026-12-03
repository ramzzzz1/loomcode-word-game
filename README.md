# LOOMCODE

**Weave the hidden words back together — one thread, one letter at a time.**

LOOMCODE is a small, complete word game that runs in desktop Chrome from static
files — no install, no network. It was built for make.fun's *Build a Word Game
People Want to Play* bounty.

## The twist

Every hidden phrase is woven into coloured **threads**: each letter hides behind
one thread — a glyph like ◆ or ● in its own colour. The same thread always means
the same letter. Guess which letter a thread stands for and every tile wearing
it unravels at once.

- **Frequency is your clue.** Each thread shows how many times it appears (×n);
  in English, E and T show up most. Two anchor letters start revealed, free.
- **Three snapped threads end the round.** A wrong guess snaps a thread and
  costs points.
- **Five rounds, longer weaves each time**, against a 150-second clock. Faster
  rounds pay a time bonus; the best total wins.

## Controls

- Click a thread (or a tile), then type A–Z or tap the on-screen alphabet
- **H** — hint, reveals a thread (−40 pts)
- **P** — pause · **Enter** — start / next round

## Play

Serve `game/` with any static server (or `node serve.ts`) and open
http://localhost:8080. No build step, no network requests.

## Layout

- `game/index.html` — the page; `game/style.css` — all styling and feedback
- `game/src/config.js` — tuning numbers and colours
- `game/src/phrases.js` — the phrase bank, grouped by round
- `game/src/cipher.js` — the wordplay: weaving phrases into threads, guesses
- `game/src/state.js` — rounds, score, clock, win/loss
- `game/src/render.js` — DOM rendering and feedback (pops, shakes, flashes)
- `game/src/input.js` — keyboard input
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|end`)
- `game/src/main.js` — boot and the game loop
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json`)
- `screenshots/` — real renders of the game in a browser

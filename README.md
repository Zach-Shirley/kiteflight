# Kiteflight

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

One tap lifts a paper kite over a dawn valley of rice terraces. Thread the gaps between bamboo gates, catch glowing paper lanterns, and ride (or fight) the wind streaks that push you up and down. Endless Valley goes as far as you can fly. Six Flights are fixed courses that bring in swaying gates, gusts and narrower passes one at a time.

**Play:** https://kiteflight.vercel.app · also in the [Foundry Arcade](https://foundry-arcade.vercel.app)

![Kiteflight: the kite between bamboo gates with lanterns ahead](docs/screenshot.png)

## How to play

- Tap, click, or press Space / ↑ / W to lift the kite. Let go and it drifts down. P or Esc pauses, and Enter continues on the end screen.
- Touching bamboo or the rice fields ends the flight.
- White wind streaks push you up, dark streaks push you down, and some gates sway.
- **Endless Valley**: 1 point per gate and 3 per lantern. Your best score is saved.
- **Flights**: reach the finish flags. Stars for finishing, catching half the lanterns, and catching nearly all of them. Each flight unlocks when you finish the one before.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5431
npm test
npm run build      # base "/"
BASE_PATH=/play/kiteflight/ npm run build   # or: npx vite build --base=/play/kiteflight/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`.

## How it works

Vite and TypeScript, drawn on a 2D canvas, with no runtime dependencies. `src/engine.ts` holds the flight rules apart from drawing. Gates come from a seed, so each Flight is the same every time. Each gap stays within a climb or drop the kite can actually make before the next gate: gentle at first, bolder later. `src/render.ts` paints the layered terraces, mist, bamboo, lanterns and the kite with its ribbon tail, and keeps at least a full gate spacing visible ahead on narrow phone screens. All music and sound effects are synthesised in code with Web Audio (`src/audio.ts`): an original plucked-string and breathy-flute tune, plus gate plucks that climb a scale as you fly. `build/pwa-plugin.ts` writes a service worker that precaches the build relative to its own scope.

## Verification

- `npm test` (13 tests): floating before the first tap, lifting and falling, ground and bamboo crashes, passing gates, shrinking gaps that stay in the sky, and fixed flights being identical each time. A simple autopilot (lift when below the next gap's middle) flies every one of the six Flights to the finish, and 80 gates of Endless Valley on three different seeds.
- Headless Chromium (Playwright): how-to, menu, the Flights list, Flight 1 flown to the finish through real key presses, the stars screen (Space can't press a button by accident, Enter starts the next flight), pause, a crash, Endless Valley with a saved best, each later flight's opening, tap-to-lift in 390×844 and 812×375 touch layouts, and an offline reload under `/play/kiteflight/` served by the service worker. No console errors.
- A separate AI agent play-tested the live site in a browser.
- Not tested: real phones and how the music sounds on phone speakers.

## Known limitations

- Scores are stored per device (localStorage). There's no online leaderboard.

## Story

Part of Foundry's Arcade Classics set: quick, original takes on well-known genres for the Foundry Arcade, a hub of browser games aimed at roughly 11 to 13 year olds. Tapping to fly through gaps is a familiar idea. Kiteflight's own pieces are the paper kite, the dawn terraces, bamboo gates, lanterns, wind gusts and the six flights.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, flights, synthesised audio and tests. Zach Shirley chose to build a quick set of original genre games for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

- No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.

# Matador: brief

Bulls lock on, telegraph, then charge in a committed straight line. You only move; there is no attack button. Near misses build value, and you cash in by making bulls crash into each other.

## The twist: red is paint

Bulls charge at whatever is reddest, and red is wet paint.
- You start out dripping with paint. A near miss smears some of it onto the bull: the closer the pass, the more paint moves over.
- A bull with enough paint becomes a target itself, and the other bulls charge it. So you do not just dodge, you decide who gets hunted.
- When bulls crash, their paint bursts across the arena and scores as a multiplied pot. The splashes stay on the floor and matter: for example wet paint is slippery and makes whoever crosses it redder.
- With little paint on you, bulls ignore you: safe, but you earn nothing. You have to go back to a paint bucket to become a target again. That is the greed loop.
- The finished arena is a painting. Show it at the end with the score.

Keep it funny and bloodless: bulls are sturdy, get dizzy and trot off painted. This is slapstick, not a real bullfight.

## Two players

Both are in the arena. Paint can be passed to the rival by brushing past, so the bulls turn on them. Also consider a co-op variant that shares one score.

## Controls

Follow the mouse or finger, or WASD/arrow keys. For two players: a drag zone per player on touch; WASD and arrow keys on a keyboard.

## Main risk

Crashes must feel planned, not lucky. Lock-on, target, charge line and each creature's redness must be readable at a glance, also without colour vision. Running in circles must not be safe, and wide misses pay nothing.

## Requirements for every game in this series

**Languages.** German and English, complete: every menu, hint, result, button, aria-label, page title and copied result text. Pick the language from `navigator.language` (German for `de*`, otherwise English), with a visible DE/EN switch that is remembered. Keep all strings in one file with the same keys for both languages, and test that the keys match. German uses informal "du", real umlauts and natural phrasing, not word-for-word translation. German text is longer: check it fits on a phone.

**Devices.** Equally good on phone and desktop. Touch, mouse and keyboard all work. Test 360x640 and 390x844 portrait, 844x390 landscape and 1440x900. No sideways scrolling, no page scroll or zoom while playing, touch targets at least 44 px, respect safe areas.

**Two players.** On one shared device, no server and no accounts. It must work both with two people touching one phone or tablet and with one keyboard on desktop. Single player stays the main mode.

**Feel.** Rules clear within 10 seconds of playing, taught inside the first run rather than by a wall of text. Instant restart. When you lose, it is clear why. Hard to master: skill must beat luck. Best scores kept in localStorage, and the game still runs when storage is blocked.

**Tech.** Plain HTML, CSS and JavaScript modules, no build step and no runtime dependencies, no requests to other servers (no web fonts, no CDN, no tracking). Graphics drawn in code, sound synthesised with WebAudio, with a mute button. Rules live in their own module without DOM access, use a seeded random generator and a fixed time step, so play is identical at 60 and 144 Hz. Runs from any static server, including from a subfolder.

**Look.** Its own distinct art direction that fits this game. Not a generic neon-on-black look, and not a copy of the sister games.

**Accessibility.** Respect `prefers-reduced-motion`, no harsh flashing, never rely on colour alone.

**Tests.** `node --test` for the rules and the translations. Also write simple bots of different skill, and use them to tune: a beginner's run lasts about 30 to 90 seconds, a stronger bot clearly outscores a weaker one, and no bot survives forever with a dull safe strategy. Keep each simulation under about a minute.

## Publishing

The user asked for each game to be published on GitHub Pages by GitHub Actions. Pages is already enabled for this repository, and `.github/workflows/pages.yml` is in place: on a push to `main` it runs `npm test`, and only if that passes it publishes the folder `public/`.
- Everything the browser needs lives in `public/`, with `public/index.html` as the start page. Nothing else gets published, and the site is open to anyone with the link, so keep notes, bots and tests outside it.
- Tests live in `tests/`, and `package.json` has a `test` script running `node --test`.
- The game is served from the subfolder `/matador/`, so all paths are relative.
- The first push that contains `public/` starts the pipeline, so push only once the game is playable.
- Address: https://johannesrabauer.github.io/matador/

## Done means

- Playable start to finish in one-player and two-player mode, in both languages, checked in a real browser at the sizes above with no console errors
- Tests pass
- `README.md` in English with a German section: what it is, how to play, controls, how to run and test it
- The pipeline has run green and the published page loads and plays
- Committed in sensible steps and pushed to `main` of this repository

Not included unless the user asks: making the repository public (it stays private), a licence, accounts, online play, ads.

Local test server: use port 4172, since sister games are built at the same time on this computer.

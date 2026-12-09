# Contributing to Grand Chœur

Thanks for wanting to help. Bug reports, fixes, new pieces for the programme and improvements to
the sound, the building or the interface are all welcome.

## How changes get in

- Everything goes through a pull request. Fork the repository, make a branch, open a pull request
  against `main`.
- Only the maintainer ([@v-e-r-n-e](https://github.com/v-e-r-n-e)) merges. A merge to `main` is
  published to <https://grandchoeur.com> within a minute or two, so every change is read, run
  and listened to first. That can take a few days.
- For anything larger than a fix (a new feature, a rewrite of part of the synth, a change to how
  the place looks), open an issue first and say what you have in mind. It saves you building
  something that will not be merged.
- Keep a pull request to one thing. Two unrelated fixes are two pull requests.

## Running it

```sh
python3 tools/dev_server.py 8378     # then open http://127.0.0.1:8378/
```

There is no build step and nothing to install. `ARCHITECTURE.md` describes how the parts fit
together and is the place to start reading. Useful address parameters while working:
`?intro=0` skips the opening, `?view=console|nave|pipes|altar` starts at a viewpoint.

## Checking your change

There is no automated test suite. What to do depends on what you touched:

| You changed | Check |
|---|---|
| The pipe synthesis (`src/organ-worklet.js`) or the audio graph (`src/audio-engine.js`) | Open `tools/audio-harness/index.html` on the dev server and use `window.harness`: it renders the real worklet and engine offline and reports levels, dropouts and late speech. Then listen: single stops across the compass, full organ, and a piece or two from the programme. |
| A piece, or how pieces are played (`src/repertoire.js`, `src/scores/`, `assets/midi/`) | `node tools/check_repertoire.mjs [ids…]` and, for timing, `node tools/timing_report.mjs <id>`. |
| The ray tracer or the building (`src/raycaster.js`, `src/cathedral-geometry.js`, `src/scene/`) | Walk to every viewpoint, change the building's size and furnishings, and listen for the reverberation following you without clicks or gaps. |
| The page (`index.html`, `styles.css`, `src/main.js`) | Try it in a narrow phone-sized window as well as a large one, and with the keyboard alone. |

In every case: load the page with the browser console open and make sure it stays free of errors,
and say in the pull request what you tested and in which browser. Sound is hard to review from a
diff, so a short recording or a before-and-after measurement helps a great deal.

## Style

- Plain JavaScript modules, no dependencies, no build step. Please do not add a package manager,
  a bundler, a framework or a CDN link. Three.js is vendored in `vendor/` and is the only
  third-party code.
- Follow the code around you. Comments say why a thing is the way it is, and what was measured,
  not what the next line does.
- If you change how something works, update the matching part of `ARCHITECTURE.md` in the same
  pull request.
- Do not reformat files you are not otherwise changing.

## Adding music

Pieces come from the [Mutopia Project](https://www.mutopiaproject.org/). A new piece needs:

- a composition in the public domain;
- a MIDI file whose licence allows redistribution (public domain, CC BY or CC BY-SA), stored
  unchanged in `assets/midi/`;
- a row in `assets/midi/SOURCES.md` with the source page, the typesetter and the licence;
- its entry in `src/repertoire.js`, with the `credit` line that carries the attribution;
- a clean run of `node tools/check_repertoire.mjs <id>`.

Recordings, samples and anything under a non-commercial or no-derivatives licence cannot be
accepted. Nothing in this project is sampled, and it should stay that way.

## Licence of contributions

The code is under the MIT licence (`LICENSE`). By opening a pull request you agree that your
contribution is yours to give and is offered under the same licence. If any part of it comes from
somewhere else, say where and under what licence. If you used an AI tool to write it, that is
fine, but you are responsible for it: read it, run it, and be able to explain it.

## Reporting bugs

Open an issue with what you did, what you expected and what happened, plus your browser,
operating system and device. For sound problems, say which piece or stops, where in the building
you were standing, and whether headphones or speakers. For security problems, see `SECURITY.md`
and do not open a public issue.

## Conduct

Be kind and assume good faith. See `CODE_OF_CONDUCT.md`.

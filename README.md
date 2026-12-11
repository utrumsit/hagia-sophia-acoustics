# Grand Chœur, in Hagia Sophia

This is a private working copy of [Grand Chœur](https://grandchoeur.com) by Verne. The playable organ and the Gothic cathedral are still here. The new work asks a different question with the same ray tracer: what a voice would have sounded like in Justinian's Hagia Sophia, in the building as rebuilt by 562, with the surfaces of that century rather than the building as it stands now.

Nothing here is a recording of Hagia Sophia. The tail is computed from a geometric shell.

## Listen

```sh
python3 tools/dev_server.py 8378
```

There is no build step and no dependencies to install. Three.js is vendored in `vendor/`.

- The organ, unchanged in purpose: <http://127.0.0.1:8378/>
- One voice in the Hagia Sophia shell: <http://127.0.0.1:8378/listen.html>

On the listen page, pick a voice and a listener (the default is the ambo, heard under the dome), then trace. That takes a few seconds. Play a sung note, a clap, a file, or the microphone. **Record to a wav** saves a stereo file of what the headphones are playing, including the tail. Use headphones with the microphone, or the speakers feed back.

The page is one voice at a time. Two choir files mixed into one stereo file is the next piece, and it is not built yet.

## What the shell is

The room is built from published plan dimensions. The enclosed volume is the sum of those parts. It was not stretched to match a paper.

- Whole shell, including an estimated narthex and apse: about 159,000 m³.
- The naos alone: about 146,000 m³, close to Sü Gül's 145,020 m³ for the main space.
- A published 255,800 m³ is a much larger enclosure. This model does not use it.

Materials are cited proxies, mostly from published mosque and museum models, with the marble floor left at the calibrated 0.01. They have not been edited to match a measurement. In the empty church, from the ambo to the centre of the nave, the bass and mid band ring for about 17 to 20 seconds. A 2000 survey of the present museum, empty, is about 10 to 11 seconds through the mid band. That survey is a comparison. The model was not changed to meet it. Karl heard this shell and wants to keep it.

Two things heard on the first evening are written down and not yet explained: a beating in the tail, and a little static on the path from the ambo to the narthex. Either may be the model, or a busy machine dropping audio. A saved wav is the way to tell.

Singer positions, and which numbers are measured rather than estimated, are in `config/positions.json` and `docs/research.md`. `docs/PROGRESS.md` is the plain-language log of decisions.

## Where the new code is

- `src/hagia/`: the shell, the dimensions, and the material table.
- `config/positions.json`: named places, each with a confidence and a source.
- `listen.html`, `src/hagia/listen-page.js`: the listening page and the wav capture.
- `src/raycaster.js`: the original tracer. It now accepts one voice, a longer response, and sound that radiates in every direction. The organ does not turn those switches on, so its defaults are the ones it had.

The Gothic building, the organ, and the scores are where they were:

- `index.html`, `src/main.js`: the organ page.
- `src/organ-worklet.js`, `src/audio-engine.js`: pipe synthesis and the audio graph.
- `src/cathedral-geometry.js`: the Gothic room.
- `src/scene/`: the cathedral, the organ case, and the console.
- `src/repertoire.js`, `src/scores/`, `assets/midi/`: the music. Sources and licences are in `assets/midi/SOURCES.md`.

`ARCHITECTURE.md` describes the organ. It does not yet describe the Hagia Sophia shell.

## Licence

The code is under the MIT licence (`LICENSE`), copyright 2026 verne. This experiment does not change that.

Three.js, the fonts, and the MIDI sequences carry their own licences, named in the original list:

- `vendor/three@0.170.0/`: Three.js, MIT.
- `assets/fonts/`: Atkinson Hyperlegible Next and Bodoni Moda, SIL Open Font License 1.1.
- `assets/midi/`: Mutopia Project sequences, public domain or CC BY-SA as listed in `assets/midi/SOURCES.md`.

`docs/LICENSE-NOTES.md` says what was deliberately left out: the ODEON geometry, the anechoic chant recordings, and any traced plan.

## This copy

This repository is private. It does not deploy. The public instrument remains <https://grandchoeur.com>.

# Grand Chœur

A playable pipe organ in a walkable cathedral, in the browser: <https://grandchoeur.com>

Nothing is sampled. Each pipe is modelled as it speaks (wind pressure, the chiff at the start of
a note, reeds), and the reverberation is ray-traced from the shape of the building, so it changes
when you walk around or resize the nave.

## Run it

```sh
python3 tools/dev_server.py 8378     # then open http://127.0.0.1:8378/
```

There is no build step and no dependencies to install. Three.js is vendored in `vendor/`.

## Where things are

- `index.html`, `styles.css`, `src/main.js`: the page and the interface.
- `src/organ-worklet.js`, `src/audio-engine.js`: the pipe synthesis and the audio graph.
- `src/raycaster.js`, `src/cathedral-geometry.js`: the acoustic ray tracer.
- `src/scene/`: the cathedral, organ case and console in Three.js.
- `src/repertoire.js`, `src/scores/`, `assets/midi/`: the music, with sources and licences in
  `assets/midi/SOURCES.md`.
- `tools/`: dev server, site build, audio test harness, repertoire checker.

`ARCHITECTURE.md` describes how the parts fit together.

## Contributing

Pull requests are welcome; see `CONTRIBUTING.md` for how to run, check and submit a change. Only
the maintainer merges to `main`.

## Licence

The code is under the MIT licence (`LICENSE`). Three things in the repository carry their own:

- `vendor/three@0.170.0/`: Three.js, MIT (its `LICENSE` is alongside).
- `assets/fonts/`: Atkinson Hyperlegible Next and Bodoni Moda, SIL Open Font License 1.1 (the
  `OFL-*.txt` files alongside).
- `assets/midi/`: sequences from the Mutopia Project, each public domain or CC BY-SA as listed in
  `assets/midi/SOURCES.md`.

## Deploy

Pushing to `main` builds `dist/` and deploys it to Cloudflare (`.github/workflows/site.yml`).
By hand: `node tools/build_site.mjs && wrangler deploy`.

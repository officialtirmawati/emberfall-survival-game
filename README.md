# Emberfall

A survival game entry for make.fun: shipwrecked, survive the long night, build the Signal Beacon. The game lives in `game/` as plain static files a browser loads offline.

## Run locally

```bash
node serve.ts
```

Then open http://localhost:8080. Requires Node 22, standard library only.

`main.ts` is the make.fun hand-in program: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

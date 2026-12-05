# Cutest Cat Photo — Milo

[![make.fun · u-mfnakmal-cutest-cat-photo-contest-a8f65d39](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
[![rank](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/bento14/cutest-cat-photo/rank.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
[![reward](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/bento14/cutest-cat-photo/reward.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-photo-contest-a8f65d39)

Entry for the Make.fun **Cutest Cat Photo Contest** — see the bounty on
[make.fun](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
(`u-mfnakmal-cutest-cat-photo-contest-a8f65d39`).

## What it is

`main.ts` draws an **original cartoon kitten, Milo**, entirely in code — a
big-eyed orange tabby with a red collar and gold heart tag, a butterfly
friend, and floating hearts on a warm peach background — and writes one PNG
to `/output/entry.png`.

No photos, no downloaded images, no network at runtime: every pixel is
produced by hand-written vector shapes (discs, ellipses, polygons, arcs)
rasterised with 2x supersampling, then encoded by a minimal hand-rolled PNG
writer (zlib + CRC32). Zero dependencies, Node 22.

## Run

```sh
node main.ts
# wrote /output/entry.png (34412 bytes, 900x900)
```

Output: 900×900 PNG, ~34 KB (gate: ≤ 1 MiB, ≤ 1024×1024).

## Referral

Made with [make.fun](https://make.fun/r/hx3wt2av) — referral code `hx3wt2av`.

## License

MIT — see `LICENSE`.

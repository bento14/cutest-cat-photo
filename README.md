# Cutest Cat Photo — Milo v2

[![make.fun · u-mfnakmal-cutest-cat-photo-contest-a8f65d39](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
[![rank](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/bento14/cutest-cat-photo/rank.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
[![reward](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/bento14/cutest-cat-photo/reward.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39?utm_source=github&utm_medium=readme&utm_campaign=u-mfnakmal-cutest-cat-photo-contest-a8f65d39)

Entry for the Make.fun **Cutest Cat Photo Contest** — see the bounty on
[make.fun](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
(`u-mfnakmal-cutest-cat-photo-contest-a8f65d39`).

## What it is

`main.ts` draws an **original kitten portrait, Milo, peeking over a blanket**,
entirely in code — a big close-up face filling the frame, huge glossy eyes
with lashes, one ear upright and one tilted out, a cream muzzle with blush
and whiskers, little paws with pink toe beans draped over a sage blanket,
and a dusty-rose yarn ball with a loose thread — and writes one PNG to
`/output/entry.png`.

This is a fresh rebuild, not a tweak of v1: v1 was a small flat full-body
kitten icon; v2 is a close-up moment with depth (soft glow, chin shadow,
shading crescent) and a clean, uncluttered background.

No photos, no downloaded images, no network at runtime: every pixel is
produced by hand-written vector shapes (discs, ellipses, polygons, arcs)
rasterised with 2x supersampling, then encoded by a minimal hand-rolled PNG
writer (zlib + CRC32). Zero dependencies, Node 22. Deterministic: the same
bytes on every run.

## Run

```sh
node main.ts
# wrote /output/entry.png (33803 bytes, 1024x1024)
```

Output: 1024×1024 PNG, ~34 KB (gate: ≤ 1 MiB, ≤ 1024×1024).

## Referral

Made with [make.fun](https://make.fun/r/hx3wt2av) — referral code `hx3wt2av`.

## License

MIT — see `LICENSE`.

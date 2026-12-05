# Cutest Cat Photo — Milo

Entry for the Make.fun **Cutest Cat Photo Contest**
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

## License

MIT — see `LICENSE`.

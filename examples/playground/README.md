# playground — fast-prng-wasm, interactively

An interactive tour of what `fast-prng-wasm` offers that the built-in `Math.random` does not.
A Vite + React app, deployed to GitHub Pages.

**Live demo:** https://themattspiral.github.io/fast-prng-wasm/

Modern engines back `Math.random` with a strong, fast generator (xorshift128+), so this is **not**
a "better randomness" pitch. `Math.random` gives you one **unseedable**, single-format float stream.
The playground makes the library's real, honest advantages tangible:

1. **Same seed, same world** — a seeded procedural scene reproduces exactly; `Math.random` can't
   honor a seed at all.
2. **Parallel, reproducible streams** — a browser port of the `pmc` Monte Carlo π demo: many Web
   Workers share seeds but take unique streams, and the aggregate π is identical every run.
3. **Throughput & SIMD** — live, on-this-machine bulk-fill throughput, where SIMD is the win.
4. **Output formats** — 64-bit bigint, int53, int32, float, coord vs. `Math.random`'s single float.
5. **Why generator quality matters** — a cautionary tour of deliberately broken generators (a
   picket-fence histogram, a 2-D lattice, and RANDU's 15 planes in 3-D). `Math.random` is fine here.

## Running locally

The app depends on the library locally (`"fast-prng-wasm": "file:../.."`), which resolves to the
built `dist/`, so **build the library first** from the repo root:

```sh
npm install
npm run build
```

Then, from this directory:

```sh
npm install
npm run dev       # Vite dev server
# or
npm run build && npm run preview   # production build + local preview
```

## Deployment

A `deploy-playground` CI job publishes this app to GitHub Pages from the released commit, so the
live site always matches released code. The Vite `base` is `/fast-prng-wasm/` to match the project
Pages path; a custom domain would change it to `/`.

> **Repo setup (one time):** GitHub Pages must be enabled with **GitHub Actions** as the source
> (Settings → Pages).

# playground - fast-prng-wasm, interactively

An interactive tour of the features `fast-prng-wasm` adds beyond the built-in `Math.random`.
It's a Vite + React app, deployed to GitHub Pages.

**Live demo:** https://themattspiral.github.io/fast-prng-wasm/

Modern engines implement `Math.random` with a strong, fast generator (xorshift128+), so this is
**not** a "better randomness" pitch. `Math.random` gives you one **unseedable** stream of floats, in
a single format. The playground shows the features this library adds to that:

1. **Same seed, same world** - a seeded procedural scene reproduces exactly. `Math.random` can't
   be seeded at all.
2. **Parallel, reproducible streams** - a browser port of the `pmc` Monte Carlo π demo. Many Web
   Workers share the same seeds but each takes a unique stream, and the combined π is identical on
   every run.
3. **Throughput & SIMD** - bulk-fill throughput measured live on your machine, where SIMD makes the
   difference.
4. **Output formats** - 64-bit bigint, int53, int32, float and coord, next to the single float that
   `Math.random` provides.
5. **Why generator quality matters** - a cautionary tour of deliberately broken generators (a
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

A `deploy-playground` CI job publishes this app to GitHub Pages on every push to `main`, after the
release job. The header shows the library version it was built from. That's the release tag (e.g.
`v3.2.1`) when the build is that release, or the tag plus the number of commits past it when `main`
is ahead of the last release. A local build shows "local build".

The Vite `base` is `/fast-prng-wasm/` to match the project Pages path; a custom domain would change
it to `/`.

> **Repo setup (one time):** GitHub Pages must be enabled with **GitHub Actions** as the source
> (Settings → Pages).

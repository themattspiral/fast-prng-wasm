# verify/ - showing our work

The demo in this example computes a bootstrap **standard error**, a **percentile**
confidence interval, and a **BCa** (bias-corrected and accelerated) interval for the
LSAT-GPA correlation, entirely in AssemblyScript/WASM. BCa in particular isn't
trivial. It needs a normal CDF and its inverse, plus a jackknife, and all of those are
implemented from scratch in `../assembly/main.ts`. So how do we know those numbers are
right?

This folder answers that. It recomputes the same statistics **independently** and
checks that the demo agrees.

## The two pieces

- **`oracle.py`** - an independent reference that only uses the Python standard
  library. It's independent in three ways:
  - a **different language** (Python, not AssemblyScript)
  - a **different normal CDF / inverse** (`statistics.NormalDist`, which is a different
    rational approximation from the demo's Acklam / Zelen-Severo code)
  - a **different RNG** (Python's `random`, not this library's generators)

  The oracle doesn't share any code with the demo, so when the two agree it's real
  evidence, and not the same mistake made twice.

- **`verify.mjs`** - instantiates the compiled WASM, runs the bootstrap with both
  generators **through the demo's public exports only**, runs `oracle.py`, and
  compares the two. It doesn't add any test-only hooks to the demo. The full bootstrap
  uses the normal functions, the type-7 quantile, and the jackknife internally, so
  when the end results agree, all of them are validated.

## What gets checked

- **Deterministic (exact match):** the observed correlation (`0.7763745`) depends only
  on the 15 data points, so it must match essentially exactly. This is the strongest
  check.
- **Deterministic (checked indirectly):** the jackknife acceleration (`a = -0.075672`)
  also depends only on the data, but the demo doesn't export it, so it isn't compared
  directly. The BCa endpoints depend on it, and those are compared (see below).
- **Monte Carlo (within tolerance):** the standard error and the interval endpoints
  are estimates from random resampling. The demo and the oracle use different RNGs, so
  they only agree within sampling noise, and the tolerances in `verify.mjs` account for
  that.

## Running it

```sh
npm run build          # from the example root, produces build/release.wasm
node verify/verify.mjs # optional: node verify/verify.mjs <resamples>   (default 500000)
```

`verify.mjs` exits non-zero if any check fails. `oracle.py` can also be run on its own
for a human-readable table:

```sh
python3 verify/oracle.py            # or: python3 verify/oracle.py <resamples>
```

## Notes

- **Requires `python3`** (standard library only, without numpy/scipy/R).
- **Not part of CI or `npm start`.** It runs two large bootstraps and depends on
  python3, and its Monte Carlo comparisons are based on tolerances. That fits a
  manual "show our work" check better than the example's smoke test.
- To validate the AS normal functions / quantile / jackknife **one at a time**,
  temporarily export them from `main.ts` and compare against the anchor values in
  `oracle.py`'s `--json` output (`invcdf_0.975`, `cdf_1`, `type7_0..9_0.025`).

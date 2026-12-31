#!/usr/bin/env python3
"""
Independent reference ("oracle") for the AssemblyScript bootstrap demo.

The demo (../assembly/main.ts) computes a bootstrap standard error, a percentile
confidence interval, and a BCa interval for the LSAT-GPA correlation, all in
AssemblyScript/WASM. Those numbers aren't trivial to compute (BCa needs a normal CDF
and its inverse, plus a jackknife). So this script recomputes the same statistics
completely independently, to confirm that the WASM results are right and not just
consistent with themselves.

It's independent in three ways. It's a different language (Python), it uses a
different normal CDF/inverse (the standard library's `statistics.NormalDist`, which is
a different rational approximation from the demo's Acklam / Zelen-Severo code), and
it uses a different random number generator (Python's `random`). So if the AS demo and
this script agree, that means something. `verify.mjs` runs both and compares them.

This gives two kinds of check:
  * Deterministic (exact): the observed correlation only depends on the 15 data
    points, not on any random draws, so it must match (almost) exactly. This is the
    strongest check. (The jackknife acceleration `a` is deterministic too. The demo
    doesn't export it, so it's only checked through the BCa endpoints.)
  * Monte Carlo (approximate): the standard error and the interval endpoints are
    estimates from random resampling, so the demo and this oracle only agree within
    a sampling tolerance (they use different RNGs).

Standard library only. numpy/scipy/R aren't required.

Usage:
    python3 oracle.py [B] [--json]
      B        number of bootstrap resamples (default 500000)
      --json   emit one line of JSON (consumed by verify.mjs); otherwise print a table
"""
import math
import random
import sys
from statistics import NormalDist

# the Efron & Tibshirani "law school" sample (An Introduction to the Bootstrap, 1993).
# 15 US law schools, each with an average LSAT score and undergraduate GPA (the two
# lists line up by index). These are the same values as in the AS demo, and the
# sample correlation is 0.7763745.
LSAT = [576, 635, 558, 578, 666, 580, 555, 661, 651, 605, 653, 575, 545, 572, 594]
GPA = [3.39, 3.30, 2.81, 3.03, 3.44, 3.07, 3.00, 3.43, 3.36, 3.13, 3.12, 2.74, 2.76, 2.88, 2.96]
N = len(LSAT)
ND = NormalDist()


def corr_from_sums(n, sx, sy, sxx, syy, sxy):
    """Returns the Pearson correlation from accumulated sums (NaN when the variance is zero)."""
    cov = n * sxy - sx * sy
    var_x = n * sxx - sx * sx
    var_y = n * syy - sy * sy
    denom = var_x * var_y
    if denom <= 0:
        return float("nan")
    return cov / math.sqrt(denom)


def pearson(indices):
    """Returns the Pearson correlation of the sample selected by `indices` (which can repeat)."""
    sx = sy = sxx = syy = sxy = 0.0
    for i in indices:
        x = LSAT[i]
        y = GPA[i]
        sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y
    return corr_from_sums(len(indices), sx, sy, sxx, syy, sxy)


def type7(sorted_vals, p):
    """Returns the quantile at probability p, using type-7 linear interpolation (the R / NumPy default)."""
    n = len(sorted_vals)
    if n == 1:
        return sorted_vals[0]
    h = (n - 1) * p
    lo = math.floor(h)
    if lo >= n - 1:
        return sorted_vals[n - 1]
    if lo < 0:
        return sorted_vals[0]
    return sorted_vals[lo] + (h - lo) * (sorted_vals[lo + 1] - sorted_vals[lo])


# the observed correlation only depends on the data, so it's deterministic
OBSERVED = pearson(list(range(N)))


def jackknife_acceleration():
    """
    Returns the BCa acceleration `a`, which is the standardized third moment of the
    leave-one-out correlations of the observed sample. It only depends on the data,
    so it's deterministic. Each leave-one-out correlation is computed by subtracting
    one point from the sums of the full sample.
    """
    fsx = sum(LSAT); fsy = sum(GPA)
    fsxx = sum(x * x for x in LSAT); fsyy = sum(y * y for y in GPA)
    fsxy = sum(LSAT[i] * GPA[i] for i in range(N))
    theta = [
        corr_from_sums(N - 1, fsx - LSAT[i], fsy - GPA[i],
                       fsxx - LSAT[i] ** 2, fsyy - GPA[i] ** 2, fsxy - LSAT[i] * GPA[i])
        for i in range(N)
    ]
    mean = sum(theta) / N
    num = sum((mean - t) ** 3 for t in theta)
    den = 6.0 * (sum((mean - t) ** 2 for t in theta)) ** 1.5
    return num / den


ACCEL = jackknife_acceleration()


def run(resamples, seed):
    """Bootstraps the correlation `resamples` times, and returns the SE and both intervals."""
    random.seed(seed)
    replicates = []
    for _ in range(resamples):
        idx = [int(random.random() * N) for _ in range(N)]
        r = pearson(idx)
        if math.isfinite(r):
            replicates.append(r)
    valid = len(replicates)

    mean = sum(replicates) / valid
    se = math.sqrt(sum((r - mean) ** 2 for r in replicates) / (valid - 1))

    ordered = sorted(replicates)
    percentile = (type7(ordered, 0.025), type7(ordered, 0.975))

    # BCa shifts the percentile levels before reading the quantiles. The shift comes
    # from the bias correction z0 (where the median of the replicates sits relative to
    # the observed value) and the acceleration.
    less = sum(1 for r in replicates if r < OBSERVED)
    z0 = ND.inv_cdf(less / valid)

    def endpoint(alpha):
        z_alpha = ND.inv_cdf(alpha)
        adjusted = z0 + (z0 + z_alpha) / (1 - ACCEL * (z0 + z_alpha))
        return type7(ordered, ND.cdf(adjusted))

    bca = (endpoint(0.025), endpoint(0.975))
    return se, percentile, bca, z0, valid


def main():
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    positional = [a for a in sys.argv[1:] if not a.startswith("--")]
    resamples = int(positional[0]) if positional else 500_000
    # a fixed seed, so that the oracle gives the same result on every run
    se, percentile, bca, z0, valid = run(resamples, seed=20260812)

    result = {
        "observed": OBSERVED,
        "accel": ACCEL,
        "z0": z0,
        "se": se,
        "percentile": list(percentile),
        "bca": list(bca),
        "B": resamples,
        "valid": valid,
        # anchor values, to confirm that the oracle's own normal functions give the
        # values we expect from a standard normal table (these don't depend on the AS demo)
        "anchors": {
            "invcdf_0.975": ND.inv_cdf(0.975),
            "cdf_1": ND.cdf(1.0),
            "type7_0..9_0.025": type7(list(range(10)), 0.025),
        },
    }

    if "--json" in flags:
        import json
        print(json.dumps(result))
        return

    print(f"Independent bootstrap oracle (Python stdlib), B = {resamples:,}")
    print(f"  observed r = {OBSERVED:.7f}   (deterministic)")
    print(f"  accel a    = {ACCEL:.6f}    (deterministic, data-derived)")
    print(f"  z0         = {z0:.6f}")
    print(f"  SE         = {se:.4f}")
    print(f"  percentile = [{percentile[0]:.4f}, {percentile[1]:.4f}]")
    print(f"  BCa        = [{bca[0]:.4f}, {bca[1]:.4f}]")


if __name__ == "__main__":
    main()

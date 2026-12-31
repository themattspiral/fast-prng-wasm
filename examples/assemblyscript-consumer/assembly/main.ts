/**
 * assemblyscript-consumer - Bootstrap resampling with fast-prng-wasm
 *
 * The bootstrap is a good example of why you might want a fast, high-quality PRNG
 * inside your own AssemblyScript/WASM code. It estimates how uncertain a statistic
 * is by resampling the observed data (with replacement) many times. Each resample
 * here draws N indices, so even a modest number of resamples uses millions of
 * random draws, and a biased or low-quality generator would skew the resulting
 * confidence interval.
 *
 * We run the same bootstrap with two of the library's generators (Xoroshiro128+ and
 * PCG). This shows their AssemblyScript namespaces used side by side, the different
 * number of seeds that each one needs, and that both arrive at the same answer.
 * We report two confidence intervals. The percentile interval is the simplest one.
 * BCa (bias-corrected and accelerated) corrects it for a skewed statistic like a
 * correlation, and the two are visibly different here.
 *
 * The data is the classic Efron & Tibshirani "law school" sample (An Introduction
 * to the Bootstrap, 1993). It has n = 15 schools, each with an average entrance exam
 * score (LSAT) and an average undergraduate grade point average (GPA), and we
 * bootstrap the Pearson correlation between the two. The standard error of a
 * correlation doesn't have a simple closed form, which makes it a textbook case for
 * the bootstrap. The source and license are cited with the data below, and printed
 * by the JS runner.
 *
 * Compiled to WASM by `asc` (see asconfig.json) and run by index.js.
 */

// `fast-prng-wasm/assembly` exports each generator as its own namespace. Every
// generator has the same function names (float53, uint64, ...), and the namespaces
// keep them from colliding. This import also pulls in the SIMD generators, so
// compiling requires `--enable simd` (set in asconfig.json).
import { Xoroshiro128Plus, PCG } from 'fast-prng-wasm/assembly';

// To compile only one algorithm, import that generator directly instead (the
// non-SIMD generators then don't need the SIMD flag), e.g.:
//   import * as Xoroshiro128Plus from 'fast-prng-wasm/assembly/prng/xoroshiro128plus';

// WASM doesn't have its own source of randomness, so the seed values have to come
// from the host. Everything else about seeding is done in here. Each call to
// `nextSeed()` returns a new high-quality 64-bit value from the JS runner (see
// index.js). `@external("env", ...)` imports it from the `env` module. A plain
// `declare function` would be imported from a module with this file's name instead,
// and instantiation would fail.
@external("env", "nextSeed")
declare function nextSeed(): u64;

/**
 * The average LSAT score and GPA for each of 15 US law schools. The two arrays
 * line up by index, so LSAT[i] and GPA[i] are the same school.
 *
 * Source: Efron & Tibshirani, "An Introduction to the Bootstrap" (1993), Table 3.1.
 * It's a random sample of 15 of the 82 US law schools in the 1973 entering class study.
 * The data is distributed as the `law` dataset in the CRAN `bootstrap` package
 * (BSD-3-Clause), see https://rdrr.io/cran/bootstrap/man/law.html
 * The 15 pairs of numbers are raw facts (not copyrightable), and were checked
 * against that dataset. The sample Pearson correlation is 0.7763745.
 */
const LSAT: StaticArray<f64> = [576, 635, 558, 578, 666, 580, 555, 661, 651, 605, 653, 575, 545, 572, 594];
const GPA:  StaticArray<f64> = [3.39, 3.30, 2.81, 3.03, 3.44, 3.07, 3.00, 3.43, 3.36, 3.13, 3.12, 2.74, 2.76, 2.88, 2.96];
const N: i32 = 15;

// seed each generator from the host, with as many seeds as it needs (its SEED_COUNT,
// which is 2 for Xoroshiro128+ and 1 for PCG). These top-level calls run in the
// module's start function during WebAssembly.instantiate, when the import is already
// available. For a fixed, reproducible stream, pass explicit u64 values to
// setSeeds(...) instead.
Xoroshiro128Plus.setSeeds(nextSeed(), nextSeed());
PCG.setSeeds(nextSeed());

// the observed correlation only depends on the data, so we compute it once at load.
// It's the same whichever generator does the resampling.
const OBSERVED: f64 = observedPearson();

// results of the most recent run, which the getters at the bottom of this file return
let _standardError: f64 = 0;
let _percentileLow: f64 = 0;
let _percentileHigh: f64 = 0;
let _bcaLow: f64 = 0;
let _bcaHigh: f64 = 0;
let _validReplicates: i32 = 0;

/**
 * Computes the Pearson correlation of `n` paired points from their accumulated sums.
 * Returns NaN when either variable has zero variance (a resample where every point
 * is the same), and the caller skips those.
 */
// @ts-ignore: top level decorators are supported in AssemblyScript
@inline
function correlationFromSums(n: f64, sx: f64, sy: f64, sxx: f64, syy: f64, sxy: f64): f64 {
    const cov = n * sxy - sx * sy;
    const varX = n * sxx - sx * sx;
    const varY = n * syy - sy * sy;
    const denom = varX * varY;
    if (denom <= 0) return NaN;
    return cov / Math.sqrt(denom);
}

/** Computes the Pearson correlation of the full observed sample (LSAT vs GPA). */
function observedPearson(): f64 {
    let sx: f64 = 0, sy: f64 = 0, sxx: f64 = 0, syy: f64 = 0, sxy: f64 = 0;
    for (let i = 0; i < N; i++) {
        const x = unchecked(LSAT[i]);
        const y = unchecked(GPA[i]);
        sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
    }
    return correlationFromSums(<f64>N, sx, sy, sxx, syy, sxy);
}

/**
 * Returns the quantile at probability `p` (0..1) of a sorted array. Uses type-7
 * linear interpolation, which is the default in R's `quantile` and NumPy's
 * `percentile`, so these intervals can be checked against those tools and give the
 * same numbers.
 */
function type7Quantile(sorted: Float64Array, count: i32, p: f64): f64 {
    if (count == 1) return unchecked(sorted[0]);
    const h = <f64>(count - 1) * p;
    let lo = <i32>Math.floor(h);
    if (lo >= count - 1) return unchecked(sorted[count - 1]);
    if (lo < 0) return unchecked(sorted[0]);
    const frac = h - <f64>lo;
    const a = unchecked(sorted[lo]);
    const b = unchecked(sorted[lo + 1]);
    return a + frac * (b - a);
}

/**
 * Returns the standard normal CDF at `x`. Uses the Zelen & Severo rational
 * approximation (Abramowitz & Stegun 26.2.17), which has an absolute error below
 * 7.5e-8. That's far smaller than the Monte Carlo error at n = 15.
 * (AssemblyScript's standard library doesn't include one, so it's implemented here)
 */
function normalCDF(x: f64): f64 {
    const b1: f64 =  0.319381530;
    const b2: f64 = -0.356563782;
    const b3: f64 =  1.781477937;
    const b4: f64 = -1.821255978;
    const b5: f64 =  1.330274429;
    const p: f64  =  0.2316419;
    const invSqrt2Pi: f64 = 0.3989422804014327;   // 1 / sqrt(2 * pi)
    const ax = Math.abs(x);
    const t = 1.0 / (1.0 + p * ax);
    const pdf = invSqrt2Pi * Math.exp(-0.5 * ax * ax);
    const tail = pdf * t * (b1 + t * (b2 + t * (b3 + t * (b4 + t * b5))));  // the upper tail, 1 - CDF(ax)
    return x >= 0 ? 1.0 - tail : tail;
}

/**
 * Returns the inverse of the standard normal CDF at probability `p`. Uses Acklam's
 * rational approximation, which has a relative error below 1.15e-9. BCa uses this
 * together with {@link normalCDF} to adjust its endpoints.
 */
function normalInv(p: f64): f64 {
    const a1: f64 = -3.969683028665376e+01, a2: f64 =  2.209460984245205e+02,
          a3: f64 = -2.759285104469687e+02, a4: f64 =  1.383577518672690e+02,
          a5: f64 = -3.066479806614716e+01, a6: f64 =  2.506628277459239e+00;
    const b1: f64 = -5.447609879822406e+01, b2: f64 =  1.615858368580409e+02,
          b3: f64 = -1.556989798598866e+02, b4: f64 =  6.680131188771972e+01,
          b5: f64 = -1.328068155288572e+01;
    const c1: f64 = -7.784894002430293e-03, c2: f64 = -3.223964580411365e-01,
          c3: f64 = -2.400758277161838e+00, c4: f64 = -2.549732539343734e+00,
          c5: f64 =  4.374664141464968e+00, c6: f64 =  2.938163982698783e+00;
    const d1: f64 =  7.784695709041462e-03, d2: f64 =  3.224671290700398e-01,
          d3: f64 =  2.445134137142996e+00, d4: f64 =  3.754408661907416e+00;
    const pLow: f64 = 0.02425, pHigh: f64 = 1.0 - 0.02425;
    if (p < pLow) {
        const q = Math.sqrt(-2.0 * Math.log(p));
        return (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
               ((((d1 * q + d2) * q + d3) * q + d4) * q + 1.0);
    } else if (p <= pHigh) {
        const q = p - 0.5;
        const r = q * q;
        return (((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q /
               (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1.0);
    } else {
        const q = Math.sqrt(-2.0 * Math.log(1.0 - p));
        return -(((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
                ((((d1 * q + d2) * q + d3) * q + d4) * q + 1.0);
    }
}

/**
 * Estimates the BCa acceleration `a` with a jackknife over the observed sample.
 * It's the standardized third moment of the leave-one-out correlations (the
 * correlation with each point left out in turn). It only depends on the data, so
 * it's the same for every generator and every run. Each leave-one-out correlation
 * is computed by subtracting one point from the sums of the full sample.
 */
function jackknifeAcceleration(): f64 {
    let fsx: f64 = 0, fsy: f64 = 0, fsxx: f64 = 0, fsyy: f64 = 0, fsxy: f64 = 0;
    for (let i = 0; i < N; i++) {
        const x = unchecked(LSAT[i]);
        const y = unchecked(GPA[i]);
        fsx += x; fsy += y; fsxx += x * x; fsyy += y * y; fsxy += x * y;
    }
    const theta = new Float64Array(N);
    let mean: f64 = 0;
    for (let i = 0; i < N; i++) {
        const x = unchecked(LSAT[i]);
        const y = unchecked(GPA[i]);
        const t = correlationFromSums(<f64>(N - 1), fsx - x, fsy - y, fsxx - x * x, fsyy - y * y, fsxy - x * y);
        unchecked(theta[i] = t);
        mean += t;
    }
    mean /= <f64>N;
    let num: f64 = 0, den: f64 = 0;
    for (let i = 0; i < N; i++) {
        const d = mean - unchecked(theta[i]);
        num += d * d * d;
        den += d * d;
    }
    return num / (6.0 * Math.pow(den, 1.5));
}

/** Returns one endpoint of the BCa interval, for the level `alpha` and the bias correction `z0`. */
function bcaEndpoint(sorted: Float64Array, count: i32, z0: f64, accel: f64, alpha: f64): f64 {
    const zAlpha = normalInv(alpha);
    const adjusted = z0 + (z0 + zAlpha) / (1.0 - accel * (z0 + zAlpha));
    return type7Quantile(sorted, count, normalCDF(adjusted));
}

/**
 * Computes the reported statistics from the bootstrap replicates (the standard
 * error, a 95% percentile interval, and a 95% BCa interval). The results are stored
 * in the module-level variables above, and are read through the getters at the
 * bottom of this file.
 */
function summarize(replicates: Float64Array, valid: i32): void {
    _validReplicates = valid;
    if (valid == 0) {
        _standardError = NaN;
        _percentileLow = NaN; _percentileHigh = NaN;
        _bcaLow = NaN; _bcaHigh = NaN;
        return;
    }

    // the bootstrap standard error is the sample standard deviation of the replicates
    let mean: f64 = 0;
    for (let i = 0; i < valid; i++) mean += unchecked(replicates[i]);
    mean /= <f64>valid;
    let sumSq: f64 = 0;
    for (let i = 0; i < valid; i++) {
        const d = unchecked(replicates[i]) - mean;
        sumSq += d * d;
    }
    _standardError = valid > 1 ? Math.sqrt(sumSq / <f64>(valid - 1)) : 0;

    // sort a copy of only the valid replicates, so that unused slots at the end of
    // the array aren't sorted in
    const sorted = new Float64Array(valid);
    for (let i = 0; i < valid; i++) unchecked(sorted[i] = replicates[i]);
    sorted.sort((a: f64, b: f64): i32 => a < b ? -1 : (a > b ? 1 : 0));

    // the percentile interval is the 2.5th and 97.5th percentiles, read directly
    _percentileLow = type7Quantile(sorted, valid, 0.025);
    _percentileHigh = type7Quantile(sorted, valid, 0.975);

    // the BCa interval reads its percentiles at shifted levels. The shift comes from
    // the bias correction z0 (where the median of the replicates sits relative to the
    // observed statistic) and the acceleration (how the statistic's variance changes
    // with its value). For a skewed statistic, these move the interval away from the
    // plain percentiles.
    let less = 0;
    for (let i = 0; i < valid; i++) if (unchecked(replicates[i]) < OBSERVED) less++;
    const z0 = normalInv(<f64>less / <f64>valid);
    const accel = jackknifeAcceleration();
    _bcaLow = bcaEndpoint(sorted, valid, z0, accel, 0.025);
    _bcaHigh = bcaEndpoint(sorted, valid, z0, accel, 0.975);
}

/**
 * Runs the bootstrap with Xoroshiro128+. Draws `resampleCount` resamples of the
 * dataset (N indices each, with replacement), computes the Pearson correlation of
 * each one, and summarizes them. The resample loop is the hot path, with
 * resampleCount * N random draws.
 */
export function runXoroshiro128Plus(resampleCount: i32): void {
    const replicates = new Float64Array(resampleCount);
    let valid = 0;
    for (let b = 0; b < resampleCount; b++) {
        let sx: f64 = 0, sy: f64 = 0, sxx: f64 = 0, syy: f64 = 0, sxy: f64 = 0;
        for (let i = 0; i < N; i++) {
            // a uniform index in [0, N). float53() is in [0, 1), and the i32 cast
            // truncates (the same as floor for non-negative values). The bias from
            // mapping to N values is at most about N / 2^53.
            const idx = <i32>(Xoroshiro128Plus.float53() * <f64>N);
            const x = unchecked(LSAT[idx]);
            const y = unchecked(GPA[idx]);
            sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        }
        const r = correlationFromSums(<f64>N, sx, sy, sxx, syy, sxy);
        // skip a resample where every point is the same (zero variance gives NaN).
        // This is extremely rare.
        if (isFinite(r)) {
            unchecked(replicates[valid] = r);
            valid++;
        }
    }
    summarize(replicates, valid);
}

/**
 * Runs the same bootstrap with PCG. It's identical to {@link runXoroshiro128Plus}
 * apart from the generator namespace. We keep it as a separate loop so that each
 * generator's call is explicit, and each one is timed directly.
 */
export function runPCG(resampleCount: i32): void {
    const replicates = new Float64Array(resampleCount);
    let valid = 0;
    for (let b = 0; b < resampleCount; b++) {
        let sx: f64 = 0, sy: f64 = 0, sxx: f64 = 0, syy: f64 = 0, sxy: f64 = 0;
        for (let i = 0; i < N; i++) {
            const idx = <i32>(PCG.float53() * <f64>N);
            const x = unchecked(LSAT[idx]);
            const y = unchecked(GPA[idx]);
            sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        }
        const r = correlationFromSums(<f64>N, sx, sy, sxx, syy, sxy);
        if (isFinite(r)) {
            unchecked(replicates[valid] = r);
            valid++;
        }
    }
    summarize(replicates, valid);
}

/** Returns the Pearson correlation of the observed sample (about 0.776). */
export function observedCorrelation(): f64 { return OBSERVED; }

/** Returns the bootstrap estimate of the correlation's standard error. */
export function standardError(): f64 { return _standardError; }

/** Returns the lower bound of the 95% percentile confidence interval. */
export function percentileLow(): f64 { return _percentileLow; }

/** Returns the upper bound of the 95% percentile confidence interval. */
export function percentileHigh(): f64 { return _percentileHigh; }

/** Returns the lower bound of the 95% BCa confidence interval. */
export function bcaLow(): f64 { return _bcaLow; }

/** Returns the upper bound of the 95% BCa confidence interval. */
export function bcaHigh(): f64 { return _bcaHigh; }

/** Returns the number of resamples that were used (the requested count, minus any that were skipped). */
export function validReplicates(): i32 { return _validReplicates; }

/** Returns the sample size, n. */
export function sampleSize(): i32 { return N; }

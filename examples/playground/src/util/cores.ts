const FALLBACK_LOGICAL_CORE_COUNT = 1;

/** Number of logical cores that the browser reports, or null if it doesn't report one. */
export const REPORTED_LOGICAL_CORE_COUNT: number | null =
  typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : null;

/** Number of logical cores to use. This is FALLBACK_LOGICAL_CORE_COUNT when the browser doesn't report one. */
export const LOGICAL_CORE_COUNT: number = REPORTED_LOGICAL_CORE_COUNT ?? FALLBACK_LOGICAL_CORE_COUNT;

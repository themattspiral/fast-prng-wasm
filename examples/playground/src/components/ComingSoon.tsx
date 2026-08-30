/** Temporary marker for a pillar still being built on this branch. */
export function ComingSoon({ what }: { what: string }) {
  return <p className="coming-soon">Interactive demo in progress — {what}</p>;
}

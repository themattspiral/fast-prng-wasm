// `git describe --tags --long` prints <tag>-<number of commits since the tag>-g<short commit hash>
const GIT_DESCRIBE_PATTERN = /^(.+)-(\d+)-g([0-9a-f]+)$/;
const LOCAL_BUILD_LABEL = 'local build';

/**
 * Returns the label for the library version that this build was made from.
 * `gitDescribe` is the `git describe --tags --long` output for the built commit.
 * The deploy job provides it, and a local build doesn't have one.
 */
export function libraryVersionLabel(gitDescribe: string | undefined): string {
  if (!gitDescribe) return LOCAL_BUILD_LABEL;
  const match = GIT_DESCRIBE_PATTERN.exec(gitDescribe);
  if (!match) return gitDescribe;
  const [, tag, commitsSinceTag, commitHash] = match;
  // built from the release tag itself, or from a commit on main that is past it
  return commitsSinceTag === '0' ? tag : `${tag} + ${commitsSinceTag} commit(s) (${commitHash})`;
}

export const LIBRARY_VERSION_LABEL = libraryVersionLabel(import.meta.env.VITE_LIBRARY_GIT_DESCRIBE);

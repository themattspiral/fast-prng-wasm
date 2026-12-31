/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `git describe --tags --long` output for the commit being built. The deploy job sets it. */
  readonly VITE_LIBRARY_GIT_DESCRIBE?: string;
}

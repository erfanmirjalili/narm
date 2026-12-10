/**
 * Stand-in for the `server-only` package during Vitest runs.
 *
 * In the Next.js build the real package makes an accidental client import fail;
 * in plain Node there is no bundler, so we alias it to this empty module.
 */
export {};

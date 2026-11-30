/** Stand-in for vite-plugin-pwa's register module in the single-file build. */
export function registerSW(_options?: unknown): () => Promise<void> {
  return async () => {};
}

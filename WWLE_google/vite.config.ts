// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  // Google server SDKs are CommonJS and use __dirname / runtime file loads, so they
  // must not be bundled into the ESM server build: keep them as real packages
  // (traced into .output/server/node_modules).
  // (Lovable's wrapper types only list a few Nitro options; it passes all of them through.)
  nitro: {
    traceDeps: ["firebase-admin", "@google/genai"],
    // One server bundle: Nitro's per-library chunking trips a Rollup bug on
    // circular polyfill chunks once these packages are external.
    rollupConfig: { output: { inlineDynamicImports: true } },
  } as unknown as { preset?: string },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

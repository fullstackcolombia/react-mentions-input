import { defineConfig, type Options } from 'tsup';

// Two independent builds so that `server` never shares a chunk with the client bundle.
// `dist` is emptied by the build script: `clean` here would let one build delete the other.
const shared: Options = { format: ['esm', 'cjs'], target: 'es2020', clean: false };

export default defineConfig([
  {
    ...shared,
    entry: { index: 'src/index.ts', styles: 'src/styles.css' },
    dts: { entry: { index: 'src/index.ts' } },
    // esbuild drops module directives while bundling, so it is re-added here.
    banner: { js: '"use client";' },
  },
  { ...shared, entry: { server: 'src/server.ts' }, dts: true },
]);

import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  sourcemap: true,
  clean: true,
  // The shared workspace package is bundled; third-party dependencies stay external.
  noExternal: ['@sevasadan/shared'],
});

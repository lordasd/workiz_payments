import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    env: { CHAOS: '0' },
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});

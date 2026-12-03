import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Production builds are served from https://<user>.github.io/necrobaud/.
// Dev server and tests keep the root base.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/necrobaud/' : '/',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
}));

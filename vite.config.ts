import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { analyzerPlugin } from './scripts/analyzer-plugin.js';

export default defineConfig({
  plugins: [react(), analyzerPlugin()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});

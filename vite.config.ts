import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// The API port: the environment first, then .env, then the default (design section 4).
export default defineConfig(({ mode }) => {
  const apiPort =
    process.env.ROCKET_API_PORT ??
    loadEnv(mode, process.cwd(), 'ROCKET_').ROCKET_API_PORT ??
    '3100';
  const proxy = { '/api': `http://127.0.0.1:${apiPort}` };
  return {
    server: { proxy },
    preview: { proxy },
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
      include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'server/**/*.test.ts'],
    },
  };
});

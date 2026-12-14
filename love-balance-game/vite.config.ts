import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Cloudflare Pages 루트 배포(https://love-balance-game.pages.dev/) 기준.
// base는 환경변수로 바꿀 수 있지만 기본값은 '/'다.
// 공유 링크 기준 주소는 src/config/app-config.ts 한 곳에서 고정한다.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [react()],
    build: {
      target: 'es2022',
      cssCodeSplit: true,
    },
    test: {
      css: true,
      environment: 'node',
      include: ['tests/**/*.test.ts'],
      env: {
        VITE_PUBLIC_BASE_URL: env.VITE_PUBLIC_BASE_URL || 'https://love-balance-game.pages.dev/',
      },
    },
  };
});

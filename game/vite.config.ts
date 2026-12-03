import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// mode 'single': 파일 하나짜리 HTML로 묶기 위해 그림까지 전부 data URI로 넣는다.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    cssCodeSplit: false,
  },
}));

// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';

// https://astro.build/config
export default defineConfig({
  integrations: [svelte()],
  vite: {
    ssr: {
      // Exclude mind-ar from SSR processing (it uses require() / browser APIs)
      external: ['mind-ar'],
    },
    optimizeDeps: {
      exclude: ['mind-ar'],
    },
  },
});
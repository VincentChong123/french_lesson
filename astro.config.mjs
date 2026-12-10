import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  site: process.env.ASTRO_SITE || 'https://french.vincentchong.dev',
  base: process.env.ASTRO_BASE || '/',
  output: 'static',
  server: {
    host: '127.0.0.1',
  },
  vite: {
    server: {
      host: '127.0.0.1',
    },
  },
  adapter: cloudflare({
    imageService: 'compile',
    platformProxy: {
      enabled: false,
    },
  }),
  integrations: [mdx(), preact()],
});

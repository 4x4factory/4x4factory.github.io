// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://4x4factory.github.io',
  integrations: [sitemap()],
});

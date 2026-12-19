// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync } from 'node:fs';

// 작업 사진이 아직 없으면 빈 갤러리 페이지를 사이트맵에서 뺌
const hasWorkPhotos = readdirSync(new URL('./src/assets/photos/work/', import.meta.url)).some((f) =>
  /\.(jpe?g|png|webp)$/i.test(f),
);

export default defineConfig({
  site: 'https://4x4factory.co.kr',
  integrations: [sitemap({ filter: (page) => hasWorkPhotos || !page.endsWith('/gallery/') })],
});

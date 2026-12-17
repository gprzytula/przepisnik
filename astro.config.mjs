import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { writeServiceWorker } from './src/lib/precache.ts';

// Writes the offline service worker once every file of the site exists.
const offline = {
  name: 'offline',
  hooks: {
    'astro:build:done': ({ dir, logger }) => {
      const template = fileURLToPath(new URL('./src/sw.js', import.meta.url));
      const count = writeServiceWorker(fileURLToPath(dir), template);
      logger.info(`sw.js saves ${count} files for offline use`);
    },
  },
};

// GitHub Pages serves the site from /<repo-name>/.
export default defineConfig({
  base: '/przepisnik',
  // Astro 7 would otherwise drop the space between words on separate lines.
  compressHTML: true,
  integrations: [offline],
});

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { writePolicies } from './src/lib/csp.ts';
import { writeServiceWorker } from './src/lib/precache.ts';

// Once every page exists: adds the security policy, then writes the offline
// service worker, which lists the finished pages by their content.
const finish = {
  name: 'finish',
  hooks: {
    'astro:build:done': ({ dir, logger }) => {
      const pages = writePolicies(fileURLToPath(dir));
      logger.info(`security policy added to ${pages} pages`);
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
  integrations: [finish],
});

// @ts-check
import { rename, rmdir } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

/** Cloudflare Pages serves the closest `404.html`, so English needs its own at `/en/404.html`. */
const english404 = {
  name: 'english-404',
  hooks: {
    /** @param {{ dir: URL }} options */
    'astro:build:done': async ({ dir }) => {
      await rename(new URL('en/404/index.html', dir), new URL('en/404.html', dir));
      await rmdir(new URL('en/404', dir));
    },
  },
};

export default defineConfig({
  site: 'https://fundum.pages.dev',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [english404],
  markdown: { syntaxHighlight: false },
});

import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://freightverse.io',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  // Keep scripts, fonts and images as hashed files so they cache and the CSP needs no inline scripts.
  vite: { build: { assetsInlineLimit: 0 } },
});

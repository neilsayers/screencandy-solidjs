// @ts-check
import { defineConfig } from 'astro/config';
import solid from '@astrojs/solid-js';

// https://astro.build/config
export default defineConfig({
  // Fully static output: WordPress content is fetched once, at build time.
  output: 'static',
  integrations: [solid()],
});

# ScreenCandy work: Astro + SolidJS

A portfolio of my web work, built with **Astro** and a **SolidJS** island, using content from my WordPress site ([screencandy.co.uk](https://screencandy.co.uk/)) through its REST API.

## What it shows

- **Astro static build:** content is fetched from WordPress once, at build time. Every page is pre-rendered HTML, and project pages ship no JavaScript at all.
- **A SolidJS island:** the "Selected work" filter is the only interactive part, hydrated with `client:load`. The whole page loads about 11 KB of JavaScript (gzipped), including Solid itself.
  - `createSignal` for filter state, `createMemo` for the derived tag list and results, and `createEffect` + `on` to keep the URL in sync, so filtered views can be shared (for example `/?type=contract&tag=React`).
  - Server-rendered first, so all projects are visible before JavaScript loads or if it fails.
- **WordPress as a headless CMS:** the same REST API that powers the main site's Next.js front end. It uses a custom `screencandy/v1/home` endpoint for curated project content, and core `wp/v2/project` for slugs.
- **Semantic, accessible HTML (aiming for WCAG 2.1 AA):** landmarks, a skip link, one `h1` per page, a fieldset/legend radio group, toggle buttons with `aria-pressed`, a `role="status"` live result count, `aria-expanded` on the tag toggle, visible focus styles and whole-card links that keep a single, well-named link.
- **Mobile-first CSS with no framework:** CSS Grid layouts (`auto-fill`/`minmax` card grid, named grid areas on project pages), BEM naming, custom properties, dark mode via `prefers-color-scheme`, and `prefers-reduced-motion` support.
- **TypeScript throughout,** with strict mode and typed API responses.

## Project structure

```
src/
  lib/wp.ts                     WordPress API client: fetch, normalise, decode entities
  components/ProjectExplorer.tsx SolidJS island: filters, search, project cards
  layouts/Base.astro            Page shell: header, skip link, footer
  pages/index.astro             Home: hero, work filter, about this build
  pages/work/[slug].astro       One static page per project (getStaticPaths)
  styles/global.css             All styles (BEM blocks)
```

## Running it

Requires Node 22.23.4 or later. A matching Node version is included as a dev dependency, so the npm scripts work even if your system Node is slightly older.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve the built site
```

To use a different WordPress install, set `WP_API_URL` (default `https://screencandy.co.uk/wp-json`).

## Deploying

It's a static site, so any static host works (Netlify, Vercel, Cloudflare Pages, GitHub Pages):

- Build command: `npm run build`
- Output directory: `dist`

Because content is fetched at build time, new WordPress content appears after the next build. A deploy hook triggered when a project is saved would keep the site up to date.

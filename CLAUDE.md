# Handover: ScreenCandy work (Astro + SolidJS)

See also `AGENTS.md` (Astro's own agent notes: dev server commands and docs links) and `README.md` (public-facing overview).

## What this is and why it exists

A small portfolio of Neil's work, built with **Astro** and one **SolidJS** island, using content from his WordPress site (screencandy.co.uk) through its REST API.

It was built in November 2026 as a **demo for contract applications** that ask for SolidJS and Astro/Gatsby. Neil has used neither commercially. His CVs list it as a *personal project*: "a portfolio built from scratch with Astro, SolidJS and strict TypeScript, using the ScreenCandy WordPress REST API". Keep the code something he can talk through confidently in an interview: idiomatic, commented where Solid differs from React, and not over-engineered.

Main WordPress site: a separate Next.js front end (`../screencandy-vercel` / `../screencandy-2026`) uses the same API.

## Status

- **Working:** builds and passes `npx astro check` with 0 errors; `npm audit` shows 0 vulnerabilities.
- **Tested in a browser:**
  - Filters, search, empty state and "Clear filters".
  - Restoring filters from a URL.
  - The tag show/hide toggle.
  - Mobile width with no horizontal scroll.
  - Light and dark mode.
- **Git:** `main` is pushed to `git@github.com:neilsayers/screencandy-solidjs.git` (SSH; HTTPS has no credentials on this Mac).
- **Names:** the folder is `screencandy-solid`, the repo is `screencandy-solidjs`, and the npm package is `screencandy-astro-solid`. They are the same project.
- **Deployed on SiteGround** at https://neils206.sg-host.com/ (Site Tools → Devs → Node.js). The GitHub repo is connected with auto-deploy on `main`, so a push redeploys. Settings: Astro preset, Node 22, `npm run build`. There is no deploy script or GitHub Action; the connection lives in Site Tools. Neil's Next.js app (`../screencandy-vercel`) is deployed the same way, although its README still says Vercel.
- **Restyled** to match the ScreenCandy WordPress theme, taking tokens from `../screencandy-2026/wp-content/themes/screencandy/resources/css/tokens.css` (navy `#00304b`, blue `#0571b0`, pale `#a8dadd`, yellow `#ecc30b`; Archivo headings, Karla body, self-hosted through `@fontsource-variable/*`). The header is navy in both colour schemes. The focus ring is navy in light mode, and yellow only on navy (dark mode). Not like-for-like; it is a quick demo.

## Stack and versions

- Astro 7.4.13 (`output: 'static'`), `@astrojs/solid-js` 7.1.6, solid-js 1.9.20, TypeScript (strict, `jsxImportSource: "solid-js"`).
- **Node gotcha:** Astro 7 needs Node ≥ 22.23.4, but the system Node is 22.23.3. Rather than change the system Node, `node@22.23.5` is a **dev dependency**, so npm scripts pick it up from `node_modules/.bin`. `.nvmrc` says 22.23.5. Don't remove it, and don't downgrade to Astro 6 (critical security advisories).
- No CSS framework, and no state library. Fonts: `@fontsource-variable/archivo` and `@fontsource-variable/karla`.

## How it works

```
src/lib/wp.ts                   WordPress client: fetch (cached per build), normalise, decode entities, build srcset
src/components/ProjectExplorer.tsx  SolidJS island: audience filter, search, tag chips, cards
src/layouts/Base.astro          Shell: en-GB, skip link, header/nav, main#main, footer
src/pages/index.astro           Hero (from API), <ProjectExplorer client:load>, "About this build"
src/pages/work/[slug].astro     One static page per project via getStaticPaths, previous/next pager; ships zero JS
src/styles/global.css           All styles, BEM blocks, design tokens, dark mode, reduced motion
```

### Data, fetched at build time only

- Base URL: `WP_API_URL` env var, defaulting to `https://screencandy.co.uk/wp-json`.
- `GET /screencandy/v1/home` is the main source. It's a custom route on Neil's WP and includes:
  - the hero (heading, intro HTML);
  - `contract.projects` and `business.projects`, each with title, kind, blurb, detail HTML, note, url, tags and WP image sizes;
  - an about section.
  - Other custom routes: `screencandy/v1/site`, `/blog`, `/pages`.
- `GET /wp/v2/project?per_page=100&_fields=id,slug` is used **only to map id → slug**. The core `project` endpoint has no content field.
- WP data: custom post types `project` and `testimonial`; taxonomies `audience` (Contract = 2, Business = 3) and `project_tag`.
- Audience maps from `contract` to "Contract" and from `business` to "Client projects".
- There are currently **7 projects** (there were 8 earlier; one was removed in WordPress, which is expected).
- Content changes in WordPress only appear after a rebuild.

### The Solid island (`ProjectExplorer.tsx`)

- State: signals `audience`, `query`, `selectedTags`, `showAllTags`.
- Derived values: memos `allTags` (sorted by frequency), `visibleTags` (top `TAGS_SHOWN_BY_DEFAULT = 10`, plus any selected tags) and `filtered`.
- Restores state from the URL in `onMount`, using the params `type`, `q` and `tag` (repeatable).
- `createEffect(on([...], ..., { defer: true }))` writes the state back with `history.replaceState`, so typing adds no history entries.
- Server-rendered by Astro first, so all projects show without JavaScript.

Solid rules this code follows. Keep to them, and keep the comments that explain them, because Neil uses them in interviews:
- Components run **once**, and reactivity lives in signals and memos.
- **Don't destructure props.** Read them through `props.x`.
- Use `<For>` and `<Show>` rather than `.map` and `&&` in JSX.

### Accessibility and markup conventions (aiming for WCAG 2.1 AA)

- One `h1` per page and landmarks.
- The audience filter is a fieldset/legend radio group.
- Chips are `<button aria-pressed>`, and the tag toggle uses `aria-expanded`/`aria-controls`.
- The result count is a `role="status"` live region.
- Cards are stretched-link cards with a single, well-named link.
- Card images use `alt=""` (decorative there); project-page images use the WP alt text.
- `set:html` is used for WordPress HTML (a trusted source, Neil's own site).

### CSS

- Mobile-first, with BEM naming.
- CSS Grid throughout: the card grid uses `repeat(auto-fill, minmax(min(100%, 18rem), 1fr))`, and project pages use named grid areas.
- Custom properties for tokens, dark mode via `prefers-color-scheme`, and `prefers-reduced-motion` support.
- These match the HTML/CSS skills in the job adverts, so keep them.

## Commands

```bash
npm run dev       # http://localhost:4321 (or astro dev --background, see AGENTS.md)
npm run build     # static site in dist/
npm run preview
npx astro check   # type check
```

## Likely next tasks

1. **Redeploys:** pushing to `main` triggers one. WordPress content changes need a redeploy too ("Save and deploy" in Site Tools, or a push).
2. **Make the GitHub repo public** if it isn't already, because his CV links to it. Neil does this in GitHub settings.
3. Optionally, a **WordPress deploy hook**, so saving a project triggers a rebuild (check whether SiteGround offers a hook URL).
4. Neil may want the live URL added to his CVs and job emails. If a proper domain is used, add `site` to `astro.config.mjs`, plus a sitemap and Open Graph tags.

## Working with Neil

- He's a London front-end/WordPress developer (ScreenCandy), with 8 years of React/TypeScript.
- He writes in British English.
- Before pushing, publishing, or creating accounts and repos, ask first.
- Don't put claims in the README or about-page copy that he can't back up.

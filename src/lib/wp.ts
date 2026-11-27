/**
 * Build-time data layer for the ScreenCandy WordPress REST API.
 *
 * Uses two endpoints:
 * - /screencandy/v1/home  custom endpoint: hero copy plus curated project lists
 * - /wp/v2/project        core endpoint: maps project IDs to slugs for routing
 */

const API_URL = (import.meta.env.WP_API_URL ?? 'https://screencandy.co.uk/wp-json').replace(/\/$/, '');

export type Audience = 'contract' | 'business';

export interface ProjectImage {
  src: string;
  srcset: string;
  width: number;
  height: number;
  alt: string;
}

/** Plain, serialisable shape that is safe to pass to a client-side island. */
export interface ProjectSummary {
  id: number;
  slug: string;
  title: string;
  kind: string;
  blurb: string;
  note: string | null;
  audience: Audience;
  tags: string[];
  image: ProjectImage | null;
}

export interface Project extends ProjectSummary {
  /** Trusted HTML from the site's own WordPress editor. */
  detailHtml: string;
  url: string | null;
}

export interface Hero {
  heading: string;
  introHtml: string;
}

// --- Raw API shapes (only the fields we use) ---

interface RawSize {
  url: string;
  width: number;
  height: number;
}

interface RawHomeProject {
  id: number;
  title: string;
  kind: string;
  blurb: string;
  detail: string | null;
  note: string | null;
  url: string | null;
  is_placeholder: boolean;
  tags: string[];
  image: { alt: string | null; sizes: Record<string, RawSize | undefined> } | null;
}

interface RawHome {
  hero: { heading: string; intro: string };
  contract: { projects: RawHomeProject[] };
  business: { projects: RawHomeProject[] };
}

interface RawWpProject {
  id: number;
  slug: string;
}

// --- Helpers ---

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`WordPress API request failed: ${res.status} ${res.statusText} (${path})`);
  }
  return (await res.json()) as T;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
};

/** WordPress texturises plain-text fields into HTML entities; turn them back into characters. */
export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function toImage(raw: RawHomeProject['image'], fallbackAlt: string): ProjectImage | null {
  if (!raw) return null;
  const sizes = Object.values(raw.sizes).filter((s): s is RawSize => Boolean(s?.url));
  if (sizes.length === 0) return null;
  sizes.sort((a, b) => a.width - b.width);
  // Default to the "large" size where available, so browsers without srcset still get a sharp image.
  const preferred = raw.sizes.large ?? sizes[sizes.length - 1];
  return {
    src: preferred.url,
    srcset: sizes.map((s) => `${s.url} ${s.width}w`).join(', '),
    width: preferred.width,
    height: preferred.height,
    alt: decodeEntities(raw.alt ?? fallbackAlt),
  };
}

// --- Public API ---

let cache: Promise<{ hero: Hero; projects: Project[] }> | undefined;

/** Fetches and normalises everything once per build, however many pages ask for it. */
export function getSiteData() {
  cache ??= (async () => {
    const [home, wpProjects] = await Promise.all([
      getJson<RawHome>('/screencandy/v1/home'),
      getJson<RawWpProject[]>('/wp/v2/project?per_page=100&_fields=id,slug'),
    ]);

    const slugs = new Map(wpProjects.map((p) => [p.id, p.slug]));

    const normalise = (raw: RawHomeProject, audience: Audience): Project | null => {
      const slug = slugs.get(raw.id);
      if (!slug || raw.is_placeholder) return null;
      const title = decodeEntities(raw.title);
      return {
        id: raw.id,
        slug,
        title,
        kind: decodeEntities(raw.kind),
        blurb: decodeEntities(raw.blurb),
        note: raw.note ? decodeEntities(raw.note) : null,
        audience,
        tags: (raw.tags ?? []).map(decodeEntities),
        image: toImage(raw.image, `${title} screenshot`),
        detailHtml: raw.detail ?? '',
        url: raw.url,
      };
    };

    const projects = [
      ...home.contract.projects.map((p) => normalise(p, 'contract')),
      ...home.business.projects.map((p) => normalise(p, 'business')),
    ].filter((p): p is Project => p !== null);

    return {
      hero: { heading: decodeEntities(home.hero.heading), introHtml: home.hero.intro },
      projects,
    };
  })();
  return cache;
}

/** Strips the fields an island doesn't need, keeping the page's serialised props small. */
export function toSummary({ detailHtml: _detail, url: _url, ...summary }: Project): ProjectSummary {
  return summary;
}

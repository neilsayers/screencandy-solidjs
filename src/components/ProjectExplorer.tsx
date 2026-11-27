import { createEffect, createMemo, createSignal, For, on, onMount, Show } from 'solid-js';
import type { Audience, ProjectSummary } from '../lib/wp';

type AudienceFilter = Audience | 'all';

interface Props {
  projects: ProjectSummary[];
}

const AUDIENCE_OPTIONS: { value: AudienceFilter; label: string }[] = [
  { value: 'all', label: 'All work' },
  { value: 'contract', label: 'Contract' },
  { value: 'business', label: 'Client projects' },
];

const TAGS_SHOWN_BY_DEFAULT = 10;

const isAudienceFilter = (value: string | null): value is AudienceFilter =>
  AUDIENCE_OPTIONS.some((option) => option.value === value);

/**
 * Filterable project grid.
 *
 * Rendered to HTML on the server by Astro (so it works without JavaScript),
 * then hydrated as an island. State lives in Solid signals; derived lists are
 * memos, so only the parts of the DOM that depend on a changed value update.
 */
export default function ProjectExplorer(props: Props) {
  // Note: props are read through `props.` rather than destructured, which keeps them reactive in Solid.
  const [audience, setAudience] = createSignal<AudienceFilter>('all');
  const [query, setQuery] = createSignal('');
  const [selectedTags, setSelectedTags] = createSignal<string[]>([]);

  // Every tag, most used first, so the most useful filters lead.
  const allTags = createMemo(() => {
    const counts = new Map<string, number>();
    for (const project of props.projects) {
      for (const tag of project.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
      .map(([tag]) => tag);
  });

  // Show the most-used tags up front; selected tags always stay visible.
  const [showAllTags, setShowAllTags] = createSignal(false);
  const visibleTags = createMemo(() => {
    const tags = allTags();
    if (showAllTags() || tags.length <= TAGS_SHOWN_BY_DEFAULT) return tags;
    const selected = selectedTags();
    return tags.filter((tag, index) => index < TAGS_SHOWN_BY_DEFAULT || selected.includes(tag));
  });

  const filtered = createMemo(() => {
    const type = audience();
    const terms = query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    const tags = selectedTags();

    return props.projects.filter((project) => {
      if (type !== 'all' && project.audience !== type) return false;
      if (!tags.every((tag) => project.tags.includes(tag))) return false;
      if (terms.length === 0) return true;
      const haystack = [project.title, project.kind, project.blurb, ...project.tags].join(' ').toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  });

  const hasFilters = () => audience() !== 'all' || query().trim() !== '' || selectedTags().length > 0;

  const toggleTag = (tag: string) =>
    setSelectedTags((current) => (current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]));

  const clearFilters = () => {
    setAudience('all');
    setQuery('');
    setSelectedTags([]);
  };

  // Restore filters from the URL after hydration, so a filtered view can be shared or bookmarked.
  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get('type');
    if (isAudienceFilter(type)) setAudience(type);
    setQuery(params.get('q') ?? '');
    const known = new Set(allTags());
    setSelectedTags(params.getAll('tag').filter((tag) => known.has(tag)));
  });

  // Keep the URL in step with the filters, without adding a history entry per keystroke.
  createEffect(
    on(
      [audience, query, selectedTags],
      ([type, q, tags]) => {
        // Start from the current query string and replace only our own params, so others (e.g. utm_*) survive.
        const params = new URLSearchParams(window.location.search);
        for (const key of ['type', 'q', 'tag']) params.delete(key);
        if (type !== 'all') params.set('type', type);
        if (q.trim()) params.set('q', q.trim());
        for (const tag of tags) params.append('tag', tag);
        const search = params.toString();
        const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', url);
      },
      { defer: true },
    ),
  );

  return (
    <div class="project-explorer">
      <form class="project-explorer__filters" role="search" aria-label="Filter work" onSubmit={(e) => e.preventDefault()}>
        <fieldset class="segmented">
          <legend class="project-explorer__label">Type of work</legend>
          <div class="segmented__options">
            <For each={AUDIENCE_OPTIONS}>
              {(option) => (
                <label class="segmented__option">
                  <input
                    class="segmented__input"
                    type="radio"
                    name="audience"
                    value={option.value}
                    checked={audience() === option.value}
                    onChange={() => setAudience(option.value)}
                  />
                  <span class="segmented__text">{option.label}</span>
                </label>
              )}
            </For>
          </div>
        </fieldset>

        <div class="project-explorer__search">
          <label class="project-explorer__label" for="project-search">
            Search
          </label>
          <input
            class="project-explorer__input"
            id="project-search"
            type="search"
            placeholder="e.g. React, accessibility, events"
            autocomplete="off"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </div>

        <div class="project-explorer__tags">
          <p class="project-explorer__label" id="tag-filter-label">
            Technologies and sectors
          </p>
          <ul class="chip-list" id="tag-filter-list" role="list" aria-labelledby="tag-filter-label">
            <For each={visibleTags()}>
              {(tag) => (
                <li>
                  <button
                    type="button"
                    class="chip"
                    classList={{ 'chip--active': selectedTags().includes(tag) }}
                    aria-pressed={selectedTags().includes(tag)}
                    onClick={() => toggleTag(tag)}
                  >
                    {tag}
                  </button>
                </li>
              )}
            </For>
          </ul>
          <Show when={allTags().length > TAGS_SHOWN_BY_DEFAULT}>
            <button
              type="button"
              class="link-button project-explorer__more"
              aria-controls="tag-filter-list"
              aria-expanded={showAllTags()}
              onClick={() => setShowAllTags((shown) => !shown)}
            >
              {showAllTags() ? 'Show fewer tags' : `Show all ${allTags().length} tags`}
            </button>
          </Show>
        </div>
      </form>

      <div class="project-explorer__summary">
        <p class="project-explorer__status" role="status">
          Showing {filtered().length} of {props.projects.length} projects
        </p>
        <Show when={hasFilters()}>
          <button type="button" class="link-button" onClick={clearFilters}>
            Clear filters
          </button>
        </Show>
      </div>

      <Show
        when={filtered().length > 0}
        fallback={
          <div class="project-explorer__empty">
            <p>No projects match those filters.</p>
            <button type="button" class="button" onClick={clearFilters}>
              Show all work
            </button>
          </div>
        }
      >
        <ul class="project-grid" role="list">
          <For each={filtered()}>{(project) => <ProjectCard project={project} />}</For>
        </ul>
      </Show>
    </div>
  );
}

function ProjectCard(props: { project: ProjectSummary }) {
  const headingId = () => `project-${props.project.id}`;
  return (
    <li class="project-grid__item">
      <article class="project-card" aria-labelledby={headingId()}>
        <Show when={props.project.image}>
          {(image) => (
            <div class="project-card__media">
              <img
                class="project-card__image"
                src={image().src}
                srcset={image().srcset}
                sizes="(min-width: 64rem) 22rem, (min-width: 40rem) 45vw, 100vw"
                width={image().width}
                height={image().height}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </div>
          )}
        </Show>
        <div class="project-card__body">
          <p class="project-card__kind">{props.project.kind}</p>
          <h3 class="project-card__title" id={headingId()}>
            <a class="project-card__link" href={`/work/${props.project.slug}/`}>
              {props.project.title}
            </a>
          </h3>
          <p class="project-card__blurb">{props.project.blurb}</p>
          <ul class="tag-list tag-list--compact" role="list" aria-label="Tags">
            <For each={props.project.tags.slice(0, 4)}>{(tag) => <li class="tag-list__item">{tag}</li>}</For>
          </ul>
        </div>
      </article>
    </li>
  );
}

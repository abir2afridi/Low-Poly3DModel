import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Box, Search, X } from 'lucide-react';
import { MODEL_CATEGORIES, type ModelCategory, type ModelEntry } from '../models/types';
import { countCodeLines, filterModels, sortModels, type ModelSortOption } from '../utils/catalog';

interface CatalogViewProps {
  models: ModelEntry[];
  onSelectModel: (id: string) => void;
  onOpenGuide: () => void;
}

export function CatalogView({ models, onSelectModel, onOpenGuide }: CatalogViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ModelCategory | 'All'>('All');
  const [sortBy, setSortBy] = useState<ModelSortOption>('featured');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = useMemo(
    () => sortModels(filterModels(models, searchQuery, selectedCategory), sortBy),
    [models, searchQuery, selectedCategory, sortBy],
  );

  const hasFilters = searchQuery.trim().length > 0 || selectedCategory !== 'All' || sortBy !== 'featured';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSortBy('featured');
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-7 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Ready-made low-poly 3D models for Three.js
          </h1>
          <p className="mt-2.5 text-base text-slate-600 dark:text-slate-400">
            Inspect interactive dioramas directly in the browser, tune sky and weather states, and copy standalone React components straight into your app.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Add a model</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <label htmlFor="model-search" className="sr-only">
            Search 3D models
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchRef}
            id="model-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search models, tags, or press /..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
          role="group"
          aria-label="Filter models by category"
        >
          {(['All', ...MODEL_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results count & sort control */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <p className="tabular-nums">
            Showing {filtered.length} of {models.length} models
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="catalog-sort" className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Sort by
          </label>
          <select
            id="catalog-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ModelSortOption)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="featured">Featured</option>
            <option value="name">Name (A–Z)</option>
            <option value="difficulty">Complexity</option>
            <option value="lines">Code Size</option>
          </select>
        </div>
      </div>

      {/* Model Grid or Empty State */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <Search className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No matching models found
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Try another keyword or clear the active category filter to browse the entire shelf.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
          >
            Show all models
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((model) => {
            const lineCount = countCodeLines(model.sourceCode);
            const imgFailed = brokenImages[model.id];
            return (
              <article
                key={model.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-emerald-500/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/60"
              >
                <button
                  type="button"
                  onClick={() => onSelectModel(model.id)}
                  className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
                >
                  {/* Thumbnail Preview */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#eef1f6] dark:bg-slate-800">
                    {!model.previewImage ? (
                      <div className="pointer-events-none h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.03]">
                        <model.component
                          playing={false}
                          skyMode="day"
                          weather="clear"
                          stageTheme="light"
                          className="h-full w-full"
                        />
                      </div>
                    ) : imgFailed ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400">
                        <Box className="h-8 w-8" />
                        <span className="text-xs font-medium">{model.componentName}</span>
                      </div>
                    ) : (
                      <img
                        src={model.previewImage}
                        alt={`Isometric low-poly preview of ${model.name}`}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [model.id]: true }))}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      />
                    )}
                  </div>

                  {/* Card Body — unboxed typographic metadata */}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{model.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{model.difficulty}</span>
                    </div>

                    <h2 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                      {model.name}
                    </h2>

                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {model.description}
                    </p>

                    <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">{model.tags.slice(0, 3).join(' · ')}</span>
                      <span className="font-mono tabular-nums shrink-0 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                        {lineCount} lines
                      </span>
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

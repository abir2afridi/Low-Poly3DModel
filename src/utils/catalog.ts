import type { ModelCategory, ModelEntry } from '../models/types';

export function filterModels(
  models: ModelEntry[],
  searchQuery: string,
  selectedCategory: ModelCategory | 'All',
): ModelEntry[] {
  const q = searchQuery.trim().toLowerCase();

  return models.filter((model) => {
    const matchesCategory = selectedCategory === 'All' || model.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!q) return true;

    const haystack = [
      model.name,
      model.description,
      model.category,
      model.difficulty,
      model.componentName,
      ...model.tags,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

export function groupModelsByCategory(
  models: ModelEntry[],
  categoryOrder: ModelCategory[],
): Array<{ category: ModelCategory; items: ModelEntry[] }> {
  const grouped = new Map<ModelCategory, ModelEntry[]>();

  for (const model of models) {
    const list = grouped.get(model.category);
    if (list) {
      list.push(model);
    } else {
      grouped.set(model.category, [model]);
    }
  }

  const result: Array<{ category: ModelCategory; items: ModelEntry[] }> = [];
  for (const category of categoryOrder) {
    const items = grouped.get(category);
    if (items && items.length > 0) {
      result.push({ category, items });
    }
  }

  // Include any categories not listed in categoryOrder so future models always appear
  for (const [category, items] of grouped.entries()) {
    if (!categoryOrder.includes(category) && items.length > 0) {
      result.push({ category, items });
    }
  }

  return result;
}

export type ModelSortOption = 'featured' | 'name' | 'difficulty' | 'lines';

const DIFFICULTY_RANK: Record<string, number> = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

export function sortModels(models: ModelEntry[], sortBy: ModelSortOption): ModelEntry[] {
  const copy = [...models];
  switch (sortBy) {
    case 'name':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'difficulty':
      return copy.sort(
        (a, b) =>
          (DIFFICULTY_RANK[a.difficulty] ?? 0) - (DIFFICULTY_RANK[b.difficulty] ?? 0) ||
          a.name.localeCompare(b.name),
      );
    case 'lines':
      return copy.sort((a, b) => countCodeLines(b.sourceCode) - countCodeLines(a.sourceCode));
    case 'featured':
    default:
      return copy;
  }
}

export function getAdjacentModels(
  models: ModelEntry[],
  currentId: string,
): { prev: ModelEntry | null; next: ModelEntry | null } {
  const idx = models.findIndex((m) => m.id === currentId);
  if (idx === -1 || models.length <= 1) return { prev: null, next: null };
  const prev = models[(idx - 1 + models.length) % models.length];
  const next = models[(idx + 1) % models.length];
  return { prev, next };
}

export function parseHashRoute(hash: string): { type: 'catalog' } | { type: 'guide' } | { type: 'model'; id: string } {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned || cleaned === 'catalog') return { type: 'catalog' };
  if (cleaned === 'guide') return { type: 'guide' };
  if (cleaned.startsWith('model/')) {
    const id = decodeURIComponent(cleaned.slice('model/'.length).trim());
    if (id) return { type: 'model', id };
  }
  return { type: 'catalog' };
}

export function formatHashRoute(route: { type: 'catalog' } | { type: 'guide' } | { type: 'model'; id: string }): string {
  if (route.type === 'guide') return '#/guide';
  if (route.type === 'model') return `#/model/${encodeURIComponent(route.id)}`;
  return '#/catalog';
}

export function formatInstallCommand(dependencies: string[]): string {
  const unique = Array.from(new Set(dependencies.map((d) => d.trim()).filter(Boolean)));
  if (unique.length === 0) return 'npm install three @types/three';
  return `npm install ${unique.join(' ')}`;
}

export function countCodeLines(source: string): number {
  if (!source) return 0;
  return source.split(/\r?\n/).length;
}

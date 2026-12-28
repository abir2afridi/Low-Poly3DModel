import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countCodeLines,
  filterModels,
  formatHashRoute,
  formatInstallCommand,
  getAdjacentModels,
  groupModelsByCategory,
  parseHashRoute,
  sortModels,
} from './catalog';
import type { ModelEntry } from '../models/types';
import { MODEL_CATEGORIES } from '../models/types';

const StubComponent = () => null;

const SAMPLE_MODELS: ModelEntry[] = [
  {
    id: 'floating-island',
    name: 'Floating Island Ecosystem',
    componentName: 'FloatingIsland',
    fileName: 'FloatingIsland.tsx',
    category: 'Nature & Islands',
    description: 'Hills, pine trees, clouds, and sun/moon cycle.',
    tags: ['island', 'clouds', 'birds'],
    difficulty: 'Intermediate',
    previewImage: '/island.jpg',
    component: StubComponent,
    sourceCode: 'export function FloatingIsland() {}',
    usageSnippet: '<FloatingIsland />',
    controls: [],
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'journey-diorama',
    name: 'Journey Day Diorama',
    componentName: 'JourneyDiorama',
    fileName: 'JourneyDiorama.tsx',
    category: 'Vehicles & City',
    description: 'School bus, tunnel, waterfall, foxes, and monkey.',
    tags: ['bus', 'tunnel', 'waterfall'],
    difficulty: 'Advanced',
    previewImage: '/journey.jpg',
    component: StubComponent,
    sourceCode: 'line1\nline2\nline3',
    usageSnippet: '<JourneyDiorama />',
    controls: [],
    dependencies: ['three', '@types/three'],
  },
  {
    id: 'tropical-pack',
    name: 'Tropical Banana & Palm Pack',
    componentName: 'TropicalPack',
    fileName: 'TropicalPack.tsx',
    category: 'Props & Trees',
    description: 'Arched-leaf banana tree and coconut palm.',
    tags: ['banana', 'palm', 'tree'],
    difficulty: 'Beginner',
    previewImage: '/tropical.jpg',
    component: StubComponent,
    sourceCode: 'export const ok = true;',
    usageSnippet: '<TropicalPack />',
    controls: [],
    dependencies: ['three', '@types/three'],
  },
];

test('filterModels returns all models when query is empty and category is All', () => {
  const result = filterModels(SAMPLE_MODELS, '', 'All');
  assert.equal(result.length, 3);
});

test('filterModels filters by category accurately', () => {
  const result = filterModels(SAMPLE_MODELS, '', 'Vehicles & City');
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'journey-diorama');
});

test('filterModels searches across name, description, tags, and difficulty', () => {
  assert.equal(filterModels(SAMPLE_MODELS, 'bus', 'All')[0]?.id, 'journey-diorama');
  assert.equal(filterModels(SAMPLE_MODELS, 'beginner', 'All')[0]?.id, 'tropical-pack');
  assert.equal(filterModels(SAMPLE_MODELS, 'birds', 'All')[0]?.id, 'floating-island');
  assert.equal(filterModels(SAMPLE_MODELS, 'nonexistent', 'All').length, 0);
});

test('filterModels combines category and search query', () => {
  assert.equal(filterModels(SAMPLE_MODELS, 'bus', 'Props & Trees').length, 0);
  assert.equal(filterModels(SAMPLE_MODELS, 'banana', 'Props & Trees').length, 1);
});

test('groupModelsByCategory respects categoryOrder and omits empty categories', () => {
  const grouped = groupModelsByCategory(SAMPLE_MODELS, MODEL_CATEGORIES);
  assert.deepEqual(
    grouped.map((g) => g.category),
    ['Nature & Islands', 'Vehicles & City', 'Props & Trees'],
  );
  assert.equal(grouped[0].items.length, 1);
});

test('sortModels sorts by name, difficulty, and code lines', () => {
  assert.deepEqual(
    sortModels(SAMPLE_MODELS, 'difficulty').map((m) => m.id),
    ['tropical-pack', 'floating-island', 'journey-diorama'],
  );
  assert.equal(sortModels(SAMPLE_MODELS, 'lines')[0].id, 'journey-diorama');
  assert.equal(sortModels(SAMPLE_MODELS, 'name')[0].id, 'floating-island');
});

test('getAdjacentModels wraps around cleanly', () => {
  const { prev, next } = getAdjacentModels(SAMPLE_MODELS, 'floating-island');
  assert.equal(prev?.id, 'tropical-pack');
  assert.equal(next?.id, 'journey-diorama');
});

test('hash route helpers round-trip cleanly', () => {
  assert.deepEqual(parseHashRoute(''), { type: 'catalog' });
  assert.deepEqual(parseHashRoute('#/guide'), { type: 'guide' });
  assert.deepEqual(parseHashRoute('#/model/travel-globe'), { type: 'model', id: 'travel-globe' });
  assert.equal(formatHashRoute({ type: 'model', id: 'travel-globe' }), '#/model/travel-globe');
  assert.equal(formatHashRoute({ type: 'guide' }), '#/guide');
  assert.equal(formatHashRoute({ type: 'catalog' }), '#/catalog');
});

test('formatInstallCommand deduplicates and builds npm install string', () => {
  assert.equal(
    formatInstallCommand(['three', '@types/three', 'three']),
    'npm install three @types/three',
  );
  assert.equal(formatInstallCommand([]), 'npm install three @types/three');
});

test('countCodeLines counts newline-delimited lines', () => {
  assert.equal(countCodeLines(''), 0);
  assert.equal(countCodeLines('single line'), 1);
  assert.equal(countCodeLines('a\nb\nc'), 3);
});

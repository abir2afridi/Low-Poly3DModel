import type { ComponentType } from 'react';

export type ModelCategory =
  | 'Nature & Islands'
  | 'Vehicles & City'
  | 'Characters & Animals'
  | 'Weather & Sky'
  | 'Props & Trees';

export type ModelDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type SkyMode = 'day' | 'night';
export type WeatherMode = 'clear' | 'rain';
export type StageTheme = 'light' | 'dark';

export interface ModelSceneProps {
  className?: string;
  playing?: boolean;
  speed?: number;
  skyMode?: SkyMode;
  weather?: WeatherMode;
  stageTheme?: StageTheme;
  resetSignal?: number;
}

export interface ModelControlSpec {
  id: 'play' | 'sky' | 'weather' | 'stage' | 'reset' | 'fullscreen';
  label: string;
  description: string;
}

export interface ModelEntry {
  id: string;
  name: string;
  componentName: string;
  fileName: string;
  category: ModelCategory;
  description: string;
  tags: string[];
  difficulty: ModelDifficulty;
  previewImage: string;
  component: ComponentType<ModelSceneProps>;
  sourceCode: string;
  usageSnippet: string;
  controls: ModelControlSpec[];
  dependencies: string[];
}

export const MODEL_CATEGORIES: ModelCategory[] = [
  'Nature & Islands',
  'Vehicles & City',
  'Characters & Animals',
  'Weather & Sky',
  'Props & Trees',
];

export const DEFAULT_MODEL_CONTROLS: ModelControlSpec[] = [
  { id: 'play', label: 'Play / Pause', description: 'Pause or resume scene animations' },
  { id: 'stage', label: 'Light / Dark Stage', description: 'Preview against light or dark backdrops' },
  { id: 'sky', label: 'Sun / Moon Cycle', description: 'Switch between daylight and night lighting' },
  { id: 'weather', label: 'Clear / Rain & Thunder', description: 'Toggle falling rain and occasional lightning flashes' },
  { id: 'reset', label: 'Reset Camera', description: 'Return orbit camera to the framing angle' },
  { id: 'fullscreen', label: 'Fullscreen', description: 'Expand the interactive 3D viewport' },
];

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CloudRain,
  Code2,
  Contrast,
  Copy,
  Eye,
  Gauge,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Terminal,
} from 'lucide-react';
import type { ModelEntry, SkyMode, StageTheme, WeatherMode } from '../models/types';
import { countCodeLines, formatInstallCommand, getAdjacentModels } from '../utils/catalog';
import { CodeViewer } from './CodeViewer';

type ViewerTab = 'preview' | 'code' | 'usage';

const SPEED_STEPS = [0.5, 1, 2] as const;

interface ModelViewerPageProps {
  model: ModelEntry;
  allModels: ModelEntry[];
  globalDarkMode: boolean;
  onBack: () => void;
  onSelectModel: (id: string) => void;
}

export function ModelViewerPage({
  model,
  allModels,
  globalDarkMode,
  onBack,
  onSelectModel,
}: ModelViewerPageProps) {
  const [activeTab, setActiveTab] = useState<ViewerTab>('preview');
  const [playing, setPlaying] = useState(true);
  const [speedIdx, setSpeedIdx] = useState(1); // 1x default
  const [skyMode, setSkyMode] = useState<SkyMode>('day');
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [stageTheme, setStageTheme] = useState<StageTheme>(globalDarkMode ? 'dark' : 'light');
  const [resetSignal, setResetSignal] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [installCopied, setInstallCopied] = useState(false);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const speed = SPEED_STEPS[speedIdx];

  useEffect(() => {
    setStageTheme(globalDarkMode ? 'dark' : 'light');
  }, [globalDarkMode, model.id]);

  // Reset camera & playback cleanly on model switch
  useEffect(() => {
    setPlaying(true);
    setResetSignal(0);
  }, [model.id]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Convenient keyboard shortcuts on Live Preview tab
  useEffect(() => {
    if (activeTab !== 'preview') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        setResetSignal((n) => n + 1);
      } else if (e.key === 'n' || e.key === 'N') {
        setSkyMode((s) => (s === 'day' ? 'night' : 'day'));
      } else if (e.key === 'w' || e.key === 'W') {
        setWeather((w) => (w === 'clear' ? 'rain' : 'clear'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  const handleToggleFullscreen = async () => {
    const el = stageContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) await el.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const installCmd = formatInstallCommand(model.dependencies);

  const handleCopyInstall = async () => {
    try {
      await navigator.clipboard.writeText(installCmd);
      setInstallCopied(true);
      window.setTimeout(() => setInstallCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = installCmd;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setInstallCopied(true);
      window.setTimeout(() => setInstallCopied(false), 1800);
    }
  };

  const { prev, next } = useMemo(() => getAdjacentModels(allModels, model.id), [allModels, model.id]);
  const moreModels = useMemo(
    () => allModels.filter((m) => m.id !== model.id).slice(0, 3),
    [allModels, model.id],
  );

  const SceneComponent = model.component;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
      {/* Header breadcrumb & title */}
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Models</span>
        </button>

        <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{model.category}</span>
              <span aria-hidden="true">·</span>
              <span>{model.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{model.fileName}</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {model.name}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              {model.description}
            </p>
          </div>

          {/* Segmented Tab Switcher */}
          <div
            role="tablist"
            aria-label="Model viewer tabs"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 self-start shrink-0"
          >
            {(
              [
                { id: 'preview', label: 'Live Preview', icon: Eye },
                { id: 'code', label: 'Component Code', icon: Code2 },
                { id: 'usage', label: 'Usage & Install', icon: Terminal },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab Panel Content */}
      <div className="mt-6">
        {activeTab === 'preview' && (
          <div
            ref={stageContainerRef}
            data-sky={skyMode}
            data-weather={weather}
            data-playing={playing ? 'true' : 'false'}
            data-speed={speed}
            data-stage={stageTheme}
            className={`flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
              isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0' : ''
            }`}
          >
            {/* Unobstructed 3D WebGL Canvas Stage */}
            <div
              className={`relative w-full overflow-hidden ${
                isFullscreen ? 'flex-1 min-h-0' : 'h-[440px] sm:h-[520px] lg:h-[560px]'
              } ${stageTheme === 'dark' ? 'bg-slate-900' : 'bg-slate-100'}`}
            >
              <SceneComponent
                playing={playing}
                speed={speed}
                skyMode={skyMode}
                weather={weather}
                stageTheme={stageTheme}
                resetSignal={resetSignal}
              />
            </div>

            {/* Clean Bottom Control Strip — strictly outside the WebGL canvas */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-pressed={playing}
                  title="Space"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    playing
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSpeedIdx((i) => (i + 1) % SPEED_STEPS.length)}
                  title="Cycle animation speed"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-medium tabular-nums text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <Gauge className="h-3.5 w-3.5" />
                  <span>{speed}x</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStageTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <Contrast className="h-3.5 w-3.5" />
                  <span>{stageTheme === 'light' ? 'Dark Stage' : 'Light Stage'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSkyMode((s) => (s === 'day' ? 'night' : 'day'))}
                  title="Shortcut: N"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    skyMode === 'night'
                      ? 'border-indigo-500/40 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {skyMode === 'day' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  <span>{skyMode === 'day' ? 'Night Sky' : 'Day Sky'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setWeather((w) => (w === 'clear' ? 'rain' : 'clear'))}
                  title="Shortcut: W"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    weather === 'rain'
                      ? 'border-sky-500/40 bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <CloudRain className="h-3.5 w-3.5" />
                  <span>{weather === 'clear' ? 'Rain & Thunder' : 'Clear Weather'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResetSignal((n) => n + 1)}
                  title="Shortcut: R"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Camera</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'code' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Exact standalone TypeScript component rendered in the live preview above, imported via Vite <span className="font-mono">?raw</span> from{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">src/models/items/{model.fileName}</span>.
            </p>
            <CodeViewer code={model.sourceCode} fileName={model.fileName} />
          </div>
        )}

        {activeTab === 'usage' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                1. Install Three.js dependencies
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Install Three.js and its TypeScript definitions once in your React, Vite, or Next.js project.
              </p>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
                <code className="font-mono text-sm text-slate-900 dark:text-slate-100 overflow-x-auto">
                  {installCmd}
                </code>
                <button
                  type="button"
                  onClick={handleCopyInstall}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    installCopied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                  }`}
                >
                  {installCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{installCopied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </section>

            <section className="space-y-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  2. Drop <span className="font-mono">&lt;{model.componentName} /&gt;</span> into any page
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Save the file from the Component Code tab as <span className="font-mono">components/{model.fileName}</span> and wrap it in a container with an explicit height.
                </p>
              </div>
              <CodeViewer
                code={model.usageSnippet}
                fileName="ScenePage.tsx"
                title="Usage example (React / Vite / Next.js)"
                allowDownload={false}
                maxHeightClass="max-h-[340px]"
              />
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Component props
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-3">Prop</th>
                      <th className="px-6 py-3">Type</th>
                      <th className="px-6 py-3">Default</th>
                      <th className="px-6 py-3">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr>
                      <td className="px-6 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">playing</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">boolean</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">true</td>
                      <td className="px-6 py-3 text-slate-600 dark:text-slate-400">Starts or pauses scene animations.</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">speed</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">number</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">1</td>
                      <td className="px-6 py-3 text-slate-600 dark:text-slate-400">Animation playback speed multiplier (e.g. 0.5, 1, 2).</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">skyMode</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">&apos;day&apos; | &apos;night&apos;</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">&apos;day&apos;</td>
                      <td className="px-6 py-3 text-slate-600 dark:text-slate-400">Switches sun/moon lighting and night glow accents.</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">weather</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">&apos;clear&apos; | &apos;rain&apos;</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">&apos;clear&apos;</td>
                      <td className="px-6 py-3 text-slate-600 dark:text-slate-400">Enables overcast atmosphere, rain particles, and lightning flashes where supported.</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">stageTheme</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">&apos;light&apos; | &apos;dark&apos;</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">&apos;light&apos;</td>
                      <td className="px-6 py-3 text-slate-600 dark:text-slate-400">Matches the clear background and horizon fog to your page theme.</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">resetSignal</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">number</td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">0</td>
                      <td className="px-6 py-3 text-slate-600 dark:text-slate-400">Increment to smoothly glide the orbit camera back to its framing angle.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Previous / Next Model Navigation */}
      {prev && next && (
        <div className="mt-8 flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <button
            type="button"
            onClick={() => onSelectModel(prev.id)}
            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-emerald-500/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/50"
          >
            <ArrowLeft className="h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Previous model</p>
              <p className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {prev.name}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectModel(next.id)}
            className="flex items-center justify-end gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-right transition-colors hover:border-emerald-500/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/50"
          >
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Next model</p>
              <p className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {next.name}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        </div>
      )}

      {/* More models to explore */}
      {moreModels.length > 0 && (
        <section className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            More models to explore
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {moreModels.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectModel(item.id)}
                className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-colors hover:border-emerald-500/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/60"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={item.previewImage}
                    alt={`Preview of ${item.name}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums shrink-0">{countCodeLines(item.sourceCode)} lines</span>
                  </div>
                  <p className="mt-1 truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                    {item.name}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

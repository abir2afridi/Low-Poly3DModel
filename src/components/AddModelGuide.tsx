import { ArrowLeft } from 'lucide-react';
import { CodeViewer } from './CodeViewer';

interface AddModelGuideProps {
  onBack: () => void;
}

const STEP_1_TEMPLATE = `import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface MyDioramaProps {
  className?: string;
  playing?: boolean;
  skyMode?: 'day' | 'night';
  weather?: 'clear' | 'rain';
  stageTheme?: 'light' | 'dark';
  resetSignal?: number;
}

export function MyDiorama({ className = '' }: MyDioramaProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Add flat-shaded, vertex-colored low-poly meshes here...

    return () => {
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (error) return <div>{error}</div>;
  return <div ref={mountRef} className={\`h-full w-full \${className}\`} />;
}`;

const STEP_2_SNIPPET = `import { MyDiorama } from './items/MyDiorama';
import myDioramaCode from './items/MyDiorama.tsx?raw';

// Append one entry to MODEL_REGISTRY in src/models/registry.ts:
{
  id: 'my-diorama',
  name: 'My Low-Poly Diorama',
  componentName: 'MyDiorama',
  fileName: 'MyDiorama.tsx',
  category: 'Nature & Islands',
  description: 'Short summary shown on the catalog card and viewer header.',
  tags: ['diorama', 'low-poly', 'nature'],
  difficulty: 'Beginner',
  previewImage: '/src/assets/images/my_preview.jpg',
  component: MyDiorama,
  sourceCode: myDioramaCode,
  usageSnippet: '<MyDiorama playing={true} skyMode="day" />',
  controls: DEFAULT_MODEL_CONTROLS,
  dependencies: ['three', '@types/three'],
}`;

export function AddModelGuide({ onBack }: AddModelGuideProps) {
  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to All Models</span>
      </button>

      <header className="mt-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Add a New 3D Model
        </h1>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
          Every sidebar link, catalog card, search entry, live route, and copyable source view reads dynamically from{' '}
          <span className="font-mono text-slate-800 dark:text-slate-200">MODEL_REGISTRY</span>. Extending the library takes exactly two steps.
        </p>
      </header>

      <div className="mt-8 space-y-10">
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              01. Create one self-contained component file
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Add a new standalone React + Three.js file under{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">src/models/items/&lt;ModelName&gt;.tsx</span>.
              Keep imports limited to <span className="font-mono">react</span> and <span className="font-mono">three</span> so visitors can copy and paste the file directly into any React, Vite, or Next.js project with zero broken relative paths.
            </p>
          </div>
          <CodeViewer
            code={STEP_1_TEMPLATE}
            fileName="MyDiorama.tsx"
            title="src/models/items/MyDiorama.tsx"
            maxHeightClass="max-h-[420px]"
          />
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              02. Register it in MODEL_REGISTRY with ?raw import
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Import both the component and its raw source string using Vite&apos;s <span className="font-mono">?raw</span> suffix inside{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">src/models/registry.ts</span>. Because the raw import reads the actual source file at build time, the copyable code tab always stays in sync with the running 3D model.
            </p>
          </div>
          <CodeViewer
            code={STEP_2_SNIPPET}
            fileName="registry.ts"
            title="src/models/registry.ts"
            allowDownload={false}
            maxHeightClass="max-h-[380px]"
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Recommended quality checklist
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
            <li>Use <span className="font-mono">flatShading: true</span> with non-indexed vertex-colored geometry (<span className="font-mono">toNonIndexed()</span>).</li>
            <li>Keep displacement deterministic by keying off quantized coordinates so adjacent facets never tear apart.</li>
            <li>Configure <span className="font-mono">ACESFilmicToneMapping</span>, <span className="font-mono">RoomEnvironment</span>, <span className="font-mono">OrbitControls</span>, and <span className="font-mono">ResizeObserver</span>.</li>
            <li>Dispose all geometries, materials, textures, environment maps, and the renderer inside the effect cleanup function.</li>
            <li>Include a graceful fallback UI when WebGL initialization fails.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}

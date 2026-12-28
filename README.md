# PolyShelf — Low-Poly Three.js 3D Model Library

A public library and interactive showcase of ready-made, procedural low-poly
Three.js scenes and dioramas. Browse the catalog, preview each model live in
the browser, tune its sky / weather / stage states, then copy the standalone
React + TypeScript component straight into your own project.

Every model is a single self-contained `.tsx` file that only depends on
`react` and `three` — no broken relative imports, no external assets to wire
up. The code you see in the **Component Code** tab is imported with Vite's
`?raw` suffix from the exact file that powers the live preview, so the
copyable source can never drift out of sync with the rendered scene.

## Features

- **Interactive catalog** — search (press `/` to focus), filter by category,
  and sort by featured order, name, difficulty, or code size.
- **Live 3D preview** — orbit the camera around each diorama in the browser,
  with play/pause, speed (0.5× / 1× / 2×), day/night sky, clear/rain weather,
  light/dark stage, camera reset, and fullscreen controls.
- **Keyboard shortcuts** on the preview tab: `Space` play/pause, `R` reset
  camera, `N` day/night, `W` clear/rain.
- **One-click copy** — copy the full component source, the usage snippet, or
  the `npm install` command for each model's dependencies.
- **Collapsible sidebar dashboard** with dark-mode toggle, persisted menu /
  theme preferences in `localStorage`, and a mobile drawer navigation.
- **Shareable hash routes** — `#/catalog`, `#/model/<id>`, and `#/guide`
  survive refresh and can be bookmarked or linked directly.
- **In-app “Add a model” guide** (`#/guide`) documenting the two-step process
  for contributing a new diorama.

## Models

Six models ship with the library, all registered in
`src/models/registry.ts`:

| Model | File | Category | Difficulty |
| --- | --- | --- | --- |
| Floating Island Ecosystem | `FloatingIsland.tsx` | Nature & Islands | Intermediate |
| Journey Day Diorama | `JourneyDiorama.tsx` | Vehicles & City | Advanced |
| Mountain River Camp | `MountainRiverCamp.tsx` | Characters & Animals | Intermediate |
| Travel Globe | `TravelGlobe.tsx` | Weather & Sky | Intermediate |
| Tropical Banana & Palm Pack | `TropicalPack.tsx` | Props & Trees | Beginner |
| Low-Poly City & Park Pack | `CityParkPack.tsx` | Vehicles & City | Intermediate |

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI | React 19, TypeScript |
| 3D | Three.js (`three`, `@types/three`), OrbitControls, RoomEnvironment |
| Styling | Tailwind CSS 4 (via `@tailwindcss/vite`), Lucide icons |
| Build | Vite 8 |
| Fonts | DM Sans, Plus Jakarta Sans, JetBrains Mono (Google Fonts) |

## Getting Started

### Prerequisites

- Node.js 20 or newer
- npm

### Install and run

```bash
git clone https://github.com/abir2afridi/Low-Poly3DModel.git
cd Low-Poly3DModel
npm install
npm run dev
```

The dev server starts on port **3000**
(`http://localhost:3000`, bound to `0.0.0.0`). No environment variables are
required to run the app locally.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 3000 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run clean` | Remove `dist/` and `server.js` |

Utility tests for the catalog helpers live in `src/utils/catalog.test.ts`
(Node's built-in test runner, `node:test`).

## Using a Model in Your Own Project

1. Install the dependencies:

   ```bash
   npm install three @types/three
   ```

2. Copy a component file (e.g. `FloatingIsland.tsx`) from the model's
   **Component Code** tab into your project, e.g. `components/FloatingIsland.tsx`.

3. Render it inside a container with an explicit height:

   ```tsx
   import { FloatingIsland } from './components/FloatingIsland';

   export function ScenePage() {
     return (
       <div className="h-[520px] w-full">
         <FloatingIsland
           playing={true}
           speed={1}
           skyMode="day"
           weather="clear"
           stageTheme="light"
         />
       </div>
     );
   }
   ```

   Works in any React, Vite, or Next.js project — the component manages its
   own Three.js renderer, scene, camera, and cleanup, and only mounts into
   the container you give it.

### Component Props

All models share the same `ModelSceneProps` interface
(`src/models/types.ts`):

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `playing` | `boolean` | `true` | Starts or pauses scene animations |
| `speed` | `number` | `1` | Animation playback speed multiplier (e.g. 0.5, 1, 2) |
| `skyMode` | `'day' \| 'night'` | `'day'` | Switches sun/moon lighting and night glow accents |
| `weather` | `'clear' \| 'rain'` | `'clear'` | Overcast atmosphere, rain particles, and lightning flashes |
| `stageTheme` | `'light' \| 'dark'` | `'light'` | Matches the background and horizon fog to your page theme |
| `resetSignal` | `number` | `0` | Increment to glide the orbit camera back to its framing angle |
| `className` | `string` | `''` | Extra classes applied to the mount container |

## Project Structure

```text
src/
├── App.tsx                        # Root shell: sidebar, hash routing, theme
├── main.tsx                       # React entry point
├── index.css                      # Tailwind CSS entry
├── components/
│   ├── Sidebar.tsx                # Collapsible navigation dashboard
│   ├── CatalogView.tsx            # Search / filter / sort model grid
│   ├── ModelViewerPage.tsx        # Live preview, code & usage tabs
│   ├── CodeViewer.tsx             # Syntax-highlighted code block
│   ├── AddModelGuide.tsx          # In-app contribution guide (#/guide)
│   └── InfoModal.tsx              # Help / info dialogs
├── models/
│   ├── types.ts                   # ModelEntry, props, categories, controls
│   ├── registry.ts                # MODEL_REGISTRY — single source of truth
│   └── items/                     # Standalone copyable model components
│       ├── FloatingIsland.tsx
│       ├── JourneyDiorama.tsx
│       ├── MountainRiverCamp.tsx
│       ├── TravelGlobe.tsx
│       ├── TropicalPack.tsx
│       └── CityParkPack.tsx
├── utils/
│   ├── catalog.ts                 # Filtering, sorting, hash routes
│   ├── catalog.test.ts            # Tests for the helpers above
│   └── highlight.ts               # Lightweight syntax highlighting
└── assets/images/                 # Catalog preview thumbnails
```

## Adding a New Model

Extending the library takes exactly two steps — the sidebar, catalog cards,
search, routes, and copyable source view all read dynamically from
`MODEL_REGISTRY`:

1. **Create a self-contained component** at
   `src/models/items/<ModelName>.tsx`, importing only `react` and `three`
   so visitors can paste it into any project with zero broken paths.
2. **Register it** in `src/models/registry.ts` by importing both the
   component and its raw source string:

   ```tsx
   import { MyDiorama } from './items/MyDiorama';
   import myDioramaCode from './items/MyDiorama.tsx?raw';

   // Append one entry to MODEL_REGISTRY:
   {
     id: 'my-diorama',
     name: 'My Low-Poly Diorama',
     componentName: 'MyDiorama',
     fileName: 'MyDiorama.tsx',
     category: 'Nature & Islands',
     description: 'Short summary for the catalog card and viewer header.',
     tags: ['diorama', 'low-poly', 'nature'],
     difficulty: 'Beginner',
     previewImage: '/src/assets/images/my_preview.jpg',
     component: MyDiorama,
     sourceCode: myDioramaCode,
     usageSnippet: '<MyDiorama playing={true} skyMode="day" />',
     controls: DEFAULT_MODEL_CONTROLS,
     dependencies: ['three', '@types/three'],
   }
   ```

   Because the `?raw` import reads the actual source file at build time, the
   copyable code tab always stays in sync with the running model.

Quality checklist (also shown in the in-app guide): use `flatShading: true`
with non-indexed vertex-colored geometry (`toNonIndexed()`), deterministic
displacement keyed off quantized coordinates so adjacent facets never tear,
`ACESFilmicToneMapping` + `RoomEnvironment` + `ResizeObserver`, dispose all
geometries/materials/textures and the renderer in the effect cleanup, and
include a graceful fallback UI when WebGL initialization fails.

## License

MIT — see [LICENSE](LICENSE). Copyright © 2026 Abir Hasan Siam.

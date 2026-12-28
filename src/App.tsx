import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Menu } from 'lucide-react';
import { MODEL_REGISTRY } from './models/registry';
import { Sidebar, type ActiveRoute, type InfoTopic } from './components/Sidebar';
import { CatalogView } from './components/CatalogView';
import { ModelViewerPage } from './components/ModelViewerPage';
import { AddModelGuide } from './components/AddModelGuide';
import { InfoModal } from './components/InfoModal';
import { formatHashRoute, parseHashRoute } from './utils/catalog';

const STORAGE_SIDEBAR_KEY = 'polyshelf:sidebar-collapsed';
const STORAGE_THEME_KEY = 'polyshelf:dark-mode';

function readInitialBool(key: string, fallback: boolean): boolean {
  try {
    const val = window.localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>(() => {
    try {
      return parseHashRoute(window.location.hash);
    } catch {
      return { type: 'catalog' };
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    readInitialBool(STORAGE_SIDEBAR_KEY, false),
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    readInitialBool(STORAGE_THEME_KEY, false),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [infoTopic, setInfoTopic] = useState<InfoTopic | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SIDEBAR_KEY, String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  // Keep URL hash synced for refresh / shareable links
  useEffect(() => {
    const nextHash = formatHashRoute(route);
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
    mainRef.current?.scrollTo({ top: 0 });
  }, [route]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const activeModel = useMemo(() => {
    if (route.type !== 'model') return null;
    return MODEL_REGISTRY.find((m) => m.id === route.id) ?? null;
  }, [route]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        models={MODEL_REGISTRY}
        route={route}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        darkMode={darkMode}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={(next) => setRoute(next)}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onOpenInfo={(topic) => setInfoTopic(topic)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Compact mobile top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setRoute({ type: 'catalog' })}
            className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white">
              <Box className="h-4 w-4" />
            </span>
            <span>PolyShelf</span>
          </button>

          <div className="w-9" aria-hidden="true" />
        </header>

        {/* Scrollable main center workspace */}
        <main ref={mainRef} className="flex-1 overflow-y-auto">
          {route.type === 'catalog' && (
            <CatalogView
              models={MODEL_REGISTRY}
              onSelectModel={(id) => setRoute({ type: 'model', id })}
              onOpenGuide={() => setRoute({ type: 'guide' })}
            />
          )}

          {route.type === 'guide' && (
            <AddModelGuide onBack={() => setRoute({ type: 'catalog' })} />
          )}

          {route.type === 'model' && activeModel && (
            <ModelViewerPage
              model={activeModel}
              allModels={MODEL_REGISTRY}
              globalDarkMode={darkMode}
              onBack={() => setRoute({ type: 'catalog' })}
              onSelectModel={(id) => setRoute({ type: 'model', id })}
            />
          )}

          {route.type === 'model' && !activeModel && (
            <div className="mx-auto max-w-lg px-6 py-20 text-center">
              <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                Model not found
              </h1>
              <button
                type="button"
                onClick={() => setRoute({ type: 'catalog' })}
                className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Return to catalog
              </button>
            </div>
          )}
        </main>
      </div>

      <InfoModal topic={infoTopic} onClose={() => setInfoTopic(null)} />
    </div>
  );
}

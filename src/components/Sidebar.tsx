import {
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Info,
  LayoutGrid,
  Mail,
  Moon,
  Sun,
  Trees,
  Truck,
  Users,
  CloudSun,
  X,
  Code2,
} from 'lucide-react';
import { MODEL_CATEGORIES, type ModelCategory, type ModelEntry } from '../models/types';
import { groupModelsByCategory } from '../utils/catalog';

export type ActiveRoute =
  | { type: 'catalog' }
  | { type: 'model'; id: string }
  | { type: 'guide' };

export type InfoTopic = 'about' | 'contact' | 'developer';

interface SidebarProps {
  models: ModelEntry[];
  route: ActiveRoute;
  collapsed: boolean;
  mobileOpen: boolean;
  darkMode: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigate: (next: ActiveRoute) => void;
  onToggleTheme: () => void;
  onOpenInfo: (topic: InfoTopic) => void;
}

const CATEGORY_ICONS: Record<ModelCategory, typeof Compass> = {
  'Nature & Islands': Compass,
  'Vehicles & City': Truck,
  'Characters & Animals': Users,
  'Weather & Sky': CloudSun,
  'Props & Trees': Trees,
};

export function Sidebar({
  models,
  route,
  collapsed,
  mobileOpen,
  darkMode,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  onToggleTheme,
  onOpenInfo,
}: SidebarProps) {
  const groups = groupModelsByCategory(models, MODEL_CATEGORIES);

  const handleSelect = (next: ActiveRoute) => {
    onNavigate(next);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
        {/* Top brand bar */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200 dark:border-slate-800 ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect({ type: 'catalog' })}
            className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-md"
            aria-label="PolyShelf home"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Box className="h-4.5 w-4.5" strokeWidth={2.2} />
            </div>
            {!isCollapsed && (
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                PolyShelf
              </span>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {isCollapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Scrollable navigation area */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Model library">
          {/* Primary views */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleSelect({ type: 'catalog' })}
              title="All Models"
              className={`flex w-full items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isCollapsed ? 'justify-center px-0' : 'gap-2.5'
              } ${
                route.type === 'catalog'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              {!isCollapsed && (
                <>
                  <span className="truncate">All Models</span>
                  <span className="ml-auto font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                    {models.length}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect({ type: 'guide' })}
              title="Add New Model Guide"
              className={`flex w-full items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isCollapsed ? 'justify-center px-0' : 'gap-2.5'
              } ${
                route.type === 'guide'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">Add New Model Guide</span>}
            </button>
          </div>

          {/* Dynamic category quick links from MODEL_REGISTRY */}
          {groups.map((group) => {
            const Icon = CATEGORY_ICONS[group.category] ?? Box;
            return (
              <div key={group.category} className="space-y-1">
                {!isCollapsed ? (
                  <p className="px-3 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {group.category}
                  </p>
                ) : (
                  <div className="mx-auto h-px w-6 bg-slate-200 dark:bg-slate-800 my-2" />
                )}

                {group.items.map((item) => {
                  const active = route.type === 'model' && route.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect({ type: 'model', id: item.id })}
                      title={item.name}
                      className={`flex w-full items-center rounded-lg px-3 py-2 text-sm transition-colors ${
                        isCollapsed ? 'justify-center px-0' : 'gap-2.5 text-left'
                      } ${
                        active
                          ? 'bg-slate-100 font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      {!isCollapsed && <span className="truncate">{item.name}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom controls */}
        <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className={`flex w-full items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors whitespace-nowrap ${
              isCollapsed ? 'justify-center px-0' : 'justify-between'
            }`}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Light Mode' : 'Dark Mode'}
          >
            <span className="flex items-center gap-2.5">
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-500" />}
              {!isCollapsed && <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>}
            </span>
          </button>

          {!isCollapsed ? (
            <div className="flex items-center justify-between px-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onOpenInfo('about')}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
              >
                About
              </button>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <button
                type="button"
                onClick={() => onOpenInfo('contact')}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
              >
                Contact
              </button>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <button
                type="button"
                onClick={() => onOpenInfo('developer')}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
              >
                Developer
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 pt-1">
              <button
                type="button"
                onClick={() => onOpenInfo('about')}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                aria-label="About PolyShelf"
                title="About"
              >
                <Info className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenInfo('contact')}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                aria-label="Contact"
                title="Contact"
              >
                <Mail className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenInfo('developer')}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                aria-label="Developer details"
                title="Developer"
              >
                <Code2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden md:block h-full shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/50 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}

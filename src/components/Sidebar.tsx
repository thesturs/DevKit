import { Code2, Heart, Layers, ListChecks, Upload, Wrench, X } from 'lucide-react';

export type WorkspaceView = 'queue' | 'upload' | 'favorites' | 'devkit' | 'builder';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  queueCount: number;
  installedCount: number;
  enabledModuleCount: number;
  totalModuleCount: number;
  pluginSlug: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  description: string;
  icon: typeof ListChecks;
}> = [
  {
    id: 'queue',
    label: 'Plugins & Themes',
    description: 'Queue, local ZIPs & backups',
    icon: ListChecks,
  },
  {
    id: 'upload',
    label: 'Upload List',
    description: 'TXT, CSV, JSON or paste',
    icon: Upload,
  },
  {
    id: 'favorites',
    label: 'WP.org Directory',
    description: 'Plugins, themes & favorites',
    icon: Heart,
  },
  {
    id: 'devkit',
    label: 'DevKit Modules',
    description: 'Snippets, Debug, Cron, Files, DB',
    icon: Wrench,
  },
  {
    id: 'builder',
    label: 'Plugin Builder & Code',
    description: 'Edit PHP & export ZIP',
    icon: Code2,
  },
];

export function Sidebar({
  activeView,
  onSelectView,
  queueCount,
  installedCount,
  enabledModuleCount,
  totalModuleCount,
  pluginSlug,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: WorkspaceView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between h-14 px-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#2271B1] text-white"
            aria-hidden="true"
          >
            <Layers className="h-4 w-4" />
          </span>
          <span className="font-semibold text-sm tracking-tight text-slate-900 whitespace-nowrap truncate">
            WP BulkCraft
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Workspace sections" className="flex-1 px-2.5 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2271B1] ${
                isActive
                  ? 'bg-[#2271B1]/10 text-[#135E96] font-semibold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#2271B1]' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="text-[13px] whitespace-nowrap truncate">{item.label}</span>
              </span>
              {item.id === 'queue' && (
                <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                  {queueCount}
                </span>
              )}
              {item.id === 'devkit' && (
                <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                  {enabledModuleCount}/{totalModuleCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-200 space-y-2.5">
        <div className="space-y-0.5">
          <div className="text-[11px] font-medium text-slate-500">Export Package</div>
          <div className="font-mono text-xs text-slate-900 truncate" title={`${pluginSlug}.zip`}>
            {pluginSlug}.zip
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {queueCount} queued · {installedCount} installed
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleSelect('builder')}
          className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors text-center whitespace-nowrap"
        >
          Customize Plugin PHP
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-56 shrink-0 h-screen sticky top-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[85vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}

import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Menu, X } from 'lucide-react';
import { BulkQueueView } from './components/BulkQueueView';
import { DevKitModulesView } from './components/DevKitModulesView';
import { PluginEditorView } from './components/PluginEditorView';
import { Sidebar, type WorkspaceView } from './components/Sidebar';
import { UploadListView } from './components/UploadListView';
import { WpOrgBrowserView } from './components/WpOrgBrowserView';
import { FALLBACK_PLUGIN_CATALOG, FALLBACK_THEME_CATALOG } from './data/catalog';
import {
  SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP,
  SAMPLE_INSTALLED_THEMES_FOR_BACKUP,
} from './data/devkitDemoData';
import type {
  DevKitModuleKey,
  InstallLogEntry,
  InstalledStatusMap,
  PluginBuildConfig,
  PluginSource,
  QueuedPlugin,
  WpItemType,
  WpPluginInfo,
} from './types/plugin';
import {
  DEVKIT_MODULE_DESCRIPTORS,
  countEnabledDevKitModules,
} from './utils/devkitPhpModules';
import {
  loadStudioSnapshots,
  persistStudioSnapshots,
  type StudioSnapshot,
} from './utils/editorSafeguards';
import { sanitizePluginSlug } from './utils/pluginListParser';
import {
  DEFAULT_BUILD_CONFIG,
  downloadWordPressPluginZip,
  generateWordPressPluginFiles,
} from './utils/wpPluginGenerator';

const INITIAL_SEED_SLUGS = ['wordpress-seo', 'contact-form-7', 'updraftplus', 'wp-mail-smtp'];

function buildInitialQueue(): QueuedPlugin[] {
  const plugins: QueuedPlugin[] = INITIAL_SEED_SLUGS.map((slug) => ({
    ...FALLBACK_PLUGIN_CATALOG[slug],
    itemType: 'plugin',
    source: 'preset',
    activate: true,
    status: 'queued',
  }));
  const starterTheme = FALLBACK_THEME_CATALOG.astra;
  if (starterTheme) {
    plugins.push({
      ...starterTheme,
      itemType: 'theme',
      source: 'preset',
      activate: false,
      status: 'queued',
    });
  }
  return plugins;
}

const VIEW_LABELS: Record<WorkspaceView, string> = {
  queue: 'Plugins & Themes Installer',
  upload: 'Upload Package List',
  favorites: 'WordPress.org Directory',
  devkit: 'DevKit Modules',
  builder: 'Plugin Builder & Code',
};

function formatClockTimestamp(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

function queueItemKey(slug: string, itemType?: WpItemType): string {
  return `${itemType ?? 'plugin'}:${slug}`;
}

function buildInitialInstalledStatusMap(): InstalledStatusMap {
  const map: InstalledStatusMap = {};
  for (const plugin of SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP) {
    map[queueItemKey(plugin.slug, 'plugin')] = {
      status: plugin.active ? 'active' : 'installed',
      version: plugin.version,
    };
  }
  const activeParentSlugs = new Set(
    SAMPLE_INSTALLED_THEMES_FOR_BACKUP.filter((t) => t.active && t.parent).map((t) => t.parent!)
  );
  for (const theme of SAMPLE_INSTALLED_THEMES_FOR_BACKUP) {
    map[queueItemKey(theme.slug, 'theme')] = {
      status: theme.active ? 'active' : 'installed',
      version: theme.version,
      isParentTheme: !theme.active && activeParentSlugs.has(theme.slug),
    };
  }
  return map;
}

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('queue');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [queue, setQueue] = useState<QueuedPlugin[]>(() => buildInitialQueue());
  const [installedStatusMap, setInstalledStatusMap] = useState<InstalledStatusMap>(() =>
    buildInitialInstalledStatusMap()
  );
  const [isInstalling, setIsInstalling] = useState(false);
  const [installProgress, setInstallProgress] = useState(0);
  const [installLogs, setInstallLogs] = useState<InstallLogEntry[]>([]);

  const [buildConfig, setBuildConfig] = useState<PluginBuildConfig>(DEFAULT_BUILD_CONFIG);
  const [editedFiles, setEditedFiles] = useState<Record<string, string>>({});
  const [snapshots, setSnapshots] = useState<StudioSnapshot[]>(() => loadStudioSnapshots());
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  };

  const existingKeys = useMemo(
    () => new Set(queue.map((item) => queueItemKey(item.slug, item.itemType))),
    [queue]
  );

  const installedCount = useMemo(
    () =>
      queue.filter((item) => item.status === 'installed' || item.status === 'already-installed')
        .length,
    [queue]
  );

  const normalizedPluginSlug =
    sanitizePluginSlug(buildConfig.pluginSlug) || 'bulkcraft-plugin-installer';

  const generatedFiles = useMemo(
    () => generateWordPressPluginFiles(buildConfig, queue),
    [buildConfig, queue]
  );

  const handleAddPlugins = (
    items: Array<{ info: WpPluginInfo; activate?: boolean }>,
    source: PluginSource
  ) => {
    setQueue((prev) => {
      const next = [...prev];
      const byKey = new Map(
        next.map((item, idx) => [queueItemKey(item.slug, item.itemType), idx])
      );

      for (const { info, activate } of items) {
        const kind: WpItemType = info.itemType ?? 'plugin';
        const key = queueItemKey(info.slug, kind);
        const desiredActivate =
          typeof activate === 'boolean'
            ? activate
            : kind === 'plugin'
              ? buildConfig.defaultActivate
              : false;

        if (kind === 'theme' && desiredActivate) {
          for (let i = 0; i < next.length; i++) {
            if ((next[i].itemType ?? 'plugin') === 'theme') {
              next[i] = { ...next[i], activate: false };
            }
          }
        }

        const existingIdx = byKey.get(key);
        if (existingIdx !== undefined) {
          next[existingIdx] = {
            ...next[existingIdx],
            ...info,
            itemType: kind,
            activate: typeof activate === 'boolean' ? activate : next[existingIdx].activate,
          };
        } else {
          byKey.set(key, next.length);
          next.push({
            ...info,
            itemType: kind,
            source,
            activate: desiredActivate,
            status: 'queued',
          });
        }
      }
      return next;
    });
  };

  const handleToggleActivate = (slug: string, itemType: WpItemType) => {
    setQueue((prev) => {
      const target = prev.find(
        (i) => i.slug === slug && (i.itemType ?? 'plugin') === itemType
      );
      if (!target) return prev;
      const nextActivate = !target.activate;
      return prev.map((item) => {
        const kind = item.itemType ?? 'plugin';
        if (item.slug === slug && kind === itemType) {
          return { ...item, activate: nextActivate };
        }
        // Only one WordPress theme can be active at a time
        if (itemType === 'theme' && nextActivate && kind === 'theme') {
          return { ...item, activate: false };
        }
        return item;
      });
    });
  };

  const handleSetAllActivate = (activate: boolean) => {
    setQueue((prev) =>
      prev.map((item) =>
        (item.itemType ?? 'plugin') === 'plugin' ? { ...item, activate } : item
      )
    );
  };

  const handleRemovePlugin = (slug: string, itemType: WpItemType) => {
    setQueue((prev) =>
      prev.filter((item) => !(item.slug === slug && (item.itemType ?? 'plugin') === itemType))
    );
  };

  const handleClearQueue = () => {
    setQueue([]);
    setInstallProgress(0);
    setInstallLogs([]);
    notify('Cleared the installation queue.');
  };

  const handleResetStatuses = () => {
    setQueue((prev) =>
      prev.map((item) => ({ ...item, status: 'queued', statusMessage: undefined }))
    );
    setInstallProgress(0);
    setInstallLogs([]);
  };

  const appendLog = (
    slug: string,
    itemType: WpItemType,
    level: InstallLogEntry['level'],
    message: string
  ) => {
    setInstallLogs((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: formatClockTimestamp(),
        slug,
        itemType,
        level,
        message,
      },
    ]);
  };

  const handleRunBulkInstall = async () => {
    if (isInstalling || queue.length === 0) return;

    const snapshot = [...queue];
    setIsInstalling(true);
    setInstallProgress(0);
    setInstallLogs([]);

    const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

    for (let i = 0; i < snapshot.length; i++) {
      const target = snapshot[i];
      const kind: WpItemType = target.itemType ?? 'plugin';
      const matchesTarget = (item: QueuedPlugin) =>
        item.slug === target.slug && (item.itemType ?? 'plugin') === kind;

      setQueue((prev) =>
        prev.map((item) =>
          matchesTarget(item) ? { ...item, status: 'downloading', statusMessage: undefined } : item
        )
      );
      appendLog(target.slug, kind, 'info', `Downloading ${target.downloadLink}`);
      await delay(180);

      setQueue((prev) =>
        prev.map((item) => (matchesTarget(item) ? { ...item, status: 'installing' } : item))
      );
      const destDir = kind === 'theme' ? 'wp-content/themes' : 'wp-content/plugins';
      appendLog(target.slug, kind, 'info', `Unpacking ${kind} into ${destDir}/${target.slug}/`);
      await delay(200);

      if (target.activate) {
        setQueue((prev) =>
          prev.map((item) => (matchesTarget(item) ? { ...item, status: 'activating' } : item))
        );
        appendLog(
          target.slug,
          kind,
          'info',
          kind === 'theme'
            ? `Calling switch_theme( '${target.slug}' )...`
            : 'Running activate_plugin() hook verification...'
        );
        await delay(150);
      }

      const finalMessage =
        kind === 'theme'
          ? target.activate
            ? 'Theme installed & active'
            : 'Theme installed (inactive)'
          : target.activate
            ? 'Installed & activated'
            : 'Installed (inactive)';

      setQueue((prev) =>
        prev.map((item) =>
          matchesTarget(item)
            ? {
                ...item,
                status: 'installed',
                statusMessage: finalMessage,
                installedAt: formatClockTimestamp(),
              }
            : item
        )
      );
      setInstalledStatusMap((prev) => {
        const next: InstalledStatusMap = { ...prev };
        if (kind === 'theme' && target.activate) {
          for (const existingKey of Object.keys(next)) {
            if (existingKey.startsWith('theme:')) {
              next[existingKey] = {
                ...next[existingKey],
                status: 'installed',
                isParentTheme: false,
              };
            }
          }
        }
        const key = queueItemKey(target.slug, kind);
        const prior = next[key];
        next[key] = {
          status: target.activate ? 'active' : prior?.status === 'active' ? 'active' : 'installed',
          version: target.version || prior?.version,
          isParentTheme: prior?.isParentTheme,
        };
        return next;
      });
      appendLog(target.slug, kind, 'success', finalMessage);
      setInstallProgress(Math.round(((i + 1) / snapshot.length) * 100));
    }

    setIsInstalling(false);
    notify(`Completed bulk install preview for ${snapshot.length} packages.`);
  };

  const handleUpdateBuildConfig = (patch: Partial<PluginBuildConfig>) => {
    setBuildConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleModule = (key: DevKitModuleKey) => {
    const descriptor = DEVKIT_MODULE_DESCRIPTORS.find((m) => m.key === key);
    setBuildConfig((prev) => {
      const nextEnabled = !prev.modules[key];
      if (descriptor) {
        notify(
          nextEnabled
            ? `Included "${descriptor.label}" in exported plugin .zip.`
            : `Excluded "${descriptor.label}" from exported plugin .zip.`
        );
      }
      return {
        ...prev,
        modules: {
          ...prev.modules,
          [key]: nextEnabled,
        },
      };
    });
  };

  const handleSetAllModules = (enabled: boolean) => {
    setBuildConfig((prev) => ({
      ...prev,
      modules: {
        codeSnippets: enabled,
        debugLog: enabled,
        systemInfoCron: enabled,
        fileManager: enabled,
        maintenanceDb: enabled,
        userSwitching: enabled,
        dateShortcodes: enabled,
        disableComments: enabled,
      },
    }));
    notify(
      enabled
        ? `Enabled all ${DEVKIT_MODULE_DESCRIPTORS.length} DevKit modules in the generated WordPress plugin.`
        : 'Disabled all optional DevKit modules (core Bulk Plugins & Themes Installer only).'
    );
  };

  const handleEditFileContent = (filePath: string, content: string) => {
    setEditedFiles((prev) => ({ ...prev, [filePath]: content }));
  };

  const handleResetFileContent = (filePath: string) => {
    setEditedFiles((prev) => {
      const next = { ...prev };
      delete next[filePath];
      return next;
    });
  };

  const handleResetAllFiles = () => {
    setEditedFiles({});
  };

  const handleSaveSnapshot = (name: string) => {
    const newSnapshot: StudioSnapshot = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      savedAt: new Date().toISOString(),
      config: { ...buildConfig, modules: { ...buildConfig.modules } },
      editedFiles: { ...editedFiles },
    };
    setSnapshots((prev) => {
      const next = [newSnapshot, ...prev.filter((item) => item.name !== name)].slice(0, 20);
      persistStudioSnapshots(next);
      return next;
    });
    notify(`Saved studio snapshot "${name}".`);
  };

  const handleLoadSnapshot = (snapshot: StudioSnapshot) => {
    setBuildConfig({
      ...DEFAULT_BUILD_CONFIG,
      ...snapshot.config,
      modules: {
        ...DEFAULT_BUILD_CONFIG.modules,
        ...(snapshot.config.modules ?? {}),
      },
    });
    setEditedFiles({ ...snapshot.editedFiles });
    notify(`Loaded studio snapshot "${snapshot.name}".`);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistStudioSnapshots(next);
      return next;
    });
    notify('Deleted saved snapshot.');
  };

  const handleDownloadZip = async (customZipName?: string) => {
    setIsExportingZip(true);
    try {
      const fileName = await downloadWordPressPluginZip(
        buildConfig,
        generatedFiles,
        editedFiles,
        customZipName
      );
      notify(`Downloaded installable WordPress plugin package: ${fileName}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to package plugin ZIP.');
    } finally {
      setIsExportingZip(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        queueCount={queue.length}
        installedCount={installedCount}
        enabledModuleCount={countEnabledDevKitModules(buildConfig.modules)}
        totalModuleCount={DEVKIT_MODULE_DESCRIPTORS.length}
        pluginSlug={normalizedPluginSlug}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 whitespace-nowrap shrink-0">
                WP BulkCraft
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {VIEW_LABELS[activeView]}
              </span>
            </nav>
          </div>

          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={isExportingZip}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {isExportingZip ? 'Building ZIP...' : 'Download Plugin .zip'}
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1680px] mx-auto px-4 sm:px-6 py-4">
          {activeView === 'queue' && (
            <BulkQueueView
              queue={queue}
              installedStatusMap={installedStatusMap}
              isInstalling={isInstalling}
              installProgress={installProgress}
              installLogs={installLogs}
              defaultOverwriteActive={buildConfig.defaultOverwriteActive}
              onToggleDefaultOverwrite={(overwrite) =>
                handleUpdateBuildConfig({ defaultOverwriteActive: overwrite })
              }
              onToggleActivate={handleToggleActivate}
              onSetAllActivate={handleSetAllActivate}
              onRemovePlugin={handleRemovePlugin}
              onClearQueue={handleClearQueue}
              onResetStatuses={handleResetStatuses}
              onRunBulkInstall={() => void handleRunBulkInstall()}
              onNavigateUpload={() => setActiveView('upload')}
              onNavigateFavorites={() => setActiveView('favorites')}
              onNotify={notify}
            />
          )}

          {activeView === 'upload' && (
            <UploadListView
              existingKeys={existingKeys}
              defaultActivate={buildConfig.defaultActivate}
              onAddPlugins={handleAddPlugins}
              onNotify={notify}
            />
          )}

          {activeView === 'favorites' && (
            <WpOrgBrowserView
              existingKeys={existingKeys}
              installedStatusMap={installedStatusMap}
              defaultActivate={buildConfig.defaultActivate}
              defaultUsername={buildConfig.defaultFavoritesUser}
              onAddPlugins={handleAddPlugins}
              onNotify={notify}
            />
          )}

          {activeView === 'devkit' && (
            <DevKitModulesView
              config={buildConfig}
              generatedFileCount={generatedFiles.length}
              onToggleModule={handleToggleModule}
              onSetAllModules={handleSetAllModules}
              onUpdateConfig={handleUpdateBuildConfig}
              onNavigateBuilder={() => setActiveView('builder')}
              onNotify={notify}
            />
          )}

          {activeView === 'builder' && (
            <PluginEditorView
              config={buildConfig}
              files={generatedFiles}
              editedFiles={editedFiles}
              snapshots={snapshots}
              queueCount={queue.length}
              onUpdateConfig={handleUpdateBuildConfig}
              onToggleModule={handleToggleModule}
              onEditFileContent={handleEditFileContent}
              onResetFileContent={handleResetFileContent}
              onResetAllFiles={handleResetAllFiles}
              onSaveSnapshot={handleSaveSnapshot}
              onLoadSnapshot={handleLoadSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onDownloadCustomZip={(name) => void handleDownloadZip(name)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 text-white px-4 py-2.5 rounded-md shadow-lg flex items-center gap-3 text-xs"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

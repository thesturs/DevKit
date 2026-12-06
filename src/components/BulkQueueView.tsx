import { type ChangeEvent, type DragEvent, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Heart,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP,
  SAMPLE_INSTALLED_THEMES_FOR_BACKUP,
  SAMPLE_LOCAL_ZIP_PACKAGES,
  type LocalZipPackageItem,
} from '../data/devkitDemoData';
import type {
  InstallLogEntry,
  InstallStatus,
  InstalledStatusMap,
  QueuedPlugin,
  WpItemType,
} from '../types/plugin';
import {
  formatActiveInstalls,
  formatRatingOutOfFive,
  generateWpCliCommands,
  serializeQueueToFormat,
} from '../utils/pluginListParser';

interface BulkQueueViewProps {
  queue: QueuedPlugin[];
  installedStatusMap: InstalledStatusMap;
  isInstalling: boolean;
  installProgress: number;
  installLogs: InstallLogEntry[];
  defaultOverwriteActive: boolean;
  onToggleDefaultOverwrite: (overwrite: boolean) => void;
  onToggleActivate: (slug: string, itemType: WpItemType) => void;
  onSetAllActivate: (activate: boolean) => void;
  onRemovePlugin: (slug: string, itemType: WpItemType) => void;
  onClearQueue: () => void;
  onResetStatuses: () => void;
  onRunBulkInstall: () => void;
  onNavigateUpload: () => void;
  onNavigateFavorites: () => void;
  onNotify: (message: string) => void;
}

type InstallerSubTab = 'queue' | 'local-zip' | 'backups';
type StatusFilter = 'all' | 'queued' | 'installed' | 'error';
type TypeFilter = 'all' | 'plugin' | 'theme';

function guessPackageKind(fileName: string): { kind: WpItemType; themeRole?: 'parent' | 'child' } {
  const lower = fileName.toLowerCase();
  if (lower.includes('child')) {
    return { kind: 'theme', themeRole: 'child' };
  }
  if (
    lower.includes('theme') ||
    lower.includes('bricks') ||
    lower.includes('astra') ||
    lower.includes('kadence') ||
    lower.includes('generatepress') ||
    lower.includes('blocksy')
  ) {
    return { kind: 'theme', themeRole: 'parent' };
  }
  return { kind: 'plugin' };
}

function renderStatusLabel(status: InstallStatus, message?: string) {
  switch (status) {
    case 'downloading':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2271B1]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Downloading ZIP
        </span>
      );
    case 'installing':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2271B1]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Unpacking &amp; Installing
        </span>
      );
    case 'activating':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2271B1]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Activating
        </span>
      );
    case 'installed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {message || 'Installed'}
        </span>
      );
    case 'already-installed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {message || 'Already installed'}
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {message || 'Install failed'}
        </span>
      );
    default:
      return <span className="text-xs text-slate-500">Ready</span>;
  }
}

export function BulkQueueView({
  queue,
  installedStatusMap,
  isInstalling,
  installProgress,
  installLogs,
  defaultOverwriteActive,
  onToggleDefaultOverwrite,
  onToggleActivate,
  onSetAllActivate,
  onRemovePlugin,
  onClearQueue,
  onResetStatuses,
  onRunBulkInstall,
  onNavigateUpload,
  onNavigateFavorites,
  onNotify,
}: BulkQueueViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<InstallerSubTab>('queue');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [copiedCli, setCopiedCli] = useState(false);

  // Local .ZIP Upload state
  const [zipPackages, setZipPackages] = useState<LocalZipPackageItem[]>(SAMPLE_LOCAL_ZIP_PACKAGES);
  const [isDraggingZip, setIsDraggingZip] = useState(false);
  const [isRunningZip, setIsRunningZip] = useState(false);
  const zipFileInputRef = useRef<HTMLInputElement | null>(null);

  // Installed Backups state
  const [backupKind, setBackupKind] = useState<'plugins' | 'themes'>('plugins');
  const [backupSearch, setBackupSearch] = useState('');
  const [downloadingSlug, setDownloadingSlug] = useState<string | null>(null);

  const wpCliCommand = useMemo(() => generateWpCliCommands(queue), [queue]);

  const stats = useMemo(() => {
    const pluginCount = queue.filter((i) => (i.itemType ?? 'plugin') === 'plugin').length;
    const themeCount = queue.filter((i) => i.itemType === 'theme').length;
    const activateCount = queue.filter((item) => item.activate).length;
    const installedCount = queue.filter(
      (item) => item.status === 'installed' || item.status === 'already-installed'
    ).length;
    return { pluginCount, themeCount, activateCount, installedCount };
  }, [queue]);

  const filteredQueue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return queue.filter((item) => {
      const kind = item.itemType ?? 'plugin';
      if (typeFilter !== 'all' && kind !== typeFilter) return false;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'queued' && item.status === 'queued') ||
        (statusFilter === 'installed' &&
          (item.status === 'installed' || item.status === 'already-installed')) ||
        (statusFilter === 'error' && item.status === 'error');
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        item.slug.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
      );
    });
  }, [queue, searchTerm, statusFilter, typeFilter]);

  const filteredBackupPlugins = useMemo(() => {
    const q = backupSearch.trim().toLowerCase();
    if (!q) return SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP;
    return SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP.filter(
      (p) => p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q)
    );
  }, [backupSearch]);

  const filteredBackupThemes = useMemo(() => {
    const q = backupSearch.trim().toLowerCase();
    if (!q) return SAMPLE_INSTALLED_THEMES_FOR_BACKUP;
    return SAMPLE_INSTALLED_THEMES_FOR_BACKUP.filter(
      (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
    );
  }, [backupSearch]);

  const handleCopyWpCli = async () => {
    if (queue.length === 0) return;
    try {
      await navigator.clipboard.writeText(wpCliCommand);
      setCopiedCli(true);
      onNotify('Copied WP-CLI install commands to clipboard.');
      setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      onNotify('Select the WP-CLI command text to copy.');
    }
  };

  const handleExportList = (format: 'txt' | 'csv' | 'json') => {
    if (queue.length === 0) return;
    const content = serializeQueueToFormat(queue, format);
    const mime =
      format === 'json'
        ? 'application/json'
        : format === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordpress-packages-list.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Exported ${queue.length} packages as wordpress-packages-list.${format}`);
  };

  const addZipFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const accepted: LocalZipPackageItem[] = [];
    let rejectedCount = 0;

    Array.from(fileList).forEach((file) => {
      if (!file.name.toLowerCase().endsWith('.zip')) {
        rejectedCount += 1;
        return;
      }
      const guessed = guessPackageKind(file.name);
      accepted.push({
        id: `zip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        kind: guessed.kind,
        themeRole: guessed.themeRole,
        overwriteExisting: defaultOverwriteActive,
        activateAfter: guessed.kind === 'plugin',
        status: 'queued',
      });
    });

    if (accepted.length > 0) {
      setZipPackages((prev) => [...prev, ...accepted]);
      onNotify(`Added ${accepted.length} local .zip archive${accepted.length === 1 ? '' : 's'} to upload queue.`);
    }
    if (rejectedCount > 0) {
      onNotify(`Skipped ${rejectedCount} non-.zip file${rejectedCount === 1 ? '' : 's'}.`);
    }
  };

  const handleDropZip = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingZip(false);
    addZipFiles(e.dataTransfer.files);
  };

  const handleZipFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    addZipFiles(e.target.files);
    e.target.value = '';
  };

  const handleZipToggleActivate = (id: string) => {
    setZipPackages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target) return prev;
      const nextVal = !target.activateAfter;
      return prev.map((pkg) => {
        if (pkg.id === id) return { ...pkg, activateAfter: nextVal };
        if (target.kind === 'theme' && nextVal && pkg.kind === 'theme') {
          return { ...pkg, activateAfter: false };
        }
        return pkg;
      });
    });
  };

  const handleRunLocalZipPreview = async () => {
    if (isRunningZip || zipPackages.length === 0) return;
    setIsRunningZip(true);
    const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

    const ordered = [...zipPackages].sort((a, b) => {
      if (a.kind === 'theme' && b.kind === 'theme') {
        if (a.themeRole === 'parent' && b.themeRole === 'child') return -1;
        if (a.themeRole === 'child' && b.themeRole === 'parent') return 1;
      }
      return 0;
    });

    for (const item of ordered) {
      setZipPackages((prev) =>
        prev.map((pkg) => (pkg.id === item.id ? { ...pkg, status: 'uploading', resultNote: undefined } : pkg))
      );
      await delay(160);
      const note =
        item.kind === 'theme'
          ? item.activateAfter
            ? 'Theme installed & switched active'
            : defaultOverwriteActive
              ? 'Theme installed & overwritten in place'
              : 'Theme installed (inactive)'
          : item.activateAfter
            ? defaultOverwriteActive
              ? 'Overwritten active plugin & verified active'
              : 'Installed & activated'
            : 'Installed (inactive)';

      setZipPackages((prev) =>
        prev.map((pkg) => (pkg.id === item.id ? { ...pkg, status: 'installed', resultNote: note } : pkg))
      );
    }

    setIsRunningZip(false);
    onNotify(`Finished local .zip install preview for ${ordered.length} packages.`);
  };

  const handleDownloadPackageBackup = async (
    kind: WpItemType,
    slug: string,
    name: string,
    version: string
  ) => {
    setDownloadingSlug(`${kind}:${slug}`);
    try {
      const zip = new JSZip();
      if (kind === 'theme') {
        zip.file(
          `${slug}/style.css`,
          `/*\nTheme Name: ${name}\nVersion: ${version}\nDescription: Theme backup exported by WP BulkCraft.\n*/\n`
        );
        zip.file(
          `${slug}/functions.php`,
          `<?php\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n`
        );
      } else {
        zip.file(
          `${slug}/${slug}.php`,
          `<?php\n/**\n * Plugin Name: ${name}\n * Version: ${version}\n * Backup exported by WP BulkCraft.\n */\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n`
        );
      }
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-${version}-${kind}-backup.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify(`Downloaded ${kind} backup archive: ${slug}-${version}-${kind}-backup.zip`);
    } finally {
      setDownloadingSlug(null);
    }
  };

  const allPluginsActivated =
    stats.pluginCount > 0 &&
    queue.filter((i) => (i.itemType ?? 'plugin') === 'plugin' && i.activate).length ===
      stats.pluginCount;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Bulk Plugins &amp; Themes Installer
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Manage WordPress.org plugins &amp; themes, bulk-upload local .zip archives (including parent + child themes), or export installed backups.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNavigateUpload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload List
          </button>
          <button
            type="button"
            onClick={onNavigateFavorites}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            Browse Directory
          </button>
        </div>
      </div>

      {/* Unified Horizontal Sub-Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto" role="tablist">
        {(
          [
            { id: 'queue', label: `Install Queue (${queue.length})` },
            { id: 'local-zip', label: `Local .ZIP Upload (${zipPackages.length})` },
            {
              id: 'backups',
              label: `Installed Backups (${SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP.length + SAMPLE_INSTALLED_THEMES_FOR_BACKUP.length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeSubTab === tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === tab.id
                ? 'border-[#2271B1] text-[#2271B1]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: UNIFIED INSTALL QUEUE */}
      {activeSubTab === 'queue' && (
        <div className="space-y-4">
          {/* Compact KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="px-4 py-3">
              <div className="text-xs font-medium text-slate-500">Queued Packages</div>
              <div
                data-testid="metric-queued-count"
                className="mt-0.5 text-xl font-semibold text-slate-900 font-mono tabular-nums"
              >
                {queue.length}
                <span className="ml-2 text-xs font-sans font-normal text-slate-500">
                  {stats.pluginCount} {stats.pluginCount === 1 ? 'plugin' : 'plugins'} ·{' '}
                  {stats.themeCount} {stats.themeCount === 1 ? 'theme' : 'themes'}
                </span>
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="text-xs font-medium text-slate-500">Auto-Activate</div>
              <div className="mt-0.5 text-xl font-semibold text-slate-900 font-mono tabular-nums">
                {stats.activateCount}
                <span className="text-xs font-normal text-slate-400"> / {queue.length}</span>
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="text-xs font-medium text-slate-500">Installed in Preview</div>
              <div
                data-testid="metric-installed-count"
                className="mt-0.5 text-xl font-semibold text-emerald-700 font-mono tabular-nums"
              >
                {stats.installedCount}
              </div>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-slate-500">Overwrite Existing</div>
                <div className="mt-0.5 text-xs text-slate-700">
                  {defaultOverwriteActive ? 'Enabled (in-place)' : 'Skip existing'}
                </div>
              </div>
              <label className="inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultOverwriteActive}
                  onChange={(e) => onToggleDefaultOverwrite(e.target.checked)}
                  aria-label="Overwrite existing packages in place"
                  className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                />
              </label>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label="Filter queued plugins and themes"
                    placeholder="Filter by name or slug..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2271B1] focus:outline-none"
                  />
                </div>

                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'plugin', label: 'Plugins' },
                      { id: 'theme', label: 'Themes' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTypeFilter(t.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        typeFilter === t.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                  {(
                    [
                      { id: 'all', label: 'Any Status' },
                      { id: 'queued', label: 'Queued' },
                      { id: 'installed', label: 'Installed' },
                      { id: 'error', label: 'Errors' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        statusFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {queue.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => onSetAllActivate(!allPluginsActivated)}
                      disabled={isInstalling}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      {allPluginsActivated ? 'Deactivate Plugins' : 'Activate Plugins'}
                    </button>
                    {stats.installedCount > 0 && (
                      <button
                        type="button"
                        onClick={onResetStatuses}
                        disabled={isInstalling}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClearQueue}
                      disabled={isInstalling}
                      className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-md hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      Clear
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={onRunBulkInstall}
                  disabled={isInstalling || queue.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md transition-colors whitespace-nowrap"
                >
                  {isInstalling ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Installing ({installProgress}%)
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Run Bulk Install Preview
                    </>
                  )}
                </button>
              </div>
            </div>

            {(isInstalling || installProgress > 0) && (
              <div
                className="h-1.5 w-full bg-slate-100"
                role="progressbar"
                aria-valuenow={installProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Bulk installation progress"
              >
                <div
                  className="h-full bg-[#2271B1] transition-all duration-200"
                  style={{ width: `${installProgress}%` }}
                />
              </div>
            )}

            {queue.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <h2 className="text-sm font-semibold text-slate-900">Your install queue is empty</h2>
                <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
                  Upload a TXT, CSV, or JSON list, or browse WordPress.org plugins &amp; themes to start building a bulk install batch.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={onNavigateUpload}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload List
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateFavorites}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                  >
                    <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                    Browse WP.org Directory
                  </button>
                </div>
              </div>
            ) : filteredQueue.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-500">
                No queued packages match your filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 pl-4 pr-3">Package</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Slug</th>
                      <th className="py-2.5 px-3">Activate</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredQueue.map((item) => {
                      const kind: WpItemType = item.itemType ?? 'plugin';
                      const siteState = installedStatusMap[`${kind}:${item.slug}`];
                      return (
                        <tr key={`${kind}:${item.slug}`} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 pl-4 pr-3">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="font-medium text-slate-900">{item.name}</span>
                              {siteState && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
                                    siteState.status === 'active' || siteState.isParentTheme
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  {siteState.status === 'active'
                                    ? 'Active'
                                    : siteState.isParentTheme
                                      ? 'Active Parent'
                                      : 'Installed'}
                                  {siteState.version ? ` v${siteState.version}` : ''}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                              {item.packageType === 'custom-zip' ? (
                                <>Custom HTTPS ZIP · {item.author}</>
                              ) : (
                                <>
                                  v{item.version} · {formatActiveInstalls(item.activeInstalls)} ·{' '}
                                  {formatRatingOutOfFive(item.rating)} · {item.author}
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700 capitalize">{kind}</td>
                          <td className="py-2.5 px-3">
                            <code className="font-mono text-slate-700">{item.slug}</code>
                          </td>
                          <td className="py-2.5 px-3">
                            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.activate}
                                disabled={isInstalling}
                                onChange={() => onToggleActivate(item.slug, kind)}
                                aria-label={`Activate ${item.name} after install`}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                              />
                              <span>{item.activate ? (kind === 'theme' ? 'Switch Active' : 'Yes') : 'No'}</span>
                            </label>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {item.status === 'queued' && siteState ? (
                              <span
                                className={`inline-flex items-center gap-1 font-medium ${
                                  siteState.status === 'active' || siteState.isParentTheme
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {siteState.status === 'active'
                                  ? 'Already Active'
                                  : siteState.isParentTheme
                                    ? 'Active Parent'
                                    : 'Already Installed'}
                                {defaultOverwriteActive ? (
                                  <span className="text-slate-400 font-normal">· overwrite</span>
                                ) : null}
                              </span>
                            ) : (
                              renderStatusLabel(item.status, item.statusMessage)
                            )}
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <a
                                href={item.wpOrgUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`View ${item.name} on WordPress.org`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                              <button
                                type="button"
                                onClick={() => onRemovePlugin(item.slug, kind)}
                                disabled={isInstalling}
                                aria-label={`Remove ${item.name} from queue`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {queue.length > 0 && (
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
                <span>Export queue (includes both plugins and themes):</span>
                <div className="flex items-center gap-1.5">
                  {(['txt', 'csv', 'json'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleExportList(fmt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 uppercase"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />.{fmt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {queue.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Terminal className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-slate-900 truncate">
                    WP-CLI Terminal Command (Plugins &amp; Themes)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyWpCli()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap shrink-0"
                >
                  {copiedCli ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Command
                    </>
                  )}
                </button>
              </div>
              <pre
                data-testid="wp-cli-output"
                className="p-3.5 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap break-all"
              >
                {wpCliCommand}
              </pre>
            </section>
          )}

          {installLogs.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900">
                  Plugin_Upgrader &amp; Theme_Upgrader Execution Log
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {installLogs.length} events
                </span>
              </div>
              <div className="max-h-48 overflow-y-auto p-3.5 bg-slate-950 text-slate-200 font-mono text-xs space-y-1">
                {installLogs.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3">
                    <span className="text-slate-500 shrink-0 tabular-nums">{entry.timestamp}</span>
                    <span
                      className={
                        entry.level === 'success'
                          ? 'text-emerald-400'
                          : entry.level === 'error'
                            ? 'text-red-400'
                            : entry.level === 'warning'
                              ? 'text-amber-300'
                              : 'text-slate-200'
                      }
                    >
                      [{entry.itemType === 'theme' ? 'theme:' : ''}{entry.slug}] {entry.message}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SUB-TAB 2: LOCAL .ZIP UPLOAD */}
      {activeSubTab === 'local-zip' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Bulk Local .ZIP Upload (Plugins &amp; Parent/Child Themes)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload premium or private .zip packages and overwrite active folders in place. Parent themes automatically install before child themes.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultOverwriteActive}
                onChange={(e) => onToggleDefaultOverwrite(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2271B1]"
              />
              <span>Overwrite existing active packages</span>
            </label>
          </div>

          <div className="p-4 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingZip(true);
              }}
              onDragLeave={() => setIsDraggingZip(false)}
              onDrop={handleDropZip}
              className={`border border-dashed rounded-md p-5 text-center transition-colors ${
                isDraggingZip ? 'border-[#2271B1] bg-[#2271B1]/5' : 'border-slate-300 bg-slate-50/70'
              }`}
            >
              <FolderArchive className="h-5 w-5 mx-auto text-slate-400" aria-hidden="true" />
              <p className="mt-1.5 text-xs font-medium text-slate-800">
                Drop multiple plugin or theme <code className="font-mono">.zip</code> archives here
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <input
                  ref={zipFileInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  multiple
                  onChange={handleZipFileChange}
                  className="sr-only"
                  aria-label="Choose local ZIP plugin or theme files"
                />
                <button
                  type="button"
                  onClick={() => zipFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Select .ZIP Files
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZipPackages(SAMPLE_LOCAL_ZIP_PACKAGES);
                    onNotify('Reloaded sample Pro plugin + parent/child theme .zip queue.');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                >
                  Reset Sample ZIPs
                </button>
              </div>
            </div>

            {zipPackages.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3 font-semibold">Archive Filename</th>
                      <th className="py-2 px-3 font-semibold">Type</th>
                      <th className="py-2 px-3 font-semibold text-right">Size</th>
                      <th className="py-2 px-3 font-semibold">Activate</th>
                      <th className="py-2 px-3 font-semibold">Status</th>
                      <th className="py-2 px-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {zipPackages.map((pkg) => (
                      <tr key={pkg.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono text-slate-900">
                          <div>{pkg.fileName}</div>
                          {pkg.themeRole && (
                            <div className="text-[11px] font-sans text-slate-500">
                              {pkg.themeRole === 'parent' ? 'Parent theme (installs first)' : 'Child theme'}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <select
                            aria-label={`Package type for ${pkg.fileName}`}
                            value={pkg.kind}
                            onChange={(e) => {
                              const nextKind = e.target.value as WpItemType;
                              setZipPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? {
                                        ...item,
                                        kind: nextKind,
                                        themeRole: nextKind === 'theme' ? (item.themeRole ?? 'parent') : undefined,
                                        activateAfter: nextKind === 'plugin' ? item.activateAfter : false,
                                      }
                                    : item
                                )
                              );
                            }}
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded focus:border-[#2271B1] focus:outline-none"
                          >
                            <option value="plugin">Plugin</option>
                            <option value="theme">Theme</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {pkg.sizeKb >= 1024 ? `${(pkg.sizeKb / 1024).toFixed(1)} MB` : `${pkg.sizeKb} KB`}
                        </td>
                        <td className="py-2 px-3">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                            <input
                              type="checkbox"
                              checked={pkg.activateAfter}
                              onChange={() => handleZipToggleActivate(pkg.id)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-[#2271B1]"
                            />
                            <span>{pkg.kind === 'theme' ? 'Switch Active' : 'Activate'}</span>
                          </label>
                        </td>
                        <td className="py-2 px-3">
                          {pkg.status === 'uploading' ? (
                            <span className="inline-flex items-center gap-1.5 text-[#2271B1] font-medium">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              Installing...
                            </span>
                          ) : pkg.status === 'installed' ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{pkg.resultNote ?? 'Installed'}</span>
                            </span>
                          ) : (
                            <span className="text-slate-500">Queued</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setZipPackages((prev) => prev.filter((i) => i.id !== pkg.id))}
                            aria-label={`Remove ${pkg.fileName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                {zipPackages.length} archive{zipPackages.length === 1 ? '' : 's'} queued ·{' '}
                {defaultOverwriteActive ? 'overwrite_package = true' : 'overwrite_package = false'}
              </div>
              <button
                type="button"
                onClick={() => void handleRunLocalZipPreview()}
                disabled={isRunningZip || zipPackages.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {isRunningZip ? 'Installing Local ZIPs...' : 'Run Local ZIP Install Preview'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 3: INSTALLED BACKUPS (PLUGINS & THEMES) */}
      {activeSubTab === 'backups' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setBackupKind('plugins')}
                className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                  backupKind === 'plugins'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Installed Plugins ({SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP.length})
              </button>
              <button
                type="button"
                onClick={() => setBackupKind('themes')}
                className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                  backupKind === 'themes'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Installed Themes ({SAMPLE_INSTALLED_THEMES_FOR_BACKUP.length})
              </button>
            </div>

            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={backupSearch}
                onChange={(e) => setBackupSearch(e.target.value)}
                placeholder="Filter installed packages..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {backupKind === 'plugins' ? (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Plugin</th>
                    <th className="py-2.5 px-3 font-semibold">Version</th>
                    <th className="py-2.5 px-3 font-semibold">Size</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Backup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredBackupPlugins.map((plugin) => (
                    <tr key={plugin.slug} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900">{plugin.name}</span>{' '}
                        <code className="font-mono text-slate-500">{plugin.slug}</code>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                        v{plugin.version}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                        {plugin.sizeMb}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {plugin.active ? 'Active' : 'Inactive'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={downloadingSlug === `plugin:${plugin.slug}`}
                          onClick={() =>
                            void handleDownloadPackageBackup('plugin', plugin.slug, plugin.name, plugin.version)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                        >
                          {downloadingSlug === `plugin:${plugin.slug}` ? (
                            <Archive className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                          ) : (
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Download .zip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Theme</th>
                    <th className="py-2.5 px-3 font-semibold">Version</th>
                    <th className="py-2.5 px-3 font-semibold">Size</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Backup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredBackupThemes.map((theme) => (
                    <tr key={theme.slug} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900">{theme.name}</span>{' '}
                        <code className="font-mono text-slate-500">{theme.slug}</code>
                        {theme.isChild && theme.parent && (
                          <span className="ml-1.5 text-slate-500">· Child of {theme.parent}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                        v{theme.version}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                        {theme.sizeMb}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {theme.active ? 'Active Theme' : 'Installed'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={downloadingSlug === `theme:${theme.slug}`}
                          onClick={() =>
                            void handleDownloadPackageBackup('theme', theme.slug, theme.name, theme.version)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                        >
                          {downloadingSlug === `theme:${theme.slug}` ? (
                            <Archive className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                          ) : (
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Download .zip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

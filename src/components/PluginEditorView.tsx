import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Lock,
  RotateCcw,
  Save,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { DevKitModuleKey, GeneratedPluginFile, PluginBuildConfig } from '../types/plugin';
import {
  DEVKIT_MODULE_DESCRIPTORS,
  countEnabledDevKitModules,
} from '../utils/devkitPhpModules';
import {
  downloadSingleTextFile,
  type StudioSnapshot,
} from '../utils/editorSafeguards';
import { sanitizePluginSlug } from '../utils/pluginListParser';
import { detectLanguageFromPath } from '../utils/codeCompletionEngine';
import {
  RestoreOriginalDialog,
  SaveChangesAsDialog,
  UnlockEditWarningDialog,
} from './EditorDialogs';
import { SmartCodeEditor } from './SmartCodeEditor';

interface PluginEditorViewProps {
  config: PluginBuildConfig;
  files: GeneratedPluginFile[];
  editedFiles: Record<string, string>;
  snapshots: StudioSnapshot[];
  queueCount: number;
  onUpdateConfig: (patch: Partial<PluginBuildConfig>) => void;
  onToggleModule: (key: DevKitModuleKey) => void;
  onEditFileContent: (filePath: string, content: string) => void;
  onResetFileContent: (filePath: string) => void;
  onResetAllFiles: () => void;
  onSaveSnapshot: (name: string) => void;
  onLoadSnapshot: (snapshot: StudioSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onDownloadCustomZip: (customZipName: string) => void;
  onNotify: (message: string) => void;
}

export function PluginEditorView({
  config,
  files,
  editedFiles,
  snapshots,
  queueCount,
  onUpdateConfig,
  onToggleModule,
  onEditFileContent,
  onResetFileContent,
  onResetAllFiles,
  onSaveSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
  onDownloadCustomZip,
  onNotify,
}: PluginEditorViewProps) {
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [unlockedFiles, setUnlockedFiles] = useState<Set<string>>(() => new Set());
  const [showUnlockWarning, setShowUnlockWarning] = useState(false);
  const [showSaveAsDialog, setShowSaveAsDialog] = useState(false);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [lockedAttemptNotice, setLockedAttemptNotice] = useState(false);

  useEffect(() => {
    if (activeFileIndex >= files.length) {
      setActiveFileIndex(0);
    }
  }, [activeFileIndex, files.length]);

  useEffect(() => {
    setLockedAttemptNotice(false);
  }, [activeFileIndex]);

  const activeFile = files[activeFileIndex] ?? files[0];
  const currentContent = activeFile
    ? (editedFiles[activeFile.path] ?? activeFile.content)
    : '';
  const isActiveModified = activeFile
    ? Object.prototype.hasOwnProperty.call(editedFiles, activeFile.path)
    : false;
  const isUnlocked = activeFile ? unlockedFiles.has(activeFile.path) : false;

  const modifiedFilePaths = files
    .map((file) => file.path)
    .filter((filePath) => Object.prototype.hasOwnProperty.call(editedFiles, filePath));

  const normalizedSlug = sanitizePluginSlug(config.pluginSlug) || 'bulkcraft-plugin-installer';

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(currentContent);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleUnlockCurrent = () => {
    if (!activeFile) return;
    setUnlockedFiles((prev) => {
      const next = new Set(prev);
      next.add(activeFile.path);
      return next;
    });
    setShowUnlockWarning(false);
    setLockedAttemptNotice(false);
    onNotify(`Unlocked ${activeFile.path.split('/').pop()} for manual editing.`);
  };

  const handleUnlockAll = () => {
    setUnlockedFiles(new Set(files.map((f) => f.path)));
    setShowUnlockWarning(false);
    setLockedAttemptNotice(false);
    onNotify(`Unlocked all ${files.length} plugin source files for editing.`);
  };

  const handleLockCurrent = () => {
    if (!activeFile) return;
    setUnlockedFiles((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.path);
      return next;
    });
    onNotify(`Locked ${activeFile.path.split('/').pop()} as read-only.`);
  };

  const handleRestoreCurrent = () => {
    if (!activeFile) return;
    onResetFileContent(activeFile.path);
    setUnlockedFiles((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.path);
      return next;
    });
    setShowRestoreDialog(false);
    onNotify(`Restored ${activeFile.path.split('/').pop()} to original generated source.`);
  };

  const handleRestoreAll = () => {
    onResetAllFiles();
    setUnlockedFiles(new Set());
    setShowRestoreDialog(false);
    onNotify('Restored all modified plugin files to original generated source.');
  };

  const handleSaveSnapshotConfirm = (name: string) => {
    onSaveSnapshot(name);
    setShowSaveAsDialog(false);
  };

  const handleDownloadActiveFileAs = (customFileName: string) => {
    downloadSingleTextFile(currentContent, customFileName);
    setShowSaveAsDialog(false);
    onNotify(`Saved active file copy as ${customFileName}`);
  };

  const handleDownloadCustomZipConfirm = (customZipName: string) => {
    onDownloadCustomZip(customZipName);
    setShowSaveAsDialog(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            WordPress Plugin Builder &amp; Source Editor
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 max-w-3xl">
            Customize your Bulk Plugins &amp; Themes Installer and DevKit plugin metadata, modules,
            and source files. Files stay read-only until unlocked so you never break PHP syntax by
            accident.
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
          {files.length} files · {normalizedSlug}.zip
          {modifiedFilePaths.length > 0 ? ` · ${modifiedFilePaths.length} modified` : ''}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Plugin Settings Form & Saved Snapshots */}
        <div className="xl:col-span-4 space-y-4">
          <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3.5">
            <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
              Plugin Header &amp; Behavior
            </h2>

            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="cfg-plugin-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Plugin Name
                </label>
                <input
                  id="cfg-plugin-name"
                  type="text"
                  value={config.pluginName}
                  onChange={(e) => onUpdateConfig({ pluginName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="cfg-plugin-slug"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Plugin Folder Slug
                  </label>
                  <input
                    id="cfg-plugin-slug"
                    type="text"
                    value={config.pluginSlug}
                    onChange={(e) =>
                      onUpdateConfig({
                        pluginSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                      })
                    }
                    className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cfg-version"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Version
                  </label>
                  <input
                    id="cfg-version"
                    type="text"
                    value={config.version}
                    onChange={(e) => onUpdateConfig({ version: e.target.value })}
                    className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cfg-author"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Author Name
                  </label>
                  <input
                    id="cfg-author"
                    type="text"
                    value={config.author}
                    onChange={(e) => onUpdateConfig({ author: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cfg-default-user"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Default WP.org Username
                  </label>
                  <input
                    id="cfg-default-user"
                    type="text"
                    value={config.defaultFavoritesUser}
                    onChange={(e) => onUpdateConfig({ defaultFavoritesUser: e.target.value })}
                    placeholder="Optional prefill handle"
                    className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cfg-description"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Plugin Description
                </label>
                <textarea
                  id="cfg-description"
                  rows={2}
                  value={config.description}
                  onChange={(e) => onUpdateConfig({ description: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1">
                    WP Admin Menu Placement
                  </span>
                  <div className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-md text-slate-700 font-medium">
                    Top-level BulkCraft DevKit menu + submenus
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="cfg-capability"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Required Capability
                  </label>
                  <select
                    id="cfg-capability"
                    value={config.capability}
                    onChange={(e) =>
                      onUpdateConfig({
                        capability: e.target.value as 'install_plugins' | 'manage_options',
                      })
                    }
                    className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                  >
                    <option value="install_plugins">install_plugins</option>
                    <option value="manage_options">manage_options</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2.5">
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includePresetBundle}
                    onChange={(e) => onUpdateConfig({ includePresetBundle: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                  />
                  <span>
                    <strong className="font-semibold text-slate-900">
                      Embed current queue ({queueCount} packages) as built-in preset
                    </strong>
                    <span className="block text-slate-500 mt-0.5">
                      Pre-loads your queued plugins and themes when the plugin opens inside
                      WordPress Admin.
                    </span>
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.defaultActivate}
                    onChange={(e) => onUpdateConfig({ defaultActivate: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                  />
                  <span>Enable &ldquo;Activate after install&rdquo; by default</span>
                </label>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.allowCsvUpload}
                      onChange={(e) => onUpdateConfig({ allowCsvUpload: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                    />
                    <span>Allow .CSV uploads</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.allowJsonUpload}
                      onChange={(e) => onUpdateConfig({ allowJsonUpload: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                    />
                    <span>Allow .JSON uploads</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.allowDirectZipUrls}
                      onChange={(e) => onUpdateConfig({ allowDirectZipUrls: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
                    />
                    <span>Allow direct HTTPS .zip URLs</span>
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">Included DevKit Modules</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {countEnabledDevKitModules(config.modules)}/{DEVKIT_MODULE_DESCRIPTORS.length}{' '}
                      enabled
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {DEVKIT_MODULE_DESCRIPTORS.map((mod) => (
                      <label
                        key={mod.key}
                        className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={config.modules[mod.key]}
                            onChange={() => onToggleModule(mod.key)}
                            className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1] shrink-0"
                          />
                          <span className="truncate">{mod.label}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 hidden sm:inline">
                          {mod.phpFile.replace('includes/', '')}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Concise Install Guide */}
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">Installing on WordPress</h3>
              <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 leading-relaxed">
                <li>
                  Click <strong className="text-slate-800">Download Plugin .zip</strong> in the top
                  bar or use <strong className="text-slate-800">Save Changes As</strong>.
                </li>
                <li>
                  In WordPress Admin, open{' '}
                  <strong className="text-slate-800">
                    Plugins &rarr; Add New &rarr; Upload Plugin
                  </strong>
                  .
                </li>
                <li>
                  Activate the plugin and open{' '}
                  <strong className="text-slate-800">BulkCraft DevKit</strong> in the WordPress
                  Admin sidebar to access <strong className="text-slate-800">Modules Hub</strong>{' '}
                  (live on/off toggles),{' '}
                  <strong className="text-slate-800">Plugins &amp; Themes</strong> (directory,
                  lists, local .ZIPs &amp; backups), and every enabled DevKit submenu.
                </li>
              </ol>
            </div>
          </section>

          {/* Saved Studio Snapshots */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Saved Studio Snapshots</h2>
                <p className="text-xs text-slate-500">
                  Reload saved plugin settings and custom file edits anytime.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {snapshots.length}
              </span>
            </div>

            {snapshots.length === 0 ? (
              <div className="px-4 py-5 text-xs text-slate-500">
                No snapshots saved yet. Use{' '}
                <button
                  type="button"
                  onClick={() => setShowSaveAsDialog(true)}
                  className="text-[#2271B1] hover:underline font-medium"
                >
                  Save Changes As
                </button>{' '}
                to store a named copy of your plugin configuration and code edits.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {snapshots.map((snap) => {
                  const editedCount = Object.keys(snap.editedFiles).length;
                  return (
                    <li
                      key={snap.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {snap.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                          {snap.config.pluginSlug} · {editedCount} edited ·{' '}
                          {snap.savedAt.slice(0, 10)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadSnapshot(snap);
                            setUnlockedFiles(new Set());
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-[#2271B1] bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(snap.id)}
                          aria-label={`Delete snapshot ${snap.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Protected Multi-File Code Workbench */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          {/* File Tabs */}
          <div
            role="tablist"
            aria-label="Generated WordPress plugin files"
            className="flex items-center gap-1 overflow-x-auto px-3 pt-2.5 bg-slate-50 border-b border-slate-200"
          >
            {files.map((file, index) => {
              const fileLabel = file.path.split('/').pop() ?? file.path;
              const active = index === activeFileIndex;
              const edited = Object.prototype.hasOwnProperty.call(editedFiles, file.path);
              return (
                <button
                  key={file.path}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={file.path}
                  onClick={() => setActiveFileIndex(index)}
                  className={`px-3 py-2 text-xs font-mono border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#2271B1] text-[#135E96] bg-white font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {fileLabel}
                  {edited ? ' *' : ''}
                </button>
              );
            })}
          </div>

          {activeFile && (
            <>
              {/* Editor Control Toolbar */}
              <div className="px-4 py-2.5 border-b border-slate-200 bg-white space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-mono text-slate-800 truncate">{activeFile.path}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    {isUnlocked ? (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium whitespace-nowrap shrink-0">
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        Editing
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500 font-medium whitespace-nowrap shrink-0">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Read-only
                      </span>
                    )}
                    {isActiveModified && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#2271B1] font-medium whitespace-nowrap shrink-0">
                          Modified
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={handleLockCurrent}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Lock File
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowUnlockWarning(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded whitespace-nowrap"
                      >
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        Unlock to Edit
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowSaveAsDialog(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded whitespace-nowrap"
                    >
                      <Save className="h-3 w-3" aria-hidden="true" />
                      Save Changes As...
                    </button>

                    <button
                      type="button"
                      disabled={modifiedFilePaths.length === 0}
                      onClick={() => setShowRestoreDialog(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-300 hover:bg-red-50 disabled:text-slate-400 disabled:hover:bg-white rounded whitespace-nowrap"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Restore to Original
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                    >
                      {copiedPath === activeFile.path ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-500">{activeFile.summary}</div>
              </div>

              {/* Read-Only Protection Banner when locked */}
              {!isUnlocked && (
                <div className="px-4 py-2 bg-amber-50/80 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle
                      className="h-3.5 w-3.5 text-amber-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {lockedAttemptNotice
                        ? 'This file is locked read-only. Confirm the edit warning before making manual changes.'
                        : 'Protected read-only view. Unlock this file and review the warning before editing source code.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowUnlockWarning(true)}
                    className="font-semibold text-amber-900 underline hover:text-amber-950 whitespace-nowrap shrink-0"
                  >
                    Review Warning &amp; Unlock
                  </button>
                </div>
              )}

              <SmartCodeEditor
                id="plugin-source-editor"
                testId="plugin-source-editor"
                value={currentContent}
                language={detectLanguageFromPath(activeFile.path)}
                readOnly={!isUnlocked}
                ariaLabel={`${isUnlocked ? 'Edit' : 'Read-only view of'} source code for ${activeFile.path}`}
                minHeight="480px"
                maxHeight="640px"
                onChange={(nextValue) => {
                  if (!isUnlocked) return;
                  onEditFileContent(activeFile.path, nextValue);
                }}
                onLockedAttempt={() => setLockedAttemptNotice(true)}
              />
            </>
          )}
        </section>
      </div>

      {/* Safeguard Dialogs */}
      {activeFile && (
        <>
          <UnlockEditWarningDialog
            open={showUnlockWarning}
            filePath={activeFile.path}
            onCancel={() => setShowUnlockWarning(false)}
            onUnlockCurrent={handleUnlockCurrent}
            onUnlockAll={handleUnlockAll}
          />
          <SaveChangesAsDialog
            open={showSaveAsDialog}
            activeFilePath={activeFile.path}
            defaultZipSlug={normalizedSlug}
            modifiedCount={modifiedFilePaths.length}
            onCancel={() => setShowSaveAsDialog(false)}
            onSaveSnapshot={handleSaveSnapshotConfirm}
            onDownloadFileAs={handleDownloadActiveFileAs}
            onDownloadZipAs={handleDownloadCustomZipConfirm}
          />
          <RestoreOriginalDialog
            open={showRestoreDialog}
            activeFilePath={activeFile.path}
            isActiveFileModified={isActiveModified}
            modifiedFilePaths={modifiedFilePaths}
            onCancel={() => setShowRestoreDialog(false)}
            onRestoreCurrent={handleRestoreCurrent}
            onRestoreAll={handleRestoreAll}
          />
        </>
      )}
    </div>
  );
}

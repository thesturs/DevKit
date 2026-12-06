import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  BookmarkPlus,
  FileCode2,
  RotateCcw,
  Unlock,
  X,
} from 'lucide-react';
import {
  getFileEditWarningCopy,
  getFileExtension,
  sanitizeDownloadFilename,
} from '../utils/editorSafeguards';

interface UnlockEditWarningDialogProps {
  open: boolean;
  filePath: string;
  onCancel: () => void;
  onUnlockCurrent: () => void;
  onUnlockAll: () => void;
}

export function UnlockEditWarningDialog({
  open,
  filePath,
  onCancel,
  onUnlockCurrent,
  onUnlockAll,
}: UnlockEditWarningDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;
  const warning = getFileEditWarningCopy(filePath);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/45" onClick={onCancel} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unlock-warning-title"
        className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-amber-50 border border-amber-200 text-amber-700"
              aria-hidden="true"
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2 id="unlock-warning-title" className="text-base font-semibold text-slate-900">
                {warning.headline}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                {filePath} · {warning.extensionLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close edit warning dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-950 space-y-2">
            <div className="font-semibold">Before modifying generated plugin files:</div>
            <ul className="list-disc list-inside space-y-1 leading-relaxed text-amber-900">
              {warning.risks.map((risk) => (
                <li key={risk}>{risk}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            You can save named snapshots or custom copies using{' '}
            <strong className="text-slate-800">Save Changes As</strong>, and revert any file or all
            files using <strong className="text-slate-800">Restore to Original</strong>.
          </p>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
          >
            Keep Read-Only
          </button>
          <button
            type="button"
            onClick={onUnlockAll}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
          >
            Unlock All Files
          </button>
          <button
            type="button"
            onClick={onUnlockCurrent}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md transition-colors whitespace-nowrap"
          >
            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
            Unlock This File
          </button>
        </div>
      </div>
    </div>
  );
}

type SaveAsMode = 'snapshot' | 'single-file' | 'custom-zip';

interface SaveChangesAsDialogProps {
  open: boolean;
  activeFilePath: string;
  defaultZipSlug: string;
  modifiedCount: number;
  onCancel: () => void;
  onSaveSnapshot: (snapshotName: string) => void;
  onDownloadFileAs: (customFileName: string) => void;
  onDownloadZipAs: (customZipName: string) => void;
}

export function SaveChangesAsDialog({
  open,
  activeFilePath,
  defaultZipSlug,
  modifiedCount,
  onCancel,
  onSaveSnapshot,
  onDownloadFileAs,
  onDownloadZipAs,
}: SaveChangesAsDialogProps) {
  const activeExt = getFileExtension(activeFilePath);
  const defaultLeaf = activeFilePath.split('/').pop() ?? 'plugin-file.php';

  const [mode, setMode] = useState<SaveAsMode>('snapshot');
  const [snapshotName, setSnapshotName] = useState('');
  const [customFileName, setCustomFileName] = useState(defaultLeaf);
  const [customZipName, setCustomZipName] = useState(`${defaultZipSlug}.zip`);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCustomFileName(defaultLeaf);
    setCustomZipName(`${defaultZipSlug}.zip`);
    setSnapshotName('');
    setError(null);
  }, [open, defaultLeaf, defaultZipSlug]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const sanitizedFilePreview = sanitizeDownloadFilename(customFileName, activeExt);
  const sanitizedZipPreview = sanitizeDownloadFilename(customZipName, '.zip');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'snapshot') {
      const cleaned = snapshotName.trim();
      if (!cleaned) {
        setError('Enter a name for this studio snapshot before saving.');
        return;
      }
      onSaveSnapshot(cleaned);
      return;
    }

    if (mode === 'single-file') {
      if (!sanitizedFilePreview) {
        setError(`Enter a valid filename for this ${activeExt} file.`);
        return;
      }
      onDownloadFileAs(sanitizedFilePreview);
      return;
    }

    if (!sanitizedZipPreview) {
      setError('Enter a valid package name for the plugin .zip archive.');
      return;
    }
    onDownloadZipAs(sanitizedZipPreview);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/45" onClick={onCancel} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-as-dialog-title"
        className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="save-as-dialog-title" className="text-base font-semibold text-slate-900">
              Save Changes As
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Save a reusable studio snapshot or export with a custom filename.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close Save Changes As dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="p-5 space-y-4">
            {/* Mode selector */}
            <div
              role="tablist"
              aria-label="Save target"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md"
            >
              {(
                [
                  { id: 'snapshot', label: 'Studio Snapshot', icon: BookmarkPlus },
                  { id: 'single-file', label: `Active ${activeExt}`, icon: FileCode2 },
                  { id: 'custom-zip', label: 'Plugin .ZIP', icon: Archive },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setMode(tab.id);
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {mode === 'snapshot' && (
              <div className="space-y-2">
                <label
                  htmlFor="save-as-snapshot-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Snapshot Name
                </label>
                <input
                  id="save-as-snapshot-name"
                  type="text"
                  value={snapshotName}
                  onChange={(e) => {
                    setSnapshotName(e.target.value);
                    setError(null);
                  }}
                  placeholder="e.g. Agency WooCommerce Custom Hook"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
                <p className="text-xs text-slate-500">
                  Stores current plugin settings and{' '}
                  <span className="font-mono tabular-nums">{modifiedCount}</span> modified file
                  {modifiedCount === 1 ? '' : 's'} locally so you can reload this variant anytime.
                </p>
              </div>
            )}

            {mode === 'single-file' && (
              <div className="space-y-2">
                <label
                  htmlFor="save-as-file-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Custom Filename ({activeExt})
                </label>
                <input
                  id="save-as-file-name"
                  type="text"
                  value={customFileName}
                  onChange={(e) => {
                    setCustomFileName(e.target.value);
                    setError(null);
                  }}
                  className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
                <p className="text-xs text-slate-500">
                  Downloads as:{' '}
                  <code className="font-mono text-slate-800">
                    {sanitizedFilePreview || '(enter a valid filename)'}
                  </code>
                </p>
              </div>
            )}

            {mode === 'custom-zip' && (
              <div className="space-y-2">
                <label
                  htmlFor="save-as-zip-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Custom Plugin ZIP Name
                </label>
                <input
                  id="save-as-zip-name"
                  type="text"
                  value={customZipName}
                  onChange={(e) => {
                    setCustomZipName(e.target.value);
                    setError(null);
                  }}
                  className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
                <p className="text-xs text-slate-500">
                  Packages all plugin files including your edits into:{' '}
                  <code className="font-mono text-slate-800">
                    {sanitizedZipPreview || '(enter a valid package name)'}
                  </code>
                </p>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md transition-colors whitespace-nowrap"
            >
              {mode === 'snapshot'
                ? 'Save Snapshot'
                : mode === 'single-file'
                  ? 'Download File'
                  : 'Download Custom .ZIP'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RestoreOriginalDialogProps {
  open: boolean;
  activeFilePath: string;
  isActiveFileModified: boolean;
  modifiedFilePaths: string[];
  onCancel: () => void;
  onRestoreCurrent: () => void;
  onRestoreAll: () => void;
}

export function RestoreOriginalDialog({
  open,
  activeFilePath,
  isActiveFileModified,
  modifiedFilePaths,
  onCancel,
  onRestoreCurrent,
  onRestoreAll,
}: RestoreOriginalDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;
  const activeLeaf = activeFilePath.split('/').pop() ?? activeFilePath;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/45" onClick={onCancel} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-dialog-title"
        className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-red-50 border border-red-200 text-red-700"
              aria-hidden="true"
            >
              <RotateCcw className="h-4 w-4" />
            </span>
            <div>
              <h2 id="restore-dialog-title" className="text-base font-semibold text-slate-900">
                Restore Files to Original
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Discard manual code edits and return to clean auto-generated plugin source.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close Restore to Original dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-slate-700 leading-relaxed">
            You currently have{' '}
            <strong className="font-semibold text-slate-900 tabular-nums">
              {modifiedFilePaths.length}
            </strong>{' '}
            modified file{modifiedFilePaths.length === 1 ? '' : 's'}. Choose whether to restore
            just the active file or revert every modified file back to original.
          </p>
          <ul className="p-3 bg-slate-50 border border-slate-200 rounded-md font-mono text-xs text-slate-700 space-y-1 max-h-36 overflow-y-auto">
            {modifiedFilePaths.map((path) => (
              <li key={path} className="truncate">
                {path}
                {path === activeFilePath ? ' (active)' : ''}
              </li>
            ))}
          </ul>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
          >
            Cancel
          </button>
          {isActiveFileModified && (
            <button
              type="button"
              onClick={onRestoreCurrent}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
            >
              Restore {activeLeaf}
            </button>
          )}
          <button
            type="button"
            onClick={onRestoreAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restore All ({modifiedFilePaths.length})
          </button>
        </div>
      </div>
    </div>
  );
}

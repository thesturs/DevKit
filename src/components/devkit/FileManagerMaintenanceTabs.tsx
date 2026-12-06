import { useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  FileCode2,
  FolderLock,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  DATABASE_TABLES_SAMPLE,
  WP_CONTENT_SAMPLE_FILES,
} from '../../data/devkitDemoData';
import {
  downloadSingleTextFile,
  getFileExtension,
  sanitizeDownloadFilename,
} from '../../utils/editorSafeguards';
import { detectLanguageFromPath } from '../../utils/codeCompletionEngine';
import { UnlockEditWarningDialog } from '../EditorDialogs';
import { SmartCodeEditor } from '../SmartCodeEditor';

interface WpContentFileManagerTabProps {
  onNotify: (message: string) => void;
}

export function WpContentFileManagerTab({ onNotify }: WpContentFileManagerTabProps) {
  const [selectedPath, setSelectedPath] = useState(WP_CONTENT_SAMPLE_FILES[0].path);
  const [unlockedPaths, setUnlockedPaths] = useState<Set<string>>(() => new Set());
  const [fileContents, setFileContents] = useState<Record<string, string>>(() =>
    Object.fromEntries(WP_CONTENT_SAMPLE_FILES.map((f) => [f.path, f.content]))
  );
  const [savedBackups, setSavedBackups] = useState<Set<string>>(() => new Set());
  const [showUnlockWarning, setShowUnlockWarning] = useState(false);
  const [showSaveAsInput, setShowSaveAsInput] = useState(false);
  const [saveAsName, setSaveAsName] = useState('');

  const activeFile =
    WP_CONTENT_SAMPLE_FILES.find((f) => f.path === selectedPath) ?? WP_CONTENT_SAMPLE_FILES[0];
  const currentContent = fileContents[activeFile.path] ?? activeFile.content;
  const isUnlocked = unlockedPaths.has(activeFile.path);
  const isModified = currentContent !== activeFile.content;
  const hasBackup = savedBackups.has(activeFile.path);

  const handleUnlockCurrent = () => {
    setUnlockedPaths((prev) => {
      const next = new Set(prev);
      next.add(activeFile.path);
      return next;
    });
    setShowUnlockWarning(false);
    onNotify(`Unlocked wp-content/${activeFile.path} for editing.`);
  };

  const handleUnlockAll = () => {
    setUnlockedPaths(new Set(WP_CONTENT_SAMPLE_FILES.map((f) => f.path)));
    setShowUnlockWarning(false);
    onNotify('Unlocked all wp-content preview files.');
  };

  const handleLockCurrent = () => {
    setUnlockedPaths((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.path);
      return next;
    });
  };

  const handleSaveWithBackup = () => {
    setSavedBackups((prev) => {
      const next = new Set(prev);
      next.add(activeFile.path);
      return next;
    });
    onNotify(
      `Saved wp-content/${activeFile.path} and created automatic ${activeFile.path.split('/').pop()}.bulkcraft.bak backup.`
    );
  };

  const handleRestoreOriginal = () => {
    setFileContents((prev) => ({ ...prev, [activeFile.path]: activeFile.content }));
    setSavedBackups((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.path);
      return next;
    });
    setUnlockedPaths((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.path);
      return next;
    });
    onNotify(`Restored wp-content/${activeFile.path} from original backup.`);
  };

  const handleOpenSaveAs = () => {
    const leaf = activeFile.path.split('/').pop() ?? 'file.php';
    setSaveAsName(leaf);
    setShowSaveAsInput(true);
  };

  const handleDownloadSaveAs = () => {
    const ext = getFileExtension(activeFile.path);
    const safeName = sanitizeDownloadFilename(saveAsName, ext);
    if (!safeName) {
      onNotify(`Enter a valid filename ending in ${ext}.`);
      return;
    }
    downloadSingleTextFile(currentContent, safeName);
    setShowSaveAsInput(false);
    onNotify(`Saved copy as ${safeName}`);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Confined wp-content Directory Tree */}
      <section className="xl:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FolderLock className="h-4 w-4 text-[#2271B1]" aria-hidden="true" />
            <span>wp-content/ Directory</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Strictly confined via <code className="font-mono">realpath( WP_CONTENT_DIR )</code>.
            System files like <code className="font-mono">wp-config.php</code> and{' '}
            <code className="font-mono">.htaccess</code> are blocked.
          </p>
        </div>

        <ul className="divide-y divide-slate-200" aria-label="wp-content files">
          {WP_CONTENT_SAMPLE_FILES.map((file) => {
            const active = file.path === activeFile.path;
            const fileModified = (fileContents[file.path] ?? file.content) !== file.content;
            const backedUp = savedBackups.has(file.path);
            return (
              <li key={file.path}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPath(file.path);
                    setShowSaveAsInput(false);
                  }}
                  aria-current={active ? 'true' : undefined}
                  className={`w-full px-4 py-3 text-left flex items-start justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-[#2271B1]/10 text-[#135E96]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="min-w-0 flex items-start gap-2">
                    <FileCode2
                      className={`h-4 w-4 mt-0.5 shrink-0 ${active ? 'text-[#2271B1]' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block font-mono text-xs font-semibold truncate">
                        {file.path.split('/').pop()}
                        {fileModified ? ' *' : ''}
                      </span>
                      <span className="block font-mono text-[11px] text-slate-500 truncate">
                        {file.folder}/
                        {backedUp ? ' · .bak saved' : ''}
                      </span>
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                    {file.sizeLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Right: Protected Code Editor */}
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-semibold text-slate-900 truncate">
              wp-content/{activeFile.path}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            {isUnlocked ? (
              <span className="inline-flex items-center gap-1 text-amber-700 font-medium whitespace-nowrap">
                <Unlock className="h-3 w-3" aria-hidden="true" />
                Editing
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-500 font-medium whitespace-nowrap">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Read-only
              </span>
            )}
            {hasBackup && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-emerald-700 font-medium whitespace-nowrap">
                  .bak Backup Ready
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isUnlocked ? (
              <>
                <button
                  type="button"
                  onClick={handleSaveWithBackup}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded whitespace-nowrap"
                >
                  <Save className="h-3 w-3" aria-hidden="true" />
                  Save (.bak Backup)
                </button>
                <button
                  type="button"
                  onClick={handleLockCurrent}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Lock
                </button>
              </>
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
              onClick={handleOpenSaveAs}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded whitespace-nowrap"
            >
              Save Changes As
            </button>

            <button
              type="button"
              disabled={!isModified && !hasBackup}
              onClick={handleRestoreOriginal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-300 hover:bg-red-50 disabled:text-slate-400 disabled:hover:bg-white rounded whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Restore to Original
            </button>
          </div>
        </div>

        {showSaveAsInput && (
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="wp-content-save-as" className="font-semibold text-slate-700">
              Download copy as:
            </label>
            <input
              id="wp-content-save-as"
              type="text"
              value={saveAsName}
              onChange={(e) => setSaveAsName(e.target.value)}
              className="px-2.5 py-1 font-mono text-xs bg-white border border-slate-300 rounded focus:border-[#2271B1] focus:outline-none min-w-[200px]"
            />
            <button
              type="button"
              onClick={handleDownloadSaveAs}
              className="px-3 py-1 font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded"
            >
              Download
            </button>
            <button
              type="button"
              onClick={() => setShowSaveAsInput(false)}
              className="px-2.5 py-1 text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
        )}

        {!isUnlocked && (
          <div className="px-4 py-2 bg-amber-50/80 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>
                Files inside <code className="font-mono">wp-content</code> open read-only. Confirm
                the edit warning before modifying PHP, CSS, or TXT files.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowUnlockWarning(true)}
              className="font-semibold text-amber-900 underline hover:text-amber-950 whitespace-nowrap"
            >
              Review Warning &amp; Unlock
            </button>
          </div>
        )}

        <SmartCodeEditor
          id="wp-content-code-editor"
          testId="wp-content-code-editor"
          value={currentContent}
          language={detectLanguageFromPath(activeFile.path)}
          readOnly={!isUnlocked}
          ariaLabel={`${isUnlocked ? 'Edit' : 'Read-only preview of'} wp-content/${activeFile.path}`}
          minHeight="360px"
          maxHeight="520px"
          onChange={(nextValue) => {
            if (!isUnlocked) return;
            setFileContents((prev) => ({ ...prev, [activeFile.path]: nextValue }));
          }}
          onLockedAttempt={() =>
            onNotify('This wp-content file is locked read-only. Click "Unlock to Edit" first.')
          }
        />
      </section>

      <UnlockEditWarningDialog
        open={showUnlockWarning}
        filePath={`wp-content/${activeFile.path}`}
        onCancel={() => setShowUnlockWarning(false)}
        onUnlockCurrent={handleUnlockCurrent}
        onUnlockAll={handleUnlockAll}
      />
    </div>
  );
}

interface MaintenanceDbTabProps {
  maintenanceHeading: string;
  maintenanceMessage: string;
  onUpdateMaintenance: (patch: {
    maintenanceHeading?: string;
    maintenanceMessage?: string;
  }) => void;
  onNotify: (message: string) => void;
}

export function MaintenanceDbTab({
  maintenanceHeading,
  maintenanceMessage,
  onUpdateMaintenance,
  onNotify,
}: MaintenanceDbTabProps) {
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [selectedTableName, setSelectedTableName] = useState(DATABASE_TABLES_SAMPLE[0].name);

  const selectedTable =
    DATABASE_TABLES_SAMPLE.find((t) => t.name === selectedTableName) ?? DATABASE_TABLES_SAMPLE[0];

  const handleToggleMaintenance = () => {
    setMaintenanceEnabled((prev) => {
      const next = !prev;
      onNotify(
        next
          ? 'Maintenance Mode preview enabled (HTTP 503 for visitors, admins bypass).'
          : 'Maintenance Mode preview disabled (site publicly accessible).'
      );
      return next;
    });
  };

  const handleExportCsv = () => {
    const header = selectedTable.columns.join(',');
    const rows = selectedTable.sampleRows.map((row) =>
      selectedTable.columns
        .map((col) => `"${String(row[col] ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadSingleTextFile(`${header}\n${rows.join('\n')}\n`, `${selectedTable.name}.csv`);
    onNotify(`Exported ${selectedTable.name} rows as CSV.`);
  };

  const handleExportJson = () => {
    downloadSingleTextFile(
      JSON.stringify({ table: selectedTable.name, rows: selectedTable.sampleRows }, null, 2),
      `${selectedTable.name}.json`
    );
    onNotify(`Exported ${selectedTable.name} rows as JSON.`);
  };

  const totalDbKb = DATABASE_TABLES_SAMPLE.reduce((sum, t) => sum + t.sizeKb, 0);

  return (
    <div className="space-y-6">
      {/* Maintenance Mode Panel */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Admin-Safe HTTP 503 Maintenance Mode
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize the default visitor message baked into <code className="font-mono">class-site-utilities.php</code>.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceEnabled}
              onChange={handleToggleMaintenance}
              className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
            />
            <span>
              Maintenance Mode: {maintenanceEnabled ? 'ON (HTTP 503)' : 'OFF (Live Site)'}
            </span>
          </label>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-3">
            <div>
              <label
                htmlFor="maint-heading"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Visitor Heading
              </label>
              <input
                id="maint-heading"
                type="text"
                value={maintenanceHeading}
                onChange={(e) => onUpdateMaintenance({ maintenanceHeading: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="maint-message"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Visitor Notice
              </label>
              <textarea
                id="maint-message"
                rows={3}
                value={maintenanceMessage}
                onChange={(e) => onUpdateMaintenance({ maintenanceMessage: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
            </div>
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Administrators (<code className="font-mono">manage_options</code>),{' '}
                <code className="font-mono">wp-admin</code>, and AJAX endpoints automatically bypass
                the 503 screen so you are never locked out.
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-md p-5 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>{maintenanceEnabled ? 'HTTP/1.1 503 Service Unavailable' : 'Preview (Currently OFF)'}</span>
              <span>Retry-After: 600</span>
            </div>
            <div className="pt-2 border-t border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {maintenanceHeading || 'Scheduled Maintenance in Progress'}
              </h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {maintenanceMessage ||
                  'We are updating plugins and performing routine site maintenance. Please check back in a few minutes.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Read-Safe Database Table Viewer */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#2271B1]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                WordPress Database Table Viewer ($wpdb)
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                {DATABASE_TABLES_SAMPLE.length} tables · {(totalDbKb / 1024).toFixed(1)} MB total ·
                SHOW TABLES allowlist + $wpdb-&gt;prepare()
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export {selectedTable.name} CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200">
          {/* Table List */}
          <div className="xl:col-span-5 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Table</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rows</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {DATABASE_TABLES_SAMPLE.map((table) => {
                  const active = table.name === selectedTable.name;
                  return (
                    <tr
                      key={table.name}
                      className={active ? 'bg-[#2271B1]/10' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedTableName(table.name)}
                          aria-label={`Inspect table ${table.name}`}
                          className={`font-mono text-left ${
                            active
                              ? 'font-semibold text-[#135E96]'
                              : 'text-slate-800 hover:text-[#2271B1]'
                          }`}
                        >
                          {table.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {table.rows.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {table.sizeKb >= 1024
                          ? `${(table.sizeKb / 1024).toFixed(1)} MB`
                          : `${table.sizeKb} KB`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Selected Table Row Preview */}
          <div className="xl:col-span-7 overflow-x-auto">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-slate-900">
                SELECT * FROM `{selectedTable.name}` LIMIT 50
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {selectedTable.engine} · {selectedTable.sampleRows.length} sample rows
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  {selectedTable.columns.map((col) => (
                    <th key={col} className="py-2 px-3 font-mono font-semibold whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {selectedTable.sampleRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {selectedTable.columns.map((col) => (
                      <td
                        key={col}
                        className="py-2 px-3 font-mono text-[11px] text-slate-700 max-w-[220px] truncate"
                        title={String(row[col] ?? '')}
                      >
                        {String(row[col] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

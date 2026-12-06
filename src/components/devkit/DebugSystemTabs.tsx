import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Play,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  INITIAL_CRON_EVENTS,
  INITIAL_DEBUG_LOG_ENTRIES,
  SYSTEM_INFO_METRICS,
  SYSTEM_PHP_EXTENSIONS,
  type CronEventItem,
  type DebugLogEntry,
} from '../../data/devkitDemoData';
import {
  formatDiagnosticReport,
  generateWpConfigDebugSnippet,
  type DebugFlagsState,
} from '../../utils/devkitPhpModules';
import { downloadSingleTextFile } from '../../utils/editorSafeguards';

interface DebugLogTabProps {
  onNotify: (message: string) => void;
}

type SeverityFilter = 'All' | DebugLogEntry['severity'];

export function DebugLogTab({ onNotify }: DebugLogTabProps) {
  const [flags, setFlags] = useState<DebugFlagsState>({
    wpDebug: true,
    wpDebugLog: true,
    wpDebugDisplay: false,
    scriptDebug: false,
  });
  const [entries, setEntries] = useState<DebugLogEntry[]>(INITIAL_DEBUG_LOG_ENTRIES);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const snippet = useMemo(() => generateWpConfigDebugSnippet(flags), [flags]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (severityFilter !== 'All' && entry.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.file.toLowerCase().includes(q) ||
        entry.severity.toLowerCase().includes(q)
      );
    });
  }, [entries, severityFilter, searchQuery]);

  const toggleFlag = (key: keyof DebugFlagsState, label: string) => {
    setFlags((prev) => {
      const nextValue = !prev[key];
      onNotify(`${label} set to ${nextValue ? 'true' : 'false'} (wp-config.php backup recorded before write).`);
      return { ...prev, [key]: nextValue };
    });
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadLog = () => {
    const text = entries
      .map((e) => `[${e.timestamp}] PHP ${e.severity}: ${e.message} in ${e.file} on line ${e.line}`)
      .join('\n');
    downloadSingleTextFile(text || '# debug.log is empty\n', 'debug.log');
    onNotify('Downloaded wp-content/debug.log snapshot.');
  };

  const handleConfirmClear = () => {
    setEntries([]);
    setConfirmClear(false);
    onNotify('Cleared wp-content/debug.log.');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: wp-config.php Debug Constant Toggles */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              wp-config.php Debug Constants
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated PHP creates a timestamped <code className="font-mono">wp-config-backup-*.bak</code> before toggling constants.
            </p>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: 'wpDebug',
                  label: 'WP_DEBUG',
                  help: 'Enable WordPress debug mode for PHP notices and warnings.',
                },
                {
                  key: 'wpDebugLog',
                  label: 'WP_DEBUG_LOG',
                  help: 'Write errors to wp-content/debug.log instead of losing them.',
                },
                {
                  key: 'wpDebugDisplay',
                  label: 'WP_DEBUG_DISPLAY',
                  help: 'Keep false on staging/production so visitors never see stack traces.',
                },
                {
                  key: 'scriptDebug',
                  label: 'SCRIPT_DEBUG',
                  help: 'Load unminified core CSS and JavaScript for troubleshooting.',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-100/70"
              >
                <span className="min-w-0">
                  <span className="block font-mono text-xs font-semibold text-slate-900">
                    {item.label}
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">{item.help}</span>
                </span>
                <input
                  type="checkbox"
                  checked={flags[item.key]}
                  onChange={() => toggleFlag(item.key, item.label)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1] shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Generated wp-config.php block
              </span>
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
              >
                {copiedSnippet ? (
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
            <pre className="p-3 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed rounded-md overflow-x-auto">
              {snippet}
            </pre>
          </div>
        </section>

        {/* Right: debug.log Viewer */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                wp-content/debug.log Viewer
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                Showing {filteredEntries.length} of {entries.length} log entries
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadLog}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Log
              </button>
              {entries.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setEntries(INITIAL_DEBUG_LOG_ENTRIES);
                    onNotify('Reloaded sample debug.log entries.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reload Sample Log
                </button>
              ) : confirmClear ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleConfirmClear}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-300 hover:bg-red-50 rounded-md whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Log
                </button>
              )}
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Filter log severity" className="flex flex-wrap items-center gap-1">
              {(['All', 'Fatal', 'Warning', 'Deprecated', 'Notice'] as const).map((level) => {
                const active = severityFilter === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSeverityFilter(level)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      active
                        ? 'bg-[#2271B1] text-white'
                        : 'text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <label htmlFor="debug-log-search" className="sr-only">
                Search debug log entries
              </label>
              <Search
                className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="debug-log-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter path or message..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-[#2271B1] focus:outline-none"
              />
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              {entries.length === 0
                ? 'debug.log is currently empty.'
                : 'No log entries match the active severity and search filters.'}
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 max-h-[420px] overflow-y-auto">
              {filteredEntries.map((entry) => {
                const severityColor =
                  entry.severity === 'Fatal'
                    ? 'text-red-700'
                    : entry.severity === 'Warning'
                      ? 'text-amber-700'
                      : entry.severity === 'Deprecated'
                        ? 'text-violet-700'
                        : 'text-slate-600';
                return (
                  <li key={entry.id} className="px-5 py-3.5 space-y-1 hover:bg-slate-50/70">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className={`font-semibold uppercase ${severityColor}`}>
                        {entry.severity}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 tabular-nums">{entry.timestamp}</span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 truncate">
                        {entry.file}:{entry.line}
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 leading-relaxed font-mono">
                      {entry.message}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

interface SystemInfoCronTabProps {
  onNotify: (message: string) => void;
}

export function SystemInfoCronTab({ onNotify }: SystemInfoCronTabProps) {
  const [cronEvents, setCronEvents] = useState<CronEventItem[]>(INITIAL_CRON_EVENTS);
  const [copiedReport, setCopiedReport] = useState(false);

  const handleCopyReport = async () => {
    const report = formatDiagnosticReport([
      ...SYSTEM_INFO_METRICS.map((m) => ({ label: m.label, value: m.value })),
      ...SYSTEM_PHP_EXTENSIONS.map((ext) => ({
        label: `PHP Extension ${ext.name}`,
        value: ext.loaded ? 'Loaded' : 'Missing',
      })),
    ]);
    try {
      await navigator.clipboard.writeText(report);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
      onNotify('Copied WordPress & PHP diagnostic report to clipboard.');
    } catch {
      onNotify('Diagnostic report prepared (clipboard unavailable in this context).');
    }
  };

  const handleRunCronHook = (hook: string) => {
    const timestamp = new Date().toTimeString().slice(0, 8);
    setCronEvents((prev) =>
      prev.map((event) =>
        event.hook === hook ? { ...event, lastManualRun: `Ran at ${timestamp}` } : event
      )
    );
    onNotify(`Triggered WP-Cron hook "${hook}" immediately.`);
  };

  return (
    <div className="space-y-6">
      {/* Top Diagnostic Strip */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              WordPress Environment, Memory &amp; Upload Limits
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Snapshot of server versions, PHP memory ceilings, and required ZIP/cURL extensions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyReport()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
          >
            {copiedReport ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied Report
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Diagnostic Report
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {SYSTEM_INFO_METRICS.slice(0, 5).map((metric) => (
            <div key={metric.label} className="p-4">
              <div className="text-[11px] font-medium text-slate-500">{metric.label}</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {metric.value}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {SYSTEM_INFO_METRICS.slice(5).map((metric) => (
            <div key={metric.label} className="p-4">
              <div className="text-[11px] font-medium text-slate-500">{metric.label}</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {metric.value}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <span className="font-semibold text-slate-700">PHP Extensions:</span>
          {SYSTEM_PHP_EXTENSIONS.map((ext) => (
            <span key={ext.name} className="inline-flex items-center gap-1.5 text-slate-700">
              {ext.loaded ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
              )}
              <span className="font-mono">{ext.name}</span>
            </span>
          ))}
        </div>
      </section>

      {/* WP-Cron Scheduled Events Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">WP-Cron Scheduled Events</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect queued WordPress cron hooks and trigger individual jobs manually without waiting for page traffic.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {cronEvents.length} hooks
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-5 font-semibold">Hook Name</th>
                <th className="py-2.5 px-4 font-semibold">Schedule</th>
                <th className="py-2.5 px-4 font-semibold">Next Scheduled Run</th>
                <th className="py-2.5 px-4 font-semibold">Callback</th>
                <th className="py-2.5 px-5 font-semibold text-right">Manual Trigger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {cronEvents.map((event) => (
                <tr key={event.hook} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5 font-mono font-medium text-slate-900">
                    <div>{event.hook}</div>
                    {event.lastManualRun && (
                      <div className="text-[11px] font-sans text-emerald-700 mt-0.5">
                        {event.lastManualRun}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">{event.schedule}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {event.nextRun}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500">{event.callback}</td>
                  <td className="py-3 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => handleRunCronHook(event.hook)}
                      aria-label={`Run ${event.hook} now`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#2271B1] bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      Run Now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

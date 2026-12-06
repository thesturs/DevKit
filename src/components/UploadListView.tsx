import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Loader2, Plus, Upload } from 'lucide-react';
import { STARTER_STACKS } from '../data/catalog';
import { resolveWpOrgSlugs } from '../services/wpOrgClient';
import type { ParsedListResult, WpItemType, WpPluginInfo } from '../types/plugin';
import {
  buildCustomZipPluginInfo,
  formatActiveInstalls,
  parsePluginList,
} from '../utils/pluginListParser';

interface UploadListViewProps {
  existingKeys: Set<string>;
  defaultActivate: boolean;
  onAddPlugins: (
    plugins: Array<{ info: WpPluginInfo; activate?: boolean }>,
    source: 'upload' | 'preset'
  ) => void;
  onNotify: (message: string) => void;
}

const SAMPLE_TXT = `# Client launch plugins & themes (slugs, theme:<slug>, WP.org URLs, and HTTPS .zip URLs)
wordpress-seo
https://wordpress.org/plugins/contact-form-7/
theme:astra,active
https://wordpress.org/themes/kadence/
woocommerce,inactive
https://releases.acme.dev/plugins/acme-agency-blocks-1.4.zip,active`;

const SAMPLE_CSV = `slug,name,type,activate,zip_url
updraftplus,"UpdraftPlus Backup",plugin,true,
wp-mail-smtp,"WP Mail SMTP",plugin,true,
generatepress,"GeneratePress Theme",theme,true,
acme-pro,"Acme Pro Utilities",plugin,false,https://releases.acme.dev/plugins/acme-pro-2.1.zip`;

const SAMPLE_JSON = JSON.stringify(
  {
    plugins: [
      { slug: 'query-monitor', activate: true },
      { slug: 'safe-svg', activate: true },
      { zipUrl: 'https://releases.acme.dev/plugins/client-branding.zip', activate: true },
    ],
    themes: [{ slug: 'blocksy', activate: true }],
  },
  null,
  2
);

export function UploadListView({
  existingKeys,
  defaultActivate,
  onAddPlugins,
  onNotify,
}: UploadListViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [defaultItemType, setDefaultItemType] = useState<WpItemType>('plugin');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<ParsedListResult | null>(null);
  const [resolvedMap, setResolvedMap] = useState<Record<string, WpPluginInfo>>({});
  const [isResolving, setIsResolving] = useState(false);
  const [loadingStackId, setLoadingStackId] = useState<string | null>(null);

  const readUploadedFile = (file: File) => {
    setErrorMessage(null);
    if (file.size > 262_144) {
      setErrorMessage('File is larger than 256 KB. Upload a smaller list.');
      return;
    }

    const ext = file.name.toLowerCase().split('.').pop();
    if (!ext || !['txt', 'csv', 'json'].includes(ext)) {
      setErrorMessage('Unsupported file type. Please upload a .txt, .csv, or .json file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setFileName(file.name);
      setRawText(content);
      void runValidation(content, file.name, defaultItemType);
    };
    reader.onerror = () => {
      setErrorMessage('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) readUploadedFile(file);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) readUploadedFile(file);
  };

  const runValidation = async (
    textOverride?: string,
    nameOverride?: string,
    typeOverride?: WpItemType
  ) => {
    const content = textOverride ?? rawText;
    const activeName = nameOverride ?? fileName;
    const activeType = typeOverride ?? defaultItemType;
    setErrorMessage(null);

    if (!content.trim()) {
      setParsedResult(null);
      setErrorMessage('Upload a list file or paste at least one plugin/theme slug, WP.org URL, or HTTPS .zip URL.');
      return;
    }

    const parsed = parsePluginList(content, activeName, activeType);
    setParsedResult(parsed);

    if (parsed.entries.length === 0) {
      setResolvedMap({});
      return;
    }

    const initialMap: Record<string, WpPluginInfo> = {};
    const pluginSlugs: string[] = [];
    const themeSlugs: string[] = [];

    for (const entry of parsed.entries) {
      const kind: WpItemType = entry.itemType ?? 'plugin';
      const key = `${kind}:${entry.slug}`;
      if (entry.packageType === 'custom-zip' && entry.customZipUrl) {
        initialMap[key] = buildCustomZipPluginInfo(entry.slug, entry.customZipUrl, kind);
      } else if (kind === 'theme') {
        themeSlugs.push(entry.slug);
      } else {
        pluginSlugs.push(entry.slug);
      }
    }

    if (pluginSlugs.length === 0 && themeSlugs.length === 0) {
      setResolvedMap(initialMap);
      return;
    }

    setIsResolving(true);
    try {
      const [resolvedPlugins, resolvedThemes] = await Promise.all([
        pluginSlugs.length > 0 ? resolveWpOrgSlugs(pluginSlugs, 'plugin') : Promise.resolve([]),
        themeSlugs.length > 0 ? resolveWpOrgSlugs(themeSlugs, 'theme') : Promise.resolve([]),
      ]);
      for (const info of resolvedPlugins) {
        initialMap[`plugin:${info.slug}`] = { ...info, itemType: 'plugin' };
      }
      for (const info of resolvedThemes) {
        initialMap[`theme:${info.slug}`] = { ...info, itemType: 'theme' };
      }
      setResolvedMap(initialMap);
    } catch (err) {
      setResolvedMap(initialMap);
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not verify slugs against WordPress.org.'
      );
    } finally {
      setIsResolving(false);
    }
  };

  const handleCommitParsed = () => {
    if (!parsedResult || parsedResult.entries.length === 0) return;

    const toAdd = parsedResult.entries.map((entry) => {
      const kind: WpItemType = entry.itemType ?? 'plugin';
      const key = `${kind}:${entry.slug}`;
      if (entry.packageType === 'custom-zip' && entry.customZipUrl) {
        return {
          info: resolvedMap[key] ?? buildCustomZipPluginInfo(entry.slug, entry.customZipUrl, kind),
          activate: entry.activate ?? (kind === 'plugin' ? defaultActivate : false),
        };
      }

      const fallbackInfo: WpPluginInfo = {
        slug: entry.slug,
        itemType: kind,
        name: entry.slug
          .split('-')
          .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ''))
          .join(' '),
        version: 'latest',
        author: 'WordPress.org Directory',
        shortDescription: `WordPress.org ${kind} queued by slug.`,
        activeInstalls: 0,
        rating: 0,
        numRatings: 0,
        testedUpTo: '6.7',
        requiresPhp: '7.4',
        lastUpdated: 'Recent',
        wpOrgUrl:
          kind === 'theme'
            ? `https://wordpress.org/themes/${entry.slug}/`
            : `https://wordpress.org/plugins/${entry.slug}/`,
        downloadLink:
          kind === 'theme'
            ? `https://downloads.wordpress.org/theme/${entry.slug}.latest-stable.zip`
            : `https://downloads.wordpress.org/plugin/${entry.slug}.latest-stable.zip`,
        verifiedOnWpOrg: false,
        packageType: 'wporg',
      };
      return {
        info: resolvedMap[key] ?? fallbackInfo,
        activate: entry.activate ?? (kind === 'plugin' ? defaultActivate : false),
      };
    });

    onAddPlugins(toAdd, 'upload');
    onNotify(`Added ${toAdd.length} parsed package${toAdd.length === 1 ? '' : 's'} to the install queue.`);
  };

  const handleLoadStarterStack = async (
    stackId: string,
    slugs: string[],
    themeSlugs: string[] | undefined,
    stackName: string
  ) => {
    setLoadingStackId(stackId);
    setErrorMessage(null);
    try {
      const [resolvedPlugins, resolvedThemes] = await Promise.all([
        resolveWpOrgSlugs(slugs, 'plugin'),
        themeSlugs && themeSlugs.length > 0
          ? resolveWpOrgSlugs(themeSlugs, 'theme')
          : Promise.resolve([]),
      ]);
      const combined = [
        ...resolvedPlugins.map((info) => ({ info: { ...info, itemType: 'plugin' as const }, activate: defaultActivate })),
        ...resolvedThemes.map((info, idx) => ({
          info: { ...info, itemType: 'theme' as const },
          activate: idx === 0,
        })),
      ];
      onAddPlugins(combined, 'preset');
      onNotify(`Added "${stackName}" (${combined.length} packages) to the queue.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load starter stack.');
    } finally {
      setLoadingStackId(null);
    }
  };

  const loadSample = (text: string, sampleName: string) => {
    setFileName(sampleName);
    setRawText(text);
    setErrorMessage(null);
    void runValidation(text, sampleName, defaultItemType);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Upload or Paste a Plugins &amp; Themes List
        </h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Import plugin or theme slugs, <code className="font-mono text-xs">theme:&lt;slug&gt;</code> entries, WordPress.org links, or direct HTTPS .zip URLs from TXT, CSV, or JSON files.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <span className="text-xs font-semibold text-slate-700">
              Default Package Type for Plain Slugs
            </span>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
              {(['plugin', 'theme'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setDefaultItemType(kind)}
                  className={`px-3 py-1 text-xs font-semibold rounded capitalize transition-colors ${
                    defaultItemType === kind
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {kind === 'plugin' ? 'Plugins' : 'Themes'}
                </button>
              ))}
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border border-dashed rounded-lg p-5 text-center transition-colors ${
              isDragging
                ? 'border-[#2271B1] bg-[#2271B1]/5'
                : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,.json"
              onChange={handleFileChange}
              className="sr-only"
              id="plugin-list-file-input"
            />
            <Upload className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
            <p className="mt-1.5 text-xs font-medium text-slate-900">
              Drop a .txt, .csv, or .json list here, or choose a file
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Choose File
              </button>
              {fileName && (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-600">
                  <FileText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {fileName}
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label htmlFor="plugin-list-textarea" className="text-xs font-semibold text-slate-900">
                Slugs, theme:&lt;slug&gt;, WordPress.org URLs, HTTPS .zip URLs, CSV, or JSON
              </label>
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-400">Load sample:</span>
                <button
                  type="button"
                  onClick={() => loadSample(SAMPLE_TXT, 'client-launch.txt')}
                  className="text-[#2271B1] hover:underline font-medium"
                >
                  TXT
                </button>
                <button
                  type="button"
                  onClick={() => loadSample(SAMPLE_CSV, 'agency-stack.csv')}
                  className="text-[#2271B1] hover:underline font-medium"
                >
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => loadSample(SAMPLE_JSON, 'dev-manifest.json')}
                  className="text-[#2271B1] hover:underline font-medium"
                >
                  JSON
                </button>
              </div>
            </div>
            <textarea
              id="plugin-list-textarea"
              rows={7}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setErrorMessage(null);
              }}
              placeholder={
                'wordpress-seo\ntheme:astra\nhttps://wordpress.org/themes/kadence/\nhttps://releases.acme.dev/plugins/custom-blocks.zip,active'
              }
              className="w-full p-3 font-mono text-xs leading-relaxed text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setRawText('');
                setFileName('');
                setParsedResult(null);
                setResolvedMap({});
                setErrorMessage(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Clear Input
            </button>
            <button
              type="button"
              onClick={() => void runValidation()}
              disabled={isResolving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md whitespace-nowrap"
            >
              {isResolving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Validating...
                </>
              ) : (
                'Validate & Preview List'
              )}
            </button>
          </div>
        </section>

        <section className="xl:col-span-5 space-y-4">
          {parsedResult && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Parsed Preview</h2>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {parsedResult.detectedFormat.toUpperCase()} · {parsedResult.entries.length} valid ·{' '}
                    {parsedResult.duplicates.length} duplicate · {parsedResult.invalidLines.length} invalid
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCommitParsed}
                  disabled={parsedResult.entries.length === 0 || isResolving}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add {parsedResult.entries.length}
                </button>
              </div>

              {parsedResult.invalidLines.length > 0 && (
                <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 space-y-1">
                  <div className="font-semibold">
                    {parsedResult.invalidLines.length} line{parsedResult.invalidLines.length === 1 ? '' : 's'} skipped:
                  </div>
                  {parsedResult.invalidLines.slice(0, 4).map((inv) => (
                    <div key={`${inv.lineNumber}-${inv.rawLine}`} className="font-mono text-[11px]">
                      Line {inv.lineNumber}: &ldquo;{inv.rawLine}&rdquo; — {inv.reason}
                    </div>
                  ))}
                </div>
              )}

              {isResolving ? (
                <div className="p-4 space-y-2.5">
                  {parsedResult.entries.map((entry) => (
                    <div
                      key={`${entry.itemType ?? 'plugin'}:${entry.slug}`}
                      className="h-10 rounded bg-slate-100 animate-pulse"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 max-h-80 overflow-y-auto">
                  {parsedResult.entries.map((entry) => {
                    const kind = entry.itemType ?? 'plugin';
                    const key = `${kind}:${entry.slug}`;
                    const info = resolvedMap[key];
                    const alreadyInQueue = existingKeys.has(key);
                    const willActivate = entry.activate ?? (kind === 'plugin' ? defaultActivate : false);
                    return (
                      <li key={key} className="px-4 py-2.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {info?.name ?? entry.slug}
                            </span>
                            {info?.verifiedOnWpOrg && (
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-emerald-600 shrink-0"
                                aria-label="Verified on WordPress.org"
                              />
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                            {kind === 'theme' ? 'Theme' : 'Plugin'} · {entry.slug}
                            {entry.packageType === 'custom-zip'
                              ? ` · Direct ZIP`
                              : info
                                ? ` · v${info.version} · ${formatActiveInstalls(info.activeInstalls)}`
                                : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0 text-[11px] text-slate-500">
                          <div>{willActivate ? 'Activate' : 'Install only'}</div>
                          {alreadyInQueue && <div className="text-[#2271B1]">In queue</div>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Curated Starter Stacks</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Queue a tested plugin + theme bundle in one click.
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {STARTER_STACKS.map((stack) => {
                const isLoading = loadingStackId === stack.id;
                const totalCount = stack.slugs.length + (stack.themeSlugs?.length ?? 0);
                return (
                  <div
                    key={stack.id}
                    className="p-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">{stack.name}</div>
                      <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                        {stack.description}
                      </p>
                      <div className="mt-1 font-mono text-[11px] text-slate-500 truncate">
                        {stack.slugs.join(' · ')}
                        {stack.themeSlugs && stack.themeSlugs.length > 0
                          ? ` · theme:${stack.themeSlugs.join(', ')}`
                          : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        void handleLoadStarterStack(stack.id, stack.slugs, stack.themeSlugs, stack.name)
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-[#2271B1] bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {isLoading ? 'Loading...' : `Add ${totalCount}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

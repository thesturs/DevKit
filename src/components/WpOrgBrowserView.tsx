import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Heart,
  Loader2,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { QUICK_FAVORITES_USERS } from '../data/catalog';
import {
  fetchWpOrgFavorites,
  searchWpOrgPlugins,
  searchWpOrgThemes,
  type WpOrgQueryResponse,
} from '../services/wpOrgClient';
import type { InstalledStatusMap, WpItemType, WpPluginInfo } from '../types/plugin';
import {
  formatActiveInstalls,
  formatRatingOutOfFive,
  isValidWpUsername,
} from '../utils/pluginListParser';

interface WpOrgBrowserViewProps {
  existingKeys: Set<string>;
  installedStatusMap: InstalledStatusMap;
  defaultActivate: boolean;
  defaultUsername: string;
  onAddPlugins: (
    plugins: Array<{ info: WpPluginInfo; activate?: boolean }>,
    source: 'favorites' | 'search'
  ) => void;
  onNotify: (message: string) => void;
}

type BrowserMode = 'search' | 'favorites';
type FavoritesTypeFilter = 'all' | 'plugin' | 'theme';

export function WpOrgBrowserView({
  existingKeys,
  installedStatusMap,
  defaultActivate,
  defaultUsername,
  onAddPlugins,
  onNotify,
}: WpOrgBrowserViewProps) {
  const [mode, setMode] = useState<BrowserMode>('search');
  const [directoryType, setDirectoryType] = useState<WpItemType>('plugin');
  const [favoritesFilter, setFavoritesFilter] = useState<FavoritesTypeFilter>('all');
  const [username, setUsername] = useState(defaultUsername);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<WpOrgQueryResponse | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const requestIdRef = useRef(0);

  const runFavoritesFetch = async (targetUser: string) => {
    const cleaned = targetUser.trim();
    setErrorMessage(null);

    if (!cleaned) {
      setErrorMessage('Enter your WordPress.org username to fetch your plugin and theme favorites.');
      return;
    }
    if (!isValidWpUsername(cleaned)) {
      setErrorMessage(
        'WordPress.org usernames may only include letters, numbers, dots, hyphens, and underscores.'
      );
      return;
    }

    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setSelectedKeys(new Set());
    setFavoritesFilter('all');
    try {
      const data = await fetchWpOrgFavorites(cleaned, 1);
      if (reqId !== requestIdRef.current) return;
      setResult(data);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setResult(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to fetch WordPress.org favorites.'
      );
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const runDirectorySearch = async (
    query: string,
    browsePopular = false,
    kindOverride?: WpItemType
  ) => {
    const cleaned = query.trim();
    const targetKind = kindOverride ?? directoryType;
    setErrorMessage(null);

    if (!browsePopular && !cleaned) {
      setErrorMessage(`Enter a keyword to search WordPress.org ${targetKind}s.`);
      return;
    }

    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setSelectedKeys(new Set());
    try {
      const data =
        targetKind === 'theme'
          ? await searchWpOrgThemes(cleaned, 1, browsePopular)
          : await searchWpOrgPlugins(cleaned, 1, browsePopular);
      if (reqId !== requestIdRef.current) return;
      setResult(data);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setResult(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to search the WordPress.org directory.'
      );
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    void runDirectorySearch('', true, 'plugin');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFavoritesSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runFavoritesFetch(username);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runDirectorySearch(searchQuery, false);
  };

  const itemKey = (item: WpPluginInfo) => `${item.itemType ?? 'plugin'}:${item.slug}`;

  const favoriteCounts = useMemo(() => {
    if (!result) return { all: 0, plugin: 0, theme: 0 };
    const plugin = result.plugins.filter((p) => (p.itemType ?? 'plugin') === 'plugin').length;
    const theme = result.plugins.filter((p) => p.itemType === 'theme').length;
    return { all: result.plugins.length, plugin, theme };
  }, [result]);

  const visiblePackages = useMemo(() => {
    if (!result) return [];
    if (mode !== 'favorites' || favoritesFilter === 'all') {
      return result.plugins;
    }
    return result.plugins.filter((pkg) => (pkg.itemType ?? 'plugin') === favoritesFilter);
  }, [result, mode, favoritesFilter]);

  const selectableNewPackages = useMemo(
    () =>
      visiblePackages.filter((pkg) => {
        const key = itemKey(pkg);
        return !installedStatusMap[key] && !existingKeys.has(key);
      }),
    [visiblePackages, installedStatusMap, existingKeys]
  );

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (!result) return;
    const skippedInstalledCount = visiblePackages.filter((pkg) =>
      Boolean(installedStatusMap[itemKey(pkg)])
    ).length;
    const nextKeys = new Set(selectableNewPackages.map(itemKey));
    setSelectedKeys(nextKeys);
    if (skippedInstalledCount > 0) {
      onNotify(
        nextKeys.size > 0
          ? `Selected ${nextKeys.size} new package${nextKeys.size === 1 ? '' : 's'} (skipped ${skippedInstalledCount} already installed/active).`
          : `All ${skippedInstalledCount} visible package${skippedInstalledCount === 1 ? ' is' : 's are'} already installed or active. Use individual checkboxes to re-queue.`
      );
    }
  };

  const handleAddSelected = () => {
    if (!result || selectedKeys.size === 0) return;
    const picked = result.plugins
      .filter((pkg) => selectedKeys.has(itemKey(pkg)))
      .map((info) => ({
        info,
        activate: (info.itemType ?? 'plugin') === 'plugin' ? defaultActivate : false,
      }));
    onAddPlugins(picked, mode);
    onNotify(`Added ${picked.length} package${picked.length === 1 ? '' : 's'} to your install queue.`);
    setSelectedKeys(new Set());
  };

  const handleAddSingle = (pkg: WpPluginInfo) => {
    const kind = pkg.itemType ?? 'plugin';
    onAddPlugins([{ info: pkg, activate: kind === 'plugin' ? defaultActivate : false }], mode);
    const isInstalled = Boolean(installedStatusMap[itemKey(pkg)]);
    onNotify(
      isInstalled
        ? `Re-queued "${pkg.name}" (${kind}) for reinstall / overwrite.`
        : `Added "${pkg.name}" (${kind}) to your install queue.`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            WordPress.org Directory &amp; Favorites
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Search official WordPress.org plugins and themes or pull your combined plugin &amp; theme profile favorites directly into the install queue.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="WordPress.org lookup mode"
          className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'search'}
            onClick={() => {
              setMode('search');
              setErrorMessage(null);
              if (result?.username) {
                void runDirectorySearch(searchQuery, searchQuery.trim().length === 0, directoryType);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              mode === 'search' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            Directory Search
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'favorites'}
            onClick={() => {
              setMode('favorites');
              setErrorMessage(null);
              setSelectedKeys(new Set());
              if (!result?.username) {
                setResult(null);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              mode === 'favorites'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            Profile Favorites
          </button>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-4">
        {mode === 'favorites' ? (
          <form onSubmit={handleFavoritesSubmit} className="space-y-3" noValidate>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="wporg-username-input" className="block text-xs font-semibold text-slate-900">
                WordPress.org Username (Loads Plugin &amp; Theme Favorites)
              </label>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="wporg-username-input"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="e.g. poena, matt, joostdevalk, or your WordPress.org handle"
                className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md whitespace-nowrap shrink-0"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Fetching...
                  </>
                ) : (
                  'Load Favorites'
                )}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>Quick profiles:</span>
              {QUICK_FAVORITES_USERS.map((item) => (
                <button
                  key={item.username}
                  type="button"
                  onClick={() => {
                    setUsername(item.username);
                    void runFavoritesFetch(item.username);
                  }}
                  className="font-mono text-[#2271B1] hover:underline"
                >
                  @{item.label}
                </button>
              ))}
            </div>
          </form>
        ) : (
          <form onSubmit={handleSearchSubmit} className="space-y-3" noValidate>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="wporg-search-input" className="text-xs font-semibold text-slate-900">
                Search Official WordPress.org {directoryType === 'theme' ? 'Themes' : 'Plugins'}
              </label>
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                {(['plugin', 'theme'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      setDirectoryType(kind);
                      setErrorMessage(null);
                      void runDirectorySearch(searchQuery, searchQuery.trim().length === 0, kind);
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                      directoryType === kind
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {kind === 'plugin' ? 'Plugins' : 'Themes'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="wporg-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder={
                  directoryType === 'theme'
                    ? 'Search WordPress.org themes (e.g. astra, kadence, blocksy, generatepress)'
                    : 'Search WordPress.org plugins (e.g. seo, forms, woocommerce, cache)'
                }
                className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded-md whitespace-nowrap"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Searching...
                    </>
                  ) : directoryType === 'theme' ? (
                    'Search Themes'
                  ) : (
                    'Search Plugins'
                  )}
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setSearchQuery('');
                    void runDirectorySearch('', true, directoryType);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Popular {directoryType === 'theme' ? 'Themes' : 'Plugins'}
                </button>
              </div>
            </div>
          </form>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-md border border-slate-200 bg-slate-50 animate-pulse"
                aria-hidden="true"
              />
            ))}
          </div>
        ) : !result ? (
          <div className="px-6 py-12 text-center">
            <h2 className="text-sm font-semibold text-slate-900">
              {mode === 'favorites'
                ? 'Load your WordPress.org Plugin & Theme Favorites'
                : `Search official WordPress.org ${directoryType === 'theme' ? 'themes' : 'plugins'}`}
            </h2>
            <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
              {mode === 'favorites'
                ? 'Enter your WordPress.org username above to load both your favorited plugins and favorited themes together.'
                : 'Switch between Plugins and Themes above, search by keyword, or click Popular to queue multiple packages in one batch.'}
            </p>
          </div>
        ) : result.plugins.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <h2 className="text-sm font-semibold text-slate-900">
              {result.username
                ? `No plugin or theme favorites found for @${result.username}`
                : 'No matching packages found'}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {result.username
                ? 'Verify the WordPress.org username or favorite plugins and themes on WordPress.org first.'
                : 'Try a broader keyword or browse popular packages.'}
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-3">
                {mode === 'favorites' && (
                  <div
                    role="group"
                    aria-label="Filter favorites by package type"
                    className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md"
                  >
                    {(
                      [
                        { id: 'all', label: `All (${favoriteCounts.all})` },
                        { id: 'plugin', label: `Plugins (${favoriteCounts.plugin})` },
                        { id: 'theme', label: `Themes (${favoriteCounts.theme})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFavoritesFilter(tab.id)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors tabular-nums whitespace-nowrap ${
                          favoritesFilter === tab.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="text-xs text-slate-600 tabular-nums">
                  {mode === 'favorites' && result.username ? (
                    <>
                      <strong className="text-slate-900">@{result.username}</strong>
                      {' · '}
                      <span>
                        {favoriteCounts.plugin}{' '}
                        {favoriteCounts.plugin === 1 ? 'plugin' : 'plugins'}
                      </span>
                      {' · '}
                      <span>
                        {favoriteCounts.theme} {favoriteCounts.theme === 1 ? 'theme' : 'themes'}
                      </span>
                      {result.source === 'offline-fallback'
                        ? ' · Cached preview'
                        : ' · Live WordPress.org API'}
                    </>
                  ) : (
                    <>
                      Showing <strong className="text-slate-900">{visiblePackages.length}</strong> of{' '}
                      <strong className="text-slate-900">{result.totalResults}</strong>
                      {result.query ? ` for "${result.query}"` : ''}
                      {result.source === 'offline-fallback'
                        ? ' · Cached preview data'
                        : ' · Live WordPress.org API'}
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 whitespace-nowrap tabular-nums"
                >
                  {selectableNewPackages.length < visiblePackages.length
                    ? `Select All New (${selectableNewPackages.length})`
                    : `Select All (${visiblePackages.length})`}
                </button>
                {selectedKeys.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set())}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  disabled={selectedKeys.size === 0}
                  onClick={handleAddSelected}
                  className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] disabled:bg-slate-300 rounded whitespace-nowrap tabular-nums"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Selected ({selectedKeys.size})
                </button>
              </div>
            </div>

            {visiblePackages.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <h2 className="text-sm font-semibold text-slate-900">
                  No favorited {favoritesFilter === 'theme' ? 'themes' : 'plugins'} for @
                  {result.username}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Switch back to All Favorites to view the rest of this profile&apos;s favorites.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-slate-200">
                {visiblePackages.map((pkg) => {
                  const key = itemKey(pkg);
                  const kind = pkg.itemType ?? 'plugin';
                  const isSelected = selectedKeys.has(key);
                  const isInQueue = existingKeys.has(key);
                  const siteState = installedStatusMap[key];

                  return (
                    <article
                      key={key}
                      className={`p-4 bg-white flex flex-col justify-between gap-3 transition-colors ${
                        isSelected ? 'bg-[#2271B1]/[0.03]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(key)}
                          aria-label={`Select ${pkg.name}`}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-[#2271B1] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                                {pkg.name}
                              </h3>
                              {siteState && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap tabular-nums ${
                                    siteState.status === 'active' || siteState.isParentTheme
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {siteState.status === 'active' || siteState.isParentTheme ? (
                                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <PackageCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  )}
                                  {siteState.status === 'active'
                                    ? 'Active'
                                    : siteState.isParentTheme
                                      ? 'Active Parent'
                                      : 'Installed'}
                                  {siteState.version ? ` v${siteState.version}` : ''}
                                </span>
                              )}
                            </div>
                            <a
                              href={pkg.wpOrgUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${pkg.name} on WordPress.org`}
                              className="text-slate-400 hover:text-slate-700 shrink-0 mt-0.5"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                            <span className="font-mono text-slate-700">
                              {kind === 'theme' ? 'Theme' : 'Plugin'}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono text-slate-600">{pkg.slug}</span>
                            <span aria-hidden="true"> · </span>
                            <span>v{pkg.version}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{formatActiveInstalls(pkg.activeInstalls)}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{formatRatingOutOfFive(pkg.rating)}</span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-2">
                            {pkg.shortDescription}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-6 pt-2 border-t border-slate-100 text-xs">
                        <span className="text-slate-500 truncate">By {pkg.author}</span>
                        <button
                          type="button"
                          onClick={() => handleAddSingle(pkg)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                            isInQueue
                              ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                              : siteState
                                ? 'text-slate-700 bg-slate-100 hover:bg-slate-200/80'
                                : 'text-[#2271B1] bg-slate-100 hover:bg-slate-200/80'
                          }`}
                        >
                          {isInQueue ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              In Queue
                            </>
                          ) : siteState ? (
                            <>
                              <RefreshCw className="h-3 w-3" aria-hidden="true" />
                              Re-queue
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Add
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

import type { WpItemType, WpPluginInfo } from '../types/plugin';

export interface WpOrgQueryResponse {
  source: 'live' | 'offline-fallback';
  page: number;
  totalPages: number;
  totalResults: number;
  plugins: WpPluginInfo[];
  pluginCount?: number;
  themeCount?: number;
  username?: string;
  query?: string;
}

export async function fetchWpOrgFavorites(
  username: string,
  page = 1
): Promise<WpOrgQueryResponse> {
  const params = new URLSearchParams({
    username: username.trim(),
    page: String(page),
  });
  const res = await fetch(`/api/wp-org/favorites?${params.toString()}`);
  const data = (await res.json()) as WpOrgQueryResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load WordPress.org favorites.');
  }
  const items = Array.isArray(data.plugins) ? data.plugins : [];
  const pluginCount =
    typeof data.pluginCount === 'number'
      ? data.pluginCount
      : items.filter((item) => (item.itemType ?? 'plugin') === 'plugin').length;
  const themeCount =
    typeof data.themeCount === 'number'
      ? data.themeCount
      : items.filter((item) => item.itemType === 'theme').length;
  return {
    ...data,
    plugins: items,
    pluginCount,
    themeCount,
  };
}

export async function searchWpOrgPlugins(
  query: string,
  page = 1,
  browsePopular = false
): Promise<WpOrgQueryResponse> {
  const params = new URLSearchParams({ page: String(page) });
  if (browsePopular) {
    params.set('browse', 'popular');
  } else {
    params.set('q', query.trim());
  }
  const res = await fetch(`/api/wp-org/search?${params.toString()}`);
  const data = (await res.json()) as WpOrgQueryResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to search the WordPress.org plugins directory.');
  }
  return data;
}

export async function searchWpOrgThemes(
  query: string,
  page = 1,
  browsePopular = false
): Promise<WpOrgQueryResponse> {
  const params = new URLSearchParams({ page: String(page) });
  if (browsePopular) {
    params.set('browse', 'popular');
  } else {
    params.set('q', query.trim());
  }
  const res = await fetch(`/api/wp-org/themes/search?${params.toString()}`);
  const data = (await res.json()) as Omit<WpOrgQueryResponse, 'plugins'> & {
    plugins?: WpPluginInfo[];
    themes?: WpPluginInfo[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to search the WordPress.org themes directory.');
  }
  const items = Array.isArray(data.themes)
    ? data.themes
    : Array.isArray(data.plugins)
      ? data.plugins
      : [];
  return {
    ...data,
    plugins: items.map((item) => ({ ...item, itemType: 'theme' as const })),
  };
}

export async function resolveWpOrgSlugs(
  slugs: string[],
  itemType: WpItemType = 'plugin'
): Promise<WpPluginInfo[]> {
  const res = await fetch('/api/wp-org/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slugs, itemType }),
  });
  const data = (await res.json()) as {
    plugins?: WpPluginInfo[];
    themes?: WpPluginInfo[];
    items?: WpPluginInfo[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to resolve package metadata.');
  }
  const resolved = Array.isArray(data.plugins)
    ? data.plugins
    : Array.isArray(data.themes)
      ? data.themes
      : Array.isArray(data.items)
        ? data.items
        : [];
  return resolved.map((item) => ({ ...item, itemType: item.itemType ?? itemType }));
}

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  FALLBACK_FAVORITES_BY_USER,
  FALLBACK_PLUGIN_CATALOG,
  FALLBACK_THEME_CATALOG,
  FALLBACK_THEME_FAVORITES_BY_USER,
} from './src/data/catalog.ts';
import type { WpItemType, WpPluginInfo } from './src/types/plugin.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WPORG_API_BASE = 'https://api.wordpress.org/plugins/info/1.2/';
const WPORG_THEMES_API_BASE = 'https://api.wordpress.org/themes/info/1.2/';
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{1,60}$/;
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,199}$/;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_match, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtmlToPlainText(value: unknown): string {
  if (typeof value !== 'string') return '';
  const withoutTags = value.replace(/<[^>]*>/g, ' ');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

function normalizeWpOrgPlugin(raw: Record<string, unknown>): WpPluginInfo | null {
  const rawSlug = typeof raw.slug === 'string' ? raw.slug.toLowerCase().trim() : '';
  if (!SLUG_REGEX.test(rawSlug)) {
    return null;
  }

  const name = stripHtmlToPlainText(raw.name) || rawSlug;
  const author = stripHtmlToPlainText(raw.author) || 'WordPress.org Contributor';
  const shortDescription =
    stripHtmlToPlainText(raw.short_description) ||
    stripHtmlToPlainText(
      typeof raw.sections === 'object' && raw.sections !== null
        ? (raw.sections as Record<string, unknown>).description
        : ''
    ).slice(0, 220) ||
    'WordPress plugin hosted in the official WordPress.org directory.';

  const activeInstalls =
    typeof raw.active_installs === 'number' && Number.isFinite(raw.active_installs)
      ? raw.active_installs
      : 0;
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? Math.max(0, Math.min(100, raw.rating))
      : 0;
  const numRatings =
    typeof raw.num_ratings === 'number' && Number.isFinite(raw.num_ratings) ? raw.num_ratings : 0;

  const rawUpdated = typeof raw.last_updated === 'string' ? raw.last_updated : '';
  const lastUpdated = rawUpdated.split(' ')[0] || 'Recent';

  return {
    slug: rawSlug,
    name,
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim() : '1.0',
    author,
    shortDescription,
    activeInstalls,
    rating,
    numRatings,
    testedUpTo: typeof raw.tested === 'string' && raw.tested.trim() ? raw.tested.trim() : '6.7',
    requiresPhp:
      typeof raw.requires_php === 'string' && raw.requires_php.trim()
        ? raw.requires_php.trim()
        : '7.4',
    lastUpdated,
    wpOrgUrl: `https://wordpress.org/plugins/${rawSlug}/`,
    downloadLink: `https://downloads.wordpress.org/plugin/${rawSlug}.latest-stable.zip`,
    verifiedOnWpOrg: true,
    itemType: 'plugin',
  };
}

function normalizeWpOrgTheme(raw: Record<string, unknown>): WpPluginInfo | null {
  const rawSlug = typeof raw.slug === 'string' ? raw.slug.toLowerCase().trim() : '';
  if (!SLUG_REGEX.test(rawSlug)) {
    return null;
  }

  const name = stripHtmlToPlainText(raw.name) || rawSlug;
  const authorObj =
    typeof raw.author === 'object' && raw.author !== null
      ? (raw.author as Record<string, unknown>)
      : null;
  const author =
    (authorObj && stripHtmlToPlainText(authorObj.display_name || authorObj.user_nicename)) ||
    stripHtmlToPlainText(raw.author) ||
    'WordPress.org Theme Author';

  const sections =
    typeof raw.sections === 'object' && raw.sections !== null
      ? (raw.sections as Record<string, unknown>)
      : null;
  const shortDescription =
    stripHtmlToPlainText(raw.description || sections?.description || '').slice(0, 220) ||
    'WordPress theme hosted in the official WordPress.org Theme Directory.';

  const activeInstalls =
    typeof raw.active_installs === 'number' && Number.isFinite(raw.active_installs)
      ? raw.active_installs
      : 0;
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? Math.max(0, Math.min(100, raw.rating))
      : 0;
  const numRatings =
    typeof raw.num_ratings === 'number' && Number.isFinite(raw.num_ratings) ? raw.num_ratings : 0;
  const rawUpdated = typeof raw.last_updated === 'string' ? raw.last_updated : '';
  const lastUpdated = rawUpdated.split(' ')[0] || 'Recent';

  return {
    slug: rawSlug,
    name,
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim() : '1.0',
    author,
    shortDescription,
    activeInstalls,
    rating,
    numRatings,
    testedUpTo: typeof raw.requires === 'string' && raw.requires.trim() ? raw.requires.trim() : '6.7',
    requiresPhp:
      typeof raw.requires_php === 'string' && raw.requires_php.trim()
        ? raw.requires_php.trim()
        : '7.4',
    lastUpdated,
    wpOrgUrl: `https://wordpress.org/themes/${rawSlug}/`,
    downloadLink:
      typeof raw.download_link === 'string' && raw.download_link.startsWith('https://')
        ? raw.download_link
        : `https://downloads.wordpress.org/theme/${rawSlug}.latest-stable.zip`,
    verifiedOnWpOrg: true,
    itemType: 'theme',
  };
}

async function fetchWpOrgJson(
  params: URLSearchParams,
  baseUrl: string = WPORG_API_BASE
): Promise<Record<string, unknown>> {
  const url = `${baseUrl}?${params.toString()}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'WPBulkCraft-Studio/1.0 (WordPress Bulk Plugin & Theme Builder)',
    },
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok) {
    throw new Error(`WordPress.org API returned status ${response.status}`);
  }

  const data = (await response.json()) as unknown;
  if (!data || typeof data !== 'object') {
    throw new Error('Unexpected response payload from WordPress.org');
  }
  return data as Record<string, unknown>;
}

function buildFallbackPluginForSlug(slug: string, itemType: WpItemType = 'plugin'): WpPluginInfo {
  if (itemType === 'theme') {
    const knownTheme = FALLBACK_THEME_CATALOG[slug];
    if (knownTheme) return { ...knownTheme };
    const readableName = slug
      .split('-')
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
      .join(' ');
    return {
      slug,
      name: readableName,
      version: 'latest',
      author: 'WordPress.org Theme Directory',
      shortDescription:
        'Will be fetched directly from the WordPress.org Theme Directory when installed inside WordPress Admin.',
      activeInstalls: 0,
      rating: 0,
      numRatings: 0,
      testedUpTo: '6.7',
      requiresPhp: '7.4',
      lastUpdated: 'Live on install',
      wpOrgUrl: `https://wordpress.org/themes/${slug}/`,
      downloadLink: `https://downloads.wordpress.org/theme/${slug}.latest-stable.zip`,
      verifiedOnWpOrg: false,
      itemType: 'theme',
    };
  }

  const known = FALLBACK_PLUGIN_CATALOG[slug];
  if (known) {
    return { ...known, itemType: 'plugin' };
  }
  const readableName = slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
  return {
    slug,
    name: readableName,
    version: 'latest',
    author: 'WordPress.org Directory',
    shortDescription:
      'Will be fetched directly from WordPress.org when installed inside WordPress Admin.',
    activeInstalls: 0,
    rating: 0,
    numRatings: 0,
    testedUpTo: '6.7',
    requiresPhp: '7.4',
    lastUpdated: 'Live on install',
    wpOrgUrl: `https://wordpress.org/plugins/${slug}/`,
    downloadLink: `https://downloads.wordpress.org/plugin/${slug}.latest-stable.zip`,
    verifiedOnWpOrg: false,
    itemType: 'plugin',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Fetch WordPress.org plugin AND theme favorites for a specific username
  app.get('/api/wp-org/favorites', async (req, res) => {
    const rawUser = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    const pageRaw = typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : 1;
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 && pageRaw <= 25 ? pageRaw : 1;

    if (!rawUser) {
      res.status(400).json({ error: 'Please enter a WordPress.org username.' });
      return;
    }

    if (!USERNAME_REGEX.test(rawUser)) {
      res.status(400).json({
        error: 'Username may only contain letters, numbers, dots, hyphens, and underscores.',
      });
      return;
    }

    const pluginParams = new URLSearchParams({
      action: 'query_plugins',
      'request[user]': rawUser,
      'request[page]': String(page),
      'request[per_page]': '36',
      'request[fields][short_description]': '1',
      'request[fields][active_installs]': '1',
      'request[fields][rating]': '1',
      'request[fields][num_ratings]': '1',
      'request[fields][tested]': '1',
      'request[fields][requires_php]': '1',
      'request[fields][last_updated]': '1',
      'request[fields][sections]': '0',
      'request[fields][versions]': '0',
      'request[fields][screenshots]': '0',
    });

    // WordPress.org Themes API requires browse=favorites paired with user=<username>
    const themeParams = new URLSearchParams({
      action: 'query_themes',
      'request[browse]': 'favorites',
      'request[user]': rawUser,
      'request[page]': String(page),
      'request[per_page]': '36',
      'request[fields][description]': '1',
      'request[fields][active_installs]': '1',
      'request[fields][rating]': '1',
      'request[fields][num_ratings]': '1',
      'request[fields][requires]': '1',
      'request[fields][requires_php]': '1',
      'request[fields][last_updated]': '1',
      'request[fields][download_link]': '1',
      'request[fields][sections]': '0',
    });

    const [pluginSettled, themeSettled] = await Promise.allSettled([
      fetchWpOrgJson(pluginParams, WPORG_API_BASE),
      fetchWpOrgJson(themeParams, WPORG_THEMES_API_BASE),
    ]);

    const bothFailed =
      pluginSettled.status === 'rejected' && themeSettled.status === 'rejected';

    if (bothFailed) {
      const lowerUser = rawUser.toLowerCase();
      const fallbackPluginSlugs = FALLBACK_FAVORITES_BY_USER[lowerUser] ?? [];
      const fallbackThemeSlugs = FALLBACK_THEME_FAVORITES_BY_USER[lowerUser] ?? [];
      if (fallbackPluginSlugs.length > 0 || fallbackThemeSlugs.length > 0) {
        const pluginItems = fallbackPluginSlugs
          .map((slug) => FALLBACK_PLUGIN_CATALOG[slug])
          .filter((item): item is WpPluginInfo => Boolean(item))
          .map((item) => ({ ...item, itemType: 'plugin' as const }));
        const themeItems = fallbackThemeSlugs
          .map((slug) => FALLBACK_THEME_CATALOG[slug])
          .filter((item): item is WpPluginInfo => Boolean(item))
          .map((item) => ({ ...item, itemType: 'theme' as const }));
        const combined = [...pluginItems, ...themeItems];
        res.json({
          source: 'offline-fallback',
          username: rawUser,
          page: 1,
          totalPages: 1,
          totalResults: combined.length,
          pluginCount: pluginItems.length,
          themeCount: themeItems.length,
          plugins: combined,
          themes: themeItems,
        });
        return;
      }

      res.status(502).json({
        error: `Could not reach WordPress.org for user "${rawUser}". Check the username or network connection and try again.`,
      });
      return;
    }

    let pluginItems: WpPluginInfo[] = [];
    let pluginPages = 1;
    let pluginTotal = 0;
    let pluginApiError: string | null = null;

    if (pluginSettled.status === 'fulfilled') {
      const data = pluginSettled.value;
      if (typeof data.error === 'string') {
        pluginApiError = data.error;
      } else {
        const rawPlugins = Array.isArray(data.plugins) ? data.plugins : [];
        pluginItems = rawPlugins
          .map((item) =>
            item && typeof item === 'object'
              ? normalizeWpOrgPlugin(item as Record<string, unknown>)
              : null
          )
          .filter((item): item is WpPluginInfo => item !== null);
        const info =
          typeof data.info === 'object' && data.info !== null
            ? (data.info as Record<string, unknown>)
            : {};
        pluginPages = typeof info.pages === 'number' ? info.pages : 1;
        pluginTotal = typeof info.results === 'number' ? info.results : pluginItems.length;
      }
    }

    let themeItems: WpPluginInfo[] = [];
    let themePages = 1;
    let themeTotal = 0;
    let themeApiError: string | null = null;

    if (themeSettled.status === 'fulfilled') {
      const data = themeSettled.value;
      if (typeof data.error === 'string') {
        themeApiError = data.error;
      } else {
        const rawThemes = Array.isArray(data.themes) ? data.themes : [];
        themeItems = rawThemes
          .map((item) =>
            item && typeof item === 'object'
              ? normalizeWpOrgTheme(item as Record<string, unknown>)
              : null
          )
          .filter((item): item is WpPluginInfo => item !== null);
        const info =
          typeof data.info === 'object' && data.info !== null
            ? (data.info as Record<string, unknown>)
            : {};
        themePages = typeof info.pages === 'number' ? info.pages : 1;
        themeTotal = typeof info.results === 'number' ? info.results : themeItems.length;
      }
    }

    // If WordPress.org explicitly reported an unknown user on both endpoints
    if (pluginApiError && themeApiError && pluginItems.length === 0 && themeItems.length === 0) {
      res.status(404).json({ error: pluginApiError });
      return;
    }

    const combined = [...pluginItems, ...themeItems];
    res.json({
      source: 'live',
      username: rawUser,
      page,
      totalPages: Math.max(pluginPages, themePages),
      totalResults: pluginTotal + themeTotal,
      pluginCount: pluginItems.length,
      themeCount: themeItems.length,
      plugins: combined,
      themes: themeItems,
    });
  });

  // Search WordPress.org plugin directory or browse popular plugins
  app.get('/api/wp-org/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const browse = req.query.browse === 'popular' ? 'popular' : '';
    const pageRaw = typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : 1;
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 && pageRaw <= 25 ? pageRaw : 1;

    if (!query && !browse) {
      res.status(400).json({ error: 'Please enter a search keyword.' });
      return;
    }

    const params = new URLSearchParams({
      action: 'query_plugins',
      'request[page]': String(page),
      'request[per_page]': '24',
      'request[fields][short_description]': '1',
      'request[fields][active_installs]': '1',
      'request[fields][rating]': '1',
      'request[fields][num_ratings]': '1',
      'request[fields][tested]': '1',
      'request[fields][requires_php]': '1',
      'request[fields][last_updated]': '1',
      'request[fields][sections]': '0',
      'request[fields][versions]': '0',
      'request[fields][screenshots]': '0',
    });

    if (query) {
      params.set('request[search]', query);
    } else if (browse) {
      params.set('request[browse]', browse);
    }

    try {
      const data = await fetchWpOrgJson(params);
      const rawPlugins = Array.isArray(data.plugins) ? data.plugins : [];
      const plugins = rawPlugins
        .map((item) =>
          item && typeof item === 'object'
            ? normalizeWpOrgPlugin(item as Record<string, unknown>)
            : null
        )
        .filter((item): item is WpPluginInfo => item !== null);

      const info =
        typeof data.info === 'object' && data.info !== null
          ? (data.info as Record<string, unknown>)
          : {};

      res.json({
        source: 'live',
        query,
        page,
        totalPages: typeof info.pages === 'number' ? info.pages : 1,
        totalResults: typeof info.results === 'number' ? info.results : plugins.length,
        plugins,
      });
    } catch {
      const lower = query.toLowerCase();
      const allFallback = Object.values(FALLBACK_PLUGIN_CATALOG);
      const matches = query
        ? allFallback.filter(
            (p) =>
              p.slug.includes(lower) ||
              p.name.toLowerCase().includes(lower) ||
              p.shortDescription.toLowerCase().includes(lower) ||
              p.author.toLowerCase().includes(lower)
          )
        : allFallback;

      res.json({
        source: 'offline-fallback',
        query,
        page: 1,
        totalPages: 1,
        totalResults: matches.length,
        plugins: matches,
      });
    }
  });

  // Search the official WordPress.org Themes directory
  app.get('/api/wp-org/themes/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const browse = typeof req.query.browse === 'string' ? req.query.browse.trim() : '';
    const pageRaw = typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : 1;
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 && pageRaw <= 25 ? pageRaw : 1;

    if (!query && !browse) {
      res.status(400).json({ error: 'Please enter a theme search keyword.' });
      return;
    }

    const params = new URLSearchParams({
      action: 'query_themes',
      'request[page]': String(page),
      'request[per_page]': '24',
      'request[fields][description]': '1',
      'request[fields][active_installs]': '1',
      'request[fields][rating]': '1',
      'request[fields][num_ratings]': '1',
      'request[fields][requires]': '1',
      'request[fields][requires_php]': '1',
      'request[fields][last_updated]': '1',
      'request[fields][download_link]': '1',
      'request[fields][sections]': '0',
    });

    if (query) {
      params.set('request[search]', query);
    } else if (browse) {
      params.set('request[browse]', browse);
    }

    try {
      const data = await fetchWpOrgJson(params, WPORG_THEMES_API_BASE);
      const rawThemes = Array.isArray(data.themes) ? data.themes : [];
      const themes = rawThemes
        .map((item) =>
          item && typeof item === 'object'
            ? normalizeWpOrgTheme(item as Record<string, unknown>)
            : null
        )
        .filter((item): item is WpPluginInfo => item !== null);

      const info =
        typeof data.info === 'object' && data.info !== null
          ? (data.info as Record<string, unknown>)
          : {};

      res.json({
        source: 'live',
        query,
        page,
        totalPages: typeof info.pages === 'number' ? info.pages : 1,
        totalResults: typeof info.results === 'number' ? info.results : themes.length,
        themes,
      });
    } catch {
      const lower = query.toLowerCase();
      const allFallback = Object.values(FALLBACK_THEME_CATALOG);
      const matches = query
        ? allFallback.filter(
            (t) =>
              t.slug.includes(lower) ||
              t.name.toLowerCase().includes(lower) ||
              t.shortDescription.toLowerCase().includes(lower) ||
              t.author.toLowerCase().includes(lower)
          )
        : allFallback;

      res.json({
        source: 'offline-fallback',
        query,
        page: 1,
        totalPages: 1,
        totalResults: matches.length,
        themes: matches,
      });
    }
  });

  // Resolve a batch of plugin or theme slugs against WordPress.org
  app.post('/api/wp-org/resolve', async (req, res) => {
    const rawSlugs = req.body && Array.isArray(req.body.slugs) ? req.body.slugs : null;
    const itemType: WpItemType = req.body && req.body.itemType === 'theme' ? 'theme' : 'plugin';
    if (!rawSlugs || rawSlugs.length === 0) {
      res.status(400).json({ error: 'Provide a non-empty array of slugs.' });
      return;
    }

    const uniqueSlugs: string[] = [];
    const seen = new Set<string>();
    for (const item of rawSlugs) {
      if (typeof item !== 'string') continue;
      const slug = item.toLowerCase().trim();
      if (SLUG_REGEX.test(slug) && !seen.has(slug)) {
        seen.add(slug);
        uniqueSlugs.push(slug);
      }
      if (uniqueSlugs.length >= 50) break;
    }

    if (uniqueSlugs.length === 0) {
      res.status(400).json({ error: 'No valid WordPress.org slugs provided.' });
      return;
    }

    const resolved: WpPluginInfo[] = [];
    const chunkSize = 6;
    for (let i = 0; i < uniqueSlugs.length; i += chunkSize) {
      const chunk = uniqueSlugs.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map(async (slug): Promise<WpPluginInfo> => {
          if (itemType === 'theme') {
            const params = new URLSearchParams({
              action: 'theme_information',
              'request[slug]': slug,
              'request[fields][description]': '1',
              'request[fields][active_installs]': '1',
              'request[fields][rating]': '1',
              'request[fields][num_ratings]': '1',
              'request[fields][requires]': '1',
              'request[fields][requires_php]': '1',
              'request[fields][last_updated]': '1',
              'request[fields][download_link]': '1',
            });
            try {
              const data = await fetchWpOrgJson(params, WPORG_THEMES_API_BASE);
              if (typeof data.error === 'string') {
                return { ...buildFallbackPluginForSlug(slug, 'theme'), verifiedOnWpOrg: false };
              }
              const normalized = normalizeWpOrgTheme(data);
              return normalized ?? buildFallbackPluginForSlug(slug, 'theme');
            } catch {
              return buildFallbackPluginForSlug(slug, 'theme');
            }
          }

          const params = new URLSearchParams({
            action: 'plugin_information',
            'request[slug]': slug,
            'request[fields][short_description]': '1',
            'request[fields][active_installs]': '1',
            'request[fields][rating]': '1',
            'request[fields][num_ratings]': '1',
            'request[fields][tested]': '1',
            'request[fields][requires_php]': '1',
            'request[fields][last_updated]': '1',
            'request[fields][sections]': '0',
            'request[fields][versions]': '0',
            'request[fields][screenshots]': '0',
          });
          try {
            const data = await fetchWpOrgJson(params);
            if (typeof data.error === 'string') {
              return {
                ...buildFallbackPluginForSlug(slug, 'plugin'),
                verifiedOnWpOrg: false,
              };
            }
            const normalized = normalizeWpOrgPlugin(data);
            return normalized ?? buildFallbackPluginForSlug(slug, 'plugin');
          } catch {
            return buildFallbackPluginForSlug(slug, 'plugin');
          }
        })
      );
      resolved.push(...results);
    }

    res.json({ plugins: resolved });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WP BulkCraft server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

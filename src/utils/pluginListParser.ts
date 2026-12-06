import type {
  InvalidListLine,
  PackageType,
  ParsedListResult,
  ParsedPluginEntry,
  QueuedPlugin,
  WpItemType,
  WpPluginInfo,
} from '../types/plugin';

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,199}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{1,60}$/;

export function isValidWpUsername(username: string): boolean {
  return USERNAME_REGEX.test(username.trim());
}

export function sanitizePluginSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export interface ExtractedPackageToken {
  slug: string;
  itemType: WpItemType;
  packageType: PackageType;
  customZipUrl?: string;
}

function parseItemTypeLabel(raw: unknown): WpItemType | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === 'theme' || lower === 'themes') return 'theme';
  if (lower === 'plugin' || lower === 'plugins') return 'plugin';
  return undefined;
}

/**
 * Validates a direct HTTPS .zip plugin or theme download URL,
 * rejecting non-HTTPS schemes, private/loopback hosts, and non-ZIP endpoints.
 */
export function extractDirectZipUrl(
  rawToken: string,
  defaultItemType: WpItemType = 'plugin'
): ExtractedPackageToken | null {
  let token = rawToken.trim().replace(/^["']|["']$/g, '').trim();
  let itemType: WpItemType = defaultItemType;

  if (/^theme:/i.test(token)) {
    itemType = 'theme';
    token = token.slice(6).trim();
  } else if (/^plugin:/i.test(token)) {
    itemType = 'plugin';
    token = token.slice(7).trim();
  }

  if (!/^https:\/\//i.test(token)) return null;

  try {
    const parsed = new URL(token);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.') || isBlockedPrivateHost(parsed.hostname)) {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    // WordPress.org downloads are handled as standard wporg packages
    if (host === 'downloads.wordpress.org' || host === 'wordpress.org') {
      return null;
    }

    if (!parsed.pathname.toLowerCase().endsWith('.zip')) {
      return null;
    }

    const fileSegment = parsed.pathname.split('/').filter(Boolean).pop() ?? '';
    const baseName = fileSegment
      .replace(/\.zip$/i, '')
      .replace(/[-._]v?\d+(?:\.\d+){1,3}$/i, '');
    const slug = sanitizePluginSlug(baseName);
    if (!slug || !SLUG_REGEX.test(slug)) {
      return null;
    }

    return {
      slug,
      itemType,
      packageType: 'custom-zip',
      customZipUrl: parsed.toString(),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts a WordPress.org plugin or theme slug + itemType from either a bare slug,
 * theme:<slug> / plugin:<slug>, wordpress.org/plugins/<slug>, wordpress.org/themes/<slug>,
 * or downloads.wordpress.org/(plugin|theme)/<slug>.zip URL.
 */
export function extractWpOrgSlugWithType(
  rawToken: string,
  defaultItemType: WpItemType = 'plugin'
): { slug: string; itemType: WpItemType } | null {
  let token = rawToken.trim().replace(/^["']|["']$/g, '').trim();
  if (!token) return null;

  let itemType: WpItemType = defaultItemType;
  if (/^theme:/i.test(token)) {
    itemType = 'theme';
    token = token.slice(6).trim();
  } else if (/^plugin:/i.test(token)) {
    itemType = 'plugin';
    token = token.slice(7).trim();
  }

  if (/^https?:\/\//i.test(token) || token.includes('wordpress.org/')) {
    try {
      const normalizedUrl = /^https?:\/\//i.test(token) ? token : `https://${token}`;
      const parsed = new URL(normalizedUrl);
      const hostname = parsed.hostname.toLowerCase();

      if (hostname === 'wordpress.org' || hostname.endsWith('.wordpress.org')) {
        const pathParts = parsed.pathname.split('/').filter(Boolean);
        const themesIdx = pathParts.indexOf('themes');
        if (themesIdx !== -1 && pathParts[themesIdx + 1]) {
          const candidate = pathParts[themesIdx + 1].toLowerCase().trim();
          return SLUG_REGEX.test(candidate) ? { slug: candidate, itemType: 'theme' } : null;
        }
        const themeDownloadIdx = pathParts.indexOf('theme');
        if (themeDownloadIdx !== -1 && pathParts[themeDownloadIdx + 1]) {
          const zipName = pathParts[themeDownloadIdx + 1].toLowerCase();
          const candidate = zipName
            .replace(/\.latest-stable\.zip$/, '')
            .replace(/\.\d[\d.]*\.zip$/, '')
            .replace(/\.zip$/, '');
          return SLUG_REGEX.test(candidate) ? { slug: candidate, itemType: 'theme' } : null;
        }
        const pluginsIdx = pathParts.indexOf('plugins');
        if (pluginsIdx !== -1 && pathParts[pluginsIdx + 1]) {
          const candidate = pathParts[pluginsIdx + 1].toLowerCase().trim();
          return SLUG_REGEX.test(candidate) ? { slug: candidate, itemType: 'plugin' } : null;
        }
        const downloadIdx = pathParts.indexOf('plugin');
        if (downloadIdx !== -1 && pathParts[downloadIdx + 1]) {
          const zipName = pathParts[downloadIdx + 1].toLowerCase();
          const candidate = zipName
            .replace(/\.latest-stable\.zip$/, '')
            .replace(/\.\d[\d.]*\.zip$/, '')
            .replace(/\.zip$/, '');
          return SLUG_REGEX.test(candidate) ? { slug: candidate, itemType: 'plugin' } : null;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  const slashCandidate = token.includes('/') ? token.split('/')[0] : token;
  const candidate = slashCandidate.toLowerCase().trim();
  return SLUG_REGEX.test(candidate) ? { slug: candidate, itemType } : null;
}

export function extractSlugFromToken(rawToken: string): string | null {
  const res = extractWpOrgSlugWithType(rawToken, 'plugin');
  return res ? res.slug : null;
}

export function extractPackageFromToken(
  rawToken: string,
  defaultItemType: WpItemType = 'plugin'
): ExtractedPackageToken | null {
  const wpRes = extractWpOrgSlugWithType(rawToken, defaultItemType);
  if (wpRes) {
    return { slug: wpRes.slug, itemType: wpRes.itemType, packageType: 'wporg' };
  }
  return extractDirectZipUrl(rawToken, defaultItemType);
}

export function buildCustomZipPluginInfo(
  slug: string,
  zipUrl: string,
  itemType: WpItemType = 'plugin'
): WpPluginInfo {
  const readableName = slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
  let hostLabel = 'Custom ZIP host';
  try {
    hostLabel = new URL(zipUrl).hostname;
  } catch {
    // Keep default hostLabel
  }

  return {
    slug,
    name: readableName,
    version: 'custom',
    author: hostLabel,
    shortDescription:
      itemType === 'theme'
        ? `Direct HTTPS theme archive from ${hostLabel}. Installed directly by WordPress Theme_Upgrader.`
        : `Direct HTTPS plugin package from ${hostLabel}. Installed directly by WordPress Plugin_Upgrader.`,
    activeInstalls: 0,
    rating: 0,
    numRatings: 0,
    testedUpTo: '6.7',
    requiresPhp: '7.4',
    lastUpdated: 'Direct ZIP',
    wpOrgUrl: zipUrl,
    downloadLink: zipUrl,
    verifiedOnWpOrg: false,
    itemType,
    packageType: 'custom-zip',
    customZipUrl: zipUrl,
  };
}

function parseBooleanFlag(raw: string | boolean | undefined): boolean | undefined {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw !== 'string') return undefined;
  const lower = raw.trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'active', 'activate'].includes(lower)) return true;
  if (['0', 'false', 'no', 'n', 'inactive', 'skip'].includes(lower)) return false;
  return undefined;
}

function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parsePluginList(
  rawText: string,
  fileName?: string,
  defaultItemType: WpItemType = 'plugin'
): ParsedListResult {
  const trimmed = rawText.trim();
  const ext = fileName?.toLowerCase().split('.').pop();

  if (!trimmed) {
    return {
      entries: [],
      duplicates: [],
      invalidLines: [],
      totalLines: 0,
      detectedFormat: ext === 'json' ? 'json' : ext === 'csv' ? 'csv' : 'txt',
    };
  }

  const entries: ParsedPluginEntry[] = [];
  const duplicates: string[] = [];
  const invalidLines: InvalidListLine[] = [];
  const seen = new Set<string>();

  // 1. JSON mode (explicit .json file or starts with { or [)
  if (ext === 'json' || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const taggedItems: Array<{ raw: unknown; fallbackType: WpItemType }> = [];

      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          taggedItems.push({ raw: item, fallbackType: defaultItemType });
        }
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        let matchedKey = false;
        if (Array.isArray(obj.plugins)) {
          matchedKey = true;
          for (const item of obj.plugins) {
            taggedItems.push({ raw: item, fallbackType: 'plugin' });
          }
        }
        if (Array.isArray(obj.themes)) {
          matchedKey = true;
          for (const item of obj.themes) {
            taggedItems.push({ raw: item, fallbackType: 'theme' });
          }
        }
        if (Array.isArray(obj.items)) {
          matchedKey = true;
          for (const item of obj.items) {
            taggedItems.push({ raw: item, fallbackType: defaultItemType });
          }
        }
        if (Array.isArray(obj.slugs)) {
          matchedKey = true;
          for (const item of obj.slugs) {
            taggedItems.push({ raw: item, fallbackType: defaultItemType });
          }
        }
        if (!matchedKey) {
          invalidLines.push({
            rawLine: trimmed.slice(0, 80),
            lineNumber: 1,
            reason: 'JSON object must contain a "plugins", "themes", "items", or "slugs" array.',
          });
          return {
            entries,
            duplicates,
            invalidLines,
            totalLines: 1,
            detectedFormat: 'json',
          };
        }
      }

      taggedItems.forEach(({ raw: item, fallbackType }, index) => {
        const lineNumber = index + 1;
        let candidateToken = '';
        let explicitZipUrl = '';
        let activate: boolean | undefined;
        let itemType: WpItemType = fallbackType;

        if (typeof item === 'string') {
          candidateToken = item;
        } else if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const explicitType = parseItemTypeLabel(rec.type ?? rec.itemType ?? rec.kind);
          if (explicitType) itemType = explicitType;
          const rawZip = rec.zipUrl ?? rec.customZipUrl ?? rec.packageUrl;
          if (typeof rawZip === 'string' && rawZip.trim()) {
            explicitZipUrl = rawZip.trim();
          }
          const rawVal = explicitZipUrl || rec.url || rec.slug || rec.plugin || rec.theme || rec.name;
          candidateToken = typeof rawVal === 'string' ? rawVal : '';
          activate = parseBooleanFlag(
            typeof rec.activate === 'boolean' || typeof rec.activate === 'string'
              ? rec.activate
              : typeof rec.status === 'string'
                ? rec.status
                : undefined
          );
        }

        const extracted = extractPackageFromToken(candidateToken, itemType);
        if (!extracted) {
          invalidLines.push({
            rawLine: typeof item === 'string' ? item : JSON.stringify(item),
            lineNumber,
            reason: 'Not a valid WordPress.org plugin/theme slug, WP.org URL, or public HTTPS .zip URL.',
          });
          return;
        }

        const dedupeKey = `${extracted.itemType}:${extracted.slug}`;
        if (seen.has(dedupeKey)) {
          duplicates.push(extracted.slug);
          return;
        }
        seen.add(dedupeKey);
        entries.push({
          slug: extracted.slug,
          itemType: extracted.itemType,
          packageType: extracted.packageType,
          customZipUrl: extracted.customZipUrl,
          activate,
          rawLine: candidateToken,
          lineNumber,
        });
      });

      return {
        entries,
        duplicates,
        invalidLines,
        totalLines: taggedItems.length,
        detectedFormat: 'json',
      };
    } catch {
      if (ext === 'json') {
        return {
          entries: [],
          duplicates: [],
          invalidLines: [
            {
              rawLine: trimmed.slice(0, 80),
              lineNumber: 1,
              reason: 'Invalid JSON syntax. Check commas, quotes, and brackets.',
            },
          ],
          totalLines: 1,
          detectedFormat: 'json',
        };
      }
    }
  }

  const lines = rawText.split(/\r?\n/);

  // 2. Detect CSV header or explicit .csv file
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0 && !l.trim().startsWith('#'));
  const firstLineCells =
    firstNonEmptyIdx >= 0 ? splitCsvRow(lines[firstNonEmptyIdx]).map((c) => c.toLowerCase()) : [];

  const headerSlugCol = firstLineCells.findIndex((c) =>
    ['slug', 'plugin', 'plugin_slug', 'theme', 'theme_slug', 'url', 'wordpress_url', 'package_url'].includes(c)
  );
  const headerTypeCol = firstLineCells.findIndex((c) =>
    ['type', 'item_type', 'kind', 'package_kind'].includes(c)
  );
  const headerZipCol = firstLineCells.findIndex((c) =>
    ['zip_url', 'custom_zip_url', 'download_url', 'package'].includes(c)
  );
  const headerActivateCol = firstLineCells.findIndex((c) =>
    ['activate', 'active', 'auto_activate', 'status'].includes(c)
  );
  const isCsvWithHeader = headerSlugCol !== -1 || headerZipCol !== -1;
  const detectedFormat: 'txt' | 'csv' = ext === 'csv' || isCsvWithHeader ? 'csv' : 'txt';

  let nonEmptyCount = 0;

  lines.forEach((line, idx) => {
    const trimmedLine = line.trim();
    const lineNumber = idx + 1;

    if (!trimmedLine || trimmedLine.startsWith('#') || trimmedLine.startsWith('//')) {
      return;
    }

    if (isCsvWithHeader && idx === firstNonEmptyIdx) {
      return;
    }

    nonEmptyCount++;

    if (detectedFormat === 'csv') {
      const cells = splitCsvRow(trimmedLine);
      const zipCell = headerZipCol !== -1 ? (cells[headerZipCol] ?? '') : '';
      const slugCell = cells[headerSlugCol !== -1 ? headerSlugCol : 0] ?? '';
      const typeCell = headerTypeCol !== -1 ? parseItemTypeLabel(cells[headerTypeCol]) : undefined;
      const primaryToken = zipCell.trim() ? zipCell : slugCell;
      const activateCell =
        isCsvWithHeader && headerActivateCol !== -1
          ? cells[headerActivateCol]
          : cells.length > 1
            ? cells[1]
            : undefined;

      const extracted = extractPackageFromToken(primaryToken, typeCell ?? defaultItemType);
      if (!extracted) {
        invalidLines.push({
          rawLine: trimmedLine,
          lineNumber,
          reason: 'Could not extract a valid WordPress.org slug or public HTTPS .zip URL from CSV row.',
        });
        return;
      }

      const dedupeKey = `${extracted.itemType}:${extracted.slug}`;
      if (seen.has(dedupeKey)) {
        duplicates.push(extracted.slug);
        return;
      }

      seen.add(dedupeKey);
      entries.push({
        slug: extracted.slug,
        itemType: extracted.itemType,
        packageType: extracted.packageType,
        customZipUrl: extracted.customZipUrl,
        activate: parseBooleanFlag(activateCell),
        rawLine: trimmedLine,
        lineNumber,
      });
      return;
    }

    // Plain text mode: supports comma-separated items OR `slug,inactive` OR `theme:astra,active`
    const commaParts = trimmedLine.split(',').map((p) => p.trim()).filter(Boolean);
    if (
      commaParts.length === 2 &&
      parseBooleanFlag(commaParts[1]) !== undefined &&
      extractPackageFromToken(commaParts[0], defaultItemType) !== null
    ) {
      const extracted = extractPackageFromToken(commaParts[0], defaultItemType)!;
      const dedupeKey = `${extracted.itemType}:${extracted.slug}`;
      if (seen.has(dedupeKey)) {
        duplicates.push(extracted.slug);
        return;
      }
      seen.add(dedupeKey);
      entries.push({
        slug: extracted.slug,
        itemType: extracted.itemType,
        packageType: extracted.packageType,
        customZipUrl: extracted.customZipUrl,
        activate: parseBooleanFlag(commaParts[1]),
        rawLine: trimmedLine,
        lineNumber,
      });
      return;
    }

    for (const part of commaParts) {
      let tokenPart = part;
      let activate: boolean | undefined;
      if (
        !/^https?:\/\//i.test(part) &&
        !/^(?:theme|plugin):/i.test(part) &&
        part.includes(':')
      ) {
        const [left, right] = part.split(':');
        const parsedFlag = parseBooleanFlag(right);
        if (parsedFlag !== undefined) {
          tokenPart = left;
          activate = parsedFlag;
        }
      }

      const extracted = extractPackageFromToken(tokenPart, defaultItemType);
      if (!extracted) {
        invalidLines.push({
          rawLine: part,
          lineNumber,
          reason: 'Not a valid WordPress.org plugin/theme slug, WP.org URL, or public HTTPS .zip URL.',
        });
        continue;
      }

      const dedupeKey = `${extracted.itemType}:${extracted.slug}`;
      if (seen.has(dedupeKey)) {
        duplicates.push(extracted.slug);
        continue;
      }

      seen.add(dedupeKey);
      entries.push({
        slug: extracted.slug,
        itemType: extracted.itemType,
        packageType: extracted.packageType,
        customZipUrl: extracted.customZipUrl,
        activate,
        rawLine: part,
        lineNumber,
      });
    }
  });

  return {
    entries,
    duplicates,
    invalidLines,
    totalLines: nonEmptyCount,
    detectedFormat,
  };
}

export function serializeQueueToFormat(
  queue: Pick<
    QueuedPlugin,
    'slug' | 'name' | 'activate' | 'packageType' | 'customZipUrl' | 'itemType'
  >[],
  format: 'txt' | 'csv' | 'json'
): string {
  if (format === 'txt') {
    const header =
      '# WordPress Bulk Plugins & Themes Installer List\n# Format: [theme:]slug-or-https-zip-url,activate\n';
    const body = queue
      .map((item) => {
        const rawTarget =
          item.packageType === 'custom-zip' && item.customZipUrl ? item.customZipUrl : item.slug;
        const prefixed = item.itemType === 'theme' ? `theme:${rawTarget}` : rawTarget;
        return `${prefixed},${item.activate ? 'active' : 'inactive'}`;
      })
      .join('\n');
    return `${header}${body}\n`;
  }

  if (format === 'csv') {
    const rows = ['slug,name,type,activate,zip_url'];
    for (const item of queue) {
      const escapedName = `"${item.name.replace(/"/g, '""')}"`;
      const type = item.itemType === 'theme' ? 'theme' : 'plugin';
      const zipUrl = item.packageType === 'custom-zip' && item.customZipUrl ? item.customZipUrl : '';
      rows.push(`${item.slug},${escapedName},${type},${item.activate ? 'true' : 'false'},${zipUrl}`);
    }
    return `${rows.join('\n')}\n`;
  }

  return JSON.stringify(
    {
      schema: 'wp-bulkcraft-manifest/v2',
      plugins: queue.map((item) => ({
        slug: item.slug,
        name: item.name,
        type: item.itemType === 'theme' ? 'theme' : 'plugin',
        activate: item.activate,
        ...(item.packageType === 'custom-zip' && item.customZipUrl
          ? { zipUrl: item.customZipUrl }
          : {}),
      })),
    },
    null,
    2
  );
}

function shellQuoteIfNeeded(token: string): string {
  if (/^[a-z0-9-]+$/i.test(token)) {
    return token;
  }
  return `'${token.replace(/'/g, "'\\''")}'`;
}

/**
 * Builds ready-to-run WP-CLI commands for queued plugins and themes, grouping active
 * and inactive installs and safely quoting any direct HTTPS .zip package URLs.
 */
export function generateWpCliCommands(
  queue: Pick<
    QueuedPlugin,
    'slug' | 'activate' | 'packageType' | 'customZipUrl' | 'itemType'
  >[]
): string {
  if (queue.length === 0) {
    return '# Queue plugins or themes above to generate matching WP-CLI install commands.';
  }

  const activePlugins: string[] = [];
  const inactivePlugins: string[] = [];
  const activeThemes: string[] = [];
  const inactiveThemes: string[] = [];

  for (const item of queue) {
    const rawTarget =
      item.packageType === 'custom-zip' && item.customZipUrl ? item.customZipUrl : item.slug;
    const quoted = shellQuoteIfNeeded(rawTarget);
    if (item.itemType === 'theme') {
      if (item.activate) {
        activeThemes.push(quoted);
      } else {
        inactiveThemes.push(quoted);
      }
    } else if (item.activate) {
      activePlugins.push(quoted);
    } else {
      inactivePlugins.push(quoted);
    }
  }

  const commands: string[] = [];
  if (activePlugins.length > 0) {
    commands.push(`wp plugin install ${activePlugins.join(' ')} --activate`);
  }
  if (inactivePlugins.length > 0) {
    commands.push(`wp plugin install ${inactivePlugins.join(' ')}`);
  }
  if (inactiveThemes.length > 0) {
    commands.push(`wp theme install ${inactiveThemes.join(' ')}`);
  }
  if (activeThemes.length > 0) {
    commands.push(`wp theme install ${activeThemes.join(' ')} --activate`);
  }

  return commands.join('\n');
}

export function formatActiveInstalls(count: number): string {
  if (!count || count <= 0) return 'Directory package';
  if (count >= 1_000_000) {
    const millions = Math.floor(count / 1_000_000);
    return `${millions}M+ active`;
  }
  if (count >= 1_000) {
    const thousands = Math.floor(count / 1_000);
    return `${thousands}K+ active`;
  }
  return `${count}+ active`;
}

export function formatRatingOutOfFive(ratingPercent: number): string {
  if (!ratingPercent || ratingPercent <= 0) return 'Unrated';
  const stars = (ratingPercent / 20).toFixed(1);
  return `${stars} / 5`;
}

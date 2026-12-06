import type { PluginBuildConfig } from '../types/plugin';

export interface StudioSnapshot {
  id: string;
  name: string;
  savedAt: string;
  config: PluginBuildConfig;
  editedFiles: Record<string, string>;
}

export interface FileWarningGuidance {
  extensionLabel: string;
  headline: string;
  risks: string[];
}

const SNAPSHOT_STORAGE_KEY = 'wp-bulkcraft-studio-snapshots-v1';

/**
 * Sanitizes a user-supplied download filename, stripping path traversal sequences,
 * directory separators, and unsafe symbols while enforcing the required extension.
 * Returns an empty string when the base name is empty or invalid.
 */
export function sanitizeDownloadFilename(rawName: string, requiredExtension: string): string {
  const normalizedExt = requiredExtension.startsWith('.')
    ? requiredExtension.toLowerCase()
    : `.${requiredExtension.toLowerCase()}`;

  const trimmed = rawName.trim();
  if (!trimmed) return '';

  // Remove any directory path components and traversal tokens first
  const leaf = trimmed.split(/[/\\]/).pop() ?? '';
  const withoutTraversal = leaf.replace(/\.\.+/g, '');

  // Strip trailing extension if the user typed it so we can sanitize the stem cleanly
  const stemRaw = withoutTraversal.toLowerCase().endsWith(normalizedExt)
    ? withoutTraversal.slice(0, -normalizedExt.length)
    : withoutTraversal;

  const cleanStem = stemRaw
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 80);

  if (!cleanStem) return '';
  return `${cleanStem}${normalizedExt}`;
}

export function getFileExtension(filePath: string): string {
  const leaf = filePath.split('/').pop() ?? filePath;
  const dotIdx = leaf.lastIndexOf('.');
  return dotIdx > 0 ? leaf.slice(dotIdx).toLowerCase() : '.txt';
}

export function getFileEditWarningCopy(filePath: string): FileWarningGuidance {
  const ext = getFileExtension(filePath);
  const leaf = filePath.split('/').pop() ?? filePath;

  switch (ext) {
    case '.php':
      return {
        extensionLabel: 'PHP source file',
        headline: `Unlock ${leaf} for manual PHP editing?`,
        risks: [
          'Syntax errors in a .php file can trigger a fatal error when activated on a WordPress site.',
          'Manual edits to this file override live updates from the Plugin Header & Behavior form until restored.',
          'Keep ABSPATH, nonce (check_ajax_referer), and capability checks intact for WordPress admin security.',
        ],
      };
    case '.js':
      return {
        extensionLabel: 'JavaScript asset',
        headline: `Unlock ${leaf} for manual JavaScript editing?`,
        risks: [
          'Breaking AJAX action names or nonce fields in admin.js can stop list parsing and bulk installation.',
          'Manual edits override auto-generated script changes until you restore this file to original.',
        ],
      };
    case '.css':
      return {
        extensionLabel: 'Stylesheet file',
        headline: `Unlock ${leaf} for manual CSS editing?`,
        risks: [
          'Broad CSS selectors in WordPress Admin stylesheets can affect surrounding WP Admin screens.',
          'You can save custom copies or restore to original at any time.',
        ],
      };
    case '.txt':
      return {
        extensionLabel: 'WordPress readme text file',
        headline: `Unlock ${leaf} for manual text editing?`,
        risks: [
          'WordPress.org readme parsers rely on strict header tags (Requires at least, Tested up to, Stable tag).',
          'Manual edits to readme.txt will stop reflecting header form updates until restored to original.',
        ],
      };
    default:
      return {
        extensionLabel: 'Plugin file',
        headline: `Unlock ${leaf} for manual editing?`,
        risks: [
          'Manual edits override auto-generated output for this file until restored to original.',
          'Use Save Changes As to keep a snapshot or custom copy before modifying.',
        ],
      };
  }
}

function isValidConfigObject(value: unknown): value is PluginBuildConfig {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.pluginName === 'string' &&
    typeof obj.pluginSlug === 'string' &&
    typeof obj.version === 'string' &&
    typeof obj.author === 'string'
  );
}

export function parseStoredSnapshots(rawJson: string | null): StudioSnapshot[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) return [];

    const valid: StudioSnapshot[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (
        typeof rec.id !== 'string' ||
        typeof rec.name !== 'string' ||
        !rec.name.trim() ||
        typeof rec.savedAt !== 'string' ||
        !isValidConfigObject(rec.config)
      ) {
        continue;
      }

      const editedFiles: Record<string, string> = {};
      if (rec.editedFiles && typeof rec.editedFiles === 'object') {
        for (const [k, v] of Object.entries(rec.editedFiles as Record<string, unknown>)) {
          if (typeof v === 'string') {
            editedFiles[k] = v;
          }
        }
      }

      valid.push({
        id: rec.id,
        name: rec.name.trim(),
        savedAt: rec.savedAt,
        config: rec.config,
        editedFiles,
      });
    }
    return valid.slice(0, 20);
  } catch {
    return [];
  }
}

export function loadStudioSnapshots(): StudioSnapshot[] {
  try {
    return parseStoredSnapshots(window.localStorage.getItem(SNAPSHOT_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function persistStudioSnapshots(snapshots: StudioSnapshot[]): void {
  try {
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshots.slice(0, 20)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function downloadSingleTextFile(content: string, fileName: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

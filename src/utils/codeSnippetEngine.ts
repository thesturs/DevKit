export type SnippetCodeType = 'php' | 'html' | 'css' | 'js';

export type SnippetRunLocation =
  | 'everywhere'
  | 'frontend'
  | 'admin'
  | 'wp_head'
  | 'wp_footer'
  | 'admin_footer'
  | 'block_editor'
  | 'shortcode';

export type SnippetConditionField =
  | 'login_status'
  | 'user_role'
  | 'page_type'
  | 'post_type'
  | 'post_id'
  | 'url_contains'
  | 'device'
  | 'day_of_week'
  | 'date_range'
  | 'time_range';

export interface SnippetConditionRule {
  id: string;
  field: SnippetConditionField;
  operator: 'is' | 'is_not';
  value: string;
}

export interface SnippetConditionGroup {
  id: string;
  rules: SnippetConditionRule[];
}

export interface ShortcodeParamSpec {
  name: string;
  defaultValue: string;
}

export interface SnippetErrorLogEntry {
  id: string;
  timestamp: string;
  slug: string;
  title: string;
  message: string;
  autoDisabled: boolean;
}

export interface CodeSnippetRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  group: string;
  type: SnippetCodeType;
  location: SnippetRunLocation;
  priority: number;
  tags: string[];
  active: boolean;
  code: string;
  /** Custom shortcode tag name when location === 'shortcode' (optional; defaults to [bulkcraft_snippet id="..."]) */
  shortcodeName?: string;
  /** Default shortcode attributes exposed via $atts */
  shortcodeParams?: ShortcodeParamSpec[];
  /** Legacy flat match mode preserved for backward compatibility */
  conditionMatch: 'all' | 'any';
  /** Legacy flat rules preserved for backward compatibility */
  conditions: SnippetConditionRule[];
  /** FluentSnippets-style multi-group logic: OR between groups, AND within each group */
  conditionGroups?: SnippetConditionGroup[];
  lastError?: string;
}

export interface SnippetSimulationContext {
  isAdmin: boolean;
  isBlockEditor?: boolean;
  loggedIn: boolean;
  userRole: 'administrator' | 'editor' | 'shop_manager' | 'customer' | 'subscriber' | 'guest';
  pageType:
    | 'front_page'
    | 'single_post'
    | 'page'
    | 'archive'
    | 'woocommerce_checkout'
    | 'login_page';
  postType?: 'post' | 'page' | 'product' | 'custom';
  postId?: string;
  urlPath: string;
  device: 'desktop' | 'mobile';
  /** Optional ISO date string YYYY-MM-DD for schedule testing */
  currentDate?: string;
  /** Optional 24h time string HH:MM for schedule testing */
  currentTime?: string;
  /** Optional lowercase 3-letter weekday ('mon'..'sun') */
  dayOfWeek?: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  safeModeActive: boolean;
}

export interface SnippetValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

export const SNIPPET_GROUPS = [
  'Security',
  'Performance',
  'WooCommerce',
  'Styling & Gutenberg',
  'Admin UX',
  'Marketing & Shortcodes',
  'General',
] as const;

export const INITIAL_ERROR_LOG_ENTRIES: SnippetErrorLogEntry[] = [
  {
    id: 'err-sample-1',
    timestamp: '2026-12-06 07:42:18 UTC',
    slug: 'legacy-checkout-fee',
    title: 'Legacy Checkout Fee Hook',
    message: 'Uncaught Error: Call to undefined function wc_get_cart_subtotal_legacy() on line 14',
    autoDisabled: true,
  },
];

export const INITIAL_CODE_SNIPPETS: CodeSnippetRecord[] = [
  {
    id: 'snip-1',
    slug: 'disable-xmlrpc-pingbacks',
    title: 'Disable XML-RPC & Hide WP Generator',
    description:
      'Removes WordPress version meta tag and disables XML-RPC globally without editing functions.php.',
    group: 'Security',
    type: 'php',
    location: 'everywhere',
    priority: 10,
    tags: ['security', 'hardening'],
    active: true,
    conditionMatch: 'all',
    conditions: [],
    conditionGroups: [],
    code: `add_filter( 'xmlrpc_enabled', '__return_false' );
remove_action( 'wp_head', 'wp_generator' );`,
  },
  {
    id: 'snip-2',
    slug: 'ga4-header-tracking',
    title: 'Analytics & Verification Header Tag',
    description: 'Injects site analytics script into wp_head for logged-out frontend visitors only.',
    group: 'Marketing & Shortcodes',
    type: 'js',
    location: 'wp_head',
    priority: 10,
    tags: ['analytics', 'header'],
    active: true,
    conditionMatch: 'all',
    conditions: [{ id: 'c-1', field: 'login_status', operator: 'is', value: 'logged_out' }],
    conditionGroups: [
      {
        id: 'grp-1',
        rules: [{ id: 'c-1', field: 'login_status', operator: 'is', value: 'logged_out' }],
      },
    ],
    code: `window.dataLayer = window.dataLayer || [];
function gtag(){ dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'G-EXAMPLE123');`,
  },
  {
    id: 'snip-3',
    slug: 'checkout-trust-banner',
    title: 'Checkout Order Security Banner',
    description:
      'Renders a lightweight trust notice on WooCommerce Checkout pages using PHP + HTML content.',
    group: 'WooCommerce',
    type: 'html',
    location: 'wp_footer',
    priority: 20,
    tags: ['woocommerce', 'checkout'],
    active: true,
    conditionMatch: 'all',
    conditions: [
      { id: 'c-2', field: 'page_type', operator: 'is', value: 'woocommerce_checkout' },
    ],
    conditionGroups: [
      {
        id: 'grp-2',
        rules: [{ id: 'c-2', field: 'page_type', operator: 'is', value: 'woocommerce_checkout' }],
      },
    ],
    code: `<div class="bc-trust-bar" role="note">
  <strong>256-bit SSL Checkout</strong> — 30-day money-back guarantee on all orders.
</div>`,
  },
  {
    id: 'snip-4',
    slug: 'gutenberg-editor-typography-css',
    title: 'Gutenberg Block Editor Typography CSS',
    description:
      'Loads custom reading measure and heading rhythm directly inside the WordPress Gutenberg Block Editor.',
    group: 'Styling & Gutenberg',
    type: 'css',
    location: 'block_editor',
    priority: 15,
    tags: ['gutenberg', 'css', 'editor'],
    active: true,
    conditionMatch: 'all',
    conditions: [],
    conditionGroups: [],
    code: `.editor-styles-wrapper {
  font-family: var(--wp--preset--font-family--body, system-ui);
  line-height: 1.65;
}
.editor-styles-wrapper .wp-block-heading {
  letter-spacing: -0.02em;
}`,
  },
  {
    id: 'snip-5',
    slug: 'promo-callout-shortcode',
    title: 'Reusable Promo Callout Shortcode',
    description:
      'Registers a custom [promo_callout title="..." cta="..."] shortcode with safe dynamic attributes.',
    group: 'Marketing & Shortcodes',
    type: 'html',
    location: 'shortcode',
    priority: 10,
    tags: ['shortcode', 'cta'],
    active: true,
    shortcodeName: 'promo_callout',
    shortcodeParams: [
      { name: 'title', defaultValue: 'Limited-Time Agency Bundle' },
      { name: 'cta', defaultValue: 'Claim Offer' },
    ],
    conditionMatch: 'all',
    conditions: [],
    conditionGroups: [],
    code: `<aside class="bc-promo-callout">
  <strong><?php echo esc_html( $atts['title'] ); ?></strong>
  <span><?php echo esc_html( $atts['cta'] ); ?></span>
</aside>`,
  },
  {
    id: 'snip-6',
    slug: 'custom-admin-footer-credit',
    title: 'Custom WP Admin Footer Credit',
    description: 'Replaces the default WordPress admin footer text for Editors and Administrators.',
    group: 'Admin UX',
    type: 'php',
    location: 'admin',
    priority: 10,
    tags: ['admin', 'branding'],
    active: false,
    conditionMatch: 'all',
    conditions: [{ id: 'c-4', field: 'login_status', operator: 'is', value: 'logged_in' }],
    conditionGroups: [
      {
        id: 'grp-4',
        rules: [{ id: 'c-4', field: 'login_status', operator: 'is', value: 'logged_in' }],
      },
    ],
    code: `add_filter( 'admin_footer_text', function () {
  return 'Managed with BulkCraft DevKit.';
} );`,
  },
];

export function sanitizeSnippetSlug(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/_+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return slug || 'custom-snippet';
}

export function sanitizeShortcodeTag(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 48);
}

export function getEffectiveConditionGroups(
  snippet: Pick<CodeSnippetRecord, 'conditionMatch' | 'conditions' | 'conditionGroups'>
): SnippetConditionGroup[] {
  if (Array.isArray(snippet.conditionGroups) && snippet.conditionGroups.length > 0) {
    return snippet.conditionGroups.filter((g) => Array.isArray(g.rules) && g.rules.length > 0);
  }
  if (!Array.isArray(snippet.conditions) || snippet.conditions.length === 0) {
    return [];
  }
  if (snippet.conditionMatch === 'any') {
    return snippet.conditions.map((rule, idx) => ({
      id: `legacy-any-${idx}`,
      rules: [rule],
    }));
  }
  return [{ id: 'legacy-all', rules: snippet.conditions }];
}

export function validateSnippetCode(
  type: SnippetCodeType,
  code: string
): SnippetValidationResult {
  const trimmed = code.trim();
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!trimmed) {
    errors.push('Snippet code cannot be empty.');
    return { valid: false, warnings, errors };
  }

  if (type === 'php') {
    if (/^\s*<\?php/i.test(trimmed)) {
      warnings.push('Opening <?php tag is added automatically to the flat PHP storage file.');
    }

    let braces = 0;
    let parens = 0;
    let inSingle = false;
    let inDouble = false;
    let escaped = false;

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && (inSingle || inDouble)) {
        escaped = true;
        continue;
      }
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;

      if (ch === '{') braces++;
      if (ch === '}') braces--;
      if (ch === '(') parens++;
      if (ch === ')') parens--;
      if (braces < 0 || parens < 0) break;
    }

    if (braces !== 0) {
      errors.push('Unbalanced curly braces { } detected in PHP snippet.');
    }
    if (parens !== 0) {
      errors.push('Unbalanced parentheses ( ) detected in PHP snippet.');
    }
    if (/\beval\s*\(/i.test(trimmed)) {
      warnings.push('Avoid eval() inside PHP snippets; write direct WordPress hooks instead.');
    }
  }

  if (type === 'css') {
    const open = (trimmed.match(/\{/g) || []).length;
    const close = (trimmed.match(/\}/g) || []).length;
    if (open !== close) {
      errors.push('Unbalanced CSS rule braces { } detected.');
    }
  }

  if (type === 'js') {
    if (/<\/?script\b/i.test(trimmed)) {
      warnings.push('<script> wrapper tags are added automatically when injected.');
    }
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
  };
}

function evaluateSingleRule(
  rule: SnippetConditionRule,
  context: SnippetSimulationContext
): boolean {
  let matches = false;
  switch (rule.field) {
    case 'login_status':
      matches = rule.value === 'logged_in' ? context.loggedIn : !context.loggedIn;
      break;
    case 'user_role':
      matches = context.userRole === rule.value;
      break;
    case 'page_type':
      matches = context.pageType === rule.value;
      break;
    case 'post_type':
      matches = (context.postType ?? 'post') === rule.value;
      break;
    case 'post_id': {
      const ids = rule.value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      matches = Boolean(context.postId && ids.includes(context.postId.trim()));
      break;
    }
    case 'url_contains': {
      const needle = rule.value.trim().toLowerCase();
      matches = needle.length > 0 && context.urlPath.toLowerCase().includes(needle);
      break;
    }
    case 'device':
      matches = context.device === rule.value;
      break;
    case 'day_of_week': {
      const days = rule.value
        .toLowerCase()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const currentDay = context.dayOfWeek ?? 'mon';
      matches = days.includes(currentDay);
      break;
    }
    case 'date_range': {
      const [start, end] = rule.value.split('..').map((s) => s.trim());
      const current = context.currentDate ?? '2026-12-06';
      matches =
        (!start || current >= start) && (!end || current <= end) && Boolean(start || end);
      break;
    }
    case 'time_range': {
      const [startT, endT] = rule.value.split('-').map((s) => s.trim());
      const currentT = context.currentTime ?? '12:00';
      matches =
        (!startT || currentT >= startT) && (!endT || currentT <= endT) && Boolean(startT || endT);
      break;
    }
  }
  return rule.operator === 'is' ? matches : !matches;
}

export function evaluateSnippetConditions(
  snippet: Pick<
    CodeSnippetRecord,
    'active' | 'location' | 'conditionMatch' | 'conditions' | 'conditionGroups'
  >,
  context: SnippetSimulationContext
): { willRun: boolean; reason: string } {
  if (context.safeModeActive) {
    return { willRun: false, reason: 'Paused by Safe Mode' };
  }
  if (!snippet.active) {
    return { willRun: false, reason: 'Snippet disabled' };
  }
  if (snippet.location === 'shortcode') {
    return { willRun: true, reason: 'Runs when shortcode is embedded' };
  }
  if (snippet.location === 'block_editor') {
    return context.isBlockEditor
      ? { willRun: true, reason: 'Loaded inside Gutenberg Block Editor' }
      : { willRun: false, reason: 'Block Editor only' };
  }
  if ((snippet.location === 'admin' || snippet.location === 'admin_footer') && !context.isAdmin) {
    return { willRun: false, reason: 'Admin-only location' };
  }
  if (
    (snippet.location === 'frontend' ||
      snippet.location === 'wp_head' ||
      snippet.location === 'wp_footer') &&
    context.isAdmin
  ) {
    return { willRun: false, reason: 'Frontend location' };
  }

  const groups = getEffectiveConditionGroups(snippet);
  if (groups.length === 0) {
    return { willRun: true, reason: 'Runs globally in target location' };
  }

  // OR across groups; AND within each group
  const matchedGroupIndex = groups.findIndex((group) =>
    group.rules.every((rule) => evaluateSingleRule(rule, context))
  );

  return matchedGroupIndex !== -1
    ? {
        willRun: true,
        reason: `Matched condition group ${matchedGroupIndex + 1} of ${groups.length}`,
      }
    : { willRun: false, reason: 'No condition group matched request' };
}

export function compileSnippetToFlatPhpFile(
  snippet: CodeSnippetRecord,
  storageDir = 'wp-content/bulkcraft-snippet-storage'
): { filePath: string; content: string } {
  const safeSlug = sanitizeSnippetSlug(snippet.slug || snippet.title);
  const cleanTitle = snippet.title.replace(/\*\//g, '').replace(/\r?\n/g, ' ').trim();
  const cleanDesc = snippet.description.replace(/\*\//g, '').replace(/\r?\n/g, ' ').trim();
  const cleanGroup = (snippet.group || 'General').replace(/\*\//g, '').trim();
  const cleanTags = snippet.tags.map((t) => t.trim()).filter(Boolean).join(', ');
  const cleanedCode = snippet.code.replace(/^\s*<\?php\s*/i, '').trim();
  const groups = getEffectiveConditionGroups(snippet);

  const headerLines = [
    '<?php',
    '/**',
    ` * @name        ${cleanTitle}`,
    ` * @description ${cleanDesc}`,
    ` * @group       ${cleanGroup}`,
    ` * @type        ${snippet.type}`,
    ` * @location    ${snippet.location}`,
    ` * @priority    ${snippet.priority}`,
    ` * @status      ${snippet.active ? 'published' : 'draft'}`,
    ` * @tags        ${cleanTags || 'general'}`,
    ...(snippet.location === 'shortcode' && snippet.shortcodeName
      ? [` * @shortcode   [${sanitizeShortcodeTag(snippet.shortcodeName)}]`]
      : []),
    ` * @conditions  ${JSON.stringify({ groups })}`,
    ' */',
    "if ( ! defined( 'ABSPATH' ) ) {",
    '\texit;',
    '}',
    '',
  ];

  let body = cleanedCode;
  if (snippet.type === 'css') {
    body = `// Injected directly as flat-file CSS (zero DB queries)\nreturn ${JSON.stringify(cleanedCode)};`;
  } else if (snippet.type === 'js') {
    body = `// Injected directly as flat-file JS (zero DB queries)\nreturn ${JSON.stringify(cleanedCode)};`;
  } else if (snippet.type === 'html') {
    body = `?>\n${cleanedCode}\n<?php`;
  }

  return {
    filePath: `${storageDir}/${safeSlug}.php`,
    content: `${headerLines.join('\n')}${body}\n`,
  };
}

export function compileStandaloneMuPluginPhp(params: {
  pluginSlug: string;
  storageFolder: string;
}): { filePath: string; content: string } {
  const cleanSlug = sanitizeSnippetSlug(params.pluginSlug || 'bulkcraft-plugin-installer');
  const cleanFolder = sanitizeSnippetSlug(params.storageFolder || 'bulkcraft-snippet-storage');
  const fnPrefix = cleanSlug.replace(/-/g, '_');

  return {
    filePath: `wp-content/mu-plugins/${cleanSlug}-snippets-standalone.php`,
    content: `<?php
/**
 * Plugin Name: BulkCraft Snippets Standalone Runner
 * Description: Zero-lock-in MU-plugin runner executing flat-file snippets from wp-content/${cleanFolder}/ even if the main plugin is deactivated.
 * Version:     1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

if ( defined( 'BULKCRAFT_SNIPPETS_SAFE_MODE' ) && BULKCRAFT_SNIPPETS_SAFE_MODE ) {
\treturn;
}

function ${fnPrefix}_standalone_boot_snippets() {
\t// Defer to the full BulkCraft plugin if it is currently active.
\tif ( defined( '${fnPrefix.toUpperCase()}_VERSION' ) ) {
\t\treturn;
\t}
\t$storage_dir = WP_CONTENT_DIR . DIRECTORY_SEPARATOR . '${cleanFolder}';
\t$index_file  = $storage_dir . DIRECTORY_SEPARATOR . 'index.php';
\tif ( ! is_file( $index_file ) || ! is_readable( $index_file ) ) {
\t\treturn;
\t}
\t$manifest = include $index_file;
\tif ( ! is_array( $manifest ) ) {
\t\treturn;
\t}
\tuasort( $manifest, function ( $a, $b ) {
\t\treturn (int) ( $a['priority'] ?? 10 ) <=> (int) ( $b['priority'] ?? 10 );
\t} );
\tforeach ( $manifest as $snippet ) {
\t\tif ( empty( $snippet['active'] ) || 'php' !== ( $snippet['type'] ?? '' ) ) {
\t\t\tcontinue;
\t\t}
\t\t$slug = sanitize_key( (string) ( $snippet['slug'] ?? '' ) );
\t\t$file = $storage_dir . DIRECTORY_SEPARATOR . $slug . '.php';
\t\tif ( '' !== $slug && is_file( $file ) ) {
\t\t\tinclude_once $file;
\t\t}
\t}
}
add_action( 'muplugins_loaded', '${fnPrefix}_standalone_boot_snippets', 20 );
`,
  };
}

export function exportSnippetsToJson(snippets: CodeSnippetRecord[]): string {
  return JSON.stringify(
    {
      schema: 'bulkcraft-fluentsnippets-v2',
      exportedAt: new Date().toISOString(),
      count: snippets.length,
      snippets: snippets.map((s) => ({
        slug: s.slug,
        title: s.title,
        description: s.description,
        group: s.group || 'General',
        type: s.type,
        location: s.location,
        priority: s.priority,
        tags: s.tags,
        active: s.active,
        shortcodeName: s.shortcodeName || '',
        shortcodeParams: s.shortcodeParams || [],
        conditionGroups: getEffectiveConditionGroups(s),
        code: s.code,
      })),
    },
    null,
    2
  );
}

const VALID_TYPES: SnippetCodeType[] = ['php', 'html', 'css', 'js'];
const VALID_LOCATIONS: SnippetRunLocation[] = [
  'everywhere',
  'frontend',
  'admin',
  'wp_head',
  'wp_footer',
  'admin_footer',
  'block_editor',
  'shortcode',
];

export function parseImportedSnippetsJson(rawJson: string): {
  snippets: CodeSnippetRecord[];
  errors: string[];
} {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { snippets: [], errors: ['Invalid JSON syntax. Please provide a valid snippet export file.'] };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { snippets?: unknown }).snippets)
      ? (parsed as { snippets: unknown[] }).snippets
      : null;

  if (!list) {
    return { snippets: [], errors: ['JSON must be an array or an object with a "snippets" array.'] };
  }

  const imported: CodeSnippetRecord[] = [];
  list.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      errors.push(`Entry #${idx + 1} is not an object.`);
      return;
    }
    const obj = entry as Record<string, unknown>;
    const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : `Imported Snippet ${idx + 1}`;
    const code = typeof obj.code === 'string' ? obj.code : '';
    if (!code.trim()) {
      errors.push(`Skipped "${title}": empty code.`);
      return;
    }
    const type: SnippetCodeType = VALID_TYPES.includes(obj.type as SnippetCodeType)
      ? (obj.type as SnippetCodeType)
      : 'php';
    const location: SnippetRunLocation = VALID_LOCATIONS.includes(
      obj.location as SnippetRunLocation
    )
      ? (obj.location as SnippetRunLocation)
      : 'everywhere';
    const rawGroups = Array.isArray(obj.conditionGroups)
      ? (obj.conditionGroups as SnippetConditionGroup[])
      : [];
    const rawParams = Array.isArray(obj.shortcodeParams)
      ? (obj.shortcodeParams as ShortcodeParamSpec[]).filter(
          (p) => p && typeof p.name === 'string' && p.name.trim()
        )
      : [];

    imported.push({
      id: `imp-${Date.now()}-${idx}`,
      slug: sanitizeSnippetSlug(typeof obj.slug === 'string' && obj.slug ? obj.slug : title),
      title,
      description: typeof obj.description === 'string' ? obj.description.trim() : '',
      group: typeof obj.group === 'string' && obj.group.trim() ? obj.group.trim() : 'General',
      type,
      location,
      priority: Math.max(1, Math.min(999, Number(obj.priority) || 10)),
      tags: Array.isArray(obj.tags)
        ? obj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : ['imported'],
      active: Boolean(obj.active),
      shortcodeName:
        typeof obj.shortcodeName === 'string' ? sanitizeShortcodeTag(obj.shortcodeName) : '',
      shortcodeParams: rawParams,
      conditionMatch: 'all',
      conditions: [],
      conditionGroups: rawGroups,
      code,
    });
  });

  return { snippets: imported, errors };
}

import type {
  DevKitModuleKey,
  GeneratedPluginFile,
  PluginBuildConfig,
} from '../types/plugin';
import { DEVKIT_MODULE_DESCRIPTORS } from './devkitPhpModules';

export interface WpAdminSubmenuSpec {
  key: DevKitModuleKey;
  submenuSuffix: string;
  menuTitle: string;
  renderMethod: string;
}

export const DEVKIT_ADMIN_SUBMENUS: WpAdminSubmenuSpec[] = [
  {
    key: 'codeSnippets',
    submenuSuffix: 'code-snippets',
    menuTitle: 'Code Snippets',
    renderMethod: 'render_code_snippets_page',
  },
  {
    key: 'debugLog',
    submenuSuffix: 'debug-log',
    menuTitle: 'Debug & Logs',
    renderMethod: 'render_debug_log_page',
  },
  {
    key: 'systemInfoCron',
    submenuSuffix: 'system-info',
    menuTitle: 'System & Cron',
    renderMethod: 'render_system_info_page',
  },
  {
    key: 'fileManager',
    submenuSuffix: 'file-manager',
    menuTitle: 'File Manager',
    renderMethod: 'render_file_manager_page',
  },
  {
    key: 'maintenanceDb',
    submenuSuffix: 'maintenance-db',
    menuTitle: 'Maintenance & DB',
    renderMethod: 'render_maintenance_db_page',
  },
  {
    key: 'userSwitching',
    submenuSuffix: 'user-switching',
    menuTitle: 'User Switching',
    renderMethod: 'render_user_switching_page',
  },
  {
    key: 'dateShortcodes',
    submenuSuffix: 'date-shortcodes',
    menuTitle: 'Date Shortcodes',
    renderMethod: 'render_date_shortcodes_page',
  },
  {
    key: 'disableComments',
    submenuSuffix: 'disable-comments',
    menuTitle: 'Disable Comments',
    renderMethod: 'render_disable_comments_page',
  },
];

function escapePhpSingle(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').trim();
}

export function generateAdminPagesPhpFile(params: {
  slug: string;
  actionPrefix: string;
  classPrefix: string;
  constPrefix: string;
  pluginName: string;
  defaultFavoritesUser: string;
  acceptedExtensions: string[];
  config: PluginBuildConfig;
}): GeneratedPluginFile {
  const {
    slug,
    actionPrefix,
    classPrefix,
    constPrefix,
    pluginName,
    defaultFavoritesUser,
    acceptedExtensions,
    config,
  } = params;
  const modules = config.modules;
  const safeName = escapePhpSingle(pluginName);

  const bundledCatalogPhp = DEVKIT_ADMIN_SUBMENUS.filter((spec) => modules[spec.key])
    .map((spec) => {
      const desc = DEVKIT_MODULE_DESCRIPTORS.find((d) => d.key === spec.key);
      return `\t\t\t'${spec.key}' => array(
\t\t\t\t'label'   => '${escapePhpSingle(desc ? desc.label : spec.menuTitle)}',
\t\t\t\t'menu'    => '${escapePhpSingle(spec.menuTitle)}',
\t\t\t\t'slug'    => '${slug}-${spec.submenuSuffix}',
\t\t\t\t'summary' => '${escapePhpSingle(desc ? desc.summary : '')}',
\t\t\t),`;
    })
    .join('\n');

  const extraRenderMethods: string[] = [];

  if (modules.codeSnippets) {
    extraRenderMethods.push(`
\tpublic static function render_code_snippets_page() {
\t\tself::require_cap( 'manage_options' );
\t\t$snippets      = array_values( ${classPrefix}_Code_Snippets::get_sorted_manifest() );
\t\t$standalone_on = ${classPrefix}_Code_Snippets::is_standalone_enabled();
\t\t$error_log     = ${classPrefix}_Code_Snippets::get_error_log();
\t\t$safe_mode_url = add_query_arg( 'bulkcraft_safe_mode', ${classPrefix}_Code_Snippets::get_safe_mode_token(), admin_url() );
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="code-snippets">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Code Snippets Manager', '${slug}' ),
\t\t\t\t__( 'Zero-database flat PHP snippets stored in wp-content with Standalone MU-Plugin mode, visual AND/OR logic, and Ctrl+Space smart hints.', '${slug}' ),
\t\t\t\t'code-snippets',
\t\t\t\t'<button type="button" class="button" id="bc-snip-export-btn">' . esc_html__( 'Export JSON', '${slug}' ) . '</button> <button type="button" class="button button-primary" id="bc-snip-new-header-btn">' . esc_html__( '+ New Snippet', '${slug}' ) . '</button>'
\t\t\t);
\t\t\t?>

\t\t\t<script type="application/json" id="bc-snip-manifest-data"><?php echo wp_json_encode( $snippets ); ?></script>

\t\t\t<div class="bc-snip-shell" id="bc-snip-shell">
\t\t\t\t<aside class="bc-snip-sidebar">
\t\t\t\t\t<div class="bc-snip-sidebar-head">
\t\t\t\t\t\t<div class="bc-snip-sidebar-top">
\t\t\t\t\t\t\t<strong class="bc-snip-count-label"><?php esc_html_e( 'Library', '${slug}' ); ?> (<span id="bc-snip-total-count"><?php echo esc_html( (string) count( $snippets ) ); ?></span>)</strong>
\t\t\t\t\t\t\t<button type="button" class="button button-small" id="bc-snip-new-btn"><?php esc_html_e( '+ New', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<input type="search" id="bc-snip-search" class="bc-input-full" placeholder="<?php esc_attr_e( 'Search snippets, slugs, tags...', '${slug}' ); ?>" />
\t\t\t\t\t\t<div class="bc-snip-filters-row">
\t\t\t\t\t\t\t<select id="bc-snip-filter-group">
\t\t\t\t\t\t\t\t<option value="all"><?php esc_html_e( 'All Groups', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t<option value="General">General</option>
\t\t\t\t\t\t\t\t<option value="Security">Security</option>
\t\t\t\t\t\t\t\t<option value="Performance">Performance</option>
\t\t\t\t\t\t\t\t<option value="WooCommerce">WooCommerce</option>
\t\t\t\t\t\t\t\t<option value="Styling &amp; Gutenberg">Styling &amp; Gutenberg</option>
\t\t\t\t\t\t\t\t<option value="Admin UX">Admin UX</option>
\t\t\t\t\t\t\t\t<option value="Marketing &amp; Shortcodes">Marketing &amp; Shortcodes</option>
\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t\t<select id="bc-snip-filter-type">
\t\t\t\t\t\t\t\t<option value="all"><?php esc_html_e( 'All Types', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t<option value="php">PHP</option>
\t\t\t\t\t\t\t\t<option value="html">HTML</option>
\t\t\t\t\t\t\t\t<option value="css">CSS</option>
\t\t\t\t\t\t\t\t<option value="js">JS</option>
\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bc-snip-list" id="bc-snip-sidebar-list"></div>
\t\t\t\t</aside>

\t\t\t\t<main class="bc-snip-workspace">
\t\t\t\t\t<div class="bc-snip-editor-bar">
\t\t\t\t\t\t<div class="bc-snip-title-wrap">
\t\t\t\t\t\t\t<input type="text" id="bc-snip-title" class="bc-snip-title-input" placeholder="<?php esc_attr_e( 'Untitled Snippet', '${slug}' ); ?>" />
\t\t\t\t\t\t\t<span id="bc-snip-dirty-status" class="bc-dirty-status"><?php esc_html_e( 'Saved', '${slug}' ); ?></span>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="bc-snip-bar-actions">
\t\t\t\t\t\t\t<label class="bc-switch-label" title="<?php esc_attr_e( 'Activate or pause this snippet', '${slug}' ); ?>">
\t\t\t\t\t\t\t\t<span class="bc-switch">
\t\t\t\t\t\t\t\t\t<input type="checkbox" id="bc-snip-active" checked />
\t\t\t\t\t\t\t\t\t<span class="bc-switch-track"></span>
\t\t\t\t\t\t\t\t</span>
\t\t\t\t\t\t\t\t<span id="bc-snip-active-label"><?php esc_html_e( 'Active', '${slug}' ); ?></span>
\t\t\t\t\t\t\t</label>
\t\t\t\t\t\t\t<button type="button" class="button" id="bc-snip-expand-btn"><?php esc_html_e( 'Expand', '${slug}' ); ?></button>
\t\t\t\t\t\t\t<button type="button" class="button button-link-delete" id="bc-snip-delete-current" disabled><?php esc_html_e( 'Delete', '${slug}' ); ?></button>
\t\t\t\t\t\t\t<button type="button" class="button button-primary" id="bc-snip-save-btn"><?php esc_html_e( 'Save Snippet (Ctrl+S)', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>

\t\t\t\t\t<div class="bc-tabs" role="tablist">
\t\t\t\t\t\t<button type="button" class="bc-tab is-active" data-bc-tab-group="snip" data-bc-tab="code"><?php esc_html_e( 'Code & Target', '${slug}' ); ?></button>
\t\t\t\t\t\t<button type="button" class="bc-tab" data-bc-tab-group="snip" data-bc-tab="conditions"><?php esc_html_e( 'Conditions & Schedule', '${slug}' ); ?></button>
\t\t\t\t\t\t<button type="button" class="bc-tab" data-bc-tab-group="snip" data-bc-tab="ops"><?php esc_html_e( 'Standalone, Import & Logs', '${slug}' ); ?></button>
\t\t\t\t\t</div>

\t\t\t\t\t<div class="bc-tab-pane is-active" data-bc-pane-group="snip" data-bc-pane="code">
\t\t\t\t\t\t<div class="bc-meta-strip">
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label for="bc-snip-slug"><?php esc_html_e( 'File Slug', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<input type="text" id="bc-snip-slug" placeholder="auto-from-title" />
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell bc-meta-sm">
\t\t\t\t\t\t\t\t<label for="bc-snip-type"><?php esc_html_e( 'Language', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<select id="bc-snip-type">
\t\t\t\t\t\t\t\t\t<option value="php">PHP</option>
\t\t\t\t\t\t\t\t\t<option value="html">HTML + PHP</option>
\t\t\t\t\t\t\t\t\t<option value="css">CSS</option>
\t\t\t\t\t\t\t\t\t<option value="js">JavaScript</option>
\t\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label for="bc-snip-location"><?php esc_html_e( 'Run Location', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<select id="bc-snip-location">
\t\t\t\t\t\t\t\t\t<option value="everywhere"><?php esc_html_e( 'Run Everywhere', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="frontend"><?php esc_html_e( 'Frontend Only', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="admin"><?php esc_html_e( 'WP Admin Only', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="wp_head"><?php esc_html_e( 'Site Header (wp_head)', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="wp_footer"><?php esc_html_e( 'Site Footer (wp_footer)', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="admin_footer"><?php esc_html_e( 'WP Admin Footer (admin_footer)', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="block_editor"><?php esc_html_e( 'Gutenberg Block Editor CSS/JS', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="shortcode"><?php esc_html_e( 'Shortcode (Custom or [bulkcraft_snippet])', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label for="bc-snip-group"><?php esc_html_e( 'Group', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<select id="bc-snip-group">
\t\t\t\t\t\t\t\t\t<option value="General">General</option>
\t\t\t\t\t\t\t\t\t<option value="Security">Security</option>
\t\t\t\t\t\t\t\t\t<option value="Performance">Performance</option>
\t\t\t\t\t\t\t\t\t<option value="WooCommerce">WooCommerce</option>
\t\t\t\t\t\t\t\t\t<option value="Styling &amp; Gutenberg">Styling &amp; Gutenberg</option>
\t\t\t\t\t\t\t\t\t<option value="Admin UX">Admin UX</option>
\t\t\t\t\t\t\t\t\t<option value="Marketing &amp; Shortcodes">Marketing &amp; Shortcodes</option>
\t\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell bc-meta-xs">
\t\t\t\t\t\t\t\t<label for="bc-snip-priority"><?php esc_html_e( 'Priority', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<input type="number" id="bc-snip-priority" value="10" min="1" max="999" />
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label for="bc-snip-tags"><?php esc_html_e( 'Tags', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<input type="text" id="bc-snip-tags" placeholder="seo, checkout" />
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>

\t\t\t\t\t\t<div class="bc-shortcode-strip" id="bc-snip-shortcode-row" hidden>
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label for="bc-snip-shortcode-name"><?php esc_html_e( 'Custom Shortcode Tag', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<input type="text" id="bc-snip-shortcode-name" placeholder="promo_callout" />
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label for="bc-snip-shortcode-params"><?php esc_html_e( 'Default Attributes (key=value, ...)', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<input type="text" id="bc-snip-shortcode-params" placeholder="heading=Hello, cta=Shop Now" />
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-meta-cell">
\t\t\t\t\t\t\t\t<label><?php esc_html_e( 'Usage Preview', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<code id="bc-snip-shortcode-preview" class="bc-code-inline">[bulkcraft_snippet slug="..."]</code>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>

\t\t\t\t\t\t<div class="bc-editor-surface bc-cm-dark">
\t\t\t\t\t\t\t<div class="bc-editor-caption">
\t\t\t\t\t\t\t\t<span id="bc-snip-file-path" class="bulkcraft-mono">wp-content/bulkcraft-snippets/new-snippet.php</span>
\t\t\t\t\t\t\t\t<span><?php esc_html_e( 'Ctrl+Space for WordPress/PHP/JS/CSS hints · Ctrl+S to Save', '${slug}' ); ?></span>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<textarea id="bc-snip-code" class="bulkcraft-code-editor" rows="18" placeholder="// Write PHP, CSS, JS, or HTML here..."></textarea>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>

\t\t\t\t\t<div class="bc-tab-pane" data-bc-pane-group="snip" data-bc-pane="conditions" hidden>
\t\t\t\t\t\t<div class="bc-pane-pad">
\t\t\t\t\t\t\t<div class="bc-section-head">
\t\t\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t\t\t<h3><?php esc_html_e( 'Visual AND/OR Conditional Logic', '${slug}' ); ?></h3>
\t\t\t\t\t\t\t\t\t<p class="description"><?php esc_html_e( 'Rules inside a group must ALL match (AND). Multiple groups match if ANY group succeeds (OR). Leave empty to run unconditionally.', '${slug}' ); ?></p>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t<button type="button" class="button" id="bc-cond-add-group"><?php esc_html_e( '+ Add OR Group', '${slug}' ); ?></button>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div id="bc-cond-groups-container" class="bc-cond-groups"></div>

\t\t\t\t\t\t\t<div class="bc-schedule-box">
\t\t\t\t\t\t\t\t<h3><?php esc_html_e( 'Date Window Schedule (Optional)', '${slug}' ); ?></h3>
\t\t\t\t\t\t\t\t<div class="bc-grid-2">
\t\t\t\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t\t\t\t<label for="bc-snip-schedule-start"><?php esc_html_e( 'Start Date (YYYY-MM-DD)', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t\t\t<input type="date" id="bc-snip-schedule-start" class="bc-input-full" />
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t\t\t\t<label for="bc-snip-schedule-end"><?php esc_html_e( 'End Date (YYYY-MM-DD)', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t\t\t<input type="date" id="bc-snip-schedule-end" class="bc-input-full" />
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t</div>

\t\t\t\t\t\t\t<details class="bc-raw-json-details">
\t\t\t\t\t\t\t\t<summary><?php esc_html_e( 'Advanced: View or edit raw conditionGroups JSON', '${slug}' ); ?></summary>
\t\t\t\t\t\t\t\t<textarea id="bc-snip-conditions" rows="5" class="bulkcraft-code-editor" placeholder="[]"></textarea>
\t\t\t\t\t\t\t</details>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>

\t\t\t\t\t<div class="bc-tab-pane" data-bc-pane-group="snip" data-bc-pane="ops" hidden>
\t\t\t\t\t\t<div class="bc-pane-pad">
\t\t\t\t\t\t\t<div class="bc-grid-2">
\t\t\t\t\t\t\t\t<div class="bc-subpanel">
\t\t\t\t\t\t\t\t\t<h3><?php esc_html_e( 'Standalone MU-Plugin Mode', '${slug}' ); ?></h3>
\t\t\t\t\t\t\t\t\t<p class="description"><?php esc_html_e( 'Writes a lightweight Must-Use bootstrap in wp-content/mu-plugins/ so active flat-file snippets keep executing even if this plugin is deactivated.', '${slug}' ); ?></p>
\t\t\t\t\t\t\t\t\t<div class="bulkcraft-inline-form">
\t\t\t\t\t\t\t\t\t\t<strong id="bc-standalone-state"><?php echo $standalone_on ? esc_html__( 'Enabled (wp-content/mu-plugins/)', '${slug}' ) : esc_html__( 'Disabled', '${slug}' ); ?></strong>
\t\t\t\t\t\t\t\t\t\t<button type="button" class="button" id="bc-snip-standalone-btn" data-enabled="<?php echo $standalone_on ? '1' : '0'; ?>"><?php echo $standalone_on ? esc_html__( 'Disable Standalone', '${slug}' ) : esc_html__( 'Enable Standalone', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t\t<hr />
\t\t\t\t\t\t\t\t\t<h4><?php esc_html_e( 'Safe Mode Recovery', '${slug}' ); ?></h4>
\t\t\t\t\t\t\t\t\t<div class="bc-copy-row">
\t\t\t\t\t\t\t\t\t\t<code id="bc-safe-mode-url"><?php echo esc_html( $safe_mode_url ); ?></code>
\t\t\t\t\t\t\t\t\t\t<button type="button" class="button button-small bc-copy-btn" data-copy-target="bc-safe-mode-url"><?php esc_html_e( 'Copy URL', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t\t<div class="bc-copy-row">
\t\t\t\t\t\t\t\t\t\t<code id="bc-safe-mode-const">define( 'BULKCRAFT_SNIPPETS_SAFE_MODE', true );</code>
\t\t\t\t\t\t\t\t\t\t<button type="button" class="button button-small bc-copy-btn" data-copy-target="bc-safe-mode-const"><?php esc_html_e( 'Copy Constant', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t</div>

\t\t\t\t\t\t\t\t<div class="bc-subpanel">
\t\t\t\t\t\t\t\t\t<h3><?php esc_html_e( 'JSON Library Import / Export', '${slug}' ); ?></h3>
\t\t\t\t\t\t\t\t\t<p class="description"><?php esc_html_e( 'Migrate snippets between staging and production without touching the database.', '${slug}' ); ?></p>
\t\t\t\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t\t\t\t<label for="bc-snip-import-json"><?php esc_html_e( 'Paste Exported Snippets JSON', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t\t\t<textarea id="bc-snip-import-json" rows="5" class="bulkcraft-code-editor" placeholder='{"snippets":[...]}'></textarea>
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t\t<div class="bulkcraft-actions">
\t\t\t\t\t\t\t\t\t\t<button type="button" class="button button-primary" id="bc-snip-import-run"><?php esc_html_e( 'Import Library', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t\t\t<button type="button" class="button" id="bc-snip-export-btn-2"><?php esc_html_e( 'Download Library JSON', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t</div>

\t\t\t\t\t\t\t<div class="bc-subpanel" style="margin-top:14px;">
\t\t\t\t\t\t\t\t<div class="bc-section-head">
\t\t\t\t\t\t\t\t\t<h3><?php esc_html_e( 'Fatal-Error Log (error-log.php)', '${slug}' ); ?></h3>
\t\t\t\t\t\t\t\t\t<button type="button" class="button button-small" id="bc-snip-clear-log"><?php esc_html_e( 'Clear Log', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t<div class="bulkcraft-table-scroll">
\t\t\t\t\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'Snippet', '${slug}' ); ?></th><th><?php esc_html_e( 'Error', '${slug}' ); ?></th><th><?php esc_html_e( 'Time', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t\t\t\t\t\t<tbody id="bc-snip-error-log">
\t\t\t\t\t\t\t\t\t\t\t<?php if ( empty( $error_log ) ) : ?>
\t\t\t\t\t\t\t\t\t\t\t\t<tr><td colspan="3"><?php esc_html_e( 'No fatal snippet errors recorded.', '${slug}' ); ?></td></tr>
\t\t\t\t\t\t\t\t\t\t\t<?php else : ?>
\t\t\t\t\t\t\t\t\t\t\t\t<?php foreach ( $error_log as $err ) : ?>
\t\t\t\t\t\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t\t\t\t\t\t<td><code><?php echo esc_html( $err['snippetSlug'] ?? '' ); ?>.php</code></td>
\t\t\t\t\t\t\t\t\t\t\t\t\t\t<td><?php echo esc_html( $err['message'] ?? '' ); ?></td>
\t\t\t\t\t\t\t\t\t\t\t\t\t\t<td class="bulkcraft-mono"><?php echo esc_html( $err['occurredAt'] ?? '' ); ?></td>
\t\t\t\t\t\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t\t\t\t\t</tbody>
\t\t\t\t\t\t\t\t\t</table>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t</main>
\t\t\t</div>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.debugLog) {
    extraRenderMethods.push(`
\tpublic static function render_debug_log_page() {
\t\tself::require_cap( 'manage_options' );
\t\t$flags = ${classPrefix}_Debug_Manager::get_flags();
\t\t$log   = ${classPrefix}_Debug_Manager::read_debug_log();
\t\t$lines = is_array( $log ) && isset( $log['lines'] ) ? $log['lines'] : array();
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="debug-log">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Debug & Error Log Viewer', '${slug}' ),
\t\t\t\t__( 'Toggle WordPress debug constants safely (creates a timestamped wp-config.php backup before writing) and inspect or clear wp-content/debug.log.', '${slug}' ),
\t\t\t\t'debug-log',
\t\t\t\t'<button type="button" class="button button-primary" id="bc-save-debug-flags">' . esc_html__( 'Save wp-config.php Flags', '${slug}' ) . '</button>'
\t\t\t);
\t\t\t?>

\t\t\t<div class="bc-split-sidebar">
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<h2><?php esc_html_e( 'wp-config.php Flags', '${slug}' ); ?></h2>
\t\t\t\t\t<div class="bc-toggle-list">
\t\t\t\t\t\t<label class="bc-toggle-row"><span><code>WP_DEBUG</code><small><?php esc_html_e( 'Enable PHP error reporting', '${slug}' ); ?></small></span><span class="bc-switch"><input type="checkbox" id="bc-flag-WP_DEBUG" <?php checked( $flags['WP_DEBUG'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t<label class="bc-toggle-row"><span><code>WP_DEBUG_LOG</code><small><?php esc_html_e( 'Write errors to wp-content/debug.log', '${slug}' ); ?></small></span><span class="bc-switch"><input type="checkbox" id="bc-flag-WP_DEBUG_LOG" <?php checked( $flags['WP_DEBUG_LOG'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t<label class="bc-toggle-row"><span><code>WP_DEBUG_DISPLAY</code><small><?php esc_html_e( 'Display notices on frontend HTML', '${slug}' ); ?></small></span><span class="bc-switch"><input type="checkbox" id="bc-flag-WP_DEBUG_DISPLAY" <?php checked( $flags['WP_DEBUG_DISPLAY'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t<label class="bc-toggle-row"><span><code>SCRIPT_DEBUG</code><small><?php esc_html_e( 'Load unminified core JS/CSS', '${slug}' ); ?></small></span><span class="bc-switch"><input type="checkbox" id="bc-flag-SCRIPT_DEBUG" <?php checked( $flags['SCRIPT_DEBUG'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t</div>
\t\t\t\t</section>

\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2><?php esc_html_e( 'wp-content/debug.log', '${slug}' ); ?></h2>
\t\t\t\t\t\t<div class="bulkcraft-actions">
\t\t\t\t\t\t\t<input type="search" id="bc-debug-filter" placeholder="<?php esc_attr_e( 'Filter log lines...', '${slug}' ); ?>" />
\t\t\t\t\t\t\t<button type="button" class="button" id="bc-debug-refresh"><?php esc_html_e( 'Refresh', '${slug}' ); ?></button>
\t\t\t\t\t\t\t<button type="button" class="button button-link-delete" id="bc-debug-clear"><?php esc_html_e( 'Clear Log', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<pre id="bc-debug-output" class="bulkcraft-log-box"><?php echo esc_html( ! empty( $lines ) ? implode( "\\n", $lines ) : __( 'No entries found in wp-content/debug.log.', '${slug}' ) ); ?></pre>
\t\t\t\t</section>
\t\t\t</div>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.systemInfoCron) {
    extraRenderMethods.push(`
\tpublic static function render_system_info_page() {
\t\tself::require_cap( 'manage_options' );
\t\t$env   = ${classPrefix}_System_Info::collect_environment();
\t\t$crons = ${classPrefix}_System_Info::list_cron_events();
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="system-info">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'System Info & WP-Cron Inspector', '${slug}' ),
\t\t\t\t__( 'Inspect PHP, database, and memory limits alongside scheduled WP-Cron hooks with one-click manual execution.', '${slug}' ),
\t\t\t\t'system-info'
\t\t\t);
\t\t\t?>

\t\t\t<div class="bc-split-sidebar">
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<h2><?php esc_html_e( 'Server & WordPress Environment', '${slug}' ); ?></h2>
\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t<tbody>
\t\t\t\t\t\t\t<tr><td><strong>WordPress</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['wordpress_version'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>PHP</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['php_version'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>Database</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['database_version'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>Server</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['server_software'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>WP Memory</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['wp_memory_limit'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>PHP Memory</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['php_memory_limit'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>Upload Max</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['upload_max_filesize'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>Post Max</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['post_max_size'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>Max Exec</strong></td><td class="bulkcraft-mono"><?php echo esc_html( $env['max_execution_time'] ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><strong>Extensions</strong></td><td class="bulkcraft-mono">
\t\t\t\t\t\t\t\t<?php
\t\t\t\t\t\t\t\t$ext_labels = array();
\t\t\t\t\t\t\t\tforeach ( $env['extensions'] as $k => $loaded ) {
\t\t\t\t\t\t\t\t\t$ext_labels[] = strtoupper( $k ) . ': ' . ( $loaded ? 'OK' : 'Missing' );
\t\t\t\t\t\t\t\t}
\t\t\t\t\t\t\t\techo esc_html( implode( ' · ', $ext_labels ) );
\t\t\t\t\t\t\t\t?>
\t\t\t\t\t\t\t</td></tr>
\t\t\t\t\t\t</tbody>
\t\t\t\t\t</table>
\t\t\t\t</section>

\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2><?php esc_html_e( 'Scheduled WP-Cron Events', '${slug}' ); ?> (<?php echo esc_html( (string) count( $crons ) ); ?>)</h2>
\t\t\t\t\t\t<input type="search" class="bc-table-filter" data-filter-table="bc-cron-tbody" placeholder="<?php esc_attr_e( 'Filter cron hooks...', '${slug}' ); ?>" />
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-table-scroll">
\t\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t\t<thead>
\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Hook', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Schedule', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Next Run', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Action', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t</thead>
\t\t\t\t\t\t\t<tbody id="bc-cron-tbody">
\t\t\t\t\t\t\t\t<?php foreach ( $crons as $ev ) : ?>
\t\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t\t<td><code><?php echo esc_html( $ev['hook'] ); ?></code></td>
\t\t\t\t\t\t\t\t\t\t<td><?php echo esc_html( $ev['schedule'] ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td class="bulkcraft-mono"><?php echo esc_html( $ev['next_run'] ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td><button type="button" class="button button-small bc-run-cron" data-hook="<?php echo esc_attr( $ev['hook'] ); ?>"><?php esc_html_e( 'Run Now', '${slug}' ); ?></button></td>
\t\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t\t\t</tbody>
\t\t\t\t\t\t</table>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t</div>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.fileManager) {
    extraRenderMethods.push(`
\tpublic static function render_file_manager_page() {
\t\tself::require_cap( 'manage_options' );
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="file-manager">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Protected wp-content File Manager', '${slug}' ),
\t\t\t\t__( 'Confined strictly to wp-content. Files open read-only; unlocking and saving creates an automatic .bulkcraft.bak backup for instant restore.', '${slug}' ),
\t\t\t\t'file-manager'
\t\t\t);
\t\t\t?>

\t\t\t<div class="bc-split-sidebar">
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2><?php esc_html_e( 'Directory', '${slug}' ); ?></h2>
\t\t\t\t\t\t<button type="button" class="button button-small" id="bc-fm-up"><?php esc_html_e( 'Parent Folder', '${slug}' ); ?></button>
\t\t\t\t\t</div>
\t\t\t\t\t<p class="bulkcraft-mono bc-path-bar">wp-content/<span id="bc-fm-cwd"></span></p>
\t\t\t\t\t<div class="bulkcraft-table-scroll">
\t\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'Name', '${slug}' ); ?></th><th><?php esc_html_e( 'Size', '${slug}' ); ?></th><th><?php esc_html_e( 'Action', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t\t\t<tbody id="bc-fm-list"></tbody>
\t\t\t\t\t\t</table>
\t\t\t\t\t</div>
\t\t\t\t</section>

\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2 id="bc-fm-file-title"><?php esc_html_e( 'Select a file to inspect', '${slug}' ); ?></h2>
\t\t\t\t\t\t<div class="bulkcraft-actions">
\t\t\t\t\t\t\t<button type="button" class="button" id="bc-fm-unlock" disabled><?php esc_html_e( 'Unlock Editing', '${slug}' ); ?></button>
\t\t\t\t\t\t\t<button type="button" class="button button-primary" id="bc-fm-save" disabled><?php esc_html_e( 'Save Changes', '${slug}' ); ?></button>
\t\t\t\t\t\t\t<button type="button" class="button" id="bc-fm-restore" disabled><?php esc_html_e( 'Restore Original', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bc-cm-dark">
\t\t\t\t\t\t<textarea id="bc-fm-editor" class="bulkcraft-code-editor" rows="20" readonly placeholder="<?php esc_attr_e( 'Click any editable file in wp-content on the left to inspect its contents.', '${slug}' ); ?>"></textarea>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t</div>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.maintenanceDb) {
    extraRenderMethods.push(`
\tpublic static function render_maintenance_db_page() {
\t\tself::require_cap( 'manage_options' );
\t\t$maint  = ${classPrefix}_Site_Utilities::get_maintenance_settings();
\t\t$tables = ${classPrefix}_Site_Utilities::list_database_tables();
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="maintenance-db">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Maintenance Mode & Database Viewer', '${slug}' ),
\t\t\t\t__( 'Serve a clean HTTP 503 maintenance screen to visitors (administrators bypass automatically) and browse WordPress database tables read-only.', '${slug}' ),
\t\t\t\t'maintenance-db'
\t\t\t);
\t\t\t?>

\t\t\t<div class="bc-split-sidebar">
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<h2><?php esc_html_e( 'HTTP 503 Maintenance Mode', '${slug}' ); ?></h2>
\t\t\t\t\t<label class="bc-toggle-row" style="margin-bottom:12px;">
\t\t\t\t\t\t<span><strong><?php esc_html_e( 'Enable Maintenance Mode', '${slug}' ); ?></strong><small><?php esc_html_e( 'Admins always bypass automatically', '${slug}' ); ?></small></span>
\t\t\t\t\t\t<span class="bc-switch"><input type="checkbox" id="bc-maint-enabled" <?php checked( $maint['enabled'] ); ?> /><span class="bc-switch-track"></span></span>
\t\t\t\t\t</label>
\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t<label for="bc-maint-heading"><?php esc_html_e( 'Headline', '${slug}' ); ?></label>
\t\t\t\t\t\t<input type="text" id="bc-maint-heading" class="bc-input-full" value="<?php echo esc_attr( $maint['heading'] ); ?>" />
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t<label for="bc-maint-message"><?php esc_html_e( 'Message', '${slug}' ); ?></label>
\t\t\t\t\t\t<textarea id="bc-maint-message" rows="3"><?php echo esc_textarea( $maint['message'] ); ?></textarea>
\t\t\t\t\t</div>
\t\t\t\t\t<button type="button" class="button button-primary" id="bc-maint-save"><?php esc_html_e( 'Save Maintenance Settings', '${slug}' ); ?></button>
\t\t\t\t</section>

\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2><?php esc_html_e( 'Database Tables', '${slug}' ); ?> (<?php echo esc_html( (string) count( $tables ) ); ?>)</h2>
\t\t\t\t\t\t<input type="search" class="bc-table-filter" data-filter-table="bc-db-tables-tbody" placeholder="<?php esc_attr_e( 'Filter tables...', '${slug}' ); ?>" />
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-table-scroll">
\t\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'Table', '${slug}' ); ?></th><th><?php esc_html_e( 'Rows', '${slug}' ); ?></th><th><?php esc_html_e( 'Size', '${slug}' ); ?></th><th><?php esc_html_e( 'Inspect', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t\t\t<tbody id="bc-db-tables-tbody">
\t\t\t\t\t\t\t\t<?php foreach ( $tables as $tbl ) : ?>
\t\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t\t<td><code><?php echo esc_html( $tbl['name'] ); ?></code></td>
\t\t\t\t\t\t\t\t\t\t<td class="bulkcraft-mono"><?php echo esc_html( number_format_i18n( $tbl['rows'] ) ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td class="bulkcraft-mono"><?php echo esc_html( size_format( $tbl['sizeBytes'] ) ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td><button type="button" class="button button-small bc-browse-table" data-table="<?php echo esc_attr( $tbl['name'] ); ?>"><?php esc_html_e( 'Browse', '${slug}' ); ?></button></td>
\t\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t\t\t</tbody>
\t\t\t\t\t\t</table>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t</div>

\t\t\t<section class="bulkcraft-panel bulkcraft-queue-panel" id="bc-db-rows-panel" hidden>
\t\t\t\t<h2 id="bc-db-rows-title"><?php esc_html_e( 'Table Preview', '${slug}' ); ?></h2>
\t\t\t\t<div class="bulkcraft-table-scroll"><table class="widefat striped bc-compact-table" id="bc-db-rows-table"></table></div>
\t\t\t</section>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.userSwitching) {
    extraRenderMethods.push(`
\tpublic static function render_user_switching_page() {
\t\tself::require_cap( 'list_users' );
\t\t$old_user   = ${classPrefix}_User_Switching::get_old_user();
\t\t$current_id = get_current_user_id();
\t\t$users      = get_users( array( 'number' => 100, 'orderby' => 'ID', 'order' => 'ASC' ) );
\t\t$switch_off = wp_nonce_url( add_query_arg( array( 'bc_switch_action' => 'switch_off' ), admin_url() ), 'bc_switch_off' );
\t\t$header_cta = $old_user
\t\t\t? '<a class="button button-primary" href="' . esc_url( wp_nonce_url( add_query_arg( array( 'bc_switch_action' => 'switch_back' ), admin_url() ), 'bc_switch_back' ) ) . '">' . esc_html( sprintf( __( 'Switch Back to %s', '${slug}' ), $old_user->display_name ) ) . '</a>'
\t\t\t: '<a class="button button-secondary" href="' . esc_url( $switch_off ) . '">' . esc_html__( 'Switch Off (Logged-Out View)', '${slug}' ) . '</a>';
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="user-switching">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'User Switching', '${slug}' ),
\t\t\t\t__( 'Switch into any WordPress user account or Switch Off to browse logged-out while keeping a signed HttpOnly switch-back cookie.', '${slug}' ),
\t\t\t\t'user-switching',
\t\t\t\t$header_cta . ' <a class="button" href="' . esc_url( admin_url( 'users.php' ) ) . '">' . esc_html__( 'Users Table', '${slug}' ) . '</a>'
\t\t\t);
\t\t\t?>

\t\t\t<section class="bulkcraft-panel">
\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t<h2><?php esc_html_e( 'WordPress Accounts', '${slug}' ); ?> (<?php echo esc_html( (string) count( $users ) ); ?>)</h2>
\t\t\t\t\t<input type="search" class="bc-table-filter" data-filter-table="bc-users-tbody" placeholder="<?php esc_attr_e( 'Filter by name, login, email, role...', '${slug}' ); ?>" />
\t\t\t\t</div>
\t\t\t\t<div class="bulkcraft-table-scroll">
\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'User', '${slug}' ); ?></th><th><?php esc_html_e( 'Email', '${slug}' ); ?></th><th><?php esc_html_e( 'Role', '${slug}' ); ?></th><th><?php esc_html_e( 'Action', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t\t<tbody id="bc-users-tbody">
\t\t\t\t\t\t\t<?php foreach ( $users as $u ) : ?>
\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t<td><strong><?php echo esc_html( $u->display_name ); ?></strong> <code><?php echo esc_html( $u->user_login ); ?></code></td>
\t\t\t\t\t\t\t\t\t<td><?php echo esc_html( $u->user_email ); ?></td>
\t\t\t\t\t\t\t\t\t<td><?php echo esc_html( implode( ', ', (array) $u->roles ) ); ?></td>
\t\t\t\t\t\t\t\t\t<td>
\t\t\t\t\t\t\t\t\t\t<?php if ( (int) $u->ID === (int) $current_id ) : ?>
\t\t\t\t\t\t\t\t\t\t\t<strong><?php esc_html_e( 'Current Session', '${slug}' ); ?></strong>
\t\t\t\t\t\t\t\t\t\t<?php elseif ( current_user_can( 'edit_user', $u->ID ) ) : ?>
\t\t\t\t\t\t\t\t\t\t\t<?php $to_url = wp_nonce_url( add_query_arg( array( 'bc_switch_action' => 'switch_to', 'user_id' => $u->ID ), admin_url() ), 'bc_switch_to_' . $u->ID ); ?>
\t\t\t\t\t\t\t\t\t\t\t<a class="button button-small" href="<?php echo esc_url( $to_url ); ?>"><?php esc_html_e( 'Switch To', '${slug}' ); ?></a>
\t\t\t\t\t\t\t\t\t\t<?php else : ?>
\t\t\t\t\t\t\t\t\t\t\t<span class="description"><?php esc_html_e( 'No permission', '${slug}' ); ?></span>
\t\t\t\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t\t\t\t</td>
\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t\t</tbody>
\t\t\t\t\t</table>
\t\t\t\t</div>
\t\t\t</section>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.dateShortcodes) {
    extraRenderMethods.push(`
\tpublic static function render_date_shortcodes_page() {
\t\tself::require_cap();
\t\t$catalog = array(
\t\t\tarray( '[y]', __( 'Current 4-digit year', '${slug}' ) ),
\t\t\tarray( '[year offset="+1"]', __( 'Next year using offset', '${slug}' ) ),
\t\t\tarray( '[m]', __( 'Current month name', '${slug}' ) ),
\t\t\tarray( '[d]', __( 'Current day of month', '${slug}' ) ),
\t\t\tarray( '[dmy format="F j, Y"]', __( 'Full formatted date', '${slug}' ) ),
\t\t\tarray( '[c]', __( 'Copyright symbol', '${slug}' ) ),
\t\t\tarray( '[cc]', __( 'Word "Copyright"', '${slug}' ) ),
\t\t\tarray( '[cy]', __( 'Copyright + current year', '${slug}' ) ),
\t\t\tarray( '[cyy year="2020"]', __( 'Copyright year range', '${slug}' ) ),
\t\t\tarray( '[r]', __( 'Registered trademark symbol', '${slug}' ) ),
\t\t\tarray( '[tm]', __( 'Trademark symbol', '${slug}' ) ),
\t\t\tarray( '[sm]', __( 'Service mark symbol', '${slug}' ) ),
\t\t\tarray( '[site_title]', __( 'Site title from Settings', '${slug}' ) ),
\t\t\tarray( '[show_user_ip]', __( 'Validated visitor IP', '${slug}' ) ),
\t\t);
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="date-shortcodes">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Current Year, Date & Symbol Shortcodes', '${slug}' ),
\t\t\t\t__( 'Copy any shortcode below into posts, pages, widgets, or WordPress menus. Values on the right show live site output.', '${slug}' ),
\t\t\t\t'date-shortcodes'
\t\t\t);
\t\t\t?>
\t\t\t<section class="bulkcraft-panel">
\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'Shortcode', '${slug}' ); ?></th><th><?php esc_html_e( 'Description', '${slug}' ); ?></th><th><?php esc_html_e( 'Live Output', '${slug}' ); ?></th><th><?php esc_html_e( 'Copy', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t<tbody>
\t\t\t\t\t\t<?php foreach ( $catalog as $idx => $entry ) : ?>
\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t<td><code id="bc-sc-<?php echo esc_attr( (string) $idx ); ?>"><?php echo esc_html( $entry[0] ); ?></code></td>
\t\t\t\t\t\t\t\t<td><?php echo esc_html( $entry[1] ); ?></td>
\t\t\t\t\t\t\t\t<td><strong><?php echo esc_html( do_shortcode( $entry[0] ) ); ?></strong></td>
\t\t\t\t\t\t\t\t<td><button type="button" class="button button-small bc-copy-btn" data-copy-target="bc-sc-<?php echo esc_attr( (string) $idx ); ?>"><?php esc_html_e( 'Copy', '${slug}' ); ?></button></td>
\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t</tbody>
\t\t\t\t</table>
\t\t\t</section>
\t\t</div>
\t\t<?php
\t}`);
  }

  if (modules.disableComments) {
    extraRenderMethods.push(`
\tpublic static function render_disable_comments_page() {
\t\tself::require_cap( 'manage_options' );
\t\t$settings = ${classPrefix}_Disable_Comments::get_settings();
\t\t$counts   = ${classPrefix}_Disable_Comments::get_comment_counts();
\t\t$pt_list  = array(
\t\t\t'post'       => __( 'Posts', '${slug}' ),
\t\t\t'page'       => __( 'Pages', '${slug}' ),
\t\t\t'attachment' => __( 'Media Attachments', '${slug}' ),
\t\t\t'product'    => __( 'WooCommerce Products', '${slug}' ),
\t\t);
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="disable-comments">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Disable Comments & Spam Hardening', '${slug}' ),
\t\t\t\t__( 'Disable WordPress comments sitewide or per post type, block REST/XML-RPC comment endpoints, and bulk-purge stored comments.', '${slug}' ),
\t\t\t\t'disable-comments',
\t\t\t\t'<button type="button" class="button button-primary" id="bc-dc-save-btn">' . esc_html__( 'Save Rules', '${slug}' ) . '</button>'
\t\t\t);
\t\t\t?>

\t\t\t<div class="bc-grid-2">
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<h2><?php esc_html_e( 'Comment Blocking Rules', '${slug}' ); ?></h2>
\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t<label><input type="radio" name="bc_dc_mode" value="everywhere" <?php checked( $settings['mode'], 'everywhere' ); ?> /> <strong><?php esc_html_e( 'Everywhere (Entire Website)', '${slug}' ); ?></strong></label>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t<label><input type="radio" name="bc_dc_mode" value="post-types" <?php checked( $settings['mode'], 'post-types' ); ?> /> <strong><?php esc_html_e( 'Specific Post Types Only', '${slug}' ); ?></strong></label>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-field" id="bc-dc-post-types">
\t\t\t\t\t\t<?php foreach ( $pt_list as $pt_key => $pt_label ) : ?>
\t\t\t\t\t\t\t<label style="display:inline-flex;align-items:center;gap:6px;margin-right:14px;font-weight:500;"><input type="checkbox" class="bc-dc-pt" value="<?php echo esc_attr( $pt_key ); ?>" <?php checked( in_array( $pt_key, $settings['post_types'], true ) ); ?> /> <?php echo esc_html( $pt_label ); ?></label>
\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bc-toggle-list" style="margin-top:12px;">
\t\t\t\t\t\t<label class="bc-toggle-row"><span><?php esc_html_e( 'Block comments via REST API & XML-RPC', '${slug}' ); ?></span><span class="bc-switch"><input type="checkbox" id="bc-dc-rest" <?php checked( $settings['block_rest_xmlrpc'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t<label class="bc-toggle-row"><span><?php esc_html_e( 'Hide Comments menu, admin bar & dashboard widget', '${slug}' ); ?></span><span class="bc-switch"><input type="checkbox" id="bc-dc-ui" <?php checked( $settings['hide_ui'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t<label class="bc-toggle-row"><span><?php esc_html_e( 'Disable comment RSS feeds & X-Pingback headers', '${slug}' ); ?></span><span class="bc-switch"><input type="checkbox" id="bc-dc-feeds" <?php checked( $settings['disable_feeds'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t<label class="bc-toggle-row"><span><?php esc_html_e( 'Remove avatars & hide Settings -> Discussion', '${slug}' ); ?></span><span class="bc-switch"><input type="checkbox" id="bc-dc-avatars" <?php checked( $settings['remove_avatars'] ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t</div>
\t\t\t\t</section>

\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<h2><?php esc_html_e( 'Bulk Delete Stored Comments', '${slug}' ); ?></h2>
\t\t\t\t\t<table class="widefat striped bc-compact-table" style="margin-bottom:14px;">
\t\t\t\t\t\t<tbody>
\t\t\t\t\t\t\t<tr><td><?php esc_html_e( 'All Comments', '${slug}' ); ?></td><td class="bulkcraft-mono" id="bc-cnt-all"><?php echo esc_html( number_format_i18n( $counts['all'] ) ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><?php esc_html_e( 'Spam & Trashed', '${slug}' ); ?></td><td class="bulkcraft-mono" id="bc-cnt-spam"><?php echo esc_html( number_format_i18n( $counts['spam'] ) ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><?php esc_html_e( 'Pingbacks & Trackbacks', '${slug}' ); ?></td><td class="bulkcraft-mono" id="bc-cnt-pingback"><?php echo esc_html( number_format_i18n( $counts['pingback'] ) ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><?php esc_html_e( 'Blog Posts', '${slug}' ); ?></td><td class="bulkcraft-mono" id="bc-cnt-post"><?php echo esc_html( number_format_i18n( $counts['post'] ) ); ?></td></tr>
\t\t\t\t\t\t\t<tr><td><?php esc_html_e( 'Pages', '${slug}' ); ?></td><td class="bulkcraft-mono" id="bc-cnt-page"><?php echo esc_html( number_format_i18n( $counts['page'] ) ); ?></td></tr>
\t\t\t\t\t\t</tbody>
\t\t\t\t\t</table>
\t\t\t\t\t<div class="bulkcraft-inline-form">
\t\t\t\t\t\t<select id="bc-dc-delete-scope">
\t\t\t\t\t\t\t<option value="spam"><?php esc_html_e( 'Spam & Trashed Comments Only', '${slug}' ); ?></option>
\t\t\t\t\t\t\t<option value="pingback"><?php esc_html_e( 'Pingbacks & Trackbacks', '${slug}' ); ?></option>
\t\t\t\t\t\t\t<option value="post"><?php esc_html_e( 'All Post Comments', '${slug}' ); ?></option>
\t\t\t\t\t\t\t<option value="page"><?php esc_html_e( 'All Page Comments', '${slug}' ); ?></option>
\t\t\t\t\t\t\t<option value="all"><?php esc_html_e( 'Everywhere (All Stored Comments)', '${slug}' ); ?></option>
\t\t\t\t\t\t</select>
\t\t\t\t\t\t<button type="button" class="button button-link-delete" id="bc-dc-delete-btn"><?php esc_html_e( 'Delete Selected', '${slug}' ); ?></button>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t</div>
\t\t</div>
\t\t<?php
\t}`);
  }

  return {
    path: `${slug}/includes/class-admin-pages.php`,
    language: 'php',
    summary:
      'Fluid full-width WordPress Admin screen renderers for the Modules Hub, Unified Bulk Plugins & Themes Installer, redesigned Code Snippets Manager, and all packaged DevKit tools.',
    content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Admin_Pages {

\tprivate static function require_cap( $cap = null ) {
\t\t$needed = $cap ? $cap : ${constPrefix}_CAPABILITY;
\t\tif ( ! current_user_can( $needed ) ) {
\t\t\twp_die( esc_html__( 'You do not have sufficient permissions to access this page.', '${slug}' ) );
\t\t}
\t}

\tprivate static function render_screen_header( $title, $description, $screen_key, $action_html = '' ) {
\t\t?>
\t\t<div class="bc-header">
\t\t\t<div class="bc-header-main">
\t\t\t\t<h1><?php echo esc_html( $title ); ?></h1>
\t\t\t\t<p class="bc-header-desc"><?php echo esc_html( $description ); ?></p>
\t\t\t</div>
\t\t\t<div class="bc-header-actions">
\t\t\t\t<?php if ( 'hub' !== $screen_key ) : ?>
\t\t\t\t\t<a class="button" href="<?php echo esc_url( admin_url( 'admin.php?page=${slug}' ) ); ?>"><?php esc_html_e( 'Modules Hub', '${slug}' ); ?></a>
\t\t\t\t<?php endif; ?>
\t\t\t\t<?php echo $action_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
\t\t\t</div>
\t\t</div>
\t\t<div id="bc-notice" class="bc-toast" role="status" aria-live="polite" hidden></div>
\t\t<?php
\t}

\tpublic static function get_module_catalog() {
\t\treturn array(
${bundledCatalogPhp}
\t\t);
\t}

\tpublic static function render_hub_page( $active_modules ) {
\t\tself::require_cap();
\t\t$catalog = self::get_module_catalog();
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="hub">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( '${safeName}', '${slug}' ),
\t\t\t\t__( 'Toggle packaged DevKit modules live on this site or launch the unified Bulk Plugins & Themes Installer.', '${slug}' ),
\t\t\t\t'hub',
\t\t\t\t'<a class="button button-primary" href="' . esc_url( admin_url( 'admin.php?page=${slug}-installer' ) ) . '">' . esc_html__( 'Open Plugins & Themes Installer', '${slug}' ) . '</a>'
\t\t\t);
\t\t\t?>

\t\t\t<section class="bulkcraft-panel">
\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t<div>
\t\t\t\t\t\t<h2><?php esc_html_e( 'Bulk Plugins & Themes Installer', '${slug}' ); ?></h2>
\t\t\t\t\t\t<p class="description"><?php esc_html_e( 'Install plugins and themes from WordPress.org, uploaded TXT/CSV/JSON lists, or local .zip archives — and download backups of installed plugins and themes.', '${slug}' ); ?></p>
\t\t\t\t\t</div>
\t\t\t\t\t<a class="button" href="<?php echo esc_url( admin_url( 'admin.php?page=${slug}-installer' ) ); ?>"><?php esc_html_e( 'Launch Installer', '${slug}' ); ?></a>
\t\t\t\t</div>
\t\t\t</section>

\t\t\t<?php if ( ! empty( $catalog ) ) : ?>
\t\t\t\t<section class="bulkcraft-panel bulkcraft-queue-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2><?php esc_html_e( 'Packaged DevKit Modules', '${slug}' ); ?> (<?php echo esc_html( (string) count( $catalog ) ); ?>)</h2>
\t\t\t\t\t\t<button type="button" class="button button-primary" id="bc-save-modules-btn"><?php esc_html_e( 'Save Module Settings', '${slug}' ); ?></button>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-module-grid">
\t\t\t\t\t\t<?php foreach ( $catalog as $mod_key => $meta ) : ?>
\t\t\t\t\t\t\t<?php $is_on = ! empty( $active_modules[ $mod_key ] ); ?>
\t\t\t\t\t\t\t<div class="bulkcraft-module-card">
\t\t\t\t\t\t\t\t<div class="bulkcraft-module-head">
\t\t\t\t\t\t\t\t\t<label class="bc-switch-label">
\t\t\t\t\t\t\t\t\t\t<span class="bc-switch">
\t\t\t\t\t\t\t\t\t\t\t<input type="checkbox" class="bc-module-toggle" data-module="<?php echo esc_attr( $mod_key ); ?>" <?php checked( $is_on ); ?> />
\t\t\t\t\t\t\t\t\t\t\t<span class="bc-switch-track"></span>
\t\t\t\t\t\t\t\t\t\t</span>
\t\t\t\t\t\t\t\t\t\t<strong><?php echo esc_html( $meta['label'] ); ?></strong>
\t\t\t\t\t\t\t\t\t</label>
\t\t\t\t\t\t\t\t\t<?php if ( $is_on ) : ?>
\t\t\t\t\t\t\t\t\t\t<a class="button button-small" href="<?php echo esc_url( admin_url( 'admin.php?page=' . $meta['slug'] ) ); ?>"><?php esc_html_e( 'Open', '${slug}' ); ?></a>
\t\t\t\t\t\t\t\t\t<?php else : ?>
\t\t\t\t\t\t\t\t\t\t<span class="description"><?php esc_html_e( 'Off', '${slug}' ); ?></span>
\t\t\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t<p class="description"><?php echo esc_html( $meta['summary'] ); ?></p>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t<?php endif; ?>
\t\t</div>
\t\t<?php
\t}

\tpublic static function render_bulk_installer_page() {
\t\tself::require_cap();
\t\t$installed_plugins = ${classPrefix}_Local_Zip_Manager::list_installed_plugins();
\t\t$installed_themes  = ${classPrefix}_Local_Zip_Manager::list_installed_themes();
\t\t?>
\t\t<div class="wrap bulkcraft-wrap" data-bc-screen="installer">
\t\t\t<?php
\t\t\tself::render_screen_header(
\t\t\t\t__( 'Bulk Plugins & Themes Installer', '${slug}' ),
\t\t\t\t__( 'Install plugins and themes sequentially from WordPress.org, uploaded lists (${acceptedExtensions.join(', ')}), or local .zip archives, and download .zip backups of installed packages.', '${slug}' ),
\t\t\t\t'installer'
\t\t\t);
\t\t\t?>

\t\t\t<div class="bc-tabs" role="tablist">
\t\t\t\t<button type="button" class="bc-tab is-active" data-bc-tab-group="installer" data-bc-tab="queue"><?php esc_html_e( 'Directory, Lists & Queue', '${slug}' ); ?> (<span id="bulkcraft-queue-tab-count">0</span>)</button>
\t\t\t\t<button type="button" class="bc-tab" data-bc-tab-group="installer" data-bc-tab="local-zip"><?php esc_html_e( 'Local .ZIP Upload', '${slug}' ); ?></button>
\t\t\t\t<button type="button" class="bc-tab" data-bc-tab-group="installer" data-bc-tab="backups"><?php esc_html_e( 'Installed Backups', '${slug}' ); ?> (<?php echo esc_html( (string) ( count( $installed_plugins ) + count( $installed_themes ) ) ); ?>)</button>
\t\t\t</div>

\t\t\t<div class="bc-tab-pane is-active" data-bc-pane-group="installer" data-bc-pane="queue">
\t\t\t\t<div class="bc-grid-2">
\t\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t\t<h2><?php esc_html_e( '1. Upload or Paste List', '${slug}' ); ?></h2>
\t\t\t\t\t\t\t<select id="bulkcraft-list-type" title="<?php esc_attr_e( 'Default type for plain slugs', '${slug}' ); ?>">
\t\t\t\t\t\t\t\t<option value="plugin"><?php esc_html_e( 'Default: Plugins', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t<option value="theme"><?php esc_html_e( 'Default: Themes', '${slug}' ); ?></option>
\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t<label for="bulkcraft-file"><?php esc_html_e( 'Upload list file (${acceptedExtensions.join(', ')})', '${slug}' ); ?></label>
\t\t\t\t\t\t\t<input type="file" id="bulkcraft-file" accept="${acceptedExtensions.join(',')}" />
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t<label for="bulkcraft-textarea"><?php esc_html_e( 'Or paste slugs, theme:<slug>, WP.org URLs, or HTTPS .zip URLs', '${slug}' ); ?></label>
\t\t\t\t\t\t\t<textarea id="bulkcraft-textarea" rows="5" placeholder="wordpress-seo&#10;theme:astra&#10;https://wordpress.org/themes/kadence/&#10;https://releases.example.com/custom-plugin.zip"></textarea>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<button type="button" class="button button-secondary" id="bulkcraft-parse-btn"><?php esc_html_e( 'Parse & Add to Queue', '${slug}' ); ?></button>
\t\t\t\t\t</section>

\t\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t\t<h2><?php esc_html_e( '2. WordPress.org Directory & Favorites', '${slug}' ); ?></h2>
\t\t\t\t\t\t\t<div class="bc-segmented" id="bulkcraft-dir-toggle">
\t\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn is-active" data-dir-type="plugin"><?php esc_html_e( 'Plugins', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn" data-dir-type="theme"><?php esc_html_e( 'Themes', '${slug}' ); ?></button>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="bulkcraft-inline-form">
\t\t\t\t\t\t\t<input type="text" id="bulkcraft-wporg-search" placeholder="<?php esc_attr_e( 'Search WordPress.org plugins or themes...', '${slug}' ); ?>" />
\t\t\t\t\t\t\t<button type="button" class="button button-secondary" id="bulkcraft-run-search"><?php esc_html_e( 'Search', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="bulkcraft-inline-form">
\t\t\t\t\t\t\t<input type="text" id="bulkcraft-wporg-user" value="<?php echo esc_attr( '${defaultFavoritesUser}' ); ?>" placeholder="<?php esc_attr_e( 'WordPress.org username (loads plugins + themes)', '${slug}' ); ?>" />
\t\t\t\t\t\t\t<button type="button" class="button" id="bulkcraft-load-favorites"><?php esc_html_e( 'Load Favorites', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div id="bulkcraft-results-bar" class="bc-results-bar" hidden>
\t\t\t\t\t\t\t<div class="bc-segmented" id="bulkcraft-fav-filter" hidden>
\t\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn is-active" data-fav-filter="all"><?php esc_html_e( 'All', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn" data-fav-filter="plugin"><?php esc_html_e( 'Plugins', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn" data-fav-filter="theme"><?php esc_html_e( 'Themes', '${slug}' ); ?></button>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-results-actions">
\t\t\t\t\t\t\t\t<button type="button" class="button button-small" id="bulkcraft-select-new"><?php esc_html_e( 'Select All New', '${slug}' ); ?></button>
\t\t\t\t\t\t\t\t<button type="button" class="button button-primary button-small" id="bulkcraft-add-selected" disabled><?php esc_html_e( 'Add Selected (0)', '${slug}' ); ?></button>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div id="bulkcraft-results" class="bulkcraft-results"></div>
\t\t\t\t\t</section>
\t\t\t\t</div>

\t\t\t\t<section class="bulkcraft-panel bulkcraft-queue-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<h2><?php esc_html_e( '3. Unified Installation Queue', '${slug}' ); ?> (<span id="bulkcraft-queue-count">0</span>)</h2>
\t\t\t\t\t\t<div class="bulkcraft-actions">
\t\t\t\t\t\t\t<label class="bc-switch-label">
\t\t\t\t\t\t\t\t<span class="bc-switch"><input type="checkbox" id="bulkcraft-overwrite-all" <?php checked( ${config.defaultOverwriteActive ? 'true' : 'false'} ); ?> /><span class="bc-switch-track"></span></span>
\t\t\t\t\t\t\t\t<span><?php esc_html_e( 'Overwrite existing', '${slug}' ); ?></span>
\t\t\t\t\t\t\t</label>
\t\t\t\t\t\t\t<label class="bc-switch-label">
\t\t\t\t\t\t\t\t<span class="bc-switch"><input type="checkbox" id="bulkcraft-activate-all" <?php checked( ${config.defaultActivate ? 'true' : 'false'} ); ?> /><span class="bc-switch-track"></span></span>
\t\t\t\t\t\t\t\t<span><?php esc_html_e( 'Activate plugins', '${slug}' ); ?></span>
\t\t\t\t\t\t\t</label>
\t\t\t\t\t\t\t<button type="button" class="button" id="bulkcraft-clear-queue"><?php esc_html_e( 'Clear', '${slug}' ); ?></button>
\t\t\t\t\t\t\t<button type="button" class="button button-primary" id="bulkcraft-start-install"><?php esc_html_e( 'Install Queued Packages', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bulkcraft-progress"><div id="bulkcraft-progress-bar"></div></div>
\t\t\t\t\t<table class="widefat striped bc-compact-table" id="bulkcraft-queue-table">
\t\t\t\t\t\t<thead>
\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Slug / Package', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Type', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Activate', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Status', '${slug}' ); ?></th>
\t\t\t\t\t\t\t\t<th><?php esc_html_e( 'Action', '${slug}' ); ?></th>
\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t</thead>
\t\t\t\t\t\t<tbody id="bulkcraft-queue-body"></tbody>
\t\t\t\t\t</table>
\t\t\t\t</section>
\t\t\t</div>

\t\t\t<div class="bc-tab-pane" data-bc-pane-group="installer" data-bc-pane="local-zip" hidden>
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<h2><?php esc_html_e( 'Upload Multiple Local .ZIP Plugins or Themes', '${slug}' ); ?></h2>
\t\t\t\t\t<p class="description"><?php esc_html_e( 'Upload premium plugins or parent + child theme .zip archives directly from your computer. Parent themes are automatically installed before child themes.', '${slug}' ); ?></p>
\t\t\t\t\t<div class="bc-grid-2" style="margin-top:12px;">
\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t\t<label for="bc-zip-files"><?php esc_html_e( 'Select one or more .zip files', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<input type="file" id="bc-zip-files" accept=".zip" multiple />
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bulkcraft-field">
\t\t\t\t\t\t\t\t<label for="bc-zip-kind"><?php esc_html_e( 'Archive Type', '${slug}' ); ?></label>
\t\t\t\t\t\t\t\t<select id="bc-zip-kind" class="bc-input-full">
\t\t\t\t\t\t\t\t\t<option value="plugin"><?php esc_html_e( 'WordPress Plugins (.zip)', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t\t<option value="theme"><?php esc_html_e( 'WordPress Themes / Parent + Child Themes (.zip)', '${slug}' ); ?></option>
\t\t\t\t\t\t\t\t</select>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="bc-toggle-list" style="margin-bottom:14px;">
\t\t\t\t\t\t\t\t<label class="bc-toggle-row"><span><?php esc_html_e( 'Overwrite active plugin/theme in place', '${slug}' ); ?></span><span class="bc-switch"><input type="checkbox" id="bc-zip-overwrite" <?php checked( ${config.defaultOverwriteActive ? 'true' : 'false'} ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t\t\t<label class="bc-toggle-row"><span><?php esc_html_e( 'Activate after install (switches to last uploaded theme)', '${slug}' ); ?></span><span class="bc-switch"><input type="checkbox" id="bc-zip-activate" <?php checked( ${config.defaultActivate ? 'true' : 'false'} ); ?> /><span class="bc-switch-track"></span></span></label>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<button type="button" class="button button-primary" id="bc-zip-upload-btn"><?php esc_html_e( 'Install Selected ZIPs', '${slug}' ); ?></button>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t<h3 style="margin-top:0;"><?php esc_html_e( 'Upload Log', '${slug}' ); ?></h3>
\t\t\t\t\t\t\t<div id="bc-zip-log" class="bulkcraft-results"><?php esc_html_e( 'Select .zip files on the left to begin.', '${slug}' ); ?></div>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t</div>

\t\t\t<div class="bc-tab-pane" data-bc-pane-group="installer" data-bc-pane="backups" hidden>
\t\t\t\t<section class="bulkcraft-panel">
\t\t\t\t\t<div class="bulkcraft-queue-header">
\t\t\t\t\t\t<div class="bc-segmented" id="bc-backup-kind-toggle">
\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn is-active" data-backup-view="plugins"><?php esc_html_e( 'Installed Plugins', '${slug}' ); ?> (<?php echo esc_html( (string) count( $installed_plugins ) ); ?>)</button>
\t\t\t\t\t\t\t<button type="button" class="bc-seg-btn" data-backup-view="themes"><?php esc_html_e( 'Installed Themes', '${slug}' ); ?> (<?php echo esc_html( (string) count( $installed_themes ) ); ?>)</button>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<input type="search" id="bc-backup-search" placeholder="<?php esc_attr_e( 'Filter installed packages...', '${slug}' ); ?>" />
\t\t\t\t\t</div>

\t\t\t\t\t<div id="bc-backup-plugins-wrap" class="bulkcraft-table-scroll">
\t\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'Plugin', '${slug}' ); ?></th><th><?php esc_html_e( 'Version', '${slug}' ); ?></th><th><?php esc_html_e( 'Status', '${slug}' ); ?></th><th><?php esc_html_e( 'Backup Archive', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t\t\t<tbody id="bc-backup-plugins-tbody">
\t\t\t\t\t\t\t\t<?php foreach ( $installed_plugins as $item ) : ?>
\t\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t\t<td><strong><?php echo esc_html( $item['name'] ); ?></strong> <code><?php echo esc_html( $item['slug'] ? $item['slug'] : $item['file'] ); ?></code></td>
\t\t\t\t\t\t\t\t\t\t<td class="bulkcraft-mono"><?php echo esc_html( $item['version'] ? 'v' . $item['version'] : '—' ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td><?php echo $item['active'] ? esc_html__( 'Active', '${slug}' ) : esc_html__( 'Inactive', '${slug}' ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td>
\t\t\t\t\t\t\t\t\t\t\t<?php if ( $item['canZip'] ) : ?>
\t\t\t\t\t\t\t\t\t\t\t\t<?php $dl_url = wp_nonce_url( admin_url( 'admin-post.php?action=${actionPrefix}_download_package_zip&package_kind=plugin&package_slug=' . rawurlencode( $item['slug'] ) ), '${slug}_download_zip' ); ?>
\t\t\t\t\t\t\t\t\t\t\t\t<a class="button button-small" href="<?php echo esc_url( $dl_url ); ?>"><?php esc_html_e( 'Download .zip', '${slug}' ); ?></a>
\t\t\t\t\t\t\t\t\t\t\t<?php else : ?>
\t\t\t\t\t\t\t\t\t\t\t\t<span class="description"><?php esc_html_e( 'Single file', '${slug}' ); ?></span>
\t\t\t\t\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t\t\t\t\t</td>
\t\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t\t\t</tbody>
\t\t\t\t\t\t</table>
\t\t\t\t\t</div>

\t\t\t\t\t<div id="bc-backup-themes-wrap" class="bulkcraft-table-scroll" hidden>
\t\t\t\t\t\t<table class="widefat striped bc-compact-table">
\t\t\t\t\t\t\t<thead><tr><th><?php esc_html_e( 'Theme', '${slug}' ); ?></th><th><?php esc_html_e( 'Version', '${slug}' ); ?></th><th><?php esc_html_e( 'Status', '${slug}' ); ?></th><th><?php esc_html_e( 'Backup Archive', '${slug}' ); ?></th></tr></thead>
\t\t\t\t\t\t\t<tbody id="bc-backup-themes-tbody">
\t\t\t\t\t\t\t\t<?php foreach ( $installed_themes as $th ) : ?>
\t\t\t\t\t\t\t\t\t<tr>
\t\t\t\t\t\t\t\t\t\t<td><strong><?php echo esc_html( $th['name'] ); ?></strong> <code><?php echo esc_html( $th['slug'] ); ?></code><?php echo ! empty( $th['isChild'] ) ? ' · ' . esc_html__( 'Child of ', '${slug}' ) . '<code>' . esc_html( $th['parent'] ) . '</code>' : ''; ?></td>
\t\t\t\t\t\t\t\t\t\t<td class="bulkcraft-mono"><?php echo esc_html( $th['version'] ? 'v' . $th['version'] : '—' ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td><?php echo $th['active'] ? esc_html__( 'Active Theme', '${slug}' ) : esc_html__( 'Installed', '${slug}' ); ?></td>
\t\t\t\t\t\t\t\t\t\t<td>
\t\t\t\t\t\t\t\t\t\t\t<?php $th_url = wp_nonce_url( admin_url( 'admin-post.php?action=${actionPrefix}_download_package_zip&package_kind=theme&package_slug=' . rawurlencode( $th['slug'] ) ), '${slug}_download_zip' ); ?>
\t\t\t\t\t\t\t\t\t\t\t<a class="button button-small" href="<?php echo esc_url( $th_url ); ?>"><?php esc_html_e( 'Download .zip', '${slug}' ); ?></a>
\t\t\t\t\t\t\t\t\t\t</td>
\t\t\t\t\t\t\t\t\t</tr>
\t\t\t\t\t\t\t\t<?php endforeach; ?>
\t\t\t\t\t\t\t</tbody>
\t\t\t\t\t\t</table>
\t\t\t\t\t</div>
\t\t\t\t</section>
\t\t\t</div>
\t\t</div>
\t\t<?php
\t}${extraRenderMethods.join('\n')}
}
`,
  };
}

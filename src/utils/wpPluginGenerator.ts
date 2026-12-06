import JSZip from 'jszip';
import type { GeneratedPluginFile, PluginBuildConfig, QueuedPlugin } from '../types/plugin';
import {
  DEVKIT_MODULE_DESCRIPTORS,
  generateEnabledDevKitPhpFiles,
  generateLocalZipManagerPhpFile,
} from './devkitPhpModules';
import { sanitizePluginSlug } from './pluginListParser';
import { buildWpAdminCss, buildWpAdminJs } from './wpAdminAssets';
import { DEVKIT_ADMIN_SUBMENUS, generateAdminPagesPhpFile } from './wpAdminPagesPhp';

export const DEFAULT_BUILD_CONFIG: PluginBuildConfig = {
  pluginName: 'BulkCraft DevKit & Plugins/Themes Installer',
  pluginSlug: 'bulkcraft-plugin-installer',
  pluginUri: 'https://wordpress.org/plugins/',
  version: '1.2.0',
  author: 'WordPress Site Admin',
  authorUri: 'https://wordpress.org/',
  description:
    'Modular WordPress bulk plugins & themes installer and developer toolkit: install plugins and themes from WordPress.org, TXT/CSV/JSON lists, HTTPS URLs, or local .zip uploads, plus flat-file Code Snippets (FluentSnippets Engine), debug logs, system info, file manager, maintenance mode, and database viewer.',
  menuParent: 'plugins.php',
  capability: 'install_plugins',
  defaultActivate: true,
  includePresetBundle: true,
  defaultFavoritesUser: 'matt',
  allowCsvUpload: true,
  allowJsonUpload: true,
  allowDirectZipUrls: true,
  defaultOverwriteActive: true,
  maintenanceHeading: 'Scheduled Maintenance in Progress',
  maintenanceMessage:
    'We are deploying updates and performing routine site checks. Please check back in a few minutes.',
  switchBackBarPosition: 'bottom-left',
  shortcodesInMenus: true,
  shortcodesInWidgets: true,
  disableCommentsMode: 'everywhere',
  disableCommentsPostTypes: ['post', 'page', 'attachment'],
  disableCommentsRestXmlRpc: true,
  disableCommentsHideUi: true,
  disableCommentsFeedsPingbacks: true,
  disableCommentsRemoveAvatars: true,
  snippetsStorageFolder: 'bulkcraft-snippet-storage',
  snippetsAutoDisableOnError: true,
  modules: {
    codeSnippets: true,
    debugLog: true,
    systemInfoCron: true,
    fileManager: true,
    maintenanceDb: true,
    userSwitching: true,
    dateShortcodes: true,
    disableComments: true,
  },
};

function escapePhpSingleQuote(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').trim();
}

function escapePhpHeaderComment(value: string): string {
  return value.replace(/\*\//g, '').replace(/\r?\n/g, ' ').trim();
}

function toPhpClassPrefix(slug: string): string {
  const parts = sanitizePluginSlug(slug)
    .split('-')
    .filter(Boolean)
    .map((segment) => segment[0].toUpperCase() + segment.slice(1));
  const combined = parts.join('_');
  return /^[A-Za-z]/.test(combined) ? combined : `WP_${combined}`;
}

function toPhpConstantPrefix(slug: string): string {
  const normalized = sanitizePluginSlug(slug).replace(/-/g, '_').toUpperCase();
  return /^[A-Z]/.test(normalized) ? normalized : `WP_${normalized}`;
}

export function generateWordPressPluginFiles(
  config: PluginBuildConfig,
  queuedPlugins: Pick<
    QueuedPlugin,
    'slug' | 'activate' | 'packageType' | 'customZipUrl' | 'itemType'
  >[] = []
): GeneratedPluginFile[] {
  const slug = sanitizePluginSlug(config.pluginSlug) || 'bulkcraft-plugin-installer';
  const actionPrefix = slug.replace(/-/g, '_');
  const classPrefix = toPhpClassPrefix(slug);
  const constPrefix = toPhpConstantPrefix(slug);
  const pluginName = escapePhpHeaderComment(
    config.pluginName || 'BulkCraft DevKit & Plugins/Themes Installer'
  );
  const description = escapePhpHeaderComment(
    config.description ||
      'Install multiple WordPress plugins and themes from uploaded lists, WordPress.org, or local ZIP files.'
  );
  const version = escapePhpHeaderComment(config.version || '1.2.0');
  const author = escapePhpHeaderComment(config.author || 'WordPress Site Admin');
  const pluginUri = escapePhpHeaderComment(config.pluginUri || 'https://wordpress.org/plugins/');
  const authorUri = escapePhpHeaderComment(config.authorUri || 'https://wordpress.org/');
  const capability = config.capability === 'manage_options' ? 'manage_options' : 'install_plugins';
  const defaultFavoritesUser = escapePhpSingleQuote(config.defaultFavoritesUser || '');
  const modules = config.modules ?? DEFAULT_BUILD_CONFIG.modules;

  const acceptedExtensions = ['.txt'];
  if (config.allowCsvUpload) acceptedExtensions.push('.csv');
  if (config.allowJsonUpload) acceptedExtensions.push('.json');

  const presetItems = config.includePresetBundle
    ? queuedPlugins.slice(0, 50).map((item) => ({
        slug: sanitizePluginSlug(item.slug),
        itemType: item.itemType === 'theme' ? 'theme' : 'plugin',
        activate: Boolean(item.activate),
        packageUrl:
          config.allowDirectZipUrls && item.packageType === 'custom-zip' && item.customZipUrl
            ? item.customZipUrl
            : '',
      }))
    : [];

  const presetPhpArray =
    presetItems.length > 0
      ? presetItems
          .map(
            (item) =>
              `\t\t\tarray( 'slug' => '${escapePhpSingleQuote(item.slug)}', 'itemType' => '${item.itemType}', 'activate' => ${item.activate ? 'true' : 'false'}, 'packageUrl' => '${escapePhpSingleQuote(item.packageUrl)}' ),`
          )
          .join('\n')
      : '';

  const bundledModulesPhp = DEVKIT_ADMIN_SUBMENUS.map(
    (spec) => `\t\t\t'${spec.key}' => ${modules[spec.key] ? 'true' : 'false'},`
  ).join('\n');

  const submenuRegistrations: string[] = [];
  for (const spec of DEVKIT_ADMIN_SUBMENUS) {
    if (!modules[spec.key]) continue;
    const capExpr =
      spec.key === 'dateShortcodes'
        ? `${constPrefix}_CAPABILITY`
        : spec.key === 'userSwitching'
          ? "'list_users'"
          : "'manage_options'";
    submenuRegistrations.push(
      `\t\tif ( $this->is_module_active( '${spec.key}' ) ) {\n\t\t\tadd_submenu_page(\n\t\t\t\t${constPrefix}_SLUG,\n\t\t\t\t__( '${escapePhpSingleQuote(spec.menuTitle)}', '${slug}' ),\n\t\t\t\t__( '${escapePhpSingleQuote(spec.menuTitle)}', '${slug}' ),\n\t\t\t\t${capExpr},\n\t\t\t\t${constPrefix}_SLUG . '-${spec.submenuSuffix}',\n\t\t\t\tarray( '${classPrefix}_Admin_Pages', '${spec.renderMethod}' )\n\t\t\t);\n\t\t}`
    );
  }

  // Conditional DevKit requires, hooks, and handler methods
  const extraRequires: string[] = [];
  const extraHooks: string[] = [];
  const extraAjaxMethods: string[] = [];

  if (modules.debugLog) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-debug-manager.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'debugLog' ) ) {\n\t\t\tadd_action( 'wp_ajax_${actionPrefix}_debug_log', array( $this, 'ajax_debug_log' ) );\n\t\t}`
    );
    extraAjaxMethods.push(`
\tpublic function ajax_debug_log() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\tif ( ! $this->is_module_active( 'debugLog' ) ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Debug Log module is disabled.', '${slug}' ) ), 403 );
\t\t}
\t\t$op = isset( $_POST['op'] ) ? sanitize_key( wp_unslash( $_POST['op'] ) ) : 'read';
\t\tif ( 'clear' === $op ) {
\t\t\twp_send_json_success( ${classPrefix}_Debug_Manager::clear_debug_log() );
\t\t}
\t\tif ( 'flags' === $op ) {
\t\t\t$flags  = isset( $_POST['flags'] ) && is_array( $_POST['flags'] ) ? wp_unslash( $_POST['flags'] ) : array();
\t\t\t$result = ${classPrefix}_Debug_Manager::update_wp_config_flags( $flags );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\twp_send_json_success( array(
\t\t\t'flags' => ${classPrefix}_Debug_Manager::get_flags(),
\t\t\t'log'   => ${classPrefix}_Debug_Manager::read_debug_log(),
\t\t) );
\t}`);
  }

  if (modules.systemInfoCron) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-system-info.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'systemInfoCron' ) ) {\n\t\t\tadd_action( 'wp_ajax_${actionPrefix}_system_info', array( $this, 'ajax_system_info' ) );\n\t\t}`
    );
    extraAjaxMethods.push(`
\tpublic function ajax_system_info() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\tif ( ! $this->is_module_active( 'systemInfoCron' ) ) {
\t\t\twp_send_json_error( array( 'message' => __( 'System Info module is disabled.', '${slug}' ) ), 403 );
\t\t}
\t\t$run_hook = isset( $_POST['run_hook'] ) ? sanitize_text_field( wp_unslash( $_POST['run_hook'] ) ) : '';
\t\tif ( '' !== $run_hook ) {
\t\t\t$ran = ${classPrefix}_System_Info::trigger_cron_hook( $run_hook );
\t\t\tif ( is_wp_error( $ran ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $ran->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $ran );
\t\t}
\t\twp_send_json_success( array(
\t\t\t'environment' => ${classPrefix}_System_Info::collect_environment(),
\t\t\t'cron'        => ${classPrefix}_System_Info::list_cron_events(),
\t\t) );
\t}`);
  }

  if (modules.fileManager) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-file-manager.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'fileManager' ) ) {\n\t\t\tadd_action( 'wp_ajax_${actionPrefix}_file_manager', array( $this, 'ajax_file_manager' ) );\n\t\t}`
    );
    extraAjaxMethods.push(`
\tpublic function ajax_file_manager() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\tif ( ! $this->is_module_active( 'fileManager' ) ) {
\t\t\twp_send_json_error( array( 'message' => __( 'File Manager module is disabled.', '${slug}' ) ), 403 );
\t\t}
\t\t$op   = isset( $_POST['op'] ) ? sanitize_key( wp_unslash( $_POST['op'] ) ) : 'read';
\t\t$path = isset( $_POST['path'] ) ? sanitize_text_field( wp_unslash( $_POST['path'] ) ) : '';
\t\tif ( 'list' === $op ) {
\t\t\t$result = ${classPrefix}_File_Manager::list_directory( $path );
\t\t} elseif ( 'save' === $op ) {
\t\t\t$content = isset( $_POST['content'] ) ? wp_unslash( $_POST['content'] ) : '';
\t\t\t$result  = ${classPrefix}_File_Manager::save_file_with_backup( $path, $content );
\t\t} elseif ( 'restore' === $op ) {
\t\t\t$result = ${classPrefix}_File_Manager::restore_original_file( $path );
\t\t} else {
\t\t\t$result = ${classPrefix}_File_Manager::read_file( $path );
\t\t}
\t\tif ( is_wp_error( $result ) ) {
\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t}
\t\twp_send_json_success( $result );
\t}`);
  }

  if (modules.maintenanceDb) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-site-utilities.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'maintenanceDb' ) ) {\n\t\t\t${classPrefix}_Site_Utilities::register_maintenance_hook();\n\t\t\tadd_action( 'wp_ajax_${actionPrefix}_site_utilities', array( $this, 'ajax_site_utilities' ) );\n\t\t}`
    );
    extraAjaxMethods.push(`
\tpublic function ajax_site_utilities() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\tif ( ! $this->is_module_active( 'maintenanceDb' ) ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Maintenance & DB module is disabled.', '${slug}' ) ), 403 );
\t\t}
\t\t$op = isset( $_POST['op'] ) ? sanitize_key( wp_unslash( $_POST['op'] ) ) : 'status';
\t\tif ( 'maintenance' === $op ) {
\t\t\t$enabled = ! empty( $_POST['enabled'] ) && 'false' !== $_POST['enabled'];
\t\t\t$heading = isset( $_POST['heading'] ) ? wp_unslash( $_POST['heading'] ) : '';
\t\t\t$message = isset( $_POST['message'] ) ? wp_unslash( $_POST['message'] ) : '';
\t\t\twp_send_json_success( ${classPrefix}_Site_Utilities::update_maintenance_settings( $enabled, $heading, $message ) );
\t\t}
\t\tif ( 'browse_table' === $op ) {
\t\t\t$table  = isset( $_POST['table'] ) ? sanitize_text_field( wp_unslash( $_POST['table'] ) ) : '';
\t\t\t$result = ${classPrefix}_Site_Utilities::browse_table_rows( $table );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\twp_send_json_success( array(
\t\t\t'maintenance' => ${classPrefix}_Site_Utilities::get_maintenance_settings(),
\t\t\t'tables'      => ${classPrefix}_Site_Utilities::list_database_tables(),
\t\t) );
\t}`);
  }

  if (modules.userSwitching) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-user-switching.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'userSwitching' ) ) {\n\t\t\t${classPrefix}_User_Switching::register_hooks();\n\t\t}`
    );
  }


  if (modules.dateShortcodes) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-date-shortcodes.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'dateShortcodes' ) ) {\n\t\t\t${classPrefix}_Date_Shortcodes::register_hooks();\n\t\t}`
    );
  }

  if (modules.disableComments) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-disable-comments.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'disableComments' ) ) {\n\t\t\t${classPrefix}_Disable_Comments::register_hooks();\n\t\t\tadd_action( 'wp_ajax_${actionPrefix}_delete_comments', array( $this, 'ajax_delete_comments' ) );\n\t\t}`
    );
    extraAjaxMethods.push(`
\tpublic function ajax_delete_comments() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\tif ( ! $this->is_module_active( 'disableComments' ) ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Disable Comments module is disabled.', '${slug}' ) ), 403 );
\t\t}
\t\t$op = isset( $_POST['op'] ) ? sanitize_key( wp_unslash( $_POST['op'] ) ) : 'delete';
\t\tif ( 'save_settings' === $op ) {
\t\t\t$payload = array(
\t\t\t\t'mode'              => isset( $_POST['mode'] ) ? sanitize_key( wp_unslash( $_POST['mode'] ) ) : 'everywhere',
\t\t\t\t'post_types'        => isset( $_POST['post_types'] ) && is_array( $_POST['post_types'] ) ? array_map( 'sanitize_key', wp_unslash( $_POST['post_types'] ) ) : array(),
\t\t\t\t'block_rest_xmlrpc' => ! empty( $_POST['block_rest_xmlrpc'] ) && '0' !== $_POST['block_rest_xmlrpc'],
\t\t\t\t'hide_ui'           => ! empty( $_POST['hide_ui'] ) && '0' !== $_POST['hide_ui'],
\t\t\t\t'disable_feeds'     => ! empty( $_POST['disable_feeds'] ) && '0' !== $_POST['disable_feeds'],
\t\t\t\t'remove_avatars'    => ! empty( $_POST['remove_avatars'] ) && '0' !== $_POST['remove_avatars'],
\t\t\t);
\t\t\twp_send_json_success( ${classPrefix}_Disable_Comments::update_settings( $payload ) );
\t\t}
\t\t$scope  = isset( $_POST['scope'] ) ? sanitize_key( wp_unslash( $_POST['scope'] ) ) : 'spam';
\t\t$result = ${classPrefix}_Disable_Comments::delete_comments_by_scope( $scope );
\t\tif ( is_wp_error( $result ) ) {
\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t}
\t\twp_send_json_success( $result );
\t}`);
  }

  if (modules.codeSnippets) {
    extraRequires.push(`require_once ${constPrefix}_DIR . 'includes/class-code-snippets.php';`);
    extraHooks.push(
      `\t\tif ( $this->is_module_active( 'codeSnippets' ) ) {\n\t\t\t${classPrefix}_Code_Snippets::register_hooks();\n\t\t\tadd_action( 'wp_ajax_${actionPrefix}_code_snippets', array( $this, 'ajax_code_snippets' ) );\n\t\t}`
    );
    extraAjaxMethods.push(`
\tpublic function ajax_code_snippets() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\tif ( ! $this->is_module_active( 'codeSnippets' ) ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Code Snippets module is disabled.', '${slug}' ) ), 403 );
\t\t}
\t\t$op = isset( $_POST['op'] ) ? sanitize_key( wp_unslash( $_POST['op'] ) ) : 'list';
\t\tif ( 'save' === $op ) {
\t\t\t$raw     = isset( $_POST['snippet'] ) ? wp_unslash( $_POST['snippet'] ) : '';
\t\t\t$payload = is_string( $raw ) ? json_decode( $raw, true ) : array();
\t\t\t$result  = ${classPrefix}_Code_Snippets::save_snippet( is_array( $payload ) ? $payload : array() );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\tif ( 'read' === $op ) {
\t\t\t$snippet_slug = isset( $_POST['snippet_slug'] ) ? sanitize_key( wp_unslash( $_POST['snippet_slug'] ) ) : '';
\t\t\t$manifest     = ${classPrefix}_Code_Snippets::load_manifest();
\t\t\tif ( empty( $manifest[ $snippet_slug ] ) ) {
\t\t\t\twp_send_json_error( array( 'message' => __( 'Snippet not found.', '${slug}' ) ), 404 );
\t\t\t}
\t\t\t$entry         = $manifest[ $snippet_slug ];
\t\t\t$entry['code'] = ${classPrefix}_Code_Snippets::read_snippet_code( $snippet_slug, $entry['type'] ?? 'php' );
\t\t\twp_send_json_success( $entry );
\t\t}
\t\tif ( 'toggle_active' === $op ) {
\t\t\t$snippet_slug = isset( $_POST['snippet_slug'] ) ? sanitize_key( wp_unslash( $_POST['snippet_slug'] ) ) : '';
\t\t\t$active       = ! empty( $_POST['active'] ) && '0' !== $_POST['active'] && 'false' !== $_POST['active'];
\t\t\t$result       = ${classPrefix}_Code_Snippets::toggle_snippet_active( $snippet_slug, $active );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\tif ( 'delete' === $op ) {
\t\t\t$snippet_slug = isset( $_POST['snippet_slug'] ) ? sanitize_key( wp_unslash( $_POST['snippet_slug'] ) ) : '';
\t\t\t$result       = ${classPrefix}_Code_Snippets::delete_snippet( $snippet_slug );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\tif ( 'toggle_standalone' === $op ) {
\t\t\t$enabled = ! empty( $_POST['enabled'] ) && '0' !== $_POST['enabled'] && 'false' !== $_POST['enabled'];
\t\t\t$result  = ${classPrefix}_Code_Snippets::set_standalone_mode( $enabled );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\tif ( 'export_json' === $op ) {
\t\t\t$result = ${classPrefix}_Code_Snippets::export_snippets_json();
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\tif ( 'import_json' === $op ) {
\t\t\t$raw    = isset( $_POST['library_json'] ) ? wp_unslash( $_POST['library_json'] ) : '';
\t\t\t$result = ${classPrefix}_Code_Snippets::import_snippets_json( (string) $raw );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\t$result['manifest'] = array_values( ${classPrefix}_Code_Snippets::get_sorted_manifest() );
\t\t\twp_send_json_success( $result );
\t\t}
\t\tif ( 'clear_error_log' === $op ) {
\t\t\t$result = ${classPrefix}_Code_Snippets::clear_error_log();
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 400 );
\t\t\t}
\t\t\twp_send_json_success( $result );
\t\t}
\t\twp_send_json_success( array(
\t\t\t'snippets'          => array_values( ${classPrefix}_Code_Snippets::get_sorted_manifest() ),
\t\t\t'standaloneEnabled' => ${classPrefix}_Code_Snippets::is_standalone_enabled(),
\t\t\t'errorLog'          => ${classPrefix}_Code_Snippets::get_error_log(),
\t\t\t'safeMode'          => ${classPrefix}_Code_Snippets::is_safe_mode_active(),
\t\t\t'safeModeUrl'       => add_query_arg( 'bulkcraft_safe_mode', ${classPrefix}_Code_Snippets::get_safe_mode_token(), admin_url() ),
\t\t) );
\t}`);
  }

  const mainPhp = `<?php
/**
 * Plugin Name:       ${pluginName}
 * Plugin URI:        ${pluginUri}
 * Description:       ${description}
 * Version:           ${version}
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            ${author}
 * Author URI:        ${authorUri}
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

define( '${constPrefix}_VERSION', '${escapePhpSingleQuote(version)}' );
define( '${constPrefix}_SLUG', '${escapePhpSingleQuote(slug)}' );
define( '${constPrefix}_DIR', plugin_dir_path( __FILE__ ) );
define( '${constPrefix}_URL', plugin_dir_url( __FILE__ ) );
define( '${constPrefix}_CAPABILITY', '${escapePhpSingleQuote(capability)}' );
define( '${constPrefix}_ALLOW_ZIP_URLS', ${config.allowDirectZipUrls ? 'true' : 'false'} );

require_once ${constPrefix}_DIR . 'includes/class-list-parser.php';
require_once ${constPrefix}_DIR . 'includes/class-wporg-client.php';
require_once ${constPrefix}_DIR . 'includes/class-bulk-upgrader.php';
require_once ${constPrefix}_DIR . 'includes/class-local-zip-manager.php';
require_once ${constPrefix}_DIR . 'includes/class-admin-pages.php';
${extraRequires.join('\n')}

final class ${classPrefix}_Plugin {

\tconst MODULES_OPTION = '${actionPrefix}_active_modules';

\t/**
\t * Singleton instance.
\t *
\t * @var self|null
\t */
\tprivate static $instance = null;

\tpublic static function instance() {
\t\tif ( null === self::$instance ) {
\t\t\tself::$instance = new self();
\t\t}
\t\treturn self::$instance;
\t}

\tprivate function __construct() {
\t\tadd_action( 'admin_menu', array( $this, 'register_admin_page' ) );
\t\tadd_action( 'admin_enqueue_scripts', array( $this, 'enqueue_assets' ) );
\t\tadd_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), array( $this, 'add_plugin_action_links' ) );

\t\tadd_action( 'wp_ajax_${actionPrefix}_save_modules', array( $this, 'ajax_save_modules' ) );
\t\tadd_action( 'wp_ajax_${actionPrefix}_parse_upload', array( $this, 'ajax_parse_upload' ) );
\t\tadd_action( 'wp_ajax_${actionPrefix}_fetch_favorites', array( $this, 'ajax_fetch_favorites' ) );
\t\tadd_action( 'wp_ajax_${actionPrefix}_search_wporg', array( $this, 'ajax_search_wporg' ) );
\t\tadd_action( 'wp_ajax_${actionPrefix}_install_single', array( $this, 'ajax_install_single' ) );
\t\tadd_action( 'wp_ajax_${actionPrefix}_upload_local_zip', array( $this, 'ajax_upload_local_zip' ) );
\t\tadd_action( 'admin_post_${actionPrefix}_download_plugin_zip', array( $this, 'handle_download_package_zip' ) );
\t\tadd_action( 'admin_post_${actionPrefix}_download_package_zip', array( $this, 'handle_download_package_zip' ) );
${extraHooks.join('\n')}
\t}

\tpublic function get_bundled_modules() {
\t\treturn array(
${bundledModulesPhp}
\t\t);
\t}

\tpublic function get_active_modules() {
\t\t$bundled = $this->get_bundled_modules();
\t\t$saved   = get_option( self::MODULES_OPTION, array() );
\t\tif ( ! is_array( $saved ) ) {
\t\t\t$saved = array();
\t\t}
\t\t$active = array();
\t\tforeach ( $bundled as $key => $is_packaged ) {
\t\t\tif ( ! $is_packaged ) {
\t\t\t\t$active[ $key ] = false;
\t\t\t} elseif ( array_key_exists( $key, $saved ) ) {
\t\t\t\t$active[ $key ] = (bool) $saved[ $key ];
\t\t\t} else {
\t\t\t\t$active[ $key ] = true;
\t\t\t}
\t\t}
\t\treturn $active;
\t}

\tpublic function is_module_active( $module_key ) {
\t\t$active = $this->get_active_modules();
\t\treturn ! empty( $active[ $module_key ] );
\t}

\tpublic function add_plugin_action_links( $links ) {
\t\t$hub_link = '<a href="' . esc_url( admin_url( 'admin.php?page=' . ${constPrefix}_SLUG ) ) . '">' . esc_html__( 'Open DevKit', '${slug}' ) . '</a>';
\t\tarray_unshift( $links, $hub_link );
\t\treturn $links;
\t}

\tpublic function register_admin_page() {
\t\tadd_menu_page(
\t\t\t__( '${escapePhpSingleQuote(pluginName)}', '${slug}' ),
\t\t\t__( 'BulkCraft DevKit', '${slug}' ),
\t\t\t${constPrefix}_CAPABILITY,
\t\t\t${constPrefix}_SLUG,
\t\t\tarray( $this, 'render_hub_screen' ),
\t\t\t'dashicons-admin-tools',
\t\t\t58
\t\t);

\t\tadd_submenu_page(
\t\t\t${constPrefix}_SLUG,
\t\t\t__( '${escapePhpSingleQuote(pluginName)}', '${slug}' ),
\t\t\t__( 'Modules Hub', '${slug}' ),
\t\t\t${constPrefix}_CAPABILITY,
\t\t\t${constPrefix}_SLUG,
\t\t\tarray( $this, 'render_hub_screen' )
\t\t);

\t\tadd_submenu_page(
\t\t\t${constPrefix}_SLUG,
\t\t\t__( 'Bulk Plugins & Themes', '${slug}' ),
\t\t\t__( 'Plugins & Themes', '${slug}' ),
\t\t\t${constPrefix}_CAPABILITY,
\t\t\t${constPrefix}_SLUG . '-installer',
\t\t\tarray( '${classPrefix}_Admin_Pages', 'render_bulk_installer_page' )
\t\t);
${submenuRegistrations.join('\n')}
\t}

\tpublic function render_hub_screen() {
\t\t${classPrefix}_Admin_Pages::render_hub_page( $this->get_active_modules() );
\t}

\tpublic function enqueue_assets( $hook_suffix ) {
\t\tif ( false === strpos( (string) $hook_suffix, ${constPrefix}_SLUG ) ) {
\t\t\treturn;
\t\t}

\t\t$is_code_screen = false !== strpos( (string) $hook_suffix, '-file-manager' ) || false !== strpos( (string) $hook_suffix, '-code-snippets' );
\t\t$code_editor    = false;
\t\t$script_deps    = array();
\t\tif ( $is_code_screen && function_exists( 'wp_enqueue_code_editor' ) ) {
\t\t\t$code_editor = wp_enqueue_code_editor(
\t\t\t\tarray(
\t\t\t\t\t'type'       => 'application/x-httpd-php',
\t\t\t\t\t'codemirror' => array(
\t\t\t\t\t\t'indentUnit'     => 2,
\t\t\t\t\t\t'tabSize'        => 2,
\t\t\t\t\t\t'lineNumbers'    => true,
\t\t\t\t\t\t'matchBrackets'  => true,
\t\t\t\t\t\t'autoCloseBrackets' => true,
\t\t\t\t\t\t'styleActiveLine'=> true,
\t\t\t\t\t),
\t\t\t\t)
\t\t\t);
\t\t\tif ( false !== $code_editor ) {
\t\t\t\twp_enqueue_script( 'wp-theme-plugin-editor' );
\t\t\t\t$script_deps[] = 'code-editor';
\t\t\t}
\t\t}

\t\twp_enqueue_style(
\t\t\t'${slug}-admin',
\t\t\t${constPrefix}_URL . 'assets/admin.css',
\t\t\tarray(),
\t\t\t${constPrefix}_VERSION
\t\t);

\t\twp_enqueue_script(
\t\t\t'${slug}-admin',
\t\t\t${constPrefix}_URL . 'assets/admin.js',
\t\t\t$script_deps,
\t\t\t${constPrefix}_VERSION,
\t\t\ttrue
\t\t);

\t\twp_localize_script(
\t\t\t'${slug}-admin',
\t\t\t'BulkCraftConfig',
\t\t\tarray(
\t\t\t\t'ajaxUrl'         => admin_url( 'admin-ajax.php' ),
\t\t\t\t'nonce'           => wp_create_nonce( '${slug}_nonce' ),
\t\t\t\t'actionPrefix'    => '${actionPrefix}',
\t\t\t\t'defaultActivate' => ${config.defaultActivate ? 'true' : 'false'},
\t\t\t\t'defaultOverwrite'=> ${config.defaultOverwriteActive ? 'true' : 'false'},
\t\t\t\t'defaultUser'     => '${defaultFavoritesUser}',
\t\t\t\t'enabledModules'  => $this->get_active_modules(),
\t\t\t\t'presetPlugins'   => $this->get_preset_plugins(),
\t\t\t\t'installedMap'    => $this->get_installed_packages_map(),
\t\t\t\t'codeEditor'      => $code_editor,
\t\t\t)
\t\t);
\t}

\tprivate function get_installed_packages_map() {
\t\t$map = array();
\t\tif ( ! function_exists( 'get_plugins' ) ) {
\t\t\trequire_once ABSPATH . 'wp-admin/includes/plugin.php';
\t\t}
\t\tforeach ( get_plugins() as $plugin_file => $data ) {
\t\t\t$slug = dirname( $plugin_file );
\t\t\tif ( '.' === $slug || '' === $slug ) {
\t\t\t\t$slug = basename( $plugin_file, '.php' );
\t\t\t}
\t\t\t$slug = sanitize_key( $slug );
\t\t\tif ( '' === $slug ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$is_active = function_exists( 'is_plugin_active' ) && is_plugin_active( $plugin_file );
\t\t\t$map[ 'plugin:' . $slug ] = array(
\t\t\t\t'status'  => $is_active ? 'active' : 'installed',
\t\t\t\t'version' => isset( $data['Version'] ) ? (string) $data['Version'] : '',
\t\t\t);
\t\t}

\t\t$active_stylesheet = get_stylesheet();
\t\t$active_template   = get_template();
\t\tforeach ( wp_get_themes() as $stylesheet => $theme ) {
\t\t\t$slug = sanitize_key( $stylesheet );
\t\t\tif ( '' === $slug ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$is_active = ( $stylesheet === $active_stylesheet );
\t\t\t$is_parent = ( ! $is_active && $stylesheet === $active_template );
\t\t\t$map[ 'theme:' . $slug ] = array(
\t\t\t\t'status'        => $is_active ? 'active' : 'installed',
\t\t\t\t'version'       => (string) $theme->get( 'Version' ),
\t\t\t\t'isParentTheme' => $is_parent,
\t\t\t);
\t\t}

\t\treturn $map;
\t}

\tprivate function get_preset_plugins() {
\t\treturn array(
${presetPhpArray}
\t\t);
\t}

\tprivate function verify_request_permissions( $required_cap = null ) {
\t\tcheck_ajax_referer( '${slug}_nonce', 'nonce' );
\t\t$cap = $required_cap ? $required_cap : ${constPrefix}_CAPABILITY;
\t\tif ( ! current_user_can( $cap ) ) {
\t\t\twp_send_json_error(
\t\t\t\tarray( 'message' => __( 'You do not have permission to perform this action.', '${slug}' ) ),
\t\t\t\t403
\t\t\t);
\t\t}
\t}

\tpublic function ajax_save_modules() {
\t\t$this->verify_request_permissions( 'manage_options' );
\t\t$raw     = isset( $_POST['modules'] ) && is_array( $_POST['modules'] ) ? wp_unslash( $_POST['modules'] ) : array();
\t\t$bundled = $this->get_bundled_modules();
\t\t$next    = array();
\t\tforeach ( $bundled as $key => $is_packaged ) {
\t\t\tif ( ! $is_packaged ) {
\t\t\t\t$next[ $key ] = false;
\t\t\t} elseif ( isset( $raw[ $key ] ) ) {
\t\t\t\t$next[ $key ] = ( '1' === (string) $raw[ $key ] || 'true' === (string) $raw[ $key ] );
\t\t\t} else {
\t\t\t\t$next[ $key ] = false;
\t\t\t}
\t\t}
\t\tupdate_option( self::MODULES_OPTION, $next, false );
\t\twp_send_json_success( array( 'activeModules' => $next ) );
\t}

\tpublic function ajax_parse_upload() {
\t\t$this->verify_request_permissions();

\t\t$raw_text     = isset( $_POST['raw_list'] ) ? wp_unslash( $_POST['raw_list'] ) : '';
\t\t$default_type = isset( $_POST['item_type'] ) && 'theme' === $_POST['item_type'] ? 'theme' : 'plugin';
\t\t$file_name    = '';

\t\tif ( ! empty( $_FILES['plugin_list_file']['tmp_name'] ) ) {
\t\t\t$file_size = isset( $_FILES['plugin_list_file']['size'] ) ? absint( $_FILES['plugin_list_file']['size'] ) : 0;
\t\t\tif ( $file_size > 262144 ) {
\t\t\t\twp_send_json_error( array( 'message' => __( 'Uploaded list exceeds the 256 KB size limit.', '${slug}' ) ), 400 );
\t\t\t}
\t\t\t$file_name = isset( $_FILES['plugin_list_file']['name'] ) ? sanitize_file_name( wp_unslash( $_FILES['plugin_list_file']['name'] ) ) : '';
\t\t\t$raw_text  = file_get_contents( $_FILES['plugin_list_file']['tmp_name'] );
\t\t}

\t\t$parsed = ${classPrefix}_List_Parser::parse( (string) $raw_text, $file_name, ${constPrefix}_ALLOW_ZIP_URLS, $default_type );
\t\twp_send_json_success( $parsed );
\t}

\tpublic function ajax_fetch_favorites() {
\t\t$this->verify_request_permissions();

\t\t$username = isset( $_POST['username'] ) ? sanitize_user( wp_unslash( $_POST['username'] ), true ) : '';
\t\t$page     = isset( $_POST['page'] ) ? max( 1, absint( $_POST['page'] ) ) : 1;

\t\tif ( '' === $username ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Enter a WordPress.org username.', '${slug}' ) ), 400 );
\t\t}

\t\t$result = ${classPrefix}_WpOrg_Client::get_favorites( $username, $page );
\t\tif ( is_wp_error( $result ) ) {
\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 502 );
\t\t}

\t\twp_send_json_success( $result );
\t}

\tpublic function ajax_search_wporg() {
\t\t$this->verify_request_permissions();

\t\t$query     = isset( $_POST['query'] ) ? sanitize_text_field( wp_unslash( $_POST['query'] ) ) : '';
\t\t$item_type = isset( $_POST['item_type'] ) && 'theme' === $_POST['item_type'] ? 'theme' : 'plugin';
\t\t$page      = isset( $_POST['page'] ) ? max( 1, absint( $_POST['page'] ) ) : 1;

\t\tif ( '' === $query ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Enter a search term.', '${slug}' ) ), 400 );
\t\t}

\t\t$result = 'theme' === $item_type
\t\t\t? ${classPrefix}_WpOrg_Client::search_themes( $query, $page )
\t\t\t: ${classPrefix}_WpOrg_Client::search_plugins( $query, $page );
\t\tif ( is_wp_error( $result ) ) {
\t\t\twp_send_json_error( array( 'message' => $result->get_error_message() ), 502 );
\t\t}

\t\twp_send_json_success( $result );
\t}

\tpublic function ajax_install_single() {
\t\t$item_type = isset( $_POST['item_type'] ) && 'theme' === $_POST['item_type'] ? 'theme' : 'plugin';
\t\t$this->verify_request_permissions( 'theme' === $item_type ? 'install_themes' : ${constPrefix}_CAPABILITY );

\t\t$pkg_slug    = isset( $_POST['slug'] ) ? sanitize_key( wp_unslash( $_POST['slug'] ) ) : '';
\t\t$activate    = ! empty( $_POST['activate'] ) && 'false' !== $_POST['activate'];
\t\t$overwrite   = ! empty( $_POST['overwrite'] ) && 'false' !== $_POST['overwrite'] && '0' !== $_POST['overwrite'];
\t\t$package_url = isset( $_POST['package_url'] ) ? esc_url_raw( wp_unslash( $_POST['package_url'] ), array( 'https' ) ) : '';

\t\tif ( '' !== $package_url && ! ${constPrefix}_ALLOW_ZIP_URLS ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Direct ZIP URL installs are disabled.', '${slug}' ) ), 403 );
\t\t}

\t\tif ( '' === $pkg_slug && '' === $package_url ) {
\t\t\twp_send_json_error( array( 'message' => __( 'Missing or invalid package slug or ZIP URL.', '${slug}' ) ), 400 );
\t\t}

\t\t$upgrader = new ${classPrefix}_Bulk_Upgrader();
\t\t$outcome  = $upgrader->install_and_maybe_activate( $pkg_slug, $activate, $package_url, $item_type, $overwrite );

\t\tif ( is_wp_error( $outcome ) ) {
\t\t\twp_send_json_error( array( 'message' => $outcome->get_error_message() ), 500 );
\t\t}

\t\twp_send_json_success( $outcome );
\t}

\tpublic function ajax_upload_local_zip() {
\t\t$kind      = isset( $_POST['package_kind'] ) && 'theme' === $_POST['package_kind'] ? 'theme' : 'plugin';
\t\t$this->verify_request_permissions( 'theme' === $kind ? 'install_themes' : ${constPrefix}_CAPABILITY );
\t\t$overwrite = ! empty( $_POST['overwrite'] ) && 'false' !== $_POST['overwrite'];
\t\t$activate  = ! empty( $_POST['activate'] ) && 'false' !== $_POST['activate'];
\t\t$file      = isset( $_FILES['package_zip'] ) ? $_FILES['package_zip'] : array();
\t\t$manager   = new ${classPrefix}_Local_Zip_Manager();
\t\t$outcome   = $manager->install_uploaded_zip( $file, $kind, $overwrite, $activate );
\t\tif ( is_wp_error( $outcome ) ) {
\t\t\twp_send_json_error( array( 'message' => $outcome->get_error_message() ), 400 );
\t\t}
\t\twp_send_json_success( $outcome );
\t}

\tpublic function handle_download_package_zip() {
\t\tcheck_admin_referer( '${slug}_download_zip' );
\t\t$kind = isset( $_GET['package_kind'] ) && 'theme' === $_GET['package_kind'] ? 'theme' : 'plugin';
\t\t$cap  = 'theme' === $kind ? 'install_themes' : 'install_plugins';
\t\tif ( ! current_user_can( $cap ) ) {
\t\t\twp_die( esc_html__( 'You do not have permission to download package archives.', '${slug}' ) );
\t\t}
\t\t$pkg_slug = isset( $_GET['package_slug'] )
\t\t\t? sanitize_key( wp_unslash( $_GET['package_slug'] ) )
\t\t\t: ( isset( $_GET['plugin_slug'] ) ? sanitize_key( wp_unslash( $_GET['plugin_slug'] ) ) : '' );
\t\t$zip_path = ${classPrefix}_Local_Zip_Manager::create_package_backup_zip( $pkg_slug, $kind );
\t\tif ( is_wp_error( $zip_path ) || ! file_exists( $zip_path ) ) {
\t\t\t$msg = is_wp_error( $zip_path ) ? $zip_path->get_error_message() : __( 'Could not create package ZIP backup.', '${slug}' );
\t\t\twp_die( esc_html( $msg ) );
\t\t}
\t\tnocache_headers();
\t\theader( 'Content-Type: application/zip' );
\t\theader( 'Content-Disposition: attachment; filename="' . sanitize_file_name( $pkg_slug . '.zip' ) . '"' );
\t\theader( 'Content-Length: ' . filesize( $zip_path ) );
\t\treadfile( $zip_path );
\t\t@unlink( $zip_path );
\t\texit;
\t}${extraAjaxMethods.join('\n')}
}

${classPrefix}_Plugin::instance();
`;

  const upgraderPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Bulk_Upgrader {

\tpublic function install_and_maybe_activate( $slug, $activate = true, $package_url = '', $item_type = 'plugin', $overwrite = false ) {
\t\trequire_once ABSPATH . 'wp-admin/includes/plugin.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/theme.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/file.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/plugin-install.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';

\t\tif ( 'theme' === $item_type ) {
\t\t\treturn $this->install_theme_package( $slug, $activate, $package_url, $overwrite );
\t\t}

\t\t$existing_file = $slug ? $this->find_installed_plugin_file( $slug ) : '';
\t\tif ( $existing_file && ! $overwrite ) {
\t\t\tif ( $activate && ! is_plugin_active( $existing_file ) ) {
\t\t\t\t$activation = activate_plugin( $existing_file );
\t\t\t\tif ( is_wp_error( $activation ) ) {
\t\t\t\t\treturn $activation;
\t\t\t\t}
\t\t\t\treturn array(
\t\t\t\t\t'slug'     => $slug,
\t\t\t\t\t'itemType' => 'plugin',
\t\t\t\t\t'status'   => 'installed',
\t\t\t\t\t'message'  => __( 'Already installed; activated successfully.', '${slug}' ),
\t\t\t\t);
\t\t\t}

\t\t\treturn array(
\t\t\t\t'slug'     => $slug,
\t\t\t\t'itemType' => 'plugin',
\t\t\t\t'status'   => 'already-installed',
\t\t\t\t'message'  => __( 'Already installed.', '${slug}' ),
\t\t\t);
\t\t}

\t\t$download_link = '';
\t\tif ( '' !== $package_url ) {
\t\t\t$validated_url = wp_http_validate_url( $package_url );
\t\t\t$path          = wp_parse_url( (string) $validated_url, PHP_URL_PATH );
\t\t\tif ( ! $validated_url || 0 !== strpos( $validated_url, 'https://' ) || ! $path || ! preg_match( '/\\.zip$/i', $path ) ) {
\t\t\t\treturn new WP_Error(
\t\t\t\t\t'invalid_zip_url',
\t\t\t\t\t__( 'Direct plugin package must be a valid, public HTTPS .zip URL.', '${slug}' )
\t\t\t\t);
\t\t\t}
\t\t\t$download_link = $validated_url;
\t\t} else {
\t\t\t$api = plugins_api(
\t\t\t\t'plugin_information',
\t\t\t\tarray(
\t\t\t\t\t'slug'   => $slug,
\t\t\t\t\t'fields' => array(
\t\t\t\t\t\t'short_description' => false,
\t\t\t\t\t\t'sections'          => false,
\t\t\t\t\t),
\t\t\t\t)
\t\t\t);

\t\t\tif ( is_wp_error( $api ) || empty( $api->download_link ) ) {
\t\t\t\treturn new WP_Error(
\t\t\t\t\t'plugin_not_found',
\t\t\t\t\tsprintf( __( 'Plugin "%s" could not be found on WordPress.org.', '${slug}' ), $slug )
\t\t\t\t);
\t\t\t}
\t\t\t$download_link = $api->download_link;
\t\t}

\t\t$skin     = new WP_Ajax_Upgrader_Skin();
\t\t$upgrader = new Plugin_Upgrader( $skin );
\t\t$result   = $upgrader->install(
\t\t\t$download_link,
\t\t\tarray(
\t\t\t\t'overwrite_package' => (bool) $overwrite,
\t\t\t\t'clear_destination' => (bool) $overwrite,
\t\t\t)
\t\t);

\t\tif ( is_wp_error( $result ) ) {
\t\t\treturn $result;
\t\t}
\t\tif ( is_wp_error( $skin->result ) ) {
\t\t\treturn $skin->result;
\t\t}
\t\tif ( ! $result ) {
\t\t\treturn new WP_Error(
\t\t\t\t'install_failed',
\t\t\t\tsprintf( __( 'WordPress could not unpack and install "%s".', '${slug}' ), $slug )
\t\t\t);
\t\t}

\t\t$plugin_file = $upgrader->plugin_info();
\t\tif ( $activate && $plugin_file ) {
\t\t\t$activation = activate_plugin( $plugin_file );
\t\t\tif ( is_wp_error( $activation ) ) {
\t\t\t\treturn new WP_Error(
\t\t\t\t\t'activation_failed',
\t\t\t\t\tsprintf( __( 'Installed "%1$s", but activation failed: %2$s', '${slug}' ), $slug, $activation->get_error_message() )
\t\t\t\t);
\t\t\t}
\t\t\treturn array(
\t\t\t\t'slug'     => $slug,
\t\t\t\t'itemType' => 'plugin',
\t\t\t\t'status'   => 'installed',
\t\t\t\t'message'  => __( 'Installed and activated.', '${slug}' ),
\t\t\t);
\t\t}

\t\treturn array(
\t\t\t'slug'     => $slug,
\t\t\t'itemType' => 'plugin',
\t\t\t'status'   => 'installed',
\t\t\t'message'  => __( 'Installed (inactive).', '${slug}' ),
\t\t);
\t}

\tprivate function install_theme_package( $slug, $activate = false, $package_url = '', $overwrite = false ) {
\t\t$existing = $slug ? wp_get_theme( $slug ) : null;
\t\tif ( $existing && $existing->exists() && ! $overwrite ) {
\t\t\tif ( $activate && current_user_can( 'switch_themes' ) ) {
\t\t\t\tswitch_theme( $existing->get_stylesheet() );
\t\t\t\treturn array(
\t\t\t\t\t'slug'     => $slug,
\t\t\t\t\t'itemType' => 'theme',
\t\t\t\t\t'status'   => 'installed',
\t\t\t\t\t'message'  => __( 'Theme already installed; switched to active theme.', '${slug}' ),
\t\t\t\t);
\t\t\t}
\t\t\treturn array(
\t\t\t\t'slug'     => $slug,
\t\t\t\t'itemType' => 'theme',
\t\t\t\t'status'   => 'already-installed',
\t\t\t\t'message'  => __( 'Theme already installed.', '${slug}' ),
\t\t\t);
\t\t}

\t\t$download_link = '';
\t\tif ( '' !== $package_url ) {
\t\t\t$validated_url = wp_http_validate_url( $package_url );
\t\t\t$path          = wp_parse_url( (string) $validated_url, PHP_URL_PATH );
\t\t\tif ( ! $validated_url || 0 !== strpos( $validated_url, 'https://' ) || ! $path || ! preg_match( '/\\.zip$/i', $path ) ) {
\t\t\t\treturn new WP_Error(
\t\t\t\t\t'invalid_zip_url',
\t\t\t\t\t__( 'Direct theme package must be a valid, public HTTPS .zip URL.', '${slug}' )
\t\t\t\t);
\t\t\t}
\t\t\t$download_link = $validated_url;
\t\t} else {
\t\t\t$api = themes_api(
\t\t\t\t'theme_information',
\t\t\t\tarray(
\t\t\t\t\t'slug'   => $slug,
\t\t\t\t\t'fields' => array(
\t\t\t\t\t\t'sections' => false,
\t\t\t\t\t\t'tags'     => false,
\t\t\t\t\t),
\t\t\t\t)
\t\t\t);
\t\t\tif ( is_wp_error( $api ) || empty( $api->download_link ) ) {
\t\t\t\treturn new WP_Error(
\t\t\t\t\t'theme_not_found',
\t\t\t\t\tsprintf( __( 'Theme "%s" could not be found on WordPress.org.', '${slug}' ), $slug )
\t\t\t\t);
\t\t\t}
\t\t\t$download_link = $api->download_link;
\t\t}

\t\t$skin     = new WP_Ajax_Upgrader_Skin();
\t\t$upgrader = new Theme_Upgrader( $skin );
\t\t$result   = $upgrader->install(
\t\t\t$download_link,
\t\t\tarray(
\t\t\t\t'overwrite_package' => (bool) $overwrite,
\t\t\t\t'clear_destination' => (bool) $overwrite,
\t\t\t)
\t\t);

\t\tif ( is_wp_error( $result ) ) {
\t\t\treturn $result;
\t\t}
\t\tif ( is_wp_error( $skin->result ) ) {
\t\t\treturn $skin->result;
\t\t}
\t\tif ( ! $result ) {
\t\t\treturn new WP_Error(
\t\t\t\t'theme_install_failed',
\t\t\t\tsprintf( __( 'WordPress could not unpack and install theme "%s".', '${slug}' ), $slug )
\t\t\t);
\t\t}

\t\t$theme_info = $upgrader->theme_info();
\t\t$stylesheet = $theme_info ? $theme_info->get_stylesheet() : $slug;
\t\tif ( $activate && '' !== $stylesheet && current_user_can( 'switch_themes' ) ) {
\t\t\tswitch_theme( $stylesheet );
\t\t\treturn array(
\t\t\t\t'slug'     => $stylesheet,
\t\t\t\t'itemType' => 'theme',
\t\t\t\t'status'   => 'installed',
\t\t\t\t'message'  => __( 'Theme installed and activated.', '${slug}' ),
\t\t\t);
\t\t}

\t\treturn array(
\t\t\t'slug'     => $stylesheet,
\t\t\t'itemType' => 'theme',
\t\t\t'status'   => 'installed',
\t\t\t'message'  => __( 'Theme installed (inactive).', '${slug}' ),
\t\t);
\t}

\tprivate function find_installed_plugin_file( $slug ) {
\t\t$all_plugins = get_plugins();
\t\tforeach ( array_keys( $all_plugins ) as $plugin_file ) {
\t\t\tif ( 0 === strpos( $plugin_file, $slug . '/' ) || $plugin_file === $slug . '.php' ) {
\t\t\t\treturn $plugin_file;
\t\t\t}
\t\t}
\t\treturn '';
\t}
}
`;

  const wpOrgClientPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_WpOrg_Client {

\tpublic static function get_favorites( $username, $page = 1 ) {
\t\trequire_once ABSPATH . 'wp-admin/includes/plugin-install.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/theme.php';

\t\t$plugin_response = plugins_api(
\t\t\t'query_plugins',
\t\t\tarray(
\t\t\t\t'user'     => $username,
\t\t\t\t'page'     => max( 1, (int) $page ),
\t\t\t\t'per_page' => 36,
\t\t\t\t'fields'   => array(
\t\t\t\t\t'short_description' => true,
\t\t\t\t\t'active_installs'   => true,
\t\t\t\t\t'rating'            => true,
\t\t\t\t\t'sections'          => false,
\t\t\t\t),
\t\t\t)
\t\t);

\t\t// WordPress.org Themes API requires browse=favorites paired with user.
\t\t$theme_response = themes_api(
\t\t\t'query_themes',
\t\t\tarray(
\t\t\t\t'browse'   => 'favorites',
\t\t\t\t'user'     => $username,
\t\t\t\t'page'     => max( 1, (int) $page ),
\t\t\t\t'per_page' => 36,
\t\t\t\t'fields'   => array(
\t\t\t\t\t'description'     => true,
\t\t\t\t\t'active_installs' => true,
\t\t\t\t\t'rating'          => true,
\t\t\t\t\t'sections'        => false,
\t\t\t\t),
\t\t\t)
\t\t);

\t\tif ( is_wp_error( $plugin_response ) && is_wp_error( $theme_response ) ) {
\t\t\treturn $plugin_response;
\t\t}

\t\t$plugin_data = is_wp_error( $plugin_response )
\t\t\t? array( 'plugins' => array(), 'total' => 0 )
\t\t\t: self::format_query_response( $plugin_response );
\t\t$theme_data  = is_wp_error( $theme_response )
\t\t\t? array( 'plugins' => array(), 'total' => 0 )
\t\t\t: self::format_theme_query_response( $theme_response );

\t\t$combined = array_merge( $plugin_data['plugins'], $theme_data['plugins'] );

\t\treturn array(
\t\t\t'plugins'     => $combined,
\t\t\t'pluginCount' => count( $plugin_data['plugins'] ),
\t\t\t'themeCount'  => count( $theme_data['plugins'] ),
\t\t\t'total'       => (int) $plugin_data['total'] + (int) $theme_data['total'],
\t\t);
\t}

\tpublic static function search_plugins( $search, $page = 1 ) {
\t\trequire_once ABSPATH . 'wp-admin/includes/plugin-install.php';

\t\t$response = plugins_api(
\t\t\t'query_plugins',
\t\t\tarray(
\t\t\t\t'search'   => $search,
\t\t\t\t'page'     => max( 1, (int) $page ),
\t\t\t\t'per_page' => 24,
\t\t\t\t'fields'   => array(
\t\t\t\t\t'short_description' => true,
\t\t\t\t\t'active_installs'   => true,
\t\t\t\t\t'rating'            => true,
\t\t\t\t\t'sections'          => false,
\t\t\t\t),
\t\t\t)
\t\t);

\t\tif ( is_wp_error( $response ) ) {
\t\t\treturn $response;
\t\t}

\t\treturn self::format_query_response( $response );
\t}

\tpublic static function search_themes( $search, $page = 1 ) {
\t\trequire_once ABSPATH . 'wp-admin/includes/theme.php';

\t\t$response = themes_api(
\t\t\t'query_themes',
\t\t\tarray(
\t\t\t\t'search'   => $search,
\t\t\t\t'page'     => max( 1, (int) $page ),
\t\t\t\t'per_page' => 24,
\t\t\t\t'fields'   => array(
\t\t\t\t\t'description'     => true,
\t\t\t\t\t'active_installs' => true,
\t\t\t\t\t'rating'          => true,
\t\t\t\t\t'sections'        => false,
\t\t\t\t),
\t\t\t)
\t\t);

\t\tif ( is_wp_error( $response ) ) {
\t\t\treturn $response;
\t\t}

\t\treturn self::format_theme_query_response( $response );
\t}

\tprivate static function format_theme_query_response( $response ) {
\t\t$items  = array();
\t\t$themes = isset( $response->themes ) && is_array( $response->themes ) ? $response->themes : array();
\t\tforeach ( $themes as $theme ) {
\t\t\t$theme = (array) $theme;
\t\t\t$author = '';
\t\t\tif ( isset( $theme['author'] ) && is_array( $theme['author'] ) ) {
\t\t\t\t$author = (string) ( $theme['author']['display_name'] ?? $theme['author']['user_nicename'] ?? '' );
\t\t\t} elseif ( isset( $theme['author'] ) && is_object( $theme['author'] ) ) {
\t\t\t\t$author = (string) ( $theme['author']->display_name ?? $theme['author']->user_nicename ?? '' );
\t\t\t} else {
\t\t\t\t$author = (string) ( $theme['author'] ?? '' );
\t\t\t}
\t\t\t$items[] = array(
\t\t\t\t'slug'             => sanitize_key( $theme['slug'] ?? '' ),
\t\t\t\t'itemType'         => 'theme',
\t\t\t\t'name'             => wp_strip_all_tags( html_entity_decode( (string) ( $theme['name'] ?? '' ), ENT_QUOTES, 'UTF-8' ) ),
\t\t\t\t'version'          => sanitize_text_field( (string) ( $theme['version'] ?? '' ) ),
\t\t\t\t'author'           => wp_strip_all_tags( $author ),
\t\t\t\t'shortDescription' => wp_trim_words( wp_strip_all_tags( (string) ( $theme['description'] ?? '' ) ), 28 ),
\t\t\t\t'activeInstalls'   => absint( $theme['active_installs'] ?? 0 ),
\t\t\t\t'rating'           => absint( $theme['rating'] ?? 0 ),
\t\t\t);
\t\t}

\t\treturn array(
\t\t\t'plugins' => $items,
\t\t\t'total'   => isset( $response->info['results'] ) ? absint( $response->info['results'] ) : count( $items ),
\t\t);
\t}

\tprivate static function format_query_response( $response ) {
\t\t$items   = array();
\t\t$plugins = isset( $response->plugins ) && is_array( $response->plugins ) ? $response->plugins : array();

\t\tforeach ( $plugins as $plugin ) {
\t\t\t$plugin = (array) $plugin;
\t\t\t$items[] = array(
\t\t\t\t'slug'             => sanitize_key( $plugin['slug'] ?? '' ),
\t\t\t\t'itemType'         => 'plugin',
\t\t\t\t'name'             => wp_strip_all_tags( html_entity_decode( (string) ( $plugin['name'] ?? '' ), ENT_QUOTES, 'UTF-8' ) ),
\t\t\t\t'version'          => sanitize_text_field( (string) ( $plugin['version'] ?? '' ) ),
\t\t\t\t'author'           => wp_strip_all_tags( (string) ( $plugin['author'] ?? '' ) ),
\t\t\t\t'shortDescription' => wp_strip_all_tags( (string) ( $plugin['short_description'] ?? '' ) ),
\t\t\t\t'activeInstalls'   => absint( $plugin['active_installs'] ?? 0 ),
\t\t\t\t'rating'           => absint( $plugin['rating'] ?? 0 ),
\t\t\t);
\t\t}

\t\treturn array(
\t\t\t'plugins' => $items,
\t\t\t'total'   => isset( $response->info['results'] ) ? absint( $response->info['results'] ) : count( $items ),
\t\t);
\t}
}
`;

  const listParserPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_List_Parser {

\tpublic static function parse( $raw_text, $file_name = '', $allow_zip_urls = true, $default_type = 'plugin' ) {
\t\t$trimmed      = trim( (string) $raw_text );
\t\t$ext          = strtolower( pathinfo( (string) $file_name, PATHINFO_EXTENSION ) );
\t\t$fallback     = 'theme' === $default_type ? 'theme' : 'plugin';
\t\t$entries      = array();
\t\t$seen         = array();
\t\t$invalid      = array();

\t\tif ( '' === $trimmed ) {
\t\t\treturn array( 'entries' => $entries, 'invalid' => $invalid );
\t\t}

\t\tif ( 'json' === $ext || 0 === strpos( $trimmed, '[' ) || 0 === strpos( $trimmed, '{' ) ) {
\t\t\t$decoded = json_decode( $trimmed, true );
\t\t\tif ( is_array( $decoded ) ) {
\t\t\t\t$bags = array();
\t\t\t\tif ( isset( $decoded['plugins'] ) && is_array( $decoded['plugins'] ) ) {
\t\t\t\t\tforeach ( $decoded['plugins'] as $it ) { $bags[] = array( 'item' => $it, 'type' => 'plugin' ); }
\t\t\t\t}
\t\t\t\tif ( isset( $decoded['themes'] ) && is_array( $decoded['themes'] ) ) {
\t\t\t\t\tforeach ( $decoded['themes'] as $it ) { $bags[] = array( 'item' => $it, 'type' => 'theme' ); }
\t\t\t\t}
\t\t\t\tif ( empty( $bags ) ) {
\t\t\t\t\tforeach ( $decoded as $it ) { $bags[] = array( 'item' => $it, 'type' => $fallback ); }
\t\t\t\t}
\t\t\t\tforeach ( $bags as $bag ) {
\t\t\t\t\t$item      = $bag['item'];
\t\t\t\t\t$item_type = $bag['type'];
\t\t\t\t\tif ( is_array( $item ) && ! empty( $item['type'] ) ) {
\t\t\t\t\t\t$item_type = 'theme' === strtolower( (string) $item['type'] ) ? 'theme' : 'plugin';
\t\t\t\t\t}
\t\t\t\t\t$token    = is_array( $item ) ? (string) ( $item['zipUrl'] ?? $item['url'] ?? $item['slug'] ?? '' ) : (string) $item;
\t\t\t\t\t$activate = is_array( $item ) && isset( $item['activate'] ) ? (bool) $item['activate'] : null;
\t\t\t\t\tself::append_token( $token, $activate, $allow_zip_urls, $item_type, $entries, $seen, $invalid );
\t\t\t\t}
\t\t\t\treturn array( 'entries' => $entries, 'invalid' => $invalid );
\t\t\t}
\t\t}

\t\t$lines = preg_split( '/\\r\\n|\\r|\\n/', $trimmed );
\t\tforeach ( $lines as $index => $line ) {
\t\t\t$line = trim( $line );
\t\t\tif ( '' === $line || 0 === strpos( $line, '#' ) || 0 === strpos( $line, '//' ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\tif ( 0 === $index && preg_match( '/^(slug|plugin|theme|url)\\b/i', $line ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$cols      = str_getcsv( $line );
\t\t\t$item_type = $fallback;
\t\t\t$token     = isset( $cols[4] ) && '' !== trim( $cols[4] )
\t\t\t\t? trim( $cols[4] )
\t\t\t\t: ( isset( $cols[3] ) && 0 === stripos( trim( $cols[3] ), 'https://' ) ? trim( $cols[3] ) : ( isset( $cols[0] ) ? trim( $cols[0] ) : '' ) );
\t\t\tif ( isset( $cols[2] ) && in_array( strtolower( trim( $cols[2] ) ), array( 'plugin', 'theme' ), true ) ) {
\t\t\t\t$item_type = strtolower( trim( $cols[2] ) );
\t\t\t\t$activate  = isset( $cols[3] ) ? self::parse_bool( $cols[3] ) : null;
\t\t\t} else {
\t\t\t\t$activate = isset( $cols[2] ) && null !== self::parse_bool( $cols[2] )
\t\t\t\t\t? self::parse_bool( $cols[2] )
\t\t\t\t\t: ( isset( $cols[1] ) ? self::parse_bool( $cols[1] ) : null );
\t\t\t}
\t\t\tself::append_token( $token, $activate, $allow_zip_urls, $item_type, $entries, $seen, $invalid );
\t\t}

\t\treturn array( 'entries' => $entries, 'invalid' => $invalid );
\t}

\tprivate static function append_token( $token, $activate, $allow_zip_urls, $default_type, &$entries, &$seen, &$invalid ) {
\t\t$parsed = self::extract_package( $token, $allow_zip_urls, $default_type );
\t\tif ( null === $parsed ) {
\t\t\t$invalid[] = sanitize_text_field( $token );
\t\t\treturn;
\t\t}
\t\t$slug = $parsed['slug'];
\t\t$key  = $parsed['itemType'] . ':' . $slug;
\t\tif ( isset( $seen[ $key ] ) ) {
\t\t\treturn;
\t\t}
\t\t$seen[ $key ] = true;
\t\t$entries[]    = array(
\t\t\t'slug'       => $slug,
\t\t\t'itemType'   => $parsed['itemType'],
\t\t\t'packageUrl' => $parsed['packageUrl'],
\t\t\t'activate'   => $activate,
\t\t);
\t}

\tprivate static function extract_package( $token, $allow_zip_urls, $default_type = 'plugin' ) {
\t\t$token     = trim( $token, " \\t\\n\\r\\0\\x0B\\"'" );
\t\t$item_type = 'theme' === $default_type ? 'theme' : 'plugin';
\t\tif ( 0 === stripos( $token, 'theme:' ) ) {
\t\t\t$item_type = 'theme';
\t\t\t$token     = trim( substr( $token, 6 ) );
\t\t} elseif ( 0 === stripos( $token, 'plugin:' ) ) {
\t\t\t$item_type = 'plugin';
\t\t\t$token     = trim( substr( $token, 7 ) );
\t\t}
\t\tif ( preg_match( '#wordpress\\.org/themes/([a-z0-9-]+)#i', $token, $matches ) ) {
\t\t\treturn array( 'slug' => sanitize_key( $matches[1] ), 'itemType' => 'theme', 'packageUrl' => '' );
\t\t}
\t\tif ( preg_match( '#wordpress\\.org/plugins/([a-z0-9-]+)#i', $token, $matches ) ) {
\t\t\treturn array( 'slug' => sanitize_key( $matches[1] ), 'itemType' => 'plugin', 'packageUrl' => '' );
\t\t}
\t\tif ( $allow_zip_urls && 0 === stripos( $token, 'https://' ) ) {
\t\t\t$validated = wp_http_validate_url( $token );
\t\t\t$path      = wp_parse_url( (string) $validated, PHP_URL_PATH );
\t\t\tif ( $validated && $path && preg_match( '/\\.zip$/i', $path ) ) {
\t\t\t\t$base = basename( $path, '.zip' );
\t\t\t\t$slug = sanitize_key( preg_replace( '/[-._]v?\\d+(?:\\.\\d+){1,3}$/i', '', $base ) );
\t\t\t\tif ( '' !== $slug ) {
\t\t\t\t\treturn array( 'slug' => $slug, 'itemType' => $item_type, 'packageUrl' => $validated );
\t\t\t\t}
\t\t\t}
\t\t\treturn null;
\t\t}
\t\t$slug = sanitize_key( $token );
\t\tif ( preg_match( '/^[a-z0-9][a-z0-9-]{0,199}$/', $slug ) ) {
\t\t\treturn array( 'slug' => $slug, 'itemType' => $item_type, 'packageUrl' => '' );
\t\t}
\t\treturn null;
\t}

\tprivate static function parse_bool( $value ) {
\t\t$lower = strtolower( trim( (string) $value ) );
\t\tif ( in_array( $lower, array( '1', 'true', 'yes', 'active', 'activate' ), true ) ) {
\t\t\treturn true;
\t\t}
\t\tif ( in_array( $lower, array( '0', 'false', 'no', 'inactive' ), true ) ) {
\t\t\treturn false;
\t\t}
\t\treturn null;
\t}
}
`;

  const adminJs = buildWpAdminJs();
  const adminCss = buildWpAdminCss();

  const adminPagesFile = generateAdminPagesPhpFile({
    slug,
    actionPrefix,
    classPrefix,
    constPrefix,
    pluginName,
    defaultFavoritesUser,
    acceptedExtensions,
    config: {
      ...config,
      modules,
    },
  });

  const enabledModuleLines = DEVKIT_MODULE_DESCRIPTORS.filter((m) => modules[m.key]).map(
    (m) => `* ${m.label}: ${m.summary}`
  );

  const readmeTxt = `=== ${pluginName} ===
Contributors: ${author}
Tags: bulk install, plugins, favorites, devkit, debug, system info, maintenance, snippets, backup
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: ${version}
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

${description}

== Description ==

${pluginName} adds a top-level **BulkCraft DevKit** menu in the WordPress Admin sidebar with a live **Modules Hub** (toggle any packaged module on or off inside WordPress), **Bulk Plugin Installer**, and dedicated submenus for every enabled DevKit module.

Core Bulk Installer Features:
* Upload plugin lists in ${acceptedExtensions.join(', ')} format or paste WordPress.org slugs, WP.org URLs, or direct HTTPS .zip URLs.
* Load favorite plugins directly from any WordPress.org username using the official WordPress.org Plugins API.
* Search the WordPress.org directory and queue multiple plugins at once.
* Sequential AJAX installation using WordPress core Plugin_Upgrader to prevent PHP timeouts.
${enabledModuleLines.length > 0 ? `\nPackaged DevKit Modules:\n${enabledModuleLines.join('\n')}` : ''}

== Installation ==

1. Upload \`${slug}.zip\` via **Plugins -> Add New -> Upload Plugin** in WordPress Admin.
2. Activate **${pluginName}**.
3. Open **BulkCraft DevKit** in the left WordPress Admin sidebar to access **Modules Hub**, **Bulk Plugin Installer**, and all packaged DevKit module submenus.

== Changelog ==

= ${version} =
* Top-level BulkCraft DevKit sidebar menu with dedicated module submenus and live in-WordPress module toggles.
`;

  const enabledDevKitFiles = generateEnabledDevKitPhpFiles(slug, classPrefix, {
    ...config,
    modules,
  });
  const localZipManagerFile = generateLocalZipManagerPhpFile(slug, classPrefix);

  return [
    {
      path: `${slug}/${slug}.php`,
      language: 'php',
      content: mainPhp,
      summary: 'Main plugin bootstrap, top-level BulkCraft DevKit WP Admin menu, live module toggles, and nonced AJAX endpoints.',
    },
    adminPagesFile,
    {
      path: `${slug}/includes/class-bulk-upgrader.php`,
      language: 'php',
      content: upgraderPhp,
      summary: 'Core Plugin_Upgrader & Theme_Upgrader wrapper supporting WordPress.org slugs, direct HTTPS ZIP URLs, and in-place overwrites.',
    },
    localZipManagerFile,
    {
      path: `${slug}/includes/class-wporg-client.php`,
      language: 'php',
      content: wpOrgClientPhp,
      summary: 'WordPress.org Plugins & Themes API client for profile favorites and directory search.',
    },
    {
      path: `${slug}/includes/class-list-parser.php`,
      language: 'php',
      content: listParserPhp,
      summary: 'Server-side parser for uploaded TXT, CSV, JSON, and HTTPS ZIP plugin & theme lists.',
    },
    ...enabledDevKitFiles,
    {
      path: `${slug}/assets/admin.js`,
      language: 'js',
      content: adminJs,
      summary: 'Screen-aware WordPress Admin JS controller for Modules Hub, Unified Plugins & Themes Installer, Code Snippets, and all DevKit submenus.',
    },
    {
      path: `${slug}/assets/admin.css`,
      language: 'css',
      content: adminCss,
      summary: 'Full-width ergonomic WordPress Admin stylesheet with compact spacing, toggle switches, and dark CodeMirror styling.',
    },
    {
      path: `${slug}/readme.txt`,
      language: 'txt',
      content: readmeTxt,
      summary: 'Standard WordPress plugin readme listing packaged modules and sidebar navigation steps.',
    },
  ];
}

export async function buildPluginZipUint8Array(
  files: GeneratedPluginFile[],
  editedOverrides: Record<string, string> = {}
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const file of files) {
    const content = editedOverrides[file.path] ?? file.content;
    zip.file(file.path, content);
  }
  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function downloadWordPressPluginZip(
  config: PluginBuildConfig,
  files: GeneratedPluginFile[],
  editedOverrides: Record<string, string> = {},
  customZipName?: string
): Promise<string> {
  const bytes = await buildPluginZipUint8Array(files, editedOverrides);
  const slug = sanitizePluginSlug(config.pluginSlug) || 'bulkcraft-plugin-installer';
  const fileName = customZipName && customZipName.endsWith('.zip') ? customZipName : `${slug}.zip`;

  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

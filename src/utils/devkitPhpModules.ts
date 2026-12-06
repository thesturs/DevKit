import type {
  DevKitModuleKey,
  DevKitModulesConfig,
  GeneratedPluginFile,
  PluginBuildConfig,
} from '../types/plugin';
import { generateCodeSnippetsPhpFile } from './devkitCodeSnippetsPhp';
import { generateExtraDevKitPhpFiles } from './devkitExtraPhpModules';

export interface DevKitModuleDescriptor {
  key: DevKitModuleKey;
  label: string;
  shortLabel: string;
  phpFile: string;
  summary: string;
}

export const DEVKIT_MODULE_DESCRIPTORS: DevKitModuleDescriptor[] = [
  {
    key: 'codeSnippets',
    label: 'File-Based Code Snippets Manager (FluentSnippets Engine)',
    shortLabel: 'Code Snippets',
    phpFile: 'includes/class-code-snippets.php',
    summary:
      'Zero-database flat-file PHP, HTML, CSS, and JavaScript snippets with Standalone MU-Plugin mode, Gutenberg Block Editor CSS, custom shortcodes, AND/OR conditions, Safe Mode URL, and fatal-error log.',
  },
  {
    key: 'debugLog',
    label: 'Debug & Error Log Viewer',
    shortLabel: 'Debug & Logs',
    phpFile: 'includes/class-debug-manager.php',
    summary:
      'Toggle WP_DEBUG, WP_DEBUG_LOG, WP_DEBUG_DISPLAY, and SCRIPT_DEBUG safely with automatic wp-config.php backup, and filter, download, or clear wp-content/debug.log.',
  },
  {
    key: 'systemInfoCron',
    label: 'System Info & WP-Cron Inspector',
    shortLabel: 'System & Cron',
    phpFile: 'includes/class-system-info.php',
    summary:
      'Inspect PHP and WordPress versions, memory and upload limits, loaded PHP extensions, and scheduled WP-Cron hooks with manual run triggers.',
  },
  {
    key: 'fileManager',
    label: 'Protected wp-content File Manager',
    shortLabel: 'File Manager',
    phpFile: 'includes/class-file-manager.php',
    summary:
      'Browse and edit files confined strictly inside wp-content with dark syntax highlighting, smart completion, automatic .bak backups before saving, Save Changes As, and Restore to Original.',
  },
  {
    key: 'maintenanceDb',
    label: 'Maintenance Mode & Database Viewer',
    shortLabel: 'Maintenance & DB',
    phpFile: 'includes/class-site-utilities.php',
    summary:
      'Enable HTTP 503 maintenance mode with automatic admin bypass, and inspect $wpdb table row counts, sizes, sample rows, and CSV exports safely.',
  },
  {
    key: 'userSwitching',
    label: 'User Switching (Switch To / Back / Off)',
    shortLabel: 'User Switching',
    phpFile: 'includes/class-user-switching.php',
    summary:
      'Switch to any user account from Users or the toolbar, Switch Off to test logged-out views, and Switch Back instantly via signed HttpOnly cookies and a floating frontend bar.',
  },
  {
    key: 'dateShortcodes',
    label: 'Current Year, Date & Symbol Shortcodes',
    shortLabel: 'Date Shortcodes',
    phpFile: 'includes/class-date-shortcodes.php',
    summary:
      'Render dynamic [y], [year], [m], [d], [dmy] with format/offset attributes, copyright/trademark symbols ([c], [cy], [cyy], [tm], [sm]), [site_title], and [show_user_ip] in posts, menus, and widgets.',
  },
  {
    key: 'disableComments',
    label: 'Disable Comments & Spam Hardening',
    shortLabel: 'Disable Comments',
    phpFile: 'includes/class-disable-comments.php',
    summary:
      'Disable comments globally or per post type, block REST API & XML-RPC comment spam, hide comment menus/avatars/Discussion settings, stop comment feeds & pingbacks, and bulk delete legacy comments.',
  },
];

export function countEnabledDevKitModules(modules: DevKitModulesConfig): number {
  return Object.values(modules).filter(Boolean).length;
}

export interface DebugFlagsState {
  wpDebug: boolean;
  wpDebugLog: boolean;
  wpDebugDisplay: boolean;
  scriptDebug: boolean;
}

export function generateWpConfigDebugSnippet(flags: DebugFlagsState): string {
  return [
    `define( 'WP_DEBUG', ${flags.wpDebug ? 'true' : 'false'} );`,
    `define( 'WP_DEBUG_LOG', ${flags.wpDebugLog ? 'true' : 'false'} );`,
    `define( 'WP_DEBUG_DISPLAY', ${flags.wpDebugDisplay ? 'true' : 'false'} );`,
    `define( 'SCRIPT_DEBUG', ${flags.scriptDebug ? 'true' : 'false'} );`,
  ].join('\n');
}

export function formatDiagnosticReport(metrics: Array<{ label: string; value: string }>): string {
  const lines = ['=== WordPress Site Diagnostics ==='];
  for (const item of metrics) {
    lines.push(`${item.label}: ${item.value}`);
  }
  return lines.join('\n');
}

function escapePhpSingle(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').trim();
}

export function generateLocalZipManagerPhpFile(
  slug: string,
  classPrefix: string
): GeneratedPluginFile {
  return {
    path: `${slug}/includes/class-local-zip-manager.php`,
    language: 'php',
    summary:
      'Core local .zip installer & overwrite handler for plugins and parent/child themes plus .zip backup exporter for installed plugins and themes.',
    content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Local_Zip_Manager {

\t/**
\t * Installs a local uploaded .zip package as a plugin or theme, optionally overwriting an existing active package.
\t *
\t * @param array  $file_entry     Single uploaded file entry from $_FILES.
\t * @param string $package_kind   'plugin' or 'theme'.
\t * @param bool   $overwrite      Overwrite existing folder without deactivating first.
\t * @param bool   $activate       Activate plugin or switch theme after installation.
\t * @return array|WP_Error
\t */
\tpublic function install_uploaded_zip( $file_entry, $package_kind = 'plugin', $overwrite = true, $activate = false ) {
\t\tif ( empty( $file_entry['tmp_name'] ) || empty( $file_entry['name'] ) ) {
\t\t\treturn new WP_Error( 'missing_zip', __( 'No ZIP archive uploaded.', '${slug}' ) );
\t\t}

\t\t$required_cap = 'theme' === $package_kind ? 'install_themes' : 'install_plugins';
\t\tif ( ! current_user_can( $required_cap ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Insufficient permissions for this package type.', '${slug}' ) );
\t\t}

\t\t$filename = sanitize_file_name( (string) $file_entry['name'] );
\t\tif ( ! preg_match( '/\\.zip$/i', $filename ) ) {
\t\t\treturn new WP_Error( 'invalid_extension', __( 'Only .zip archives are accepted.', '${slug}' ) );
\t\t}

\t\t$file_type = wp_check_filetype( $filename, array( 'zip' => 'application/zip' ) );
\t\tif ( empty( $file_type['ext'] ) ) {
\t\t\treturn new WP_Error( 'invalid_mime', __( 'Invalid ZIP file type.', '${slug}' ) );
\t\t}

\t\trequire_once ABSPATH . 'wp-admin/includes/file.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/plugin.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/theme.php';
\t\trequire_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';

\t\t$skin = new WP_Ajax_Upgrader_Skin();
\t\t$args = array(
\t\t\t'overwrite_package' => (bool) $overwrite,
\t\t\t'clear_destination' => (bool) $overwrite,
\t\t);

\t\tif ( 'theme' === $package_kind ) {
\t\t\t$upgrader = new Theme_Upgrader( $skin );
\t\t\t$result   = $upgrader->install( $file_entry['tmp_name'], $args );
\t\t\tif ( is_wp_error( $result ) ) {
\t\t\t\treturn $result;
\t\t\t}
\t\t\tif ( is_wp_error( $skin->result ) ) {
\t\t\t\treturn $skin->result;
\t\t\t}
\t\t\t$theme_info = $upgrader->theme_info();
\t\t\t$stylesheet = $theme_info ? $theme_info->get_stylesheet() : '';
\t\t\tif ( $activate && '' !== $stylesheet && current_user_can( 'switch_themes' ) ) {
\t\t\t\tswitch_theme( $stylesheet );
\t\t\t\treturn array(
\t\t\t\t\t'file'    => $filename,
\t\t\t\t\t'kind'    => 'theme',
\t\t\t\t\t'slug'    => $stylesheet,
\t\t\t\t\t'message' => __( 'Theme installed and activated.', '${slug}' ),
\t\t\t\t);
\t\t\t}
\t\t\treturn array(
\t\t\t\t'file'    => $filename,
\t\t\t\t'kind'    => 'theme',
\t\t\t\t'slug'    => $stylesheet,
\t\t\t\t'message' => $overwrite
\t\t\t\t\t? __( 'Theme installed / overwritten successfully.', '${slug}' )
\t\t\t\t\t: __( 'Theme installed successfully.', '${slug}' ),
\t\t\t);
\t\t}

\t\t$upgrader = new Plugin_Upgrader( $skin );
\t\t$result   = $upgrader->install( $file_entry['tmp_name'], $args );
\t\tif ( is_wp_error( $result ) ) {
\t\t\treturn $result;
\t\t}
\t\tif ( is_wp_error( $skin->result ) ) {
\t\t\treturn $skin->result;
\t\t}

\t\t$plugin_file = $upgrader->plugin_info();
\t\tif ( $activate && $plugin_file && ! is_plugin_active( $plugin_file ) ) {
\t\t\t$activation = activate_plugin( $plugin_file );
\t\t\tif ( is_wp_error( $activation ) ) {
\t\t\t\treturn $activation;
\t\t\t}
\t\t}

\t\treturn array(
\t\t\t'file'    => $filename,
\t\t\t'kind'    => 'plugin',
\t\t\t'message' => $activate
\t\t\t\t? __( 'Plugin installed and activated.', '${slug}' )
\t\t\t\t: __( 'Plugin installed / updated in place.', '${slug}' ),
\t\t);
\t}

\t/**
\t * Packages an installed plugin or theme directory into a downloadable temporary ZIP backup.
\t *
\t * @param string $package_slug Installed directory slug.
\t * @param string $kind         'plugin' or 'theme'.
\t * @return string|WP_Error Path to temporary ZIP file.
\t */
\tpublic static function create_package_backup_zip( $package_slug, $kind = 'plugin' ) {
\t\tif ( ! class_exists( 'ZipArchive' ) ) {
\t\t\treturn new WP_Error( 'no_ziparchive', __( 'PHP ZipArchive extension is required.', '${slug}' ) );
\t\t}

\t\t$clean_slug = sanitize_key( $package_slug );
\t\t$base_dir   = 'theme' === $kind ? get_theme_root() : WP_PLUGIN_DIR;
\t\t$base_root  = realpath( $base_dir );
\t\t$target_dir = $base_root ? realpath( $base_root . DIRECTORY_SEPARATOR . $clean_slug ) : false;

\t\tif ( ! $base_root || ! $target_dir || 0 !== strpos( $target_dir, $base_root . DIRECTORY_SEPARATOR ) || ! is_dir( $target_dir ) ) {
\t\t\treturn new WP_Error( 'invalid_package_dir', __( 'Package folder not found on disk.', '${slug}' ) );
\t\t}

\t\t$temp_zip = wp_tempnam( $clean_slug . '.zip' );
\t\t$zip      = new ZipArchive();
\t\tif ( true !== $zip->open( $temp_zip, ZipArchive::OVERWRITE ) ) {
\t\t\treturn new WP_Error( 'zip_open_failed', __( 'Could not create backup ZIP archive.', '${slug}' ) );
\t\t}

\t\t$iterator = new RecursiveIteratorIterator(
\t\t\tnew RecursiveDirectoryIterator( $target_dir, RecursiveDirectoryIterator::SKIP_DOTS )
\t\t);

\t\tforeach ( $iterator as $file ) {
\t\t\tif ( $file->isFile() ) {
\t\t\t\t$full_path     = $file->getRealPath();
\t\t\t\t$relative_path = $clean_slug . '/' . ltrim( str_replace( $target_dir, '', $full_path ), '/\\\\' );
\t\t\t\t$zip->addFile( $full_path, $relative_path );
\t\t\t}
\t\t}

\t\t$zip->close();
\t\treturn $temp_zip;
\t}

\tpublic static function create_plugin_backup_zip( $plugin_slug ) {
\t\treturn self::create_package_backup_zip( $plugin_slug, 'plugin' );
\t}

\tpublic static function list_installed_plugins() {
\t\trequire_once ABSPATH . 'wp-admin/includes/plugin.php';
\t\t$all    = get_plugins();
\t\t$result = array();
\t\tforeach ( $all as $plugin_file => $data ) {
\t\t\t$folder = false !== strpos( $plugin_file, '/' ) ? dirname( $plugin_file ) : '';
\t\t\t$result[] = array(
\t\t\t\t'kind'    => 'plugin',
\t\t\t\t'file'    => $plugin_file,
\t\t\t\t'slug'    => sanitize_key( $folder ),
\t\t\t\t'name'    => wp_strip_all_tags( (string) ( $data['Name'] ?? $plugin_file ) ),
\t\t\t\t'version' => sanitize_text_field( (string) ( $data['Version'] ?? '' ) ),
\t\t\t\t'active'  => is_plugin_active( $plugin_file ),
\t\t\t\t'canZip'  => '' !== $folder && is_dir( WP_PLUGIN_DIR . DIRECTORY_SEPARATOR . $folder ),
\t\t\t);
\t\t}
\t\treturn $result;
\t}

\tpublic static function list_installed_themes() {
\t\t$all_themes   = wp_get_themes();
\t\t$active_sheet = get_stylesheet();
\t\t$result       = array();
\t\tforeach ( $all_themes as $stylesheet => $theme_obj ) {
\t\t\t$clean_sheet = sanitize_key( (string) $stylesheet );
\t\t\t$parent_slug = $theme_obj->parent() ? sanitize_key( (string) $theme_obj->get_template() ) : '';
\t\t\t$result[] = array(
\t\t\t\t'kind'    => 'theme',
\t\t\t\t'slug'    => $clean_sheet,
\t\t\t\t'name'    => wp_strip_all_tags( (string) $theme_obj->get( 'Name' ) ),
\t\t\t\t'version' => sanitize_text_field( (string) $theme_obj->get( 'Version' ) ),
\t\t\t\t'parent'  => $parent_slug,
\t\t\t\t'active'  => $active_sheet === $stylesheet,
\t\t\t\t'canZip'  => is_dir( $theme_obj->get_stylesheet_directory() ),
\t\t\t);
\t\t}
\t\treturn $result;
\t}
}
`,
  };
}

export function generateEnabledDevKitPhpFiles(
  slug: string,
  classPrefix: string,
  config: PluginBuildConfig
): GeneratedPluginFile[] {
  const files: GeneratedPluginFile[] = [];

  if (config.modules.debugLog) {
    files.push({
      path: `${slug}/includes/class-debug-manager.php`,
      language: 'php',
      summary:
        'Safe wp-config.php debug constant toggles (with .bak backup) and bounded wp-content/debug.log viewer/clearer.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Debug_Manager {

\tprivate const ALLOWED_CONSTANTS = array(
\t\t'WP_DEBUG',
\t\t'WP_DEBUG_LOG',
\t\t'WP_DEBUG_DISPLAY',
\t\t'SCRIPT_DEBUG',
\t);

\tpublic static function get_flags() {
\t\treturn array(
\t\t\t'WP_DEBUG'         => defined( 'WP_DEBUG' ) && WP_DEBUG,
\t\t\t'WP_DEBUG_LOG'     => defined( 'WP_DEBUG_LOG' ) && WP_DEBUG_LOG,
\t\t\t'WP_DEBUG_DISPLAY' => defined( 'WP_DEBUG_DISPLAY' ) && WP_DEBUG_DISPLAY,
\t\t\t'SCRIPT_DEBUG'     => defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG,
\t\t);
\t}

\tpublic static function update_wp_config_flags( $requested_flags ) {
\t\tif ( ! current_user_can( 'manage_options' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Only administrators can update wp-config.php.', '${slug}' ) );
\t\t}

\t\t$config_path = ABSPATH . 'wp-config.php';
\t\tif ( ! file_exists( $config_path ) || ! is_writable( $config_path ) ) {
\t\t\treturn new WP_Error( 'config_not_writable', __( 'wp-config.php is not writable on this server.', '${slug}' ) );
\t\t}

\t\t$contents = file_get_contents( $config_path );
\t\tif ( false === $contents ) {
\t\t\treturn new WP_Error( 'config_read_failed', __( 'Could not read wp-config.php.', '${slug}' ) );
\t\t}

\t\t// Always save a timestamped backup before modifying wp-config.php
\t\tcopy( $config_path, WP_CONTENT_DIR . '/wp-config-backup-' . gmdate( 'Ymd-His' ) . '.bak' );

\t\tforeach ( self::ALLOWED_CONSTANTS as $const_name ) {
\t\t\tif ( ! array_key_exists( $const_name, $requested_flags ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$bool_literal = ! empty( $requested_flags[ $const_name ] ) ? 'true' : 'false';
\t\t\t$replacement  = "define( '{$const_name}', {$bool_literal} );";
\t\t\t$pattern      = "/define\\(\\s*['\\\"]" . preg_quote( $const_name, '/' ) . "['\\\"]\\s*,\\s*[^\\)]+\\);/";

\t\t\tif ( preg_match( $pattern, $contents ) ) {
\t\t\t\t$contents = preg_replace( $pattern, $replacement, $contents, 1 );
\t\t\t} else {
\t\t\t\t$anchor   = "/* That's all, stop editing!";
\t\t\t\t$contents = str_replace( $anchor, $replacement . "\\n" . $anchor, $contents );
\t\t\t}
\t\t}

\t\tfile_put_contents( $config_path, $contents, LOCK_EX );
\t\treturn array( 'updated' => true );
\t}

\tpublic static function read_debug_log( $max_bytes = 131072 ) {
\t\t$log_path = WP_CONTENT_DIR . '/debug.log';
\t\tif ( ! file_exists( $log_path ) || ! is_readable( $log_path ) ) {
\t\t\treturn array(
\t\t\t\t'exists' => false,
\t\t\t\t'size'   => 0,
\t\t\t\t'lines'  => array(),
\t\t\t);
\t\t}

\t\t$size = filesize( $log_path );
\t\t$fh   = fopen( $log_path, 'rb' );
\t\tif ( ! $fh ) {
\t\t\treturn new WP_Error( 'log_open_failed', __( 'Could not open debug.log.', '${slug}' ) );
\t\t}

\t\tif ( $size > $max_bytes ) {
\t\t\tfseek( $fh, -$max_bytes, SEEK_END );
\t\t}
\t\t$raw = fread( $fh, $max_bytes );
\t\tfclose( $fh );

\t\t$lines = array_values( array_filter( preg_split( '/\\r\\n|\\r|\\n/', (string) $raw ) ) );
\t\treturn array(
\t\t\t'exists' => true,
\t\t\t'size'   => (int) $size,
\t\t\t'lines'  => array_slice( $lines, -250 ),
\t\t);
\t}

\tpublic static function clear_debug_log() {
\t\t$log_path = WP_CONTENT_DIR . '/debug.log';
\t\tif ( file_exists( $log_path ) && is_writable( $log_path ) ) {
\t\t\tfile_put_contents( $log_path, '', LOCK_EX );
\t\t}
\t\treturn array( 'cleared' => true );
\t}
}
`,
    });
  }

  if (config.modules.systemInfoCron) {
    files.push({
      path: `${slug}/includes/class-system-info.php`,
      language: 'php',
      summary:
        'Server/PHP/WordPress diagnostics, memory & upload limits, and WP-Cron schedule inspector with manual trigger.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_System_Info {

\tpublic static function collect_environment() {
\t\tglobal $wpdb;

\t\treturn array(
\t\t\t'wordpress_version'   => get_bloginfo( 'version' ),
\t\t\t'php_version'         => PHP_VERSION,
\t\t\t'database_version'    => $wpdb ? $wpdb->db_version() : 'unknown',
\t\t\t'server_software'     => isset( $_SERVER['SERVER_SOFTWARE'] ) ? sanitize_text_field( wp_unslash( $_SERVER['SERVER_SOFTWARE'] ) ) : 'Unknown',
\t\t\t'wp_memory_limit'     => defined( 'WP_MEMORY_LIMIT' ) ? WP_MEMORY_LIMIT : ini_get( 'memory_limit' ),
\t\t\t'wp_max_memory_limit' => defined( 'WP_MAX_MEMORY_LIMIT' ) ? WP_MAX_MEMORY_LIMIT : ini_get( 'memory_limit' ),
\t\t\t'php_memory_limit'    => ini_get( 'memory_limit' ),
\t\t\t'upload_max_filesize' => ini_get( 'upload_max_filesize' ),
\t\t\t'post_max_size'       => ini_get( 'post_max_size' ),
\t\t\t'max_execution_time'  => ini_get( 'max_execution_time' ) . 's',
\t\t\t'extensions'          => array(
\t\t\t\t'zip'     => class_exists( 'ZipArchive' ),
\t\t\t\t'curl'    => function_exists( 'curl_version' ),
\t\t\t\t'mbstring'=> extension_loaded( 'mbstring' ),
\t\t\t\t'imagick' => extension_loaded( 'imagick' ),
\t\t\t\t'opcache' => function_exists( 'opcache_get_status' ),
\t\t\t),
\t\t);
\t}

\tpublic static function list_cron_events() {
\t\t$crons  = _get_cron_array();
\t\t$events = array();

\t\tif ( ! is_array( $crons ) ) {
\t\t\treturn $events;
\t\t}

\t\tforeach ( $crons as $timestamp => $hooks ) {
\t\t\tforeach ( $hooks as $hook => $instances ) {
\t\t\t\tforeach ( $instances as $sig => $meta ) {
\t\t\t\t\t$events[] = array(
\t\t\t\t\t\t'hook'      => sanitize_text_field( $hook ),
\t\t\t\t\t\t'signature' => sanitize_key( $sig ),
\t\t\t\t\t\t'schedule'  => ! empty( $meta['schedule'] ) ? sanitize_text_field( $meta['schedule'] ) : 'single',
\t\t\t\t\t\t'next_run'  => gmdate( 'Y-m-d H:i:s', (int) $timestamp ) . ' UTC',
\t\t\t\t\t);
\t\t\t\t}
\t\t\t}
\t\t}

\t\treturn array_slice( $events, 0, 100 );
\t}

\tpublic static function trigger_cron_hook( $hook_name ) {
\t\t$hook  = sanitize_text_field( $hook_name );
\t\t$crons = _get_cron_array();
\t\tif ( ! is_array( $crons ) ) {
\t\t\treturn new WP_Error( 'no_crons', __( 'No scheduled cron events found.', '${slug}' ) );
\t\t}

\t\tforeach ( $crons as $hooks ) {
\t\t\tif ( isset( $hooks[ $hook ] ) && is_array( $hooks[ $hook ] ) ) {
\t\t\t\t$first = reset( $hooks[ $hook ] );
\t\t\t\t$args  = isset( $first['args'] ) && is_array( $first['args'] ) ? $first['args'] : array();
\t\t\t\tdo_action_ref_array( $hook, $args );
\t\t\t\treturn array( 'ran' => $hook );
\t\t\t}
\t\t}

\t\treturn new WP_Error( 'hook_not_found', __( 'Requested cron hook is not scheduled.', '${slug}' ) );
\t}
}
`,
    });
  }

  if (config.modules.fileManager) {
    files.push({
      path: `${slug}/includes/class-file-manager.php`,
      language: 'php',
      summary:
        'Strictly confined wp-content file browser and protected code editor with automatic .bak backups and Restore to Original.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_File_Manager {

\tprivate const EDITABLE_EXTENSIONS = array( 'php', 'js', 'css', 'txt', 'json', 'html', 'md' );

\t/**
\t * Resolves a relative path strictly inside WP_CONTENT_DIR, rejecting traversal and sensitive files.
\t */
\tpublic static function resolve_confined_path( $relative_path ) {
\t\t$root = realpath( WP_CONTENT_DIR );
\t\tif ( ! $root ) {
\t\t\treturn new WP_Error( 'invalid_root', __( 'wp-content directory could not be resolved.', '${slug}' ) );
\t\t}

\t\t$clean = ltrim( str_replace( array( '\\\\', "\\0" ), array( '/', '' ), (string) $relative_path ), '/' );
\t\tif ( false !== strpos( $clean, '..' ) ) {
\t\t\treturn new WP_Error( 'path_traversal', __( 'Path traversal sequences are not allowed.', '${slug}' ) );
\t\t}

\t\t$candidate = '' === $clean ? $root : $root . DIRECTORY_SEPARATOR . $clean;
\t\t$resolved  = realpath( $candidate );

\t\tif ( ! $resolved ) {
\t\t\treturn new WP_Error( 'not_found', __( 'Requested path does not exist.', '${slug}' ) );
\t\t}

\t\tif ( $resolved !== $root && 0 !== strpos( $resolved, $root . DIRECTORY_SEPARATOR ) ) {
\t\t\treturn new WP_Error( 'out_of_bounds', __( 'Access is strictly confined to wp-content.', '${slug}' ) );
\t\t}

\t\t$base = strtolower( basename( $resolved ) );
\t\tif ( in_array( $base, array( 'wp-config.php', '.htaccess' ), true ) ) {
\t\t\treturn new WP_Error( 'protected_file', __( 'This system file cannot be edited in the file manager.', '${slug}' ) );
\t\t}

\t\treturn $resolved;
\t}

\tpublic static function list_directory( $relative_dir = '' ) {
\t\t$resolved = self::resolve_confined_path( $relative_dir );
\t\tif ( is_wp_error( $resolved ) ) {
\t\t\treturn $resolved;
\t\t}
\t\tif ( ! is_dir( $resolved ) || ! is_readable( $resolved ) ) {
\t\t\treturn new WP_Error( 'not_dir', __( 'Requested path is not a readable directory.', '${slug}' ) );
\t\t}

\t\t$root    = realpath( WP_CONTENT_DIR );
\t\t$entries = @scandir( $resolved );
\t\t$dirs    = array();
\t\t$files   = array();

\t\tif ( is_array( $entries ) ) {
\t\t\tforeach ( $entries as $entry ) {
\t\t\t\tif ( '.' === $entry || '..' === $entry ) {
\t\t\t\t\tcontinue;
\t\t\t\t}
\t\t\t\tif ( '.bulkcraft.bak' === substr( $entry, -14 ) ) {
\t\t\t\t\tcontinue;
\t\t\t\t}
\t\t\t\t$full = realpath( $resolved . DIRECTORY_SEPARATOR . $entry );
\t\t\t\tif ( ! $full || 0 !== strpos( $full, $root . DIRECTORY_SEPARATOR ) ) {
\t\t\t\t\tcontinue;
\t\t\t\t}
\t\t\t\t$rel = ltrim( str_replace( array( $root, '\\\\' ), array( '', '/' ), $full ), '/' );
\t\t\t\tif ( is_dir( $full ) ) {
\t\t\t\t\t$dirs[] = array(
\t\t\t\t\t\t'name' => $entry,
\t\t\t\t\t\t'path' => $rel,
\t\t\t\t\t\t'type' => 'dir',
\t\t\t\t\t);
\t\t\t\t} elseif ( is_file( $full ) ) {
\t\t\t\t\t$ext = strtolower( pathinfo( $full, PATHINFO_EXTENSION ) );
\t\t\t\t\t$files[] = array(
\t\t\t\t\t\t'name'      => $entry,
\t\t\t\t\t\t'path'      => $rel,
\t\t\t\t\t\t'type'      => 'file',
\t\t\t\t\t\t'size'      => (int) filesize( $full ),
\t\t\t\t\t\t'editable'  => in_array( $ext, self::EDITABLE_EXTENSIONS, true ),
\t\t\t\t\t\t'hasBackup' => file_exists( $full . '.bulkcraft.bak' ),
\t\t\t\t\t);
\t\t\t\t}
\t\t\t}
\t\t}

\t\t$current_rel = $resolved === $root ? '' : ltrim( str_replace( array( $root, '\\\\' ), array( '', '/' ), $resolved ), '/' );
\t\treturn array(
\t\t\t'currentDir' => $current_rel,
\t\t\t'items'      => array_merge( $dirs, $files ),
\t\t);
\t}

\tpublic static function read_file( $relative_path ) {
\t\t$resolved = self::resolve_confined_path( $relative_path );
\t\tif ( is_wp_error( $resolved ) ) {
\t\t\treturn $resolved;
\t\t}
\t\tif ( ! is_file( $resolved ) || ! is_readable( $resolved ) ) {
\t\t\treturn new WP_Error( 'not_readable', __( 'Target file is not readable.', '${slug}' ) );
\t\t}
\t\tif ( filesize( $resolved ) > 524288 ) {
\t\t\treturn new WP_Error( 'file_too_large', __( 'Files larger than 512 KB cannot be opened in the inline editor.', '${slug}' ) );
\t\t}

\t\treturn array(
\t\t\t'path'       => $relative_path,
\t\t\t'hasBackup'  => file_exists( $resolved . '.bulkcraft.bak' ),
\t\t\t'content'    => (string) file_get_contents( $resolved ),
\t\t);
\t}

\tpublic static function save_file_with_backup( $relative_path, $new_content ) {
\t\tif ( ! current_user_can( 'manage_options' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator permission is required to save files.', '${slug}' ) );
\t\t}

\t\t$resolved = self::resolve_confined_path( $relative_path );
\t\tif ( is_wp_error( $resolved ) ) {
\t\t\treturn $resolved;
\t\t}

\t\t$ext = strtolower( pathinfo( $resolved, PATHINFO_EXTENSION ) );
\t\tif ( ! in_array( $ext, self::EDITABLE_EXTENSIONS, true ) ) {
\t\t\treturn new WP_Error( 'unsupported_ext', __( 'File extension is not editable.', '${slug}' ) );
\t\t}

\t\t// Preserve original clean copy on first edit so Restore to Original always works
\t\t$backup_path = $resolved . '.bulkcraft.bak';
\t\tif ( ! file_exists( $backup_path ) ) {
\t\t\tcopy( $resolved, $backup_path );
\t\t}

\t\tfile_put_contents( $resolved, (string) $new_content, LOCK_EX );
\t\treturn array(
\t\t\t'saved'     => true,
\t\t\t'hasBackup' => file_exists( $backup_path ),
\t\t);
\t}

\tpublic static function restore_original_file( $relative_path ) {
\t\tif ( ! current_user_can( 'manage_options' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator permission is required to restore files.', '${slug}' ) );
\t\t}

\t\t$resolved = self::resolve_confined_path( $relative_path );
\t\tif ( is_wp_error( $resolved ) ) {
\t\t\treturn $resolved;
\t\t}

\t\t$backup_path = $resolved . '.bulkcraft.bak';
\t\tif ( ! file_exists( $backup_path ) ) {
\t\t\treturn new WP_Error( 'no_backup', __( 'No original backup snapshot exists for this file.', '${slug}' ) );
\t\t}

\t\tcopy( $backup_path, $resolved );
\t\tunlink( $backup_path );

\t\treturn array(
\t\t\t'restored' => true,
\t\t\t'content'  => (string) file_get_contents( $resolved ),
\t\t);
\t}
}
`,
    });
  }

  if (config.modules.maintenanceDb) {
    const maintHeading = escapePhpSingle(
      config.maintenanceHeading || 'Scheduled Maintenance in Progress'
    );
    const maintMessage = escapePhpSingle(
      config.maintenanceMessage ||
        'We are updating plugins and performing routine site maintenance. Please check back in a few minutes.'
    );

    files.push({
      path: `${slug}/includes/class-site-utilities.php`,
      language: 'php',
      summary:
        'Admin-safe HTTP 503 Maintenance Mode toggle and read-safe $wpdb table size & row inspector.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Site_Utilities {

\tprivate const OPTION_KEY = '${slug.replace(/-/g, '_')}_maintenance';

\tpublic static function register_maintenance_hook() {
\t\tadd_action( 'template_redirect', array( __CLASS__, 'maybe_render_maintenance_page' ), 1 );
\t}

\tpublic static function get_maintenance_settings() {
\t\t$saved = get_option( self::OPTION_KEY, array() );
\t\treturn array(
\t\t\t'enabled' => ! empty( $saved['enabled'] ),
\t\t\t'heading' => ! empty( $saved['heading'] ) ? (string) $saved['heading'] : '${maintHeading}',
\t\t\t'message' => ! empty( $saved['message'] ) ? (string) $saved['message'] : '${maintMessage}',
\t\t);
\t}

\tpublic static function update_maintenance_settings( $enabled, $heading, $message ) {
\t\t$payload = array(
\t\t\t'enabled' => (bool) $enabled,
\t\t\t'heading' => sanitize_text_field( (string) $heading ),
\t\t\t'message' => sanitize_textarea_field( (string) $message ),
\t\t);
\t\tupdate_option( self::OPTION_KEY, $payload, false );
\t\treturn $payload;
\t}

\tpublic static function maybe_render_maintenance_page() {
\t\t$settings = self::get_maintenance_settings();
\t\tif ( ! $settings['enabled'] ) {
\t\t\treturn;
\t\t}
\t\t// Never lock out administrators, login, or AJAX requests
\t\tif ( is_admin() || wp_doing_ajax() || current_user_can( 'manage_options' ) ) {
\t\t\treturn;
\t\t}

\t\tstatus_header( 503 );
\t\theader( 'Retry-After: 600' );
\t\twp_die(
\t\t\t'<h1>' . esc_html( $settings['heading'] ) . '</h1><p>' . esc_html( $settings['message'] ) . '</p>',
\t\t\tesc_html( $settings['heading'] ),
\t\t\tarray( 'response' => 503 )
\t\t);
\t}

\tpublic static function list_database_tables() {
\t\tglobal $wpdb;
\t\t$rows   = $wpdb->get_results( 'SHOW TABLE STATUS', ARRAY_A );
\t\t$tables = array();

\t\tif ( ! is_array( $rows ) ) {
\t\t\treturn $tables;
\t\t}

\t\tforeach ( $rows as $row ) {
\t\t\t$name = (string) ( $row['Name'] ?? '' );
\t\t\tif ( 0 !== strpos( $name, $wpdb->prefix ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$tables[] = array(
\t\t\t\t'name'      => $name,
\t\t\t\t'engine'    => (string) ( $row['Engine'] ?? 'InnoDB' ),
\t\t\t\t'rows'      => (int) ( $row['Rows'] ?? 0 ),
\t\t\t\t'sizeBytes' => (int) ( $row['Data_length'] ?? 0 ) + (int) ( $row['Index_length'] ?? 0 ),
\t\t\t);
\t\t}

\t\treturn $tables;
\t}

\tpublic static function browse_table_rows( $table_name, $limit = 50, $offset = 0 ) {
\t\tglobal $wpdb;
\t\t$allowed_tables = $wpdb->get_col( 'SHOW TABLES' );
\t\tif ( ! is_array( $allowed_tables ) || ! in_array( $table_name, $allowed_tables, true ) ) {
\t\t\treturn new WP_Error( 'invalid_table', __( 'Requested table is not in the WordPress database allowlist.', '${slug}' ) );
\t\t}

\t\t$safe_limit  = max( 1, min( 100, (int) $limit ) );
\t\t$safe_offset = max( 0, (int) $offset );
\t\t$escaped_tbl = esc_sql( $table_name );

\t\t// Table name is verified against SHOW TABLES allowlist; pagination is parameterized
\t\t$sql  = $wpdb->prepare( "SELECT * FROM \`{$escaped_tbl}\` LIMIT %d OFFSET %d", $safe_limit, $safe_offset );
\t\t$rows = $wpdb->get_results( $sql, ARRAY_A );

\t\treturn array(
\t\t\t'table' => $table_name,
\t\t\t'rows'  => is_array( $rows ) ? $rows : array(),
\t\t);
\t}
}
`,
    });
  }

  files.push(...generateExtraDevKitPhpFiles(slug, classPrefix, config));

  if (config.modules.codeSnippets) {
    files.push(generateCodeSnippetsPhpFile(slug, classPrefix, config));
  }

  return files;
}

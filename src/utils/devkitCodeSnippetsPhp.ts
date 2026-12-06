import type { GeneratedPluginFile, PluginBuildConfig } from '../types/plugin';

function sanitizeStorageFolder(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'bulkcraft-snippet-storage';
}

export function generateCodeSnippetsPhpFile(
  slug: string,
  classPrefix: string,
  config: PluginBuildConfig
): GeneratedPluginFile {
  const storageFolder = sanitizeStorageFolder(
    config.snippetsStorageFolder || 'bulkcraft-snippet-storage'
  );
  const autoDisableOnError = config.snippetsAutoDisableOnError !== false ? 'true' : 'false';
  const safeModeConst = `${slug.replace(/-/g, '_').toUpperCase()}_SNIPPETS_SAFE_MODE`;
  const standaloneFileName = `${slug}-snippets-standalone.php`;

  return {
    path: `${slug}/includes/class-code-snippets.php`,
    language: 'php',
    summary:
      'File-based zero-DB FluentSnippets-grade code manager with Standalone MU-Plugin Mode, multi-group AND/OR conditional logic & scheduling, Gutenberg Block Editor CSS, custom parameterized shortcodes, JSON library import/export, and persistent fatal-error log with Safe Mode recovery.',
    content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Code_Snippets {

\tprivate const STORAGE_DIR_NAME      = '${storageFolder}';
\tprivate const STANDALONE_FILE_NAME  = '${standaloneFileName}';
\tprivate const AUTO_DISABLE_ON_ERROR = ${autoDisableOnError};
\tprivate const ALLOWED_TYPES         = array( 'php', 'html', 'css', 'js' );
\tprivate const ALLOWED_LOCATIONS     = array( 'everywhere', 'frontend', 'admin', 'wp_head', 'wp_footer', 'admin_footer', 'block_editor', 'shortcode' );

\t/** @var string|null Currently executing PHP snippet slug for fatal-error recovery */
\tprivate static $running_snippet_slug = null;

\t/** @var array|null Cached manifest array read directly from flat index.php (zero DB queries) */
\tprivate static $manifest_cache = null;

\tpublic static function register_hooks() {
\t\tif ( self::AUTO_DISABLE_ON_ERROR ) {
\t\t\tregister_shutdown_function( array( __CLASS__, 'handle_fatal_shutdown' ) );
\t\t}

\t\tadd_shortcode( 'bulkcraft_snippet', array( __CLASS__, 'render_shortcode_snippet' ) );
\t\tself::register_custom_shortcodes();

\t\tif ( self::is_safe_mode_active() ) {
\t\t\tadd_action( 'admin_notices', array( __CLASS__, 'render_safe_mode_notice' ) );
\t\t\treturn;
\t\t}

\t\t// Avoid double-executing runtime snippets when Standalone MU-Plugin runner is already booted
\t\tif ( defined( 'BULKCRAFT_SNIPPETS_STANDALONE_BOOTED' ) && BULKCRAFT_SNIPPETS_STANDALONE_BOOTED ) {
\t\t\treturn;
\t\t}

\t\t// Execute flat-file PHP snippets early with zero database queries
\t\tadd_action( 'plugins_loaded', array( __CLASS__, 'boot_php_snippets' ), 20 );
\t\tadd_action( 'wp_head', array( __CLASS__, 'render_head_snippets' ), 20 );
\t\tadd_action( 'wp_footer', array( __CLASS__, 'render_footer_snippets' ), 20 );
\t\tadd_action( 'admin_head', array( __CLASS__, 'render_admin_head_snippets' ), 20 );
\t\tadd_action( 'admin_footer', array( __CLASS__, 'render_admin_footer_snippets' ), 20 );
\t\tadd_action( 'enqueue_block_editor_assets', array( __CLASS__, 'enqueue_block_editor_snippets' ), 20 );
\t}

\tpublic static function get_storage_dir() {
\t\treturn WP_CONTENT_DIR . DIRECTORY_SEPARATOR . self::STORAGE_DIR_NAME;
\t}

\tpublic static function get_standalone_file_path() {
\t\treturn WP_CONTENT_DIR . DIRECTORY_SEPARATOR . 'mu-plugins' . DIRECTORY_SEPARATOR . self::STANDALONE_FILE_NAME;
\t}

\tpublic static function is_standalone_enabled() {
\t\treturn is_file( self::get_standalone_file_path() );
\t}

\t/**
\t * Enables or disables Standalone Mode by writing a zero-dependency runner into wp-content/mu-plugins/.
\t * Snippets keep executing even if the main plugin is later deactivated.
\t */
\tpublic static function set_standalone_mode( $enabled ) {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator and unfiltered_html capabilities are required to toggle Standalone Mode.', '${slug}' ) );
\t\t}

\t\t$mu_dir = WP_CONTENT_DIR . DIRECTORY_SEPARATOR . 'mu-plugins';
\t\t$target = self::get_standalone_file_path();

\t\tif ( ! $enabled ) {
\t\t\tif ( is_file( $target ) ) {
\t\t\t\tunlink( $target );
\t\t\t}
\t\t\treturn array(
\t\t\t\t'standaloneEnabled' => false,
\t\t\t\t'path'              => 'wp-content/mu-plugins/' . self::STANDALONE_FILE_NAME,
\t\t\t);
\t\t}

\t\t$ready = self::ensure_storage_ready();
\t\tif ( is_wp_error( $ready ) ) {
\t\t\treturn $ready;
\t\t}

\t\tif ( ! file_exists( $mu_dir ) ) {
\t\t\twp_mkdir_p( $mu_dir );
\t\t}
\t\tif ( ! is_dir( $mu_dir ) || ! is_writable( $mu_dir ) ) {
\t\t\treturn new WP_Error( 'mu_unwritable', __( 'wp-content/mu-plugins directory is not writable.', '${slug}' ) );
\t\t}

\t\t$runner = self::build_standalone_mu_plugin_code();
\t\tfile_put_contents( $target, $runner, LOCK_EX );
\t\tif ( function_exists( 'opcache_invalidate' ) ) {
\t\t\t@opcache_invalidate( $target, true );
\t\t}

\t\treturn array(
\t\t\t'standaloneEnabled' => true,
\t\t\t'path'              => 'wp-content/mu-plugins/' . self::STANDALONE_FILE_NAME,
\t\t);
\t}

\tprivate static function build_standalone_mu_plugin_code() {
\t\t$template = <<<'BULKCRAFT_MU'
<?php
/**
 * Plugin Name: BulkCraft Standalone Code Snippets Runner
 * Description: Zero-dependency MU-plugin executing flat-file snippets directly from wp-content/__STORAGE_FOLDER__/ with zero database queries.
 * Version: 1.0.0
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
if ( defined( '__SAFE_MODE_CONST__' ) && constant( '__SAFE_MODE_CONST__' ) ) { return; }
if ( defined( 'BULKCRAFT_SNIPPETS_SAFE_MODE' ) && BULKCRAFT_SNIPPETS_SAFE_MODE ) { return; }
if ( ! defined( 'BULKCRAFT_SNIPPETS_STANDALONE_BOOTED' ) ) { define( 'BULKCRAFT_SNIPPETS_STANDALONE_BOOTED', true ); }

$bc_storage = WP_CONTENT_DIR . '/__STORAGE_FOLDER__';
$bc_index   = $bc_storage . '/index.php';
if ( ! is_file( $bc_index ) ) { return; }
$bc_manifest = include $bc_index;
if ( ! is_array( $bc_manifest ) ) { return; }
uasort( $bc_manifest, function ( $a, $b ) {
\treturn (int) ( $a['priority'] ?? 10 ) <=> (int) ( $b['priority'] ?? 10 );
} );

add_action( 'plugins_loaded', function () use ( $bc_manifest, $bc_storage ) {
\tforeach ( $bc_manifest as $snip ) {
\t\tif ( empty( $snip['active'] ) || 'php' !== ( $snip['type'] ?? '' ) ) { continue; }
\t\t$loc = $snip['location'] ?? 'everywhere';
\t\tif ( 'admin' === $loc && ! is_admin() ) { continue; }
\t\tif ( 'frontend' === $loc && is_admin() ) { continue; }
\t\tif ( ! in_array( $loc, array( 'everywhere', 'frontend', 'admin' ), true ) ) { continue; }
\t\t$slug = sanitize_key( (string) ( $snip['slug'] ?? '' ) );
\t\t$file = $bc_storage . '/' . $slug . '.php';
\t\tif ( '' !== $slug && is_file( $file ) ) {
\t\t\ttry { include_once $file; } catch ( \\Throwable $e ) { error_log( 'BulkCraft Standalone Snippet Error [' . $slug . ']: ' . $e->getMessage() ); }
\t\t}
\t}
}, 20 );

$bc_render_loc = function ( $target_loc ) use ( $bc_manifest, $bc_storage ) {
\tforeach ( $bc_manifest as $snip ) {
\t\tif ( empty( $snip['active'] ) || ( $snip['location'] ?? '' ) !== $target_loc ) { continue; }
\t\t$slug = sanitize_key( (string) ( $snip['slug'] ?? '' ) );
\t\t$file = $bc_storage . '/' . $slug . '.php';
\t\tif ( '' === $slug || ! is_file( $file ) ) { continue; }
\t\t$type = $snip['type'] ?? 'html';
\t\tif ( 'css' === $type ) {
\t\t\techo '<style id="bulkcraft-mu-' . esc_attr( $slug ) . '">' . wp_strip_all_tags( (string) include $file ) . '</style>' . "\\n";
\t\t} elseif ( 'js' === $type ) {
\t\t\techo '<script id="bulkcraft-mu-' . esc_attr( $slug ) . '">' . str_ireplace( '</script', '<\\/script', (string) include $file ) . '</script>' . "\\n";
\t\t} elseif ( 'html' === $type ) {
\t\t\tinclude $file;
\t\t}
\t}
};
add_action( 'wp_head', function () use ( $bc_render_loc ) { $bc_render_loc( 'wp_head' ); }, 20 );
add_action( 'wp_footer', function () use ( $bc_render_loc ) { $bc_render_loc( 'wp_footer' ); }, 20 );
add_action( 'admin_head', function () use ( $bc_render_loc ) { $bc_render_loc( 'admin' ); }, 20 );
add_action( 'admin_footer', function () use ( $bc_render_loc ) { $bc_render_loc( 'admin_footer' ); }, 20 );
add_action( 'enqueue_block_editor_assets', function () use ( $bc_manifest, $bc_storage ) {
\tforeach ( $bc_manifest as $snip ) {
\t\tif ( empty( $snip['active'] ) || 'block_editor' !== ( $snip['location'] ?? '' ) ) { continue; }
\t\t$slug = sanitize_key( (string) ( $snip['slug'] ?? '' ) );
\t\t$file = $bc_storage . '/' . $slug . '.php';
\t\tif ( '' === $slug || ! is_file( $file ) ) { continue; }
\t\tif ( 'css' === ( $snip['type'] ?? '' ) ) {
\t\t\twp_register_style( 'bc-mu-block-' . $slug, false, array(), '1.0.0' );
\t\t\twp_enqueue_style( 'bc-mu-block-' . $slug );
\t\t\twp_add_inline_style( 'bc-mu-block-' . $slug, wp_strip_all_tags( (string) include $file ) );
\t\t}
\t}
}, 20 );
BULKCRAFT_MU;

\t\treturn str_replace(
\t\t\tarray( '__STORAGE_FOLDER__', '__SAFE_MODE_CONST__' ),
\t\t\tarray( self::STORAGE_DIR_NAME, '${safeModeConst}' ),
\t\t\t$template
\t\t) . "\\n";
\t}

\tpublic static function get_safe_mode_token() {
\t\treturn substr( hash_hmac( 'sha256', 'safe_mode:' . self::STORAGE_DIR_NAME, wp_salt( 'auth' ) ), 0, 24 );
\t}

\tpublic static function is_safe_mode_active() {
\t\tif ( defined( '${safeModeConst}' ) && constant( '${safeModeConst}' ) ) {
\t\t\treturn true;
\t\t}
\t\tif ( defined( 'BULKCRAFT_SNIPPETS_SAFE_MODE' ) && BULKCRAFT_SNIPPETS_SAFE_MODE ) {
\t\t\treturn true;
\t\t}
\t\tif ( isset( $_GET['bulkcraft_safe_mode'] ) && current_user_can( 'manage_options' ) ) {
\t\t\t$provided = sanitize_text_field( wp_unslash( $_GET['bulkcraft_safe_mode'] ) );
\t\t\tif ( hash_equals( self::get_safe_mode_token(), $provided ) ) {
\t\t\t\treturn true;
\t\t\t}
\t\t}
\t\treturn false;
\t}

\tpublic static function render_safe_mode_notice() {
\t\tif ( ! current_user_can( 'manage_options' ) ) {
\t\t\treturn;
\t\t}
\t\techo '<div class="notice notice-warning"><p>' . esc_html__( 'Code Snippets Safe Mode is active. All custom PHP, CSS, JS, and HTML snippets are temporarily paused.', '${slug}' ) . '</p></div>';
\t}

\tpublic static function ensure_storage_ready() {
\t\t$dir = self::get_storage_dir();
\t\tif ( ! file_exists( $dir ) ) {
\t\t\twp_mkdir_p( $dir );
\t\t}
\t\tif ( ! is_dir( $dir ) || ! is_writable( $dir ) ) {
\t\t\treturn new WP_Error( 'storage_unwritable', __( 'Snippet storage folder inside wp-content is not writable.', '${slug}' ) );
\t\t}

\t\t$htaccess = $dir . DIRECTORY_SEPARATOR . '.htaccess';
\t\tif ( ! file_exists( $htaccess ) ) {
\t\t\t$rules = "<IfModule mod_authz_core.c>\\nRequire all denied\\n</IfModule>\\n<IfModule !mod_authz_core.c>\\nDeny from all\\n</IfModule>\\n";
\t\t\tfile_put_contents( $htaccess, $rules, LOCK_EX );
\t\t}

\t\t$index_file = $dir . DIRECTORY_SEPARATOR . 'index.php';
\t\tif ( ! file_exists( $index_file ) ) {
\t\t\tself::write_manifest( array() );
\t\t}

\t\treturn realpath( $dir );
\t}

\t/**
\t * Loads snippet metadata manifest from flat PHP file (OPcache-accelerated, zero SQL queries).
\t */
\tpublic static function load_manifest() {
\t\tif ( null !== self::$manifest_cache ) {
\t\t\treturn self::$manifest_cache;
\t\t}

\t\t$index_file = self::get_storage_dir() . DIRECTORY_SEPARATOR . 'index.php';
\t\tif ( ! is_file( $index_file ) || ! is_readable( $index_file ) ) {
\t\t\tself::$manifest_cache = array();
\t\t\treturn self::$manifest_cache;
\t\t}

\t\t$data = include $index_file;
\t\tself::$manifest_cache = is_array( $data ) ? $data : array();
\t\treturn self::$manifest_cache;
\t}

\t/**
\t * Returns manifest entries ordered ascending by execution priority.
\t */
\tpublic static function get_sorted_manifest() {
\t\t$manifest = self::load_manifest();
\t\tuasort(
\t\t\t$manifest,
\t\t\tfunction ( $a, $b ) {
\t\t\t\treturn (int) ( $a['priority'] ?? 10 ) <=> (int) ( $b['priority'] ?? 10 );
\t\t\t}
\t\t);
\t\treturn $manifest;
\t}

\tprivate static function write_manifest( $manifest ) {
\t\t$index_file = self::get_storage_dir() . DIRECTORY_SEPARATOR . 'index.php';
\t\t$export     = "<?php\\nif ( ! defined( 'ABSPATH' ) ) { exit; }\\nreturn " . var_export( $manifest, true ) . ";\\n";
\t\tfile_put_contents( $index_file, $export, LOCK_EX );
\t\tif ( function_exists( 'opcache_invalidate' ) ) {
\t\t\t@opcache_invalidate( $index_file, true );
\t\t}
\t\tself::$manifest_cache = $manifest;
\t}

\t/**
\t * Persistent fatal-error log stored in flat error-log.php (zero DB writes).
\t */
\tpublic static function get_error_log() {
\t\t$log_file = self::get_storage_dir() . DIRECTORY_SEPARATOR . 'error-log.php';
\t\tif ( ! is_file( $log_file ) || ! is_readable( $log_file ) ) {
\t\t\treturn array();
\t\t}
\t\t$entries = include $log_file;
\t\treturn is_array( $entries ) ? $entries : array();
\t}

\tprivate static function append_error_log( $snippet_slug, $snippet_title, $error_message, $auto_disabled = true ) {
\t\t$ready = self::ensure_storage_ready();
\t\tif ( is_wp_error( $ready ) ) {
\t\t\treturn;
\t\t}
\t\t$entries = self::get_error_log();
\t\tarray_unshift(
\t\t\t$entries,
\t\t\tarray(
\t\t\t\t'id'           => 'err-' . uniqid(),
\t\t\t\t'snippetSlug'  => sanitize_key( (string) $snippet_slug ),
\t\t\t\t'snippetTitle' => sanitize_text_field( (string) $snippet_title ),
\t\t\t\t'message'      => sanitize_text_field( (string) $error_message ),
\t\t\t\t'occurredAt'   => gmdate( 'Y-m-d H:i:s' ) . ' UTC',
\t\t\t\t'autoDisabled' => (bool) $auto_disabled,
\t\t\t)
\t\t);
\t\t$entries  = array_slice( $entries, 0, 50 );
\t\t$log_file = self::get_storage_dir() . DIRECTORY_SEPARATOR . 'error-log.php';
\t\t$export   = "<?php\\nif ( ! defined( 'ABSPATH' ) ) { exit; }\\nreturn " . var_export( $entries, true ) . ";\\n";
\t\tfile_put_contents( $log_file, $export, LOCK_EX );
\t\tif ( function_exists( 'opcache_invalidate' ) ) {
\t\t\t@opcache_invalidate( $log_file, true );
\t\t}
\t}

\tpublic static function clear_error_log() {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Insufficient permissions to clear error log.', '${slug}' ) );
\t\t}
\t\t$log_file = self::get_storage_dir() . DIRECTORY_SEPARATOR . 'error-log.php';
\t\tif ( is_file( $log_file ) ) {
\t\t\tunlink( $log_file );
\t\t}
\t\treturn array( 'cleared' => true );
\t}

\tprivate static function resolve_snippet_file( $snippet_slug ) {
\t\t$clean = sanitize_key( (string) $snippet_slug );
\t\tif ( ! preg_match( '/^[a-z0-9-]+$/', $clean ) ) {
\t\t\treturn new WP_Error( 'invalid_slug', __( 'Snippet slug may only contain letters, numbers, and hyphens.', '${slug}' ) );
\t\t}

\t\t$base = realpath( self::get_storage_dir() );
\t\tif ( ! $base ) {
\t\t\treturn new WP_Error( 'missing_storage', __( 'Snippet storage directory does not exist.', '${slug}' ) );
\t\t}

\t\t$target = $base . DIRECTORY_SEPARATOR . $clean . '.php';
\t\tif ( 0 !== strpos( $target, $base . DIRECTORY_SEPARATOR ) ) {
\t\t\treturn new WP_Error( 'path_violation', __( 'Snippet file path escaped storage boundary.', '${slug}' ) );
\t\t}

\t\treturn $target;
\t}

\t/**
\t * Reads the editable raw source code for a stored snippet.
\t */
\tpublic static function read_snippet_code( $snippet_slug, $type = 'php' ) {
\t\t$file = self::resolve_snippet_file( $snippet_slug );
\t\tif ( is_wp_error( $file ) || ! is_file( $file ) ) {
\t\t\treturn '';
\t\t}
\t\tif ( 'css' === $type || 'js' === $type ) {
\t\t\treturn (string) include $file;
\t\t}
\t\t$raw = (string) file_get_contents( $file );
\t\tif ( 'html' === $type ) {
\t\t\tif ( preg_match( '/\\?>\\r?\\n([\\s\\S]*?)\\r?\\n<\\?php\\s*$/', $raw, $m ) ) {
\t\t\t\treturn $m[1];
\t\t\t}
\t\t\treturn $raw;
\t\t}
\t\t$pos = strpos( $raw, "if ( ! defined( 'ABSPATH' ) ) { exit; }" );
\t\tif ( false !== $pos ) {
\t\t\t$after = substr( $raw, $pos + strlen( "if ( ! defined( 'ABSPATH' ) ) { exit; }" ) );
\t\t\treturn ltrim( $after, "\\r\\n" );
\t\t}
\t\treturn $raw;
\t}

\t/**
\t * Saves a flat PHP snippet file and updates the index.php manifest.
\t * Strictly requires administrator + unfiltered_html privileges.
\t */
\tpublic static function save_snippet( $payload ) {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator and unfiltered_html capabilities are required to save code snippets.', '${slug}' ) );
\t\t}

\t\t$ready = self::ensure_storage_ready();
\t\tif ( is_wp_error( $ready ) ) {
\t\t\treturn $ready;
\t\t}

\t\t$raw_slug    = isset( $payload['slug'] ) && '' !== trim( (string) $payload['slug'] ) ? $payload['slug'] : ( isset( $payload['title'] ) ? $payload['title'] : 'snippet' );
\t\t$clean_slug  = sanitize_key( str_replace( ' ', '-', strtolower( (string) $raw_slug ) ) );
\t\t$target_file = self::resolve_snippet_file( $clean_slug );
\t\tif ( is_wp_error( $target_file ) ) {
\t\t\treturn $target_file;
\t\t}

\t\t$type      = isset( $payload['type'] ) && in_array( $payload['type'], self::ALLOWED_TYPES, true ) ? $payload['type'] : 'php';
\t\t$location  = isset( $payload['location'] ) && in_array( $payload['location'], self::ALLOWED_LOCATIONS, true ) ? $payload['location'] : 'everywhere';
\t\t$title     = sanitize_text_field( (string) ( $payload['title'] ?? $clean_slug ) );
\t\t$desc      = sanitize_text_field( (string) ( $payload['description'] ?? '' ) );
\t\t$group     = sanitize_text_field( (string) ( $payload['group'] ?? 'General' ) );
\t\t$priority  = max( 1, min( 999, (int) ( $payload['priority'] ?? 10 ) ) );
\t\t$active    = ! empty( $payload['active'] );
\t\t$code      = (string) ( $payload['code'] ?? '' );
\t\t$clean_php = preg_replace( '/^\\s*<\\?php\\s*/i', '', $code );

\t\t$raw_tags = $payload['tags'] ?? array();
\t\tif ( is_string( $raw_tags ) ) {
\t\t\t$raw_tags = array_map( 'trim', explode( ',', $raw_tags ) );
\t\t}
\t\t$tags = array_values(
\t\t\tarray_filter(
\t\t\t\tarray_map( 'sanitize_key', is_array( $raw_tags ) ? $raw_tags : array() )
\t\t\t)
\t\t);

\t\t$raw_sc_name = isset( $payload['shortcodeName'] ) ? (string) $payload['shortcodeName'] : '';
\t\t$sc_name     = preg_replace( '/[^a-z0-9_-]+/', '_', strtolower( trim( $raw_sc_name ) ) );
\t\t$sc_name     = trim( (string) $sc_name, '_-' );

\t\t$sc_params = array();
\t\tif ( isset( $payload['shortcodeParams'] ) && is_array( $payload['shortcodeParams'] ) ) {
\t\t\tforeach ( $payload['shortcodeParams'] as $param ) {
\t\t\t\tif ( ! is_array( $param ) ) {
\t\t\t\t\tcontinue;
\t\t\t\t}
\t\t\t\t$pkey = sanitize_key( (string) ( $param['name'] ?? ( $param['key'] ?? '' ) ) );
\t\t\t\tif ( '' !== $pkey ) {
\t\t\t\t\t$sc_params[] = array(
\t\t\t\t\t\t'name'         => $pkey,
\t\t\t\t\t\t'defaultValue' => sanitize_text_field( (string) ( $param['defaultValue'] ?? '' ) ),
\t\t\t\t\t);
\t\t\t\t}
\t\t\t}
\t\t}

\t\t$condition_groups = array();
\t\tif ( isset( $payload['conditionGroups'] ) && is_array( $payload['conditionGroups'] ) ) {
\t\t\tforeach ( $payload['conditionGroups'] as $grp ) {
\t\t\t\tif ( is_array( $grp ) && isset( $grp['rules'] ) && is_array( $grp['rules'] ) ) {
\t\t\t\t\t$condition_groups[] = array(
\t\t\t\t\t\t'id'    => sanitize_key( (string) ( $grp['id'] ?? uniqid( 'grp_' ) ) ),
\t\t\t\t\t\t'rules' => array_values( $grp['rules'] ),
\t\t\t\t\t);
\t\t\t\t}
\t\t\t}
\t\t}

\t\t$header = "<?php\\n/**\\n * @name {$title}\\n * @type {$type}\\n * @group {$group}\\n * @location {$location}\\n * @priority {$priority}\\n * @status " . ( $active ? 'published' : 'draft' ) . "\\n */\\nif ( ! defined( 'ABSPATH' ) ) { exit; }\\n\\n";

\t\tif ( 'php' === $type ) {
\t\t\t$file_body = $header . $clean_php . "\\n";
\t\t} elseif ( 'html' === $type ) {
\t\t\t$file_body = $header . "?>\\n" . $code . "\\n<?php\\n";
\t\t} else {
\t\t\t$file_body = $header . 'return ' . var_export( $code, true ) . ";\\n";
\t\t}

\t\tfile_put_contents( $target_file, $file_body, LOCK_EX );
\t\tif ( function_exists( 'opcache_invalidate' ) ) {
\t\t\t@opcache_invalidate( $target_file, true );
\t\t}

\t\t$manifest      = self::load_manifest();
\t\t$original_slug = isset( $payload['originalSlug'] ) ? sanitize_key( (string) $payload['originalSlug'] ) : '';
\t\tif ( '' !== $original_slug && $original_slug !== $clean_slug ) {
\t\t\t$old_file = self::resolve_snippet_file( $original_slug );
\t\t\tif ( ! is_wp_error( $old_file ) && is_file( $old_file ) ) {
\t\t\t\t@unlink( $old_file );
\t\t\t}
\t\t\tunset( $manifest[ $original_slug ] );
\t\t}

\t\t$manifest[ $clean_slug ] = array(
\t\t\t'slug'            => $clean_slug,
\t\t\t'title'           => $title,
\t\t\t'description'     => $desc,
\t\t\t'group'           => $group ?: 'General',
\t\t\t'tags'            => $tags,
\t\t\t'type'            => $type,
\t\t\t'location'        => $location,
\t\t\t'priority'        => $priority,
\t\t\t'active'          => $active,
\t\t\t'shortcodeName'   => $sc_name,
\t\t\t'shortcodeParams' => $sc_params,
\t\t\t'conditionMatch'  => isset( $payload['conditionMatch'] ) && 'any' === $payload['conditionMatch'] ? 'any' : 'all',
\t\t\t'conditions'      => isset( $payload['conditions'] ) && is_array( $payload['conditions'] ) ? $payload['conditions'] : array(),
\t\t\t'conditionGroups' => $condition_groups,
\t\t\t'last_error'      => '',
\t\t\t'updated_at'      => gmdate( 'Y-m-d H:i:s' ) . ' UTC',
\t\t);
\t\tself::write_manifest( $manifest );

\t\treturn array(
\t\t\t'slug'     => $clean_slug,
\t\t\t'snippet'  => $manifest[ $clean_slug ],
\t\t\t'manifest' => array_values( self::get_sorted_manifest() ),
\t\t);
\t}

\t/**
\t * Toggles a snippet active/draft state directly in index.php without reloading the editor.
\t */
\tpublic static function toggle_snippet_active( $snippet_slug, $active ) {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Insufficient permissions to toggle snippet state.', '${slug}' ) );
\t\t}
\t\t$clean_slug = sanitize_key( (string) $snippet_slug );
\t\t$manifest   = self::load_manifest();
\t\tif ( empty( $manifest[ $clean_slug ] ) ) {
\t\t\treturn new WP_Error( 'not_found', __( 'Snippet not found.', '${slug}' ) );
\t\t}
\t\t$manifest[ $clean_slug ]['active']     = (bool) $active;
\t\t$manifest[ $clean_slug ]['updated_at'] = gmdate( 'Y-m-d H:i:s' ) . ' UTC';
\t\tself::write_manifest( $manifest );

\t\treturn array(
\t\t\t'slug'     => $clean_slug,
\t\t\t'active'   => (bool) $active,
\t\t\t'manifest' => array_values( self::get_sorted_manifest() ),
\t\t);
\t}

\tpublic static function delete_snippet( $snippet_slug ) {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Insufficient permissions to delete snippets.', '${slug}' ) );
\t\t}

\t\t$target_file = self::resolve_snippet_file( $snippet_slug );
\t\tif ( is_wp_error( $target_file ) ) {
\t\t\treturn $target_file;
\t\t}

\t\tif ( is_file( $target_file ) ) {
\t\t\tunlink( $target_file );
\t\t}

\t\t$clean_slug = sanitize_key( (string) $snippet_slug );
\t\t$manifest   = self::load_manifest();
\t\tunset( $manifest[ $clean_slug ] );
\t\tself::write_manifest( $manifest );

\t\treturn array(
\t\t\t'deleted'  => $clean_slug,
\t\t\t'manifest' => array_values( self::get_sorted_manifest() ),
\t\t);
\t}

\t/**
\t * Exports all snippets (metadata + raw source code) as a portable FluentSnippets-compatible JSON library.
\t */
\tpublic static function export_snippets_json() {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Insufficient permissions to export snippets.', '${slug}' ) );
\t\t}

\t\t$items = array();
\t\tforeach ( self::get_sorted_manifest() as $snip ) {
\t\t\t$entry         = $snip;
\t\t\t$entry['code'] = self::read_snippet_code( $snip['slug'], $snip['type'] ?? 'php' );
\t\t\t$items[]       = $entry;
\t\t}

\t\treturn array(
\t\t\t'format'     => 'bulkcraft-fluentsnippets-v2',
\t\t\t'exportedAt' => gmdate( 'c' ),
\t\t\t'snippets'   => $items,
\t\t);
\t}

\t/**
\t * Imports snippets from a portable JSON payload safely.
\t */
\tpublic static function import_snippets_json( $raw_json ) {
\t\tif ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'unfiltered_html' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator and unfiltered_html capabilities are required to import snippets.', '${slug}' ) );
\t\t}

\t\t$decoded = json_decode( (string) $raw_json, true );
\t\tif ( ! is_array( $decoded ) ) {
\t\t\treturn new WP_Error( 'invalid_json', __( 'Invalid JSON library payload.', '${slug}' ) );
\t\t}

\t\t$list = isset( $decoded['snippets'] ) && is_array( $decoded['snippets'] ) ? $decoded['snippets'] : $decoded;
\t\tif ( ! is_array( $list ) ) {
\t\t\treturn new WP_Error( 'empty_import', __( 'No snippets array found in JSON payload.', '${slug}' ) );
\t\t}

\t\t$imported = 0;
\t\tforeach ( $list as $item ) {
\t\t\tif ( ! is_array( $item ) || empty( $item['title'] ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$saved = self::save_snippet( $item );
\t\t\tif ( ! is_wp_error( $saved ) ) {
\t\t\t\t++$imported;
\t\t\t}
\t\t}

\t\treturn array( 'imported' => $imported );
\t}

\tprivate static function evaluate_single_rule( $rule ) {
\t\t$field    = isset( $rule['field'] ) ? (string) $rule['field'] : '';
\t\t$operator = isset( $rule['operator'] ) && 'is_not' === $rule['operator'] ? 'is_not' : 'is';
\t\t$value    = isset( $rule['value'] ) ? (string) $rule['value'] : '';
\t\t$matched  = false;

\t\tif ( 'login_status' === $field ) {
\t\t\t$matched = ( 'logged_in' === $value ) ? is_user_logged_in() : ! is_user_logged_in();
\t\t} elseif ( 'user_role' === $field ) {
\t\t\t$user    = wp_get_current_user();
\t\t\t$matched = $user && in_array( $value, (array) $user->roles, true );
\t\t} elseif ( 'page_type' === $field ) {
\t\t\tif ( 'front_page' === $value ) {
\t\t\t\t$matched = is_front_page();
\t\t\t} elseif ( 'single_post' === $value ) {
\t\t\t\t$matched = is_single();
\t\t\t} elseif ( 'page' === $value ) {
\t\t\t\t$matched = is_page();
\t\t\t} elseif ( 'archive' === $value ) {
\t\t\t\t$matched = is_archive();
\t\t\t} elseif ( 'woocommerce_checkout' === $value ) {
\t\t\t\t$matched = function_exists( 'is_checkout' ) && is_checkout();
\t\t\t} elseif ( 'login_page' === $value ) {
\t\t\t\t$matched = isset( $GLOBALS['pagenow'] ) && 'wp-login.php' === $GLOBALS['pagenow'];
\t\t\t} elseif ( 'block_editor' === $value ) {
\t\t\t\t$screen  = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
\t\t\t\t$matched = $screen && method_exists( $screen, 'is_block_editor' ) && $screen->is_block_editor();
\t\t\t}
\t\t} elseif ( 'post_type' === $field ) {
\t\t\t$matched = (string) get_post_type() === $value;
\t\t} elseif ( 'post_id' === $field ) {
\t\t\t$ids     = array_filter( array_map( 'absint', explode( ',', $value ) ) );
\t\t\t$current = (int) get_queried_object_id();
\t\t\t$matched = $current > 0 && in_array( $current, $ids, true );
\t\t} elseif ( 'url_contains' === $field ) {
\t\t\t$uri     = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
\t\t\t$matched = '' !== $value && false !== stripos( $uri, $value );
\t\t} elseif ( 'device' === $field ) {
\t\t\t$matched = ( 'mobile' === $value ) ? wp_is_mobile() : ! wp_is_mobile();
\t\t} elseif ( 'day_of_week' === $field ) {
\t\t\t$days    = array_map( 'trim', explode( ',', strtolower( $value ) ) );
\t\t\t$today   = strtolower( (string) current_time( 'D' ) );
\t\t\t$matched = in_array( $today, $days, true );
\t\t} elseif ( 'date_range' === $field ) {
\t\t\t$parts = array_map( 'trim', explode( '..', $value ) );
\t\t\t$today = (string) current_time( 'Y-m-d' );
\t\t\t$start = $parts[0] ?? '';
\t\t\t$end   = $parts[1] ?? '';
\t\t\t$matched = ( '' === $start || $today >= $start ) && ( '' === $end || $today <= $end );
\t\t} elseif ( 'time_range' === $field ) {
\t\t\t$parts = array_map( 'trim', explode( '..', $value ) );
\t\t\t$now   = (string) current_time( 'H:i' );
\t\t\t$start = $parts[0] ?? '';
\t\t\t$end   = $parts[1] ?? '';
\t\t\t$matched = ( '' === $start || $now >= $start ) && ( '' === $end || $now <= $end );
\t\t}

\t\treturn ( 'is' === $operator ) ? $matched : ! $matched;
\t}

\t/**
\t * Evaluates multi-group AND/OR conditional logic (OR across groups, AND inside each group),
\t * falling back cleanly to legacy flat conditions arrays.
\t */
\tpublic static function matches_conditions( $snippet ) {
\t\tif ( ! empty( $snippet['conditionGroups'] ) && is_array( $snippet['conditionGroups'] ) ) {
\t\t\t$has_any_rule = false;
\t\t\tforeach ( $snippet['conditionGroups'] as $group ) {
\t\t\t\t$rules = isset( $group['rules'] ) && is_array( $group['rules'] ) ? $group['rules'] : array();
\t\t\t\tif ( empty( $rules ) ) {
\t\t\t\t\tcontinue;
\t\t\t\t}
\t\t\t\t$has_any_rule = true;
\t\t\t\t$group_pass   = true;
\t\t\t\tforeach ( $rules as $rule ) {
\t\t\t\t\tif ( ! self::evaluate_single_rule( $rule ) ) {
\t\t\t\t\t\t$group_pass = false;
\t\t\t\t\t\tbreak;
\t\t\t\t\t}
\t\t\t\t}
\t\t\t\tif ( $group_pass ) {
\t\t\t\t\treturn true;
\t\t\t\t}
\t\t\t}
\t\t\treturn ! $has_any_rule;
\t\t}

\t\t$rules = isset( $snippet['conditions'] ) && is_array( $snippet['conditions'] ) ? $snippet['conditions'] : array();
\t\tif ( empty( $rules ) ) {
\t\t\treturn true;
\t\t}

\t\t$match_mode = isset( $snippet['conditionMatch'] ) && 'any' === $snippet['conditionMatch'] ? 'any' : 'all';
\t\t$results    = array();

\t\tforeach ( $rules as $rule ) {
\t\t\t$results[] = self::evaluate_single_rule( $rule );
\t\t}

\t\tif ( 'any' === $match_mode ) {
\t\t\treturn in_array( true, $results, true );
\t\t}
\t\treturn ! in_array( false, $results, true );
\t}

\tpublic static function boot_php_snippets() {
\t\tforeach ( self::get_sorted_manifest() as $snippet ) {
\t\t\tif ( empty( $snippet['active'] ) || 'php' !== ( $snippet['type'] ?? '' ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$loc = $snippet['location'] ?? 'everywhere';
\t\t\tif ( 'admin' === $loc && ! is_admin() ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\tif ( 'frontend' === $loc && is_admin() ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\tif ( ! in_array( $loc, array( 'everywhere', 'frontend', 'admin' ), true ) ) {
\t\t\t\tcontinue;
\t\t\t}

\t\t\t$file = self::resolve_snippet_file( $snippet['slug'] );
\t\t\tif ( is_wp_error( $file ) || ! is_file( $file ) ) {
\t\t\t\tcontinue;
\t\t\t}

\t\t\tself::$running_snippet_slug = $snippet['slug'];
\t\t\ttry {
\t\t\t\tinclude_once $file;
\t\t\t} catch ( \\Throwable $e ) {
\t\t\t\tif ( self::AUTO_DISABLE_ON_ERROR ) {
\t\t\t\t\tself::auto_disable_snippet( $snippet['slug'], $e->getMessage() );
\t\t\t\t}
\t\t\t}
\t\t\tself::$running_snippet_slug = null;
\t\t}
\t}

\tpublic static function handle_fatal_shutdown() {
\t\tif ( null === self::$running_snippet_slug ) {
\t\t\treturn;
\t\t}
\t\t$error = error_get_last();
\t\tif ( ! $error ) {
\t\t\treturn;
\t\t}
\t\t$fatal_types = array( E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR );
\t\tif ( in_array( $error['type'], $fatal_types, true ) ) {
\t\t\tself::auto_disable_snippet( self::$running_snippet_slug, (string) $error['message'] );
\t\t}
\t}

\tprivate static function auto_disable_snippet( $snippet_slug, $error_message ) {
\t\t$manifest = self::load_manifest();
\t\t$title    = $snippet_slug;
\t\tif ( isset( $manifest[ $snippet_slug ] ) ) {
\t\t\t$title                                  = (string) ( $manifest[ $snippet_slug ]['title'] ?? $snippet_slug );
\t\t\t$manifest[ $snippet_slug ]['active']     = false;
\t\t\t$manifest[ $snippet_slug ]['last_error'] = sanitize_text_field( $error_message );
\t\t\tself::write_manifest( $manifest );
\t\t}
\t\tself::append_error_log( $snippet_slug, $title, $error_message, true );
\t}

\tpublic static function render_head_snippets() {
\t\tself::render_location_snippets( 'wp_head' );
\t}

\tpublic static function render_footer_snippets() {
\t\tself::render_location_snippets( 'wp_footer' );
\t}

\tpublic static function render_admin_head_snippets() {
\t\tself::render_location_snippets( 'admin' );
\t}

\tpublic static function render_admin_footer_snippets() {
\t\tself::render_location_snippets( 'admin_footer' );
\t}

\t/**
\t * Enqueues Gutenberg Block Editor CSS and JS snippets natively via enqueue_block_editor_assets.
\t */
\tpublic static function enqueue_block_editor_snippets() {
\t\tforeach ( self::get_sorted_manifest() as $snippet ) {
\t\t\tif ( empty( $snippet['active'] ) || 'block_editor' !== ( $snippet['location'] ?? '' ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\tif ( ! self::matches_conditions( $snippet ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$file = self::resolve_snippet_file( $snippet['slug'] );
\t\t\tif ( is_wp_error( $file ) || ! is_file( $file ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$handle = 'bulkcraft-block-snippet-' . sanitize_key( $snippet['slug'] );
\t\t\t$type   = $snippet['type'] ?? 'css';
\t\t\tif ( 'css' === $type ) {
\t\t\t\t$css = (string) include $file;
\t\t\t\twp_register_style( $handle, false, array(), '1.0.0' );
\t\t\t\twp_enqueue_style( $handle );
\t\t\t\twp_add_inline_style( $handle, wp_strip_all_tags( $css ) );
\t\t\t} elseif ( 'js' === $type ) {
\t\t\t\t$js = (string) include $file;
\t\t\t\twp_register_script( $handle, false, array(), '1.0.0', true );
\t\t\t\twp_enqueue_script( $handle );
\t\t\t\twp_add_inline_script( $handle, $js );
\t\t\t}
\t\t}
\t}

\tprivate static function render_location_snippets( $location ) {
\t\tforeach ( self::get_sorted_manifest() as $snippet ) {
\t\t\tif ( empty( $snippet['active'] ) || ( $snippet['location'] ?? '' ) !== $location ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\tif ( ! self::matches_conditions( $snippet ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$file = self::resolve_snippet_file( $snippet['slug'] );
\t\t\tif ( is_wp_error( $file ) || ! is_file( $file ) ) {
\t\t\t\tcontinue;
\t\t\t}

\t\t\t$type = $snippet['type'] ?? 'html';
\t\t\t$id   = esc_attr( $snippet['slug'] );
\t\t\tif ( 'css' === $type ) {
\t\t\t\t$css = (string) include $file;
\t\t\t\techo '<style id="bulkcraft-snippet-' . $id . '">' . wp_strip_all_tags( $css ) . '</style>' . "\\n";
\t\t\t} elseif ( 'js' === $type ) {
\t\t\t\t$js = str_ireplace( '</script', '<\\/script', (string) include $file );
\t\t\t\techo '<script id="bulkcraft-snippet-' . $id . '">' . $js . '</script>' . "\\n";
\t\t\t} elseif ( 'html' === $type ) {
\t\t\t\tinclude $file;
\t\t\t}
\t\t}
\t}

\t/**
\t * Registers custom parameterized shortcodes (e.g. [promo_callout title="..."]) for active shortcode snippets.
\t */
\tprivate static function register_custom_shortcodes() {
\t\tforeach ( self::get_sorted_manifest() as $snippet ) {
\t\t\tif ( empty( $snippet['active'] ) || 'shortcode' !== ( $snippet['location'] ?? '' ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$tag = isset( $snippet['shortcodeName'] ) ? trim( (string) $snippet['shortcodeName'] ) : '';
\t\t\tif ( '' === $tag || 'bulkcraft_snippet' === $tag || shortcode_exists( $tag ) ) {
\t\t\t\tcontinue;
\t\t\t}
\t\t\t$slug = (string) $snippet['slug'];
\t\t\tadd_shortcode(
\t\t\t\t$tag,
\t\t\t\tfunction ( $raw_atts = array(), $content = '' ) use ( $slug, $tag ) {
\t\t\t\t\treturn self::execute_shortcode_slug( $slug, $raw_atts, (string) $content, $tag );
\t\t\t\t}
\t\t\t);
\t\t}
\t}

\tprivate static function execute_shortcode_slug( $slug, $raw_atts = array(), $content = '', $tag = 'bulkcraft_snippet' ) {
\t\tif ( self::is_safe_mode_active() ) {
\t\t\treturn '';
\t\t}
\t\t$manifest = self::load_manifest();
\t\tif ( empty( $manifest[ $slug ] ) || empty( $manifest[ $slug ]['active'] ) ) {
\t\t\treturn '';
\t\t}
\t\t$snippet = $manifest[ $slug ];
\t\tif ( ! self::matches_conditions( $snippet ) ) {
\t\t\treturn '';
\t\t}
\t\t$file = self::resolve_snippet_file( $slug );
\t\tif ( is_wp_error( $file ) || ! is_file( $file ) ) {
\t\t\treturn '';
\t\t}

\t\t$defaults = array();
\t\tif ( ! empty( $snippet['shortcodeParams'] ) && is_array( $snippet['shortcodeParams'] ) ) {
\t\t\tforeach ( $snippet['shortcodeParams'] as $param ) {
\t\t\t\t$pkey = ! empty( $param['name'] ) ? (string) $param['name'] : (string) ( $param['key'] ?? '' );
\t\t\t\tif ( '' !== $pkey ) {
\t\t\t\t\t$defaults[ $pkey ] = (string) ( $param['defaultValue'] ?? '' );
\t\t\t\t}
\t\t\t}
\t\t}
\t\t$atts = shortcode_atts( $defaults, (array) $raw_atts, $tag );

\t\tob_start();
\t\tinclude $file;
\t\treturn (string) ob_get_clean();
\t}

\tpublic static function render_shortcode_snippet( $atts = array(), $content = '' ) {
\t\t$parsed = shortcode_atts( array( 'id' => '' ), (array) $atts, 'bulkcraft_snippet' );
\t\t$slug   = sanitize_key( (string) $parsed['id'] );
\t\tif ( '' === $slug ) {
\t\t\treturn '';
\t\t}
\t\treturn self::execute_shortcode_slug( $slug, (array) $atts, (string) $content, 'bulkcraft_snippet' );
\t}
}
`,
  };
}

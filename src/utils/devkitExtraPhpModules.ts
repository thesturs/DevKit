import type { GeneratedPluginFile, PluginBuildConfig } from '../types/plugin';

function escapePhpSingle(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').trim();
}

export function generateExtraDevKitPhpFiles(
  slug: string,
  classPrefix: string,
  config: PluginBuildConfig
): GeneratedPluginFile[] {
  const files: GeneratedPluginFile[] = [];
  const barPosition = config.switchBackBarPosition ?? 'bottom-left';

  if (config.modules.userSwitching) {
    files.push({
      path: `${slug}/includes/class-user-switching.php`,
      language: 'php',
      summary:
        'Instant Switch To, Switch Back, and Switch Off user switching with HMAC-signed HttpOnly cookies, nonces, and floating frontend bar.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_User_Switching {

\tprivate const COOKIE_NAME = '${slug.replace(/-/g, '_')}_olduser';
\tprivate const BAR_POSITION = '${escapePhpSingle(barPosition)}';

\tpublic static function register_hooks() {
\t\tadd_action( 'init', array( __CLASS__, 'handle_switch_request' ) );
\t\tadd_filter( 'user_row_actions', array( __CLASS__, 'add_user_row_action' ), 10, 2 );
\t\tadd_action( 'admin_bar_menu', array( __CLASS__, 'add_admin_bar_links' ), 100 );
\t\tadd_action( 'admin_notices', array( __CLASS__, 'render_switch_back_notice' ) );
\t\tadd_action( 'wp_footer', array( __CLASS__, 'render_frontend_switch_bar' ) );
\t\tadd_action( 'clear_auth_cookie', array( __CLASS__, 'maybe_clear_cookie_on_logout' ) );
\t}

\tprivate static function sign_user_token( $user_id ) {
\t\t$payload = absint( $user_id ) . '|' . time();
\t\t$sig     = hash_hmac( 'sha256', $payload, wp_salt( 'auth' ) );
\t\treturn $payload . '|' . $sig;
\t}

\tpublic static function get_old_user() {
\t\tif ( empty( $_COOKIE[ self::COOKIE_NAME ] ) ) {
\t\t\treturn false;
\t\t}
\t\t$parts = explode( '|', sanitize_text_field( wp_unslash( $_COOKIE[ self::COOKIE_NAME ] ) ) );
\t\tif ( 3 !== count( $parts ) ) {
\t\t\treturn false;
\t\t}
\t\t$payload  = $parts[0] . '|' . $parts[1];
\t\t$expected = hash_hmac( 'sha256', $payload, wp_salt( 'auth' ) );
\t\tif ( ! hash_equals( $expected, $parts[2] ) ) {
\t\t\treturn false;
\t\t}
\t\t$user = get_userdata( absint( $parts[0] ) );
\t\treturn $user instanceof WP_User ? $user : false;
\t}

\tprivate static function set_old_user_cookie( $user_id ) {
\t\t$token = self::sign_user_token( $user_id );
\t\tsetcookie(
\t\t\tself::COOKIE_NAME,
\t\t\t$token,
\t\t\tarray(
\t\t\t\t'expires'  => time() + HOUR_IN_SECONDS * 4,
\t\t\t\t'path'     => COOKIEPATH,
\t\t\t\t'domain'   => COOKIE_DOMAIN,
\t\t\t\t'secure'   => is_ssl(),
\t\t\t\t'httponly' => true,
\t\t\t\t'samesite' => 'Lax',
\t\t\t)
\t\t);
\t}

\tprivate static function clear_old_user_cookie() {
\t\tsetcookie(
\t\t\tself::COOKIE_NAME,
\t\t\t'',
\t\t\tarray(
\t\t\t\t'expires'  => time() - YEAR_IN_SECONDS,
\t\t\t\t'path'     => COOKIEPATH,
\t\t\t\t'domain'   => COOKIE_DOMAIN,
\t\t\t\t'secure'   => is_ssl(),
\t\t\t\t'httponly' => true,
\t\t\t\t'samesite' => 'Lax',
\t\t\t)
\t\t);
\t}

\tpublic static function maybe_clear_cookie_on_logout() {
\t\tif ( ! defined( '${slug.replace(/-/g, '_').toUpperCase()}_SWITCHING_OFF' ) ) {
\t\t\tself::clear_old_user_cookie();
\t\t}
\t}

\tpublic static function handle_switch_request() {
\t\tif ( empty( $_GET['bc_switch_action'] ) ) {
\t\t\treturn;
\t\t}
\t\t$action = sanitize_key( wp_unslash( $_GET['bc_switch_action'] ) );
\t\t$nonce  = isset( $_GET['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_GET['_wpnonce'] ) ) : '';

\t\tif ( 'switch_to_user' === $action ) {
\t\t\t$target_id = isset( $_GET['user_id'] ) ? absint( $_GET['user_id'] ) : 0;
\t\t\tif ( ! $target_id || ! wp_verify_nonce( $nonce, 'bc_switch_to_' . $target_id ) ) {
\t\t\t\twp_die( esc_html__( 'Invalid or expired user switch link.', '${slug}' ), 403 );
\t\t\t}
\t\t\tif ( ! current_user_can( 'edit_user', $target_id ) ) {
\t\t\t\twp_die( esc_html__( 'You do not have permission to switch to this user.', '${slug}' ), 403 );
\t\t\t}
\t\t\t$current_id = get_current_user_id();
\t\t\tif ( ! self::get_old_user() && $current_id ) {
\t\t\t\tself::set_old_user_cookie( $current_id );
\t\t\t}
\t\t\twp_clear_auth_cookie();
\t\t\twp_set_auth_cookie( $target_id, false );
\t\t\twp_set_current_user( $target_id );
\t\t\twp_safe_redirect( home_url( '/' ) );
\t\t\texit;
\t\t}

\t\tif ( 'switch_off' === $action ) {
\t\t\t$current_id = get_current_user_id();
\t\t\tif ( ! $current_id || ! current_user_can( 'edit_users' ) || ! wp_verify_nonce( $nonce, 'bc_switch_off_' . $current_id ) ) {
\t\t\t\twp_die( esc_html__( 'Invalid Switch Off request.', '${slug}' ), 403 );
\t\t\t}
\t\t\tif ( ! defined( '${slug.replace(/-/g, '_').toUpperCase()}_SWITCHING_OFF' ) ) {
\t\t\t\tdefine( '${slug.replace(/-/g, '_').toUpperCase()}_SWITCHING_OFF', true );
\t\t\t}
\t\t\tself::set_old_user_cookie( $current_id );
\t\t\twp_clear_auth_cookie();
\t\t\twp_set_current_user( 0 );
\t\t\twp_safe_redirect( home_url( '/' ) );
\t\t\texit;
\t\t}

\t\tif ( 'switch_back' === $action ) {
\t\t\t$old_user = self::get_old_user();
\t\t\tif ( ! $old_user || ! wp_verify_nonce( $nonce, 'bc_switch_back_' . $old_user->ID ) ) {
\t\t\t\twp_die( esc_html__( 'Could not verify Switch Back session.', '${slug}' ), 403 );
\t\t\t}
\t\t\tself::clear_old_user_cookie();
\t\t\twp_clear_auth_cookie();
\t\t\twp_set_auth_cookie( $old_user->ID, false );
\t\t\twp_set_current_user( $old_user->ID );
\t\t\twp_safe_redirect( admin_url( 'users.php' ) );
\t\t\texit;
\t\t}
\t}

\tpublic static function add_user_row_action( $actions, $user_object ) {
\t\tif ( ! current_user_can( 'edit_user', $user_object->ID ) || get_current_user_id() === (int) $user_object->ID ) {
\t\t\treturn $actions;
\t\t}
\t\t$url = wp_nonce_url(
\t\t\tadd_query_arg(
\t\t\t\tarray(
\t\t\t\t\t'bc_switch_action' => 'switch_to_user',
\t\t\t\t\t'user_id'          => $user_object->ID,
\t\t\t\t),
\t\t\t\tadmin_url( 'users.php' )
\t\t\t),
\t\t\t'bc_switch_to_' . $user_object->ID
\t\t);
\t\t$actions['bc_switch_to'] = sprintf( '<a href="%s">%s</a>', esc_url( $url ), esc_html__( 'Switch To', '${slug}' ) );
\t\treturn $actions;
\t}

\tpublic static function add_admin_bar_links( $wp_admin_bar ) {
\t\t$old_user = self::get_old_user();
\t\tif ( $old_user ) {
\t\t\t$wp_admin_bar->add_node(
\t\t\t\tarray(
\t\t\t\t\t'id'    => 'bc-switch-back',
\t\t\t\t\t'title' => sprintf( esc_html__( 'Switch back to %s', '${slug}' ), esc_html( $old_user->display_name ) ),
\t\t\t\t\t'href'  => self::get_switch_back_url( $old_user->ID ),
\t\t\t\t)
\t\t\t);
\t\t} elseif ( current_user_can( 'edit_users' ) ) {
\t\t\t$url = wp_nonce_url(
\t\t\t\tadd_query_arg( 'bc_switch_action', 'switch_off', home_url( '/' ) ),
\t\t\t\t'bc_switch_off_' . get_current_user_id()
\t\t\t);
\t\t\t$wp_admin_bar->add_node(
\t\t\t\tarray(
\t\t\t\t\t'parent' => 'user-actions',
\t\t\t\t\t'id'     => 'bc-switch-off',
\t\t\t\t\t'title'  => esc_html__( 'Switch Off', '${slug}' ),
\t\t\t\t\t'href'   => esc_url( $url ),
\t\t\t\t)
\t\t\t);
\t\t}
\t}

\tprivate static function get_switch_back_url( $old_user_id ) {
\t\treturn wp_nonce_url(
\t\t\tadd_query_arg( 'bc_switch_action', 'switch_back', home_url( '/' ) ),
\t\t\t'bc_switch_back_' . absint( $old_user_id )
\t\t);
\t}

\tpublic static function render_switch_back_notice() {
\t\t$old_user = self::get_old_user();
\t\tif ( ! $old_user ) {
\t\t\treturn;
\t\t}
\t\tprintf(
\t\t\t'<div class="notice notice-info"><p>%s <a href="%s"><strong>%s</strong></a></p></div>',
\t\t\tesc_html__( 'You are currently viewing this site as another user.', '${slug}' ),
\t\t\tesc_url( self::get_switch_back_url( $old_user->ID ) ),
\t\t\tsprintf( esc_html__( 'Switch back to %s', '${slug}' ), esc_html( $old_user->display_name ) )
\t\t);
\t}

\tpublic static function render_frontend_switch_bar() {
\t\tif ( 'disabled' === self::BAR_POSITION ) {
\t\t\treturn;
\t\t}
\t\t$old_user = self::get_old_user();
\t\tif ( ! $old_user ) {
\t\t\treturn;
\t\t}
\t\t$side = 'bottom-right' === self::BAR_POSITION ? 'right:16px;' : 'left:16px;';
\t\tprintf(
\t\t\t'<div id="bc-switch-back-bar" style="position:fixed;bottom:16px;%sz-index:99999;background:#0f172a;color:#fff;padding:10px 14px;border-radius:6px;font:600 13px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(15,23,42,.25);"><a href="%s" style="color:#fff;text-decoration:none;">&#8592; %s</a></div>',
\t\t\tesc_attr( $side ),
\t\t\tesc_url( self::get_switch_back_url( $old_user->ID ) ),
\t\t\tsprintf( esc_html__( 'Switch back to %s', '${slug}' ), esc_html( $old_user->display_name ) )
\t\t);
\t}
}
`,
    });
  }


  if (config.modules.dateShortcodes) {
    files.push({
      path: `${slug}/includes/class-date-shortcodes.php`,
      language: 'php',
      summary:
        'Current year, month, day, formatted date with offsets, legal copyright/trademark symbols, site title, and visitor IP shortcodes.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Date_Shortcodes {

\tpublic static function register_hooks() {
\t\tadd_shortcode( 'y', array( __CLASS__, 'shortcode_year' ) );
\t\tadd_shortcode( 'year', array( __CLASS__, 'shortcode_year' ) );
\t\tadd_shortcode( 'm', array( __CLASS__, 'shortcode_month' ) );
\t\tadd_shortcode( 'd', array( __CLASS__, 'shortcode_day' ) );
\t\tadd_shortcode( 'dmy', array( __CLASS__, 'shortcode_dmy' ) );

\t\tadd_shortcode( 'c', array( __CLASS__, 'shortcode_copyright_symbol' ) );
\t\tadd_shortcode( 'cc', array( __CLASS__, 'shortcode_copyright_word' ) );
\t\tadd_shortcode( 'cy', array( __CLASS__, 'shortcode_copyright_year' ) );
\t\tadd_shortcode( 'cyy', array( __CLASS__, 'shortcode_copyright_year_range' ) );
\t\tadd_shortcode( 't', array( __CLASS__, 'shortcode_registered_symbol' ) );
\t\tadd_shortcode( 'r', array( __CLASS__, 'shortcode_registered_symbol' ) );
\t\tadd_shortcode( 'tm', array( __CLASS__, 'shortcode_trademark_symbol' ) );
\t\tadd_shortcode( 'sm', array( __CLASS__, 'shortcode_servicemark_symbol' ) );

\t\tadd_shortcode( 'site_title', array( __CLASS__, 'shortcode_site_title' ) );
\t\tadd_shortcode( 'show_user_ip', array( __CLASS__, 'shortcode_user_ip' ) );
${config.shortcodesInWidgets ? "\t\tadd_filter( 'widget_text', 'do_shortcode' );\n\t\tadd_filter( 'widget_title', 'do_shortcode' );" : ''}
${config.shortcodesInMenus ? "\t\tadd_filter( 'wp_nav_menu_items', 'do_shortcode' );\n\t\tadd_filter( 'nav_menu_item_title', 'do_shortcode' );\n\t\tadd_filter( 'the_title', 'do_shortcode' );" : ''}
\t}

\tprivate static function resolve_timestamp( $offset, $default_unit = 'years' ) {
\t\t$now = current_time( 'timestamp' );
\t\t$raw = trim( (string) $offset );
\t\tif ( '' === $raw ) {
\t\t\treturn $now;
\t\t}
\t\tif ( preg_match( '/^[+-]?\\d+$/', $raw ) ) {
\t\t\t$raw .= ' ' . $default_unit;
\t\t}
\t\t$parsed = strtotime( $raw, $now );
\t\treturn false !== $parsed ? $parsed : $now;
\t}

\tpublic static function shortcode_year( $atts = array() ) {
\t\t$atts = shortcode_atts( array( 'format' => 'Y', 'offset' => '' ), $atts, 'y' );
\t\t$fmt  = 'y' === $atts['format'] ? 'y' : 'Y';
\t\treturn esc_html( wp_date( $fmt, self::resolve_timestamp( $atts['offset'], 'years' ) ) );
\t}

\tpublic static function shortcode_month( $atts = array() ) {
\t\t$atts    = shortcode_atts( array( 'format' => 'F', 'offset' => '' ), $atts, 'm' );
\t\t$allowed = array( 'F', 'M', 'm', 'n' );
\t\t$fmt     = in_array( $atts['format'], $allowed, true ) ? $atts['format'] : 'F';
\t\treturn esc_html( wp_date( $fmt, self::resolve_timestamp( $atts['offset'], 'months' ) ) );
\t}

\tpublic static function shortcode_day( $atts = array() ) {
\t\t$atts    = shortcode_atts( array( 'format' => 'd', 'offset' => '' ), $atts, 'd' );
\t\t$allowed = array( 'd', 'j', 'l', 'D' );
\t\t$fmt     = in_array( $atts['format'], $allowed, true ) ? $atts['format'] : 'd';
\t\treturn esc_html( wp_date( $fmt, self::resolve_timestamp( $atts['offset'], 'days' ) ) );
\t}

\tpublic static function shortcode_dmy( $atts = array() ) {
\t\t$atts = shortcode_atts( array( 'format' => 'd/m/Y', 'offset' => '' ), $atts, 'dmy' );
\t\t$fmt  = sanitize_text_field( (string) $atts['format'] );
\t\tif ( '' === $fmt ) {
\t\t\t$fmt = 'd/m/Y';
\t\t}
\t\treturn esc_html( wp_date( $fmt, self::resolve_timestamp( $atts['offset'], 'days' ) ) );
\t}

\tpublic static function shortcode_copyright_symbol() {
\t\treturn '&copy;';
\t}

\tpublic static function shortcode_copyright_word() {
\t\treturn esc_html__( 'Copyright', '${slug}' );
\t}

\tpublic static function shortcode_copyright_year( $atts = array() ) {
\t\t$atts = shortcode_atts( array( 'offset' => '' ), $atts, 'cy' );
\t\t$year = wp_date( 'Y', self::resolve_timestamp( $atts['offset'], 'years' ) );
\t\treturn '&copy; ' . esc_html( $year );
\t}

\tpublic static function shortcode_copyright_year_range( $atts = array() ) {
\t\t$atts    = shortcode_atts( array( 'year' => '', 'from' => '' ), $atts, 'cyy' );
\t\t$current = (int) wp_date( 'Y' );
\t\t$start   = absint( '' !== $atts['year'] ? $atts['year'] : $atts['from'] );
\t\tif ( $start > 1900 && $start < $current ) {
\t\t\treturn '&copy; ' . esc_html( $start . '–' . $current );
\t\t}
\t\treturn '&copy; ' . esc_html( (string) $current );
\t}

\tpublic static function shortcode_registered_symbol() {
\t\treturn '&reg;';
\t}

\tpublic static function shortcode_trademark_symbol() {
\t\treturn '&trade;';
\t}

\tpublic static function shortcode_servicemark_symbol() {
\t\treturn '&#8480;';
\t}

\tpublic static function shortcode_site_title() {
\t\treturn esc_html( (string) get_bloginfo( 'name' ) );
\t}

\tpublic static function shortcode_user_ip() {
\t\t$raw_ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
\t\t$valid  = filter_var( $raw_ip, FILTER_VALIDATE_IP );
\t\treturn esc_html( $valid ? $valid : '' );
\t}
}
`,
    });
  }

  if (config.modules.disableComments) {
    const mode = config.disableCommentsMode === 'post-types' ? 'post-types' : 'everywhere';
    const postTypes =
      Array.isArray(config.disableCommentsPostTypes) && config.disableCommentsPostTypes.length > 0
        ? config.disableCommentsPostTypes
        : ['post', 'page', 'attachment'];
    const phpPostTypes = postTypes
      .map((pt) => `'${escapePhpSingle(pt.replace(/[^a-z0-9_-]/gi, ''))}'`)
      .join(', ');
    const blockRestXmlRpc = config.disableCommentsRestXmlRpc ?? true;
    const hideUi = config.disableCommentsHideUi ?? true;
    const disableFeedsPingbacks = config.disableCommentsFeedsPingbacks ?? true;
    const removeAvatars = config.disableCommentsRemoveAvatars ?? true;

    files.push({
      path: `${slug}/includes/class-disable-comments.php`,
      language: 'php',
      summary:
        'Disable Comments globally or per post type, block REST API & XML-RPC comments, hide UI/avatars/Discussion settings, disable feeds/pingbacks, and bulk delete comments.',
      content: `<?php
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class ${classPrefix}_Disable_Comments {

\tprivate const OPTION_KEY              = '${slug.replace(/-/g, '_')}_disable_comments';
\tprivate const MODE                    = '${mode}';
\tprivate const DISABLED_POST_TYPES     = array( ${phpPostTypes} );
\tprivate const BLOCK_REST_XMLRPC       = ${blockRestXmlRpc ? 'true' : 'false'};
\tprivate const HIDE_ADMIN_UI           = ${hideUi ? 'true' : 'false'};
\tprivate const DISABLE_FEEDS_PINGBACKS = ${disableFeedsPingbacks ? 'true' : 'false'};
\tprivate const REMOVE_AVATARS          = ${removeAvatars ? 'true' : 'false'};

\tpublic static function get_settings() {
\t\t$defaults = array(
\t\t\t'mode'                 => self::MODE,
\t\t\t'post_types'           => self::DISABLED_POST_TYPES,
\t\t\t'block_rest_xmlrpc'    => self::BLOCK_REST_XMLRPC,
\t\t\t'hide_ui'              => self::HIDE_ADMIN_UI,
\t\t\t'disable_feeds'        => self::DISABLE_FEEDS_PINGBACKS,
\t\t\t'remove_avatars'       => self::REMOVE_AVATARS,
\t\t);
\t\t$saved = get_option( self::OPTION_KEY, array() );
\t\tif ( ! is_array( $saved ) ) {
\t\t\treturn $defaults;
\t\t}
\t\treturn array(
\t\t\t'mode'              => isset( $saved['mode'] ) && 'post-types' === $saved['mode'] ? 'post-types' : ( isset( $saved['mode'] ) && 'everywhere' === $saved['mode'] ? 'everywhere' : $defaults['mode'] ),
\t\t\t'post_types'        => isset( $saved['post_types'] ) && is_array( $saved['post_types'] ) ? array_values( array_map( 'sanitize_key', $saved['post_types'] ) ) : $defaults['post_types'],
\t\t\t'block_rest_xmlrpc' => array_key_exists( 'block_rest_xmlrpc', $saved ) ? (bool) $saved['block_rest_xmlrpc'] : $defaults['block_rest_xmlrpc'],
\t\t\t'hide_ui'           => array_key_exists( 'hide_ui', $saved ) ? (bool) $saved['hide_ui'] : $defaults['hide_ui'],
\t\t\t'disable_feeds'     => array_key_exists( 'disable_feeds', $saved ) ? (bool) $saved['disable_feeds'] : $defaults['disable_feeds'],
\t\t\t'remove_avatars'    => array_key_exists( 'remove_avatars', $saved ) ? (bool) $saved['remove_avatars'] : $defaults['remove_avatars'],
\t\t);
\t}

\tpublic static function update_settings( $payload ) {
\t\tif ( ! current_user_can( 'manage_options' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator privileges are required to update Disable Comments settings.', '${slug}' ) );
\t\t}
\t\t$allowed_pt = array( 'post', 'page', 'attachment', 'product' );
\t\t$raw_types  = isset( $payload['post_types'] ) && is_array( $payload['post_types'] ) ? $payload['post_types'] : array();
\t\t$clean_pt   = array_values( array_intersect( array_map( 'sanitize_key', $raw_types ), $allowed_pt ) );
\t\t$settings   = array(
\t\t\t'mode'              => isset( $payload['mode'] ) && 'post-types' === $payload['mode'] ? 'post-types' : 'everywhere',
\t\t\t'post_types'        => $clean_pt,
\t\t\t'block_rest_xmlrpc' => ! empty( $payload['block_rest_xmlrpc'] ),
\t\t\t'hide_ui'           => ! empty( $payload['hide_ui'] ),
\t\t\t'disable_feeds'     => ! empty( $payload['disable_feeds'] ),
\t\t\t'remove_avatars'    => ! empty( $payload['remove_avatars'] ),
\t\t);
\t\tupdate_option( self::OPTION_KEY, $settings, false );
\t\treturn $settings;
\t}

\tpublic static function get_comment_counts() {
\t\tglobal $wpdb;
\t\treturn array(
\t\t\t'all'      => (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->comments}" ),
\t\t\t'spam'     => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->comments} WHERE comment_approved IN (%s, %s)", 'spam', 'trash' ) ),
\t\t\t'pingback' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->comments} WHERE comment_type IN (%s, %s)", 'pingback', 'trackback' ) ),
\t\t\t'post'     => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->comments} c INNER JOIN {$wpdb->posts} p ON p.ID = c.comment_post_ID WHERE p.post_type = %s", 'post' ) ),
\t\t\t'page'     => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->comments} c INNER JOIN {$wpdb->posts} p ON p.ID = c.comment_post_ID WHERE p.post_type = %s", 'page' ) ),
\t\t\t'product'  => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->comments} c INNER JOIN {$wpdb->posts} p ON p.ID = c.comment_post_ID WHERE p.post_type = %s", 'product' ) ),
\t\t);
\t}

\tpublic static function register_hooks() {
\t\t$settings = self::get_settings();
\t\tadd_action( 'admin_init', array( __CLASS__, 'disable_post_type_support' ) );
\t\tadd_filter( 'comments_open', array( __CLASS__, 'filter_comments_open' ), 20, 2 );
\t\tadd_filter( 'pings_open', array( __CLASS__, 'filter_comments_open' ), 20, 2 );
\t\tadd_filter( 'comments_array', array( __CLASS__, 'filter_comments_array' ), 10, 2 );

\t\tif ( $settings['hide_ui'] && 'everywhere' === $settings['mode'] ) {
\t\t\tadd_action( 'admin_menu', array( __CLASS__, 'remove_admin_menus' ), 999 );
\t\t\tadd_action( 'admin_init', array( __CLASS__, 'redirect_comment_admin_pages' ) );
\t\t\tadd_action( 'wp_before_admin_bar_render', array( __CLASS__, 'remove_admin_bar_comments' ) );
\t\t\tadd_action( 'wp_dashboard_setup', array( __CLASS__, 'remove_dashboard_widget' ) );
\t\t}

\t\tif ( $settings['block_rest_xmlrpc'] ) {
\t\t\tadd_filter( 'rest_endpoints', array( __CLASS__, 'filter_rest_endpoints' ) );
\t\t\tadd_filter( 'rest_pre_insert_comment', array( __CLASS__, 'reject_rest_comment_insert' ), 10, 2 );
\t\t\tadd_filter( 'xmlrpc_methods', array( __CLASS__, 'filter_xmlrpc_methods' ) );
\t\t}

\t\tif ( $settings['disable_feeds'] ) {
\t\t\tadd_filter( 'feed_links_show_comments_feed', '__return_false' );
\t\t\tadd_filter( 'wp_headers', array( __CLASS__, 'strip_pingback_header' ) );
\t\t\tadd_action( 'do_feed_rss2_comments', array( __CLASS__, 'block_comment_feed' ), 1 );
\t\t\tadd_action( 'do_feed_atom_comments', array( __CLASS__, 'block_comment_feed' ), 1 );
\t\t}

\t\tif ( $settings['remove_avatars'] ) {
\t\t\tadd_filter( 'pre_option_show_avatars', '__return_zero' );
\t\t\tadd_action( 'admin_menu', array( __CLASS__, 'remove_discussion_settings_menu' ), 999 );
\t\t}
\t}

\tprivate static function is_post_type_disabled( $post_type ) {
\t\t$settings = self::get_settings();
\t\tif ( 'everywhere' === $settings['mode'] ) {
\t\t\treturn true;
\t\t}
\t\treturn in_array( (string) $post_type, $settings['post_types'], true );
\t}

\tpublic static function disable_post_type_support() {
\t\t$settings = self::get_settings();
\t\t$types    = 'everywhere' === $settings['mode'] ? get_post_types() : $settings['post_types'];
\t\tforeach ( $types as $post_type ) {
\t\t\tif ( post_type_supports( $post_type, 'comments' ) ) {
\t\t\t\tremove_post_type_support( $post_type, 'comments' );
\t\t\t}
\t\t\tif ( post_type_supports( $post_type, 'trackbacks' ) ) {
\t\t\t\tremove_post_type_support( $post_type, 'trackbacks' );
\t\t\t}
\t\t}
\t}

\tpublic static function filter_comments_open( $open, $post_id ) {
\t\t$settings = self::get_settings();
\t\t$post     = get_post( $post_id );
\t\tif ( $post && self::is_post_type_disabled( $post->post_type ) ) {
\t\t\treturn false;
\t\t}
\t\treturn 'everywhere' === $settings['mode'] ? false : $open;
\t}

\tpublic static function filter_comments_array( $comments, $post_id ) {
\t\t$settings = self::get_settings();
\t\t$post     = get_post( $post_id );
\t\tif ( 'everywhere' === $settings['mode'] || ( $post && self::is_post_type_disabled( $post->post_type ) ) ) {
\t\t\treturn array();
\t\t}
\t\treturn $comments;
\t}

\tpublic static function remove_admin_menus() {
\t\tremove_menu_page( 'edit-comments.php' );
\t}

\tpublic static function remove_discussion_settings_menu() {
\t\tremove_submenu_page( 'options-general.php', 'options-discussion.php' );
\t}

\tpublic static function redirect_comment_admin_pages() {
\t\tglobal $pagenow;
\t\t$settings = self::get_settings();
\t\t$blocked  = $settings['remove_avatars']
\t\t\t? array( 'edit-comments.php', 'comment.php', 'options-discussion.php' )
\t\t\t: array( 'edit-comments.php', 'comment.php' );
\t\tif ( in_array( $pagenow, $blocked, true ) ) {
\t\t\twp_safe_redirect( admin_url() );
\t\t\texit;
\t\t}
\t}

\tpublic static function remove_admin_bar_comments() {
\t\tglobal $wp_admin_bar;
\t\tif ( $wp_admin_bar ) {
\t\t\t$wp_admin_bar->remove_menu( 'comments' );
\t\t}
\t}

\tpublic static function remove_dashboard_widget() {
\t\tremove_meta_box( 'dashboard_recent_comments', 'dashboard', 'normal' );
\t}

\tpublic static function filter_rest_endpoints( $endpoints ) {
\t\tunset( $endpoints['/wp/v2/comments'], $endpoints['/wp/v2/comments/(?P<id>[\\d]+)'] );
\t\treturn $endpoints;
\t}

\tpublic static function reject_rest_comment_insert( $prepared_comment ) {
\t\treturn new WP_Error( 'comments_disabled', __( 'Comments are disabled on this site.', '${slug}' ), array( 'status' => 403 ) );
\t}

\tpublic static function filter_xmlrpc_methods( $methods ) {
\t\tunset(
\t\t\t$methods['wp.newComment'],
\t\t\t$methods['wp.editComment'],
\t\t\t$methods['wp.deleteComment'],
\t\t\t$methods['pingback.ping'],
\t\t\t$methods['pingback.extensions.getPingbacks']
\t\t);
\t\treturn $methods;
\t}

\tpublic static function strip_pingback_header( $headers ) {
\t\tunset( $headers['X-Pingback'] );
\t\treturn $headers;
\t}

\tpublic static function block_comment_feed() {
\t\twp_die( esc_html__( 'Comment feeds are disabled on this site.', '${slug}' ), '', array( 'response' => 403 ) );
\t}

\t/**
\t * Permanently deletes existing comments matching an allowlisted scope and cleans orphaned commentmeta.
\t */
\tpublic static function delete_comments_by_scope( $scope = 'spam' ) {
\t\tif ( ! current_user_can( 'manage_options' ) ) {
\t\t\treturn new WP_Error( 'forbidden', __( 'Administrator capability is required to delete comments.', '${slug}' ) );
\t\t}

\t\tglobal $wpdb;
\t\t$clean_scope = sanitize_key( (string) $scope );
\t\t$deleted     = 0;

\t\tif ( 'all' === $clean_scope ) {
\t\t\t$deleted = (int) $wpdb->query( "DELETE FROM {$wpdb->comments}" );
\t\t} elseif ( 'spam' === $clean_scope ) {
\t\t\t$deleted = (int) $wpdb->query(
\t\t\t\t$wpdb->prepare( "DELETE FROM {$wpdb->comments} WHERE comment_approved IN (%s, %s)", 'spam', 'trash' )
\t\t\t);
\t\t} elseif ( 'pingback' === $clean_scope ) {
\t\t\t$deleted = (int) $wpdb->query(
\t\t\t\t$wpdb->prepare( "DELETE FROM {$wpdb->comments} WHERE comment_type IN (%s, %s)", 'pingback', 'trackback' )
\t\t\t);
\t\t} elseif ( in_array( $clean_scope, array( 'post', 'page', 'attachment', 'product' ), true ) ) {
\t\t\t$deleted = (int) $wpdb->query(
\t\t\t\t$wpdb->prepare(
\t\t\t\t\t"DELETE c FROM {$wpdb->comments} c INNER JOIN {$wpdb->posts} p ON p.ID = c.comment_post_ID WHERE p.post_type = %s",
\t\t\t\t\t$clean_scope
\t\t\t\t)
\t\t\t);
\t\t} else {
\t\t\treturn new WP_Error( 'invalid_scope', __( 'Unsupported comment deletion scope.', '${slug}' ) );
\t\t}

\t\t// Clean orphaned commentmeta and resync post comment counts
\t\t$wpdb->query( "DELETE cm FROM {$wpdb->commentmeta} cm LEFT JOIN {$wpdb->comments} c ON c.comment_ID = cm.comment_id WHERE c.comment_ID IS NULL" );
\t\t$wpdb->query( "UPDATE {$wpdb->posts} p SET p.comment_count = (SELECT COUNT(*) FROM {$wpdb->comments} c WHERE c.comment_post_ID = p.ID AND c.comment_approved = '1')" );

\t\treturn array(
\t\t\t'scope'   => $clean_scope,
\t\t\t'deleted' => $deleted,
\t\t);
\t}
}
`,
    });
  }

  return files;
}

export type CodeLanguage = 'php' | 'html' | 'css' | 'js' | 'json' | 'txt';

export type CompletionKind =
  | 'function'
  | 'hook'
  | 'variable'
  | 'method'
  | 'property'
  | 'keyword'
  | 'tag'
  | 'constant'
  | 'selector'
  | 'shortcode';

export interface CompletionItem {
  label: string;
  kind: CompletionKind;
  detail: string;
  info: string;
  apply?: string;
  boost?: number;
}

export interface CompletionQueryResult {
  from: number;
  items: CompletionItem[];
}

export function detectLanguageFromPath(pathOrType: string): CodeLanguage {
  const lower = pathOrType.trim().toLowerCase();
  if (lower === 'php' || lower.endsWith('.php')) return 'php';
  if (lower === 'js' || lower === 'javascript' || lower.endsWith('.js') || lower.endsWith('.mjs')) {
    return 'js';
  }
  if (lower === 'css' || lower.endsWith('.css') || lower.endsWith('.scss')) return 'css';
  if (lower === 'html' || lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower === 'json' || lower.endsWith('.json')) return 'json';
  return 'txt';
}

export const WP_HOOK_COMPLETIONS: CompletionItem[] = [
  { label: 'init', kind: 'hook', detail: 'Action Hook', info: 'Fires after WordPress finishes loading but before headers are sent.' },
  { label: 'plugins_loaded', kind: 'hook', detail: 'Action Hook', info: 'Fires once all active plugins have loaded.' },
  { label: 'wp_head', kind: 'hook', detail: 'Action Hook', info: 'Prints scripts, styles, or meta tags inside the frontend <head>.' },
  { label: 'wp_footer', kind: 'hook', detail: 'Action Hook', info: 'Prints scripts or markup before the closing </body> tag.' },
  { label: 'wp_enqueue_scripts', kind: 'hook', detail: 'Action Hook', info: 'Proper hook for enqueuing frontend styles and scripts.' },
  { label: 'admin_enqueue_scripts', kind: 'hook', detail: 'Action Hook ($hook_suffix)', info: 'Enqueues scripts and styles on WordPress Admin screens.' },
  { label: 'enqueue_block_editor_assets', kind: 'hook', detail: 'Action Hook', info: 'Enqueues CSS and JS specifically inside the Gutenberg Block Editor.' },
  { label: 'admin_menu', kind: 'hook', detail: 'Action Hook', info: 'Fires before the WordPress administration menu loads.' },
  { label: 'admin_init', kind: 'hook', detail: 'Action Hook', info: 'Fires as an admin screen or script is being initialized.' },
  { label: 'admin_head', kind: 'hook', detail: 'Action Hook', info: 'Fires in the <head> section of all admin pages.' },
  { label: 'admin_footer_text', kind: 'hook', detail: 'Filter Hook (string $text)', info: 'Filters the "Thank you" text displayed in the WP Admin footer.' },
  { label: 'template_redirect', kind: 'hook', detail: 'Action Hook', info: 'Fires before determining which template to load (ideal for redirects).' },
  { label: 'the_content', kind: 'hook', detail: 'Filter Hook (string $content)', info: 'Filters the post content before output.' },
  { label: 'body_class', kind: 'hook', detail: 'Filter Hook (string[] $classes)', info: 'Filters the list of CSS class names on the <body> tag.' },
  { label: 'rest_api_init', kind: 'hook', detail: 'Action Hook', info: 'Fires when preparing to serve a REST API request.' },
  { label: 'save_post', kind: 'hook', detail: 'Action Hook (int $post_id, WP_Post $post)', info: 'Fires once a post has been saved.' },
  { label: 'xmlrpc_enabled', kind: 'hook', detail: 'Filter Hook (bool $enabled)', info: 'Filters whether XML-RPC methods requiring authentication are enabled.' },
  { label: 'woocommerce_before_checkout_form', kind: 'hook', detail: 'WooCommerce Action', info: 'Fires before the WooCommerce checkout form.' },
  { label: 'woocommerce_thankyou', kind: 'hook', detail: 'WooCommerce Action (int $order_id)', info: 'Fires on the WooCommerce Order Received thank-you page.' },
];

export const WP_PHP_FUNCTION_COMPLETIONS: CompletionItem[] = [
  { label: 'add_action', kind: 'function', detail: '(string $hook, callable $cb, int $prio = 10, int $args = 1): true', info: 'Registers a callback function on a WordPress action hook.', apply: "add_action( 'init', function () {\n\t\n}, 10 );" },
  { label: 'add_filter', kind: 'function', detail: '(string $hook, callable $cb, int $prio = 10, int $args = 1): true', info: 'Registers a callback function to modify a WordPress filter value.', apply: "add_filter( 'the_content', function ( $value ) {\n\treturn $value;\n}, 10 );" },
  { label: 'remove_action', kind: 'function', detail: '(string $hook, callable $cb, int $prio = 10): bool', info: 'Removes a callback from an action hook.' },
  { label: 'remove_filter', kind: 'function', detail: '(string $hook, callable $cb, int $prio = 10): bool', info: 'Removes a callback from a filter hook.' },
  { label: 'add_shortcode', kind: 'function', detail: '(string $tag, callable $callback): void', info: 'Registers a custom WordPress shortcode handler.', apply: "add_shortcode( 'my_shortcode', function ( $atts ) {\n\t$atts = shortcode_atts( array( 'title' => '' ), $atts );\n\treturn esc_html( $atts['title'] );\n} );" },
  { label: 'shortcode_atts', kind: 'function', detail: '(array $pairs, array $atts, string $shortcode = ""): array', info: 'Combines user shortcode attributes with known defaults.' },
  { label: 'do_shortcode', kind: 'function', detail: '(string $content, bool $ignore_html = false): string', info: 'Searches content for shortcodes and executes them.' },
  { label: 'wp_enqueue_style', kind: 'function', detail: '(string $handle, string $src = "", array $deps = [], string|bool $ver = false): void', info: 'Enqueues a CSS stylesheet in WordPress.' },
  { label: 'wp_enqueue_script', kind: 'function', detail: '(string $handle, string $src = "", array $deps = [], string|bool $ver = false, bool $in_footer = false): void', info: 'Enqueues a JavaScript file in WordPress.' },
  { label: 'wp_localize_script', kind: 'function', detail: '(string $handle, string $object_name, array $l10n): bool', info: 'Passes server-side PHP data safely to an enqueued JS script.' },
  { label: 'wp_enqueue_code_editor', kind: 'function', detail: '(array $args): array|false', info: 'Enqueues WordPress core CodeMirror code editor assets.' },
  { label: 'get_option', kind: 'function', detail: '(string $option, mixed $default = false): mixed', info: 'Retrieves an option value from the wp_options table.' },
  { label: 'update_option', kind: 'function', detail: '(string $option, mixed $value, bool|null $autoload = null): bool', info: 'Updates or creates an option in wp_options.' },
  { label: 'delete_option', kind: 'function', detail: '(string $option): bool', info: 'Deletes an option by name from wp_options.' },
  { label: 'get_post_meta', kind: 'function', detail: '(int $post_id, string $key = "", bool $single = false): mixed', info: 'Retrieves a post meta field for the given post ID.' },
  { label: 'update_post_meta', kind: 'function', detail: '(int $post_id, string $meta_key, mixed $meta_value): int|bool', info: 'Updates a post meta field based on post ID.' },
  { label: 'get_posts', kind: 'function', detail: '(array $args = null): WP_Post[]', info: 'Retrieves an array of the latest posts or posts matching criteria.' },
  { label: 'get_current_user_id', kind: 'function', detail: '(): int', info: 'Returns the current logged-in user ID (0 if logged out).' },
  { label: 'wp_get_current_user', kind: 'function', detail: '(): WP_User', info: 'Retrieves the current WP_User object.' },
  { label: 'current_user_can', kind: 'function', detail: '(string $capability, mixed ...$args): bool', info: 'Checks whether the current user has the specified capability.' },
  { label: 'is_user_logged_in', kind: 'function', detail: '(): bool', info: 'Determines whether the current visitor is logged in.' },
  { label: 'is_admin', kind: 'function', detail: '(): bool', info: 'Determines whether the current request is for an admin screen.' },
  { label: 'is_front_page', kind: 'function', detail: '(): bool', info: 'Determines whether the query is for the front page of the site.' },
  { label: 'is_single', kind: 'function', detail: '(int|string|array $post = ""): bool', info: 'Determines whether the query is for an existing single post.' },
  { label: 'is_page', kind: 'function', detail: '(int|string|array $page = ""): bool', info: 'Determines whether the query is for an existing single page.' },
  { label: 'is_singular', kind: 'function', detail: '(string|string[] $post_types = ""): bool', info: 'Determines whether the query is for a single post of any given post type.' },
  { label: 'is_archive', kind: 'function', detail: '(): bool', info: 'Determines whether the query is for an existing archive page.' },
  { label: 'is_checkout', kind: 'function', detail: '(): bool (WooCommerce)', info: 'Returns true when viewing the WooCommerce checkout page.' },
  { label: 'wp_is_mobile', kind: 'function', detail: '(): bool', info: 'Tests if the current browser runs on a mobile device.' },
  { label: 'check_ajax_referer', kind: 'function', detail: '(int|string $action = -1, string|false $query_arg = false): int|false', info: 'Verifies the AJAX request nonce to prevent CSRF.' },
  { label: 'wp_create_nonce', kind: 'function', detail: '(string|int $action = -1): string', info: 'Creates a cryptographic token tied to a specific action and user.' },
  { label: 'wp_send_json_success', kind: 'function', detail: '(mixed $value = null, int|null $status_code = null): never', info: 'Sends a JSON response back to an AJAX request indicating success.' },
  { label: 'wp_send_json_error', kind: 'function', detail: '(mixed $value = null, int|null $status_code = null): never', info: 'Sends a JSON response back to an AJAX request indicating failure.' },
  { label: 'sanitize_text_field', kind: 'function', detail: '(string $str): string', info: 'Sanitizes a string from user input or from the database.' },
  { label: 'sanitize_key', kind: 'function', detail: '(string $key): string', info: 'Sanitizes a string key to lowercase alphanumerics, dashes, and underscores.' },
  { label: 'esc_html', kind: 'function', detail: '(string $text): string', info: 'Escapes HTML blocks safely for output.' },
  { label: 'esc_attr', kind: 'function', detail: '(string $text): string', info: 'Escapes text for safe use inside HTML attributes.' },
  { label: 'esc_url', kind: 'function', detail: '(string $url, string[] $protocols = null): string', info: 'Checks and cleans a URL for safe output.' },
  { label: 'wp_kses_post', kind: 'function', detail: '(string $data): string', info: 'Sanitizes content for allowed HTML tags in post content.' },
  { label: 'wp_safe_redirect', kind: 'function', detail: '(string $location, int $status = 302): bool', info: 'Performs a safe local redirect preventing open-redirect vulnerabilities.' },
  { label: 'admin_url', kind: 'function', detail: '(string $path = "", string $scheme = "admin"): string', info: 'Retrieves the URL to the WordPress admin area.' },
  { label: 'home_url', kind: 'function', detail: '(string $path = "", string|null $scheme = null): string', info: 'Retrieves the URL for the current site front end.' },
  { label: 'is_wp_error', kind: 'function', detail: '(mixed $thing): bool', info: 'Checks whether a variable is a WordPress Error object.' },
  { label: 'WP_Error', kind: 'keyword', detail: 'new WP_Error(string $code, string $message)', info: 'WordPress core error container class.' },
  { label: 'ABSPATH', kind: 'constant', detail: 'string', info: 'Absolute path to the WordPress root directory.' },
  { label: 'WP_CONTENT_DIR', kind: 'constant', detail: 'string', info: 'Full filesystem path to the wp-content directory.' },
  { label: 'WP_DEBUG', kind: 'constant', detail: 'bool', info: 'Controls whether WordPress debug mode is enabled.' },
  { label: 'WP_DEBUG_LOG', kind: 'constant', detail: 'bool|string', info: 'Causes errors to be saved to wp-content/debug.log.' },
  { label: 'DAY_IN_SECONDS', kind: 'constant', detail: 'int (86400)', info: 'Number of seconds in one day (ideal for transients).' },
];

export const WPDB_MEMBER_COMPLETIONS: CompletionItem[] = [
  { label: 'prepare', kind: 'method', detail: '(string $query, mixed ...$args): string', info: 'Prepares a parameterized SQL query for safe execution.', apply: "prepare( \"SELECT * FROM {$wpdb->posts} WHERE ID = %d\", $id )" },
  { label: 'get_results', kind: 'method', detail: '(string $query, string $output = OBJECT): array|object|null', info: 'Retrieves an entire SQL result set from the database.' },
  { label: 'get_row', kind: 'method', detail: '(string $query, string $output = OBJECT): array|object|null', info: 'Retrieves a single row from the database.' },
  { label: 'get_var', kind: 'method', detail: '(string $query, int $x = 0, int $y = 0): string|null', info: 'Retrieves a single scalar value from the database.' },
  { label: 'get_col', kind: 'method', detail: '(string $query, int $x = 0): array', info: 'Retrieves one column from the database.' },
  { label: 'insert', kind: 'method', detail: '(string $table, array $data, array|string $format = null): int|false', info: 'Inserts a row into a table safely.' },
  { label: 'update', kind: 'method', detail: '(string $table, array $data, array $where): int|false', info: 'Updates a row in a table safely.' },
  { label: 'delete', kind: 'method', detail: '(string $table, array $where): int|false', info: 'Deletes a row from a table safely.' },
  { label: 'query', kind: 'method', detail: '(string $query): int|bool', info: 'Performs a database query using the current connection.' },
  { label: 'esc_like', kind: 'method', detail: '(string $text): string', info: 'Escapes wildcards for use in a SQL LIKE clause.' },
  { label: 'prefix', kind: 'property', detail: 'string', info: 'WordPress database table prefix (e.g. wp_).' },
  { label: 'posts', kind: 'property', detail: 'string', info: 'Full name of the wp_posts table.' },
  { label: 'postmeta', kind: 'property', detail: 'string', info: 'Full name of the wp_postmeta table.' },
  { label: 'options', kind: 'property', detail: 'string', info: 'Full name of the wp_options table.' },
  { label: 'comments', kind: 'property', detail: 'string', info: 'Full name of the wp_comments table.' },
  { label: 'users', kind: 'property', detail: 'string', info: 'Full name of the wp_users table.' },
];

const WP_POST_MEMBERS: CompletionItem[] = [
  { label: 'ID', kind: 'property', detail: 'int', info: 'Post ID.' },
  { label: 'post_title', kind: 'property', detail: 'string', info: 'The post title.' },
  { label: 'post_name', kind: 'property', detail: 'string', info: 'The post slug.' },
  { label: 'post_type', kind: 'property', detail: 'string', info: 'Post type (post, page, product, etc.).' },
  { label: 'post_status', kind: 'property', detail: 'string', info: 'Post status (publish, draft, private).' },
  { label: 'post_content', kind: 'property', detail: 'string', info: 'The raw post content.' },
  { label: 'post_author', kind: 'property', detail: 'string', info: 'Numeric author user ID string.' },
];

const WP_USER_MEMBERS: CompletionItem[] = [
  { label: 'ID', kind: 'property', detail: 'int', info: 'User ID.' },
  { label: 'user_login', kind: 'property', detail: 'string', info: 'Username login handle.' },
  { label: 'user_email', kind: 'property', detail: 'string', info: 'User email address.' },
  { label: 'display_name', kind: 'property', detail: 'string', info: 'Public display name.' },
  { label: 'roles', kind: 'property', detail: 'string[]', info: 'Assigned WordPress roles array.' },
];

const WP_GLOBAL_VARS: CompletionItem[] = [
  { label: '$wpdb', kind: 'variable', detail: 'wpdb', info: 'WordPress database access abstraction object.' },
  { label: '$post', kind: 'variable', detail: 'WP_Post', info: 'Current global post object.' },
  { label: '$wp_query', kind: 'variable', detail: 'WP_Query', info: 'Main WordPress query object.' },
  { label: '$current_user', kind: 'variable', detail: 'WP_User', info: 'Currently authenticated user object.' },
  { label: '$atts', kind: 'variable', detail: 'array<string,string>', info: 'Shortcode attributes passed into a BulkCraft shortcode snippet.' },
  { label: '$pagenow', kind: 'variable', detail: 'string', info: 'Current WordPress admin script filename.' },
  { label: '$_POST', kind: 'variable', detail: 'array', info: 'HTTP POST variables (always sanitize & unslash).' },
  { label: '$_GET', kind: 'variable', detail: 'array', info: 'HTTP GET query variables (always sanitize & unslash).' },
  { label: '$_SERVER', kind: 'variable', detail: 'array', info: 'Server and execution environment variables.' },
];

const JS_WP_MEMBERS: CompletionItem[] = [
  { label: 'codeEditor', kind: 'property', detail: 'wp.codeEditor.initialize(el, settings)', info: 'Initializes WordPress core CodeMirror editor.' },
  { label: 'domReady', kind: 'function', detail: '(callback: () => void): void', info: 'Runs a callback once the Gutenberg/WP DOM is ready.' },
  { label: 'apiFetch', kind: 'function', detail: '(options: RequestOptions): Promise<any>', info: 'WordPress REST API fetch wrapper with automatic nonce.' },
  { label: 'hooks', kind: 'property', detail: 'wp.hooks (addAction, addFilter)', info: 'WordPress JS hooks system.' },
  { label: 'data', kind: 'property', detail: 'wp.data (select, dispatch)', info: 'WordPress Block Editor state stores.' },
  { label: 'blocks', kind: 'property', detail: 'wp.blocks (registerBlockType)', info: 'Gutenberg block registration API.' },
  { label: 'i18n', kind: 'property', detail: 'wp.i18n (__, _x, sprintf)', info: 'WordPress JavaScript internationalization helpers.' },
];

const JS_DOCUMENT_MEMBERS: CompletionItem[] = [
  { label: 'querySelector', kind: 'method', detail: '(selector: string): Element | null', info: 'Returns the first matching DOM element.' },
  { label: 'querySelectorAll', kind: 'method', detail: '(selector: string): NodeListOf<Element>', info: 'Returns all matching DOM elements.' },
  { label: 'getElementById', kind: 'method', detail: '(id: string): HTMLElement | null', info: 'Finds an element by its id attribute.' },
  { label: 'createElement', kind: 'method', detail: '(tagName: string): HTMLElement', info: 'Creates a new HTML element safely.' },
  { label: 'addEventListener', kind: 'method', detail: '(type: string, listener: EventListener): void', info: 'Attaches an event listener to the document.' },
  { label: 'body', kind: 'property', detail: 'HTMLElement', info: 'The <body> element of the document.' },
  { label: 'documentElement', kind: 'property', detail: 'HTMLElement', info: 'The root <html> element.' },
];

const JS_GENERAL_COMPLETIONS: CompletionItem[] = [
  { label: 'document', kind: 'variable', detail: 'Document', info: 'Browser DOM document object.' },
  { label: 'window', kind: 'variable', detail: 'Window', info: 'Global browser window object.' },
  { label: 'wp', kind: 'variable', detail: 'WordPress JS Global', info: 'Global WordPress namespace (wp.hooks, wp.apiFetch, wp.domReady).' },
  { label: 'BulkCraftConfig', kind: 'variable', detail: 'object', info: 'Localized WordPress Admin configuration (ajaxUrl, nonce, actionPrefix).' },
  { label: 'fetch', kind: 'function', detail: '(input: RequestInfo, init?: RequestInit): Promise<Response>', info: 'Performs an asynchronous HTTP request.' },
  { label: 'FormData', kind: 'keyword', detail: 'new FormData()', info: 'Builds multipart/form-data payloads for WordPress admin-ajax.php.' },
  { label: 'addEventListener', kind: 'method', detail: '(event: string, handler: Function): void', info: 'Subscribes to a DOM event.' },
  { label: 'JSON.stringify', kind: 'function', detail: '(value: any, replacer?, space?): string', info: 'Serializes a value into a JSON string.' },
  { label: 'JSON.parse', kind: 'function', detail: '(text: string): any', info: 'Parses a JSON string into a JavaScript value.' },
  { label: 'console.log', kind: 'function', detail: '(...data: any[]): void', info: 'Outputs a message to the browser console.' },
  { label: 'localStorage', kind: 'variable', detail: 'Storage', info: 'Persistent browser key-value storage.' },
];

const CSS_SELECTORS: CompletionItem[] = [
  { label: '.editor-styles-wrapper', kind: 'selector', detail: 'Gutenberg Canvas', info: 'Root wrapper for styling content inside the WordPress Block Editor.' },
  { label: '.wp-block-group', kind: 'selector', detail: 'Gutenberg Block', info: 'Core WordPress Group block container.' },
  { label: '.wp-block-button__link', kind: 'selector', detail: 'Gutenberg Button', info: 'Core WordPress Button block anchor element.' },
  { label: '.wp-block-heading', kind: 'selector', detail: 'Gutenberg Heading', info: 'Core WordPress Heading block.' },
  { label: '.site-header', kind: 'selector', detail: 'Theme Header', info: 'Common WordPress theme header container.' },
  { label: '.woocommerce-checkout', kind: 'selector', detail: 'WooCommerce', info: 'WooCommerce checkout page wrapper.' },
  { label: ':root', kind: 'selector', detail: 'CSS Root', info: 'Defines global CSS custom properties.' },
];

const CSS_PROPERTIES: CompletionItem[] = [
  { label: 'display', kind: 'property', detail: 'block | flex | grid | inline-flex | none', info: 'Sets the outer and inner display layout type.' },
  { label: 'grid-template-columns', kind: 'property', detail: 'repeat(auto-fit, minmax(240px, 1fr))', info: 'Defines CSS Grid column track sizing.' },
  { label: 'gap', kind: 'property', detail: '<length>', info: 'Sets spacing between flex or grid children.' },
  { label: 'padding', kind: 'property', detail: '<length>', info: 'Sets inner padding around content.' },
  { label: 'margin', kind: 'property', detail: '<length>', info: 'Sets outer margin around an element.' },
  { label: 'background-color', kind: 'property', detail: '<color>', info: 'Sets the background color.' },
  { label: 'color', kind: 'property', detail: '<color>', info: 'Sets the foreground text color.' },
  { label: 'border', kind: 'property', detail: '1px solid #dcdcde', info: 'Shorthand for border width, style, and color.' },
  { label: 'border-radius', kind: 'property', detail: '<length>', info: 'Rounds the corners of an element border.' },
  { label: 'font-family', kind: 'property', detail: '<family-name>', info: 'Specifies the font family stack.' },
  { label: 'font-size', kind: 'property', detail: '<length>', info: 'Specifies the text size.' },
  { label: 'font-weight', kind: 'property', detail: '400 | 500 | 600 | 700', info: 'Sets the boldness of text.' },
  { label: 'line-height', kind: 'property', detail: '<number> | <length>', info: 'Sets the height of a line box.' },
  { label: 'max-width', kind: 'property', detail: '<length>', info: 'Limits maximum element width.' },
  { label: 'scroll-padding-top', kind: 'property', detail: '<length>', info: 'Offsets anchor scrolling below sticky headers.' },
  { label: 'backdrop-filter', kind: 'property', detail: 'blur(8px) saturate(140%)', info: 'Applies graphical filters behind a translucent surface.' },
  { label: 'position', kind: 'property', detail: 'relative | sticky | absolute | fixed', info: 'Controls element positioning.' },
  { label: 'z-index', kind: 'property', detail: '<integer>', info: 'Sets stacking order of positioned elements.' },
  { label: 'transition', kind: 'property', detail: 'transform 180ms ease', info: 'Animates property changes smoothly.' },
];

const CSS_CUSTOM_PROPS: CompletionItem[] = [
  { label: '--wp--preset--color--primary', kind: 'variable', detail: 'WP Theme.json Token', info: 'Primary color preset defined by the active WordPress block theme.' },
  { label: '--wp--preset--color--contrast', kind: 'variable', detail: 'WP Theme.json Token', info: 'High-contrast text token from theme.json.' },
  { label: '--wp--preset--spacing--40', kind: 'variable', detail: 'WP Theme.json Token', info: 'Standard medium spacing token from theme.json.' },
  { label: '--wp--preset--font-size--medium', kind: 'variable', detail: 'WP Theme.json Token', info: 'Medium font-size scale token from theme.json.' },
  { label: '--wp--style--global--content-size', kind: 'variable', detail: 'WP Theme.json Token', info: 'Global content column width.' },
];

const CSS_VALUE_HINTS: Record<string, string[]> = {
  display: ['flex', 'grid', 'block', 'inline-flex', 'inline-block', 'none'],
  position: ['relative', 'sticky', 'absolute', 'fixed', 'static'],
  'justify-content': ['space-between', 'center', 'flex-start', 'flex-end', 'space-evenly'],
  'align-items': ['center', 'flex-start', 'flex-end', 'stretch', 'baseline'],
  'flex-direction': ['row', 'column', 'row-reverse', 'column-reverse'],
  overflow: ['hidden', 'auto', 'scroll', 'visible', 'clip'],
  cursor: ['pointer', 'default', 'not-allowed', 'grab'],
};

const HTML_TAGS: CompletionItem[] = [
  { label: 'div', kind: 'tag', detail: '<div></div>', info: 'Generic block-level container.' },
  { label: 'section', kind: 'tag', detail: '<section></section>', info: 'Thematic grouping of content.' },
  { label: 'aside', kind: 'tag', detail: '<aside></aside>', info: 'Complementary notice or callout.' },
  { label: 'header', kind: 'tag', detail: '<header></header>', info: 'Introductory section header.' },
  { label: 'footer', kind: 'tag', detail: '<footer></footer>', info: 'Footer container.' },
  { label: 'button', kind: 'tag', detail: '<button type="button"></button>', info: 'Interactive button control.' },
  { label: 'a', kind: 'tag', detail: '<a href=""></a>', info: 'Hyperlink anchor.' },
  { label: 'strong', kind: 'tag', detail: '<strong></strong>', info: 'Strong importance text.' },
  { label: 'span', kind: 'tag', detail: '<span></span>', info: 'Inline text wrapper.' },
  { label: 'p', kind: 'tag', detail: '<p></p>', info: 'Paragraph element.' },
  { label: 'ul', kind: 'tag', detail: '<ul></ul>', info: 'Unordered list.' },
  { label: 'li', kind: 'tag', detail: '<li></li>', info: 'List item.' },
  { label: 'table', kind: 'tag', detail: '<table></table>', info: 'Structured data table.' },
];

const HTML_ATTRS: CompletionItem[] = [
  { label: 'class=""', kind: 'property', detail: 'attribute', info: 'CSS class list.' },
  { label: 'id=""', kind: 'property', detail: 'attribute', info: 'Unique DOM identifier.' },
  { label: 'role=""', kind: 'property', detail: 'ARIA attribute', info: 'Accessibility landmark or widget role.' },
  { label: 'aria-label=""', kind: 'property', detail: 'ARIA attribute', info: 'Accessible text label.' },
  { label: 'href=""', kind: 'property', detail: 'attribute', info: 'Target URL.' },
  { label: 'rel="noopener noreferrer"', kind: 'property', detail: 'security attribute', info: 'Prevents tabnabbing on external links.' },
  { label: 'target="_blank"', kind: 'property', detail: 'attribute', info: 'Opens link in a new tab.' },
];

const JSON_KEYS: CompletionItem[] = [
  { label: '"plugins"', kind: 'property', detail: 'array', info: 'Array of plugin entries for bulk installation.' },
  { label: '"snippets"', kind: 'property', detail: 'array', info: 'Array of portable FluentSnippets-compatible code snippets.' },
  { label: '"slug"', kind: 'property', detail: 'string', info: 'Sanitized identifier slug.' },
  { label: '"title"', kind: 'property', detail: 'string', info: 'Human-readable snippet or plugin title.' },
  { label: '"group"', kind: 'property', detail: 'string', info: 'Snippet organization group.' },
  { label: '"tags"', kind: 'property', detail: 'string[]', info: 'Searchable snippet tags.' },
  { label: '"priority"', kind: 'property', detail: 'number', info: 'Execution order priority (1-999).' },
  { label: '"location"', kind: 'property', detail: 'string', info: 'Target hook location (everywhere, frontend, admin, wp_head, wp_footer, block_editor, shortcode).' },
  { label: '"conditionGroups"', kind: 'property', detail: 'array', info: 'Nested AND/OR conditional logic groups.' },
  { label: '"activate"', kind: 'property', detail: 'boolean', info: 'Whether to activate immediately.' },
  { label: '"zipUrl"', kind: 'property', detail: 'string (HTTPS)', info: 'Direct HTTPS .zip plugin archive URL.' },
];

function filterByPrefix(items: CompletionItem[], prefix: string): CompletionItem[] {
  const needle = prefix.toLowerCase();
  if (!needle) return items;
  return items
    .filter((item) => item.label.toLowerCase().includes(needle))
    .sort((a, b) => {
      const aStarts = a.label.toLowerCase().startsWith(needle) ? 0 : 1;
      const bStarts = b.label.toLowerCase().startsWith(needle) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.label.localeCompare(b.label);
    });
}

function extractLocalPhpVariables(docText: string): CompletionItem[] {
  const seen = new Set<string>(WP_GLOBAL_VARS.map((v) => v.label));
  const locals: CompletionItem[] = [];
  const regex = /(\$[a-zA-Z_][a-zA-Z0-9_]*)\s*(?:=|,|\))/g;
  let match: RegExpExecArray | null = regex.exec(docText);
  while (match) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      locals.push({
        label: name,
        kind: 'variable',
        detail: 'Local PHP variable',
        info: `Declared in current document as ${name}.`,
        boost: 2,
      });
    }
    match = regex.exec(docText);
  }
  return locals;
}

function extractLocalJsIdentifiers(docText: string): CompletionItem[] {
  const seen = new Set<string>(JS_GENERAL_COMPLETIONS.map((c) => c.label));
  const locals: CompletionItem[] = [];
  const regex = /\b(?:const|let|var|function)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;
  let match: RegExpExecArray | null = regex.exec(docText);
  while (match) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      locals.push({
        label: name,
        kind: 'variable',
        detail: 'Local identifier',
        info: `Declared in current script as ${name}.`,
        boost: 2,
      });
    }
    match = regex.exec(docText);
  }
  return locals;
}

function isInsidePhpBlock(beforeCursor: string): boolean {
  const lastOpen = beforeCursor.lastIndexOf('<?php');
  const lastClose = beforeCursor.lastIndexOf('?>');
  return lastOpen !== -1 && lastOpen > lastClose;
}

export function getContextCompletions(
  language: CodeLanguage,
  docText: string,
  cursorPos: number
): CompletionQueryResult {
  const safeCursor = Math.max(0, Math.min(cursorPos, docText.length));
  const before = docText.slice(0, safeCursor);
  const effectiveLang: CodeLanguage =
    language === 'html' && isInsidePhpBlock(before) ? 'php' : language;

  if (effectiveLang === 'php') {
    // 1. WordPress hook name inside add_action / add_filter / remove_action / do_action string
    const hookMatch = before.match(
      /(?:add|remove|do|apply)_(?:action|filter|filters)\s*\(\s*['"]([a-zA-Z0-9_-]*)$/
    );
    if (hookMatch) {
      const prefix = hookMatch[1];
      return {
        from: safeCursor - prefix.length,
        items: filterByPrefix(WP_HOOK_COMPLETIONS, prefix),
      };
    }

    // 2. Typed object member access ($wpdb->, $post->, $user-> / $current_user->)
    const memberMatch = before.match(/(\$[a-zA-Z_][a-zA-Z0-9_]*)->([a-zA-Z0-9_]*)$/);
    if (memberMatch) {
      const obj = memberMatch[1];
      const prefix = memberMatch[2];
      const pool =
        obj === '$wpdb'
          ? WPDB_MEMBER_COMPLETIONS
          : obj === '$post'
            ? WP_POST_MEMBERS
            : obj === '$user' || obj === '$current_user' || obj === '$u'
              ? WP_USER_MEMBERS
              : [...WPDB_MEMBER_COMPLETIONS, ...WP_POST_MEMBERS, ...WP_USER_MEMBERS];
      return {
        from: safeCursor - prefix.length,
        items: filterByPrefix(pool, prefix),
      };
    }

    // 3. PHP Variable completion ($...)
    const varMatch = before.match(/(\$[a-zA-Z0-9_]*)$/);
    if (varMatch) {
      const prefix = varMatch[1];
      const pool = [...extractLocalPhpVariables(docText), ...WP_GLOBAL_VARS];
      return {
        from: safeCursor - prefix.length,
        items: filterByPrefix(pool, prefix),
      };
    }

    // 4. General PHP / WordPress functions & constants
    const wordMatch = before.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
    const prefix = wordMatch ? wordMatch[1] : '';
    return {
      from: safeCursor - prefix.length,
      items: filterByPrefix(WP_PHP_FUNCTION_COMPLETIONS, prefix),
    };
  }

  if (effectiveLang === 'js') {
    const memberMatch = before.match(/\b(wp|document|window)\.([a-zA-Z0-9_$]*)$/);
    if (memberMatch) {
      const target = memberMatch[1];
      const prefix = memberMatch[2];
      const pool =
        target === 'wp'
          ? JS_WP_MEMBERS
          : target === 'document'
            ? JS_DOCUMENT_MEMBERS
            : JS_GENERAL_COMPLETIONS;
      return {
        from: safeCursor - prefix.length,
        items: filterByPrefix(pool, prefix),
      };
    }

    const wordMatch = before.match(/([a-zA-Z_$][a-zA-Z0-9_$.]*)$/);
    const prefix = wordMatch ? wordMatch[1] : '';
    return {
      from: safeCursor - prefix.length,
      items: filterByPrefix([...extractLocalJsIdentifiers(docText), ...JS_GENERAL_COMPLETIONS], prefix),
    };
  }

  if (effectiveLang === 'css') {
    const varMatch = before.match(/(--[a-zA-Z0-9-]*)$/);
    if (varMatch) {
      return {
        from: safeCursor - varMatch[1].length,
        items: filterByPrefix(CSS_CUSTOM_PROPS, varMatch[1]),
      };
    }

    const lastLine = before.slice(before.lastIndexOf('\n') + 1);
    const valMatch = lastLine.match(/([a-z-]+)\s*:\s*([a-zA-Z0-9-]*)$/);
    if (valMatch) {
      const prop = valMatch[1];
      const prefix = valMatch[2];
      const vals = CSS_VALUE_HINTS[prop];
      if (vals) {
        return {
          from: safeCursor - prefix.length,
          items: filterByPrefix(
            vals.map((v) => ({
              label: v,
              kind: 'keyword' as const,
              detail: `${prop} value`,
              info: `Valid CSS value for ${prop}.`,
            })),
            prefix
          ),
        };
      }
    }

    const insideBlock = before.lastIndexOf('{') > before.lastIndexOf('}');
    if (!insideBlock) {
      const selMatch = before.match(/([.#:]?[a-zA-Z0-9_-]*)$/);
      const prefix = selMatch ? selMatch[1] : '';
      return {
        from: safeCursor - prefix.length,
        items: filterByPrefix(CSS_SELECTORS, prefix),
      };
    }

    const propMatch = before.match(/([a-z-]*)$/);
    const prefix = propMatch ? propMatch[1] : '';
    return {
      from: safeCursor - prefix.length,
      items: filterByPrefix(CSS_PROPERTIES, prefix),
    };
  }

  if (effectiveLang === 'html') {
    const tagMatch = before.match(/<([a-zA-Z0-9-]*)$/);
    if (tagMatch) {
      return {
        from: safeCursor - tagMatch[1].length,
        items: filterByPrefix(HTML_TAGS, tagMatch[1]),
      };
    }
    const inOpenTag = before.lastIndexOf('<') > before.lastIndexOf('>');
    if (inOpenTag) {
      const attrMatch = before.match(/([a-zA-Z-]*)$/);
      const prefix = attrMatch ? attrMatch[1] : '';
      return {
        from: safeCursor - prefix.length,
        items: filterByPrefix(HTML_ATTRS, prefix),
      };
    }
    return { from: safeCursor, items: [] };
  }

  if (effectiveLang === 'json') {
    const keyMatch = before.match(/("[a-zA-Z0-9_-]*)$/);
    const prefix = keyMatch ? keyMatch[1] : '';
    return {
      from: safeCursor - prefix.length,
      items: filterByPrefix(JSON_KEYS, prefix),
    };
  }

  return { from: safeCursor, items: [] };
}

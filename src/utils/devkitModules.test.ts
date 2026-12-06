import test from 'node:test';
import assert from 'node:assert/strict';
import { phpLanguage } from '@codemirror/lang-php';
import JSZip from 'jszip';
import {
  detectLanguageFromPath,
  getContextCompletions,
} from './codeCompletionEngine';
import {
  compileSnippetToFlatPhpFile,
  compileStandaloneMuPluginPhp,
  evaluateSnippetConditions,
  exportSnippetsToJson,
  INITIAL_CODE_SNIPPETS,
  parseImportedSnippetsJson,
  validateSnippetCode,
  type CodeSnippetRecord,
} from './codeSnippetEngine';
import { evaluateShortcodes } from './dateShortcodeEngine';
import {
  DEVKIT_MODULE_DESCRIPTORS,
  countEnabledDevKitModules,
  formatDiagnosticReport,
  generateWpConfigDebugSnippet,
} from './devkitPhpModules';
import {
  DEFAULT_BUILD_CONFIG,
  buildPluginZipUint8Array,
  generateWordPressPluginFiles,
} from './wpPluginGenerator';

test('all 8 DevKit modules enabled generates 17 plugin files with unified Plugins & Themes Installer and zero Site Backup code', async () => {
  const files = generateWordPressPluginFiles(DEFAULT_BUILD_CONFIG, []);
  assert.equal(DEVKIT_MODULE_DESCRIPTORS.length, 8);
  assert.equal(countEnabledDevKitModules(DEFAULT_BUILD_CONFIG.modules), 8);
  assert.equal(files.length, 17);

  const paths = new Set(files.map((f) => f.path));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-admin-pages.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-local-zip-manager.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-debug-manager.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-system-info.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-file-manager.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-site-utilities.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-user-switching.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-date-shortcodes.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-disable-comments.php'));
  assert.ok(paths.has('bulkcraft-plugin-installer/includes/class-code-snippets.php'));
  // Site Backup & Migration must be completely removed
  assert.equal(paths.has('bulkcraft-plugin-installer/includes/class-site-backup.php'), false);

  // Verify top-level BulkCraft DevKit sidebar menu, unified Plugins & Themes submenu, and live toggles
  const mainPhp = files.find((f) => f.path.endsWith('bulkcraft-plugin-installer.php'))!;
  assert.ok(mainPhp.content.includes('add_menu_page('));
  assert.ok(mainPhp.content.includes("__( 'BulkCraft DevKit',"));
  assert.ok(mainPhp.content.includes("__( 'Modules Hub',"));
  assert.ok(mainPhp.content.includes("__( 'Plugins & Themes',"));
  assert.ok(mainPhp.content.includes('add_submenu_page('));
  assert.ok(mainPhp.content.includes('ajax_save_modules'));
  assert.ok(mainPhp.content.includes('get_active_modules'));
  assert.ok(mainPhp.content.includes('ajax_upload_local_zip'));
  assert.ok(mainPhp.content.includes('handle_download_package_zip'));
  assert.ok(!mainPhp.content.includes('class-site-backup.php'));
  assert.ok(!mainPhp.content.includes('ajax_site_backup'));
  assert.ok(mainPhp.content.includes("strpos( (string) $hook_suffix, BULKCRAFT_PLUGIN_INSTALLER_SLUG )"));

  const adminPages = files.find((f) => f.path.endsWith('class-admin-pages.php'))!;
  for (const methodName of [
    'render_hub_page',
    'render_bulk_installer_page',
    'render_debug_log_page',
    'render_system_info_page',
    'render_file_manager_page',
    'render_maintenance_db_page',
    'render_user_switching_page',
    'render_date_shortcodes_page',
    'render_disable_comments_page',
    'render_code_snippets_page',
  ]) {
    assert.ok(adminPages.content.includes(`function ${methodName}(`), `Missing ${methodName}`);
  }
  assert.ok(!adminPages.content.includes('render_site_backup_page'));
  assert.ok(!adminPages.content.includes('render_local_zip_page'));
  // Visual AND/OR Condition Builder and live JSON manifest hydration in Code Snippets screen
  assert.ok(adminPages.content.includes('bc-cond-groups-container'));
  assert.ok(adminPages.content.includes('bc-snip-manifest-data'));
  assert.ok(adminPages.content.includes('bc-snip-shell'));

  const adminJs = files.find((f) => f.path.endsWith('assets/admin.js'))!;
  assert.ok(adminJs.content.includes("screen === 'hub'"));
  assert.ok(adminJs.content.includes("screen === 'installer'"));
  assert.ok(adminJs.content.includes("screen === 'code-snippets'"));
  assert.ok(adminJs.content.includes("screen === 'disable-comments'"));
  assert.ok(!adminJs.content.includes("screen === 'site-backup'"));
  assert.ok(!adminJs.content.includes('innerHTML'), 'Generated admin.js must not use innerHTML');

  // Keep snippet open after save: verify zero window.location.reload() inside code-snippets handler
  const snippetsBlockStart = adminJs.content.indexOf("screen === 'code-snippets'");
  const snippetsBlock = adminJs.content.slice(snippetsBlockStart);
  assert.ok(!snippetsBlock.includes('location.reload'), 'Code Snippets screen must never reload the page');
  assert.ok(snippetsBlock.includes("fd.append('op', 'toggle_active')"));
  assert.ok(snippetsBlock.includes('renderConditionBuilder'));

  // Verify theme installation support, combined favorites, and live installed/active map
  const upgrader = files.find((f) => f.path.endsWith('class-bulk-upgrader.php'))!;
  assert.ok(upgrader.content.includes('Theme_Upgrader'));
  assert.ok(upgrader.content.includes('switch_theme('));
  assert.ok(mainPhp.content.includes("'install_themes'"));
  assert.ok(mainPhp.content.includes('get_installed_packages_map'));
  assert.ok(mainPhp.content.includes("'installedMap'"));

  const wpOrgClient = files.find((f) => f.path.endsWith('class-wporg-client.php'))!;
  assert.ok(wpOrgClient.content.includes('search_themes'));
  assert.ok(wpOrgClient.content.includes('themes_api('));
  assert.ok(wpOrgClient.content.includes("'browse'   => 'favorites'"));
  assert.ok(wpOrgClient.content.includes("'themeCount'"));

  assert.ok(adminPages.content.includes('bulkcraft-fav-filter'));
  assert.ok(adminPages.content.includes('bulkcraft-select-new'));
  assert.ok(adminJs.content.includes('cfg.installedMap'));
  assert.ok(adminJs.content.includes('bulkcraft-fav-filter'));
  assert.ok(adminJs.content.includes('bulkcraft-select-new'));
  assert.ok(adminJs.content.includes('createSiteStateEl'));

  // Verify security boundaries inside generated DevKit PHP modules
  const fileManager = files.find((f) => f.path.endsWith('class-file-manager.php'))!;
  assert.ok(fileManager.content.includes('realpath( WP_CONTENT_DIR )'));
  assert.ok(fileManager.content.includes('DIRECTORY_SEPARATOR'));
  assert.ok(fileManager.content.includes('.bulkcraft.bak'));

  const utilities = files.find((f) => f.path.endsWith('class-site-utilities.php'))!;
  assert.ok(utilities.content.includes('SHOW TABLES'));
  assert.ok(utilities.content.includes('$wpdb->prepare'));
  assert.ok(utilities.content.includes("current_user_can( 'manage_options' )"));

  const debugMgr = files.find((f) => f.path.endsWith('class-debug-manager.php'))!;
  assert.ok(debugMgr.content.includes('wp-config-backup-'));

  const zipMgr = files.find((f) => f.path.endsWith('class-local-zip-manager.php'))!;
  assert.ok(zipMgr.content.includes("'overwrite_package'"));
  assert.ok(zipMgr.content.includes("'clear_destination'"));
  assert.ok(zipMgr.content.includes('create_package_backup_zip'));
  assert.ok(zipMgr.content.includes('list_installed_themes'));

  const userSwitch = files.find((f) => f.path.endsWith('class-user-switching.php'))!;
  assert.ok(userSwitch.content.includes("hash_hmac( 'sha256'"));
  assert.ok(userSwitch.content.includes('hash_equals('));
  assert.ok(userSwitch.content.includes("current_user_can( 'edit_user', $target_id )"));
  assert.ok(userSwitch.content.includes("'httponly' => true"));

  const shortcodes = files.find((f) => f.path.endsWith('class-date-shortcodes.php'))!;
  assert.ok(shortcodes.content.includes("add_shortcode( 'cyy'"));
  assert.ok(shortcodes.content.includes("add_filter( 'wp_nav_menu_items', 'do_shortcode' )"));
  assert.ok(shortcodes.content.includes('FILTER_VALIDATE_IP'));

  const disableComments = files.find((f) => f.path.endsWith('class-disable-comments.php'))!;
  assert.ok(disableComments.content.includes("add_filter( 'rest_endpoints'"));
  assert.ok(disableComments.content.includes("add_filter( 'xmlrpc_methods'"));
  assert.ok(disableComments.content.includes("add_filter( 'pre_option_show_avatars'"));
  assert.ok(disableComments.content.includes('options-discussion.php'));
  assert.ok(disableComments.content.includes('wp_safe_redirect('));
  assert.ok(disableComments.content.includes('$wpdb->prepare('));

  const codeSnippets = files.find((f) => f.path.endsWith('class-code-snippets.php'))!;
  assert.ok(codeSnippets.content.includes("current_user_can( 'unfiltered_html' )"));
  assert.ok(codeSnippets.content.includes('register_shutdown_function('));
  assert.ok(codeSnippets.content.includes('BULKCRAFT_SNIPPETS_SAFE_MODE'));
  assert.ok(codeSnippets.content.includes('hash_equals( self::get_safe_mode_token()'));
  assert.ok(codeSnippets.content.includes('Require all denied'));
  assert.ok(codeSnippets.content.includes('toggle_snippet_active'));
});

test('disabling specific DevKit modules omits their PHP files while keeping core Local ZIP & Themes manager', async () => {
  const leanConfig = {
    ...DEFAULT_BUILD_CONFIG,
    modules: {
      codeSnippets: false,
      debugLog: false,
      systemInfoCron: true,
      fileManager: false,
      maintenanceDb: false,
      userSwitching: false,
      dateShortcodes: false,
      disableComments: false,
    },
  };

  const files = generateWordPressPluginFiles(leanConfig, []);
  assert.equal(countEnabledDevKitModules(leanConfig.modules), 1);
  // 9 core files (including always-bundled class-local-zip-manager.php) + 1 enabled DevKit module = 10
  assert.equal(files.length, 10);

  const mainPhp = files.find((f) => f.path.endsWith('bulkcraft-plugin-installer.php'))!;
  assert.ok(mainPhp.content.includes('class-local-zip-manager.php'));
  assert.ok(mainPhp.content.includes('class-system-info.php'));
  assert.ok(!mainPhp.content.includes('class-file-manager.php'));
  assert.ok(!mainPhp.content.includes('class-debug-manager.php'));
  assert.ok(!mainPhp.content.includes('class-site-utilities.php'));
  assert.ok(!mainPhp.content.includes('class-user-switching.php'));
  assert.ok(!mainPhp.content.includes('class-date-shortcodes.php'));
  assert.ok(!mainPhp.content.includes('class-disable-comments.php'));
  assert.ok(!mainPhp.content.includes('class-code-snippets.php'));

  const adminPages = files.find((f) => f.path.endsWith('class-admin-pages.php'))!;
  assert.ok(adminPages.content.includes('function render_bulk_installer_page('));
  assert.ok(adminPages.content.includes('function render_system_info_page('));
  assert.ok(!adminPages.content.includes('function render_code_snippets_page('));
  assert.ok(!adminPages.content.includes('function render_disable_comments_page('));

  const zipBytes = await buildPluginZipUint8Array(files);
  const unpacked = await JSZip.loadAsync(zipBytes);
  assert.ok(unpacked.file('bulkcraft-plugin-installer/includes/class-admin-pages.php'));
  assert.ok(unpacked.file('bulkcraft-plugin-installer/includes/class-local-zip-manager.php'));
  assert.equal(unpacked.file('bulkcraft-plugin-installer/includes/class-user-switching.php'), null);
  assert.equal(unpacked.file('bulkcraft-plugin-installer/includes/class-site-backup.php'), null);
  assert.equal(unpacked.file('bulkcraft-plugin-installer/includes/class-date-shortcodes.php'), null);
  assert.equal(unpacked.file('bulkcraft-plugin-installer/includes/class-disable-comments.php'), null);
  assert.equal(unpacked.file('bulkcraft-plugin-installer/includes/class-code-snippets.php'), null);
});

test('debug snippet and diagnostic report formatters produce expected output', () => {
  const snippet = generateWpConfigDebugSnippet({
    wpDebug: true,
    wpDebugLog: true,
    wpDebugDisplay: false,
    scriptDebug: false,
  });
  assert.ok(snippet.includes("define( 'WP_DEBUG', true );"));
  assert.ok(snippet.includes("define( 'WP_DEBUG_DISPLAY', false );"));

  const report = formatDiagnosticReport([
    { label: 'PHP Version', value: '8.3.14' },
    { label: 'WP Memory Limit', value: '256M' },
  ]);
  assert.ok(report.includes('PHP Version: 8.3.14'));
  assert.ok(report.includes('WP Memory Limit: 256M'));
});

test('evaluateShortcodes renders dates, offsets, copyright ranges, symbols, site title, and IP accurately', () => {
  const fixedDate = new Date(2026, 11, 6, 12, 0, 0); // Dec 6, 2026
  const ctx = { now: fixedDate, siteTitle: 'Northwind Studio', visitorIp: '203.0.113.42' };

  assert.equal(evaluateShortcodes('[y] / [year offset="+1"] / [y format="y"]', ctx), '2026 / 2027 / 26');
  assert.equal(evaluateShortcodes('[m] [d], [y]', ctx), 'December 06, 2026');
  assert.equal(evaluateShortcodes('[dmy format="Y-m-d"]', ctx), '2026-12-06');
  assert.equal(
    evaluateShortcodes('[cyy year="2020"] [site_title] [tm] [r] [sm]', ctx),
    '© 2020–2026 Northwind Studio ™ ® ℠'
  );
  assert.equal(evaluateShortcodes('[cc] [cy] · IP: [show_user_ip]', ctx), 'Copyright © 2026 · IP: 203.0.113.42');
});

test('codeSnippetEngine validates syntax, evaluates conditional logic & Safe Mode, and compiles flat PHP files', () => {
  assert.equal(validateSnippetCode('php', "add_filter('x', function() { return true; });").valid, true);
  assert.equal(validateSnippetCode('php', 'if (true) { echo "oops";').valid, false);
  assert.equal(validateSnippetCode('css', 'body { color: #111; }').valid, true);
  assert.equal(validateSnippetCode('css', 'body { color: #111;').valid, false);

  const checkoutSnippet = INITIAL_CODE_SNIPPETS.find((s) => s.slug === 'checkout-trust-banner')!;
  const onHome = evaluateSnippetConditions(checkoutSnippet, {
    isAdmin: false,
    loggedIn: false,
    userRole: 'guest',
    pageType: 'front_page',
    urlPath: '/',
    device: 'desktop',
    safeModeActive: false,
  });
  assert.equal(onHome.willRun, false);

  const onCheckout = evaluateSnippetConditions(checkoutSnippet, {
    isAdmin: false,
    loggedIn: false,
    userRole: 'guest',
    pageType: 'woocommerce_checkout',
    urlPath: '/checkout',
    device: 'desktop',
    safeModeActive: false,
  });
  assert.equal(onCheckout.willRun, true);

  const inSafeMode = evaluateSnippetConditions(checkoutSnippet, {
    isAdmin: false,
    loggedIn: false,
    userRole: 'guest',
    pageType: 'woocommerce_checkout',
    urlPath: '/checkout',
    device: 'desktop',
    safeModeActive: true,
  });
  assert.equal(inSafeMode.willRun, false);

  const compiled = compileSnippetToFlatPhpFile(checkoutSnippet, 'wp-content/custom-storage');
  assert.equal(compiled.filePath, 'wp-content/custom-storage/checkout-trust-banner.php');
  assert.ok(compiled.content.includes("if ( ! defined( 'ABSPATH' ) )"));
  assert.ok(compiled.content.includes('@location    wp_footer'));
});

test('codeCompletionEngine delivers context-aware, type-aware WordPress/PHP/JS/CSS/HTML hints', () => {
  assert.equal(detectLanguageFromPath('includes/class-test.php'), 'php');
  assert.equal(detectLanguageFromPath('assets/admin.js'), 'js');
  assert.equal(detectLanguageFromPath('assets/admin.css'), 'css');
  assert.equal(detectLanguageFromPath('templates/card.html'), 'html');
  assert.equal(detectLanguageFromPath('composer.json'), 'json');
  assert.equal(detectLanguageFromPath('readme.txt'), 'txt');

  // WordPress hook completion inside add_action('wp_
  const phpHookSrc = "add_action( 'wp_";
  const hookRes = getContextCompletions('php', phpHookSrc, phpHookSrc.length);
  assert.ok(hookRes.items.some((i) => i.label === 'wp_head'));
  assert.ok(hookRes.items.some((i) => i.label === 'wp_enqueue_scripts'));

  // Typed $wpdb-> member completion
  const wpdbSrc = 'global $wpdb; $wpdb->pre';
  const wpdbRes = getContextCompletions('php', wpdbSrc, wpdbSrc.length);
  assert.ok(wpdbRes.items.some((i) => i.label === 'prepare'));

  // Local PHP variable extraction
  const localVarSrc = '$order_total = 99;\necho $order_';
  const localRes = getContextCompletions('php', localVarSrc, localVarSrc.length);
  assert.ok(localRes.items.some((i) => i.label === '$order_total'));

  // JS wp. / document. member completion
  const jsSrc = 'document.query';
  const jsRes = getContextCompletions('js', jsSrc, jsSrc.length);
  assert.ok(jsRes.items.some((i) => i.label === 'querySelector'));

  // CSS Gutenberg selector & WP preset CSS custom properties
  const cssBlockSrc = '.wp-block-';
  const cssBlockRes = getContextCompletions('css', cssBlockSrc, cssBlockSrc.length);
  assert.ok(cssBlockRes.items.some((i) => i.label.startsWith('.wp-block-')));

  const cssVarSrc = 'color: var(--wp--preset--';
  const cssVarRes = getContextCompletions('css', cssVarSrc, cssVarSrc.length);
  assert.ok(cssVarRes.items.some((i) => i.label.startsWith('--wp--preset--')));

  // Embedded PHP inside HTML delegates to PHP completions
  const htmlPhpSrc = '<div><?php echo esc_ht';
  const htmlPhpRes = getContextCompletions('html', htmlPhpSrc, htmlPhpSrc.length);
  assert.ok(htmlPhpRes.items.some((i) => i.label === 'esc_html'));
});

test('FluentSnippets engine supports multi-group AND/OR logic, scheduling, Gutenberg CSS, JSON round-trip, and Standalone MU-Plugin', () => {
  const scheduledSnippet: CodeSnippetRecord = {
    id: 'snip-sched',
    slug: 'weekday-promo',
    title: 'Weekday Promo Banner',
    description: 'Runs on weekdays during business hours OR for admins on post 42.',
    group: 'Marketing & Shortcodes',
    type: 'html',
    location: 'wp_footer',
    priority: 15,
    tags: ['promo', 'schedule'],
    active: true,
    shortcodeName: '',
    shortcodeParams: [],
    conditionMatch: 'all',
    conditions: [],
    conditionGroups: [
      {
        id: 'g-1',
        rules: [
          { id: 'r-1', field: 'day_of_week', operator: 'is', value: 'mon,tue,wed,thu,fri' },
          { id: 'r-2', field: 'time_range', operator: 'is', value: '09:00..17:00' },
          { id: 'r-3', field: 'date_range', operator: 'is', value: '2026-12-01..2026-12-31' },
        ],
      },
      {
        id: 'g-2',
        rules: [
          { id: 'r-4', field: 'user_role', operator: 'is', value: 'administrator' },
          { id: 'r-5', field: 'post_id', operator: 'is', value: '42, 99' },
        ],
      },
    ],
    code: '<div>Promo Active</div>',
  };

  assert.equal(
    evaluateSnippetConditions(scheduledSnippet, {
      isAdmin: false,
      loggedIn: false,
      userRole: 'guest',
      pageType: 'front_page',
      urlPath: '/',
      device: 'desktop',
      currentDate: '2026-12-07',
      currentTime: '10:30',
      dayOfWeek: 'mon',
      safeModeActive: false,
    }).willRun,
    true
  );

  assert.equal(
    evaluateSnippetConditions(scheduledSnippet, {
      isAdmin: false,
      loggedIn: false,
      userRole: 'guest',
      pageType: 'single_post',
      postId: '42',
      urlPath: '/post',
      device: 'desktop',
      currentDate: '2026-12-06',
      currentTime: '10:30',
      dayOfWeek: 'sun',
      safeModeActive: false,
    }).willRun,
    false
  );

  assert.equal(
    evaluateSnippetConditions(scheduledSnippet, {
      isAdmin: false,
      loggedIn: true,
      userRole: 'administrator',
      pageType: 'single_post',
      postId: '42',
      urlPath: '/post',
      device: 'desktop',
      currentDate: '2026-12-06',
      currentTime: '22:00',
      dayOfWeek: 'sun',
      safeModeActive: false,
    }).willRun,
    true
  );

  const gutenbergSnippet = INITIAL_CODE_SNIPPETS.find((s) => s.location === 'block_editor')!;
  assert.ok(gutenbergSnippet);
  assert.equal(
    evaluateSnippetConditions(gutenbergSnippet, {
      isAdmin: false,
      isBlockEditor: false,
      loggedIn: true,
      userRole: 'administrator',
      pageType: 'front_page',
      urlPath: '/',
      device: 'desktop',
      safeModeActive: false,
    }).willRun,
    false
  );
  assert.equal(
    evaluateSnippetConditions(gutenbergSnippet, {
      isAdmin: true,
      isBlockEditor: true,
      loggedIn: true,
      userRole: 'administrator',
      pageType: 'single_post',
      urlPath: '/wp-admin/post.php',
      device: 'desktop',
      safeModeActive: false,
    }).willRun,
    true
  );

  const exportedJson = exportSnippetsToJson(INITIAL_CODE_SNIPPETS);
  const imported = parseImportedSnippetsJson(exportedJson);
  assert.equal(imported.errors.length, 0);
  assert.equal(imported.snippets.length, INITIAL_CODE_SNIPPETS.length);
  const importedPromo = imported.snippets.find((s) => s.shortcodeName === 'promo_callout');
  assert.ok(importedPromo);
  assert.ok((importedPromo?.shortcodeParams?.length ?? 0) >= 2);

  const mu = compileStandaloneMuPluginPhp({
    pluginSlug: 'bulkcraft-plugin-installer',
    storageFolder: 'custom-snippets',
  });
  assert.equal(mu.filePath, 'wp-content/mu-plugins/bulkcraft-plugin-installer-snippets-standalone.php');
  assert.ok(mu.content.includes('BULKCRAFT_SNIPPETS_SAFE_MODE'));
  assert.ok(mu.content.includes("add_action( 'muplugins_loaded'"));
});

test('generated WordPress plugin includes WP Core CodeMirror enqueue, fluid dark theme CSS, valid admin.js syntax, and FluentSnippets PHP hooks', () => {
  const files = generateWordPressPluginFiles(DEFAULT_BUILD_CONFIG, []);
  const mainPhp = files.find((f) => f.path.endsWith('bulkcraft-plugin-installer.php'))!;
  const snippetsPhp = files.find((f) => f.path.endsWith('class-code-snippets.php'))!;
  const adminJs = files.find((f) => f.path.endsWith('assets/admin.js'))!;
  const adminCss = files.find((f) => f.path.endsWith('assets/admin.css'))!;

  assert.ok(mainPhp.content.includes('wp_enqueue_code_editor('));
  assert.ok(mainPhp.content.includes("'toggle_standalone' === $op"));
  assert.ok(mainPhp.content.includes("'toggle_active' === $op"));
  assert.ok(mainPhp.content.includes("'import_json' === $op"));
  assert.ok(mainPhp.content.includes("'export_json' === $op"));
  assert.ok(mainPhp.content.includes("'clear_error_log' === $op"));

  assert.ok(snippetsPhp.content.includes('enqueue_block_editor_assets'));
  assert.ok(snippetsPhp.content.includes('set_standalone_mode'));
  assert.ok(snippetsPhp.content.includes('mu-plugins'));
  assert.ok(snippetsPhp.content.includes('error-log.php'));
  assert.ok(snippetsPhp.content.includes('register_custom_shortcodes'));
  assert.ok(snippetsPhp.content.includes('export_snippets_json'));
  assert.ok(snippetsPhp.content.includes('import_snippets_json'));

  assert.ok(adminJs.content.includes('initWpSmartCodeEditor'));
  assert.ok(adminJs.content.includes('bulkcraftSmart'));
  assert.ok(adminJs.content.includes("fd.append('op', 'toggle_standalone')"));
  assert.ok(!adminJs.content.includes('innerHTML'));
  // Ensure generated admin.js parses with zero syntax errors
  assert.doesNotThrow(() => new Function(adminJs.content));

  assert.ok(adminCss.content.includes('.bc-cm-dark-editor.CodeMirror'));
  assert.ok(adminCss.content.includes('.CodeMirror-hints'));
  assert.ok(adminCss.content.includes('.bc-snip-shell'));
  assert.ok(adminCss.content.includes('.bc-toast'));
});

test('all generated WordPress PHP files parse with zero PHP syntax errors', () => {
  const assertValidPhp = (label: string, source: string) => {
    const tree = phpLanguage.parser.parse(source);
    const errors: string[] = [];
    tree.iterate({
      enter(node) {
        if (node.type.isError) {
          const line = source.slice(0, node.from).split('\n').length;
          const lineText = (source.split('\n')[line - 1] ?? '').trim();
          errors.push(`Line ${line}: ${lineText}`);
        }
      },
    });
    assert.equal(
      errors.length,
      0,
      `PHP syntax errors in ${label}:\n${errors.slice(0, 5).join('\n')}`
    );
  };

  const files = generateWordPressPluginFiles(DEFAULT_BUILD_CONFIG, []);
  const phpFiles = files.filter((f) => f.path.endsWith('.php'));
  assert.ok(phpFiles.length >= 14);
  for (const file of phpFiles) {
    assertValidPhp(file.path, file.content);
  }

  // Also parse the embedded MU-plugin nowdoc body generated by class-code-snippets.php
  const snippetsPhp = phpFiles.find((f) => f.path.endsWith('class-code-snippets.php'))!;
  const nowdocMatch = snippetsPhp.content.match(/<<<'BULKCRAFT_MU'\n([\s\S]*?)\nBULKCRAFT_MU;/);
  assert.ok(nowdocMatch, 'Expected BULKCRAFT_MU nowdoc inside class-code-snippets.php');
  assertValidPhp('embedded-standalone-mu-plugin.php', nowdocMatch[1]);

  // Also parse Studio standalone MU-plugin
  const studioMu = compileStandaloneMuPluginPhp({
    pluginSlug: 'bulkcraft-plugin-installer',
    storageFolder: 'bulkcraft-snippet-storage',
  });
  assertValidPhp(studioMu.filePath, studioMu.content);
});

export interface LocalZipPackageItem {
  id: string;
  fileName: string;
  sizeKb: number;
  kind: 'plugin' | 'theme';
  themeRole?: 'parent' | 'child';
  overwriteExisting: boolean;
  activateAfter: boolean;
  status: 'queued' | 'uploading' | 'installed';
  resultNote?: string;
}

export interface InstalledPluginBackupEntry {
  slug: string;
  name: string;
  version: string;
  active: boolean;
  sizeMb: string;
}

export interface DebugLogEntry {
  id: string;
  timestamp: string;
  severity: 'Fatal' | 'Warning' | 'Notice' | 'Deprecated';
  message: string;
  file: string;
  line: number;
}

export interface SystemMetricItem {
  label: string;
  value: string;
  group: 'Runtime' | 'Limits';
}

export interface PhpExtensionItem {
  name: string;
  loaded: boolean;
  note: string;
}

export interface CronEventItem {
  hook: string;
  schedule: string;
  nextRun: string;
  callback: string;
  lastManualRun?: string;
}

export interface WpContentSampleFile {
  path: string;
  folder: string;
  language: 'php' | 'css' | 'txt' | 'json';
  sizeLabel: string;
  content: string;
}

export interface DatabaseTableEntry {
  name: string;
  engine: string;
  rows: number;
  sizeKb: number;
  columns: string[];
  sampleRows: Array<Record<string, string | number>>;
}

export const SAMPLE_LOCAL_ZIP_PACKAGES: LocalZipPackageItem[] = [
  {
    id: 'sample-acf-pro',
    fileName: 'advanced-custom-fields-pro-6.3.11.zip',
    sizeKb: 2480,
    kind: 'plugin',
    overwriteExisting: true,
    activateAfter: true,
    status: 'queued',
  },
  {
    id: 'sample-bricks-parent',
    fileName: 'bricks-1.11.1.zip',
    sizeKb: 5120,
    kind: 'theme',
    themeRole: 'parent',
    overwriteExisting: true,
    activateAfter: false,
    status: 'queued',
  },
  {
    id: 'sample-bricks-child',
    fileName: 'bricks-child-starter.zip',
    sizeKb: 64,
    kind: 'theme',
    themeRole: 'child',
    overwriteExisting: true,
    activateAfter: false,
    status: 'queued',
  },
  {
    id: 'sample-agency-helper',
    fileName: 'agency-client-utilities-2.4.0.zip',
    sizeKb: 182,
    kind: 'plugin',
    overwriteExisting: true,
    activateAfter: true,
    status: 'queued',
  },
];

export const SAMPLE_INSTALLED_PLUGINS_FOR_BACKUP: InstalledPluginBackupEntry[] = [
  {
    slug: 'wordpress-seo',
    name: 'Yoast SEO',
    version: '24.8',
    active: true,
    sizeMb: '14.2 MB',
  },
  {
    slug: 'contact-form-7',
    name: 'Contact Form 7',
    version: '6.0.6',
    active: true,
    sizeMb: '2.1 MB',
  },
  {
    slug: 'updraftplus',
    name: 'UpdraftPlus Backup/Restore',
    version: '1.25.2',
    active: true,
    sizeMb: '18.6 MB',
  },
  {
    slug: 'wp-mail-smtp',
    name: 'WP Mail SMTP',
    version: '4.4.0',
    active: false,
    sizeMb: '6.8 MB',
  },
];

export interface InstalledThemeBackupEntry {
  slug: string;
  name: string;
  version: string;
  active: boolean;
  isChild: boolean;
  parent?: string;
  sizeMb: string;
}

export const SAMPLE_INSTALLED_THEMES_FOR_BACKUP: InstalledThemeBackupEntry[] = [
  {
    slug: 'astra',
    name: 'Astra',
    version: '4.8.12',
    active: false,
    isChild: false,
    sizeMb: '4.1 MB',
  },
  {
    slug: 'astra-child',
    name: 'Astra Child Starter',
    version: '1.0.0',
    active: true,
    isChild: true,
    parent: 'astra',
    sizeMb: '0.2 MB',
  },
  {
    slug: 'twentytwentyfive',
    name: 'Twenty Twenty-Five',
    version: '1.1',
    active: false,
    isChild: false,
    sizeMb: '1.9 MB',
  },
];


export const INITIAL_DEBUG_LOG_ENTRIES: DebugLogEntry[] = [
  {
    id: 'log-1',
    timestamp: '2026-12-06 06:41:12 UTC',
    severity: 'Fatal',
    message:
      'Uncaught Error: Call to undefined function acf_get_field() when ACF Pro is inactive during staging sync',
    file: 'wp-content/themes/bricks-child/functions.php',
    line: 42,
  },
  {
    id: 'log-2',
    timestamp: '2026-12-06 06:44:08 UTC',
    severity: 'Warning',
    message: 'Undefined array key "utm_campaign" in custom lead capture shortcode handler',
    file: 'wp-content/plugins/agency-client-utilities/includes/forms.php',
    line: 118,
  },
  {
    id: 'log-3',
    timestamp: '2026-12-06 06:48:53 UTC',
    severity: 'Deprecated',
    message:
      'Creation of dynamic property Custom_Cache_Adapter::$ttl is deprecated on PHP 8.3',
    file: 'wp-content/mu-plugins/object-cache-helper.php',
    line: 27,
  },
  {
    id: 'log-4',
    timestamp: '2026-12-06 06:52:19 UTC',
    severity: 'Notice',
    message:
      'Function _load_textdomain_just_in_time was called incorrectly: translation loading triggered too early',
    file: 'wp-content/plugins/legacy-slider/legacy-slider.php',
    line: 84,
  },
  {
    id: 'log-5',
    timestamp: '2026-12-06 06:57:04 UTC',
    severity: 'Warning',
    message:
      'WP_Http::request() timed out after 5001 milliseconds while pinging external webhook endpoint',
    file: 'wp-content/plugins/agency-client-utilities/includes/webhooks.php',
    line: 63,
  },
];

export const SYSTEM_INFO_METRICS: SystemMetricItem[] = [
  { label: 'WordPress Version', value: '6.7.2', group: 'Runtime' },
  { label: 'PHP Version', value: '8.3.16 (fpm-fcgi)', group: 'Runtime' },
  { label: 'Database Server', value: 'MariaDB 10.11.9', group: 'Runtime' },
  { label: 'Web Server', value: 'nginx/1.26.2', group: 'Runtime' },
  { label: 'WP_MEMORY_LIMIT', value: '256M', group: 'Limits' },
  { label: 'WP_MAX_MEMORY_LIMIT', value: '512M', group: 'Limits' },
  { label: 'upload_max_filesize', value: '128M', group: 'Limits' },
  { label: 'post_max_size', value: '128M', group: 'Limits' },
  { label: 'max_execution_time', value: '120s', group: 'Limits' },
  { label: 'max_input_vars', value: '3000', group: 'Limits' },
];

export const SYSTEM_PHP_EXTENSIONS: PhpExtensionItem[] = [
  { name: 'ZipArchive (zip)', loaded: true, note: 'Required for ZIP packaging & extraction' },
  { name: 'cURL', loaded: true, note: 'WordPress.org API & remote ZIP downloads' },
  { name: 'mbstring', loaded: true, note: 'UTF-8 string handling' },
  { name: 'Imagick', loaded: true, note: 'Media thumbnail generation' },
  { name: 'OPcache', loaded: true, note: 'PHP bytecode caching enabled' },
];

export const INITIAL_CRON_EVENTS: CronEventItem[] = [
  {
    hook: 'wp_version_check',
    schedule: 'twicedaily',
    nextRun: '2026-12-06 12:00:00 UTC',
    callback: 'wp_version_check()',
  },
  {
    hook: 'wp_update_plugins',
    schedule: 'twicedaily',
    nextRun: '2026-12-06 12:05:00 UTC',
    callback: 'wp_update_plugins()',
  },
  {
    hook: 'wp_scheduled_delete',
    schedule: 'daily',
    nextRun: '2026-12-07 00:00:00 UTC',
    callback: 'wp_scheduled_delete()',
  },
  {
    hook: 'updraft_backup_all',
    schedule: 'daily',
    nextRun: '2026-12-07 02:30:00 UTC',
    callback: 'UpdraftPlus->backup_all()',
  },
  {
    hook: 'action_scheduler_run_queue',
    schedule: 'every_minute',
    nextRun: '2026-12-06 07:06:00 UTC',
    callback: 'ActionScheduler_QueueRunner->run()',
  },
];

export const WP_CONTENT_SAMPLE_FILES: WpContentSampleFile[] = [
  {
    path: 'themes/bricks-child/functions.php',
    folder: 'themes/bricks-child',
    language: 'php',
    sizeLabel: '1.1 KB',
    content: `<?php
/**
 * Bricks Child Theme Functions
 */
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

add_action( 'wp_enqueue_scripts', function () {
\twp_enqueue_style(
\t\t'bricks-child-style',
\t\tget_stylesheet_uri(),
\t\tarray( 'bricks-frontend' ),
\t\twp_get_theme()->get( 'Version' )
\t);
}, 11 );
`,
  },
  {
    path: 'themes/bricks-child/style.css',
    folder: 'themes/bricks-child',
    language: 'css',
    sizeLabel: '0.5 KB',
    content: `/*
 Theme Name:   Bricks Child Starter
 Template:     bricks
 Version:      1.0.0
*/

:root {
  --agency-brand: #2271b1;
}

.site-header {
  border-bottom: 1px solid #e2e8f0;
}
`,
  },
  {
    path: 'mu-plugins/staging-safeguards.php',
    folder: 'mu-plugins',
    language: 'php',
    sizeLabel: '0.8 KB',
    content: `<?php
/**
 * Plugin Name: Staging Environment Safeguards
 * Description: Prevents outbound transactional emails on non-production domains.
 */
if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

if ( function_exists( 'wp_get_environment_type' ) && 'production' !== wp_get_environment_type() ) {
\tadd_filter( 'pre_wp_mail', '__return_false' );
}
`,
  },
  {
    path: 'plugins/agency-client-utilities/readme.txt',
    folder: 'plugins/agency-client-utilities',
    language: 'txt',
    sizeLabel: '0.4 KB',
    content: `=== Agency Client Utilities ===
Contributors: agency-dev
Requires at least: 6.2
Tested up to: 6.7
Requires PHP: 7.4
License: GPLv2 or later

== Description ==
Site-specific shortcodes, custom post type registrations, and webhook helpers.
`,
  },
];

export const DATABASE_TABLES_SAMPLE: DatabaseTableEntry[] = [
  {
    name: 'wp_options',
    engine: 'InnoDB',
    rows: 418,
    sizeKb: 1420,
    columns: ['option_id', 'option_name', 'autoload', 'option_value'],
    sampleRows: [
      { option_id: 1, option_name: 'siteurl', autoload: 'on', option_value: 'https://agency-staging.example' },
      { option_id: 2, option_name: 'blogname', autoload: 'on', option_value: 'Northwind Studio' },
      { option_id: 3, option_name: 'template', autoload: 'on', option_value: 'bricks' },
      { option_id: 4, option_name: 'stylesheet', autoload: 'on', option_value: 'bricks-child' },
      { option_id: 5, option_name: 'active_plugins', autoload: 'on', option_value: 'a:4:{i:0;s:24:"wordpress-seo/wp-seo.php";...}' },
    ],
  },
  {
    name: 'wp_posts',
    engine: 'InnoDB',
    rows: 1284,
    sizeKb: 6840,
    columns: ['ID', 'post_type', 'post_status', 'post_title', 'post_modified'],
    sampleRows: [
      { ID: 101, post_type: 'page', post_status: 'publish', post_title: 'Home', post_modified: '2026-12-05 18:14:22' },
      { ID: 104, post_type: 'page', post_status: 'publish', post_title: 'Services & Pricing', post_modified: '2026-12-05 19:02:11' },
      { ID: 215, post_type: 'post', post_status: 'publish', post_title: 'WordPress 6.7 Performance Checklist', post_modified: '2026-12-06 04:12:09' },
      { ID: 219, post_type: 'post', post_status: 'draft', post_title: 'Q1 Agency Migration Notes', post_modified: '2026-12-06 06:30:44' },
    ],
  },
  {
    name: 'wp_postmeta',
    engine: 'InnoDB',
    rows: 9642,
    sizeKb: 8192,
    columns: ['meta_id', 'post_id', 'meta_key', 'meta_value'],
    sampleRows: [
      { meta_id: 501, post_id: 101, meta_key: '_wp_page_template', meta_value: 'default' },
      { meta_id: 502, post_id: 101, meta_key: '_yoast_wpseo_title', meta_value: 'Northwind Studio | Web Engineering' },
      { meta_id: 503, post_id: 215, meta_key: '_thumbnail_id', meta_value: '312' },
    ],
  },
  {
    name: 'wp_users',
    engine: 'InnoDB',
    rows: 6,
    sizeKb: 64,
    columns: ['ID', 'user_login', 'user_nicename', 'display_name', 'user_registered'],
    sampleRows: [
      { ID: 1, user_login: 'admin', user_nicename: 'admin', display_name: 'Site Administrator', user_registered: '2025-04-12 09:00:00' },
      { ID: 2, user_login: 'editor_maya', user_nicename: 'maya', display_name: 'Maya Lin', user_registered: '2025-08-19 14:22:10' },
      { ID: 3, user_login: 'devops_bot', user_nicename: 'devops-bot', display_name: 'Deployment Bot', user_registered: '2026-01-03 11:05:40' },
    ],
  },
  {
    name: 'wp_usermeta',
    engine: 'InnoDB',
    rows: 164,
    sizeKb: 128,
    columns: ['umeta_id', 'user_id', 'meta_key', 'meta_value'],
    sampleRows: [
      { umeta_id: 11, user_id: 1, meta_key: 'wp_capabilities', meta_value: 'a:1:{s:13:"administrator";b:1;}' },
      { umeta_id: 12, user_id: 1, meta_key: 'wp_user_level', meta_value: '10' },
      { umeta_id: 29, user_id: 2, meta_key: 'wp_capabilities', meta_value: 'a:1:{s:6:"editor";b:1;}' },
    ],
  },
  {
    name: 'wp_actionscheduler_actions',
    engine: 'InnoDB',
    rows: 312,
    sizeKb: 512,
    columns: ['action_id', 'hook', 'status', 'scheduled_date_gmt'],
    sampleRows: [
      { action_id: 881, hook: 'wp_mail_smtp_summary_report_email', status: 'pending', scheduled_date_gmt: '2026-12-07 14:00:00' },
      { action_id: 882, hook: 'action_scheduler/migration_hook', status: 'complete', scheduled_date_gmt: '2026-12-05 22:15:00' },
    ],
  },
];

export interface SampleWpUserAccount {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: 'Administrator' | 'Shop Manager' | 'Editor' | 'Author' | 'Customer' | 'Subscriber';
  capabilities: string[];
  adminBarVisible: boolean;
}

export const SAMPLE_WP_USERS: SampleWpUserAccount[] = [
  {
    id: 1,
    username: 'admin',
    displayName: 'Site Administrator',
    email: 'admin@northwind.example',
    role: 'Administrator',
    capabilities: ['manage_options', 'install_plugins', 'edit_users', 'edit_others_posts'],
    adminBarVisible: true,
  },
  {
    id: 2,
    username: 'elena_shop',
    displayName: 'Elena Alvarez',
    email: 'elena@northwind.example',
    role: 'Shop Manager',
    capabilities: ['manage_woocommerce', 'edit_products', 'view_woocommerce_reports'],
    adminBarVisible: true,
  },
  {
    id: 3,
    username: 'maya_editor',
    displayName: 'Maya Lin',
    email: 'maya@northwind.example',
    role: 'Editor',
    capabilities: ['edit_pages', 'edit_others_posts', 'publish_posts', 'moderate_comments'],
    adminBarVisible: true,
  },
  {
    id: 4,
    username: 'david_customer',
    displayName: 'David Park',
    email: 'david.park@client.example',
    role: 'Customer',
    capabilities: ['read', 'view_order', 'pay_for_order'],
    adminBarVisible: false,
  },
  {
    id: 5,
    username: 'sarah_member',
    displayName: 'Sarah Jenkins',
    email: 'sarah@member.example',
    role: 'Subscriber',
    capabilities: ['read'],
    adminBarVisible: false,
  },
];

export interface BackupPackageRecord {
  id: string;
  archiveName: string;
  installerName?: string;
  passphrase?: string;
  scope: 'full' | 'database';
  sizeMb: number;
  createdAt: string;
  trigger: 'Manual' | 'WP-Cron';
  tablesCount: number;
}

export const INITIAL_BACKUP_PACKAGES: BackupPackageRecord[] = [
  {
    id: 'pkg-init-1',
    archiveName: 'site-backup-20261206-020000-a9f3k2.zip',
    installerName: 'installer-20261206-020000-a9f3k2.php',
    passphrase: 'nw-migrate-2026-x8k2',
    scope: 'full',
    sizeMb: 100.2,
    createdAt: '2026-12-06 02:00:00 UTC',
    trigger: 'WP-Cron',
    tablesCount: 6,
  },
  {
    id: 'pkg-init-2',
    archiveName: 'db-snapshot-20261205-184510-q4m9p1.sql',
    scope: 'database',
    sizeMb: 16.4,
    createdAt: '2026-12-05 18:45:10 UTC',
    trigger: 'Manual',
    tablesCount: 6,
  },
];

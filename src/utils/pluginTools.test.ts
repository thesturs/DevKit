import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  extractDirectZipUrl,
  extractSlugFromToken,
  formatActiveInstalls,
  formatRatingOutOfFive,
  generateWpCliCommands,
  isValidWpUsername,
  parsePluginList,
  sanitizePluginSlug,
  serializeQueueToFormat,
} from './pluginListParser';
import {
  DEFAULT_BUILD_CONFIG,
  buildPluginZipUint8Array,
  generateWordPressPluginFiles,
} from './wpPluginGenerator';

test('extractSlugFromToken parses bare slugs, WordPress.org URLs, and zip download links', () => {
  assert.equal(extractSlugFromToken('wordpress-seo'), 'wordpress-seo');
  assert.equal(
    extractSlugFromToken('https://wordpress.org/plugins/contact-form-7/'),
    'contact-form-7'
  );
  assert.equal(
    extractSlugFromToken('https://downloads.wordpress.org/plugin/woocommerce.9.7.1.zip'),
    'woocommerce'
  );
  assert.equal(extractSlugFromToken('akismet/akismet.php'), 'akismet');
  assert.equal(extractSlugFromToken('not a valid slug!!!'), null);
  assert.equal(extractSlugFromToken('https://example.com/plugins/evil'), null);
});

test('extractDirectZipUrl accepts public HTTPS .zip URLs and blocks private or insecure URLs', () => {
  const ok = extractDirectZipUrl('https://releases.acme.dev/plugins/acme-blocks-1.4.2.zip');
  assert.ok(ok);
  assert.equal(ok.slug, 'acme-blocks');
  assert.equal(ok.packageType, 'custom-zip');
  assert.equal(ok.customZipUrl, 'https://releases.acme.dev/plugins/acme-blocks-1.4.2.zip');

  // Block insecure HTTP, loopback, private IPs, and non-ZIP URLs
  assert.equal(extractDirectZipUrl('http://releases.acme.dev/plugin.zip'), null);
  assert.equal(extractDirectZipUrl('https://127.0.0.1/local-plugin.zip'), null);
  assert.equal(extractDirectZipUrl('https://localhost/local-plugin.zip'), null);
  assert.equal(extractDirectZipUrl('https://169.254.169.254/latest.zip'), null);
  assert.equal(extractDirectZipUrl('https://192.168.1.10/private.zip'), null);
  assert.equal(extractDirectZipUrl('https://releases.acme.dev/not-a-zip.tar.gz'), null);
});

test('parsePluginList handles mixed TXT lists with slugs, URLs, custom ZIPs, duplicates, and invalid lines', () => {
  const raw = [
    '# Agency starter stack',
    'wordpress-seo',
    'https://wordpress.org/plugins/contact-form-7/',
    'woocommerce,inactive',
    'https://releases.acme.dev/custom-toolkit-2.0.zip,active',
    'wordpress-seo',
    'http://127.0.0.1/unsafe.zip',
  ].join('\n');

  const result = parsePluginList(raw, 'plugins.txt');
  assert.equal(result.detectedFormat, 'txt');
  assert.equal(result.entries.length, 4);
  assert.deepEqual(
    result.entries.map((e) => e.slug),
    ['wordpress-seo', 'contact-form-7', 'woocommerce', 'custom-toolkit']
  );
  assert.equal(result.entries[2].activate, false);
  assert.equal(result.entries[3].packageType, 'custom-zip');
  assert.equal(result.entries[3].customZipUrl, 'https://releases.acme.dev/custom-toolkit-2.0.zip');
  assert.equal(result.entries[3].activate, true);
  assert.deepEqual(result.duplicates, ['wordpress-seo']);
  assert.equal(result.invalidLines.length, 1);
});

test('parsePluginList handles CSV with headers and JSON manifests including direct ZIP URLs', () => {
  const csv = [
    'slug,name,activate,zip_url',
    'updraftplus,"UpdraftPlus Backup",true,',
    'acme-pro,"Acme Pro",false,https://cdn.acme.dev/acme-pro-3.1.zip',
  ].join('\n');

  const csvResult = parsePluginList(csv, 'stack.csv');
  assert.equal(csvResult.detectedFormat, 'csv');
  assert.equal(csvResult.entries.length, 2);
  assert.equal(csvResult.entries[0].activate, true);
  assert.equal(csvResult.entries[1].packageType, 'custom-zip');
  assert.equal(csvResult.entries[1].customZipUrl, 'https://cdn.acme.dev/acme-pro-3.1.zip');
  assert.equal(csvResult.entries[1].activate, false);

  const json = JSON.stringify({
    plugins: [
      { slug: 'query-monitor', activate: true },
      { zipUrl: 'https://cdn.acme.dev/client-helper.zip', activate: false },
    ],
  });
  const jsonResult = parsePluginList(json, 'manifest.json');
  assert.equal(jsonResult.detectedFormat, 'json');
  assert.deepEqual(
    jsonResult.entries.map((e) => e.slug),
    ['query-monitor', 'client-helper']
  );
  assert.equal(jsonResult.entries[1].packageType, 'custom-zip');
});

test('parsePluginList handles themes via wordpress.org/themes URLs, theme: prefix, CSV type column, and JSON themes array', () => {
  const txt = [
    'wordpress-seo',
    'theme:astra,active',
    'https://wordpress.org/themes/generatepress/,inactive',
    'https://downloads.wordpress.org/theme/kadence.1.2.10.zip',
  ].join('\n');
  const txtResult = parsePluginList(txt, 'mixed.txt');
  assert.equal(txtResult.entries.length, 4);
  assert.equal(txtResult.entries[0].itemType, 'plugin');
  assert.equal(txtResult.entries[1].slug, 'astra');
  assert.equal(txtResult.entries[1].itemType, 'theme');
  assert.equal(txtResult.entries[1].activate, true);
  assert.equal(txtResult.entries[2].slug, 'generatepress');
  assert.equal(txtResult.entries[2].itemType, 'theme');
  assert.equal(txtResult.entries[2].activate, false);
  assert.equal(txtResult.entries[3].slug, 'kadence');
  assert.equal(txtResult.entries[3].itemType, 'theme');

  const json = JSON.stringify({
    plugins: [{ slug: 'wordpress-seo', activate: true }],
    themes: [{ slug: 'astra', activate: true }],
  });
  const jsonResult = parsePluginList(json, 'stack.json');
  assert.equal(jsonResult.entries.length, 2);
  assert.equal(jsonResult.entries[0].itemType, 'plugin');
  assert.equal(jsonResult.entries[1].itemType, 'theme');
  assert.equal(jsonResult.entries[1].slug, 'astra');
});

test('serializeQueueToFormat round-trips WP.org slugs, themes, and direct ZIP URLs across TXT, CSV, and JSON', () => {
  const queue = [
    { slug: 'wordpress-seo', name: 'Yoast SEO', activate: true, packageType: 'wporg' as const, itemType: 'plugin' as const },
    { slug: 'astra', name: 'Astra', activate: true, packageType: 'wporg' as const, itemType: 'theme' as const },
    {
      slug: 'acme-pro',
      name: 'Acme Pro',
      activate: false,
      packageType: 'custom-zip' as const,
      itemType: 'plugin' as const,
      customZipUrl: 'https://cdn.acme.dev/acme-pro.zip',
    },
  ];

  for (const format of ['txt', 'csv', 'json'] as const) {
    const exported = serializeQueueToFormat(queue, format);
    const reparsed = parsePluginList(exported, `export.${format}`);
    assert.equal(reparsed.invalidLines.length, 0);
    assert.deepEqual(
      reparsed.entries.map((e) => `${e.itemType}:${e.slug}`),
      ['plugin:wordpress-seo', 'theme:astra', 'plugin:acme-pro']
    );
    assert.equal(reparsed.entries[0].activate, true);
    assert.equal(reparsed.entries[1].activate, true);
    assert.equal(reparsed.entries[2].activate, false);
    assert.equal(reparsed.entries[2].customZipUrl, 'https://cdn.acme.dev/acme-pro.zip');
  }
});

test('generateWpCliCommands emits wp plugin install and wp theme install commands accurately', () => {
  const cli = generateWpCliCommands([
    { slug: 'wordpress-seo', activate: true, packageType: 'wporg', itemType: 'plugin' },
    {
      slug: 'acme-pro',
      activate: true,
      packageType: 'custom-zip',
      itemType: 'plugin',
      customZipUrl: 'https://cdn.acme.dev/acme-pro.zip',
    },
    { slug: 'woocommerce', activate: false, packageType: 'wporg', itemType: 'plugin' },
    { slug: 'astra', activate: true, packageType: 'wporg', itemType: 'theme' },
    { slug: 'generatepress', activate: false, packageType: 'wporg', itemType: 'theme' },
  ]);

  assert.equal(
    cli,
    [
      "wp plugin install wordpress-seo 'https://cdn.acme.dev/acme-pro.zip' --activate",
      'wp plugin install woocommerce',
      'wp theme install generatepress',
      'wp theme install astra --activate',
    ].join('\n')
  );
});

test('generateWordPressPluginFiles escapes custom config safely, embeds plugin + theme presets, and validates ZIP URLs', async () => {
  const config = {
    ...DEFAULT_BUILD_CONFIG,
    pluginName: "O'Connor's Agency Installer",
    pluginSlug: 'oconnor-bulk-installer',
    includePresetBundle: true,
    menuParent: 'plugins.php' as const,
  };

  const files = generateWordPressPluginFiles(config, [
    { slug: 'wordpress-seo', activate: true, packageType: 'wporg', itemType: 'plugin' },
    { slug: 'astra', activate: true, packageType: 'wporg', itemType: 'theme' },
    {
      slug: 'acme-pro',
      activate: false,
      packageType: 'custom-zip',
      itemType: 'plugin',
      customZipUrl: 'https://cdn.acme.dev/acme-pro.zip',
    },
  ]);

  assert.equal(files.length, 17);
  const mainFile = files.find((f) => f.path === 'oconnor-bulk-installer/oconnor-bulk-installer.php');
  const adminPagesFile = files.find(
    (f) => f.path === 'oconnor-bulk-installer/includes/class-admin-pages.php'
  );
  const upgraderFile = files.find(
    (f) => f.path === 'oconnor-bulk-installer/includes/class-bulk-upgrader.php'
  );
  assert.ok(mainFile, 'Main plugin PHP file should match customized slug');
  assert.ok(adminPagesFile, 'Admin pages PHP renderer file should exist');
  assert.ok(upgraderFile, 'Upgrader PHP file should exist');
  assert.ok(mainFile.content.includes("if ( ! defined( 'ABSPATH' ) )"));
  assert.ok(mainFile.content.includes("check_ajax_referer( 'oconnor-bulk-installer_nonce', 'nonce' );"));
  assert.ok(mainFile.content.includes("O\\'Connor\\'s Agency Installer"));
  assert.ok(mainFile.content.includes("'packageUrl' => 'https://cdn.acme.dev/acme-pro.zip'"));
  assert.ok(mainFile.content.includes("'itemType' => 'theme'"));
  assert.ok(upgraderFile.content.includes('wp_http_validate_url( $package_url )'));

  const zipBytes = await buildPluginZipUint8Array(files);
  assert.ok(zipBytes.byteLength > 2000, 'Generated ZIP archive should contain compressed files');

  const unpacked = await JSZip.loadAsync(zipBytes);
  assert.ok(unpacked.file('oconnor-bulk-installer/oconnor-bulk-installer.php'));
  assert.ok(unpacked.file('oconnor-bulk-installer/includes/class-admin-pages.php'));
  assert.ok(unpacked.file('oconnor-bulk-installer/includes/class-bulk-upgrader.php'));
  assert.ok(unpacked.file('oconnor-bulk-installer/includes/class-wporg-client.php'));
  assert.ok(unpacked.file('oconnor-bulk-installer/includes/class-local-zip-manager.php'));
  assert.ok(unpacked.file('oconnor-bulk-installer/assets/admin.js'));
});

test('helper validators and formatters return clean human strings', () => {
  assert.equal(isValidWpUsername('matt'), true);
  assert.equal(isValidWpUsername('bad user!'), false);
  assert.equal(sanitizePluginSlug('My Custom Plugin!!'), 'my-custom-plugin');
  assert.equal(formatActiveInstalls(10000000), '10M+ active');
  assert.equal(formatRatingOutOfFive(96), '4.8 / 5');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFileEditWarningCopy,
  getFileExtension,
  parseStoredSnapshots,
  sanitizeDownloadFilename,
} from './editorSafeguards';
import { DEFAULT_BUILD_CONFIG } from './wpPluginGenerator';

test('sanitizeDownloadFilename enforces extension and strips traversal or unsafe characters', () => {
  assert.equal(sanitizeDownloadFilename('my-upgrader', '.php'), 'my-upgrader.php');
  assert.equal(sanitizeDownloadFilename('my-upgrader.php', '.php'), 'my-upgrader.php');
  assert.equal(sanitizeDownloadFilename('../../etc/passwd.php', '.php'), 'passwd.php');
  assert.equal(sanitizeDownloadFilename('Client Stack v2', '.zip'), 'Client-Stack-v2.zip');
  assert.equal(sanitizeDownloadFilename('   ', '.txt'), '');
  assert.equal(sanitizeDownloadFilename('///...', '.php'), '');
});

test('getFileExtension and getFileEditWarningCopy tailor warnings per file type', () => {
  assert.equal(getFileExtension('bulkcraft/includes/class-bulk-upgrader.php'), '.php');
  assert.equal(getFileExtension('bulkcraft/readme.txt'), '.txt');

  const phpWarn = getFileEditWarningCopy('bulkcraft/bulkcraft.php');
  assert.equal(phpWarn.extensionLabel, 'PHP source file');
  assert.ok(phpWarn.headline.includes('bulkcraft.php'));
  assert.ok(phpWarn.risks.some((r) => r.includes('fatal error')));

  const txtWarn = getFileEditWarningCopy('bulkcraft/readme.txt');
  assert.equal(txtWarn.extensionLabel, 'WordPress readme text file');
  assert.ok(txtWarn.risks.some((r) => r.includes('readme')));

  const jsWarn = getFileEditWarningCopy('bulkcraft/assets/admin.js');
  assert.equal(jsWarn.extensionLabel, 'JavaScript asset');

  const cssWarn = getFileEditWarningCopy('bulkcraft/assets/admin.css');
  assert.equal(cssWarn.extensionLabel, 'Stylesheet file');
});

test('parseStoredSnapshots safely validates stored JSON and filters malformed entries', () => {
  assert.deepEqual(parseStoredSnapshots(null), []);
  assert.deepEqual(parseStoredSnapshots('not-valid-json{'), []);

  const payload = JSON.stringify([
    {
      id: 'snap-1',
      name: 'Client WooCommerce Build',
      savedAt: '2026-12-06T08:00:00.000Z',
      config: DEFAULT_BUILD_CONFIG,
      editedFiles: { 'bulkcraft/readme.txt': 'Custom readme', badVal: 123 },
    },
    {
      id: 'broken-entry',
      name: '',
    },
  ]);

  const parsed = parseStoredSnapshots(payload);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, 'Client WooCommerce Build');
  assert.deepEqual(parsed[0].editedFiles, { 'bulkcraft/readme.txt': 'Custom readme' });
});

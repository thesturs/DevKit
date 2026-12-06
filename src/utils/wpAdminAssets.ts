export function buildWpAdminJs(): string {
  return `(function () {
  'use strict';

  const cfg = window.BulkCraftConfig || {};
  const wrap = document.querySelector('.bulkcraft-wrap');
  const screen = wrap ? wrap.getAttribute('data-bc-screen') : 'installer';
  let toastTimer = null;

  async function postAjax(actionSuffix, formData) {
    formData.append('action', cfg.actionPrefix + '_' + actionSuffix);
    formData.append('nonce', cfg.nonce);
    const res = await fetch(cfg.ajaxUrl, { method: 'POST', body: formData });
    return res.json();
  }

  function showNotice(message, isError) {
    const box = document.getElementById('bc-notice');
    if (!box) return;
    box.hidden = false;
    box.className = 'bc-toast ' + (isError ? 'is-error' : 'is-success');
    box.textContent = message;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      box.hidden = true;
    }, isError ? 5200 : 3200);
  }

  // Global tab switcher
  document.querySelectorAll('.bc-tab[data-bc-tab-group]').forEach(function (tabBtn) {
    tabBtn.addEventListener('click', function () {
      const group = tabBtn.getAttribute('data-bc-tab-group');
      const target = tabBtn.getAttribute('data-bc-tab');
      document.querySelectorAll('.bc-tab[data-bc-tab-group="' + group + '"]').forEach(function (b) {
        b.classList.toggle('is-active', b === tabBtn);
      });
      document.querySelectorAll('.bc-tab-pane[data-bc-pane-group="' + group + '"]').forEach(function (p) {
        const show = p.getAttribute('data-bc-pane') === target;
        p.hidden = !show;
        p.classList.toggle('is-active', show);
      });
      window.dispatchEvent(new CustomEvent('bc-tab-changed', { detail: { group: group, tab: target } }));
    });
  });

  // Global copy-to-clipboard buttons
  document.querySelectorAll('.bc-copy-btn').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      const id = btn.getAttribute('data-copy-target');
      const target = id ? document.getElementById(id) : null;
      const text = target ? target.textContent || '' : '';
      if (!text) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        }
        const prev = btn.textContent;
        btn.textContent = 'Copied';
        showNotice('Copied to clipboard.', false);
        window.setTimeout(function () {
          btn.textContent = prev;
        }, 1200);
      } catch (e) {
        showNotice('Copy failed — select text manually.', true);
      }
    });
  });

  // Global live table filters
  document.querySelectorAll('.bc-table-filter').forEach(function (input) {
    input.addEventListener('input', function () {
      const tbodyId = input.getAttribute('data-filter-table');
      const tbody = tbodyId ? document.getElementById(tbodyId) : null;
      if (!tbody) return;
      const q = (input.value || '').trim().toLowerCase();
      Array.prototype.forEach.call(tbody.querySelectorAll('tr'), function (tr) {
        tr.hidden = Boolean(q) && tr.textContent.toLowerCase().indexOf(q) === -1;
      });
    });
  });

  function detectCodeMirrorMode(hintOrPath) {
    const lower = String(hintOrPath || '').toLowerCase();
    if (lower === 'css' || lower.endsWith('.css')) return 'text/css';
    if (lower === 'js' || lower.endsWith('.js')) return 'text/javascript';
    if (lower === 'html' || lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html';
    if (lower === 'json' || lower.endsWith('.json')) return 'application/json';
    if (lower === 'php' || lower.endsWith('.php')) return 'application/x-httpd-php';
    return 'text/plain';
  }

  const WP_SMART_HINTS = {
    hooks: [
      'init', 'plugins_loaded', 'wp_head', 'wp_footer', 'wp_enqueue_scripts',
      'admin_enqueue_scripts', 'enqueue_block_editor_assets', 'admin_menu', 'admin_init',
      'admin_head', 'admin_footer', 'the_content', 'body_class', 'template_redirect',
      'rest_api_init', 'save_post', 'xmlrpc_enabled', 'woocommerce_before_checkout_form'
    ],
    php: [
      'add_action', 'add_filter', 'remove_action', 'remove_filter', 'add_shortcode',
      'shortcode_atts', 'do_shortcode', 'wp_enqueue_style', 'wp_enqueue_script',
      'wp_add_inline_style', 'wp_localize_script', 'get_option', 'update_option',
      'get_post_meta', 'update_post_meta', 'current_user_can', 'is_user_logged_in',
      'is_admin', 'is_front_page', 'is_single', 'is_page', 'is_checkout', 'wp_is_mobile',
      'sanitize_text_field', 'sanitize_key', 'esc_html', 'esc_attr', 'esc_url',
      'wp_kses_post', 'wp_send_json_success', 'wp_send_json_error', 'check_ajax_referer',
      'WP_Error', 'ABSPATH', 'WP_CONTENT_DIR'
    ],
    wpdb: [
      'prepare', 'get_results', 'get_row', 'get_var', 'get_col', 'insert', 'update', 'delete',
      'prefix', 'posts', 'postmeta', 'options', 'comments', 'users'
    ],
    js: [
      'document.querySelector', 'document.querySelectorAll', 'document.addEventListener',
      'window.addEventListener', 'wp.blocks.registerBlockStyle', 'wp.data.select',
      'wp.hooks.addFilter', 'wp.i18n.__', 'fetch', 'FormData', 'console.info'
    ],
    css: [
      '.wp-block-group', '.wp-block-post-content', '.editor-styles-wrapper',
      '--wp--preset--color--primary', '--wp--preset--spacing--40',
      'display', 'grid-template-columns', 'align-items', 'justify-content',
      'border-radius', 'background-color', 'font-family', 'max-width'
    ],
  };

  function registerWpCodeMirrorHints() {
    if (!window.wp || !window.wp.CodeMirror || window.__bcHintsRegistered) return;
    window.__bcHintsRegistered = true;
    const CM = window.wp.CodeMirror;
    CM.registerHelper('hint', 'bulkcraftSmart', function (cm) {
      const cur = cm.getCursor();
      const line = cm.getLine(cur.line) || '';
      const prefixLine = line.slice(0, cur.ch);
      const modeName = String(cm.getOption('mode') || '').toLowerCase();
      let pool = WP_SMART_HINTS.php;
      let startCh = cur.ch;
      const hookMatch = prefixLine.match(/(?:add|remove)_(?:action|filter)\\s*\\(\\s*['"]([a-z0-9_]*)$/i);
      const wpdbMatch = prefixLine.match(/\\$wpdb->([a-z0-9_]*)$/i);
      if (hookMatch) {
        pool = WP_SMART_HINTS.hooks;
        startCh = cur.ch - hookMatch[1].length;
      } else if (wpdbMatch) {
        pool = WP_SMART_HINTS.wpdb;
        startCh = cur.ch - wpdbMatch[1].length;
      } else if (modeName.indexOf('css') !== -1) {
        pool = WP_SMART_HINTS.css;
        const m = prefixLine.match(/[.#a-zA-Z0-9_-]+$/);
        startCh = m ? cur.ch - m[0].length : cur.ch;
      } else if (modeName.indexOf('javascript') !== -1) {
        pool = WP_SMART_HINTS.js;
        const m = prefixLine.match(/[a-zA-Z0-9_$.]+$/);
        startCh = m ? cur.ch - m[0].length : cur.ch;
      } else {
        const m = prefixLine.match(/[a-zA-Z0-9_$]+$/);
        startCh = m ? cur.ch - m[0].length : cur.ch;
      }
      const typed = prefixLine.slice(startCh).toLowerCase();
      const matches = pool.filter(function (item) {
        return !typed || item.toLowerCase().indexOf(typed) !== -1;
      });
      return {
        list: matches.slice(0, 14),
        from: CM.Pos(cur.line, startCh),
        to: cur,
      };
    });
  }

  function initWpSmartCodeEditor(textareaEl, initialMode, readOnly, onSaveShortcut, onUserChange) {
    if (!textareaEl) return null;
    registerWpCodeMirrorHints();
    if (window.wp && window.wp.codeEditor && cfg.codeEditor) {
      const settings = Object.assign({}, cfg.codeEditor);
      const extraKeys = Object.assign({}, (cfg.codeEditor.codemirror && cfg.codeEditor.codemirror.extraKeys) || {}, {
        'Ctrl-Space': function (cm) {
          if (cm.getOption('readOnly')) return;
          cm.showHint({ hint: window.wp.CodeMirror.hint.bulkcraftSmart, completeSingle: false });
        },
      });
      if (typeof onSaveShortcut === 'function') {
        extraKeys['Ctrl-S'] = function () { onSaveShortcut(); };
        extraKeys['Cmd-S'] = function () { onSaveShortcut(); };
      }
      settings.codemirror = Object.assign({}, cfg.codeEditor.codemirror || {}, {
        mode: initialMode || 'application/x-httpd-php',
        readOnly: Boolean(readOnly),
        extraKeys: extraKeys,
      });
      const instance = window.wp.codeEditor.initialize(textareaEl, settings);
      const cm = instance && instance.codemirror;
      if (cm) {
        let silent = false;
        const wrapper = cm.getWrapperElement();
        if (wrapper) wrapper.classList.add('bc-cm-dark-editor');
        cm.on('inputRead', function (editor, change) {
          if (editor.getOption('readOnly')) return;
          const ch = change && change.text && change.text[0];
          if (ch && /[a-zA-Z0-9_>.$-]/.test(ch)) {
            editor.showHint({ hint: window.wp.CodeMirror.hint.bulkcraftSmart, completeSingle: false });
          }
        });
        cm.on('change', function () {
          if (!silent && typeof onUserChange === 'function') onUserChange();
        });
        return {
          getValue: function () { return cm.getValue(); },
          setValue: function (val) {
            silent = true;
            cm.setValue(val || '');
            silent = false;
          },
          setMode: function (mode) { cm.setOption('mode', mode); },
          setReadOnly: function (ro) { cm.setOption('readOnly', Boolean(ro)); },
          refresh: function () { cm.refresh(); },
        };
      }
    }
    if (typeof onUserChange === 'function') {
      textareaEl.addEventListener('input', onUserChange);
    }
    return {
      getValue: function () { return textareaEl.value; },
      setValue: function (val) { textareaEl.value = val || ''; },
      setMode: function () {},
      setReadOnly: function (ro) { textareaEl.readOnly = Boolean(ro); },
      refresh: function () {},
    };
  }

  // 1. Modules Hub
  if (screen === 'hub') {
    const saveBtn = document.getElementById('bc-save-modules-btn');
    saveBtn &&
      saveBtn.addEventListener('click', async function () {
        saveBtn.disabled = true;
        const fd = new FormData();
        document.querySelectorAll('.bc-module-toggle').forEach(function (cb) {
          const key = cb.getAttribute('data-module');
          if (key) fd.append('modules[' + key + ']', cb.checked ? '1' : '0');
        });
        const json = await postAjax('save_modules', fd);
        if (json && json.success) {
          showNotice('Module settings saved. Refreshing sidebar menu...', false);
          window.setTimeout(function () { window.location.reload(); }, 550);
        } else {
          showNotice((json && json.data && json.data.message) || 'Could not save module settings.', true);
          saveBtn.disabled = false;
        }
      });
  }

  // 2. Unified Bulk Plugins & Themes Installer (Queue + Local ZIP + Installed Backups)
  if (screen === 'installer') {
    const queue = [];
    const installedMap =
      cfg.installedMap && typeof cfg.installedMap === 'object'
        ? Object.assign({}, cfg.installedMap)
        : {};
    let directoryType = 'plugin';
    let currentResults = [];
    let resultsMode = 'search';
    let favFilter = 'all';
    const selectedResultKeys = new Set();

    const elFile = document.getElementById('bulkcraft-file');
    const elListType = document.getElementById('bulkcraft-list-type');
    const elTextarea = document.getElementById('bulkcraft-textarea');
    const elParseBtn = document.getElementById('bulkcraft-parse-btn');
    const elUser = document.getElementById('bulkcraft-wporg-user');
    const elLoadFavBtn = document.getElementById('bulkcraft-load-favorites');
    const elSearch = document.getElementById('bulkcraft-wporg-search');
    const elSearchBtn = document.getElementById('bulkcraft-run-search');
    const elResultsBar = document.getElementById('bulkcraft-results-bar');
    const elFavFilter = document.getElementById('bulkcraft-fav-filter');
    const elSelectNewBtn = document.getElementById('bulkcraft-select-new');
    const elAddSelectedBtn = document.getElementById('bulkcraft-add-selected');
    const elResults = document.getElementById('bulkcraft-results');
    const elQueueBody = document.getElementById('bulkcraft-queue-body');
    const elQueueCount = document.getElementById('bulkcraft-queue-count');
    const elQueueTabCount = document.getElementById('bulkcraft-queue-tab-count');
    const elActivateAll = document.getElementById('bulkcraft-activate-all');
    const elOverwriteAll = document.getElementById('bulkcraft-overwrite-all');
    const elClearBtn = document.getElementById('bulkcraft-clear-queue');
    const elInstallBtn = document.getElementById('bulkcraft-start-install');
    const elProgressBar = document.getElementById('bulkcraft-progress-bar');

    function packageKey(itemType, slug) {
      return (itemType === 'theme' ? 'theme:' : 'plugin:') + String(slug || '').toLowerCase();
    }

    function getSiteStatus(itemType, slug) {
      return installedMap[packageKey(itemType, slug)] || null;
    }

    function isQueued(itemType, slug) {
      const normalizedType = itemType === 'theme' ? 'theme' : 'plugin';
      const lowerSlug = String(slug || '').toLowerCase();
      return queue.some(function (item) {
        return item.itemType === normalizedType && String(item.slug || '').toLowerCase() === lowerSlug;
      });
    }

    function createSiteStateEl(siteInfo) {
      const span = document.createElement('span');
      const isAct = siteInfo.status === 'active' || Boolean(siteInfo.isParentTheme);
      span.className = 'bc-site-state ' + (isAct ? 'is-active' : 'is-installed');
      const label =
        siteInfo.status === 'active'
          ? '✓ Active'
          : siteInfo.isParentTheme
            ? '✓ Active Parent'
            : '• Installed';
      span.textContent = siteInfo.version ? label + ' v' + siteInfo.version : label;
      return span;
    }

    function markInstalledLocally(itemType, slug, activated, version) {
      const normalizedType = itemType === 'theme' ? 'theme' : 'plugin';
      const key = packageKey(normalizedType, slug);
      if (normalizedType === 'theme' && activated) {
        Object.keys(installedMap).forEach(function (k) {
          if (k.indexOf('theme:') === 0 && installedMap[k]) {
            installedMap[k] = Object.assign({}, installedMap[k], {
              status: 'installed',
              isParentTheme: false,
            });
          }
        });
      }
      const prev = installedMap[key] || {};
      installedMap[key] = {
        status: activated ? 'active' : prev.status === 'active' ? 'active' : 'installed',
        version: version || prev.version || '',
        isParentTheme: activated ? false : Boolean(prev.isParentTheme),
      };
    }

    document.querySelectorAll('#bulkcraft-dir-toggle .bc-seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        directoryType = btn.getAttribute('data-dir-type') === 'theme' ? 'theme' : 'plugin';
        document.querySelectorAll('#bulkcraft-dir-toggle .bc-seg-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        if (elSearch) {
          elSearch.placeholder =
            directoryType === 'theme'
              ? 'Search WordPress.org themes (e.g. astra, kadence)...'
              : 'Search WordPress.org plugins (e.g. seo, woocommerce)...';
        }
      });
    });

    function addToQueue(slug, activate, packageUrl, itemType) {
      const normalizedType = itemType === 'theme' ? 'theme' : 'plugin';
      if (!slug) return;
      if (isQueued(normalizedType, slug)) {
        return;
      }
      let shouldActivate =
        typeof activate === 'boolean'
          ? activate
          : normalizedType === 'plugin'
            ? Boolean(elActivateAll && elActivateAll.checked)
            : false;
      if (normalizedType === 'theme' && shouldActivate) {
        queue.forEach(function (item) {
          if (item.itemType === 'theme') item.activate = false;
        });
      }
      queue.push({
        slug: slug,
        itemType: normalizedType,
        packageUrl: packageUrl || '',
        activate: shouldActivate,
        status: 'Queued',
      });
    }

    function renderQueue() {
      if (!elQueueBody || !elQueueCount) return;
      elQueueCount.textContent = String(queue.length);
      if (elQueueTabCount) elQueueTabCount.textContent = String(queue.length);
      elQueueBody.textContent = '';
      if (queue.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.textContent = 'No plugins or themes queued yet. Upload a list or search WordPress.org above.';
        tr.appendChild(td);
        elQueueBody.appendChild(tr);
        return;
      }

      queue.forEach(function (item, index) {
        const siteInfo = getSiteStatus(item.itemType, item.slug);
        const tr = document.createElement('tr');
        const tdSlug = document.createElement('td');
        const code = document.createElement('code');
        code.textContent = item.slug;
        tdSlug.appendChild(code);
        if (siteInfo) {
          tdSlug.appendChild(createSiteStateEl(siteInfo));
        }
        if (item.packageUrl) {
          const sub = document.createElement('div');
          sub.className = 'description';
          sub.textContent = item.packageUrl;
          tdSlug.appendChild(sub);
        }

        const tdType = document.createElement('td');
        tdType.className = 'bulkcraft-mono';
        tdType.textContent = item.itemType === 'theme' ? 'Theme' : 'Plugin';

        const tdAct = document.createElement('td');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = item.activate;
        cb.addEventListener('change', function () {
          if (item.itemType === 'theme' && cb.checked) {
            queue.forEach(function (other) {
              if (other.itemType === 'theme' && other !== item) other.activate = false;
            });
          }
          item.activate = cb.checked;
          renderQueue();
        });
        tdAct.appendChild(cb);

        const tdStatus = document.createElement('td');
        if (item.status === 'Queued' && siteInfo) {
          tdStatus.textContent =
            siteInfo.status === 'active'
              ? 'Queued (Already Active · overwrite)'
              : siteInfo.isParentTheme
                ? 'Queued (Active Parent · overwrite)'
                : 'Queued (Already Installed · overwrite)';
        } else {
          tdStatus.textContent = item.status;
        }

        const tdAction = document.createElement('td');
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'button button-link-delete';
        rmBtn.textContent = 'Remove';
        rmBtn.addEventListener('click', function () {
          queue.splice(index, 1);
          renderQueue();
          if (currentResults.length > 0) renderWpOrgResults();
        });
        tdAction.appendChild(rmBtn);

        tr.append(tdSlug, tdType, tdAct, tdStatus, tdAction);
        elQueueBody.appendChild(tr);
      });
    }

    function getFilteredResults() {
      if (resultsMode === 'favorites' && favFilter !== 'all') {
        return currentResults.filter(function (pkg) {
          return (pkg.itemType === 'theme' ? 'theme' : 'plugin') === favFilter;
        });
      }
      return currentResults;
    }

    function updateResultsToolbar() {
      if (elResultsBar) {
        elResultsBar.hidden = currentResults.length === 0;
      }
      if (elFavFilter) {
        elFavFilter.hidden = resultsMode !== 'favorites';
        let pluginTotal = 0;
        let themeTotal = 0;
        currentResults.forEach(function (pkg) {
          if (pkg.itemType === 'theme') themeTotal++;
          else pluginTotal++;
        });
        elFavFilter.querySelectorAll('.bc-seg-btn').forEach(function (btn) {
          const mode = btn.getAttribute('data-fav-filter');
          btn.classList.toggle('is-active', mode === favFilter);
          if (mode === 'all') btn.textContent = 'All (' + currentResults.length + ')';
          else if (mode === 'plugin') btn.textContent = 'Plugins (' + pluginTotal + ')';
          else if (mode === 'theme') btn.textContent = 'Themes (' + themeTotal + ')';
        });
      }

      const visible = getFilteredResults();
      let newCount = 0;
      visible.forEach(function (pkg) {
        const t = pkg.itemType === 'theme' ? 'theme' : 'plugin';
        if (!getSiteStatus(t, pkg.slug) && !isQueued(t, pkg.slug)) {
          newCount++;
        }
      });

      if (elSelectNewBtn) {
        elSelectNewBtn.textContent = 'Select All New (' + newCount + ')';
        elSelectNewBtn.disabled = visible.length === 0;
      }
      if (elAddSelectedBtn) {
        elAddSelectedBtn.textContent = 'Add Selected (' + selectedResultKeys.size + ')';
        elAddSelectedBtn.disabled = selectedResultKeys.size === 0;
      }
    }

    function renderWpOrgResults() {
      updateResultsToolbar();
      if (!elResults) return;
      elResults.textContent = '';
      const visible = getFilteredResults();
      if (visible.length === 0) {
        elResults.textContent = 'No packages found.';
        return;
      }
      visible.forEach(function (pkg) {
        const pkgType = pkg.itemType === 'theme' ? 'theme' : 'plugin';
        const key = packageKey(pkgType, pkg.slug);
        const siteInfo = getSiteStatus(pkgType, pkg.slug);
        const queued = isQueued(pkgType, pkg.slug);

        const row = document.createElement('div');
        row.className = 'bulkcraft-result-row';

        const left = document.createElement('div');
        left.className = 'bc-result-left';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'bc-result-check';
        cb.checked = selectedResultKeys.has(key);
        cb.disabled = queued;
        cb.addEventListener('change', function () {
          if (cb.checked) selectedResultKeys.add(key);
          else selectedResultKeys.delete(key);
          updateResultsToolbar();
        });

        const info = document.createElement('div');
        const titleLine = document.createElement('div');
        titleLine.className = 'bc-result-title-line';
        const title = document.createElement('strong');
        title.textContent = pkg.name + ' (' + pkg.slug + ')';
        titleLine.appendChild(title);
        if (siteInfo) {
          titleLine.appendChild(createSiteStateEl(siteInfo));
        }

        const meta = document.createElement('div');
        meta.className = 'description';
        meta.textContent =
          (pkgType === 'theme' ? 'Theme' : 'Plugin') +
          (pkg.version ? ' · v' + pkg.version : '') +
          (pkg.author ? ' · ' + pkg.author : '');
        info.append(titleLine, meta);
        left.append(cb, info);

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'button button-small';
        if (queued) {
          addBtn.textContent = 'In Queue';
          addBtn.disabled = true;
        } else if (siteInfo) {
          addBtn.textContent = 'Re-queue';
          addBtn.title = 'Already on this site — click to queue for reinstall or overwrite.';
        } else {
          addBtn.textContent = 'Add';
        }
        addBtn.addEventListener('click', function () {
          addToQueue(pkg.slug, undefined, '', pkgType);
          selectedResultKeys.delete(key);
          renderQueue();
          renderWpOrgResults();
          showNotice('Added ' + pkg.slug + ' (' + pkgType + ') to queue.', false);
        });
        row.append(left, addBtn);
        elResults.appendChild(row);
      });
    }

    if (elFavFilter) {
      elFavFilter.querySelectorAll('.bc-seg-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const next = btn.getAttribute('data-fav-filter');
          favFilter = next === 'plugin' || next === 'theme' ? next : 'all';
          renderWpOrgResults();
        });
      });
    }

    elSelectNewBtn &&
      elSelectNewBtn.addEventListener('click', function () {
        const visible = getFilteredResults();
        let added = 0;
        let skippedInstalled = 0;
        visible.forEach(function (pkg) {
          const t = pkg.itemType === 'theme' ? 'theme' : 'plugin';
          const key = packageKey(t, pkg.slug);
          if (isQueued(t, pkg.slug)) return;
          if (getSiteStatus(t, pkg.slug)) {
            skippedInstalled++;
            return;
          }
          if (!selectedResultKeys.has(key)) {
            selectedResultKeys.add(key);
            added++;
          }
        });
        renderWpOrgResults();
        if (added === 0 && skippedInstalled > 0) {
          showNotice(
            'Skipped ' + skippedInstalled + ' already installed/active package(s). Check items individually to overwrite.',
            false
          );
        } else if (skippedInstalled > 0) {
          showNotice(
            'Selected ' + added + ' new package(s) (skipped ' + skippedInstalled + ' already installed/active).',
            false
          );
        } else {
          showNotice('Selected ' + added + ' new package(s).', false);
        }
      });

    elAddSelectedBtn &&
      elAddSelectedBtn.addEventListener('click', function () {
        let added = 0;
        currentResults.forEach(function (pkg) {
          const t = pkg.itemType === 'theme' ? 'theme' : 'plugin';
          const key = packageKey(t, pkg.slug);
          if (selectedResultKeys.has(key) && !isQueued(t, pkg.slug)) {
            addToQueue(pkg.slug, undefined, '', t);
            added++;
          }
        });
        selectedResultKeys.clear();
        renderQueue();
        renderWpOrgResults();
        if (added > 0) {
          showNotice('Added ' + added + ' selected package(s) to queue.', false);
        }
      });

    if (Array.isArray(cfg.presetPlugins)) {
      cfg.presetPlugins.forEach(function (item) {
        addToQueue(item.slug, item.activate, item.packageUrl, item.itemType || 'plugin');
      });
    }
    renderQueue();

    elActivateAll &&
      elActivateAll.addEventListener('change', function () {
        const next = Boolean(elActivateAll.checked);
        queue.forEach(function (item) {
          if (item.itemType === 'plugin') item.activate = next;
        });
        renderQueue();
      });

    elParseBtn &&
      elParseBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('item_type', elListType ? elListType.value : 'plugin');
        if (elFile && elFile.files && elFile.files[0]) {
          fd.append('plugin_list_file', elFile.files[0]);
        } else if (elTextarea) {
          fd.append('raw_list', elTextarea.value);
        }
        const json = await postAjax('parse_upload', fd);
        if (json && json.success && Array.isArray(json.data.entries)) {
          json.data.entries.forEach(function (entry) {
            addToQueue(entry.slug, entry.activate, entry.packageUrl, entry.itemType || 'plugin');
          });
          renderQueue();
          if (currentResults.length > 0) renderWpOrgResults();
          showNotice('Added ' + json.data.entries.length + ' package(s) to queue.', false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Could not parse list.', true);
        }
      });

    elLoadFavBtn &&
      elLoadFavBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('username', (elUser && elUser.value) || '');
        const json = await postAjax('fetch_favorites', fd);
        if (json && json.success) {
          const list = Array.isArray(json.data.plugins) ? json.data.plugins : [];
          currentResults = list.map(function (pkg) {
            return Object.assign({}, pkg, {
              itemType: pkg.itemType === 'theme' ? 'theme' : 'plugin',
            });
          });
          resultsMode = 'favorites';
          favFilter = 'all';
          selectedResultKeys.clear();
          renderWpOrgResults();
          const pCount = typeof json.data.pluginCount === 'number' ? json.data.pluginCount : 0;
          const tCount = typeof json.data.themeCount === 'number' ? json.data.themeCount : 0;
          showNotice(
            'Loaded ' + pCount + ' plugin and ' + tCount + ' theme favorite(s).',
            false
          );
        } else {
          showNotice((json && json.data && json.data.message) || 'Could not load favorites.', true);
        }
      });

    elSearchBtn &&
      elSearchBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('query', (elSearch && elSearch.value) || '');
        fd.append('item_type', directoryType);
        const json = await postAjax('search_wporg', fd);
        if (json && json.success) {
          const list = Array.isArray(json.data.plugins) ? json.data.plugins : [];
          currentResults = list.map(function (pkg) {
            return Object.assign({}, pkg, {
              itemType: pkg.itemType === 'theme' || directoryType === 'theme' ? 'theme' : 'plugin',
            });
          });
          resultsMode = 'search';
          favFilter = 'all';
          selectedResultKeys.clear();
          renderWpOrgResults();
        } else {
          showNotice((json && json.data && json.data.message) || 'Directory search failed.', true);
        }
      });

    elClearBtn &&
      elClearBtn.addEventListener('click', function () {
        queue.length = 0;
        renderQueue();
        if (currentResults.length > 0) renderWpOrgResults();
      });

    elInstallBtn &&
      elInstallBtn.addEventListener('click', async function () {
        if (queue.length === 0) return;
        elInstallBtn.disabled = true;
        const overwriteVal = elOverwriteAll && elOverwriteAll.checked ? 'true' : 'false';
        for (let i = 0; i < queue.length; i++) {
          const item = queue[i];
          item.status = 'Installing...';
          renderQueue();
          const fd = new FormData();
          fd.append('slug', item.slug);
          fd.append('item_type', item.itemType);
          fd.append('activate', item.activate ? 'true' : 'false');
          fd.append('overwrite', overwriteVal);
          if (item.packageUrl) fd.append('package_url', item.packageUrl);
          const json = await postAjax('install_single', fd);
          if (json && json.success) {
            item.status = json.data.message || 'Installed';
            markInstalledLocally(item.itemType, item.slug, Boolean(item.activate), '');
          } else {
            item.status = (json && json.data && json.data.message) || 'Install failed';
          }
          if (elProgressBar) {
            elProgressBar.style.width = Math.round(((i + 1) / queue.length) * 100) + '%';
          }
          renderQueue();
        }
        if (currentResults.length > 0) renderWpOrgResults();
        elInstallBtn.disabled = false;
        showNotice('Finished installing queued packages.', false);
      });

    // Local ZIP Upload sub-tab
    const zipBtn = document.getElementById('bc-zip-upload-btn');
    const zipFilesInput = document.getElementById('bc-zip-files');
    const zipKindEl = document.getElementById('bc-zip-kind');
    const zipOverwriteEl = document.getElementById('bc-zip-overwrite');
    const zipActivateEl = document.getElementById('bc-zip-activate');
    const zipLogEl = document.getElementById('bc-zip-log');

    zipBtn &&
      zipBtn.addEventListener('click', async function () {
        if (!zipFilesInput || !zipFilesInput.files || zipFilesInput.files.length === 0) {
          showNotice('Select at least one .zip file first.', true);
          return;
        }
        zipBtn.disabled = true;
        if (zipLogEl) zipLogEl.textContent = '';
        const files = Array.prototype.slice.call(zipFilesInput.files);
        const kind = zipKindEl ? zipKindEl.value : 'plugin';
        if (kind === 'theme') {
          files.sort(function (a, b) {
            const aChild = /child/i.test(a.name) ? 1 : 0;
            const bChild = /child/i.test(b.name) ? 1 : 0;
            return aChild - bChild;
          });
        }
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const shouldActivate =
            zipActivateEl && zipActivateEl.checked
              ? kind === 'plugin' || i === files.length - 1
              : false;
          const fd = new FormData();
          fd.append('package_zip', f);
          fd.append('package_kind', kind);
          fd.append('overwrite', zipOverwriteEl && zipOverwriteEl.checked ? 'true' : 'false');
          fd.append('activate', shouldActivate ? 'true' : 'false');
          const json = await postAjax('upload_local_zip', fd);
          if (json && json.success && json.data && json.data.slug) {
            markInstalledLocally(kind, json.data.slug, shouldActivate, '');
          }
          const row = document.createElement('div');
          row.className = 'bulkcraft-result-row';
          const text = document.createElement('span');
          text.textContent =
            f.name +
            ' — ' +
            (json && json.success
              ? json.data.message || 'Installed'
              : (json && json.data && json.data.message) || 'Failed');
          row.appendChild(text);
          zipLogEl && zipLogEl.appendChild(row);
        }
        renderQueue();
        if (currentResults.length > 0) renderWpOrgResults();
        zipBtn.disabled = false;
        showNotice('Finished processing local .zip archives.', false);
      });

    // Installed Backups sub-tab switcher + filter
    const pluginsWrap = document.getElementById('bc-backup-plugins-wrap');
    const themesWrap = document.getElementById('bc-backup-themes-wrap');
    const backupSearch = document.getElementById('bc-backup-search');

    document.querySelectorAll('#bc-backup-kind-toggle .bc-seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const view = btn.getAttribute('data-backup-view');
        document.querySelectorAll('#bc-backup-kind-toggle .bc-seg-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        if (pluginsWrap) pluginsWrap.hidden = view !== 'plugins';
        if (themesWrap) themesWrap.hidden = view !== 'themes';
      });
    });

    backupSearch &&
      backupSearch.addEventListener('input', function () {
        const q = (backupSearch.value || '').trim().toLowerCase();
        ['bc-backup-plugins-tbody', 'bc-backup-themes-tbody'].forEach(function (id) {
          const tb = document.getElementById(id);
          if (!tb) return;
          Array.prototype.forEach.call(tb.querySelectorAll('tr'), function (tr) {
            tr.hidden = Boolean(q) && tr.textContent.toLowerCase().indexOf(q) === -1;
          });
        });
      });
  }

  // 3. Debug & Error Log Viewer
  if (screen === 'debug-log') {
    let rawLines = [];
    const output = document.getElementById('bc-debug-output');
    const filterEl = document.getElementById('bc-debug-filter');
    if (output && output.textContent) {
      rawLines = output.textContent.split('\\n');
    }

    function renderFilteredLog() {
      if (!output) return;
      const q = (filterEl && filterEl.value ? filterEl.value : '').trim().toLowerCase();
      const matched = q
        ? rawLines.filter(function (line) { return line.toLowerCase().indexOf(q) !== -1; })
        : rawLines;
      output.textContent = matched.length ? matched.join('\\n') : 'No matching log lines.';
    }

    filterEl && filterEl.addEventListener('input', renderFilteredLog);

    const saveFlagsBtn = document.getElementById('bc-save-debug-flags');
    saveFlagsBtn &&
      saveFlagsBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('op', 'flags');
        ['WP_DEBUG', 'WP_DEBUG_LOG', 'WP_DEBUG_DISPLAY', 'SCRIPT_DEBUG'].forEach(function (k) {
          const el = document.getElementById('bc-flag-' + k);
          fd.append('flags[' + k + ']', el && el.checked ? '1' : '0');
        });
        const json = await postAjax('debug_log', fd);
        if (json && json.success) {
          showNotice('Updated wp-config.php flags (timestamped backup created).', false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Could not update wp-config.php.', true);
        }
      });

    const refreshBtn = document.getElementById('bc-debug-refresh');
    refreshBtn &&
      refreshBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('op', 'read');
        const json = await postAjax('debug_log', fd);
        if (json && json.success && json.data.log) {
          rawLines = Array.isArray(json.data.log.lines) ? json.data.log.lines : [];
          renderFilteredLog();
          showNotice('Refreshed debug.log.', false);
        }
      });

    const clearBtn = document.getElementById('bc-debug-clear');
    clearBtn &&
      clearBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('op', 'clear');
        const json = await postAjax('debug_log', fd);
        if (json && json.success) {
          rawLines = [];
          renderFilteredLog();
          showNotice('Cleared wp-content/debug.log.', false);
        }
      });
  }

  // 4. System Info & WP-Cron Inspector
  if (screen === 'system-info') {
    document.querySelectorAll('.bc-run-cron').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const hook = btn.getAttribute('data-hook');
        if (!hook) return;
        btn.disabled = true;
        const fd = new FormData();
        fd.append('run_hook', hook);
        const json = await postAjax('system_info', fd);
        btn.disabled = false;
        if (json && json.success) {
          showNotice('Executed WP-Cron hook: ' + hook, false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Cron trigger failed.', true);
        }
      });
    });
  }

  // 5. Protected wp-content File Manager
  if (screen === 'file-manager') {
    let currentDir = '';
    let currentFile = '';
    const cwdEl = document.getElementById('bc-fm-cwd');
    const listEl = document.getElementById('bc-fm-list');
    const titleEl = document.getElementById('bc-fm-file-title');
    const editorEl = document.getElementById('bc-fm-editor');
    const upBtn = document.getElementById('bc-fm-up');
    const unlockBtn = document.getElementById('bc-fm-unlock');
    const saveBtn = document.getElementById('bc-fm-save');
    const restoreBtn = document.getElementById('bc-fm-restore');
    const smartFmEditor = initWpSmartCodeEditor(editorEl, 'application/x-httpd-php', true);

    async function loadDir(dir) {
      const fd = new FormData();
      fd.append('op', 'list');
      fd.append('path', dir || '');
      const json = await postAjax('file_manager', fd);
      if (!json || !json.success) {
        showNotice((json && json.data && json.data.message) || 'Could not list folder.', true);
        return;
      }
      currentDir = json.data.currentDir || '';
      if (cwdEl) cwdEl.textContent = currentDir;
      if (!listEl) return;
      listEl.textContent = '';

      (json.data.items || []).forEach(function (item) {
        const tr = document.createElement('tr');
        const tdName = document.createElement('td');
        tdName.textContent = (item.type === 'dir' ? '[Folder] ' : '') + item.name;
        const tdSize = document.createElement('td');
        tdSize.className = 'bulkcraft-mono';
        tdSize.textContent = item.type === 'dir' ? '—' : String(item.size) + ' B';
        const tdAct = document.createElement('td');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'button button-small';
        btn.textContent = item.type === 'dir' ? 'Open' : 'Inspect';
        if (item.type === 'file' && !item.editable) {
          btn.disabled = true;
          btn.textContent = 'Binary';
        } else {
          btn.addEventListener('click', function () {
            if (item.type === 'dir') loadDir(item.path);
            else openFile(item.path);
          });
        }
        tdAct.appendChild(btn);
        tr.append(tdName, tdSize, tdAct);
        listEl.appendChild(tr);
      });
    }

    async function openFile(relPath) {
      const fd = new FormData();
      fd.append('op', 'read');
      fd.append('path', relPath);
      const json = await postAjax('file_manager', fd);
      if (!json || !json.success) {
        showNotice((json && json.data && json.data.message) || 'Could not open file.', true);
        return;
      }
      currentFile = relPath;
      if (titleEl) titleEl.textContent = 'wp-content/' + relPath + ' (Read-Only)';
      if (smartFmEditor) {
        smartFmEditor.setMode(detectCodeMirrorMode(relPath));
        smartFmEditor.setValue(json.data.content || '');
        smartFmEditor.setReadOnly(true);
      }
      if (unlockBtn) unlockBtn.disabled = false;
      if (saveBtn) saveBtn.disabled = true;
      if (restoreBtn) restoreBtn.disabled = !json.data.hasBackup;
    }

    upBtn &&
      upBtn.addEventListener('click', function () {
        if (!currentDir) return;
        const parts = currentDir.split('/').filter(Boolean);
        parts.pop();
        loadDir(parts.join('/'));
      });

    unlockBtn &&
      unlockBtn.addEventListener('click', function () {
        if (!currentFile || !smartFmEditor) return;
        smartFmEditor.setReadOnly(false);
        if (titleEl) titleEl.textContent = 'wp-content/' + currentFile + ' (Editing Unlocked · Ctrl+Space for hints)';
        if (saveBtn) saveBtn.disabled = false;
        showNotice('Editing unlocked. Saving creates a .bulkcraft.bak backup.', false);
      });

    saveBtn &&
      saveBtn.addEventListener('click', async function () {
        if (!currentFile || !smartFmEditor) return;
        const fd = new FormData();
        fd.append('op', 'save');
        fd.append('path', currentFile);
        fd.append('content', smartFmEditor.getValue());
        const json = await postAjax('file_manager', fd);
        if (json && json.success) {
          if (restoreBtn) restoreBtn.disabled = !json.data.hasBackup;
          showNotice('Saved wp-content/' + currentFile + ' with backup.', false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Save failed.', true);
        }
      });

    restoreBtn &&
      restoreBtn.addEventListener('click', async function () {
        if (!currentFile) return;
        const fd = new FormData();
        fd.append('op', 'restore');
        fd.append('path', currentFile);
        const json = await postAjax('file_manager', fd);
        if (json && json.success) {
          if (smartFmEditor) {
            smartFmEditor.setValue(json.data.content || '');
            smartFmEditor.setReadOnly(true);
          }
          if (saveBtn) saveBtn.disabled = true;
          if (restoreBtn) restoreBtn.disabled = true;
          showNotice('Restored wp-content/' + currentFile + ' to original backup.', false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Restore failed.', true);
        }
      });

    loadDir('');
  }

  // 6. Maintenance Mode & Database Viewer
  if (screen === 'maintenance-db') {
    const saveBtn = document.getElementById('bc-maint-save');
    saveBtn &&
      saveBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('op', 'maintenance');
        const en = document.getElementById('bc-maint-enabled');
        const hd = document.getElementById('bc-maint-heading');
        const msg = document.getElementById('bc-maint-message');
        fd.append('enabled', en && en.checked ? 'true' : 'false');
        fd.append('heading', hd ? hd.value : '');
        fd.append('message', msg ? msg.value : '');
        const json = await postAjax('site_utilities', fd);
        if (json && json.success) {
          showNotice(
            json.data.enabled
              ? 'Maintenance mode enabled (administrators bypass automatically).'
              : 'Maintenance mode disabled.',
            false
          );
        }
      });

    document.querySelectorAll('.bc-browse-table').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const tableName = btn.getAttribute('data-table');
        if (!tableName) return;
        const fd = new FormData();
        fd.append('op', 'browse_table');
        fd.append('table', tableName);
        const json = await postAjax('site_utilities', fd);
        const panel = document.getElementById('bc-db-rows-panel');
        const title = document.getElementById('bc-db-rows-title');
        const tbl = document.getElementById('bc-db-rows-table');
        if (!json || !json.success || !panel || !tbl) return;
        panel.hidden = false;
        if (title) title.textContent = 'Table Preview: ' + tableName;
        tbl.textContent = '';
        const rows = json.data.rows || [];
        if (rows.length === 0) {
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.textContent = 'Table contains 0 rows.';
          tr.appendChild(td);
          tbl.appendChild(tr);
          return;
        }
        const cols = Object.keys(rows[0]);
        const thead = document.createElement('thead');
        const headTr = document.createElement('tr');
        cols.forEach(function (c) {
          const th = document.createElement('th');
          th.textContent = c;
          headTr.appendChild(th);
        });
        thead.appendChild(headTr);
        const tbody = document.createElement('tbody');
        rows.forEach(function (r) {
          const tr = document.createElement('tr');
          cols.forEach(function (c) {
            const td = document.createElement('td');
            const val = r[c] === null || r[c] === undefined ? 'NULL' : String(r[c]);
            td.textContent = val.length > 90 ? val.slice(0, 90) + '…' : val;
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        tbl.append(thead, tbody);
      });
    });
  }

  // 7. Disable Comments & Spam Hardening
  if (screen === 'disable-comments') {
    const saveBtn = document.getElementById('bc-dc-save-btn');
    saveBtn &&
      saveBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('op', 'save_settings');
        const selectedMode = document.querySelector('input[name="bc_dc_mode"]:checked');
        fd.append('mode', selectedMode ? selectedMode.value : 'everywhere');
        document.querySelectorAll('.bc-dc-pt:checked').forEach(function (cb) {
          fd.append('post_types[]', cb.value);
        });
        const rest = document.getElementById('bc-dc-rest');
        const ui = document.getElementById('bc-dc-ui');
        const feeds = document.getElementById('bc-dc-feeds');
        const avatars = document.getElementById('bc-dc-avatars');
        fd.append('block_rest_xmlrpc', rest && rest.checked ? '1' : '0');
        fd.append('hide_ui', ui && ui.checked ? '1' : '0');
        fd.append('disable_feeds', feeds && feeds.checked ? '1' : '0');
        fd.append('remove_avatars', avatars && avatars.checked ? '1' : '0');
        const json = await postAjax('delete_comments', fd);
        if (json && json.success) {
          showNotice('Saved Disable Comments rules.', false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Could not save settings.', true);
        }
      });

    let armed = false;
    const delBtn = document.getElementById('bc-dc-delete-btn');
    delBtn &&
      delBtn.addEventListener('click', async function () {
        const scopeEl = document.getElementById('bc-dc-delete-scope');
        const scope = scopeEl ? scopeEl.value : 'spam';
        if (!armed) {
          armed = true;
          delBtn.textContent = 'Click Again to Permanently Delete';
          showNotice('Confirm permanent deletion for "' + scope + '" by clicking Delete again.', true);
          return;
        }
        armed = false;
        delBtn.textContent = 'Delete Selected';
        const fd = new FormData();
        fd.append('op', 'delete');
        fd.append('scope', scope);
        const json = await postAjax('delete_comments', fd);
        if (json && json.success) {
          showNotice('Deleted ' + json.data.deleted + ' comment(s) and cleaned commentmeta.', false);
          window.setTimeout(function () { window.location.reload(); }, 900);
        } else {
          showNotice((json && json.data && json.data.message) || 'Deletion failed.', true);
        }
      });
  }

  // 8. Redesigned File-Based Code Snippets Manager (Keep Open After Save + Visual AND/OR Builder)
  if (screen === 'code-snippets') {
    let manifest = [];
    try {
      const seedEl = document.getElementById('bc-snip-manifest-data');
      if (seedEl && seedEl.textContent) {
        const parsed = JSON.parse(seedEl.textContent);
        if (Array.isArray(parsed)) manifest = parsed;
      }
    } catch (e) {
      manifest = [];
    }

    let activeSlug = '';
    let originalSlug = '';
    let isDirty = false;
    let conditionGroups = [];

    const shellEl = document.getElementById('bc-snip-shell');
    const sidebarListEl = document.getElementById('bc-snip-sidebar-list');
    const totalCountEl = document.getElementById('bc-snip-total-count');
    const searchEl = document.getElementById('bc-snip-search');
    const filterGroupEl = document.getElementById('bc-snip-filter-group');
    const filterTypeEl = document.getElementById('bc-snip-filter-type');
    const titleEl = document.getElementById('bc-snip-title');
    const slugEl = document.getElementById('bc-snip-slug');
    const groupEl = document.getElementById('bc-snip-group');
    const tagsEl = document.getElementById('bc-snip-tags');
    const prioEl = document.getElementById('bc-snip-priority');
    const typeEl = document.getElementById('bc-snip-type');
    const locEl = document.getElementById('bc-snip-location');
    const activeEl = document.getElementById('bc-snip-active');
    const activeLabelEl = document.getElementById('bc-snip-active-label');
    const dirtyStatusEl = document.getElementById('bc-snip-dirty-status');
    const filePathEl = document.getElementById('bc-snip-file-path');
    const scRow = document.getElementById('bc-snip-shortcode-row');
    const scNameEl = document.getElementById('bc-snip-shortcode-name');
    const scParamsEl = document.getElementById('bc-snip-shortcode-params');
    const scPreviewEl = document.getElementById('bc-snip-shortcode-preview');
    const schedStartEl = document.getElementById('bc-snip-schedule-start');
    const schedEndEl = document.getElementById('bc-snip-schedule-end');
    const condRawEl = document.getElementById('bc-snip-conditions');
    const condContainerEl = document.getElementById('bc-cond-groups-container');
    const codeEl = document.getElementById('bc-snip-code');
    const saveBtn = document.getElementById('bc-snip-save-btn');
    const deleteCurrentBtn = document.getElementById('bc-snip-delete-current');
    const expandBtn = document.getElementById('bc-snip-expand-btn');

    function setDirty(next) {
      isDirty = Boolean(next);
      if (dirtyStatusEl) {
        dirtyStatusEl.textContent = isDirty ? 'Unsaved changes' : 'Saved';
        dirtyStatusEl.classList.toggle('is-dirty', isDirty);
      }
    }

    function updateFilePathPreview() {
      const slugVal = ((slugEl && slugEl.value) || activeSlug || 'new-snippet')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-');
      if (filePathEl) {
        filePathEl.textContent = 'wp-content/bulkcraft-snippets/' + (slugVal || 'new-snippet') + '.php';
      }
      if (scPreviewEl) {
        const customTag = (scNameEl && scNameEl.value ? scNameEl.value : '').trim();
        scPreviewEl.textContent = customTag
          ? '[' + customTag + ']'
          : '[bulkcraft_snippet slug="' + (slugVal || 'new-snippet') + '"]';
      }
    }

    function syncShortcodeVisibility() {
      if (scRow && locEl) {
        scRow.hidden = locEl.value !== 'shortcode';
      }
      updateFilePathPreview();
    }

    function parseShortcodeParamsText(raw) {
      return String(raw || '')
        .split(',')
        .map(function (pair) { return pair.trim(); })
        .filter(Boolean)
        .map(function (pair) {
          const idx = pair.indexOf('=');
          if (idx === -1) return { name: pair, defaultValue: '' };
          return { name: pair.slice(0, idx).trim(), defaultValue: pair.slice(idx + 1).trim() };
        });
    }

    function syncRawConditionsJson() {
      if (condRawEl) {
        condRawEl.value = conditionGroups.length > 0 ? JSON.stringify(conditionGroups, null, 2) : '';
      }
    }

    const COND_FIELDS = [
      { value: 'page_type', label: 'Page Type' },
      { value: 'url_path', label: 'URL Path' },
      { value: 'user_role', label: 'User Role' },
      { value: 'login_status', label: 'Login Status' },
      { value: 'post_type', label: 'Post Type' },
      { value: 'device', label: 'Device' },
    ];
    const COND_OPS = [
      { value: 'is', label: 'is' },
      { value: 'is_not', label: 'is not' },
      { value: 'contains', label: 'contains' },
      { value: 'not_contains', label: 'does not contain' },
    ];

    function renderConditionBuilder() {
      if (!condContainerEl) return;
      condContainerEl.textContent = '';
      if (conditionGroups.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'description';
        empty.textContent = 'No conditional rules configured — snippet runs everywhere matching its Run Location.';
        condContainerEl.appendChild(empty);
        syncRawConditionsJson();
        return;
      }

      conditionGroups.forEach(function (group, gIdx) {
        if (gIdx > 0) {
          const orDiv = document.createElement('div');
          orDiv.className = 'bc-cond-or-divider';
          orDiv.textContent = 'OR';
          condContainerEl.appendChild(orDiv);
        }
        const card = document.createElement('div');
        card.className = 'bc-cond-group';

        const head = document.createElement('div');
        head.className = 'bc-cond-group-head';
        const label = document.createElement('strong');
        label.textContent = 'Rule Group ' + (gIdx + 1) + ' (All rules must match — AND)';
        const actions = document.createElement('div');
        actions.className = 'bulkcraft-actions';

        const addRuleBtn = document.createElement('button');
        addRuleBtn.type = 'button';
        addRuleBtn.className = 'button button-small';
        addRuleBtn.textContent = '+ Add AND Rule';
        addRuleBtn.addEventListener('click', function () {
          group.rules.push({ field: 'login_status', operator: 'is', value: 'logged_out' });
          setDirty(true);
          renderConditionBuilder();
        });

        const delGroupBtn = document.createElement('button');
        delGroupBtn.type = 'button';
        delGroupBtn.className = 'button button-link-delete';
        delGroupBtn.textContent = 'Remove Group';
        delGroupBtn.addEventListener('click', function () {
          conditionGroups.splice(gIdx, 1);
          setDirty(true);
          renderConditionBuilder();
        });

        actions.append(addRuleBtn, delGroupBtn);
        head.append(label, actions);
        card.appendChild(head);

        (group.rules || []).forEach(function (rule, rIdx) {
          const row = document.createElement('div');
          row.className = 'bc-cond-rule-row';

          const selField = document.createElement('select');
          COND_FIELDS.forEach(function (f) {
            const opt = document.createElement('option');
            opt.value = f.value;
            opt.textContent = f.label;
            opt.selected = rule.field === f.value;
            selField.appendChild(opt);
          });
          selField.addEventListener('change', function () {
            rule.field = selField.value;
            setDirty(true);
            syncRawConditionsJson();
          });

          const selOp = document.createElement('select');
          COND_OPS.forEach(function (o) {
            const opt = document.createElement('option');
            opt.value = o.value;
            opt.textContent = o.label;
            opt.selected = rule.operator === o.value;
            selOp.appendChild(opt);
          });
          selOp.addEventListener('change', function () {
            rule.operator = selOp.value;
            setDirty(true);
            syncRawConditionsJson();
          });

          const valInput = document.createElement('input');
          valInput.type = 'text';
          valInput.value = rule.value || '';
          valInput.placeholder = 'e.g. logged_out, /checkout, single, mobile';
          valInput.addEventListener('input', function () {
            rule.value = valInput.value;
            setDirty(true);
            syncRawConditionsJson();
          });

          const rmRuleBtn = document.createElement('button');
          rmRuleBtn.type = 'button';
          rmRuleBtn.className = 'button button-small';
          rmRuleBtn.textContent = '×';
          rmRuleBtn.addEventListener('click', function () {
            group.rules.splice(rIdx, 1);
            if (group.rules.length === 0) conditionGroups.splice(gIdx, 1);
            setDirty(true);
            renderConditionBuilder();
          });

          row.append(selField, selOp, valInput, rmRuleBtn);
          card.appendChild(row);
        });

        condContainerEl.appendChild(card);
      });
      syncRawConditionsJson();
    }

    const addGroupBtn = document.getElementById('bc-cond-add-group');
    addGroupBtn &&
      addGroupBtn.addEventListener('click', function () {
        conditionGroups.push({
          id: 'g' + (conditionGroups.length + 1),
          rules: [{ field: 'login_status', operator: 'is', value: 'logged_out' }],
        });
        setDirty(true);
        renderConditionBuilder();
      });

    condRawEl &&
      condRawEl.addEventListener('change', function () {
        const raw = (condRawEl.value || '').trim();
        if (!raw) {
          conditionGroups = [];
          renderConditionBuilder();
          setDirty(true);
          return;
        }
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            conditionGroups = parsed;
            renderConditionBuilder();
            setDirty(true);
          }
        } catch (e) {
          showNotice('Invalid JSON in raw conditions field.', true);
        }
      });

    function loadIntoEditor(s) {
      activeSlug = s.slug || '';
      originalSlug = s.slug || '';
      if (titleEl) titleEl.value = s.title || '';
      if (slugEl) slugEl.value = s.slug || '';
      if (groupEl) groupEl.value = s.group || 'General';
      if (tagsEl) tagsEl.value = Array.isArray(s.tags) ? s.tags.join(', ') : '';
      if (prioEl) prioEl.value = String(s.priority || 10);
      if (typeEl) typeEl.value = s.type || 'php';
      if (locEl) locEl.value = s.location || 'everywhere';
      if (scNameEl) scNameEl.value = s.shortcodeName || '';
      if (scParamsEl) {
        scParamsEl.value = Array.isArray(s.shortcodeParams)
          ? s.shortcodeParams.map(function (p) { return (p.name || p.key || '') + '=' + (p.defaultValue || ''); }).join(', ')
          : '';
      }
      if (schedStartEl) schedStartEl.value = s.scheduleStart || '';
      if (schedEndEl) schedEndEl.value = s.scheduleEnd || '';
      if (activeEl) activeEl.checked = Boolean(s.active);
      if (activeLabelEl) activeLabelEl.textContent = s.active ? 'Active' : 'Draft';
      conditionGroups = Array.isArray(s.conditionGroups) ? JSON.parse(JSON.stringify(s.conditionGroups)) : [];
      renderConditionBuilder();
      syncShortcodeVisibility();
      if (smartSnipEditor) {
        smartSnipEditor.setMode(detectCodeMirrorMode(s.type || 'php'));
        smartSnipEditor.setValue(s.code || '');
      }
      if (deleteCurrentBtn) deleteCurrentBtn.disabled = !activeSlug;
      setDirty(false);
      renderSidebarList();
    }

    function startNewSnippet() {
      loadIntoEditor({
        title: '',
        slug: '',
        group: 'General',
        tags: [],
        priority: 10,
        type: 'php',
        location: 'everywhere',
        shortcodeName: '',
        shortcodeParams: [],
        scheduleStart: '',
        scheduleEnd: '',
        conditionGroups: [],
        active: true,
        code: '<?php\\n// Write your flat-file WordPress snippet here\\n',
      });
      if (titleEl) titleEl.focus();
    }

    async function openSnippetBySlug(slug) {
      if (!slug) return;
      const fd = new FormData();
      fd.append('op', 'read');
      fd.append('snippet_slug', slug);
      const json = await postAjax('code_snippets', fd);
      if (!json || !json.success || !json.data) {
        showNotice((json && json.data && json.data.message) || 'Could not load snippet.', true);
        return;
      }
      loadIntoEditor(json.data);
    }

    function renderSidebarList() {
      if (!sidebarListEl) return;
      if (totalCountEl) totalCountEl.textContent = String(manifest.length);
      const q = (searchEl && searchEl.value ? searchEl.value : '').trim().toLowerCase();
      const grp = filterGroupEl ? filterGroupEl.value : 'all';
      const tp = filterTypeEl ? filterTypeEl.value : 'all';

      const filtered = manifest.filter(function (sn) {
        if (grp !== 'all' && (sn.group || 'General') !== grp) return false;
        if (tp !== 'all' && (sn.type || 'php') !== tp) return false;
        if (q) {
          const hay = [sn.title || '', sn.slug || '', sn.group || '', (sn.tags || []).join(' ')].join(' ').toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      sidebarListEl.textContent = '';
      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'bc-snip-empty';
        empty.textContent = manifest.length === 0 ? 'No snippets yet. Click + New to create one.' : 'No snippets match your filter.';
        sidebarListEl.appendChild(empty);
        return;
      }

      filtered.forEach(function (sn) {
        const item = document.createElement('div');
        item.className = 'bc-snip-row' + (sn.slug === activeSlug ? ' is-selected' : '');

        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = 'bc-snip-row-btn';
        mainBtn.addEventListener('click', function () {
          openSnippetBySlug(sn.slug);
        });

        const t = document.createElement('div');
        t.className = 'bc-snip-row-title';
        t.textContent = sn.title || sn.slug;

        const meta = document.createElement('div');
        meta.className = 'bc-snip-row-meta';
        meta.textContent = String(sn.type || 'php').toUpperCase() + ' · ' + (sn.location || 'everywhere') + ' · #' + String(sn.priority || 10);

        mainBtn.append(t, meta);

        const swWrap = document.createElement('label');
        swWrap.className = 'bc-switch bc-switch-sm';
        swWrap.title = sn.active ? 'Active — click to pause' : 'Draft — click to activate';
        const swInput = document.createElement('input');
        swInput.type = 'checkbox';
        swInput.checked = Boolean(sn.active);
        swInput.addEventListener('change', async function (ev) {
          ev.stopPropagation();
          const nextActive = swInput.checked;
          const fd = new FormData();
          fd.append('op', 'toggle_active');
          fd.append('snippet_slug', sn.slug);
          fd.append('active', nextActive ? '1' : '0');
          const json = await postAjax('code_snippets', fd);
          if (json && json.success) {
            if (Array.isArray(json.data.manifest)) manifest = json.data.manifest;
            else sn.active = nextActive;
            if (sn.slug === activeSlug && activeEl) {
              activeEl.checked = nextActive;
              if (activeLabelEl) activeLabelEl.textContent = nextActive ? 'Active' : 'Draft';
            }
            renderSidebarList();
            showNotice(sn.slug + '.php is now ' + (nextActive ? 'Active' : 'Draft') + '.', false);
          } else {
            swInput.checked = !nextActive;
            showNotice((json && json.data && json.data.message) || 'Could not update snippet status.', true);
          }
        });
        const swTrack = document.createElement('span');
        swTrack.className = 'bc-switch-track';
        swWrap.append(swInput, swTrack);

        item.append(mainBtn, swWrap);
        sidebarListEl.appendChild(item);
      });
    }

    async function saveCurrentSnippet() {
      const payload = {
        originalSlug: originalSlug,
        title: (titleEl && titleEl.value) || '',
        slug: (slugEl && slugEl.value) || '',
        group: (groupEl && groupEl.value) || 'General',
        tags: (tagsEl && tagsEl.value) || '',
        priority: Number((prioEl && prioEl.value) || 10),
        type: (typeEl && typeEl.value) || 'php',
        location: (locEl && locEl.value) || 'everywhere',
        shortcodeName: (scNameEl && scNameEl.value) || '',
        shortcodeParams: parseShortcodeParamsText((scParamsEl && scParamsEl.value) || ''),
        scheduleStart: (schedStartEl && schedStartEl.value) || '',
        scheduleEnd: (schedEndEl && schedEndEl.value) || '',
        conditionGroups: conditionGroups,
        active: Boolean(activeEl && activeEl.checked),
        code: smartSnipEditor ? smartSnipEditor.getValue() : (codeEl ? codeEl.value : ''),
      };
      if (saveBtn) saveBtn.disabled = true;
      const fd = new FormData();
      fd.append('op', 'save');
      fd.append('snippet', JSON.stringify(payload));
      const json = await postAjax('code_snippets', fd);
      if (saveBtn) saveBtn.disabled = false;
      if (json && json.success) {
        activeSlug = json.data.slug;
        originalSlug = json.data.slug;
        if (slugEl) slugEl.value = json.data.slug;
        if (titleEl && !titleEl.value.trim() && json.data.snippet && json.data.snippet.title) {
          titleEl.value = json.data.snippet.title;
        }
        if (Array.isArray(json.data.manifest)) {
          manifest = json.data.manifest;
        }
        if (deleteCurrentBtn) deleteCurrentBtn.disabled = false;
        updateFilePathPreview();
        setDirty(false);
        renderSidebarList();
        showNotice('Saved ' + json.data.slug + '.php — snippet kept open.', false);
      } else {
        showNotice((json && json.data && json.data.message) || 'Could not save snippet.', true);
      }
    }

    const smartSnipEditor = initWpSmartCodeEditor(
      codeEl,
      detectCodeMirrorMode(typeEl ? typeEl.value : 'php'),
      false,
      saveCurrentSnippet,
      function () { setDirty(true); }
    );

    [titleEl, slugEl, groupEl, tagsEl, prioEl, typeEl, locEl, scNameEl, scParamsEl, schedStartEl, schedEndEl, activeEl].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', function () {
        setDirty(true);
        updateFilePathPreview();
      });
      el.addEventListener('change', function () {
        setDirty(true);
        if (el === typeEl && smartSnipEditor) {
          smartSnipEditor.setMode(detectCodeMirrorMode(typeEl.value));
        }
        if (el === activeEl && activeLabelEl) {
          activeLabelEl.textContent = activeEl.checked ? 'Active' : 'Draft';
        }
        syncShortcodeVisibility();
      });
    });

    window.addEventListener('bc-tab-changed', function (ev) {
      if (ev.detail && ev.detail.group === 'snip' && ev.detail.tab === 'code' && smartSnipEditor) {
        window.setTimeout(function () { smartSnipEditor.refresh(); }, 20);
      }
    });

    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        saveCurrentSnippet();
      }
    });

    saveBtn && saveBtn.addEventListener('click', saveCurrentSnippet);
    const newBtn = document.getElementById('bc-snip-new-btn');
    const newHeaderBtn = document.getElementById('bc-snip-new-header-btn');
    newBtn && newBtn.addEventListener('click', startNewSnippet);
    newHeaderBtn && newHeaderBtn.addEventListener('click', startNewSnippet);

    searchEl && searchEl.addEventListener('input', renderSidebarList);
    filterGroupEl && filterGroupEl.addEventListener('change', renderSidebarList);
    filterTypeEl && filterTypeEl.addEventListener('change', renderSidebarList);

    expandBtn &&
      expandBtn.addEventListener('click', function () {
        if (!shellEl) return;
        const expanded = shellEl.classList.toggle('is-expanded');
        expandBtn.textContent = expanded ? 'Show Sidebar' : 'Expand';
        if (smartSnipEditor) window.setTimeout(function () { smartSnipEditor.refresh(); }, 30);
      });

    deleteCurrentBtn &&
      deleteCurrentBtn.addEventListener('click', async function () {
        if (!activeSlug) return;
        const target = activeSlug;
        const fd = new FormData();
        fd.append('op', 'delete');
        fd.append('snippet_slug', target);
        const json = await postAjax('code_snippets', fd);
        if (json && json.success) {
          manifest = Array.isArray(json.data.manifest)
            ? json.data.manifest
            : manifest.filter(function (s) { return s.slug !== target; });
          showNotice('Deleted ' + target + '.php.', false);
          if (manifest.length > 0) {
            openSnippetBySlug(manifest[0].slug);
          } else {
            startNewSnippet();
          }
        } else {
          showNotice((json && json.data && json.data.message) || 'Delete failed.', true);
        }
      });

    const standaloneBtn = document.getElementById('bc-snip-standalone-btn');
    standaloneBtn &&
      standaloneBtn.addEventListener('click', async function () {
        const currentlyOn = standaloneBtn.getAttribute('data-enabled') === '1';
        const nextOn = !currentlyOn;
        const fd = new FormData();
        fd.append('op', 'toggle_standalone');
        fd.append('enabled', nextOn ? '1' : '0');
        const json = await postAjax('code_snippets', fd);
        if (json && json.success) {
          standaloneBtn.setAttribute('data-enabled', nextOn ? '1' : '0');
          standaloneBtn.textContent = nextOn ? 'Disable Standalone' : 'Enable Standalone';
          const st = document.getElementById('bc-standalone-state');
          if (st) st.textContent = nextOn ? 'Enabled (wp-content/mu-plugins/)' : 'Disabled';
          showNotice(
            nextOn
              ? 'Enabled Standalone MU-Plugin runner at ' + json.data.path
              : 'Removed Standalone MU-Plugin runner.',
            false
          );
        } else {
          showNotice((json && json.data && json.data.message) || 'Could not update Standalone Mode.', true);
        }
      });

    async function handleExportLibrary() {
      const fd = new FormData();
      fd.append('op', 'export_json');
      const json = await postAjax('code_snippets', fd);
      if (json && json.success) {
        const blob = new Blob([JSON.stringify(json.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bulkcraft-snippets-library.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showNotice('Exported snippets library JSON.', false);
      }
    }

    const exportBtn = document.getElementById('bc-snip-export-btn');
    const exportBtn2 = document.getElementById('bc-snip-export-btn-2');
    exportBtn && exportBtn.addEventListener('click', handleExportLibrary);
    exportBtn2 && exportBtn2.addEventListener('click', handleExportLibrary);

    const importRun = document.getElementById('bc-snip-import-run');
    importRun &&
      importRun.addEventListener('click', async function () {
        const raw = (document.getElementById('bc-snip-import-json') || {}).value || '';
        const fd = new FormData();
        fd.append('op', 'import_json');
        fd.append('library_json', raw);
        const json = await postAjax('code_snippets', fd);
        if (json && json.success) {
          if (Array.isArray(json.data.manifest)) {
            manifest = json.data.manifest;
            renderSidebarList();
          }
          showNotice('Imported ' + json.data.imported + ' snippet(s) into library.', false);
        } else {
          showNotice((json && json.data && json.data.message) || 'Import failed.', true);
        }
      });

    const clearLogBtn = document.getElementById('bc-snip-clear-log');
    clearLogBtn &&
      clearLogBtn.addEventListener('click', async function () {
        const fd = new FormData();
        fd.append('op', 'clear_error_log');
        const json = await postAjax('code_snippets', fd);
        if (json && json.success) {
          const tbody = document.getElementById('bc-snip-error-log');
          if (tbody) {
            tbody.textContent = '';
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 3;
            td.textContent = 'No fatal snippet errors recorded.';
            tr.appendChild(td);
            tbody.appendChild(tr);
          }
          showNotice('Cleared fatal-error log.', false);
        }
      });

    renderSidebarList();
    if (manifest.length > 0) {
      openSnippetBySlug(manifest[0].slug);
    } else {
      startNewSnippet();
    }
  }
})();
`;
}

export function buildWpAdminCss(): string {
  return `.bulkcraft-wrap {
  max-width: none;
  width: calc(100% - 16px);
  box-sizing: border-box;
  margin: 12px 16px 24px 0;
}

.bulkcraft-wrap *,
.bulkcraft-wrap *::before,
.bulkcraft-wrap *::after {
  box-sizing: border-box;
}

.bc-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid #dcdcde;
}

.bc-header-main h1 {
  margin: 0;
  padding: 0;
  font-size: 20px;
  line-height: 1.25;
  font-weight: 600;
  color: #1d2327;
}

.bc-header-desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: #50575e;
}

.bc-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bc-toast {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 99999;
  max-width: 440px;
  padding: 10px 16px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  background: #0f172a;
  color: #f8fafc;
  border: 1px solid #334155;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.25);
}

.bc-toast.is-success {
  border-color: #10b981;
}

.bc-toast.is-error {
  background: #7f1d1d;
  border-color: #ef4444;
  color: #fef2f2;
}

.bc-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  border-bottom: 1px solid #dcdcde;
  margin-bottom: 14px;
  overflow-x: auto;
}

.bc-tab {
  appearance: none;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #50575e;
  cursor: pointer;
  white-space: nowrap;
}

.bc-tab:hover {
  color: #1d2327;
}

.bc-tab.is-active {
  color: #2271b1;
  border-bottom-color: #2271b1;
}

.bc-segmented {
  display: inline-flex;
  border: 1px solid #c3c4c7;
  border-radius: 4px;
  overflow: hidden;
  background: #f6f7f7;
}

.bc-seg-btn {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 600;
  color: #50575e;
  cursor: pointer;
  white-space: nowrap;
}

.bc-seg-btn.is-active {
  background: #2271b1;
  color: #ffffff;
}

.bc-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.bc-split-sidebar {
  display: grid;
  grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

@media (max-width: 1024px) {
  .bc-grid-2,
  .bc-split-sidebar {
    grid-template-columns: minmax(0, 1fr);
  }
}

.bulkcraft-panel {
  background: #ffffff;
  border: 1px solid #dcdcde;
  border-radius: 4px;
  padding: 16px;
}

.bulkcraft-panel h2 {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: #1d2327;
}

.bc-subpanel {
  background: #f8fafc;
  border: 1px solid #dcdcde;
  border-radius: 4px;
  padding: 14px;
}

.bc-subpanel h3,
.bc-subpanel h4 {
  margin: 0 0 6px;
  font-size: 14px;
}

.bulkcraft-module-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 12px;
  margin-top: 10px;
}

.bulkcraft-module-card {
  border: 1px solid #dcdcde;
  border-radius: 4px;
  background: #f9fafb;
  padding: 12px 14px;
}

.bulkcraft-module-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

/* Modern CSS Toggle Switch */
.bc-switch-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
}

.bc-switch {
  position: relative;
  display: inline-block;
  width: 34px;
  height: 19px;
  flex-shrink: 0;
}

.bc-switch.bc-switch-sm {
  width: 30px;
  height: 17px;
}

.bc-switch input {
  opacity: 0;
  width: 0;
  height: 0;
  position: absolute;
}

.bc-switch-track {
  position: absolute;
  inset: 0;
  background: #c3c4c7;
  border-radius: 999px;
  transition: background 140ms ease;
}

.bc-switch-track::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 140ms ease;
}

.bc-switch.bc-switch-sm .bc-switch-track::after {
  width: 13px;
  height: 13px;
}

.bc-switch input:checked + .bc-switch-track {
  background: #2271b1;
}

.bc-switch input:checked + .bc-switch-track::after {
  transform: translateX(15px);
}

.bc-switch.bc-switch-sm input:checked + .bc-switch-track::after {
  transform: translateX(13px);
}

.bc-toggle-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bc-toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  background: #f8fafc;
  cursor: pointer;
}

.bc-toggle-row small {
  display: block;
  color: #64748b;
  font-size: 11.5px;
}

.bulkcraft-field {
  margin-bottom: 10px;
}

.bulkcraft-field label {
  display: block;
  font-weight: 600;
  font-size: 12.5px;
  margin-bottom: 4px;
}

.bc-input-full {
  width: 100%;
}

.bulkcraft-field textarea,
.bulkcraft-code-editor {
  width: 100%;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.bulkcraft-log-box {
  background: #0f172a;
  color: #e2e8f0;
  padding: 12px;
  max-height: 460px;
  overflow: auto;
  border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  margin: 0;
}

.bulkcraft-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}

.bc-path-bar {
  margin: 0 0 8px;
  padding: 6px 8px;
  background: #f6f7f7;
  border: 1px solid #dcdcde;
  border-radius: 4px;
  font-size: 12px;
}

.bulkcraft-inline-form {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.bulkcraft-inline-form input[type="text"],
.bulkcraft-inline-form input[type="search"] {
  flex: 1;
  min-width: 180px;
}

.bc-results-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 0;
  border-top: 1px solid #dcdcde;
}

.bc-results-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.bulkcraft-results {
  max-height: 280px;
  overflow-y: auto;
  border-top: 1px solid #dcdcde;
}

.bulkcraft-result-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f1;
}

.bc-result-left {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.bc-result-check {
  margin-top: 3px !important;
  flex-shrink: 0;
}

.bc-result-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.bc-site-state {
  display: inline-flex;
  align-items: center;
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  margin-left: 6px;
  white-space: nowrap;
}

.bc-site-state.is-active {
  color: #15803d;
}

.bc-site-state.is-installed {
  color: #b45309;
}

.bulkcraft-table-scroll {
  max-height: 460px;
  overflow: auto;
  border: 1px solid #dcdcde;
  border-radius: 4px;
}

.bc-compact-table {
  border: 0 !important;
}

.bc-compact-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #f6f7f7;
  padding: 8px 10px;
  font-size: 12px;
}

.bc-compact-table tbody td {
  padding: 7px 10px;
  vertical-align: middle;
  font-size: 12.5px;
}

.bulkcraft-queue-panel {
  margin-top: 14px;
}

.bulkcraft-queue-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}

.bulkcraft-queue-header h2 {
  margin: 0;
}

.bulkcraft-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.bulkcraft-progress {
  height: 5px;
  background: #f0f0f1;
  margin-bottom: 10px;
  overflow: hidden;
  border-radius: 2px;
}

#bulkcraft-progress-bar {
  height: 100%;
  width: 0;
  background: #2271b1;
  transition: width 180ms ease;
}

/* Code Snippets Split Shell (Compact Sidebar + Wide Editor) */
.bc-snip-shell {
  display: grid;
  grid-template-columns: 296px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.bc-snip-shell.is-expanded {
  grid-template-columns: minmax(0, 1fr);
}

.bc-snip-shell.is-expanded .bc-snip-sidebar {
  display: none;
}

@media (max-width: 1024px) {
  .bc-snip-shell {
    grid-template-columns: minmax(0, 1fr);
  }
}

.bc-snip-sidebar {
  background: #ffffff;
  border: 1px solid #dcdcde;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 155px);
}

.bc-snip-sidebar-head {
  padding: 12px;
  border-bottom: 1px solid #dcdcde;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bc-snip-sidebar-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.bc-snip-filters-row {
  display: grid;
  grid-template-columns: 1fr 94px;
  gap: 6px;
}

.bc-snip-filters-row select {
  width: 100%;
  min-width: 0;
}

.bc-snip-list {
  overflow-y: auto;
  flex: 1;
}

.bc-snip-empty {
  padding: 20px 14px;
  font-size: 12.5px;
  color: #646970;
  text-align: center;
}

.bc-snip-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid #f0f0f1;
  transition: background 120ms ease;
}

.bc-snip-row:hover {
  background: #f6f7f7;
}

.bc-snip-row.is-selected {
  background: #eff6ff;
}

.bc-snip-row-btn {
  appearance: none;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  flex: 1;
  min-width: 0;
  padding: 0;
}

.bc-snip-row-title {
  font-size: 13px;
  font-weight: 600;
  color: #1d2327;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bc-snip-row-meta {
  font-size: 11px;
  color: #646970;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  margin-top: 2px;
}

.bc-snip-workspace {
  background: #ffffff;
  border: 1px solid #dcdcde;
  border-radius: 4px;
  overflow: hidden;
}

.bc-snip-editor-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid #dcdcde;
  background: #f8fafc;
}

.bc-snip-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 220px;
}

.bc-snip-title-input {
  flex: 1;
  font-size: 14px !important;
  font-weight: 600;
  padding: 5px 10px !important;
}

.bc-dirty-status {
  font-size: 12px;
  font-weight: 500;
  color: #059669;
  white-space: nowrap;
}

.bc-dirty-status.is-dirty {
  color: #b45309;
}

.bc-snip-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bc-snip-workspace .bc-tabs {
  margin-bottom: 0;
  padding: 0 12px;
  background: #ffffff;
}

.bc-meta-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid #e2e8f0;
  background: #ffffff;
}

.bc-meta-cell label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #50575e;
  margin-bottom: 3px;
}

.bc-meta-cell input,
.bc-meta-cell select {
  width: 100%;
  min-width: 0;
}

.bc-shortcode-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.bc-code-inline {
  display: block;
  padding: 5px 8px;
  background: #ffffff;
  border: 1px solid #dcdcde;
  border-radius: 4px;
}

.bc-editor-surface {
  background: #0f172a;
}

.bc-editor-caption {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 12px;
  background: #0b1120;
  border-bottom: 1px solid #1e293b;
  color: #94a3b8;
  font-size: 11.5px;
}

.bc-pane-pad {
  padding: 14px;
}

.bc-section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 10px;
}

.bc-section-head h3 {
  margin: 0;
  font-size: 14px;
}

.bc-cond-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.bc-cond-group {
  border: 1px solid #dcdcde;
  border-radius: 4px;
  padding: 10px 12px;
  background: #f8fafc;
}

.bc-cond-group-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12.5px;
}

.bc-cond-rule-row {
  display: grid;
  grid-template-columns: 150px 135px minmax(0, 1fr) 32px;
  gap: 6px;
  margin-bottom: 6px;
}

.bc-cond-or-divider {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding-left: 4px;
}

.bc-schedule-box {
  border-top: 1px solid #e2e8f0;
  padding-top: 12px;
  margin-top: 12px;
}

.bc-raw-json-details {
  margin-top: 12px;
  font-size: 12px;
}

.bc-raw-json-details summary {
  cursor: pointer;
  color: #2271b1;
  font-weight: 500;
  margin-bottom: 6px;
}

.bc-copy-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding: 6px 8px;
  background: #ffffff;
  border: 1px solid #dcdcde;
  border-radius: 4px;
}

.bc-copy-row code {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
}

/* Dark Slate CodeMirror 5 Theme (WordPress Core Code Editor) */
.bc-cm-dark-editor.CodeMirror,
.bc-cm-dark .CodeMirror {
  background: #0f172a;
  color: #e2e8f0;
  border: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
  min-height: 360px;
  height: calc(100vh - 340px);
}

.bc-cm-dark-editor .CodeMirror-gutters,
.bc-cm-dark .CodeMirror-gutters {
  background: #0b1120;
  border-right: 1px solid #1e293b;
}

.bc-cm-dark-editor .CodeMirror-linenumber,
.bc-cm-dark .CodeMirror-linenumber {
  color: #64748b;
}

.bc-cm-dark-editor .CodeMirror-cursor,
.bc-cm-dark .CodeMirror-cursor {
  border-left: 2px solid #38bdf8;
}

.bc-cm-dark-editor .CodeMirror-activeline-background,
.bc-cm-dark .CodeMirror-activeline-background {
  background: rgba(30, 41, 59, 0.7);
}

.bc-cm-dark-editor .CodeMirror-selected,
.bc-cm-dark .CodeMirror-selected {
  background: rgba(56, 189, 248, 0.24) !important;
}

.bc-cm-dark-editor .cm-keyword { color: #c084fc; }
.bc-cm-dark-editor .cm-def,
.bc-cm-dark-editor .cm-variable-2 { color: #38bdf8; }
.bc-cm-dark-editor .cm-variable { color: #e2e8f0; }
.bc-cm-dark-editor .cm-property,
.bc-cm-dark-editor .cm-attribute { color: #7dd3fc; }
.bc-cm-dark-editor .cm-string,
.bc-cm-dark-editor .cm-string-2 { color: #34d399; }
.bc-cm-dark-editor .cm-number,
.bc-cm-dark-editor .cm-atom { color: #fbbf24; }
.bc-cm-dark-editor .cm-tag,
.bc-cm-dark-editor .cm-qualifier { color: #f472b6; }
.bc-cm-dark-editor .cm-comment { color: #64748b; font-style: italic; }
.bc-cm-dark-editor .cm-meta { color: #f59e0b; }

.CodeMirror-hints {
  background: #1e293b;
  border: 1px solid #334155;
  color: #f1f5f9;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.CodeMirror-hint {
  color: #e2e8f0;
  padding: 3px 8px;
}

li.CodeMirror-hint-active {
  background: #2271b1;
  color: #ffffff;
}
`;
}

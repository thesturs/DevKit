import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  INITIAL_CODE_SNIPPETS,
  INITIAL_ERROR_LOG_ENTRIES,
  SNIPPET_GROUPS,
  compileSnippetToFlatPhpFile,
  compileStandaloneMuPluginPhp,
  evaluateSnippetConditions,
  exportSnippetsToJson,
  getEffectiveConditionGroups,
  parseImportedSnippetsJson,
  sanitizeShortcodeTag,
  sanitizeSnippetSlug,
  validateSnippetCode,
  type CodeSnippetRecord,
  type ShortcodeParamSpec,
  type SnippetCodeType,
  type SnippetConditionField,
  type SnippetConditionGroup,
  type SnippetConditionRule,
  type SnippetErrorLogEntry,
  type SnippetRunLocation,
  type SnippetSimulationContext,
} from '../../utils/codeSnippetEngine';
import { downloadSingleTextFile } from '../../utils/editorSafeguards';
import { SmartCodeEditor } from '../SmartCodeEditor';

interface CodeSnippetsTabProps {
  storageFolder: string;
  autoDisableOnError: boolean;
  onUpdateSnippetSettings: (patch: {
    snippetsStorageFolder?: string;
    snippetsAutoDisableOnError?: boolean;
  }) => void;
  onNotify: (message: string) => void;
}

type EditorSubTab = 'code' | 'conditions' | 'simulator' | 'ops';

const TYPE_LABELS: Record<SnippetCodeType, string> = {
  php: 'PHP',
  html: 'HTML + PHP',
  css: 'CSS',
  js: 'JavaScript',
};

const LOCATION_LABELS: Record<SnippetRunLocation, string> = {
  everywhere: 'Run Everywhere',
  frontend: 'Frontend Only',
  admin: 'WP Admin Only',
  wp_head: 'Site Header (wp_head)',
  wp_footer: 'Site Footer (wp_footer)',
  admin_footer: 'WP Admin Footer (admin_footer)',
  block_editor: 'Gutenberg Block Editor CSS/JS',
  shortcode: 'Shortcode (Custom or [bulkcraft_snippet])',
};

const CONDITION_FIELD_LABELS: Record<SnippetConditionField, string> = {
  login_status: 'User Login State',
  user_role: 'User Role',
  page_type: 'Page Type',
  post_type: 'Post Type',
  post_id: 'Post ID(s)',
  url_contains: 'URL Path Contains',
  device: 'Visitor Device',
  day_of_week: 'Day of Week',
  date_range: 'Date Schedule (YYYY-MM-DD..YYYY-MM-DD)',
  time_range: 'Time Window (HH:MM..HH:MM)',
};

function defaultValueForField(field: SnippetConditionField): string {
  switch (field) {
    case 'login_status':
      return 'logged_out';
    case 'user_role':
      return 'administrator';
    case 'page_type':
      return 'woocommerce_checkout';
    case 'post_type':
      return 'post';
    case 'post_id':
      return '42, 108';
    case 'url_contains':
      return '/checkout';
    case 'device':
      return 'mobile';
    case 'day_of_week':
      return 'mon,tue,wed,thu,fri';
    case 'date_range':
      return '2026-01-01..2026-12-31';
    case 'time_range':
      return '09:00..17:00';
  }
}

function cloneSnippetForDraft(record: CodeSnippetRecord): CodeSnippetRecord {
  const effectiveGroups = getEffectiveConditionGroups(record);
  return {
    ...record,
    tags: [...record.tags],
    shortcodeParams: (record.shortcodeParams ?? []).map((p) => ({ ...p })),
    conditions: record.conditions.map((c) => ({ ...c })),
    conditionGroups: effectiveGroups.map((g) => ({
      id: g.id,
      rules: g.rules.map((r) => ({ ...r })),
    })),
  };
}

export function CodeSnippetsTab({
  storageFolder,
  autoDisableOnError,
  onUpdateSnippetSettings,
  onNotify,
}: CodeSnippetsTabProps) {
  const [snippets, setSnippets] = useState<CodeSnippetRecord[]>(INITIAL_CODE_SNIPPETS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_CODE_SNIPPETS[0].id);
  const [activeSubTab, setActiveSubTab] = useState<EditorSubTab>('code');
  const [isExpanded, setIsExpanded] = useState(false);

  const [typeFilter, setTypeFilter] = useState<'all' | SnippetCodeType>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFlatFilePreview, setShowFlatFilePreview] = useState(false);

  const [standaloneEnabled, setStandaloneEnabled] = useState(false);
  const [showStandalonePreview, setShowStandalonePreview] = useState(false);
  const [errorLog, setErrorLog] = useState<SnippetErrorLogEntry[]>(INITIAL_ERROR_LOG_ENTRIES);

  const [importJsonText, setImportJsonText] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const [simContext, setSimContext] = useState<SnippetSimulationContext>({
    isAdmin: false,
    isBlockEditor: false,
    loggedIn: false,
    userRole: 'guest',
    pageType: 'front_page',
    postType: 'post',
    postId: '42',
    urlPath: '/',
    device: 'desktop',
    currentDate: '2026-12-06',
    currentTime: '14:30',
    dayOfWeek: 'sun',
    safeModeActive: false,
  });

  const [draft, setDraft] = useState<CodeSnippetRecord>(() =>
    cloneSnippetForDraft(INITIAL_CODE_SNIPPETS[0])
  );
  const [tagsInput, setTagsInput] = useState<string>(INITIAL_CODE_SNIPPETS[0].tags.join(', '));
  const [isDirty, setIsDirty] = useState(false);

  const selectedSnippet =
    snippets.find((item) => item.id === selectedId) ?? snippets[0] ?? null;

  const updateDraft = (updater: (prev: CodeSnippetRecord) => CodeSnippetRecord) => {
    setDraft(updater);
    setIsDirty(true);
  };

  const handleSelectSnippet = (record: CodeSnippetRecord) => {
    setSelectedId(record.id);
    setDraft(cloneSnippetForDraft(record));
    setTagsInput(record.tags.join(', '));
    setIsDirty(false);
  };

  const handleCreateNewSnippet = () => {
    const idx = snippets.length + 1;
    const fresh: CodeSnippetRecord = {
      id: `snip-${Date.now()}`,
      slug: `custom-snippet-${idx}`,
      title: `Custom Code Snippet ${idx}`,
      description: 'Flat-file custom snippet stored inside wp-content with zero DB overhead.',
      group: 'General',
      type: 'php',
      location: 'frontend',
      priority: 10,
      tags: ['custom'],
      active: true,
      shortcodeName: '',
      shortcodeParams: [],
      conditionMatch: 'all',
      conditions: [],
      conditionGroups: [],
      code: `// Runs directly from flat PHP storage\nadd_filter( 'body_class', function ( $classes ) {\n\t$classes[] = 'bulkcraft-enhanced';\n\treturn $classes;\n} );`,
    };
    setSnippets((prev) => [fresh, ...prev]);
    handleSelectSnippet(fresh);
    setActiveSubTab('code');
    onNotify(`Created draft snippet "${fresh.title}".`);
  };

  const validation = useMemo(
    () => validateSnippetCode(draft.type, draft.code),
    [draft.type, draft.code]
  );

  const flatFilePreview = useMemo(
    () =>
      compileSnippetToFlatPhpFile(
        draft,
        `wp-content/${storageFolder || 'bulkcraft-snippet-storage'}`
      ),
    [draft, storageFolder]
  );

  const standaloneMuPreview = useMemo(
    () =>
      compileStandaloneMuPluginPhp({
        pluginSlug: 'bulkcraft-plugin-installer',
        storageFolder: storageFolder || 'bulkcraft-snippet-storage',
      }),
    [storageFolder]
  );

  const handleSaveDraft = () => {
    if (!draft.title.trim()) {
      onNotify('Snippet title is required before saving.');
      return;
    }
    if (!validation.valid) {
      onNotify(`Fix syntax error before saving: ${validation.errors[0]}`);
      return;
    }

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const groups = (draft.conditionGroups ?? []).filter((g) => g.rules.length > 0);
    const firstGroupRules = groups[0]?.rules ?? [];

    const normalized: CodeSnippetRecord = {
      ...draft,
      slug: sanitizeSnippetSlug(draft.slug || draft.title),
      title: draft.title.trim(),
      description: draft.description.trim(),
      group: draft.group || 'General',
      tags: parsedTags.length > 0 ? parsedTags : ['general'],
      priority: Math.max(1, Math.min(999, Number(draft.priority) || 10)),
      shortcodeName:
        draft.location === 'shortcode' && draft.shortcodeName
          ? sanitizeShortcodeTag(draft.shortcodeName)
          : '',
      shortcodeParams: (draft.shortcodeParams ?? []).filter((p) => p.name.trim().length > 0),
      conditionGroups: groups,
      conditions: firstGroupRules,
      conditionMatch: 'all',
    };

    // Keep active snippet open after save and update sidebar live
    setSnippets((prev) => {
      const exists = prev.some((item) => item.id === normalized.id);
      return exists
        ? prev.map((item) => (item.id === normalized.id ? normalized : item))
        : [normalized, ...prev];
    });
    setSelectedId(normalized.id);
    setDraft(cloneSnippetForDraft(normalized));
    setTagsInput(normalized.tags.join(', '));
    setIsDirty(false);
    onNotify(`Saved ${normalized.slug}.php — snippet kept open.`);
  };

  // Global Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        handleSaveDraft();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleToggleSidebarActive = (id: string) => {
    setSnippets((prev) =>
      prev.map((item) => (item.id === id ? { ...item, active: !item.active } : item))
    );
    if (draft.id === id) {
      setDraft((prev) => ({ ...prev, active: !prev.active }));
    }
  };

  const handleDeleteCurrentSnippet = () => {
    if (!selectedSnippet) return;
    const remaining = snippets.filter((item) => item.id !== selectedSnippet.id);
    setSnippets(remaining);
    if (remaining.length > 0) {
      handleSelectSnippet(remaining[0]);
    }
    onNotify(`Deleted flat snippet file "${selectedSnippet.slug}.php".`);
  };

  const handleAddConditionGroup = () => {
    const newGroup: SnippetConditionGroup = {
      id: `grp-${Date.now()}`,
      rules: [
        {
          id: `cond-${Date.now()}`,
          field: 'page_type',
          operator: 'is',
          value: 'woocommerce_checkout',
        },
      ],
    };
    updateDraft((prev) => ({
      ...prev,
      conditionGroups: [...(prev.conditionGroups ?? []), newGroup],
    }));
  };

  const handleAddRuleToGroup = (groupId: string) => {
    const newRule: SnippetConditionRule = {
      id: `cond-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      field: 'login_status',
      operator: 'is',
      value: 'logged_out',
    };
    updateDraft((prev) => ({
      ...prev,
      conditionGroups: (prev.conditionGroups ?? []).map((grp) =>
        grp.id === groupId ? { ...grp, rules: [...grp.rules, newRule] } : grp
      ),
    }));
  };

  const handleUpdateGroupRule = (
    groupId: string,
    ruleId: string,
    patch: Partial<SnippetConditionRule>
  ) => {
    updateDraft((prev) => ({
      ...prev,
      conditionGroups: (prev.conditionGroups ?? []).map((grp) => {
        if (grp.id !== groupId) return grp;
        return {
          ...grp,
          rules: grp.rules.map((rule) => {
            if (rule.id !== ruleId) return rule;
            const nextField = patch.field ?? rule.field;
            const resetVal =
              patch.field && patch.field !== rule.field
                ? defaultValueForField(nextField)
                : (patch.value ?? rule.value);
            return { ...rule, ...patch, field: nextField, value: resetVal };
          }),
        };
      }),
    }));
  };

  const handleRemoveGroupRule = (groupId: string, ruleId: string) => {
    updateDraft((prev) => ({
      ...prev,
      conditionGroups: (prev.conditionGroups ?? [])
        .map((grp) =>
          grp.id === groupId ? { ...grp, rules: grp.rules.filter((r) => r.id !== ruleId) } : grp
        )
        .filter((grp) => grp.rules.length > 0),
    }));
  };

  const handleAddShortcodeParam = () => {
    const next: ShortcodeParamSpec = { name: 'label', defaultValue: 'Special Offer' };
    updateDraft((prev) => ({
      ...prev,
      shortcodeParams: [...(prev.shortcodeParams ?? []), next],
    }));
  };

  const handleUpdateShortcodeParam = (index: number, patch: Partial<ShortcodeParamSpec>) => {
    updateDraft((prev) => ({
      ...prev,
      shortcodeParams: (prev.shortcodeParams ?? []).map((p, idx) =>
        idx === index ? { ...p, ...patch } : p
      ),
    }));
  };

  const handleRemoveShortcodeParam = (index: number) => {
    updateDraft((prev) => ({
      ...prev,
      shortcodeParams: (prev.shortcodeParams ?? []).filter((_, idx) => idx !== index),
    }));
  };

  const handleExportLibraryJson = () => {
    const payload = exportSnippetsToJson(snippets);
    downloadSingleTextFile(payload, 'bulkcraft-snippets-library.json');
    onNotify(`Exported ${snippets.length} snippets to bulkcraft-snippets-library.json.`);
  };

  const handleImportLibraryJson = () => {
    const result = parseImportedSnippetsJson(importJsonText);
    setImportErrors(result.errors);
    if (result.snippets.length === 0) {
      onNotify(result.errors[0] || 'No valid snippets found in JSON.');
      return;
    }
    setSnippets((prev) => {
      const existingSlugs = new Set(prev.map((s) => s.slug));
      const merged = [...prev];
      result.snippets.forEach((imp) => {
        if (existingSlugs.has(imp.slug)) {
          const idx = merged.findIndex((s) => s.slug === imp.slug);
          if (idx >= 0) merged[idx] = imp;
        } else {
          merged.unshift(imp);
        }
      });
      return merged;
    });
    handleSelectSnippet(result.snippets[0]);
    setImportJsonText('');
    setImportErrors([]);
    onNotify(`Imported ${result.snippets.length} snippet(s) into library.`);
  };

  const handleSimulateFatalError = () => {
    const target = selectedSnippet ?? snippets[0];
    if (!target) return;
    const entry: SnippetErrorLogEntry = {
      id: `err-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      slug: target.slug,
      title: target.title,
      message: `Uncaught Error: Simulated fatal runtime exception inside ${target.slug}.php`,
      autoDisabled: autoDisableOnError,
    };
    setErrorLog((prev) => [entry, ...prev]);
    if (autoDisableOnError) {
      setSnippets((prev) =>
        prev.map((s) => (s.id === target.id ? { ...s, active: false, lastError: entry.message } : s))
      );
      if (draft.id === target.id) {
        setDraft((prev) => ({ ...prev, active: false, lastError: entry.message }));
      }
    }
    onNotify(
      autoDisableOnError
        ? `Caught fatal error in "${target.title}", auto-disabled snippet, and logged to error-log.php.`
        : `Logged error in "${target.title}".`
    );
  };

  const filteredSnippets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...snippets]
      .sort((a, b) => a.priority - b.priority)
      .filter((item) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (groupFilter !== 'all' && (item.group || 'General') !== groupFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.slug.toLowerCase().includes(q) ||
          (item.group || '').toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [snippets, typeFilter, groupFilter, searchQuery]);

  const evaluatedMap = useMemo(() => {
    const map = new Map<string, { willRun: boolean; reason: string }>();
    for (const s of snippets) {
      map.set(s.id, evaluateSnippetConditions(s, simContext));
    }
    return map;
  }, [snippets, simContext]);

  const matchedCount = snippets.filter((s) => evaluatedMap.get(s.id)?.willRun).length;
  const safeModeConstLine = "define( 'BULKCRAFT_SNIPPETS_SAFE_MODE', true );";
  const safeModeUrl =
    'https://your-site.example/wp-admin/?bulkcraft_safe_mode=8f4c19a2d7b3e05c112a9e40';

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify(`Prepared ${label}.`);
    }
  };

  const shortcodePreviewTag = useMemo(() => {
    const tag = draft.shortcodeName
      ? sanitizeShortcodeTag(draft.shortcodeName)
      : 'bulkcraft_snippet';
    const params = draft.shortcodeParams ?? [];
    if (tag === 'bulkcraft_snippet') {
      return `[bulkcraft_snippet id="${sanitizeSnippetSlug(draft.slug)}"]`;
    }
    const attrStr = params
      .filter((p) => p.name.trim())
      .map((p) => `${p.name}="${p.defaultValue}"`)
      .join(' ');
    return attrStr ? `[${tag} ${attrStr}]` : `[${tag}]`;
  }, [draft.shortcodeName, draft.shortcodeParams, draft.slug]);

  const simAreaValue = simContext.isBlockEditor
    ? 'block_editor'
    : simContext.isAdmin
      ? 'admin'
      : 'frontend';

  const draftGroups = draft.conditionGroups ?? [];

  return (
    <div
      className={`grid gap-4 items-start ${
        isExpanded ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[292px_minmax(0,1fr)]'
      }`}
    >
      {/* LEFT SIDEBAR: Compact Scrollable Snippets Library */}
      {!isExpanded && (
        <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col lg:max-h-[calc(100vh-195px)]">
          <div className="p-3 border-b border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 font-mono tabular-nums">
                Snippets ({snippets.length})
              </span>
              <button
                type="button"
                onClick={handleCreateNewSnippet}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New
              </button>
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, slug, tag..."
              aria-label="Filter code snippets"
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
            />

            <div className="grid grid-cols-[minmax(0,1fr)_82px] gap-1.5">
              <select
                aria-label="Filter snippets by group"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:border-[#2271B1] focus:outline-none"
              >
                <option value="all">All Groups</option>
                {SNIPPET_GROUPS.map((grp) => (
                  <option key={grp} value={grp}>
                    {grp}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter snippets by type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | SnippetCodeType)}
                className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:border-[#2271B1] focus:outline-none"
              >
                <option value="all">All</option>
                <option value="php">PHP</option>
                <option value="html">HTML</option>
                <option value="css">CSS</option>
                <option value="js">JS</option>
              </select>
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {filteredSnippets.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                No snippets match your filter.
              </div>
            ) : (
              filteredSnippets.map((item) => {
                const isSelected = selectedSnippet?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-[#2271B1]/[0.08]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSnippet(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-[#135E96]' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate tabular-nums">
                        {item.type.toUpperCase()} · {item.location} · #{item.priority}
                      </div>
                    </button>

                    <label
                      className="relative inline-flex items-center cursor-pointer shrink-0"
                      title={item.active ? 'Active — click to pause' : 'Draft — click to activate'}
                    >
                      <input
                        type="checkbox"
                        checked={item.active}
                        onChange={() => handleToggleSidebarActive(item.id)}
                        aria-label={`Toggle ${item.title} active state`}
                        className="sr-only peer"
                      />
                      <span className="w-7 h-4 bg-slate-300 peer-checked:bg-[#2271B1] rounded-full transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-transform peer-checked:after:translate-x-3" />
                    </label>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* RIGHT WORKSPACE: Wide Editor + Organized Settings Sub-Tabs */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
        {/* Sticky Editor Header Bar */}
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
            <input
              id="snippet-title-input"
              type="text"
              value={draft.title}
              onChange={(e) => updateDraft((prev) => ({ ...prev, title: e.target.value }))}
              aria-label="Snippet title"
              placeholder="Untitled Snippet"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-md focus:border-[#2271B1] focus:outline-none"
            />
            <span
              data-testid="snippet-dirty-indicator"
              className={`text-xs font-medium whitespace-nowrap ${
                isDirty ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {isDirty ? 'Unsaved changes' : 'Saved'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => updateDraft((prev) => ({ ...prev, active: e.target.checked }))}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#2271B1]"
              />
              <span>{draft.active ? 'Active' : 'Draft'}</span>
            </label>

            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Sidebar
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Expand
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDeleteCurrentSnippet}
              disabled={!selectedSnippet}
              aria-label="Delete current snippet"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-300 hover:bg-red-50 disabled:opacity-40 rounded-md whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Snippet
            </button>
          </div>
        </div>

        {/* 4 Clean Workspace Sub-Tabs */}
        <div
          className="px-3 flex items-center gap-1 border-b border-slate-200 bg-white overflow-x-auto"
          role="tablist"
        >
          {(
            [
              { id: 'code', label: 'Code & Target' },
              {
                id: 'conditions',
                label: `Conditions & Schedule${draftGroups.length > 0 ? ` (${draftGroups.length})` : ''}`,
              },
              { id: 'simulator', label: `Simulator (${matchedCount}/${snippets.length})` },
              { id: 'ops', label: `Standalone, Import & Logs (${errorLog.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeSubTab === tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeSubTab === tab.id
                  ? 'border-[#2271B1] text-[#2271B1]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* SUB-TAB 1: CODE & TARGET */}
        {activeSubTab === 'code' && (
          <div>
            {/* Compact 1-Row Metadata Strip */}
            <div className="px-4 py-3 border-b border-slate-200 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 bg-white">
              <div>
                <label htmlFor="snippet-slug-input" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  File Slug
                </label>
                <input
                  id="snippet-slug-input"
                  type="text"
                  value={draft.slug}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, slug: e.target.value }))}
                  className="w-full px-2 py-1.5 font-mono text-xs bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="snippet-type-select" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Language
                </label>
                <select
                  id="snippet-type-select"
                  value={draft.type}
                  onChange={(e) =>
                    updateDraft((prev) => ({ ...prev, type: e.target.value as SnippetCodeType }))
                  }
                  className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#2271B1] focus:outline-none"
                >
                  {(['php', 'html', 'css', 'js'] as const).map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="snippet-location-select" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Run Location
                </label>
                <select
                  id="snippet-location-select"
                  value={draft.location}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      location: e.target.value as SnippetRunLocation,
                    }))
                  }
                  className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#2271B1] focus:outline-none"
                >
                  {(Object.keys(LOCATION_LABELS) as SnippetRunLocation[]).map((loc) => (
                    <option key={loc} value={loc}>
                      {LOCATION_LABELS[loc]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="snippet-group-select" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Group
                </label>
                <select
                  id="snippet-group-select"
                  value={draft.group || 'General'}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, group: e.target.value }))}
                  className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#2271B1] focus:outline-none"
                >
                  {SNIPPET_GROUPS.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="snippet-priority-input" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Priority
                </label>
                <input
                  id="snippet-priority-input"
                  type="number"
                  min={1}
                  max={999}
                  value={draft.priority}
                  onChange={(e) =>
                    updateDraft((prev) => ({ ...prev, priority: Number(e.target.value) || 10 }))
                  }
                  className="w-full px-2 py-1.5 font-mono text-xs tabular-nums bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="snippet-tags-input" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tags
                </label>
                <input
                  id="snippet-tags-input"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => {
                    setTagsInput(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="seo, checkout"
                  className="w-full px-2 py-1.5 font-mono text-xs bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-[#2271B1] focus:outline-none"
                />
              </div>
            </div>

            {/* Custom Shortcode Options (only when location === shortcode) */}
            {draft.location === 'shortcode' && (
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Custom Shortcode Tag &amp; Default Attributes
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(shortcodePreviewTag, 'shortcode')}
                    className="inline-flex items-center gap-1 font-mono text-xs text-[#2271B1] hover:underline"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {shortcodePreviewTag}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="snippet-shortcode-name"
                    type="text"
                    value={draft.shortcodeName ?? ''}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, shortcodeName: e.target.value }))
                    }
                    placeholder="Custom tag (e.g. promo_callout)"
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded focus:border-[#2271B1] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddShortcodeParam}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Attribute
                  </button>
                </div>
                {(draft.shortcodeParams ?? []).length > 0 && (
                  <div className="space-y-1.5">
                    {(draft.shortcodeParams ?? []).map((param, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={param.name}
                          onChange={(e) => handleUpdateShortcodeParam(idx, { name: e.target.value })}
                          placeholder="heading"
                          className="col-span-5 px-2.5 py-1 font-mono text-xs bg-white border border-slate-300 rounded"
                        />
                        <input
                          type="text"
                          value={param.defaultValue}
                          onChange={(e) =>
                            handleUpdateShortcodeParam(idx, { defaultValue: e.target.value })
                          }
                          placeholder="Default value"
                          className="col-span-6 px-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveShortcodeParam(idx)}
                          aria-label="Remove shortcode attribute"
                          className="col-span-1 justify-self-end p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Wide Dark Smart Code Editor */}
            <div className="bg-slate-950">
              <div className="px-4 py-1.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="font-mono">{flatFilePreview.filePath}</span>
                <div className="flex items-center gap-3">
                  <span>Ctrl+Space hints · Ctrl+S save</span>
                  <button
                    type="button"
                    onClick={() => setShowFlatFilePreview((v) => !v)}
                    className="text-sky-400 hover:text-sky-300 font-medium"
                  >
                    {showFlatFilePreview ? 'Hide Compiled PHP' : 'Inspect Compiled PHP'}
                  </button>
                </div>
              </div>

              <SmartCodeEditor
                id="snippet-code-editor"
                testId="snippet-code-editor"
                value={draft.code}
                language={draft.type}
                readOnly={false}
                ariaLabel={`Snippet source code for ${draft.title}`}
                minHeight="360px"
                maxHeight="520px"
                placeholder="// Write PHP, HTML, CSS, or JavaScript..."
                onChange={(nextCode) => updateDraft((prev) => ({ ...prev, code: nextCode }))}
              />
            </div>

            {validation.errors.length > 0 && (
              <div className="px-4 py-2.5 bg-red-50 border-t border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{validation.errors.join(' ')}</span>
              </div>
            )}
            {validation.warnings.length > 0 && (
              <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 text-xs text-amber-800">
                {validation.warnings.join(' ')}
              </div>
            )}

            {showFlatFilePreview && (
              <div className="border-t border-slate-200">
                <div className="px-4 py-2 bg-slate-900 text-slate-300 flex items-center justify-between text-xs font-mono">
                  <span>Compiled Flat PHP Storage Preview</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(flatFilePreview.content, 'flat PHP file')}
                    className="text-sky-400 hover:underline"
                  >
                    Copy PHP
                  </button>
                </div>
                <pre className="p-4 bg-slate-950 text-slate-200 font-mono text-xs overflow-x-auto max-h-64 leading-relaxed">
                  {flatFilePreview.content}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: VISUAL AND/OR CONDITIONS & SCHEDULING */}
        {activeSubTab === 'conditions' && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Visual Multi-Group AND / OR Conditional Logic
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All rules inside a group must match (AND). Separate groups match with OR. Use Date Schedule or Time Window fields to schedule campaigns.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddConditionGroup}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {draftGroups.length === 0 ? 'Add Rule Group' : 'Add OR Group'}
              </button>
            </div>

            {draftGroups.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-300 rounded-md text-xs text-slate-600">
                No conditions configured — this snippet executes everywhere matching its Run Location.
              </div>
            ) : (
              <div className="space-y-3">
                {draftGroups.map((group, groupIdx) => (
                  <div key={group.id} className="space-y-2">
                    {groupIdx > 0 && (
                      <div className="flex items-center gap-2 text-[11px] font-mono font-semibold text-slate-500">
                        <span className="h-px flex-1 bg-slate-200" />
                        <span>OR</span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>
                    )}
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-700">
                        <span className="font-semibold">
                          Group {groupIdx + 1} (Match ALL rules inside — AND)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddRuleToGroup(group.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[#2271B1] hover:underline"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          Add AND Rule
                        </button>
                      </div>

                      {group.rules.map((rule) => (
                        <div key={rule.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <select
                            aria-label="Condition field"
                            value={rule.field}
                            onChange={(e) =>
                              handleUpdateGroupRule(group.id, rule.id, {
                                field: e.target.value as SnippetConditionField,
                              })
                            }
                            className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                          >
                            {(Object.keys(CONDITION_FIELD_LABELS) as SnippetConditionField[]).map(
                              (f) => (
                                <option key={f} value={f}>
                                  {CONDITION_FIELD_LABELS[f]}
                                </option>
                              )
                            )}
                          </select>

                          <select
                            aria-label="Condition operator"
                            value={rule.operator}
                            onChange={(e) =>
                              handleUpdateGroupRule(group.id, rule.id, {
                                operator: e.target.value as SnippetConditionRule['operator'],
                              })
                            }
                            className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                          >
                            <option value="is">is</option>
                            <option value="is_not">is not</option>
                            <option value="contains">contains</option>
                            <option value="not_contains">does not contain</option>
                          </select>

                          <input
                            type="text"
                            aria-label="Condition value"
                            value={rule.value}
                            onChange={(e) =>
                              handleUpdateGroupRule(group.id, rule.id, { value: e.target.value })
                            }
                            className="sm:col-span-4 px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded"
                          />

                          <button
                            type="button"
                            onClick={() => handleRemoveGroupRule(group.id, rule.id)}
                            aria-label="Remove condition rule"
                            className="sm:col-span-1 justify-self-end p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 3: LIVE REQUEST SIMULATOR */}
        {activeSubTab === 'simulator' && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  WordPress Request &amp; Conditional Logic Simulator
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Simulate any visitor context to see exactly which active flat-file snippets execute.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded cursor-pointer">
                <input
                  type="checkbox"
                  checked={simContext.safeModeActive}
                  onChange={(e) =>
                    setSimContext((prev) => ({ ...prev, safeModeActive: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 rounded border-amber-400"
                />
                <span>Safe Mode Active</span>
              </label>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-md border border-slate-200">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Area</label>
                <select
                  value={simAreaValue}
                  onChange={(e) =>
                    setSimContext((prev) => ({
                      ...prev,
                      isAdmin: e.target.value === 'admin' || e.target.value === 'block_editor',
                      isBlockEditor: e.target.value === 'block_editor',
                    }))
                  }
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                >
                  <option value="frontend">Frontend</option>
                  <option value="admin">WP Admin</option>
                  <option value="block_editor">Gutenberg Block Editor</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Page Type</label>
                <select
                  value={simContext.pageType}
                  onChange={(e) =>
                    setSimContext((prev) => ({
                      ...prev,
                      pageType: e.target.value as SnippetSimulationContext['pageType'],
                    }))
                  }
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                >
                  <option value="front_page">Front Page</option>
                  <option value="single_post">Single Post</option>
                  <option value="page">Static Page</option>
                  <option value="archive">Archive</option>
                  <option value="woocommerce_checkout">WooCommerce Checkout</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">User Role</label>
                <select
                  value={simContext.userRole}
                  onChange={(e) => {
                    const role = e.target.value as SnippetSimulationContext['userRole'];
                    setSimContext((prev) => ({
                      ...prev,
                      userRole: role,
                      loggedIn: role !== 'guest',
                    }));
                  }}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                >
                  <option value="guest">Logged-Out Visitor</option>
                  <option value="subscriber">Subscriber</option>
                  <option value="customer">Customer</option>
                  <option value="editor">Editor</option>
                  <option value="shop_manager">Shop Manager</option>
                  <option value="administrator">Administrator</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">URL Path</label>
                <input
                  type="text"
                  value={simContext.urlPath}
                  onChange={(e) => setSimContext((prev) => ({ ...prev, urlPath: e.target.value }))}
                  className="w-full px-2 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2 px-3 font-semibold">Snippet</th>
                    <th className="py-2 px-3 font-semibold">Hook / Type</th>
                    <th className="py-2 px-3 font-semibold">Outcome</th>
                    <th className="py-2 px-3 font-semibold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {snippets.map((sn) => {
                    const res = evaluatedMap.get(sn.id) ?? { willRun: false, reason: 'Inactive' };
                    return (
                      <tr key={sn.id}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{sn.title}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          {sn.type.toUpperCase()} · {sn.location}
                        </td>
                        <td className="py-2 px-3 font-semibold">
                          <span className={res.willRun ? 'text-emerald-700' : 'text-slate-500'}>
                            {res.willRun ? 'Will Execute' : 'Skipped'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{res.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 4: STANDALONE MU-PLUGIN, IMPORT/EXPORT & FATAL ERROR LOG */}
        {activeSubTab === 'ops' && (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {/* Standalone Mode & Safe Mode */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#2271B1]" aria-hidden="true" />
                      Standalone MU-Plugin Mode &amp; Storage
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Run snippets from <code className="font-mono">wp-content/mu-plugins/</code> even if this plugin is deactivated.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !standaloneEnabled;
                      setStandaloneEnabled(next);
                      onNotify(
                        next
                          ? `Enabled Standalone MU-Plugin runner (${standaloneMuPreview.filePath}).`
                          : 'Disabled Standalone MU-Plugin runner.'
                      );
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                      standaloneEnabled
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                        : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {standaloneEnabled ? 'Standalone Active' : 'Enable Standalone'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStandalonePreview((v) => !v)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded"
                  >
                    {showStandalonePreview ? 'Hide MU-Plugin PHP' : 'Inspect MU-Plugin PHP'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadSingleTextFile(
                        standaloneMuPreview.content,
                        'bulkcraft-snippets-standalone.php'
                      );
                      onNotify('Downloaded standalone MU-plugin bootstrap PHP.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Download MU-Plugin
                  </button>
                </div>

                {showStandalonePreview && (
                  <pre className="p-3 bg-slate-950 text-slate-200 font-mono text-[11px] rounded overflow-x-auto max-h-48">
                    {standaloneMuPreview.content}
                  </pre>
                )}

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="snippets-storage-folder" className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Flat Storage Folder (inside wp-content/)
                      </label>
                      <input
                        id="snippets-storage-folder"
                        type="text"
                        value={storageFolder}
                        onChange={(e) =>
                          onUpdateSnippetSettings({
                            snippetsStorageFolder: sanitizeSnippetSlug(e.target.value),
                          })
                        }
                        className="w-full px-2.5 py-1 font-mono text-xs bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-700 self-end pb-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoDisableOnError}
                        onChange={(e) =>
                          onUpdateSnippetSettings({ snippetsAutoDisableOnError: e.target.checked })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#2271B1]"
                      />
                      <span>Auto-pause snippet on PHP fatal error</span>
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[11px]">
                    <code className="font-mono text-slate-700 truncate">{safeModeUrl}</code>
                    <button
                      type="button"
                      onClick={() => void handleCopy(safeModeUrl, 'Safe Mode URL')}
                      className="text-[#2271B1] font-semibold hover:underline shrink-0"
                    >
                      Copy URL
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[11px]">
                    <code className="font-mono text-slate-700 truncate">{safeModeConstLine}</code>
                    <button
                      type="button"
                      onClick={() => void handleCopy(safeModeConstLine, 'wp-config constant')}
                      className="text-[#2271B1] font-semibold hover:underline shrink-0"
                    >
                      Copy Constant
                    </button>
                  </div>
                </div>
              </div>

              {/* JSON Library Import / Export */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    JSON Library Import / Export
                  </h3>
                  <button
                    type="button"
                    onClick={handleExportLibraryJson}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Export All ({snippets.length})
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder='Paste exported JSON library {"schema":"bulkcraft-fluentsnippets-v2","snippets":[...]}'
                  className="w-full px-2.5 py-2 font-mono text-xs bg-white border border-slate-300 rounded focus:border-[#2271B1] focus:outline-none"
                />
                {importErrors.length > 0 && (
                  <p className="text-xs text-red-700">{importErrors.join(' ')}</p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleImportLibraryJson}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Import JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportJsonText(exportSnippetsToJson(snippets.slice(0, 2)))}
                    className="text-xs font-medium text-[#2271B1] hover:underline"
                  >
                    Load Sample JSON
                  </button>
                </div>
              </div>
            </div>

            {/* Fatal-Error Log Viewer */}
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  Fatal-Error Log (error-log.php)
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSimulateFatalError}
                    className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded"
                  >
                    Simulate Fatal Catch
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorLog([]);
                      onNotify('Cleared fatal-error log.');
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded"
                  >
                    Clear Log
                  </button>
                </div>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3 font-semibold">Snippet</th>
                    <th className="py-2 px-3 font-semibold">Message</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {errorLog.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 px-3 text-center text-slate-500">
                        No fatal snippet errors recorded.
                      </td>
                    </tr>
                  ) : (
                    errorLog.map((entry) => (
                      <tr key={entry.id}>
                        <td className="py-2 px-3 font-mono text-slate-800 whitespace-nowrap">
                          {entry.slug}.php
                        </td>
                        <td className="py-2 px-3 text-slate-700">{entry.message}</td>
                        <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                          {entry.timestamp}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

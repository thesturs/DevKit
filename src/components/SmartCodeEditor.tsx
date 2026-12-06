import { useEffect, useRef } from 'react';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { php } from '@codemirror/lang-php';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as placeholderExt,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import {
  getContextCompletions,
  type CodeLanguage,
  type CompletionKind,
} from '../utils/codeCompletionEngine';

export interface SmartCodeEditorProps {
  id?: string;
  testId?: string;
  value: string;
  language: CodeLanguage;
  readOnly?: boolean;
  ariaLabel: string;
  minHeight?: string;
  maxHeight?: string;
  placeholder?: string;
  onChange?: (nextValue: string) => void;
  onLockedAttempt?: () => void;
}

const LANGUAGE_DISPLAY: Record<CodeLanguage, string> = {
  php: 'PHP / WordPress',
  html: 'HTML + PHP',
  css: 'CSS / Gutenberg',
  js: 'JavaScript / WP',
  json: 'JSON',
  txt: 'Plain Text',
};

function mapKindToCmType(kind: CompletionKind): string {
  switch (kind) {
    case 'function':
      return 'function';
    case 'method':
      return 'method';
    case 'variable':
      return 'variable';
    case 'property':
      return 'property';
    case 'keyword':
      return 'keyword';
    case 'constant':
      return 'constant';
    case 'hook':
      return 'interface';
    case 'selector':
    case 'tag':
      return 'class';
    case 'shortcode':
      return 'namespace';
    default:
      return 'text';
  }
}

function buildLanguageExtension(language: CodeLanguage, hasPhpOpenTag: boolean): Extension {
  switch (language) {
    case 'php':
      return php({ plain: !hasPhpOpenTag });
    case 'html':
      return html({ matchClosingTags: true, autoCloseTags: true });
    case 'css':
      return css();
    case 'js':
      return javascript();
    case 'json':
      return json();
    case 'txt':
    default:
      return [];
  }
}

const darkSlateHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], color: '#C084FC', fontWeight: '500' },
  { tag: [tags.operator, tags.operatorKeyword, tags.punctuation, tags.separator], color: '#94A3B8' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.labelName], color: '#38BDF8' },
  { tag: [tags.variableName, tags.self], color: '#E2E8F0' },
  { tag: [tags.definition(tags.variableName), tags.special(tags.variableName)], color: '#FDA4AF' },
  { tag: [tags.propertyName, tags.attributeName], color: '#7DD3FC' },
  { tag: [tags.string, tags.special(tags.string), tags.attributeValue], color: '#34D399' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom, tags.integer, tags.float], color: '#FBBF24' },
  { tag: [tags.className, tags.typeName, tags.namespace, tags.tagName], color: '#F472B6' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment], color: '#64748B', fontStyle: 'italic' },
  { tag: [tags.meta, tags.processingInstruction], color: '#F59E0B' },
  { tag: [tags.invalid], color: '#FCA5A5', textDecoration: 'underline wavy #EF4444' },
]);

function buildDarkEditorTheme(minHeight: string, maxHeight?: string): Extension {
  return EditorView.theme(
    {
      '&': {
        backgroundColor: '#0F172A',
        color: '#E2E8F0',
        fontSize: '12.5px',
        fontFamily:
          '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
        minHeight,
        ...(maxHeight ? { maxHeight } : {}),
      },
      '&.cm-focused': {
        outline: 'none',
      },
      '.cm-scroller': {
        overflow: 'auto',
        lineHeight: '1.6',
        minHeight,
        ...(maxHeight ? { maxHeight } : {}),
      },
      '.cm-content': {
        caretColor: '#38BDF8',
        padding: '12px 0',
        minHeight,
      },
      '.cm-line': {
        padding: '0 14px',
      },
      '.cm-gutters': {
        backgroundColor: '#0B1120',
        color: '#64748B',
        borderRight: '1px solid #1E293B',
        fontVariantNumeric: 'tabular-nums',
        userSelect: 'none',
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#1E293B',
        color: '#CBD5E1',
      },
      '.cm-activeLine': {
        backgroundColor: 'rgba(30, 41, 59, 0.65)',
      },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
        backgroundColor: 'rgba(56, 189, 248, 0.24)',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: '#38BDF8',
        borderLeftWidth: '2px',
      },
      '.cm-matchingBracket': {
        backgroundColor: 'rgba(56, 189, 248, 0.22)',
        outline: '1px solid rgba(56, 189, 248, 0.5)',
        color: '#F8FAFC',
      },
      '.cm-selectionMatch': {
        backgroundColor: 'rgba(148, 163, 184, 0.18)',
      },
      '.cm-placeholder': {
        color: '#475569',
        fontStyle: 'italic',
      },
      '.cm-tooltip': {
        backgroundColor: '#1E293B',
        border: '1px solid #334155',
        borderRadius: '6px',
        color: '#F1F5F9',
        boxShadow: '0 10px 25px -5px rgba(2, 6, 23, 0.6)',
        zIndex: '40',
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul': {
        fontFamily:
          '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: '12px',
        maxHeight: '220px',
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
        padding: '4px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        color: '#E2E8F0',
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: '#2271B1',
        color: '#FFFFFF',
      },
      '.cm-completionLabel': {
        fontWeight: '500',
      },
      '.cm-completionMatchedText': {
        color: '#7DD3FC',
        fontWeight: '700',
        textDecoration: 'none',
      },
      '.cm-tooltip-autocomplete ul li[aria-selected] .cm-completionMatchedText': {
        color: '#FFFFFF',
        textDecoration: 'underline',
      },
      '.cm-completionDetail': {
        marginLeft: 'auto',
        color: '#94A3B8',
        fontSize: '11px',
        fontStyle: 'normal',
      },
      '.cm-tooltip-autocomplete ul li[aria-selected] .cm-completionDetail': {
        color: '#E0F2FE',
      },
      '.cm-completionInfo': {
        backgroundColor: '#0F172A',
        border: '1px solid #334155',
        borderRadius: '6px',
        color: '#CBD5E1',
        padding: '8px 10px',
        fontSize: '11.5px',
        lineHeight: '1.45',
        maxWidth: '280px',
      },
      '.cm-panels': {
        backgroundColor: '#0B1120',
        color: '#E2E8F0',
        borderTop: '1px solid #1E293B',
      },
      '.cm-searchMatch': {
        backgroundColor: 'rgba(251, 191, 36, 0.28)',
        outline: '1px solid rgba(251, 191, 36, 0.55)',
      },
    },
    { dark: true }
  );
}

export function SmartCodeEditor({
  id,
  testId,
  value,
  language,
  readOnly = false,
  ariaLabel,
  minHeight = '260px',
  maxHeight,
  placeholder,
  onChange,
  onLockedAttempt,
}: SmartCodeEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  const languageCompRef = useRef(new Compartment());
  const readOnlyCompRef = useRef(new Compartment());
  const themeCompRef = useRef(new Compartment());
  const ariaCompRef = useRef(new Compartment());

  const onChangeRef = useRef(onChange);
  const onLockedAttemptRef = useRef(onLockedAttempt);
  const languageRef = useRef<CodeLanguage>(language);
  const readOnlyRef = useRef<boolean>(readOnly);

  onChangeRef.current = onChange;
  onLockedAttemptRef.current = onLockedAttempt;
  languageRef.current = language;
  readOnlyRef.current = readOnly;

  const hasPhpOpenTag = language === 'php' && /<\?php/i.test(value);
  const lineCount = value ? value.split('\n').length : 1;

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const smartCompletionSource = (
      context: CompletionContext
    ): CompletionResult | null => {
      if (readOnlyRef.current) return null;
      const docText = context.state.doc.toString();
      const pos = context.pos;
      const result = getContextCompletions(languageRef.current, docText, pos);
      if (result.items.length === 0) return null;

      if (!context.explicit && result.from === pos) {
        const beforeTwo = docText.slice(Math.max(0, pos - 2), pos);
        const beforeOne = docText.slice(Math.max(0, pos - 1), pos);
        const isTriggerBoundary =
          beforeTwo === '->' ||
          beforeTwo === '--' ||
          beforeOne === '.' ||
          beforeOne === "'" ||
          beforeOne === '"' ||
          beforeOne === '$';
        if (!isTriggerBoundary) {
          return null;
        }
      }

      const options: Completion[] = result.items.map((item) => ({
        label: item.label,
        type: mapKindToCmType(item.kind),
        detail: item.detail,
        info: item.info,
        apply: item.apply ?? item.label,
        boost: item.boost,
      }));

      return {
        from: result.from,
        options,
        validFor: /^[\w$@:-]*$/,
      };
    };

    const startState = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        highlightSelectionMatches(),
        syntaxHighlighting(darkSlateHighlightStyle, { fallback: true }),
        themeCompRef.current.of(buildDarkEditorTheme(minHeight, maxHeight)),
        languageCompRef.current.of(buildLanguageExtension(language, hasPhpOpenTag)),
        readOnlyCompRef.current.of([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
        ariaCompRef.current.of(
          EditorView.contentAttributes.of({
            'aria-label': ariaLabel,
            spellcheck: 'false',
          })
        ),
        autocompletion({
          override: [smartCompletionSource],
          activateOnTyping: true,
          maxRenderedOptions: 14,
          icons: true,
        }),
        ...(placeholder ? [placeholderExt(placeholder)] : []),
        keymap.of([
          ...closeBracketsKeymap,
          ...completionKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !readOnlyRef.current) {
            onChangeRef.current?.(update.state.doc.toString());
          }
        }),
        EditorView.domEventHandlers({
          keydown: (event) => {
            if (
              readOnlyRef.current &&
              !event.metaKey &&
              !event.ctrlKey &&
              !event.altKey &&
              event.key.length === 1
            ) {
              onLockedAttemptRef.current?.();
            }
            return false;
          },
        }),
      ],
    });

    const view = new EditorView({
      state: startState,
      parent,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; prop updates flow through compartments and doc sync below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconfigure language mode when language or PHP opening tag presence changes
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: languageCompRef.current.reconfigure(
        buildLanguageExtension(language, hasPhpOpenTag)
      ),
    });
  }, [language, hasPhpOpenTag]);

  // Reconfigure read-only / editable state
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompRef.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
  }, [readOnly]);

  // Reconfigure height theme when sizing props change
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompRef.current.reconfigure(
        buildDarkEditorTheme(minHeight, maxHeight)
      ),
    });
  }, [minHeight, maxHeight]);

  // Reconfigure accessible label
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: ariaCompRef.current.reconfigure(
        EditorView.contentAttributes.of({
          'aria-label': ariaLabel,
          spellcheck: 'false',
        })
      ),
    });
  }, [ariaLabel]);

  // Sync external document value changes (file switches, resets, snapshots)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: {
          from: 0,
          to: currentDoc.length,
          insert: value,
        },
      });
    }
  }, [value]);

  return (
    <div
      id={id}
      data-testid={testId ?? id ?? 'smart-code-editor'}
      data-language={language}
      data-readonly={String(readOnly)}
      className="bg-[#0F172A] border border-slate-800 rounded-md overflow-hidden"
    >
      <div ref={containerRef} className={readOnly ? 'opacity-95' : ''} />
      <div className="px-3 py-1.5 bg-[#0B1120] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-sky-400 font-medium">{LANGUAGE_DISPLAY[language]}</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="tabular-nums">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <div className="text-slate-400 whitespace-nowrap">
          {readOnly ? 'Read-only locked' : 'Smart autocomplete · Ctrl+Space'}
        </div>
      </div>
    </div>
  );
}

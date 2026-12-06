import { useMemo, useState } from 'react';
import { CalendarDays, Check, Copy, Plus } from 'lucide-react';
import {
  SHORTCODE_CATALOG,
  evaluateShortcodes,
} from '../../utils/dateShortcodeEngine';

interface DateShortcodesTabProps {
  shortcodesInMenus: boolean;
  shortcodesInWidgets: boolean;
  onUpdateShortcodeSettings: (patch: {
    shortcodesInMenus?: boolean;
    shortcodesInWidgets?: boolean;
  }) => void;
  onNotify: (message: string) => void;
}

const PRESET_TEMPLATES: Array<{ label: string; template: string }> = [
  {
    label: 'Footer Copyright',
    template: '[cc] [cy] [site_title]. All Rights Reserved.',
  },
  {
    label: 'Year Range',
    template: '[cyy year="2020"] [site_title] [tm]',
  },
  {
    label: 'Full Date + Next Year',
    template: 'Published [dmy format="F j, Y"] · Renewal year: [y offset="+1"]',
  },
  {
    label: 'Support Footer w/ IP',
    template: '[cy] [site_title] [r] · Client IP: [show_user_ip]',
  },
];

export function DateShortcodesTab({
  shortcodesInMenus,
  shortcodesInWidgets,
  onUpdateShortcodeSettings,
  onNotify,
}: DateShortcodesTabProps) {
  const [template, setTemplate] = useState(PRESET_TEMPLATES[0].template);
  const [siteTitle, setSiteTitle] = useState('Northwind Studio');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const previewNow = useMemo(() => new Date(), []);
  const renderedOutput = useMemo(
    () =>
      evaluateShortcodes(template, {
        now: previewNow,
        siteTitle,
        visitorIp: '203.0.113.42',
      }),
    [template, siteTitle, previewNow]
  );

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
      onNotify(`Copied "${text}" to clipboard.`);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleInsertTag = (snippet: string) => {
    setTemplate((prev) => (prev.trim() ? `${prev} ${snippet}` : snippet));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Shortcode Playground */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#2271B1]" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Live Shortcode Playground
                </h2>
                <p className="text-xs text-slate-500">
                  Test dynamic year, date, offset, copyright symbol, and IP shortcodes before pasting
                  into WordPress.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_TEMPLATES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setTemplate(preset.template)}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="shortcode-playground-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Shortcode Template
              </label>
              <textarea
                id="shortcode-playground-input"
                rows={3}
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="shortcode-site-title"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Preview Site Title ([site_title])
              </label>
              <input
                id="shortcode-site-title"
                type="text"
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
              />
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span>Rendered WordPress Output</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(template, 'playground-template')}
                  className="inline-flex items-center gap-1 text-[#2271B1] hover:underline font-sans font-semibold"
                >
                  {copiedKey === 'playground-template' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy Shortcode
                    </>
                  )}
                </button>
              </div>
              <div
                data-testid="shortcode-rendered-output"
                className="text-sm font-semibold text-slate-900 leading-relaxed"
              >
                {renderedOutput}
              </div>
            </div>
          </div>

          {/* Menu & Widget Execution Checkboxes */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="text-xs font-semibold text-slate-900">
              WordPress Filter Placement (Baked into PHP)
            </div>
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={shortcodesInMenus}
                onChange={(e) =>
                  onUpdateShortcodeSettings({ shortcodesInMenus: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Enable shortcodes in Navigation Menus &amp; Titles
                </strong>
                <span className="block text-slate-500 mt-0.5">
                  Hooks <code className="font-mono">wp_nav_menu_items</code>,{' '}
                  <code className="font-mono">nav_menu_item_title</code>, and{' '}
                  <code className="font-mono">the_title</code>.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={shortcodesInWidgets}
                onChange={(e) =>
                  onUpdateShortcodeSettings({ shortcodesInWidgets: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Enable shortcodes in Classic Widgets &amp; Footer Areas
                </strong>
                <span className="block text-slate-500 mt-0.5">
                  Hooks <code className="font-mono">widget_text</code> and{' '}
                  <code className="font-mono">widget_title</code>.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Right: Shortcode Reference Table */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Supported Shortcodes</h2>
              <p className="text-xs text-slate-500">
                Click Insert to append any shortcode into the playground above.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {SHORTCODE_CATALOG.length} tags
            </span>
          </div>

          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Shortcode</th>
                  <th className="py-2.5 px-3 font-semibold">Live Output</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {SHORTCODE_CATALOG.map((item) => {
                  const evaluated = evaluateShortcodes(item.example, {
                    now: previewNow,
                    siteTitle,
                    visitorIp: '203.0.113.42',
                  });
                  return (
                    <tr key={item.tag} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-semibold text-slate-900">{item.example}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{item.description}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                        {evaluated}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleInsertTag(item.example)}
                            aria-label={`Insert ${item.example}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#2271B1] bg-slate-100 hover:bg-slate-200 rounded"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            Insert
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(item.example, item.tag)}
                            aria-label={`Copy ${item.example}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            {copiedKey === item.tag ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

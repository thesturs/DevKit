import { useState } from 'react';
import {
  AlertTriangle,
  MessageSquareOff,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { DisableCommentsMode } from '../../types/plugin';

interface DisableCommentsTabProps {
  mode: DisableCommentsMode;
  postTypes: string[];
  blockRestXmlRpc: boolean;
  hideUi: boolean;
  disableFeedsPingbacks: boolean;
  removeAvatars: boolean;
  onUpdateSettings: (patch: {
    disableCommentsMode?: DisableCommentsMode;
    disableCommentsPostTypes?: string[];
    disableCommentsRestXmlRpc?: boolean;
    disableCommentsHideUi?: boolean;
    disableCommentsFeedsPingbacks?: boolean;
    disableCommentsRemoveAvatars?: boolean;
  }) => void;
  onNotify: (message: string) => void;
}

const POST_TYPE_OPTIONS = [
  { key: 'post', label: 'Posts', detail: 'Blog articles & news entries' },
  { key: 'page', label: 'Pages', detail: 'Static landing & company pages' },
  { key: 'attachment', label: 'Media Attachments', detail: 'Image & file attachment pages' },
  { key: 'product', label: 'WooCommerce Products', detail: 'Storefront product reviews' },
];

interface CommentBucket {
  scope: 'post' | 'page' | 'product' | 'spam' | 'pingback';
  label: string;
  count: number;
}

const INITIAL_COMMENT_INVENTORY: CommentBucket[] = [
  { scope: 'post', label: 'Blog Post Comments', count: 48 },
  { scope: 'page', label: 'Page Comments', count: 7 },
  { scope: 'product', label: 'WooCommerce Product Reviews', count: 19 },
  { scope: 'spam', label: 'Spam & Trashed Comments', count: 312 },
  { scope: 'pingback', label: 'Pingbacks & Trackbacks', count: 24 },
];

export function DisableCommentsTab({
  mode,
  postTypes,
  blockRestXmlRpc,
  hideUi,
  disableFeedsPingbacks,
  removeAvatars,
  onUpdateSettings,
  onNotify,
}: DisableCommentsTabProps) {
  const [inventory, setInventory] = useState<CommentBucket[]>(INITIAL_COMMENT_INVENTORY);
  const [deleteScope, setDeleteScope] = useState<string>('spam');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const totalComments = inventory.reduce((sum, item) => sum + item.count, 0);

  const togglePostType = (key: string) => {
    const exists = postTypes.includes(key);
    const next = exists ? postTypes.filter((pt) => pt !== key) : [...postTypes, key];
    onUpdateSettings({ disableCommentsPostTypes: next });
  };

  const getTargetDeleteCount = (): number => {
    if (deleteScope === 'all') return totalComments;
    return inventory.find((b) => b.scope === deleteScope)?.count ?? 0;
  };

  const handleConfirmDelete = () => {
    const countToDelete = getTargetDeleteCount();
    if (countToDelete === 0) {
      setConfirmingDelete(false);
      onNotify('No comments exist in the selected scope.');
      return;
    }

    setInventory((prev) =>
      prev.map((bucket) =>
        deleteScope === 'all' || bucket.scope === deleteScope
          ? { ...bucket, count: 0 }
          : bucket
      )
    );
    setConfirmingDelete(false);
    onNotify(
      `Permanently deleted ${countToDelete.toLocaleString()} comments and cleaned orphaned commentmeta.`
    );
  };

  const targetCount = getTargetDeleteCount();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Disable Scope & Hardening Checkboxes */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="pb-3 border-b border-slate-200 flex items-center gap-2">
            <MessageSquareOff className="h-4 w-4 text-[#2271B1]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Disable Comments Scope &amp; Spam Hardening
              </h2>
              <p className="text-xs text-slate-500">
                Settings below compile directly into <code className="font-mono">class-disable-comments.php</code>.
              </p>
            </div>
          </div>

          {/* Mode Radio Selector */}
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold text-slate-800 mb-1">
              Comment Blocking Mode
            </legend>

            <label
              className={`flex items-start gap-3 p-3.5 border rounded-md cursor-pointer transition-colors ${
                mode === 'everywhere'
                  ? 'border-[#2271B1] bg-[#2271B1]/5'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100/70'
              }`}
            >
              <input
                type="radio"
                name="disable-comments-mode"
                value="everywhere"
                checked={mode === 'everywhere'}
                onChange={() => onUpdateSettings({ disableCommentsMode: 'everywhere' })}
                className="mt-0.5 h-4 w-4 border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
              />
              <span className="text-xs">
                <strong className="block font-semibold text-slate-900">
                  Everywhere (Entire Website)
                </strong>
                <span className="block text-slate-600 mt-0.5">
                  Globally disables comments across all post types and hides comment UI throughout
                  WordPress Admin.
                </span>
              </span>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 border rounded-md cursor-pointer transition-colors ${
                mode === 'post-types'
                  ? 'border-[#2271B1] bg-[#2271B1]/5'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100/70'
              }`}
            >
              <input
                type="radio"
                name="disable-comments-mode"
                value="post-types"
                checked={mode === 'post-types'}
                onChange={() => onUpdateSettings({ disableCommentsMode: 'post-types' })}
                className="mt-0.5 h-4 w-4 border-slate-300 text-[#2271B1] focus:ring-[#2271B1]"
              />
              <span className="text-xs">
                <strong className="block font-semibold text-slate-900">
                  On Specific Post Types Only
                </strong>
                <span className="block text-slate-600 mt-0.5">
                  Selectively disable comments on chosen post types (for example, disable on Pages
                  and Media while keeping WooCommerce Product reviews open).
                </span>
              </span>
            </label>
          </fieldset>

          {/* Per-Post-Type Checkboxes when mode === 'post-types' */}
          {mode === 'post-types' && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
              <div className="text-xs font-semibold text-slate-800">
                Select Post Types to Disable Comments On
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {POST_TYPE_OPTIONS.map((pt) => (
                  <label
                    key={pt.key}
                    className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded cursor-pointer text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={postTypes.includes(pt.key)}
                      onChange={() => togglePostType(pt.key)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1]"
                    />
                    <span>
                      <strong className="block font-semibold text-slate-900">{pt.label}</strong>
                      <span className="block text-[11px] text-slate-500">{pt.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Cleanup & API Hardening Toggles */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="text-xs font-semibold text-slate-900">
              API Blocking, Admin Cleanup &amp; Feed Controls
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={blockRestXmlRpc}
                onChange={(e) =>
                  onUpdateSettings({ disableCommentsRestXmlRpc: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1]"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Block comments via WordPress REST API &amp; XML-RPC
                </strong>
                <span className="block text-slate-500 mt-0.5">
                  Unsets <code className="font-mono">/wp/v2/comments</code> and removes{' '}
                  <code className="font-mono">wp.newComment</code> /{' '}
                  <code className="font-mono">pingback.ping</code> methods.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hideUi}
                onChange={(e) => onUpdateSettings({ disableCommentsHideUi: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1]"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Hide Comments menu, admin bar bubble &amp; dashboard widget
                </strong>
                <span className="block text-slate-500 mt-0.5">
                  Removes <code className="font-mono">edit-comments.php</code>, strips the admin bar
                  icon, and redirects direct visits safely.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={disableFeedsPingbacks}
                onChange={(e) =>
                  onUpdateSettings({ disableCommentsFeedsPingbacks: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1]"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Disable comment RSS/Atom feeds &amp; X-Pingback headers
                </strong>
                <span className="block text-slate-500 mt-0.5">
                  Stops <code className="font-mono">do_feed_rss2_comments</code> and removes trackback
                  discovery headers.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={removeAvatars}
                onChange={(e) =>
                  onUpdateSettings({ disableCommentsRemoveAvatars: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2271B1]"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Remove Gravatar / avatar display &amp; hide Discussion settings page
                </strong>
                <span className="block text-slate-500 mt-0.5">
                  Filters <code className="font-mono">pre_option_show_avatars</code> to 0 and hides{' '}
                  <code className="font-mono">Settings &rarr; Discussion</code>.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Right: Bulk Delete Existing Comments */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Delete Existing Comments
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Purge legacy comments, spam, or pingbacks and clean orphaned{' '}
                <code className="font-mono">wp_commentmeta</code>.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {totalComments.toLocaleString()} total
            </span>
          </div>

          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2 px-5 font-semibold">Comment Group</th>
                <th className="py-2 px-5 font-semibold text-right">Stored Rows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {inventory.map((bucket) => (
                <tr key={bucket.scope} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-5 text-slate-800">{bucket.label}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums font-medium text-slate-900">
                    {bucket.count.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="p-5 border-t border-slate-200 space-y-3.5">
            <div>
              <label
                htmlFor="delete-comments-scope"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Deletion Target
              </label>
              <select
                id="delete-comments-scope"
                value={deleteScope}
                onChange={(e) => {
                  setDeleteScope(e.target.value);
                  setConfirmingDelete(false);
                }}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
              >
                <option value="spam">Spam &amp; Trashed Comments Only</option>
                <option value="pingback">Pingbacks &amp; Trackbacks Only</option>
                <option value="post">Blog Post Comments</option>
                <option value="page">Page Comments</option>
                <option value="product">WooCommerce Product Reviews</option>
                <option value="all">Everywhere (Delete All Comments Permanently)</option>
              </select>
            </div>

            {confirmingDelete ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-md space-y-2.5 text-xs">
                <div className="flex items-start gap-2 text-amber-950">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Permanently delete{' '}
                    <strong className="font-mono tabular-nums">
                      {targetCount.toLocaleString()}
                    </strong>{' '}
                    comments? This action cannot be undone on a live WordPress database.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                  >
                    Confirm Permanent Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={targetCount === 0}
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white border border-slate-300 hover:bg-red-50 disabled:text-slate-400 disabled:hover:bg-white rounded-md whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete Selected ({targetCount.toLocaleString()})
                </button>

                {totalComments < 410 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInventory(INITIAL_COMMENT_INVENTORY);
                      onNotify('Restored sample comment inventory counts.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset Preview
                  </button>
                )}
              </div>
            )}

            <div className="flex items-start gap-2 text-xs text-slate-600 pt-1">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Requires <code className="font-mono">manage_options</code> + nonce validation and
                uses allowlisted scopes with <code className="font-mono">$wpdb-&gt;prepare()</code>.
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

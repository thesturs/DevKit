import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { SAMPLE_WP_USERS, type SampleWpUserAccount } from '../../data/devkitDemoData';
import type { SwitchBackBarPosition } from '../../types/plugin';

interface UserSwitchingTabProps {
  switchBackBarPosition: SwitchBackBarPosition;
  onChangeBarPosition: (position: SwitchBackBarPosition) => void;
  onNotify: (message: string) => void;
}

export function UserSwitchingTab({
  switchBackBarPosition,
  onChangeBarPosition,
  onNotify,
}: UserSwitchingTabProps) {
  const adminAccount = SAMPLE_WP_USERS[0];
  const [activeUser, setActiveUser] = useState<SampleWpUserAccount | null>(adminAccount);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');

  const isSwitched = switchedOff || (activeUser !== null && activeUser.id !== adminAccount.id);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_WP_USERS.filter((user) => {
      if (roleFilter !== 'All' && user.role !== roleFilter) return false;
      if (!q) return true;
      return (
        user.displayName.toLowerCase().includes(q) ||
        user.username.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        user.role.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, roleFilter]);

  const handleSwitchTo = (user: SampleWpUserAccount) => {
    setSwitchedOff(false);
    setActiveUser(user);
    onNotify(
      `Switched session to ${user.displayName} (${user.role}). Signed HttpOnly switch-back cookie retained.`
    );
  };

  const handleSwitchOff = () => {
    setSwitchedOff(true);
    setActiveUser(null);
    onNotify(
      'Switched Off: viewing site as an anonymous logged-out visitor while retaining Switch Back cookie.'
    );
  };

  const handleSwitchBack = () => {
    setSwitchedOff(false);
    setActiveUser(adminAccount);
    onNotify(`Switched back to ${adminAccount.displayName} and cleared temporary switch cookie.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: WordPress Users Table */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Users &rarr; All Users (Switch To Preview)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Adds nonced <strong className="text-slate-700">Switch To</strong> row actions in
                WordPress Admin for accounts you have <code className="font-mono">edit_user</code>{' '}
                permission to manage.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {filteredUsers.length} accounts
            </span>
          </div>

          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <label htmlFor="user-switch-search" className="sr-only">
                Search WordPress users
              </label>
              <Search
                className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="user-switch-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, username, or email..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-[#2271B1] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="user-switch-role" className="sr-only">
                Filter users by role
              </label>
              <select
                id="user-switch-role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-[#2271B1] focus:outline-none"
              >
                <option value="All">All Roles</option>
                <option value="Administrator">Administrator</option>
                <option value="Shop Manager">Shop Manager</option>
                <option value="Editor">Editor</option>
                <option value="Customer">Customer</option>
                <option value="Subscriber">Subscriber</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-5 font-semibold">User</th>
                  <th className="py-2.5 px-3 font-semibold">Role</th>
                  <th className="py-2.5 px-3 font-semibold">Admin Bar</th>
                  <th className="py-2.5 px-5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsers.map((user) => {
                  const isCurrent = !switchedOff && activeUser?.id === user.id;
                  return (
                    <tr
                      key={user.id}
                      className={isCurrent ? 'bg-[#2271B1]/5' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 px-5">
                        <div className="font-semibold text-slate-900">
                          {user.displayName}
                          {isCurrent ? ' (Active)' : ''}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          @{user.username} · {user.email}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium whitespace-nowrap">
                        {user.role}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {user.adminBarVisible ? 'Shown' : 'Hidden on frontend'}
                      </td>
                      <td className="py-3 px-5 text-right">
                        {isCurrent ? (
                          <span className="font-mono text-[11px] text-[#135E96] font-semibold whitespace-nowrap">
                            Current Session
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSwitchTo(user)}
                            aria-label={`Switch to ${user.displayName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#2271B1] bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
                          >
                            <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                            Switch To
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Active Session & Floating Frontend Switch Back Bar */}
        <div className="xl:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Simulated WordPress Session</h2>
              {isSwitched ? (
                <span className="text-xs font-semibold text-amber-700">Switched Session</span>
              ) : (
                <span className="text-xs font-semibold text-emerald-700">Original Admin</span>
              )}
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                {switchedOff ? (
                  <>
                    <UserX className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>Logged-Out Anonymous Visitor (Switched Off)</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4 text-[#2271B1]" aria-hidden="true" />
                    <span>
                      {activeUser?.displayName} · {activeUser?.role}
                    </span>
                  </>
                )}
              </div>
              <div className="text-xs text-slate-600">
                {switchedOff
                  ? 'Viewing cached public pages with zero logged-in capabilities while your signed switch-back cookie stays active.'
                  : `Effective capabilities: ${activeUser?.capabilities.join(', ')}`}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isSwitched ? (
                <button
                  type="button"
                  onClick={handleSwitchBack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2271B1] hover:bg-[#135E96] rounded-md whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Switch Back to {adminAccount.displayName}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSwitchOff}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Switch Off (Test Logged-Out View)
                </button>
              )}
            </div>

            {/* Frontend Floating Bar Setting */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <label
                htmlFor="switch-bar-position"
                className="block text-xs font-semibold text-slate-700"
              >
                Floating Frontend Switch Back Bar (Baked into PHP)
              </label>
              <select
                id="switch-bar-position"
                value={switchBackBarPosition}
                onChange={(e) =>
                  onChangeBarPosition(e.target.value as SwitchBackBarPosition)
                }
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:border-[#2271B1] focus:outline-none"
              >
                <option value="bottom-left">Bottom-left floating bar (Recommended)</option>
                <option value="bottom-right">Bottom-right floating bar</option>
                <option value="disabled">Admin bar &amp; notices only (No frontend bar)</option>
              </select>
            </div>

            {/* Visual Preview of the Frontend Floating Switch Back Bar */}
            <div className="border border-slate-200 rounded-md bg-slate-50 p-4 min-h-[112px] flex flex-col justify-between">
              <div className="text-[11px] font-mono text-slate-500">
                Frontend Visitor Viewport Preview
              </div>
              {isSwitched && switchBackBarPosition !== 'disabled' ? (
                <div
                  className={`flex ${
                    switchBackBarPosition === 'bottom-right' ? 'justify-end' : 'justify-start'
                  } mt-4`}
                >
                  <button
                    type="button"
                    onClick={handleSwitchBack}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md shadow-sm whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Switch back to {adminAccount.displayName}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-3">
                  {switchBackBarPosition === 'disabled'
                    ? 'Floating frontend bar is disabled; Switch Back links still appear in WP Admin notices and toolbar.'
                    : 'Click "Switch To" on any account or "Switch Off" to preview the floating Switch Back bar.'}
                </p>
              )}
            </div>

            <div className="flex items-start gap-2 text-xs text-slate-600">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Uses HMAC-SHA256 signed <code className="font-mono">HttpOnly</code> cookies bound to{' '}
                <code className="font-mono">wp_salt(&apos;auth&apos;)</code> and verifies per-user
                WordPress nonces on every switch.
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

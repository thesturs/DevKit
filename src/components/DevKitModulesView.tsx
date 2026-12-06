import { useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Bug,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  FileCode2,
  FolderLock,
  MessageSquareOff,
  SlidersHorizontal,
} from 'lucide-react';
import type { DevKitModuleKey, PluginBuildConfig } from '../types/plugin';
import {
  DEVKIT_MODULE_DESCRIPTORS,
  countEnabledDevKitModules,
} from '../utils/devkitPhpModules';
import { CodeSnippetsTab } from './devkit/CodeSnippetsTab';
import { DateShortcodesTab } from './devkit/DateShortcodesTab';
import { DebugLogTab, SystemInfoCronTab } from './devkit/DebugSystemTabs';
import { DisableCommentsTab } from './devkit/DisableCommentsTab';
import {
  MaintenanceDbTab,
  WpContentFileManagerTab,
} from './devkit/FileManagerMaintenanceTabs';
import { UserSwitchingTab } from './devkit/UserSwitchingTab';

interface DevKitModulesViewProps {
  config: PluginBuildConfig;
  generatedFileCount: number;
  onToggleModule: (key: DevKitModuleKey) => void;
  onSetAllModules: (enabled: boolean) => void;
  onUpdateConfig: (patch: Partial<PluginBuildConfig>) => void;
  onNavigateBuilder: () => void;
  onNotify: (message: string) => void;
}

const TAB_ICONS: Record<DevKitModuleKey, typeof FileCode2> = {
  codeSnippets: FileCode2,
  debugLog: Bug,
  systemInfoCron: Activity,
  fileManager: FolderLock,
  maintenanceDb: Database,
  userSwitching: ArrowLeftRight,
  dateShortcodes: CalendarDays,
  disableComments: MessageSquareOff,
};

export function DevKitModulesView({
  config,
  generatedFileCount,
  onToggleModule,
  onSetAllModules,
  onUpdateConfig,
  onNavigateBuilder,
  onNotify,
}: DevKitModulesViewProps) {
  const [activeTab, setActiveTab] = useState<DevKitModuleKey>('codeSnippets');
  const [packagingOpen, setPackagingOpen] = useState(false);

  const totalModules = DEVKIT_MODULE_DESCRIPTORS.length;
  const enabledCount = countEnabledDevKitModules(config.modules);
  const activeDescriptor =
    DEVKIT_MODULE_DESCRIPTORS.find((m) => m.key === activeTab) ?? DEVKIT_MODULE_DESCRIPTORS[0];
  const isCurrentTabEnabled = config.modules[activeTab];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            DevKit Developer Modules
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Configure and preview the 8 optional toolkit modules packaged alongside the core Bulk Plugins &amp; Themes Installer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPackagingOpen((v) => !v)}
            aria-expanded={packagingOpen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              Packaging ({enabledCount}/{totalModules})
            </span>
            {packagingOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onNavigateBuilder}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            PHP Source ({generatedFileCount})
          </button>
        </div>
      </div>

      {/* Collapsible Modular Packaging Drawer (keeps workspace immediately above the fold) */}
      {packagingOpen && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
            <span className="text-xs font-semibold text-slate-800">
              Include or omit modules from exported WordPress plugin .zip
            </span>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSetAllModules(true)}
                className="px-2 py-1 font-medium text-[#2271B1] hover:bg-slate-200/60 rounded whitespace-nowrap"
              >
                Enable All ({totalModules}/{totalModules})
              </button>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => onSetAllModules(false)}
                className="px-2 py-1 font-medium text-slate-600 hover:bg-slate-200/60 rounded whitespace-nowrap"
              >
                Core Installer Only (0/{totalModules})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200">
            {DEVKIT_MODULE_DESCRIPTORS.map((mod) => {
              const checked = config.modules[mod.key];
              return (
                <label
                  key={mod.key}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                    checked ? 'bg-white hover:bg-slate-50/80' : 'bg-slate-50 hover:bg-slate-100/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{mod.shortLabel}</div>
                    <div className="font-mono text-[11px] text-slate-500 truncate" title={mod.phpFile}>
                      {mod.phpFile.replace('includes/', '')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleModule(mod.key)}
                    aria-label={`Include ${mod.label} in exported plugin`}
                    className="h-4 w-4 rounded border-slate-300 text-[#2271B1] focus:ring-[#2271B1] shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </section>
      )}

      {/* Horizontal Module Navigation Tabs */}
      <div className="space-y-3">
        <div
          role="tablist"
          aria-label="DevKit module interactive previews"
          className="flex items-center gap-0.5 border-b border-slate-200 overflow-x-auto"
        >
          {DEVKIT_MODULE_DESCRIPTORS.map((mod) => {
            const Icon = TAB_ICONS[mod.key];
            const active = activeTab === mod.key;
            const included = config.modules[mod.key];
            return (
              <button
                key={mod.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(mod.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#2271B1] text-[#135E96] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? 'text-[#2271B1]' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{mod.shortLabel}</span>
                {!included && (
                  <span className="font-mono text-[10px] text-slate-400">(off)</span>
                )}
              </button>
            );
          })}
        </div>

        {!isCurrentTabEnabled && (
          <div className="px-4 py-2 bg-slate-100 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <span>
              <strong className="font-semibold text-slate-900">{activeDescriptor.label}</strong> is
              excluded from your downloaded plugin .zip.
            </span>
            <button
              type="button"
              onClick={() => onToggleModule(activeTab)}
              className="font-semibold text-[#2271B1] hover:underline whitespace-nowrap"
            >
              Include Module in .ZIP
            </button>
          </div>
        )}

        {activeTab === 'codeSnippets' && (
          <CodeSnippetsTab
            storageFolder={config.snippetsStorageFolder}
            autoDisableOnError={config.snippetsAutoDisableOnError}
            onUpdateSnippetSettings={(patch) => onUpdateConfig(patch)}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'debugLog' && <DebugLogTab onNotify={onNotify} />}

        {activeTab === 'systemInfoCron' && <SystemInfoCronTab onNotify={onNotify} />}

        {activeTab === 'fileManager' && <WpContentFileManagerTab onNotify={onNotify} />}

        {activeTab === 'maintenanceDb' && (
          <MaintenanceDbTab
            maintenanceHeading={config.maintenanceHeading}
            maintenanceMessage={config.maintenanceMessage}
            onUpdateMaintenance={(patch) => onUpdateConfig(patch)}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'userSwitching' && (
          <UserSwitchingTab
            switchBackBarPosition={config.switchBackBarPosition}
            onChangeBarPosition={(pos) => onUpdateConfig({ switchBackBarPosition: pos })}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'dateShortcodes' && (
          <DateShortcodesTab
            shortcodesInMenus={config.shortcodesInMenus}
            shortcodesInWidgets={config.shortcodesInWidgets}
            onUpdateShortcodeSettings={(patch) => onUpdateConfig(patch)}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'disableComments' && (
          <DisableCommentsTab
            mode={config.disableCommentsMode}
            postTypes={config.disableCommentsPostTypes}
            blockRestXmlRpc={config.disableCommentsRestXmlRpc}
            hideUi={config.disableCommentsHideUi}
            disableFeedsPingbacks={config.disableCommentsFeedsPingbacks}
            removeAvatars={config.disableCommentsRemoveAvatars}
            onUpdateSettings={(patch) => onUpdateConfig(patch)}
            onNotify={onNotify}
          />
        )}
      </div>
    </div>
  );
}

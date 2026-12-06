export type PluginSource = 'upload' | 'favorites' | 'search' | 'preset';

export type PackageType = 'wporg' | 'custom-zip';

export type WpItemType = 'plugin' | 'theme';

export interface InstalledPackageStatus {
  status: 'active' | 'installed';
  version?: string;
  isParentTheme?: boolean;
}

export type InstalledStatusMap = Record<string, InstalledPackageStatus>;

export type DevKitModuleKey =
  | 'codeSnippets'
  | 'debugLog'
  | 'systemInfoCron'
  | 'fileManager'
  | 'maintenanceDb'
  | 'userSwitching'
  | 'dateShortcodes'
  | 'disableComments';

export interface DevKitModulesConfig {
  codeSnippets: boolean;
  debugLog: boolean;
  systemInfoCron: boolean;
  fileManager: boolean;
  maintenanceDb: boolean;
  userSwitching: boolean;
  dateShortcodes: boolean;
  disableComments: boolean;
}

export type InstallStatus =
  | 'queued'
  | 'downloading'
  | 'installing'
  | 'activating'
  | 'installed'
  | 'already-installed'
  | 'error';

export interface WpPluginInfo {
  slug: string;
  name: string;
  version: string;
  author: string;
  shortDescription: string;
  activeInstalls: number;
  rating: number; // 0 to 100 as returned by WP.org
  numRatings: number;
  testedUpTo: string;
  requiresPhp: string;
  lastUpdated: string;
  wpOrgUrl: string;
  downloadLink: string;
  verifiedOnWpOrg: boolean;
  itemType?: WpItemType;
  packageType?: PackageType;
  customZipUrl?: string;
}

export interface QueuedPlugin extends WpPluginInfo {
  source: PluginSource;
  activate: boolean;
  status: InstallStatus;
  statusMessage?: string;
  installedAt?: string;
}

export interface ParsedPluginEntry {
  slug: string;
  itemType: WpItemType;
  packageType: PackageType;
  customZipUrl?: string;
  activate?: boolean;
  rawLine: string;
  lineNumber: number;
}

export interface InvalidListLine {
  rawLine: string;
  lineNumber: number;
  reason: string;
}

export interface ParsedListResult {
  entries: ParsedPluginEntry[];
  duplicates: string[];
  invalidLines: InvalidListLine[];
  totalLines: number;
  detectedFormat: 'txt' | 'csv' | 'json';
}

export type SwitchBackBarPosition = 'bottom-left' | 'bottom-right' | 'disabled';
export type DisableCommentsMode = 'everywhere' | 'post-types';

export interface PluginBuildConfig {
  pluginName: string;
  pluginSlug: string;
  pluginUri: string;
  version: string;
  author: string;
  authorUri: string;
  description: string;
  menuParent: 'plugins.php' | 'tools.php';
  capability: 'install_plugins' | 'manage_options';
  defaultActivate: boolean;
  includePresetBundle: boolean;
  defaultFavoritesUser: string;
  allowCsvUpload: boolean;
  allowJsonUpload: boolean;
  allowDirectZipUrls: boolean;
  defaultOverwriteActive: boolean;
  maintenanceHeading: string;
  maintenanceMessage: string;
  switchBackBarPosition: SwitchBackBarPosition;
  shortcodesInMenus: boolean;
  shortcodesInWidgets: boolean;
  disableCommentsMode: DisableCommentsMode;
  disableCommentsPostTypes: string[];
  disableCommentsRestXmlRpc: boolean;
  disableCommentsHideUi: boolean;
  disableCommentsFeedsPingbacks: boolean;
  disableCommentsRemoveAvatars: boolean;
  snippetsStorageFolder: string;
  snippetsAutoDisableOnError: boolean;
  modules: DevKitModulesConfig;
}

export interface GeneratedPluginFile {
  path: string;
  language: 'php' | 'js' | 'css' | 'txt';
  content: string;
  summary: string;
}

export interface StarterStack {
  id: string;
  name: string;
  description: string;
  slugs: string[];
  themeSlugs?: string[];
}

export interface InstallLogEntry {
  id: string;
  timestamp: string;
  slug: string;
  itemType?: WpItemType;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

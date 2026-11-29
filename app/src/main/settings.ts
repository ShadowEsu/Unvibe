/**
 * Persisted app settings (main process). Separate file from the learning store so wiping
 * learning data never touches preferences. Applies OS-level side effects (login item).
 */
import { app } from 'electron';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DEFAULT_LOCAL_AI_PROVIDER, normalizeLocalAiProvider, type LocalAiProviderId } from './localAi';
import type { ExplanationLevel } from '../core/protocol';
import { LOGIN_LAUNCH_ARG } from '../core/loginItem';
import type { SpotsByDisplay } from './spots';

export type BarPosition = 'top-center' | 'bottom-center' | 'top-right' | 'bottom-right';
export type BarVisibility = 'always' | 'during-review';
export type BarSize = 'small' | 'medium' | 'large';
export type InactiveBehavior = 'fade' | 'hide';
export type ThemePreference = 'system' | 'light' | 'dark';
/** Comfortable keeps the standard sizes; Compact uses smaller text and tighter rows (mono.css `[data-density="compact"]`). */
export type Density = 'comfortable' | 'compact';

export interface FeatureFlags {
  changeBrief: boolean;
  whyExists: boolean;
  voice: boolean;
  teachBack: boolean;
  live: boolean;
  teamKnowledge: boolean;
  githubTeams: boolean;
  localModels: boolean;
}

export const DEFAULT_FEATURES: FeatureFlags = {
  changeBrief: true,
  whyExists: true,
  voice: false,
  teachBack: true,
  live: false,
  teamKnowledge: false,
  githubTeams: false,
  localModels: false,
};

function mergeFeatures(loaded?: Partial<FeatureFlags>): FeatureFlags {
  return { ...DEFAULT_FEATURES, ...loaded };
}

/** Bump when a release should re-show onboarding for existing installs. */
const SETTINGS_REVISION = 8;
/** Separately migrates the Island's default behavior without restarting onboarding. */
const ISLAND_BEHAVIOR_REVISION = 4;
/** Keeps the editor-owned ⌘U migration separate from product onboarding. */
const IDE_BRIDGE_SHORTCUT_REVISION = 2;
/** Moves the former default widths (204, and 216/232 before them) to the A Rail's open 216 px; custom widths stay. */
const SIDEBAR_DENSITY_REVISION = 3;
/** Moves Windows installs off Ctrl+U, which belongs to the editor bridge and other apps. */
const WINDOWS_SHORTCUT_REVISION = 1;
/**
 * Turns setup progress off once for every existing install (Security): it used to start on, and
 * settings are saved whole, so a stored `true` does not mean the person chose it.
 */
const SETUP_PROGRESS_REVISION = 1;

const IS_WIN = process.platform === 'win32';
/**
 * Ctrl+U is a global grab on Windows and Linux (it steals the key from every app — terminals,
 * browsers' view-source — and from the VS Code / Cursor bridge, which binds ctrl+u there), so
 * both get a free chord instead. Mac apps use ⌘ for their own shortcuts, so Control+U is free there.
 */
const DEFAULT_SHORTCUT = process.platform === 'darwin' ? 'Control+U' : 'Control+Alt+U';

export interface Settings {
  /** Internal — when lower than SETTINGS_REVISION, onboarded is reset once. */
  settingsRevision?: number;
  /** Internal — migrates the former system-default appearance to light once. */
  appearanceRevision?: number;
  /** Internal — tracks the top-attached, always-available Island migration. */
  islandBehaviorRevision?: number;
  /** Internal — tracks the editor bridge shortcut migration. */
  ideBridgeShortcutRevision?: number;
  /** Internal — tracks the compact companion sidebar migration. */
  sidebarDensityRevision?: number;
  /** Internal — tracks the Windows Ctrl+U → Ctrl+Alt+U shortcut migration. */
  windowsShortcutRevision?: number;
  /** Internal — tracks the one-time switch of setup progress to off (SETUP_PROGRESS_REVISION). */
  setupProgressRevision?: number;
  onboarded: boolean;
  /** Electron accelerator for the cross-app fallback. ⌘U belongs to the IDE bridge. */
  shortcut: string;
  barPosition: BarPosition;
  /** Keep the learning strip available between reviews, or only show it during a review. */
  barVisibility: BarVisibility;
  /** Expand the learning strip into a small recent-learning preview on hover. */
  barHoverPreview: boolean;
  /** Intent delay before a pointer opens the Island (120–600ms). */
  barHoverDelayMs: number;
  /** Compact Island scale. Medium matches a Mac notch. */
  barSize: BarSize;
  /** Follow the display under the pointer when positioning the learning strip. */
  followActiveDisplay: boolean;
  /** Locally synthesized UI cues. Never records or plays remote audio. */
  soundEffects: boolean;
  /** The ascii-sharks ocean on a cold launch of the companion (Design r2-motion SPEC §2.1). Local canvas only. */
  startAnimation: boolean;
  /** Local UI-sound gain (0–1). */
  soundVolume: number;
  /** A restrained synthesized voice; no remote audio is used. */
  soundStyle: 'soft' | 'pixel';
  /** Settings › Panel › "When I click away": fade the panel to 22 % (default), or hide it and keep its state. */
  inactiveBehavior: InactiveBehavior;
  launchAtLogin: boolean;
  theme: ThemePreference;
  /** Text and row size in the main window and the overlay. */
  density: Density;
  /** Theme was set in Settings (or by the panel's one-time moon migration), so migrations leave it alone. */
  themeChosen?: true;
  /** Starting depth for new explanations. Users can still change it in every review. */
  defaultExplanationLevel: ExplanationLevel;
  notifications: boolean;
  quietHours: { enabled: boolean; start: string; end: string }; // "HH:MM"
  /**
   * Where the person last left the overlay and the floating Island, per display id (screen coordinates of the
   * window's, or the Island pill's, top-left). Written only by main when a drag or an arrow key moves them; read
   * through spots.ts savedSpot, which keeps them inside an attached display (Security A3, 0.1.54).
   */
  overlaySpots?: SpotsByDisplay;
  islandSpots?: SpotsByDisplay;
  /** Local greeting name for chat. Falls back to the Mac account name. */
  displayName: string;
  /** Optional local profile email. Not required to use the app. */
  profileEmail: string;
  /** Prefer the user's own local API key instead of Unvibe cloud AI. */
  useOwnAi: boolean;
  /** Provider for local BYOK calls (cheap default model per provider). */
  aiProvider: LocalAiProviderId;
  /** @deprecated Legacy field — migrated into aiProvider. */
  aiModel?: string;
  /** Last folder used for git-diff / nearby-file Pro features. */
  lastProjectRoot?: string;
  /** Keep the Library as Markdown files in this folder (chosen in a system dialog). Unset means off. */
  libraryFolder?: string;
  /** Companion sidebar width in pixels. */
  sidebarWidth: number;
  /** Fold the companion's left side to its 56 px rail (Mono's A Rail; ⌘\ / Ctrl+\). */
  sidebarHidden: boolean;
  /** Hide the companion's 296 px right side on the pages that have one (⇧⌘\ / Ctrl+Shift+\). */
  rightPaneHidden: boolean;
  /** Local 8 character gift code when the Mac is not signed in. */
  giftCode: string;
  /** Incomplete B2B work stays behind flags so existing users keep the current loop. */
  features: FeatureFlags;
  /** ISO timestamp while Live mode is snoozed. */
  liveSnoozeUntil?: string;
  /**
   * Send setup progress (instrumentation spec 5 and 10): one date each for setup
   * finished, Accessibility allowed, signed in and similar steps, tied to the random install ID.
   * Off until the person turns it on. The first-run "Where did you hear about Unvibe?" answer is
   * not covered: typing it is its own opt-in (progress.ts `answerHeardFrom`).
   */
  shareSetupProgress: boolean;
  /** The first explanation of the user's own code is saved, so the companion's paste step is gone for good. */
  ownCodeExplained?: true;
  /** Pro: also send up to 2 files the selected code imports. Off until the person turns it on (Security U13). */
  nearbyFiles: boolean;
}

const DEFAULTS: Settings = {
  settingsRevision: SETTINGS_REVISION,
  appearanceRevision: 2,
  islandBehaviorRevision: ISLAND_BEHAVIOR_REVISION,
  ideBridgeShortcutRevision: IDE_BRIDGE_SHORTCUT_REVISION,
  sidebarDensityRevision: SIDEBAR_DENSITY_REVISION,
  windowsShortcutRevision: WINDOWS_SHORTCUT_REVISION,
  setupProgressRevision: SETUP_PROGRESS_REVISION,
  onboarded: false,
  shortcut: DEFAULT_SHORTCUT,
  // Windows has no notch to attach to; a floating pill above the taskbar reads better.
  barPosition: IS_WIN ? 'bottom-center' : 'top-center',
  // Keep the Island available over full-screen editors; it stays compact until asked.
  barVisibility: 'always',
  barHoverPreview: true,
  barHoverDelayMs: 160,
  barSize: 'medium',
  followActiveDisplay: true,
  soundEffects: true,
  startAnimation: true,
  soundVolume: 0.3,
  soundStyle: 'soft',
  inactiveBehavior: 'fade',
  launchAtLogin: false,
  theme: 'light',
  density: 'comfortable',
  defaultExplanationLevel: 'intermediate',
  displayName: '',
  profileEmail: '',
  notifications: true,
  quietHours: { enabled: false, start: '22:00', end: '08:00' },
  useOwnAi: false,
  aiProvider: DEFAULT_LOCAL_AI_PROVIDER,
  sidebarWidth: 216,
  sidebarHidden: false,
  rightPaneHidden: false,
  giftCode: '',
  features: DEFAULT_FEATURES,
  shareSetupProgress: false,
  nearbyFiles: false,
};

class SettingsStore {
  private data: Settings;
  private file: string;
  /** True once after a SETTINGS_REVISION bump so setup can be refreshed without deleting learning. */
  private freshStart = false;

  constructor() {
    this.file = path.join(app.getPath('userData'), 'unvibe-settings.json');
    let loaded: Partial<Settings> = {};
    try {
      loaded = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Settings>;
    } catch {
      /* first run */
    }
    const needsOnboardingReset = (loaded.settingsRevision ?? 0) < SETTINGS_REVISION;
    // ⌘U is owned by the VS Code / Cursor bridge: it reads the editor selection directly,
    // rather than asking macOS to synthesize Copy in another process. Move only the legacy
    // default so deliberately customised shortcuts remain untouched.
    const needsIdeShortcutMigration = (loaded.ideBridgeShortcutRevision ?? 0) < IDE_BRIDGE_SHORTCUT_REVISION &&
      (loaded.shortcut === 'CommandOrControl+U' || loaded.shortcut === 'CommandOrControl+Alt+U');
    const needsLightDefault = (loaded.appearanceRevision ?? 0) < 2;
    // Only migrate the exact former defaults. Deliberate custom settings stay intact.
    const needsFullscreenIsland = (loaded.islandBehaviorRevision ?? 0) < ISLAND_BEHAVIOR_REVISION &&
      loaded.barVisibility === 'during-review';
    const needsIslandRevision = (loaded.islandBehaviorRevision ?? 0) < ISLAND_BEHAVIOR_REVISION;
    const needsTopIsland = needsIslandRevision && !IS_WIN &&
      (loaded.barPosition === undefined || loaded.barPosition === 'bottom-center');
    const needsIslandTiming = needsIslandRevision &&
      (loaded.barHoverDelayMs === undefined || loaded.barHoverDelayMs === 220);
    const needsSidebarDensity = (loaded.sidebarDensityRevision ?? 0) < SIDEBAR_DENSITY_REVISION &&
      (loaded.sidebarWidth === undefined || loaded.sidebarWidth === 204 || loaded.sidebarWidth === 232);
    // Only the former defaults move; a deliberately chosen shortcut stays as it is.
    const needsWindowsShortcut = IS_WIN && (loaded.windowsShortcutRevision ?? 0) < WINDOWS_SHORTCUT_REVISION &&
      (loaded.shortcut === 'Control+U' || loaded.shortcut === 'CommandOrControl+U');
    const needsSetupProgressOff = (loaded.setupProgressRevision ?? 0) < SETUP_PROGRESS_REVISION;
    // 'dim', 'stay' and 'collapse' came before overlay B's Fade / Hide; the dimmed-opacity slider went with them.
    const loadedBehavior: string | undefined = loaded.inactiveBehavior;
    const needsClickAwayMigration = loadedBehavior !== undefined && loadedBehavior !== 'fade' && loadedBehavior !== 'hide';
    const hadOpacitySlider = 'widgetOpacityInactive' in loaded;
    this.freshStart = needsOnboardingReset;
    const aiProvider = normalizeLocalAiProvider(
      loaded.aiProvider ?? loaded.aiModel ?? DEFAULT_LOCAL_AI_PROVIDER,
    );
    this.data = {
      ...DEFAULTS,
      ...loaded,
      quietHours: { ...DEFAULTS.quietHours, ...loaded.quietHours },
      aiProvider,
      density: loaded.density === 'compact' ? 'compact' : 'comfortable',
      features: mergeFeatures(loaded.features),
      settingsRevision: SETTINGS_REVISION,
      appearanceRevision: 2,
      islandBehaviorRevision: ISLAND_BEHAVIOR_REVISION,
      ideBridgeShortcutRevision: IDE_BRIDGE_SHORTCUT_REVISION,
      sidebarDensityRevision: SIDEBAR_DENSITY_REVISION,
      windowsShortcutRevision: WINDOWS_SHORTCUT_REVISION,
      setupProgressRevision: SETUP_PROGRESS_REVISION,
      ...(needsSetupProgressOff ? { shareSetupProgress: false } : {}),
      ...(needsLightDefault ? { theme: 'light' as const } : {}),
      ...(needsFullscreenIsland
        ? { barVisibility: 'always' as const, barHoverPreview: true }
        : {}),
      ...(needsTopIsland ? { barPosition: 'top-center' as const, barHoverPreview: true } : {}),
      ...(needsIslandTiming ? { barHoverDelayMs: 160 } : {}),
      // Older builds dimmed (or kept solid, or collapsed) the panel on blur; overlay B fades it (Design ruling e).
      ...(needsClickAwayMigration ? { inactiveBehavior: 'fade' as const } : {}),
      ...(needsOnboardingReset ? { onboarded: false } : {}),
      ...(needsIdeShortcutMigration ? { shortcut: DEFAULT_SHORTCUT } : {}),
      ...(needsWindowsShortcut ? { shortcut: DEFAULT_SHORTCUT } : {}),
      ...(needsSidebarDensity ? { sidebarWidth: 216 } : {}),
    };
    // Fresh placement for the new onboarding cohort.
    if (needsOnboardingReset) {
      delete this.data.overlaySpots;
      delete this.data.islandSpots;
    }
    delete this.data.aiModel;
    Reflect.deleteProperty(this.data, 'widgetOpacityInactive');
    // 0.1.54: the overlay's one remembered spot became one per display (overlaySpots).
    Reflect.deleteProperty(this.data, 'lastWidgetBounds');
    this.data.sidebarWidth = Math.min(340, Math.max(168, Math.round(this.data.sidebarWidth || DEFAULTS.sidebarWidth)));
    if (needsOnboardingReset || needsLightDefault || needsFullscreenIsland || needsIslandRevision || needsIdeShortcutMigration || needsWindowsShortcut || needsSidebarDensity || needsSetupProgressOff || needsClickAwayMigration || hadOpacitySlider || loaded.aiProvider !== aiProvider || loaded.aiModel) this.persist();
  }

  all(): Settings {
    return this.data;
  }

  /** Consume the one-shot migration flag. Learning/account data must remain untouched. */
  takeFreshStart(): boolean {
    const v = this.freshStart;
    this.freshStart = false;
    return v;
  }

  private persist(): void {
    try {
      this.write();
    } catch {
      /* best-effort */
    }
  }

  private write(data: Settings = this.data): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(data), { mode: 0o600 });
  }

  /**
   * Account deletion: forget the person's name, email, gift code and project folder, and stop
   * using the API key that deletion removes. App preferences stay. Throws when the file can't be saved,
   * so deletion never reports these as gone while they are still on disk.
   */
  forgetPerson(): void {
    // Save first: when the file can't be written, memory keeps matching what is on disk.
    const next: Settings = { ...this.data, displayName: '', profileEmail: '', giftCode: '', useOwnAi: false };
    delete next.lastProjectRoot;
    this.write(next);
    this.data = next;
  }

  /**
   * Erase everything (and account deletion): forget the project folder, the Library folder and that
   * the user's own code was explained. The Markdown files already in that folder are the person's and
   * stay. Throws when the file can't be saved.
   */
  forgetLocalWork(): void {
    const next: Settings = { ...this.data };
    delete next.lastProjectRoot;
    delete next.libraryFolder;
    delete next.ownCodeExplained;
    this.write(next);
    this.data = next;
  }

  /** Only main sets this, from the folder the person picked in the system dialog; undefined stops writing. */
  setLibraryFolder(folder: string | undefined): void {
    const next: Settings = { ...this.data };
    if (folder) next.libraryFolder = folder;
    else delete next.libraryFolder;
    this.write(next);
    this.data = next;
  }

  set(patch: Partial<Settings>): Settings {
    const nextProvider = patch.aiProvider !== undefined
      ? normalizeLocalAiProvider(patch.aiProvider)
      : patch.aiModel !== undefined
        ? normalizeLocalAiProvider(patch.aiModel)
        : undefined;
    const hoverDelay = patch.barHoverDelayMs === undefined
      ? undefined
      : Math.min(600, Math.max(120, Math.round(patch.barHoverDelayMs / 20) * 20));
    const soundVolume = patch.soundVolume === undefined
      ? undefined
      : Math.min(1, Math.max(0, patch.soundVolume));
    const soundStyle = patch.soundStyle === 'pixel' ? 'pixel' : patch.soundStyle === 'soft' ? 'soft' : undefined;
    const barSize = patch.barSize === 'small' || patch.barSize === 'large' || patch.barSize === 'medium' ? patch.barSize : undefined;
    const sidebarWidth = patch.sidebarWidth === undefined
      ? undefined
      : Math.min(340, Math.max(168, Math.round(patch.sidebarWidth)));
    const displayName = patch.displayName === undefined
      ? undefined
      : String(patch.displayName).replace(/\s+/g, ' ').trim().slice(0, 48);
    const profileEmail = patch.profileEmail === undefined
      ? undefined
      : String(patch.profileEmail).trim().slice(0, 120);
    this.data = {
      ...this.data,
      ...patch,
      quietHours: { ...this.data.quietHours, ...patch.quietHours },
      features: mergeFeatures({ ...this.data.features, ...patch.features }),
      ...(nextProvider ? { aiProvider: nextProvider } : {}),
      ...(hoverDelay !== undefined ? { barHoverDelayMs: hoverDelay } : {}),
      ...(soundVolume !== undefined ? { soundVolume } : {}),
      ...(soundStyle ? { soundStyle } : {}),
      ...(barSize ? { barSize } : {}),
      ...(sidebarWidth !== undefined ? { sidebarWidth } : {}),
      ...(displayName !== undefined ? { displayName } : {}),
      ...(profileEmail !== undefined ? { profileEmail } : {}),
      // Only Fade or Hide; anything else keeps the current choice.
      inactiveBehavior: patch.inactiveBehavior === 'hide' || patch.inactiveBehavior === 'fade' ? patch.inactiveBehavior : this.data.inactiveBehavior,
      // Only Comfortable or Compact; anything else keeps the current choice.
      density: patch.density === 'compact' || patch.density === 'comfortable' ? patch.density : this.data.density,
      ...(patch.theme !== undefined ? { themeChosen: true as const } : {}),
    };
    delete this.data.aiModel;
    this.persist();
    if (patch.launchAtLogin !== undefined) applyLoginItem(this.data.launchAtLogin);
    return this.data;
  }

  /** True when notifications should be suppressed right now (quiet hours). */
  inQuietHours(now = new Date()): boolean {
    const q = this.data.quietHours;
    if (!q.enabled) return false;
    const cur = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = q.start.split(':').map(Number);
    const [eh, em] = q.end.split(':').map(Number);
    const s = sh * 60 + sm;
    const e = eh * 60 + em;
    return s <= e ? cur >= s && cur < e : cur >= s || cur < e; // handles overnight ranges
  }
}

/**
 * Where the OS login item points. Windows passes LOGIN_LAUNCH_ARG so a login launch starts quietly;
 * reading the item back needs the same path and args.
 */
function loginItemTarget(): { path?: string; args?: string[] } {
  if (!IS_WIN) return {};
  // The portable build runs from a temp extraction; the login item must start the .exe itself.
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  return portable ? { path: portable, args: [LOGIN_LAUNCH_ARG] } : { args: [LOGIN_LAUNCH_ARG] };
}

/** Registers (or removes) the OS login item. macOS and Windows only. */
export function applyLoginItem(openAtLogin: boolean): void {
  if (process.platform !== 'darwin' && !IS_WIN) return;
  app.setLoginItemSettings({ openAtLogin, ...loginItemTarget() });
}

/** The OS's own view of the login item, which may differ from the setting. */
export function loginItemState(): Electron.LoginItemSettings {
  return app.getLoginItemSettings(loginItemTarget());
}

let singleton: SettingsStore | null = null;
export function settings(): SettingsStore {
  if (!singleton) singleton = new SettingsStore();
  return singleton;
}

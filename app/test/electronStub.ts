/**
 * Minimal Electron stand-in for unit tests that import main-process modules.
 * Every network call through `net.fetch` is recorded and fails the way an offline computer does (nothing reached a
 * server), so a test can prove nothing was sent, and `networkFetch` still falls through to a test's own `fetch`.
 */
import { tmpdir } from 'node:os';

export const netCalls: string[] = [];

export const net = {
  fetch: async (input: string | URL | Request): Promise<Response> => {
    netCalls.push(String(input instanceof Request ? input.url : input));
    throw new Error('net::ERR_INTERNET_DISCONNECTED');
  },
};

export const app = {
  getPath: (): string => tmpdir(),
  isPackaged: false,
  getVersion: (): string => '0.0.0-test',
};

export const safeStorage = {
  isEncryptionAvailable: (): boolean => false,
  encryptString: (value: string): Buffer => Buffer.from(value),
  decryptString: (value: Buffer): string => value.toString(),
};

/** windows.ts imports these; unit tests never open a window, so any real use fails loudly. */
export class BrowserWindow {
  constructor() {
    throw new Error('Windows are not available in tests.');
  }

  static getAllWindows(): BrowserWindow[] {
    return [];
  }

  static fromWebContents(): null {
    return null;
  }
}

const testDisplay = () => ({ id: 1, bounds: { x: 0, y: 0, width: 1600, height: 1000 }, workArea: { x: 0, y: 0, width: 1600, height: 1000 } });

/** One 1600 × 1000 display, under the pointer, for code that keeps a window on its screen (window drag tests). */
export const screen = {
  getPrimaryDisplay: () => testDisplay(),
  getDisplayNearestPoint: () => testDisplay(),
  getAllDisplays: () => [testDisplay()],
  getCursorScreenPoint: () => ({ x: 800, y: 500 }),
};

/** The OS appearance: light in tests (the companion's Windows title-bar colours read it). */
export const nativeTheme = {
  shouldUseDarkColors: false,
  on: () => nativeTheme,
};

export const shell = {
  openExternal: async (): Promise<never> => {
    throw new Error('Opening external links is disabled in tests.');
  },
};

/** macOS notifications: nothing is subscribed in tests. */
export const systemPreferences = {
  subscribeWorkspaceNotification: (): number => 0,
};

/** Tests inject their own clipboard readers; touching the real one fails loudly. */
export const clipboard = {
  readText: (): never => {
    throw new Error('The clipboard is not available in tests.');
  },
  writeText: (): never => {
    throw new Error('The clipboard is not available in tests.');
  },
};

/** Records what was cleared from the default session (renderer storage, HTTP cache). */
export const sessionCalls: Array<{ call: 'clearStorageData' | 'clearCache'; options?: Electron.ClearStorageDataOptions }> = [];

export const session = {
  defaultSession: {
    clearStorageData: async (options?: Electron.ClearStorageDataOptions): Promise<void> => {
      sessionCalls.push({ call: 'clearStorageData', options });
    },
    clearCache: async (): Promise<void> => {
      sessionCalls.push({ call: 'clearCache' });
    },
  },
};

/** OS notifications: each one shown is recorded, and a test clicks it with `click()`. */
export const shownNotifications: Notification[] = [];

export class Notification {
  private readonly handlers = new Map<string, () => void>();

  constructor(readonly options: { title?: string; body?: string; silent?: boolean }) {}

  static isSupported(): boolean {
    return true;
  }

  on(event: string, handler: () => void): this {
    this.handlers.set(event, handler);
    return this;
  }

  show(): void {
    shownNotifications.push(this);
  }

  click(): void {
    this.handlers.get('click')?.();
  }
}

export const powerMonitor = {
  on: () => powerMonitor,
};

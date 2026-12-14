/**
 * Browser persistence for the demo only. No API or secrets are required.
 * The original v9 keys and data are intentionally preserved.
 */
export const browserStorage = {
  getItem(key: string): string | null { return window.localStorage.getItem(key); },
  setItem(key: string, value: string): void { window.localStorage.setItem(key, value); },
  removeItem(key: string): void { window.localStorage.removeItem(key); },
};

import { describe, expect, it, jest } from '@jest/globals';

import { DEFAULT_SETTINGS, sanitizeSettings } from '@/state/SettingsContext';

// Hoisted above the imports by babel-jest: keeps storage's native module out of the test.
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: {} }));

describe('sanitizeSettings: swapTiles', () => {
  it('defaults to off, including for settings saved before the option existed', () => {
    expect(DEFAULT_SETTINGS.swapTiles).toBe(false);
    expect(sanitizeSettings({ theme: 'dark', haptics: false }).swapTiles).toBe(false);
  });

  it('keeps a stored boolean and rejects anything else', () => {
    expect(sanitizeSettings({ swapTiles: true }).swapTiles).toBe(true);
    expect(sanitizeSettings({ swapTiles: 'yes' }).swapTiles).toBe(false);
  });
});

describe('sanitizeSettings: showDefinitions', () => {
  it('defaults to off, including for settings saved without it', () => {
    expect(DEFAULT_SETTINGS.showDefinitions).toBe(false);
    expect(sanitizeSettings({ theme: 'dark' }).showDefinitions).toBe(false);
  });

  it('keeps a stored boolean and rejects anything else', () => {
    expect(sanitizeSettings({ showDefinitions: true }).showDefinitions).toBe(true);
    expect(sanitizeSettings({ showDefinitions: 'yes' }).showDefinitions).toBe(false);
  });
});

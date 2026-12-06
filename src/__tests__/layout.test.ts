import { describe, expect, it } from '@jest/globals';

import { isRoomy } from '@/layout';

describe('isRoomy', () => {
  it('is true for tablets in either orientation and false for phones', () => {
    expect(isRoomy({ width: 1032, height: 1376 })).toBe(true);
    expect(isRoomy({ width: 1376, height: 1032 })).toBe(true);
    expect(isRoomy({ width: 744, height: 1133 })).toBe(true);
    expect(isRoomy({ width: 402, height: 874 })).toBe(false);
  });

  it('turns on at a 600pt shorter side', () => {
    expect(isRoomy({ width: 600, height: 900 })).toBe(true);
    expect(isRoomy({ width: 599, height: 1000 })).toBe(false);
  });

  it('gives a narrow iPad Split View window the phone layout', () => {
    expect(isRoomy({ width: 320, height: 1024 })).toBe(false);
  });
});

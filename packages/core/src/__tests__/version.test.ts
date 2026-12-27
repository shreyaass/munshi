import { describe, expect, it } from 'vitest';
import { isNewerVersion } from '../version.js';

describe('isNewerVersion', () => {
  it('compares major, minor, and patch numbers accurately', () => {
    expect(isNewerVersion('v1.3.1', 'v1.2.0')).toBe(true);
    expect(isNewerVersion('v1.3.2', 'v1.3.1')).toBe(true);
    expect(isNewerVersion('v1.10.0', 'v1.9.9')).toBe(true);
    expect(isNewerVersion('v2.0.0', 'v1.99.99')).toBe(true);
    expect(isNewerVersion('1.3.2-rc1', '1.3.1')).toBe(true);
  });

  it('returns false when candidate is equal or older', () => {
    expect(isNewerVersion('v1.3.1', 'v1.3.1')).toBe(false);
    expect(isNewerVersion('v1.2.0', 'v1.3.1')).toBe(false);
    expect(isNewerVersion('v1.3.0', 'v1.3.1')).toBe(false);
    expect(isNewerVersion('', 'v1.3.1')).toBe(false);
  });
});

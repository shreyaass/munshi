import { describe, expect, it } from 'vitest';
import {
  buildChromeIntentUrl,
  buildConnectLinks,
  extractAppsScriptDeploymentId,
  isAndroidUserAgent,
  normalizeConnectUrl,
  parseConnectInput,
} from '../connect.js';

describe('connect helpers', () => {
  const SAMPLE_ID = 'AKfycbz9xQwErTyUiOpAsDfGhJkLzXcVbNm1234567890_AbC';
  const SAMPLE_EXEC = `https://script.google.com/macros/s/${SAMPLE_ID}/exec`;
  const SAMPLE_DEV = `https://script.google.com/macros/s/${SAMPLE_ID}/dev`;
  const SAMPLE_TOKEN = 'aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ5aB6c';

  it('extracts and normalizes deployment IDs and /exec URLs', () => {
    expect(extractAppsScriptDeploymentId(SAMPLE_EXEC)).toBe(SAMPLE_ID);
    expect(extractAppsScriptDeploymentId(SAMPLE_DEV)).toBeNull();
    expect(normalizeConnectUrl(SAMPLE_ID)).toEqual({ url: SAMPLE_EXEC });
    expect(normalizeConnectUrl(SAMPLE_DEV)).toEqual({ url: SAMPLE_DEV, isDevUrl: true });
  });

  it('builds compact web, apk, and pair code links using deployment ID', () => {
    const links = buildConnectLinks(SAMPLE_EXEC, SAMPLE_TOKEN);
    expect(links).not.toBeNull();
    expect(links?.webUrl).toBe(
      `https://munshi.shreyaas.workers.dev/#/connect?d=${SAMPLE_ID}&t=${SAMPLE_TOKEN}`,
    );
    expect(links?.apkUrl).toBe(`munshi://connect?d=${SAMPLE_ID}&t=${SAMPLE_TOKEN}`);
    expect(links?.pairCode).toBe(links?.apkUrl);
  });

  it('parses web hash connect URLs, munshi:// links, raw queries, and JSON payloads', () => {
    const links = buildConnectLinks(SAMPLE_EXEC, SAMPLE_TOKEN)!;

    expect(parseConnectInput(links.webUrl)).toEqual({
      url: SAMPLE_EXEC,
      token: SAMPLE_TOKEN,
      isDevUrl: undefined,
    });
    expect(parseConnectInput(links.apkUrl)).toEqual({
      url: SAMPLE_EXEC,
      token: SAMPLE_TOKEN,
      isDevUrl: undefined,
    });
    expect(parseConnectInput(`d=${SAMPLE_ID}&t=${SAMPLE_TOKEN}`)).toEqual({
      url: SAMPLE_EXEC,
      token: SAMPLE_TOKEN,
      isDevUrl: undefined,
    });
    expect(
      parseConnectInput(JSON.stringify({ url: SAMPLE_EXEC, token: SAMPLE_TOKEN })),
    ).toEqual({
      url: SAMPLE_EXEC,
      token: SAMPLE_TOKEN,
      isDevUrl: undefined,
    });
  });

  it('flags accidental /dev URLs inside connect payloads', () => {
    const parsed = parseConnectInput(`munshi://connect?u=${encodeURIComponent(SAMPLE_DEV)}&t=${SAMPLE_TOKEN}`);
    expect(parsed?.isDevUrl).toBe(true);
    expect(parsed?.url).toBe(SAMPLE_DEV);
    expect(parsed?.token).toBe(SAMPLE_TOKEN);
  });

  it('detects Android phones & tablets and builds Chrome intent URLs', () => {
    expect(
      isAndroidUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
      ),
    ).toBe(true);
    expect(
      isAndroidUserAgent(
        'Mozilla/5.0 (Linux; Android 13; SM-X900) AppleWebKit/537.36 Safari/537.36',
      ),
    ).toBe(true);
    expect(
      isAndroidUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0'),
    ).toBe(false);
    expect(isAndroidUserAgent('', true)).toBe(true);

    expect(buildChromeIntentUrl('https://sheets.new')).toBe(
      'intent://sheets.new/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fsheets.new;end',
    );
  });
});

import { Capacitor } from '@capacitor/core';
import { buildChromeIntentUrl, isAndroidUserAgent } from '@em/core';

/**
 * Centralized Google Sheet onboarding links.
 *
 * When a published read-only Master Template Google Sheet is configured in
 * `MASTER_SHEET_COPY_URL` (e.g. `https://docs.google.com/spreadsheets/d/<ID>/copy`),
 * Step 1 switches automatically to 1-Click "Make a Copy" (zero code pasting).
 */
export const MASTER_SHEET_COPY_URL = '';

export const SHEETS_NEW_URL = 'https://sheets.new';
export const TEMPLATE_XLSX_URL =
  'https://github.com/shreyaass/munshi/raw/main/sheet/ExpenseManager-template.xlsx';
export const APPS_SCRIPT_GITHUB_URL =
  'https://github.com/shreyaass/munshi/blob/main/sheet/AppsScript.gs';
export const SETUP_GUIDE_URL =
  'https://github.com/shreyaass/munshi/blob/main/sheet/SETUP.md';

export { buildChromeIntentUrl };

/** Detects Android phones and tablets both inside the APK and in mobile/tablet browsers. */
export function isAndroidDevice(): boolean {
  const isNativeAndroid = Capacitor.getPlatform() === 'android';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return isAndroidUserAgent(ua, isNativeAndroid);
}

export const APPS_SCRIPT_EXEC_RE =
  /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]+)\/exec(?:\?.*)?$/;

export const APPS_SCRIPT_DEV_RE =
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/dev(?:\?.*)?$/;

export const DEPLOYMENT_ID_RE = /^[A-Za-z0-9_-]{20,}$/;

export const DEFAULT_MUNSHI_WEB_ORIGIN = 'https://munshi.shreyaas.workers.dev';

export interface ParsedConnectPayload {
  url?: string;
  token?: string;
  isDevUrl?: boolean;
}

export interface ConnectLinks {
  webUrl: string;
  apkUrl: string;
  pairCode: string;
}

/** Extracts the Apps Script deployment ID from a production `/exec` URL. */
export function extractAppsScriptDeploymentId(rawUrl: string): string | null {
  const match = APPS_SCRIPT_EXEC_RE.exec(rawUrl.trim());
  return match ? match[1] : null;
}

/** Expands a bare Apps Script deployment ID or full `/exec` URL into a normalized URL. */
export function normalizeConnectUrl(rawOrDeploymentId: string): { url?: string; isDevUrl?: boolean } {
  const clean = rawOrDeploymentId.trim();
  if (!clean) return {};
  if (APPS_SCRIPT_DEV_RE.test(clean)) return { url: clean, isDevUrl: true };
  if (APPS_SCRIPT_EXEC_RE.test(clean)) {
    const id = extractAppsScriptDeploymentId(clean);
    return id ? { url: `https://script.google.com/macros/s/${id}/exec` } : { url: clean };
  }
  if (DEPLOYMENT_ID_RE.test(clean)) {
    return { url: `https://script.google.com/macros/s/${clean}/exec` };
  }
  return { url: clean };
}

function readParamsFromSearch(search: string): ParsedConnectPayload | null {
  const clean = search.startsWith('?') ? search.slice(1) : search;
  if (!clean) return null;
  const params = new URLSearchParams(clean);
  const rawDeploy = params.get('d') ?? params.get('deploy') ?? params.get('id') ?? '';
  const rawUrl = params.get('u') ?? params.get('url') ?? '';
  const rawToken = params.get('t') ?? params.get('token') ?? '';

  if (!rawDeploy && !rawUrl && !rawToken) return null;

  const normalized = normalizeConnectUrl(rawUrl || rawDeploy);
  return {
    url: normalized.url,
    token: rawToken.trim() || undefined,
    isDevUrl: normalized.isDevUrl,
  };
}

/**
 * Parses a pasted 1-tap connect URL (`https://.../#/connect?d=...&t=...`),
 * deep link (`munshi://connect?d=...&t=...`), raw query (`d=...&t=...`), or JSON object.
 */
export function parseConnectInput(raw: string): ParsedConnectPayload | null {
  const text = raw.trim();
  if (!text) return null;

  // JSON format `{ "url": "...", "token": "..." }`
  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      const rawUrl = typeof obj.url === 'string' ? obj.url : typeof obj.d === 'string' ? obj.d : '';
      const rawToken =
        typeof obj.token === 'string' ? obj.token : typeof obj.t === 'string' ? obj.t : '';
      const normalized = normalizeConnectUrl(rawUrl);
      if (normalized.url || rawToken.trim()) {
        return {
          url: normalized.url,
          token: rawToken.trim() || undefined,
          isDevUrl: normalized.isDevUrl,
        };
      }
    } catch {
      // Fall through to URL/query parsing
    }
  }

  // `munshi://connect?...` or `https://.../#/connect?...` or `https://.../?...`
  const hashConnectIdx = text.indexOf('#/connect');
  if (hashConnectIdx >= 0) {
    const qIdx = text.indexOf('?', hashConnectIdx);
    if (qIdx >= 0) return readParamsFromSearch(text.slice(qIdx + 1));
  }

  const munshiIdx = text.toLowerCase().indexOf('munshi://connect');
  if (munshiIdx >= 0) {
    const qIdx = text.indexOf('?', munshiIdx);
    if (qIdx >= 0) return readParamsFromSearch(text.slice(qIdx + 1));
  }

  if (/^https?:\/\//i.test(text)) {
    const qIdx = text.indexOf('?');
    if (qIdx >= 0) {
      const parsed = readParamsFromSearch(text.slice(qIdx + 1));
      if (parsed) return parsed;
    }
    if (APPS_SCRIPT_EXEC_RE.test(text) || APPS_SCRIPT_DEV_RE.test(text)) {
      const normalized = normalizeConnectUrl(text);
      return { url: normalized.url, isDevUrl: normalized.isDevUrl };
    }
  }

  if (text.includes('=') && (text.includes('&') || /^[dut]=/i.test(text))) {
    const parsed = readParamsFromSearch(text);
    if (parsed) return parsed;
  }

  return null;
}

/** Builds compact 1-tap connect URLs and QR-friendly pair code for Web, PWA, and Android APK. */
export function buildConnectLinks(
  url: string,
  token: string,
  webOrigin = DEFAULT_MUNSHI_WEB_ORIGIN,
): ConnectLinks | null {
  const cleanUrl = url.trim();
  const cleanToken = token.trim();
  if (!cleanUrl || !cleanToken) return null;

  const params = new URLSearchParams();
  const deployId = extractAppsScriptDeploymentId(cleanUrl);
  if (deployId) {
    params.set('d', deployId);
  } else {
    params.set('u', cleanUrl);
  }
  params.set('t', cleanToken);

  const query = params.toString();
  const cleanOrigin = webOrigin.replace(/\/+$/, '');
  const webUrl = `${cleanOrigin}/#/connect?${query}`;
  const apkUrl = `munshi://connect?${query}`;

  return {
    webUrl,
    apkUrl,
    pairCode: apkUrl,
  };
}

/** Detects Android phones and tablets from user-agent string or Capacitor native platform flag. */
export function isAndroidUserAgent(userAgent: string, isNativeAndroid = false): boolean {
  if (isNativeAndroid) return true;
  return /Android/i.test(userAgent);
}

/**
 * Builds an Android `intent://` link targeting Google Chrome (`com.android.chrome`)
 * so opening `sheets.new` or Google Sheets `/copy` links stays in Chrome instead
 * of jumping into the Sheets mobile app (which hides Extensions -> Apps Script).
 */
export function buildChromeIntentUrl(targetUrl: string): string {
  try {
    const u = new URL(targetUrl);
    const scheme = u.protocol.replace(/:$/, '') || 'https';
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(targetUrl)};end`;
  } catch {
    return targetUrl;
  }
}

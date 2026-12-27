import { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { isNewerVersion } from '@em/core';
import { AutoCapture } from './autoCapture';

export const CURRENT_APP_VERSION = 'v2.0.0';
const GITHUB_REPO = 'shreyaass/munshi';
const CACHE_KEY = 'munshi_update_info';
const LAST_CHECK_KEY = 'munshi_update_last_checked';

export { isNewerVersion };

export interface UpdateInfo {
  version: string;
  tagName: string;
  name: string;
  publishedAt: string;
  notes: string;
  apkUrl: string;
  isNewer: boolean;
}

export async function fetchLatestRelease(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github.v3+json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`GitHub API error: ${res.statusText}`);
    }

    const data = await res.json();
    const tagName = data.tag_name || '';
    const apkAsset = Array.isArray(data.assets)
      ? data.assets.find((a: { name: string }) => a.name === 'munshi-app-release.apk') ||
        data.assets.find((a: { name: string }) => a.name.endsWith('.apk'))
      : null;

    const apkUrl =
      apkAsset?.browser_download_url ||
      `https://github.com/${GITHUB_REPO}/releases/latest/download/munshi-app-release.apk`;

    const isNewer = isNewerVersion(tagName, CURRENT_APP_VERSION);

    const info: UpdateInfo = {
      version: tagName.replace(/^v/, ''),
      tagName,
      name: data.name || tagName,
      publishedAt: data.published_at,
      notes: data.body || '',
      apkUrl,
      isNewer,
    };

    localStorage.setItem(CACHE_KEY, JSON.stringify(info));
    localStorage.setItem(LAST_CHECK_KEY, Date.now().toString());
    return info;
  } catch (err) {
    console.error('Failed to check for updates:', err);
    throw err;
  }
}

export function getCachedUpdate(): UpdateInfo | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    const parsed = JSON.parse(cached) as UpdateInfo;
    return {
      ...parsed,
      isNewer: isNewerVersion(parsed.tagName || parsed.version || '', CURRENT_APP_VERSION),
    };
  } catch {
    return null;
  }
}

export async function installApk(apkUrl: string): Promise<void> {
  // Hand off direct APK download to Chrome/system browser so Android downloads and
  // launches the package installer cleanly without REQUEST_INSTALL_PACKAGES flags.
  if (Capacitor.isNativePlatform()) {
    try {
      await AutoCapture.openInChrome({ url: apkUrl });
      return;
    } catch {
      window.open(apkUrl, '_system');
      return;
    }
  }
  const link = document.createElement('a');
  link.href = apkUrl;
  link.download = 'munshi-app-release.apk';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function useAppUpdate() {
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(() => getCachedUpdate());
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const hasUpdate = Boolean(
    updateInfo && isNewerVersion(updateInfo.tagName || updateInfo.version || '', CURRENT_APP_VERSION),
  );

  const checkForUpdates = useCallback(async (manual = false) => {
    setChecking(true);
    setError(null);
    setStatusMessage(null);
    try {
      const latest = await fetchLatestRelease();
      setUpdateInfo(latest);
      if (latest) {
        if (latest.isNewer) {
          setStatusMessage(`Update ${latest.tagName} is available!`);
        } else if (manual) {
          setStatusMessage(`Munshi is up to date (${CURRENT_APP_VERSION}).`);
        }
      } else if (manual) {
        setStatusMessage('No releases found.');
      }
    } catch (err) {
      if (manual) {
        setError(err instanceof Error ? err.message : 'Unable to check for updates.');
      }
    } finally {
      setChecking(false);
    }
  }, []);

  const triggerInstall = useCallback(async () => {
    const targetUrl =
      updateInfo?.apkUrl ||
      `https://github.com/${GITHUB_REPO}/releases/latest/download/munshi-app-release.apk`;

    setInstalling(true);
    setError(null);
    try {
      setStatusMessage('Opening APK download in Chrome…');
      await installApk(targetUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start installer.');
    } finally {
      setInstalling(false);
    }
  }, [updateInfo]);

  // Automatic silent check on mount if last check was > 1 hour ago
  useEffect(() => {
    const last = parseInt(localStorage.getItem(LAST_CHECK_KEY) || '0', 10);
    const oneHour = 60 * 60 * 1000;
    if (Date.now() - last > oneHour) {
      checkForUpdates(false);
    }
  }, [checkForUpdates]);

  return {
    currentVersion: CURRENT_APP_VERSION,
    updateInfo,
    hasUpdate,
    checking,
    installing,
    error,
    statusMessage,
    checkForUpdates,
    triggerInstall,
  };
}

import { useCallback, useEffect, useState } from 'react';
import {
  APPS_SCRIPT_EXEC_RE,
  SheetClient,
  SheetError,
  syncOnce,
  type Connection,
} from '@em/core';
import { newId } from '@em/core';
import { db } from './db';
import { setLocalMeta, store } from './repo';
import { sound } from './sound';

const CONN_KEY = 'em.connection.v1';
const DEVICE_KEY = 'em.device_id.v1';
const DEV_MOCK_RE = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/__mock\/?$/;

export interface StoredConnection extends Connection {
  connectedAt: string;
}

export interface ConnectValidationError {
  message: string;
  problems?: string[];
}

export function loadConnection(): StoredConnection | null {
  try {
    const raw = localStorage.getItem(CONN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredConnection;
    if (!parsed.url || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveConnection(conn: Connection): StoredConnection {
  const stored: StoredConnection = { ...conn, connectedAt: new Date().toISOString() };
  localStorage.setItem(CONN_KEY, JSON.stringify(stored));
  window.dispatchEvent(new Event(CONNECTION_EVENT));
  return stored;
}

export function clearConnection(): void {
  localStorage.removeItem(CONN_KEY);
  window.dispatchEvent(new Event(CONNECTION_EVENT));
}

/** Stable per-install id, used to attribute rows to a device. */
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = newId();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

const CONNECTION_EVENT = 'em:connection';

/** Validates `/exec` URL + token, runs initial sync, and returns the post-connect route. */
export async function verifyAndConnectSheet(
  rawUrl: string,
  rawToken: string,
  onConnected?: (conn: Connection) => void,
): Promise<{ destination: '/welcome' | '/dashboard'; problems: string[] }> {
  const cleanUrl = rawUrl.trim();
  const cleanToken = rawToken.trim();

  if (!cleanUrl || !cleanToken) {
    throw new Error('Both the Web App URL (/exec) and the Access Token are required.');
  }

  if (!APPS_SCRIPT_EXEC_RE.test(cleanUrl) && !(import.meta.env.DEV && DEV_MOCK_RE.test(cleanUrl))) {
    if (/\/dev(\?.*)?$/.test(cleanUrl)) {
      throw new Error(
        'That is a /dev test URL, which Google blocks for apps. Copy the production URL ending in /exec from Deploy → Manage deployments.',
      );
    }
    throw new Error(
      'That does not look like a Web App URL. It must end in /exec (https://script.google.com/macros/s/XXXX/exec).',
    );
  }

  try {
    const client = new SheetClient({ url: cleanUrl, token: cleanToken });
    const ping = await client.ping();

    if (!ping.ok && ping.problems.length === 0) {
      throw new Error(
        'The sheet responded, but Setup has not been run yet. Run Munshi → 1. Setup / repair sheet first.',
      );
    }
    if (!ping.ok && ping.problems.length > 0) {
      const err = new Error('The sheet needs attention before connecting.') as Error & {
        problems?: string[];
      };
      err.problems = ping.problems;
      throw err;
    }

    const previous = loadConnection();
    if (previous && previous.url !== cleanUrl) {
      await db.rows.clear();
      await db.meta.clear();
    }

    sound.play('sync');
    await syncOnce(store, client, getDeviceId());

    const syncedAccounts = (await db.rows.where('tab').equals('Accounts').toArray()).filter(
      (r) => !r.deleted,
    );
    await setLocalMeta('onboarded', syncedAccounts.length === 0 ? '0' : '1');
    const nextConn: Connection = { url: cleanUrl, token: cleanToken };
    if (onConnected) {
      onConnected(nextConn);
    } else {
      saveConnection(nextConn);
    }

    return {
      destination: syncedAccounts.length === 0 ? '/welcome' : '/dashboard',
      problems: ping.problems,
    };
  } catch (err) {
    if (err instanceof SheetError) {
      throw new Error(
        err.kind === 'auth'
          ? 'The token was rejected. Open Munshi → 2. Show connection info in your sheet and try again.'
          : err.message,
      );
    }
    throw err;
  }
}

/** Reactive wrapper around the stored connection (same-tab updates included). */
export function useConnectionState() {
  const [conn, setConn] = useState<StoredConnection | null>(() => loadConnection());

  useEffect(() => {
    const refresh = () => setConn(loadConnection());
    window.addEventListener(CONNECTION_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(CONNECTION_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const connect = useCallback((next: Connection) => {
    const stored = saveConnection(next);
    setConn(stored);
    return stored;
  }, []);

  const disconnect = useCallback(() => {
    clearConnection();
    setConn(null);
  }, []);

  return { conn, connect, disconnect };
}

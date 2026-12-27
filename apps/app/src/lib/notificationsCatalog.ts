import notificationsMarkdownRaw from '../../../../NOTIFICATIONS.md?raw';
import type { BellActionKind, NotifLanguage } from './notificationsCenter';

export type NotificationTone = 'income' | 'expense' | 'accent' | 'neutral';

export interface NotificationCatalogEntry {
  id: string;
  time: string;
  badge: string;
  tone: NotificationTone;
  cta: string;
  action: BellActionKind;
  title: Record<NotifLanguage, string>;
  body: Partial<Record<NotifLanguage, string>> & { default?: string };
}

const VALID_TONES = new Set<NotificationTone>(['income', 'expense', 'accent', 'neutral']);
const CORE_IDS = new Set([
  'salary-setup',
  'notif-lang-setup',
  'payday-tomorrow',
  'payday-tomorrow-clean',
  'payday-today',
  'set-limit',
  'spend-today',
  'spend-today-over',
  'limit-100',
  'limit-80',
  'limit-50-early',
  'limit-50-fair',
  'no-entry-today',
  'first-goal',
  'goal-idle-10d',
  'income-inflow',
]);

let cachedCatalog: NotificationCatalogEntry[] | null = null;

/**
 * Parses root NOTIFICATIONS.md once into typed multilingual alert rules.
 * Mirrors featuresCatalog.ts so adding/editing any notification only edits NOTIFICATIONS.md.
 */
export function getNotificationsCatalog(): NotificationCatalogEntry[] {
  if (cachedCatalog) return cachedCatalog;

  const blocks = notificationsMarkdownRaw.split(/^##\s+/m).slice(1);
  const entries: NotificationCatalogEntry[] = [];

  for (const block of blocks) {
    const lines = block.trim().split(/\r?\n/);
    const header = lines[0] ?? '';
    const parts = header.split('|').map((p) => p.trim());
    const id = parts[0];
    if (!id) continue;

    let time = 'always';
    let badge = 'ALERT';
    let tone: NotificationTone = 'neutral';
    let cta = 'View';
    let action: BellActionKind = 'go-add';

    for (const meta of parts.slice(1)) {
      if (meta.startsWith('time:')) {
        time = meta.slice(5).trim();
      } else if (meta.startsWith('badge:')) {
        badge = meta.slice(6).trim();
      } else if (meta.startsWith('tone:')) {
        const candidate = meta.slice(5).trim() as NotificationTone;
        if (VALID_TONES.has(candidate)) tone = candidate;
      } else if (meta.startsWith('cta:')) {
        const ctaSpec = meta.slice(4).trim();
        const colonIdx = ctaSpec.lastIndexOf(':');
        if (colonIdx > 0) {
          cta = ctaSpec.slice(0, colonIdx).trim();
          action = ctaSpec.slice(colonIdx + 1).trim() as BellActionKind;
        }
      }
    }

    const title: Record<NotifLanguage, string> = { en: '', hinglish: '', mr: '' };
    const body: Partial<Record<NotifLanguage, string>> & { default?: string } = {};

    for (const rawLine of lines.slice(1)) {
      const m = rawLine.match(/^-\s*([a-z-]+)\s*:\s*(.+)$/i);
      if (!m) continue;
      const key = m[1].toLowerCase();
      const val = m[2].trim();
      if (key === 'en' || key === 'hinglish' || key === 'mr') title[key] = val;
      else if (key === 'en-body') body.en = val;
      else if (key === 'hinglish-body') body.hinglish = val;
      else if (key === 'mr-body') body.mr = val;
      else if (key === 'body') body.default = val;
    }

    if (title.en || title.hinglish || title.mr) {
      entries.push({ id, time, badge, tone, cta, action, title, body });
    }
  }

  cachedCatalog = entries;
  return entries;
}

export function interpolateNotifVars(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  );
}

/** Looks up a notification block by ID and interpolates placeholders in the chosen language. */
export function resolveCatalogNotification(
  id: string,
  lang: NotifLanguage,
  vars: Record<string, string | number> = {},
  overrides?: Partial<{ badge: string; tone: NotificationTone; cta: string; action: BellActionKind }>,
) {
  const entry = getNotificationsCatalog().find((e) => e.id === id);
  if (!entry) return null;
  const rawTitle = entry.title[lang] || entry.title.en || '';
  const rawBody = entry.body[lang] || entry.body.default || entry.body.en || '';
  return {
    id: entry.id,
    badge: interpolateNotifVars(overrides?.badge ?? entry.badge, vars),
    tone: overrides?.tone ?? entry.tone,
    title: interpolateNotifVars(rawTitle, vars),
    body: interpolateNotifVars(rawBody, vars),
    cta: overrides?.cta ?? entry.cta,
    action: overrides?.action ?? entry.action,
  };
}

/** Returns user-added custom notifications in NOTIFICATIONS.md whose HH:MM window or `always` trigger matches `now`. */
export function getCustomCatalogEntriesForTime(now = new Date()): NotificationCatalogEntry[] {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return getNotificationsCatalog().filter((entry) => {
    if (CORE_IDS.has(entry.id)) return false;
    if (entry.time === 'always') return true;
    const m = entry.time.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return false;
    const targetMinutes = Number(m[1]) * 60 + Number(m[2]);
    return Math.abs(nowMinutes - targetMinutes) <= 90;
  });
}

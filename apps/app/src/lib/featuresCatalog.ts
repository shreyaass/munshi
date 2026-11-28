import featuresMarkdownRaw from '../../../../FEATURES.md?raw';
import type { IconName } from '../components/Icon';

export type FeatureAnimKey =
  | 'limits'
  | 'goals'
  | 'accounts'
  | 'history'
  | 'offline'
  | 'theme'
  | 'widget'
  | 'scan'
  | 'voice'
  | 'generic';

export interface LandingCapability {
  num: string;
  title: string;
  desc: string;
  icon: IconName;
  anim: FeatureAnimKey;
}

const VALID_ANIMS = new Set<FeatureAnimKey>([
  'limits',
  'goals',
  'accounts',
  'history',
  'offline',
  'theme',
  'widget',
  'scan',
  'voice',
  'generic',
]);

/**
 * Parses root FEATURES.md into typed cards rendered on the Web Landing page.
 * Updating FEATURES.md and pushing rebuilds the live site automatically.
 */
export function getFeaturesCatalog(): LandingCapability[] {
  const blocks = featuresMarkdownRaw.split(/^##\s+/m).slice(1);
  const parsed: LandingCapability[] = [];

  for (const block of blocks) {
    const lines = block.trim().split(/\r?\n/);
    const header = lines[0] ?? '';
    const desc = lines
      .slice(1)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    const parts = header.split('|').map((p) => p.trim());
    if (parts.length < 2) continue;

    const num = parts[0] || String(parsed.length + 1).padStart(2, '0');
    const title = parts[1];
    let icon: IconName = 'auto_awesome';
    let anim: FeatureAnimKey = 'generic';

    for (const meta of parts.slice(2)) {
      if (meta.startsWith('icon:')) {
        icon = meta.slice(5).trim() as IconName;
      } else if (meta.startsWith('anim:')) {
        const candidate = meta.slice(5).trim() as FeatureAnimKey;
        if (VALID_ANIMS.has(candidate)) anim = candidate;
      }
    }

    if (title && desc) {
      parsed.push({ num, title, desc, icon, anim });
    }
  }

  return parsed;
}

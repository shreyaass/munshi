import { formatPaise } from '@em/core';
import { Icon } from './Icon';

interface GoalCardProps {
  name: string;
  emoji?: string;
  target: number;
  spent: number;
  currency: string;
  locale: string;
  priority?: number;
  recurrence?: 'once' | 'monthly' | 'yearly';
  active?: boolean;
  onOpen: () => void;
}

const MATERIAL_NAMES = new Set([
  'flight',
  'smartphone',
  'laptop',
  'directions_car',
  'shield',
  'savings',
  'home',
  'trending_up',
  'restaurant',
  'sports_motorsports',
  'two_wheeler',
  'speed',
]);

export function isEmoji(str?: string): boolean {
  if (!str) return false;
  if (MATERIAL_NAMES.has(str)) return false;
  if (/^[a-z_]{3,}$/i.test(str)) return false;
  return true;
}

export const EMOJI_TO_MATERIAL: Record<string, string> = {
  '📱': 'smartphone',
  '💻': 'laptop',
  '🏍️': 'two_wheeler',
  '🚗': 'directions_car',
  '✈️': 'flight',
  '🏖️': 'beach_access',
  '🏠': 'home',
  '🛡️': 'shield',
  '🪙': 'savings',
  '🎯': 'flag',
  '🎮': 'sports_esports',
  '💍': 'diamond',
  '🎓': 'school',
  '⌚': 'watch',
  '🏥': 'local_hospital',
};

/** Map goal/category name to an appropriate icon or emoji */
export function resolveGoalIcon(name: string, emoji?: string): { isMaterial: boolean; icon: string } {
  const n = (name || '').toLowerCase();

  // High-confidence auto-detection based on the goal name -> returns clean Material Symbol SVG icons
  let autoIcon: string | null = null;
  if (n.includes('phone') || n.includes('samsung') || n.includes('iphone') || n.includes('pixel') || n.includes('mobile') || n.includes('galaxy') || n.includes('s25')) {
    autoIcon = 'smartphone';
  } else if (n.includes('laptop') || n.includes('macbook') || n.includes('computer') || n.includes('pc') || n.includes('ipad')) {
    autoIcon = 'laptop';
  } else if (n.includes('bike') || n.includes('motorcycle') || n.includes('scooter') || n.includes('activa') || n.includes('cycle') || n.includes('bullet') || n.includes('pulsar')) {
    autoIcon = 'two_wheeler';
  } else if (n.includes('car') || n.includes('auto') || n.includes('vehicle') || n.includes('thar') || n.includes('suv') || n.includes('drive')) {
    autoIcon = 'directions_car';
  } else if (n.includes('flight') || n.includes('travel') || n.includes('trip') || n.includes('goa') || n.includes('vacation') || n.includes('paris')) {
    autoIcon = 'flight';
  } else if (n.includes('beach') || n.includes('resort') || n.includes('island')) {
    autoIcon = 'beach_access';
  } else if (n.includes('home') || n.includes('house') || n.includes('flat') || n.includes('rent')) {
    autoIcon = 'home';
  } else if (n.includes('safe') || n.includes('fund') || n.includes('emerg') || n.includes('shield')) {
    autoIcon = 'shield';
  } else if (n.includes('gold') || n.includes('invest') || n.includes('sip') || n.includes('wealth')) {
    autoIcon = 'savings';
  } else if (n.includes('game') || n.includes('ps5') || n.includes('playstation') || n.includes('xbox')) {
    autoIcon = 'sports_esports';
  }

  // If user provided a specific custom icon or emoji
  if (emoji && emoji !== '•' && emoji !== '🎯' && emoji !== 'savings') {
    // If it's a known emoji, map to clean material symbol
    if (EMOJI_TO_MATERIAL[emoji]) {
      return { isMaterial: true, icon: EMOJI_TO_MATERIAL[emoji] };
    }
    // If it's a Material symbol name
    if (MATERIAL_NAMES.has(emoji) || /^[a-z_]{3,}$/i.test(emoji)) {
      return { isMaterial: true, icon: emoji };
    }
  }

  if (autoIcon) {
    return { isMaterial: true, icon: autoIcon };
  }

  return { isMaterial: true, icon: 'flag' };
}

/**
 * Organic, visible undulating water wave layer with dual sine crests:
 * - High-amplitude wave curves (not flat lines)
 * - Luminous golden wave crest strokes
 * - Gradient water body filling from the bottom
 */
export function FluidWaterLayer({
  percent,
  minHeight = 24,
  tone = 'accent',
}: {
  percent: number;
  minHeight?: number;
  tone?: 'accent' | 'income';
}) {
  const safePercent = Math.max(0, Math.min(100, percent));
  const waterHeight = Math.max(minHeight, safePercent);
  const isIncome = tone === 'income';
  const backColorClass = isIncome ? 'text-income/30' : 'text-accent/30';
  const frontColorClass = isIncome ? 'text-income/55' : 'text-accent/55';
  const bodyGradientClass = isIncome
    ? 'from-income/40 via-income/28 to-income/15'
    : 'from-accent/40 via-accent/28 to-accent/15';
  const backStroke = isIncome ? 'rgba(111, 179, 143, 0.45)' : 'rgba(200, 164, 92, 0.45)';
  const frontStroke = isIncome ? 'rgba(111, 179, 143, 0.9)' : 'rgba(200, 164, 92, 0.9)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 transition-[height] duration-1000 ease-out"
      style={{ height: `${waterHeight}%` }}
    >
      {/* Wave Layer 2 (Back wave, reverse motion, deeper trough) */}
      <svg
        aria-hidden="true"
        className={`goal-wave-fast absolute -top-5 left-0 h-8 w-[200%] ${backColorClass} pointer-events-none`}
        viewBox="0 0 1000 60"
        preserveAspectRatio="none"
      >
        <path
          d="M 0 30 Q 125 5, 250 30 T 500 30 T 750 30 T 1000 30 V 60 H 0 Z"
          fill="currentColor"
          stroke={backStroke}
          strokeWidth="1.5"
        />
      </svg>

      {/* Wave Layer 1 (Front wave, forward motion, glowing crest line) */}
      <svg
        aria-hidden="true"
        className={`goal-wave-slow absolute -top-6 left-0 h-9 w-[200%] ${frontColorClass} pointer-events-none`}
        viewBox="0 0 1000 60"
        preserveAspectRatio="none"
      >
        <path
          d="M 0 25 Q 125 0, 250 25 T 500 25 T 750 25 T 1000 25 V 60 H 0 Z"
          fill="currentColor"
          stroke={frontStroke}
          strokeWidth="2"
        />
      </svg>

      {/* Water gradient body + full-body caustics & rising micro-bubbles */}
      <div className={`absolute inset-0 overflow-hidden bg-gradient-to-t ${bodyGradientClass}`}>
        <div
          className="water-caustic absolute -inset-4 rounded-full"
          style={{
            background: `radial-gradient(circle at 40% 50%, ${frontStroke}, transparent 68%)`,
          }}
        />
      </div>
      <span
        className={`water-bubble w-1.5 h-1.5 ${isIncome ? 'text-income' : 'text-accent'}`}
        style={{ left: '22%', ['--dur' as string]: '4.8s', ['--del' as string]: '0s' }}
      />
      <span
        className={`water-bubble w-2 h-2 ${isIncome ? 'text-income' : 'text-accent'}`}
        style={{ left: '58%', ['--dur' as string]: '5.6s', ['--del' as string]: '1.4s' }}
      />
      <span
        className={`water-bubble w-1 h-1 ${isIncome ? 'text-income' : 'text-accent'}`}
        style={{ left: '78%', ['--dur' as string]: '4.1s', ['--del' as string]: '2.3s' }}
      />
    </div>
  );
}

/** Legacy Wave component kept for backward compatibility */
export function Wave({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`absolute -top-3.5 left-0 h-5 w-[200%] ${className}`}
      viewBox="0 0 200 20"
      preserveAspectRatio="none"
      fill="currentColor"
    >
      <path d="M0 10 Q 25 0 50 10 T 100 10 T 150 10 T 200 10 V 20 H 0 Z" />
    </svg>
  );
}

/**
 * Water-container goal card matching the Munshi Kaala Bahi design system:
 * - Top: Icon left, Target amount right
 * - Center: Big bold percentage (0% to 100%)
 * - Animated water waves filling from the bottom in brand accent (brass / copper)
 * - Minimum resting waterline (12%) so water is ALWAYS visible and rippling
 * - Bottom: Goal name in Fraunces font, saved amount in mono
 */
export function GoalCard({
  name,
  emoji,
  target,
  spent,
  currency,
  locale,
  priority,
  recurrence,
  active = false,
  onOpen,
}: GoalCardProps) {
  const goalIcon = resolveGoalIcon(name, emoji);
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 0;
  const safeSpent = Number.isFinite(spent) && spent > 0 ? spent : 0;

  // If no target is configured at all, render an actionable dashed card
  if (safeTarget <= 0) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${name}: set target`}
        className="relative flex h-[195px] w-full flex-col justify-between overflow-hidden rounded-[20px] border border-dashed border-line bg-surface p-4 text-left transition hover:border-accent active:scale-[0.99]"
      >
        <div className="flex items-center justify-between">
          {goalIcon.isMaterial ? (
            <Icon name={goalIcon.icon} size={22} className="text-muted" />
          ) : (
            <span className="text-xl">{goalIcon.icon}</span>
          )}
          <span className="font-mono text-xs text-muted">No target</span>
        </div>
        <div>
          <p className="font-display text-lg font-medium text-text">{name}</p>
          <p className="mt-0.5 text-xs text-accent">Tap to set target →</p>
          <p className="money mt-1 text-[11px] text-muted">
            {formatPaise(safeSpent, locale, currency, { decimals: false })} spent
          </p>
        </div>
      </button>
    );
  }

  // Calculate percentage (0% to 100%)
  const ratio = Math.min(1, Math.max(0, safeSpent / safeTarget));
  const percent = Math.round(ratio * 100);

  return (
    <button
      type="button"
      onClick={onOpen}
      data-ripple="true"
      aria-label={`${name} goal: ${percent}% reached of ${formatPaise(safeTarget, locale, currency, { decimals: false })}`}
      className={`tactile-card relative flex h-[195px] w-full flex-col justify-between overflow-hidden rounded-[20px] border p-4 text-left transition-all duration-300 select-none ${
        active
          ? 'border-accent bg-surface ring-1 ring-accent/50 shadow-[0_8px_30px_-6px_rgba(200,164,92,0.35)] dark:shadow-[0_8px_30px_-6px_rgba(200,164,92,0.25)]'
          : 'border-line/70 bg-surface/90 hover:border-line'
      }`}
    >
      {/* Animated Water Background */}
      <FluidWaterLayer percent={percent} minHeight={14} />

      {/* Top row: Icon & priority on left, target amount on right */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {goalIcon.isMaterial ? (
            <Icon name={goalIcon.icon} size={22} className="text-accent" />
          ) : (
            <span className="text-xl">{goalIcon.icon}</span>
          )}
          {priority !== undefined && (
            <span className="font-mono text-xs text-muted tabular">#{priority}</span>
          )}
        </div>
        <span className="font-mono text-xs text-muted tabular">
          {formatPaise(safeTarget, locale, currency, { decimals: false })}
          {recurrence === 'monthly' ? ' / mo' : recurrence === 'yearly' ? ' / yr' : ''}
        </span>
      </div>

      {/* Middle: Big bold percentage */}
      <div className="relative z-10 py-1">
        <span className="font-mono text-[38px] font-bold leading-none tracking-tight text-text">
          {percent}%
        </span>
      </div>

      {/* Bottom: Goal Name (Fraunces) and Saved amount */}
      <div className="relative z-10">
        <p className="font-display truncate text-[18px] font-medium leading-snug text-text">
          {name}
        </p>
        <p className="font-mono text-[12px] text-text/80 tabular mt-0.5">
          {formatPaise(safeSpent, locale, currency, { decimals: false })}{' '}
          {recurrence === 'monthly' ? 'this month' : 'saved'}
        </p>
      </div>
    </button>
  );
}

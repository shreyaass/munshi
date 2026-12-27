import { useState } from 'react';
import {
  Beer,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Clapperboard,
  Coffee,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Landmark,
  Music,
  Package,
  PawPrint,
  Plane,
  Receipt,
  RotateCcw,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Target,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryIconPreset {
  key: string;
  label: string;
  storedValue: string;
  Component: LucideIcon;
}

export const COMPACT_ICON_COUNT = 10;

export const CATEGORY_ICON_PRESETS: readonly CategoryIconPreset[] = [
  { key: 'utensils', label: 'Food', storedValue: 'utensils', Component: Utensils },
  { key: 'shopping-basket', label: 'Groceries', storedValue: 'shopping-basket', Component: ShoppingBasket },
  { key: 'bus', label: 'Transport', storedValue: 'bus', Component: Bus },
  { key: 'zap', label: 'Bills', storedValue: 'zap', Component: Zap },
  { key: 'shopping-bag', label: 'Shopping', storedValue: 'shopping-bag', Component: ShoppingBag },
  { key: 'heart-pulse', label: 'Health', storedValue: 'heart-pulse', Component: HeartPulse },
  { key: 'clapperboard', label: 'Entertainment', storedValue: 'clapperboard', Component: Clapperboard },
  { key: 'plane', label: 'Travel', storedValue: 'plane', Component: Plane },
  { key: 'home', label: 'Home', storedValue: 'home', Component: Home },
  { key: 'coffee', label: 'Coffee', storedValue: 'coffee', Component: Coffee },
  { key: 'fuel', label: 'Fuel', storedValue: 'fuel', Component: Fuel },
  { key: 'car', label: 'Car / Cab', storedValue: 'car', Component: Car },
  { key: 'wifi', label: 'Internet / WiFi', storedValue: 'wifi', Component: Wifi },
  { key: 'smartphone', label: 'Recharge / Tech', storedValue: 'smartphone', Component: Smartphone },
  { key: 'dumbbell', label: 'Gym / Fitness', storedValue: 'dumbbell', Component: Dumbbell },
  { key: 'gamepad', label: 'Gaming', storedValue: 'gamepad', Component: Gamepad2 },
  { key: 'music', label: 'Music', storedValue: 'music', Component: Music },
  { key: 'scissors', label: 'Grooming / Salon', storedValue: 'scissors', Component: Scissors },
  { key: 'paw', label: 'Pets', storedValue: 'paw', Component: PawPrint },
  { key: 'beer', label: 'Drinks', storedValue: 'beer', Component: Beer },
  { key: 'book-open', label: 'Education', storedValue: 'book-open', Component: BookOpen },
  { key: 'gift', label: 'Gift', storedValue: 'gift', Component: Gift },
  { key: 'briefcase', label: 'Work', storedValue: 'briefcase', Component: Briefcase },
  { key: 'wallet', label: 'Salary', storedValue: 'wallet', Component: Wallet },
  { key: 'trending-up', label: 'Investing', storedValue: 'trending-up', Component: TrendingUp },
  { key: 'rotate-ccw', label: 'Refund', storedValue: 'rotate-ccw', Component: RotateCcw },
  { key: 'landmark', label: 'Bank', storedValue: 'landmark', Component: Landmark },
  { key: 'target', label: 'Goals', storedValue: 'target', Component: Target },
  { key: 'receipt', label: 'Receipts', storedValue: 'receipt', Component: Receipt },
  { key: 'package', label: 'Other', storedValue: 'package', Component: Package },
];

const KEY_OR_EMOJI_MAP: Record<string, LucideIcon> = {
  // SVG keys
  utensils: Utensils,
  food: Utensils,
  'shopping-basket': ShoppingBasket,
  groceries: ShoppingBasket,
  bus: Bus,
  transport: Bus,
  zap: Zap,
  bills: Zap,
  'shopping-bag': ShoppingBag,
  shopping: ShoppingBag,
  'heart-pulse': HeartPulse,
  health: HeartPulse,
  clapperboard: Clapperboard,
  entertainment: Clapperboard,
  plane: Plane,
  travel: Plane,
  home: Home,
  coffee: Coffee,
  'book-open': BookOpen,
  gift: Gift,
  briefcase: Briefcase,
  wallet: Wallet,
  salary: Wallet,
  landmark: Landmark,
  'rotate-ccw': RotateCcw,
  refund: RotateCcw,
  'trending-up': TrendingUp,
  interest: TrendingUp,
  package: Package,
  other: Package,
  fuel: Fuel,
  car: Car,
  wifi: Wifi,
  smartphone: Smartphone,
  dumbbell: Dumbbell,
  gamepad: Gamepad2,
  music: Music,
  scissors: Scissors,
  paw: PawPrint,
  beer: Beer,
  receipt: Receipt,
  target: Target,
  // Google Sheet seed / legacy emojis (preserved in sheet without rendering raw emoji UI)
  '🍜': Utensils,
  '🍔': Utensils,
  '🍕': Utensils,
  '🍽️': Utensils,
  '☕': Coffee,
  '🍺': Beer,
  '🛒': ShoppingBasket,
  '🛍️': ShoppingBag,
  '🚌': Bus,
  '🚕': Bus,
  '🚗': Car,
  '🚇': Bus,
  '🚆': Bus,
  '⛽': Fuel,
  '📶': Wifi,
  '📱': Smartphone,
  '🏋️': Dumbbell,
  '🎵': Music,
  '✂️': Scissors,
  '⚡': Zap,
  '💡': Zap,
  '💊': HeartPulse,
  '🏥': HeartPulse,
  '🎬': Clapperboard,
  '🎮': Gamepad2,
  '✈️': Plane,
  '🏠': Home,
  '📚': BookOpen,
  '🎁': Gift,
  '🐾': PawPrint,
  '💼': Briefcase,
  '💰': Wallet,
  '🏦': Landmark,
  '↩️': RotateCcw,
  '📈': TrendingUp,
  '📦': Package,
  '🎯': Target,
};

/** Auto-detects the best preset SVG key from a typed category name. */
export function detectCategoryPresetKey(name?: string, type: 'expense' | 'income' = 'expense'): string {
  const n = (name ?? '').trim().toLowerCase();
  if (!n) return type === 'income' ? 'wallet' : 'package';
  if (n.includes('food') || n.includes('dining') || n.includes('restaurant') || n.includes('eat') || n.includes('meal') || n.includes('lunch') || n.includes('dinner')) return 'utensils';
  if (n.includes('coffee') || n.includes('chai') || n.includes('tea') || n.includes('cafe')) return 'coffee';
  if (n.includes('drink') || n.includes('beer') || n.includes('bar') || n.includes('party')) return 'beer';
  if (n.includes('grocer') || n.includes('market') || n.includes('veggie')) return 'shopping-basket';
  if (n.includes('shop') || n.includes('cloth') || n.includes('fashion')) return 'shopping-bag';
  if (n.includes('fuel') || n.includes('petrol') || n.includes('diesel')) return 'fuel';
  if (n.includes('car') || n.includes('cab') || n.includes('uber') || n.includes('ola') || n.includes('auto')) return 'car';
  if (n.includes('transport') || n.includes('commute') || n.includes('bus') || n.includes('metro') || n.includes('train')) return 'bus';
  if (n.includes('travel') || n.includes('flight') || n.includes('trip') || n.includes('hotel')) return 'plane';
  if (n.includes('wifi') || n.includes('internet') || n.includes('broadband')) return 'wifi';
  if (n.includes('phone') || n.includes('mobile') || n.includes('recharge') || n.includes('tech')) return 'smartphone';
  if (n.includes('bill') || n.includes('utilit') || n.includes('electric')) return 'zap';
  if (n.includes('gym') || n.includes('fitness') || n.includes('workout') || n.includes('sport')) return 'dumbbell';
  if (n.includes('health') || n.includes('med') || n.includes('doctor') || n.includes('pharma')) return 'heart-pulse';
  if (n.includes('music') || n.includes('spotify') || n.includes('concert')) return 'music';
  if (n.includes('entertain') || n.includes('movie') || n.includes('stream') || n.includes('netflix')) return 'clapperboard';
  if (n.includes('game')) return 'gamepad';
  if (n.includes('salon') || n.includes('hair') || n.includes('groom') || n.includes('spa')) return 'scissors';
  if (n.includes('home') || n.includes('rent') || n.includes('house')) return 'home';
  if (n.includes('book') || n.includes('edu') || n.includes('course')) return 'book-open';
  if (n.includes('gift')) return 'gift';
  if (n.includes('pet') || n.includes('dog') || n.includes('cat')) return 'paw';
  if (n.includes('salary') || n.includes('income') || n.includes('paycheck')) return 'wallet';
  if (n.includes('work') || n.includes('freelance') || n.includes('consult') || n.includes('business')) return 'briefcase';
  if (n.includes('refund') || n.includes('cashback')) return 'rotate-ccw';
  if (n.includes('interest') || n.includes('dividend') || n.includes('invest') || n.includes('stock')) return 'trending-up';
  if (n.includes('bank')) return 'landmark';
  if (n.includes('goal')) return 'target';
  if (n.includes('receipt') || n.includes('tax')) return 'receipt';
  return type === 'income' ? 'wallet' : 'package';
}

/** Resolves a theme-matched Lucide SVG component from stored icon key/emoji or category name. */
export function resolveCategorySvg(icon?: string, name?: string): LucideIcon {
  const cleanIcon = (icon ?? '').trim();
  if (cleanIcon) {
    const direct = KEY_OR_EMOJI_MAP[cleanIcon] ?? KEY_OR_EMOJI_MAP[cleanIcon.toLowerCase()];
    if (direct) return direct;
  }

  const matchedKey = detectCategoryPresetKey(name, 'expense');
  return KEY_OR_EMOJI_MAP[matchedKey] ?? Receipt;
}

interface CategoryIconProps {
  icon?: string;
  name?: string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

/** Crisp inline SVG icon for categories, aligned to current theme tokens. */
export function CategoryIcon({
  icon,
  name,
  size = 16,
  className = '',
  strokeWidth = 1.9,
}: CategoryIconProps) {
  const Svg = resolveCategorySvg(icon, name);
  return <Svg size={size} strokeWidth={strokeWidth} className={`shrink-0 ${className}`.trim()} aria-hidden="true" />;
}

interface CategoryIconPickerProps {
  activeKey: string;
  onSelect: (storedValue: string) => void;
  onBeep?: () => void;
}

/** Expandable preset SVG grid: shows 10 quick icons + a "..." pill to expand all 30 and a Close pill. */
export function CategoryIconPicker({ activeKey, onSelect, onBeep }: CategoryIconPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const presets = expanded ? CATEGORY_ICON_PRESETS : CATEGORY_ICON_PRESETS.slice(0, COMPACT_ICON_COUNT);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
          Icon (auto-matches name)
        </span>
        {expanded && (
          <button
            type="button"
            onClick={() => {
              onBeep?.();
              setExpanded(false);
            }}
            aria-label="Collapse extra category icons"
            className="glass-control inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-muted hover:text-text"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
            <span>Close</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const active = activeKey === preset.storedValue;
          const PresetIcon = preset.Component;
          return (
            <button
              key={preset.key}
              type="button"
              title={preset.label}
              aria-label={preset.label}
              onClick={() => {
                onBeep?.();
                onSelect(preset.storedValue);
              }}
              className={`glass-control flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                active
                  ? '!bg-accent/15 !border-accent !text-accent ring-1 ring-accent'
                  : 'text-muted hover:text-text'
              }`}
            >
              <PresetIcon size={17} strokeWidth={1.9} />
            </button>
          );
        })}

        {!expanded && (
          <button
            type="button"
            title="Show more icons"
            aria-label="Show more category icons"
            onClick={() => {
              onBeep?.();
              setExpanded(true);
            }}
            className="glass-control flex h-9 px-2.5 items-center justify-center rounded-lg border border-dashed text-xs font-semibold text-muted hover:text-accent"
          >
            ···
          </button>
        )}
      </div>
    </div>
  );
}

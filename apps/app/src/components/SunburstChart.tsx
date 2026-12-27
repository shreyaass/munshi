import { useMemo, useState } from 'react';
import { Check, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { formatPaise } from '@em/core';
import { sound } from '../lib/sound';
import { CategoryIcon } from './CategoryIcon';

export interface SunburstSubItem {
  id: string;
  label: string;
  spent: number;
  count: number;
}

export interface SunburstCategory {
  id: string;
  name: string;
  spent: number;
  icon?: string;
  items: SunburstSubItem[];
}

interface SunburstChartProps {
  categories: SunburstCategory[];
  totalSpent: number;
  locale: string;
  currency: string;
}

type CatCap = 6 | 10 | 'all';
type ItemCap = 10 | 30 | 50;

const CATEGORY_PALETTE = [
  'var(--accent)',
  'var(--income)',
  '#D1784B',
  '#7D95B5',
  'var(--goal-warn)',
  'var(--expense)',
  '#9C7EB5',
  '#6FA7A3',
  '#C88773',
  '#8FA876',
];

function arcRingPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  a0: number,
  a1: number,
): string {
  const span = a1 - a0;
  if (span >= Math.PI * 2 - 0.002) {
    const mid = a0 + Math.PI;
    return [
      arcRingPath(cx, cy, rInner, rOuter, a0, mid),
      arcRingPath(cx, cy, rInner, rOuter, mid, a0 + Math.PI * 2 - 0.002),
    ].join(' ');
  }
  const large = span > Math.PI ? 1 : 0;
  const x0o = cx + Math.cos(a0) * rOuter;
  const y0o = cy + Math.sin(a0) * rOuter;
  const x1o = cx + Math.cos(a1) * rOuter;
  const y1o = cy + Math.sin(a1) * rOuter;
  const x1i = cx + Math.cos(a1) * rInner;
  const y1i = cy + Math.sin(a1) * rInner;
  const x0i = cx + Math.cos(a0) * rInner;
  const y0i = cy + Math.sin(a0) * rInner;

  return `M ${x0o.toFixed(2)} ${y0o.toFixed(2)} A ${rOuter} ${rOuter} 0 ${large} 1 ${x1o.toFixed(2)} ${y1o.toFixed(2)} L ${x1i.toFixed(2)} ${y1i.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${x0i.toFixed(2)} ${y0i.toFixed(2)} Z`;
}

/**
 * Interactive 2-ring SVG Sunburst Chart with:
 * - Inner ring category count selector (6 | 10 | All) + hand-picked category filter
 * - Outer ring per-category item cap selector (10 | 30 | 50)
 * - Direct inner slice labels, single-category zoom, and structured step-by-step lists
 */
export function SunburstChart({ categories, totalSpent, locale, currency }: SunburstChartProps) {
  const [catCap, setCatCap] = useState<CatCap>(6);
  const [itemLimit, setItemLimit] = useState<ItemCap>(10);
  const [pickedCatIds, setPickedCatIds] = useState<string[] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [focusCatId, setFocusCatId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const nonZeroCats = useMemo(
    () => categories.filter((c) => c.spent > 0),
    [categories],
  );

  // Inner categories: respect either user's explicit selection OR top N cap (6 | 10 | All), bundling remainder
  const innerCategories = useMemo(() => {
    if (nonZeroCats.length === 0) return [];
    const maxCount = catCap === 'all' ? nonZeroCats.length : catCap;

    let chosen: SunburstCategory[];
    let unchosen: SunburstCategory[];

    if (pickedCatIds && pickedCatIds.length > 0) {
      const pickSet = new Set(pickedCatIds);
      chosen = nonZeroCats.filter((c) => pickSet.has(c.id)).slice(0, maxCount);
      const chosenIds = new Set(chosen.map((c) => c.id));
      unchosen = nonZeroCats.filter((c) => !chosenIds.has(c.id));
    } else {
      chosen = nonZeroCats.slice(0, maxCount);
      unchosen = nonZeroCats.slice(maxCount);
    }

    if (unchosen.length === 0) return chosen;

    const mergedItems: SunburstSubItem[] = unchosen
      .flatMap((c) => c.items)
      .sort((a, b) => b.spent - a.spent);

    return [
      ...chosen,
      {
        id: '__other_cats__',
        name: `Other (${unchosen.length})`,
        spent: unchosen.reduce((s, c) => s + c.spent, 0),
        icon: 'more_horiz',
        items: mergedItems,
      },
    ];
  }, [nonZeroCats, catCap, pickedCatIds]);

  const focusedCategory = useMemo(
    () => (focusCatId ? innerCategories.find((c) => c.id === focusCatId) ?? null : null),
    [innerCategories, focusCatId],
  );

  // Build SVG arcs for either all inner categories OR a zoomed single category
  const arcs = useMemo(() => {
    const baseList = focusedCategory ? [focusedCategory] : innerCategories;
    const ringTotal = baseList.reduce((s, c) => s + c.spent, 0) || 1;
    const startBase = -Math.PI / 2;
    const innerGap = baseList.length > 1 ? 0.025 : 0;

    let cursor = startBase;
    const innerArcs: Array<{
      cat: SunburstCategory;
      color: string;
      a0: number;
      a1: number;
      midAngle: number;
      span: number;
      pct: number;
    }> = [];

    const outerArcs: Array<{
      id: string;
      catId: string;
      catName: string;
      label: string;
      spent: number;
      count: number;
      pctOfCat: number;
      color: string;
      opacity: number;
      isOverflow: boolean;
      a0: number;
      a1: number;
    }> = [];

    baseList.forEach((cat, idx) => {
      const catColor = focusedCategory
        ? CATEGORY_PALETTE[Math.max(0, innerCategories.findIndex((c) => c.id === cat.id)) % CATEGORY_PALETTE.length]
        : CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
      const catSpan = (cat.spent / ringTotal) * Math.PI * 2;
      const a0 = cursor + innerGap / 2;
      const a1 = cursor + catSpan - innerGap / 2;
      cursor += catSpan;

      if (a1 <= a0) return;

      const span = a1 - a0;
      innerArcs.push({
        cat,
        color: catColor,
        a0,
        a1,
        midAngle: a0 + span / 2,
        span,
        pct: totalSpent > 0 ? Math.round((cat.spent / totalSpent) * 100) : Math.round((cat.spent / ringTotal) * 100),
      });

      const sortedItems = [...cat.items].filter((it) => it.spent > 0).sort((a, b) => b.spent - a.spent);
      const visibleItems = sortedItems.slice(0, itemLimit);
      const hiddenItems = sortedItems.slice(itemLimit);
      const overflowSpent = hiddenItems.reduce((s, it) => s + it.spent, 0);

      const outerEntries =
        overflowSpent > 0
          ? [
              ...visibleItems.map((it, i) => ({ ...it, isOverflow: false, rank: i })),
              {
                id: `${cat.id}__more`,
                label: `+${hiddenItems.length} more items`,
                spent: overflowSpent,
                count: hiddenItems.reduce((s, it) => s + it.count, 0),
                isOverflow: true,
                rank: visibleItems.length,
              },
            ]
          : visibleItems.map((it, i) => ({ ...it, isOverflow: false, rank: i }));

      const itemDenom = outerEntries.reduce((s, it) => s + it.spent, 0) || cat.spent || 1;
      const subGap = outerEntries.length > 1 ? Math.min(0.018, span / (outerEntries.length * 4)) : 0;

      let subCursor = a0;
      outerEntries.forEach((item) => {
        const subSpan = (item.spent / itemDenom) * span;
        const sa0 = subCursor + subGap / 2;
        const sa1 = subCursor + subSpan - subGap / 2;
        subCursor += subSpan;
        if (sa1 <= sa0 + 0.004) return;

        const shadeStep = (item.rank % 4) * 0.14;
        outerArcs.push({
          id: item.id,
          catId: cat.id,
          catName: cat.name,
          label: item.label,
          spent: item.spent,
          count: item.count,
          pctOfCat: Math.round((item.spent / itemDenom) * 100),
          color: catColor,
          opacity: item.isOverflow ? 0.28 : Math.max(0.36, 0.88 - shadeStep),
          isOverflow: item.isOverflow,
          a0: sa0,
          a1: sa1,
        });
      });
    });

    return { innerArcs, outerArcs };
  }, [innerCategories, focusedCategory, itemLimit, totalSpent]);

  if (nonZeroCats.length === 0) return null;

  const selectedOuter = selectedItemId
    ? arcs.outerArcs.find((o) => o.id === selectedItemId) ?? null
    : null;

  const activeCategoryForList = focusedCategory ?? innerCategories[0];
  const activeSortedItems = [...activeCategoryForList.items]
    .filter((i) => i.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const cappedListItems = activeSortedItems.slice(0, itemLimit);
  const hiddenCount = Math.max(0, activeSortedItems.length - itemLimit);
  const hiddenSum = activeSortedItems.slice(itemLimit).reduce((s, it) => s + it.spent, 0);

  const maxAllowedPick = catCap === 'all' ? nonZeroCats.length : catCap;
  const cx = 126;
  const cy = 126;

  function togglePickedCat(catId: string) {
    sound.play('click');
    setFocusCatId(null);
    setSelectedItemId(null);
    setPickedCatIds((prev) => {
      const base = prev ?? nonZeroCats.slice(0, maxAllowedPick).map((c) => c.id);
      if (base.includes(catId)) {
        const next = base.filter((id) => id !== catId);
        return next.length > 0 ? next : base; // keep at least 1 selected
      }
      if (base.length >= maxAllowedPick) {
        return [...base.slice(0, maxAllowedPick - 1), catId];
      }
      return [...base, catId];
    });
  }

  return (
    <div className="flex flex-col items-center gap-3.5 pt-1">
      {/* Structured Dual Controls: Inner Categories (6 | 10 | All + Pick) + Outer Items (10 | 30 | 50) */}
      <div className="w-full rounded-xl border border-line/70 bg-raised/35 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-wider text-muted">
              Inner cats
            </span>
            <div className="glass-tabs inline-grid grid-cols-3 gap-0.5 rounded-full p-0.5" role="group" aria-label="Inner categories shown">
              {([6, 10, 'all'] as CatCap[]).map((cap) => (
                <button
                  key={String(cap)}
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    setCatCap(cap);
                    setFocusCatId(null);
                    setSelectedItemId(null);
                  }}
                  className={`glass-tab rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular ${
                    catCap === cap
                      ? 'glass-tab-active text-text'
                      : 'border border-transparent text-muted hover:text-text'
                  }`}
                >
                  {cap === 'all' ? 'All' : cap}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                setPickerOpen((v) => !v);
              }}
              className={`glass-control inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition ${
                pickerOpen || pickedCatIds ? '!border-accent text-accent' : 'text-muted hover:text-text'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" strokeWidth={2} />
              <span>Pick{pickedCatIds ? ` (${pickedCatIds.length})` : ''}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-wider text-muted">
              Items / cat
            </span>
            <div className="glass-tabs inline-grid grid-cols-3 gap-0.5 rounded-full p-0.5" role="group" aria-label="Items shown per category">
              {([10, 30, 50] as ItemCap[]).map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    setItemLimit(cap);
                    setSelectedItemId(null);
                  }}
                  className={`glass-tab rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular ${
                    itemLimit === cap
                      ? 'glass-tab-active text-text'
                      : 'border border-transparent text-muted hover:text-text'
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Specific Inner Category Picker Drawer */}
        {pickerOpen && (
          <div className="border-t border-line/60 pt-2 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">
                Choose up to <span className="font-mono font-semibold text-text">{maxAllowedPick}</span> inner categories:
              </span>
              {pickedCatIds && (
                <button
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    setPickedCatIds(null);
                  }}
                  className="font-semibold text-accent hover:underline"
                >
                  Reset to top
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
              {nonZeroCats.map((c) => {
                const activeSet = pickedCatIds
                  ? pickedCatIds.includes(c.id)
                  : innerCategories.some((ic) => ic.id === c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => togglePickedCat(c.id)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      activeSet
                        ? 'border-accent bg-accent/15 text-text'
                        : 'border-line bg-surface text-muted hover:text-text'
                    }`}
                  >
                    {activeSet && <Check className="h-3 w-3 text-accent shrink-0" strokeWidth={2.4} />}
                    <span className="truncate max-w-[110px]">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Interactive 2-Ring SVG Sunburst */}
      <div className="relative flex flex-col items-center justify-center w-full">
        {focusedCategory && (
          <div className="mb-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                setFocusCatId(null);
                setSelectedItemId(null);
              }}
              className="glass-control inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold text-accent hover:text-text"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={2.2} />
              All categories ({innerCategories.length})
            </button>
          </div>
        )}

        <svg
          width="252"
          height="252"
          viewBox="0 0 252 252"
          role="img"
          aria-label="Category and item sunburst chart"
          className="overflow-visible select-none"
        >
          {/* Outer ring: individual items inside each category */}
          {arcs.outerArcs.map((arc) => {
            const isSel = selectedItemId === arc.id;
            return (
              <path
                key={arc.id}
                d={arcRingPath(cx, cy, 78, isSel ? 116 : 110, arc.a0, arc.a1)}
                fill={arc.color}
                fillOpacity={isSel ? 1 : arc.opacity}
                stroke="var(--surface)"
                strokeWidth={1.3}
                className="cursor-pointer transition-all duration-200"
                onClick={() => {
                  sound.play('click');
                  setSelectedItemId((prev) => (prev === arc.id ? null : arc.id));
                }}
              />
            );
          })}

          {/* Inner ring: categories + crisp inline % on slices wide enough */}
          {arcs.innerArcs.map(({ cat, color, a0, a1, midAngle, span, pct }) => {
            const labelR = 59;
            const lx = cx + Math.cos(midAngle) * labelR;
            const ly = cy + Math.sin(midAngle) * labelR;
            const showInlinePct = span >= 0.34 && pct >= 5;
            return (
              <g key={cat.id}>
                <path
                  d={arcRingPath(cx, cy, 43, 74, a0, a1)}
                  fill={color}
                  fillOpacity={0.94}
                  stroke="var(--surface)"
                  strokeWidth={1.8}
                  className="cursor-pointer transition-all duration-200 hover:opacity-85"
                  onClick={() => {
                    sound.play('click');
                    setSelectedItemId(null);
                    setFocusCatId((prev) => (prev === cat.id ? null : cat.id));
                  }}
                />
                {showInlinePct && (
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontFamily="var(--font-mono)"
                    fontSize="8.5"
                    fontWeight="700"
                    pointerEvents="none"
                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}
                  >
                    {pct}%
                  </text>
                )}
              </g>
            );
          })}

          {/* Center Hub */}
          <circle
            cx={cx}
            cy={cy}
            r={39}
            fill="var(--surface)"
            stroke="var(--line)"
            strokeWidth={1.2}
            className={focusedCategory ? 'cursor-pointer' : ''}
            onClick={() => {
              if (!focusedCategory) return;
              sound.play('click');
              setFocusCatId(null);
              setSelectedItemId(null);
            }}
          />

          <text
            x={cx}
            y={cy - 7}
            textAnchor="middle"
            fill="var(--muted)"
            fontSize="9.5"
            fontWeight="600"
            pointerEvents="none"
          >
            {selectedOuter
              ? selectedOuter.label.length > 12
                ? `${selectedOuter.label.slice(0, 11)}…`
                : selectedOuter.label
              : focusedCategory
                ? focusedCategory.name.length > 12
                  ? `${focusedCategory.name.slice(0, 11)}…`
                  : focusedCategory.name
                : 'Total spent'}
          </text>
          <text
            x={cx}
            y={cy + 8}
            textAnchor="middle"
            fill="var(--accent)"
            fontFamily="var(--font-mono)"
            fontSize="11.5"
            fontWeight="700"
            pointerEvents="none"
          >
            {formatPaise(
              selectedOuter
                ? selectedOuter.spent
                : focusedCategory
                  ? focusedCategory.spent
                  : totalSpent,
              locale,
              currency,
              { decimals: false },
            )}
          </text>
          {focusedCategory && !selectedOuter && (
            <text
              x={cx}
              y={cy + 20}
              textAnchor="middle"
              fill="var(--muted)"
              fontSize="8"
              pointerEvents="none"
            >
              tap: back
            </text>
          )}
        </svg>
      </div>

      {/* Step 1: Active Item Highlight Banner */}
      {selectedOuter && (
        <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs">
          <div className="min-w-0">
            <p className="truncate font-semibold text-text">{selectedOuter.label}</p>
            <p className="text-[11px] text-muted truncate">
              {selectedOuter.catName} · {selectedOuter.pctOfCat}% of category
              {selectedOuter.count > 1 ? ` · ${selectedOuter.count} entries` : ''}
            </p>
          </div>
          <span className="money shrink-0 font-mono text-xs font-semibold text-accent tabular">
            {formatPaise(selectedOuter.spent, locale, currency, { decimals: false })}
          </span>
        </div>
      )}

      {/* Step 2: Inner Ring Categories (Structured Legend & Zoom Triggers) */}
      <div className="w-full space-y-1.5">
        <div className="flex items-center justify-between px-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          <span>1 · Categories (Inner ring)</span>
          <span className="font-mono tabular">{innerCategories.length} shown</span>
        </div>
        <div className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-1.5">
          {innerCategories.map((cat, idx) => {
            const color = CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
            const isFocused = focusCatId === cat.id;
            const sharePct = totalSpent > 0 ? Math.round((cat.spent / totalSpent) * 100) : 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  sound.play('click');
                  setSelectedItemId(null);
                  setFocusCatId((prev) => (prev === cat.id ? null : cat.id));
                }}
                className={`glass-control flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition ${
                  isFocused ? '!border-accent !bg-accent/10' : ''
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="truncate font-medium text-text">{cat.name}</span>
                </span>
                <span className="money shrink-0 text-[10.5px] text-muted tabular">
                  {sharePct}% · {formatPaise(cat.spent, locale, currency, { decimals: false })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Outer Ring Items inside Active Category */}
      <div className="w-full rounded-xl border border-line/70 bg-raised/40 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-text min-w-0">
            <CategoryIcon
              icon={activeCategoryForList.icon}
              name={activeCategoryForList.name}
              size={13}
              className="text-accent shrink-0"
            />
            <span className="truncate">
              2 · Items in {activeCategoryForList.name} ({Math.min(itemLimit, activeSortedItems.length)}/{activeSortedItems.length})
            </span>
          </span>
          {!focusCatId && (
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                setFocusCatId(activeCategoryForList.id);
              }}
              className="shrink-0 font-semibold text-accent hover:underline"
            >
              Zoom ring →
            </button>
          )}
        </div>

        <div className="max-h-44 overflow-y-auto divide-y divide-line/50 pr-1">
          {cappedListItems.map((it) => (
            <div
              key={it.id}
              onClick={() => {
                sound.play('click');
                setSelectedItemId((prev) => (prev === it.id ? null : it.id));
              }}
              className={`flex cursor-pointer items-center justify-between gap-2 py-1.5 text-[11.5px] transition-colors ${
                selectedItemId === it.id ? 'text-accent font-semibold' : 'hover:text-accent'
              }`}
            >
              <span className="min-w-0 truncate">
                {it.label}
                {it.count > 1 && <span className="ml-1 text-[10px] text-muted">×{it.count}</span>}
              </span>
              <span className="money shrink-0 font-mono text-muted tabular">
                {formatPaise(it.spent, locale, currency, { decimals: false })}
              </span>
            </div>
          ))}
          {hiddenCount > 0 && (
            <div className="flex items-center justify-between gap-2 pt-1.5 text-[11px] text-muted">
              <span>+{hiddenCount} more (tap 30 or 50 above)</span>
              <span className="money font-mono tabular">
                {formatPaise(hiddenSum, locale, currency, { decimals: false })}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GoalCard } from './GoalCard';
import { sound } from '../lib/sound';

export interface PagedGoalItem {
  id: string;
  name: string;
  icon: string;
  targetPaise: number;
  savedPaise: number;
  priority: number;
  recurrence: 'once' | 'monthly' | 'yearly';
}

interface PagedGoalsGridProps {
  goals: PagedGoalItem[];
  currency: string;
  locale: string;
  pageSize?: number;
  onSelectGoal: (id: string) => void;
}

/**
 * Paginated & swipeable desktop/tablet Goals grid (defaults to 4 cards per page in a 2x2 layout)
 * with explicit prev/next glass buttons and a bottom pagination indicator bar.
 */
export function PagedGoalsGrid({
  goals,
  currency,
  locale,
  pageSize = 4,
  onSelectGoal,
}: PagedGoalsGridProps) {
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState(1);

  const totalPages = Math.max(1, Math.ceil(goals.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * pageSize;
  const pageItems = goals.slice(start, start + pageSize);

  function goTo(nextPage: number) {
    const clamped = Math.max(0, Math.min(totalPages - 1, nextPage));
    if (clamped === safePage) return;
    sound.play('click');
    setDir(clamped > safePage ? 1 : -1);
    setPage(clamped);
  }

  return (
    <div className="space-y-3.5">
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span className="font-mono text-[11px] tabular">
            Page {safePage + 1} of {totalPages} · swipe or use arrows
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goTo(safePage - 1)}
              disabled={safePage === 0}
              aria-label="Previous goals page"
              className="glass-control flex h-8 w-8 items-center justify-center rounded-full border text-text disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => goTo(safePage + 1)}
              disabled={safePage >= totalPages - 1}
              aria-label="Next goals page"
              className="glass-control flex h-8 w-8 items-center justify-center rounded-full border text-text disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={safePage}
            drag={totalPages > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.22}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60 || info.velocity.x < -300) {
                goTo(safePage + 1);
              } else if (info.offset.x > 60 || info.velocity.x > 300) {
                goTo(safePage - 1);
              }
            }}
            initial={{ opacity: 0, x: dir * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -28 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className={`grid md:grid-cols-2 gap-4 ${totalPages > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
          >
            {pageItems.map((g) => (
              <GoalCard
                key={g.id}
                name={g.name}
                emoji={g.icon}
                target={g.targetPaise}
                spent={g.savedPaise}
                priority={g.priority}
                recurrence={g.recurrence}
                currency={currency}
                locale={locale}
                onOpen={() => onSelectGoal(g.id)}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Pagination Bar & Dots */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-1" role="tablist" aria-label="Goals pages">
          {Array.from({ length: totalPages }).map((_, idx) => {
            const active = idx === safePage;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Goals page ${idx + 1}`}
                onClick={() => goTo(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  active ? 'w-7 bg-accent' : 'w-2 bg-line hover:bg-muted'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

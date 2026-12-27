import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2, ChevronRight, X } from 'lucide-react';
import type { BellNotificationItem } from '../lib/notificationsCenter';
import { sound } from '../lib/sound';

interface NotificationsModalProps {
  open: boolean;
  onClose: () => void;
  items: BellNotificationItem[];
  onTriggerAction: (item: BellNotificationItem) => void;
}

const TONE_BADGE: Record<BellNotificationItem['tone'], string> = {
  accent: 'bg-accent/15 text-accent border-accent/35',
  income: 'bg-income/15 text-income border-income/35',
  expense: 'bg-expense/15 text-expense border-expense/35',
  neutral: 'bg-raised text-muted border-line',
};

export function NotificationsModal({
  open,
  onClose,
  items,
  onTriggerAction,
}: NotificationsModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Notifications and open actions"
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 20 }}
            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
            className="relative z-10 flex w-full max-w-[440px] max-h-[85dvh] flex-col overflow-hidden rounded-t-[24px] sm:rounded-[24px] border border-line bg-surface shadow-2xl"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between border-b border-line/60 px-6 pt-5 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/15 text-accent">
                  <Bell className="h-4 w-4" strokeWidth={2.1} />
                </div>
                <div>
                  <h2 className="font-display text-xl font-medium text-text">Inbox &amp; Alerts</h2>
                  <p className="text-[11px] text-muted">
                    {items.length > 0
                      ? `${items.length} open ${items.length === 1 ? 'item' : 'items'} need attention`
                      : 'All caught up for now'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { sound.play('click'); onClose(); }}
                aria-label="Close notifications"
                className="glass-control flex h-8 w-8 items-center justify-center rounded-full border text-muted hover:text-text"
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="no-scrollbar flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
              {items.length === 0 ? (
                <div className="rounded-2xl border border-line bg-raised/50 p-6 text-center space-y-2">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-accent" strokeWidth={2} />
                  <p className="font-display text-lg text-text">Zero pending items</p>
                  <p className="text-xs text-muted">
                    Payments, payday nudges, and limit checks appear here automatically.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-ripple="true"
                    onClick={() => {
                      sound.play('click');
                      onTriggerAction(item);
                    }}
                    className="tactile-card w-full text-left rounded-2xl border border-line bg-raised/60 p-4 space-y-2 hover:border-accent/50 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider ${TONE_BADGE[item.tone]}`}
                      >
                        {item.badge}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent">
                        <span>{item.cta}</span>
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.3} />
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-text leading-snug">{item.title}</p>
                    <p className="text-xs text-muted leading-relaxed">{item.body}</p>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ErrorBanner } from './ErrorBanner';
import { Icon } from './Icon';
import {
  CategoryIcon,
  CategoryIconPicker,
  detectCategoryPresetKey,
} from './CategoryIcon';
import { addCategory } from '../lib/repo';
import { useSync } from '../lib/SyncProvider';
import { sound } from '../lib/sound';

interface AddCategoryModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: 'expense' | 'income';
  onCreated?: (id: string, type: 'expense' | 'income') => void;
}

export function AddCategoryModal({
  open,
  onClose,
  defaultType = 'expense',
  onCreated,
}: AddCategoryModalProps) {
  const { syncNow } = useSync();
  const [type, setType] = useState<'expense' | 'income'>(defaultType);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [manualIconPicked, setManualIconPicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setType(defaultType);
      setName('');
      setEmoji('');
      setManualIconPicked(false);
      setError(null);
    }
  }, [open, defaultType]);

  const canSave = name.trim().length > 0 && !busy;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    try {
      sound.play('click');
      const id = await addCategory({
        name: name.trim(),
        emoji: emoji.trim() || detectCategoryPresetKey(name, type),
        type,
      });
      void syncNow();
      onCreated?.(id, type);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add category. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const activeKey = emoji || detectCategoryPresetKey(name, type);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="relative z-10 flex w-full max-w-[400px] max-h-[85dvh] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-2xl"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between border-b border-line/60 px-6 pt-5 pb-4">
              <h2 className="font-display text-xl font-medium text-text">New category</h2>
              <button
                type="button"
                onClick={() => { sound.play('click'); onClose(); }}
                className="glass-control flex h-8 w-8 items-center justify-center rounded-full text-muted hover:text-text transition"
                aria-label="Close"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
              {/* Scrollable Body */}
              <div className="no-scrollbar flex-1 overflow-y-auto px-6 py-4 space-y-4">
                {/* Expense / Income toggle */}
                <div className="glass-tabs grid grid-cols-2 gap-1 rounded-[12px] p-1">
                  <button
                    type="button"
                    onClick={() => { sound.play('click'); setType('expense'); }}
                    className={`glass-tab rounded-[10px] py-1.5 text-xs font-semibold ${
                      type === 'expense' ? 'glass-tab-active text-accent' : 'border border-transparent text-muted hover:text-text'
                    }`}
                  >
                    Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => { sound.play('click'); setType('income'); }}
                    className={`glass-tab rounded-[10px] py-1.5 text-xs font-semibold ${
                      type === 'income' ? 'glass-tab-active text-income' : 'border border-transparent text-muted hover:text-text'
                    }`}
                  >
                    Income
                  </button>
                </div>

                {/* Selected Icon + Name */}
                <div className="flex gap-2">
                  <div
                    aria-label="Selected category icon"
                    className="flex w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-accent"
                  >
                    <CategoryIcon
                      icon={activeKey}
                      name={name}
                      size={20}
                      className={type === 'income' ? 'text-income' : 'text-accent'}
                    />
                  </div>
                  <input
                    value={name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!manualIconPicked) {
                        setEmoji(detectCategoryPresetKey(nextName, type));
                      }
                    }}
                    onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                    placeholder={type === 'income' ? 'e.g. Bonus, Freelance, Dividend' : 'e.g. Dining, Groceries, Rent'}
                    autoFocus
                    className="min-w-0 flex-1 rounded-xl border border-line bg-raised px-3.5 py-3 text-sm text-text outline-none ring-accent focus:ring-2 placeholder:text-muted/60"
                  />
                </div>

                {/* Theme-matched SVG quick picks + Expand "..." / Close */}
                <CategoryIconPicker
                  activeKey={activeKey}
                  onBeep={() => sound.play('click')}
                  onSelect={(val) => {
                    setManualIconPicked(true);
                    setEmoji(val);
                  }}
                />
              </div>

              {/* Sticky Footer */}
              <div className="shrink-0 border-t border-line/60 bg-surface px-6 pt-3.5 pb-5 space-y-2.5">
                <ErrorBanner message={error} onDismiss={() => setError(null)} />
                <button
                  type="submit"
                  disabled={!canSave}
                  className={`w-full rounded-[14px] py-3 text-sm font-semibold transition active:scale-[0.99] shadow-md ${
                    canSave
                      ? 'glass-fab cursor-pointer'
                      : 'bg-raised text-muted cursor-not-allowed border border-line opacity-60'
                  }`}
                >
                  {busy ? 'Adding…' : 'Add category'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

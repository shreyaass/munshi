import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { FeatureAnimKey, LandingCapability } from '../lib/featuresCatalog';
import { Icon } from './Icon';
import { FluidWaterLayer } from './GoalCard';
import { Logo } from './Logo';
import { sound } from '../lib/sound';

export function SectionDivider({ label }: { label: string }) {
  return (
    <div className="relative py-2 select-none" aria-hidden="true">
      <div className="h-[1.5px] w-full bg-gradient-to-r from-transparent via-line to-transparent" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="rounded-full border border-line bg-bg px-3.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent shadow-sm">
          {label}
        </span>
      </div>
    </div>
  );
}

function FeatureSvgAnimation({ anim }: { anim: FeatureAnimKey }) {
  switch (anim) {
    case 'limits':
      return (
        <div className="w-full max-w-xs px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-muted">Monthly Limit</span>
            <motion.span
              animate={{ opacity: [0.65, 1, 0.65] }}
              transition={{ duration: 2.2, repeat: Infinity }}
              className="text-accent font-semibold"
            >
              ₹1,420/d safe
            </motion.span>
          </div>
          <div className="grid grid-cols-12 gap-1.5 h-6 items-center">
            {Array.from({ length: 12 }, (_, i) => (
              <motion.span
                key={i}
                initial={{ scaleY: 0.25, opacity: 0.2 }}
                animate={{ scaleY: i < 8 ? 1 : 0.45, opacity: i < 8 ? 1 : 0.25 }}
                transition={{ delay: i * 0.04, duration: 0.35 }}
                className="h-5 rounded-sm"
                style={{
                  backgroundColor: i < 5 ? '#10B981' : i < 7 ? '#F59E0B' : i === 7 ? '#EF4444' : 'var(--line)',
                }}
              />
            ))}
          </div>
        </div>
      );

    case 'goals':
      return (
        <div className="relative w-full h-full flex items-center justify-between px-6 overflow-hidden">
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-accent">
              <Icon name="savings" size={20} />
            </span>
            <div>
              <div className="text-sm font-semibold text-text">Trip Fund</div>
              <div className="font-mono text-xs text-text/80">₹34,000 / ₹50,000</div>
            </div>
          </div>
          <span className="relative z-10 font-mono text-lg font-bold text-text drop-shadow-sm">68%</span>
          <FluidWaterLayer percent={68} minHeight={36} tone="accent" />
        </div>
      );

    case 'accounts':
      return (
        <svg viewBox="0 0 240 96" className="w-full h-28 px-4">
          <rect x="12" y="16" width="64" height="26" rx="6" fill="var(--surface)" stroke="var(--line)" />
          <text x="22" y="33" fill="var(--text)" fontSize="10" fontFamily="monospace">Bank</text>
          <rect x="12" y="52" width="64" height="26" rx="6" fill="var(--surface)" stroke="var(--line)" />
          <text x="22" y="69" fill="var(--text)" fontSize="10" fontFamily="monospace">UPI</text>

          <motion.path
            d="M 82 29 C 108 29, 108 65, 82 65"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="4 4"
            animate={{ strokeDashoffset: [16, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
          />

          <rect x="124" y="22" width="104" height="50" rx="9" fill="var(--surface)" stroke="var(--accent)" strokeOpacity="0.6" />
          <text x="134" y="40" fill="var(--muted)" fontSize="8.5" fontFamily="monospace">NET BALANCE</text>
          <motion.text
            x="134"
            y="59"
            fill="var(--income)"
            fontSize="13"
            fontWeight="700"
            fontFamily="monospace"
            animate={{ opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            ₹1,36,450
          </motion.text>
        </svg>
      );

    case 'history':
      return (
        <div className="w-full max-w-xs px-4 py-3 space-y-2.5">
          <div className="flex gap-1.5 font-mono text-[10px]">
            {['All', 'Food', 'This Month'].map((tag, i) => (
              <motion.span
                key={tag}
                animate={i === 1 ? { borderColor: ['var(--line)', 'var(--accent)', 'var(--line)'] } : undefined}
                transition={{ duration: 2, repeat: Infinity }}
                className={`rounded-full border px-2.5 py-0.5 ${
                  i === 1 ? 'bg-accent/15 border-accent text-accent' : 'bg-surface border-line text-muted'
                }`}
              >
                {tag}
              </motion.span>
            ))}
          </div>
          <motion.div
            initial={{ x: -8, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.35 }}
            className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2 font-mono text-xs"
          >
            <span className="text-text font-sans">Filter Coffee · Kotak</span>
            <span className="text-expense font-semibold">−₹180</span>
          </motion.div>
        </div>
      );

    case 'offline':
      return (
        <svg viewBox="0 0 240 96" className="w-full h-28 px-4">
          <rect x="20" y="20" width="34" height="54" rx="7" fill="var(--surface)" stroke="var(--accent)" />
          <rect x="31" y="66" width="12" height="2.5" rx="1" fill="var(--muted)" />

          <motion.path
            d="M 62 47 L 118 47"
            stroke="var(--accent)"
            strokeWidth="2.2"
            strokeDasharray="5 5"
            animate={{ strokeDashoffset: [20, 0] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
          />
          <motion.circle
            cx="90"
            cy="47"
            r="10"
            fill="var(--surface)"
            stroke="var(--income)"
            strokeWidth="2"
            animate={{ scale: [0.95, 1.08, 0.95] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          />
          <path d="M 86 47 L 89 50 L 95 44" fill="none" stroke="var(--income)" strokeWidth="2" strokeLinecap="round" />

          <rect x="128" y="18" width="94" height="58" rx="9" fill="var(--surface)" stroke="var(--line)" />
          <line x1="140" y1="35" x2="208" y2="35" stroke="var(--income)" strokeWidth="3" strokeLinecap="round" />
          <line x1="140" y1="49" x2="194" y2="49" stroke="var(--line)" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="140" y1="61" x2="178" y2="61" stroke="var(--line)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'theme':
      return (
        <div className="w-full max-w-xs px-4 flex items-center justify-center gap-3">
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 2.4, repeat: Infinity }}
            className="flex-1 rounded-xl border border-[#2C323B] bg-[#0D0F12] p-3 text-left"
          >
            <div className="h-2.5 w-12 rounded bg-[#C8A45C]" />
            <div className="mt-2 text-xs font-mono text-[#E9E6DF]">Obsidian Dark</div>
          </motion.div>
          <motion.div
            animate={{ y: [0, 4, 0] }}
            transition={{ duration: 2.4, repeat: Infinity }}
            className="flex-1 rounded-xl border border-[#DDD9CF] bg-[#EFEDE8] p-3 text-left"
          >
            <div className="h-2.5 w-12 rounded bg-[#A95F32]" />
            <div className="mt-2 text-xs font-mono text-[#14171B]">Warm Copper</div>
          </motion.div>
        </div>
      );

    case 'widget':
      return (
        <div className="w-full px-6 flex items-center justify-center">
          <div className="rounded-xl border border-line bg-surface p-3 flex items-center gap-4 w-full max-w-[235px]">
            <svg width="46" height="46" viewBox="0 0 40 40" className="-rotate-90 shrink-0">
              <circle cx="20" cy="20" r="15" fill="none" stroke="var(--line)" strokeWidth="4" />
              <motion.circle
                cx="20"
                cy="20"
                r="15"
                fill="none"
                stroke="var(--income)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="94"
                animate={{ strokeDashoffset: [70, 34, 70] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              />
            </svg>
            <div className="grid grid-cols-2 gap-1.5 flex-1 font-mono text-xs font-bold">
              <motion.span
                animate={{ scale: [1, 0.92, 1] }}
                transition={{ duration: 1.8, repeat: Infinity }}
                className="h-7 rounded-lg bg-accent text-on-accent flex items-center justify-center"
              >
                −
              </motion.span>
              <span className="h-7 rounded-lg border border-line bg-raised text-income flex items-center justify-center">+</span>
              <span className="h-7 rounded-lg border border-line bg-raised text-accent flex items-center justify-center">
                <Icon name="mic" size={14} />
              </span>
              <span className="h-7 rounded-lg border border-line bg-raised text-accent flex items-center justify-center">
                <Icon name="document_scanner" size={14} />
              </span>
            </div>
          </div>
        </div>
      );

    case 'scan':
      return (
        <svg viewBox="0 0 240 96" className="w-full h-28 px-4">
          <rect x="24" y="12" width="66" height="72" rx="9" fill="var(--surface)" stroke="var(--line)" />
          <text x="35" y="38" fill="var(--text)" fontSize="12" fontWeight="700" fontFamily="monospace">₹420</text>
          <text x="35" y="54" fill="var(--muted)" fontSize="9" fontFamily="sans-serif">Zomato</text>
          <text x="35" y="68" fill="var(--income)" fontSize="8" fontFamily="monospace">Paid ✓</text>

          <motion.line
            x1="28"
            x2="86"
            stroke="var(--accent)"
            strokeWidth="2.5"
            animate={{ y1: [18, 76, 18], y2: [18, 76, 18] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />

          <motion.path
            d="M 98 48 L 128 48"
            stroke="var(--accent)"
            strokeWidth="2.2"
            strokeDasharray="4 3"
            animate={{ strokeDashoffset: [14, 0] }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />

          <rect x="134" y="22" width="84" height="52" rx="9" fill="var(--surface)" stroke="var(--accent)" strokeOpacity="0.6" />
          <text x="144" y="42" fill="var(--accent)" fontSize="8.5" fontFamily="monospace">PRE-FILLED</text>
          <text x="144" y="59" fill="var(--text)" fontSize="11" fontWeight="600" fontFamily="monospace">₹420 · Food</text>
        </svg>
      );

    case 'voice':
      return (
        <div className="w-full max-w-xs px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 h-8">
            {[35, 85, 50, 100, 65, 90, 45, 75, 55, 80].map((h, i) => (
              <motion.span
                key={i}
                animate={{ scaleY: [0.3, 1, 0.4] }}
                transition={{ duration: 0.85, repeat: Infinity, delay: i * 0.08 }}
                className="w-1.5 rounded-full bg-accent origin-center"
                style={{ height: `${Math.round((h / 100) * 28)}px` }}
              />
            ))}
          </div>
          <div className="rounded-xl border border-accent/45 bg-surface px-3.5 py-2 text-right">
            <div className="font-mono text-xs font-semibold text-text">₹180 · Coffee</div>
            <div className="font-mono text-[10px] text-accent">HDFC · Confirm ✓</div>
          </div>
        </div>
      );

    default:
      return (
        <div className="flex items-center justify-center gap-3">
          <Logo mode="loop" className="h-14 w-14" />
          <span className="font-mono text-xs text-accent uppercase tracking-widest">Kaala Bahi Ledger</span>
        </div>
      );
  }
}

export function FeatureExplorer({ capabilities }: { capabilities: LandingCapability[] }) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const activeItem = activeIdx !== null ? capabilities[activeIdx] ?? null : null;
  const visibleItems = expanded || capabilities.length <= 6 ? capabilities : capabilities.slice(0, 6);

  useEffect(() => {
    if (activeIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIdx(null);
      if (e.key === 'ArrowRight') {
        setActiveIdx((prev) => (prev === null ? 0 : (prev + 1) % capabilities.length));
      }
      if (e.key === 'ArrowLeft') {
        setActiveIdx((prev) =>
          prev === null ? 0 : (prev - 1 + capabilities.length) % capabilities.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIdx, capabilities.length]);

  return (
    <div id="core-features" className="scroll-mt-8 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          Core Features · Tap any tile to preview
        </span>
        {capabilities.length > 6 && (
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setExpanded((v) => !v);
            }}
            className="glass-control inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold text-accent transition cursor-pointer"
          >
            <span>{expanded ? 'Show top 6' : `Show all ${capabilities.length}`}</span>
            <Icon name={expanded ? 'expand_less' : 'expand_more'} size={14} />
          </button>
        )}
      </div>

      {/* Compact Label-Only Tiles (opens centered Popup on click) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {visibleItems.map((c, idx) => (
          <button
            key={c.num}
            type="button"
            onClick={() => {
              sound.play('click');
              setActiveIdx(idx);
            }}
            className="group rounded-2xl border border-line/80 bg-surface/70 backdrop-blur-sm px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:border-accent/60 hover:bg-surface/95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="space-y-0.5 min-w-0">
              <span className="font-mono text-[10.5px] font-semibold text-accent block">{c.num}</span>
              <h3 className="font-display text-sm sm:text-base font-medium text-text leading-snug group-hover:text-accent transition-colors">
                {c.title}
              </h3>
            </div>

            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-accent group-hover:border-accent/50 transition-colors">
              <Icon name={c.icon} size={18} />
            </span>
          </button>
        ))}
      </div>

      {/* Feature Details + Animated SVG Popup */}
      <AnimatePresence>
        {activeItem && activeIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setActiveIdx(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="feature-modal-title"
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-accent/40 bg-surface p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent">
                    <Icon name={activeItem.icon} size={22} />
                  </span>
                  <div>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                      Feature {activeItem.num}
                    </span>
                    <h3 id="feature-modal-title" className="font-display text-xl font-medium text-text leading-tight">
                      {activeItem.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    setActiveIdx(null);
                  }}
                  aria-label="Close popup"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-raised text-muted hover:text-text transition-colors cursor-pointer"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>

              <div className="h-32 w-full rounded-2xl border border-line bg-bg/90 flex items-center justify-center overflow-hidden">
                <FeatureSvgAnimation anim={activeItem.anim} />
              </div>

              <p className="text-sm text-muted leading-relaxed">{activeItem.desc}</p>

              <div className="flex items-center justify-between pt-2 border-t border-line/60">
                <button
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    setActiveIdx((activeIdx - 1 + capabilities.length) % capabilities.length);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-line bg-raised px-3.5 py-2 text-xs font-semibold text-text hover:border-accent/50 transition cursor-pointer"
                >
                  <Icon name="arrow_back" size={14} />
                  <span>Previous</span>
                </button>

                <span className="font-mono text-[11px] text-muted">
                  {activeIdx + 1} / {capabilities.length}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    setActiveIdx((activeIdx + 1) % capabilities.length);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-on-accent hover:brightness-105 transition cursor-pointer"
                >
                  <span>Next</span>
                  <Icon name="arrow_forward" size={14} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

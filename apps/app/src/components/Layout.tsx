import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { motion } from 'framer-motion';
import { Bell, Moon, Plus, Settings as SettingsIcon, Sun } from 'lucide-react';
import { AddModal } from './AddModal';
import { CatchUpDeckModal } from './CatchUpDeckModal';
import { Icon, type IconName } from './Icon';
import { Logo, MunshiLoader } from './Logo';
import { useConnectionState } from '../lib/connection';
import { useSync } from '../lib/SyncProvider';
import { setLocalMeta, useDirtyCount, useMetaValue, useSyncMeta, useTabRows, useTransactions } from '../lib/repo';
import { ShareReceiver } from '../lib/receiptScanner';
import { AutoCapture, OPEN_CATCHUP_EVENT, useAutoCaptureQueue } from '../lib/autoCapture';
import { accountBalances, asBool, asString } from '../lib/analytics';
import { buildBellNotifications, openNotificationsCenter } from '../lib/notificationsCenter';
import { useWidgetSync } from '../lib/widgetBridge';
import { sound } from '../lib/sound';
import { useAppUpdate } from '../lib/updater';
import { useTheme } from '../lib/theme';
import { useAliveUi } from '../lib/aliveUi';

type NavItem = { to: string; label: string; icon: IconName };

const LEFT: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: 'bar_chart' },
  { to: '/history',   label: 'History',   icon: 'history'   },
];

const RIGHT: NavItem[] = [
  { to: '/goals',    label: 'Goals',    icon: 'savings'                },
  { to: '/accounts', label: 'Accounts', icon: 'account_balance_wallet' },
];

const TITLES: Record<string, string> = {
  '/':          'Add entry',
  '/history':   'History',
  '/dashboard': 'Munshi',
  '/goals':     'Goals',
  '/accounts':  'Accounts',
  '/settings':  'Settings',
};

function SyncBadge({ compact = false }: { compact?: boolean }) {
  const { status, pending } = useSync();
  const isSyncing = status === 'syncing';
  const isError = status === 'error';
  const isOffline = status === 'offline';
  const isNotSynced = isError || isOffline;

  const label =
    isSyncing
      ? 'SYNCING'
      : isError
        ? 'SYNC FAILED'
        : isOffline
          ? 'OFFLINE'
          : pending > 0
            ? `${pending} PENDING`
            : 'SYNCED';

  return (
    <div className="flex items-center gap-2">
      {/* Indicator */}
      {isSyncing ? (
        <span className="relative flex h-3 w-3 items-center justify-center animate-spin">
          <span className="absolute top-0 h-1.5 w-1.5 rounded-full bg-[#E5A93C] shadow-[0_0_8px_#E5A93C]" />
          <span className="absolute bottom-0 h-1.5 w-1.5 rounded-full bg-[#E5A93C] shadow-[0_0_8px_#E5A93C]" />
        </span>
      ) : isNotSynced ? (
        <span className="relative flex h-2 w-2 items-center justify-center">
          <span className="h-2 w-2 rounded-full bg-[#EF4444] shadow-[0_0_8px_2px_rgba(239,68,68,0.7)] animate-pulse" />
        </span>
      ) : (
        <span className="relative flex h-2 w-2 items-center justify-center">
          <span className="h-2 w-2 rounded-full bg-[#22C55E] shadow-[0_0_8px_2px_rgba(34,197,94,0.7)]" />
        </span>
      )}

      {/* Text (hidden in compact mode) */}
      {!compact && (
        <span
          className={`font-mono text-[11px] tracking-[0.08em] ${
            isSyncing
              ? 'text-accent animate-pulse font-medium'
              : isNotSynced
                ? 'text-expense font-medium'
                : 'text-muted'
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
}

const TAB_ORDER: Record<string, number> = {
  '/dashboard': 0,
  '/history': 1,
  '/goals': 2,
  '/accounts': 3,
  '/': 4,
  '/settings': 5,
};

function NavButton({ item, aliveUi }: { item: NavItem; aliveUi: boolean }) {
  return (
    <NavLink
      to={item.to}
      onClick={() => sound.play('click')}
      className="relative flex flex-1 flex-col items-center justify-center gap-[2px] rounded-xl py-2 px-1 outline-none group select-none"
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="munshi-dock-pill"
              className="glass-pill absolute inset-0 rounded-xl pointer-events-none"
              transition={
                aliveUi
                  ? { type: 'spring', stiffness: 360, damping: 24, mass: 0.9 }
                  : { duration: 0.15 }
              }
            />
          )}
          <motion.div
            className="relative z-10 flex items-center justify-center"
            whileTap={aliveUi ? { scale: 0.82 } : undefined}
            animate={
              aliveUi && isActive
                ? { scale: [0.92, 1.15, 1], y: [0, -2, 0] }
                : { scale: 1, y: 0 }
            }
            transition={{
              type: 'spring',
              stiffness: 420,
              damping: 22,
            }}
          >
            <Icon
              name={item.icon}
              size={20}
              filled={isActive}
              className={`transition-colors duration-200 ${isActive ? 'text-accent' : 'text-muted group-hover:text-text'}`}
            />
          </motion.div>
          <span
            className={`relative z-10 text-[10px] font-medium leading-none tracking-[0.01em] transition-colors duration-200 ${
              isActive ? 'text-accent' : 'text-muted group-hover:text-text'
            }`}
          >
            {item.label}
          </span>
        </>
      )}
    </NavLink>
  );
}

function SidebarLink({
  to,
  icon,
  label,
  title,
  hasBadge = false,
}: {
  to: string;
  icon: IconName;
  label: string;
  title: string;
  hasBadge?: boolean;
}) {
  return (
    <NavLink
      to={to}
      title={title}
      className={({ isActive }) =>
        `relative flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 transition text-sm font-medium ${
          isActive
            ? 'bg-raised text-accent shadow-sm border border-line/40'
            : 'text-muted hover:text-text hover:bg-raised/50'
        } justify-center lg:justify-start`
      }
    >
      {({ isActive }) => (
        <>
          <div className="relative flex items-center justify-center">
            <Icon name={icon} size={22} filled={isActive} className={isActive ? 'text-accent' : 'text-muted'} />
            {hasBadge && (
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-accent animate-pulse" />
            )}
          </div>
          <span className="hidden lg:inline">{label}</span>
          {hasBadge && (
            <span className="hidden lg:inline-flex ml-auto text-[10px] font-mono uppercase tracking-wider bg-accent/20 text-accent font-bold px-1.5 py-0.5 rounded-full">
              New
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export function Layout() {
  const { conn } = useConnectionState();
  const dirty = useDirtyCount();
  const location = useLocation();
  const navigate = useNavigate();
  const { resolved, setMode } = useTheme();
  const [aliveUi] = useAliveUi();
  const lastNonAddRouteRef = useRef<string>('/dashboard');
  useEffect(() => {
    if (location.pathname !== '/') {
      lastNonAddRouteRef.current = `${location.pathname}${location.search}`;
    }
  }, [location.pathname, location.search]);
  const prevTabIdxRef = useRef<number>(TAB_ORDER[location.pathname] ?? 0);
  const currentTabIdx = TAB_ORDER[location.pathname] ?? 0;
  const tabDir = currentTabIdx >= prevTabIdxRef.current ? 1 : -1;
  useEffect(() => {
    prevTabIdxRef.current = currentTabIdx;
  }, [currentTabIdx]);
  const onboarded = useMetaValue('onboarded', '');
  const { lastSync } = useSyncMeta();
  const accounts = useTabRows('Accounts');
  const categories = useTabRows('Categories');
  const budgets = useTabRows('Budgets');
  const goals = useTabRows('Goals');
  const transfers = useTabRows('Transfers');
  const transactions = useTransactions();
  const { hasUpdate } = useAppUpdate();
  const salaryAmountPaise = Number(useMetaValue('salary_amount_paise', '0')) || 0;
  const salaryDay = useMetaValue('salary_day', '');
  const autoCloseMode = useMetaValue('auto_close_mode', 'ask');
  const notifLang = useMetaValue('notif_lang', '');
  const currency = useMetaValue('currency', 'INR');
  const locale = useMetaValue('locale', 'en-IN');

  const ready = accounts !== undefined && lastSync !== null;
  const noAccounts = (accounts?.length ?? 0) === 0;
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const [catchUpFocusId, setCatchUpFocusId] = useState<string>('');

  const { items: pendingCaptures, refresh: refreshCaptures } = useAutoCaptureQueue(
    accounts,
    categories,
    transactions,
  );

  const bellCount = useMemo(() => {
    const activeAccs = (accounts ?? []).filter((a) => !asBool(a.deleted) && a.active !== false);
    const bals = accountBalances(accounts ?? [], transactions ?? [], transfers ?? []);
    let spendable = 0;
    for (const acc of activeAccs) {
      if (!asBool(acc.is_savings)) {
        spendable += bals.get(asString(acc.id)) ?? 0;
      }
    }
    return buildBellNotifications({
      pendingCaptureCount: pendingCaptures.length,
      salaryAmountPaise,
      salaryDay,
      autoCloseMode,
      notifLang,
      transactions: transactions ?? [],
      budgetRows: budgets ?? [],
      goalRows: goals ?? [],
      spendableBalance: spendable,
      locale,
      currency,
    }).length;
  }, [
    accounts,
    transactions,
    transfers,
    pendingCaptures.length,
    salaryAmountPaise,
    salaryDay,
    autoCloseMode,
    notifLang,
    budgets,
    goals,
    locale,
    currency,
  ]);

  useWidgetSync(Boolean(conn));

  useEffect(() => {
    if (ready && onboarded !== '1' && !noAccounts) void setLocalMeta('onboarded', '1');
  }, [ready, onboarded, noAccounts]);

  // Global desktop shortcut: press 'n' anywhere outside text inputs to open Quick Add
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 'n') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (location.pathname === '/') return;
      e.preventDefault();
      setQuickAddOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname]);

  // Route native Android Share Intent -> Add screen from any active screen
  useEffect(() => {
    if (!conn || !Capacitor.isNativePlatform()) return;
    let sub: { remove: () => Promise<void> } | null = null;

    void ShareReceiver.getPendingShare()
      .then((pending) => {
        if (pending && (pending.text || pending.error) && location.pathname !== '/') {
          navigate('/?shared=native');
        }
      })
      .catch(() => {});

    void ShareReceiver.addListener('receiptShared', () => {
      navigate('/?shared=native');
    })
      .then((handle) => {
        sub = handle;
      })
      .catch(() => {});

    return () => {
      void sub?.remove();
    };
  }, [conn, location.pathname, navigate]);

  // Listen for Catch-Up Deck open triggers (Dashboard strip, Android notification Edit, 9 PM digest)
  useEffect(() => {
    const onOpenEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ focusId?: string }>).detail;
      setCatchUpFocusId(detail?.focusId ?? '');
      refreshCaptures();
      setCatchUpOpen(true);
    };
    window.addEventListener(OPEN_CATCHUP_EVENT, onOpenEvent);

    let sub: { remove: () => Promise<void> } | null = null;
    if (conn && Capacitor.isNativePlatform()) {
      void AutoCapture.consumeLaunchTarget()
        .then((res) => {
          if (res?.openCatchUp) {
            setCatchUpFocusId(res.focusId ?? '');
            refreshCaptures();
            setCatchUpOpen(true);
          }
        })
        .catch(() => {});

      void AutoCapture.addListener('openCatchUpRequested', (data) => {
        setCatchUpFocusId(data?.focusId ?? '');
        refreshCaptures();
        setCatchUpOpen(true);
      })
        .then((handle) => {
          sub = handle;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener(OPEN_CATCHUP_EVENT, onOpenEvent);
      void sub?.remove();
    };
  }, [conn, refreshCaptures]);

  if (!conn) return <Navigate to={Capacitor.isNativePlatform() ? '/tour' : '/landing'} replace />;
  if (ready && onboarded !== '1' && noAccounts) return <Navigate to="/welcome" replace />;

  // Prevent flashing the main app / Add screen before the initial sheet sync decides
  // whether this user should land in #/welcome onboarding or straight in the app.
  if (!ready && onboarded !== '1') {
    return <MunshiLoader title="Opening Munshi…" subtitle="Syncing your Google Sheet" />;
  }

  const onAdd = location.pathname === '/';
  const editing = onAdd && new URLSearchParams(location.search).has('edit');
  const title = editing ? 'Edit entry' : (TITLES[location.pathname] ?? 'Munshi');

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-bg text-text">
      {/* Tablet & Desktop Sidebar (md+) */}
      <aside className="hidden md:flex md:w-16 lg:w-60 shrink-0 flex-col justify-between border-r border-line bg-surface/30 select-none">
        {/* Top: Logo & Navigation */}
        <div className="flex flex-col items-center lg:items-stretch py-6 px-2 lg:px-4">
          {/* Logo */}
          <div className="mb-6 px-2 flex items-center justify-center lg:justify-start gap-2.5">
            <Logo className="h-8 w-8 shrink-0" />
            <span className="hidden lg:inline font-display text-2xl font-medium text-text tracking-tight">Munshi</span>
          </div>

          {/* Quick Entry CTA (opens AddModal with Manual, Mic, Scan & Paste) */}
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setQuickAddOpen(true);
            }}
            title="New entry (press n) — Type, Speak, or Scan"
            className="glass-fab mb-4 flex items-center justify-center lg:justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.4} />
              <span className="hidden lg:inline">New entry</span>
            </span>
            <kbd className="hidden lg:inline-flex items-center rounded bg-bg/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
              N
            </kbd>
          </button>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5 w-full">
            <SidebarLink to="/dashboard" icon="bar_chart" label="Dashboard" title="Dashboard" />
            <SidebarLink to="/history" icon="history" label="History" title="History" />
            <SidebarLink to="/accounts" icon="account_balance_wallet" label="Accounts" title="Accounts" />
            <SidebarLink to="/goals" icon="savings" label="Goals" title="Goals" />
            <SidebarLink to="/settings" icon="settings" label="Settings" title="Settings" hasBadge={hasUpdate} />
          </nav>
        </div>

        {/* Bottom: Sync status */}
        <div className="p-4 flex items-center justify-center lg:justify-start border-t border-line/40">
          <div className="lg:hidden">
            <SyncBadge compact />
          </div>
          <div className="hidden lg:block">
            <SyncBadge />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Mobile Header (< md) with safe-area top and side insets */}
        <header className="md:hidden flex shrink-0 items-center justify-between px-4 pb-1 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pl-[max(1rem,calc(env(safe-area-inset-left,0px)+1rem))] pr-[max(1rem,calc(env(safe-area-inset-right,0px)+1rem))]">
          <div className="flex items-center gap-2.5">
            {location.pathname === '/dashboard' && (
              <Logo className="h-7 w-7 shrink-0" />
            )}
            <h1 className="font-display text-[26px] leading-none text-text">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {location.pathname === '/goals' ? (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-new-goal'))}
                className="glass-fab flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-on-accent transition hover:brightness-105 active:scale-95"
              >
                <Icon name="add" size={15} />
                <span>New</span>
              </button>
            ) : (
              <div className="glass-control rounded-full border px-2.5 py-1">
                <SyncBadge />
              </div>
            )}
            <button
              type="button"
              onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')}
              className="glass-control flex h-8 w-8 items-center justify-center rounded-full border text-accent transition"
              aria-label="Toggle Light/Dark theme"
              title={resolved === 'dark' ? 'Switch to Warm Copper (Light)' : 'Switch to Obsidian Brass (Dark)'}
            >
              {resolved === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={2} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={2} />
              )}
            </button>
            {location.pathname === '/dashboard' && (
              <>
                <div className="relative inline-flex shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      openNotificationsCenter();
                    }}
                    className="glass-control flex h-8 w-8 items-center justify-center rounded-full border text-text transition"
                    aria-label="Open notifications inbox"
                    title="Inbox & alerts"
                  >
                    <Bell className="h-4 w-4" strokeWidth={2} />
                  </button>
                  {bellCount > 0 && (
                    <span className="pointer-events-none absolute -top-1 -right-1 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[9.5px] font-bold text-on-accent shadow-sm ring-1 ring-bg">
                      {bellCount > 9 ? '9+' : bellCount}
                    </span>
                  )}
                </div>
                <NavLink
                  to="/settings"
                  className="glass-control relative flex h-8 w-8 items-center justify-center rounded-full border text-muted hover:text-text transition"
                  aria-label="Settings"
                >
                  <SettingsIcon className="h-4 w-4" strokeWidth={2} />
                  {hasUpdate && (
                    <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-accent animate-pulse" />
                  )}
                </NavLink>
              </>
            )}
          </div>
        </header>

        {/* Scrollable page body (HyperOS x-spring rebound: stiffness 300, damping 20, mass 1) */}
        <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 md:px-8 py-3 md:py-6 pb-[calc(env(safe-area-inset-bottom)+108px)] md:pb-8">
          <div className="max-w-7xl mx-auto w-full">
            <motion.div
              key={location.pathname}
              initial={aliveUi ? { x: tabDir * 56, opacity: 0.72 } : false}
              animate={{ x: 0, opacity: 1 }}
              transition={
                aliveUi
                  ? { type: 'spring', stiffness: 220, damping: 18, mass: 1.05 }
                  : { duration: 0 }
              }
            >
              <Outlet />
            </motion.div>
          </div>
        </main>

        {/* Bottom Frosted Blur Scrim (blurs scrolled content below/behind dock & + FAB) */}
        <div className="dock-bottom-scrim md:hidden" aria-hidden="true" />

        {/* Mobile Floating Liquid-Glass Dock + Separated + FAB (< md) */}
        <nav
          className="md:hidden pointer-events-none fixed inset-x-3 bottom-3 z-30 mx-auto max-w-md flex items-center gap-2.5 pb-[env(safe-area-inset-bottom,0px)]"
          aria-label="Primary"
        >
          <div className="glass-dock pointer-events-auto relative flex-1 grid grid-cols-4 p-1.5 rounded-2xl border overflow-hidden">
            <div className="dock-ambient-glint" aria-hidden="true" />
            {[...LEFT, ...RIGHT].map((item) => (
              <NavButton key={item.to} item={item} aliveUi={aliveUi} />
            ))}
          </div>

          <motion.button
            type="button"
            onClick={() => {
              sound.play('click');
              if (onAdd) {
                navigate(lastNonAddRouteRef.current || '/dashboard');
              } else {
                lastNonAddRouteRef.current = `${location.pathname}${location.search}`;
                navigate('/');
              }
            }}
            aria-label={onAdd ? 'Close add entry' : 'Add entry'}
            whileTap={aliveUi ? { scale: 0.9 } : undefined}
            transition={{ type: 'spring', stiffness: 450, damping: 22 }}
            className="glass-fab pointer-events-auto relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-on-accent"
          >
            <span className="dock-ambient-glint" style={{ width: '75%' }} aria-hidden="true" />
            <motion.span
              className="relative z-10 flex items-center justify-center"
              animate={{ rotate: onAdd ? 45 : 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 20 }}
            >
              <Plus className="h-6 w-6" strokeWidth={2.4} />
            </motion.span>
            {dirty > 0 && (
              <span className="absolute right-1.5 top-1.5 z-10 h-2 w-2 rounded-full border border-bg bg-on-accent" />
            )}
          </motion.button>
        </nav>
      </div>

      <AddModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
      <CatchUpDeckModal
        open={catchUpOpen}
        onClose={() => setCatchUpOpen(false)}
        items={pendingCaptures}
        focusId={catchUpFocusId}
        onQueueChanged={refreshCaptures}
      />
    </div>
  );
}

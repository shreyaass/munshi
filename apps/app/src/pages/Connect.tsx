import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { parseConnectInput } from '@em/core';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Logo, MunshiLoader } from '../components/Logo';
import { useConnectionState, verifyAndConnectSheet } from '../lib/connection';

/**
 * Handles 1-Tap Connect links (`#/connect?d=<deployId>&t=<token>` or
 * forwarded `munshi://connect?...` intents from the Android APK).
 */
export function Connect() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { connect } = useConnectionState();
  const [error, setError] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ url: string; token: string } | null>(null);

  useEffect(() => {
    const raw = searchParams.get('raw');
    const sourceText = raw
      ? raw
      : `${window.location.origin}/#/connect?${searchParams.toString()}`;
    const parsed = parseConnectInput(sourceText);

    // Clear credentials from the active URL bar cleanly before async verification.
    if (window.location.hash.includes('?')) {
      window.history.replaceState(null, '', '#/connect');
    }

    if (!parsed?.url || !parsed?.token) {
      navigate('/tour?step=3', { replace: true });
      return;
    }

    const nextPrefill = { url: parsed.url, token: parsed.token };
    setPrefill(nextPrefill);

    if (parsed.isDevUrl) {
      setError(
        'That link contains a /dev test URL, which Google blocks for apps. Copy the /exec URL from Deploy → Manage deployments.',
      );
      return;
    }

    let cancelled = false;
    void verifyAndConnectSheet(parsed.url, parsed.token, connect)
      .then(({ destination }) => {
        if (!cancelled) {
          navigate(destination, { replace: true });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [connect, navigate, searchParams]);

  if (!error) {
    return (
      <MunshiLoader
        title="Connecting your Google Sheet…"
        subtitle="Verifying your token and syncing your ledger"
      />
    );
  }

  return (
    <div className="min-h-dvh w-full bg-bg text-text flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex items-center gap-3">
          <Logo className="h-9 w-9 shrink-0" />
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-expense font-semibold">
              1-Tap Connect Issue
            </p>
            <h1 className="font-display text-xl font-medium text-text">Could not verify sheet</h1>
          </div>
        </div>

        <div className="rounded-xl border border-expense/40 bg-expense/10 px-3.5 py-3 flex items-start gap-2.5 text-xs text-expense leading-relaxed">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
          <span>{error}</span>
        </div>

        {prefill && (
          <div className="rounded-xl border border-line bg-bg px-3.5 py-2.5 font-mono text-[11px] text-muted space-y-1">
            <div className="flex items-center gap-1.5 text-income">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>Detected credentials from your link</span>
            </div>
            <p className="truncate">{prefill.url}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() =>
              navigate('/tour?step=3', {
                replace: true,
                state: prefill ? { url: prefill.url, token: prefill.token, error } : undefined,
              })
            }
            className="flex-1 rounded-xl bg-accent px-4 py-3 text-xs sm:text-sm font-semibold text-on-accent hover:brightness-105 transition cursor-pointer"
          >
            Review &amp; Retry
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(Capacitor.isNativePlatform() ? '/tour' : '/landing', { replace: true })
            }
            className="rounded-xl border border-line bg-raised px-4 py-3 text-xs sm:text-sm font-medium text-text hover:bg-surface transition cursor-pointer"
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
}

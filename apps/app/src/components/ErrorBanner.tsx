import { Icon } from './Icon';

interface ErrorBannerProps {
  message: string | null;
  onDismiss?: () => void;
  className?: string;
}

/** Semantic Kaala Bahi error callout shared across modals and sheets. */
export function ErrorBanner({ message, onDismiss, className = '' }: ErrorBannerProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-start gap-2 rounded-xl border border-expense/40 bg-expense/10 px-3.5 py-2.5 text-xs text-expense ${className}`}
    >
      <Icon name="warning" size={15} className="mt-0.5 shrink-0" />
      <span className="min-w-0 flex-1 leading-snug">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="shrink-0 rounded-full p-0.5 text-expense/80 hover:text-expense"
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}

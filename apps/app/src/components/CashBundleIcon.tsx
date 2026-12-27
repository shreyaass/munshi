/** Theme-matched inline SVG showing crisp fanned/bundled currency notes for Spend Today KPI. */
export function CashBundleIcon({ className = 'h-4 w-4 text-accent' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`.trim()}
      aria-hidden="true"
    >
      <path d="M5 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
      <path d="M2 12v4a2 2 0 0 0 2 2h13" />
      <circle cx="12.5" cy="12" r="2.2" />
      <path d="M7 10v4M18 10v4" />
    </svg>
  );
}

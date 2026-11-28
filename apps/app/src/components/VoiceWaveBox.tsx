interface VoiceWaveBoxProps {
  levels: number[];
  interimText: string;
  onStop: () => void;
}

/**
 * WhatsApp-style scrolling live audio waveform strip shown while capturing voice input.
 */
export function VoiceWaveBox({ levels, interimText, onStop }: VoiceWaveBoxProps) {
  return (
    <div className="rounded-xl border border-accent/60 bg-raised/90 px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-expense animate-pulse" />
          <span className="text-[11px] font-semibold text-text">Listening… speak amount & item</span>
        </div>
        <button
          type="button"
          onClick={onStop}
          className="rounded-md bg-accent px-2.5 py-0.5 text-[10px] font-semibold text-on-accent hover:opacity-90 transition"
        >
          Done
        </button>
      </div>

      <div
        aria-hidden="true"
        className="flex h-7 items-center justify-between gap-[3px] px-0.5 select-none"
      >
        {levels.map((lvl, i) => {
          const clamped = Math.max(0.1, Math.min(1, lvl));
          const px = Math.round(4 + clamped * 22);
          return (
            <span
              key={i}
              className="w-[3px] rounded-full bg-accent transition-[height,opacity] duration-75 ease-out"
              style={{
                height: `${px}px`,
                opacity: 0.4 + clamped * 0.6,
              }}
            />
          );
        })}
      </div>

      <p className="text-[11px] font-medium text-accent truncate">
        {interimText ? `"${interimText}"` : 'Say e.g. "Spent 120 on chai from Kotak"'}
      </p>
    </div>
  );
}

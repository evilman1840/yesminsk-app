import React, { useEffect, useRef } from 'react';

/**
 * Плашка «Скрыто · Вернуть» после свайпа «Неинтересно». Сама исчезает через несколько секунд
 */
export const UndoToast: React.FC<{
  text: string;
  subtext?: string;
  onUndo: () => void;
  onDone: () => void;
  topClass?: string;
  compact?: boolean; // компактная плашка поверх шапки, чтобы не перекрывать анкету ниже
  durationMs?: number;
  secondary?: { label: string; ariaLabel?: string; onClick: () => void }; // ещё одно действие, например «скрыть навсегда»
}> = ({ text, subtext, onUndo, onDone, topClass = 'top-[118px]', compact = false, durationMs, secondary }) => {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const timeout = durationMs ?? (compact ? 4500 : secondary ? 6000 : 4500);
  useEffect(() => {
    const timer = window.setTimeout(() => onDoneRef.current(), timeout);
    return () => window.clearTimeout(timer);
  }, [text, subtext, timeout]);

  if (compact) {
    return (
      <div
        role="status"
        className={`absolute ${topClass} inset-x-3 z-40 min-h-[46px] py-1.5 pl-3.5 pr-1.5 rounded-full bg-zine-ink text-zine-paper shadow-md flex items-center gap-2 animate-in fade-in duration-150`}
      >
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] font-semibold">{text}</p>
          {subtext && <p className="text-[11.5px] font-medium text-zine-paper/75 leading-snug">{subtext}</p>}
        </div>
        {secondary && (
          <button
            type="button"
            onClick={secondary.onClick}
            aria-label={secondary.ariaLabel || secondary.label}
            title={secondary.ariaLabel || secondary.label}
            className="shrink-0 h-8 min-w-8 px-2.5 rounded-full bg-zine-paper/15 text-cap font-semibold text-zine-paper flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            {secondary.label}
          </button>
        )}
        <button
          type="button"
          onClick={onUndo}
          className="shrink-0 h-8 px-3 rounded-full bg-zine-terracotta text-cap font-bold text-white cursor-pointer active:scale-95 transition-transform"
        >
          Вернуть
        </button>
      </div>
    );
  }

  if (secondary) {
    return (
      <div className={`absolute ${topClass} inset-x-4 z-40 pl-4 pr-1.5 py-1.5 rounded-zine-sm bg-black/70 backdrop-blur-md border border-white/15 text-white animate-in fade-in slide-in-from-top-2 duration-200`}>
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-sm2">{text}</span>
          <button onClick={onUndo} className="shrink-0 h-9 px-4 rounded-full bg-white/15 text-sm2 font-bold text-[#FFD9A8] cursor-pointer active:scale-95 transition-transform">
            Вернуть
          </button>
        </div>
        <button onClick={secondary.onClick} className="h-8 text-cap font-semibold text-white/75 underline underline-offset-2 cursor-pointer">
          {secondary.label}
        </button>
      </div>
    );
  }

  return (
    <div className={`absolute ${topClass} inset-x-4 z-40 h-12 pl-4 pr-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200`}>
      <span className="min-w-0 truncate text-sm2">{text}</span>
      <button onClick={onUndo} className="shrink-0 h-9 px-4 rounded-full bg-white/15 text-sm2 font-bold text-[#FFD9A8] cursor-pointer active:scale-95 transition-transform">
        Вернуть
      </button>
    </div>
  );
};

import React from 'react';
import { Sparkles } from 'lucide-react';
import type { CityStatus } from '../../types';
import { BELARUS_TEXTS as BT } from '../../texts/belarus';
import { telegramService } from '../../services/telegram';

/**
 * Тёплая карточка «Зажги свой город (N из 15)» для малых городов и сёл, где пока собирается первая компания.
 */
export const CityIgniteCard: React.FC<{
  status?: CityStatus | null;
  compact?: boolean;
  onChangeCity?: () => void;
}> = ({ status, compact = false, onChangeCity }) => {
  if (!status || status.ignited || status.cityId === 'minsk') return null;
  const pct = Math.min(100, Math.max(8, Math.round((status.cityCount / Math.max(1, status.cityGoal)) * 100)));

  const handleShare = () => {
    telegramService.haptic('medium');
    telegramService.shareApp({
      cityId: status.cityId,
      cityName: status.cityName,
      cityCount: status.cityCount,
      cityGoal: status.cityGoal,
      ignited: status.ignited
    });
  };

  if (compact) {
    return (
      <div className="pointer-events-auto mx-3 p-3.5 rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-sm space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm2 font-bold text-zine-ink leading-snug">
            {BT.igniteTitle(status.cityName, status.cityCount, status.cityGoal)}
          </p>
        </div>
        <div className="h-1.5 w-full rounded-full bg-zine-card overflow-hidden">
          <div className="h-full rounded-full bg-zine-terracotta transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="text-cap text-zine-inkMuted leading-tight">
            Видно соседей в радиусе {status.radiusKm} км
          </p>
          <button
            type="button"
            onClick={handleShare}
            className="shrink-0 min-h-[38px] px-3.5 rounded-full bg-zine-terracotta text-white text-xs font-bold whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform"
          >
            {BT.igniteBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="p-4 rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-sm space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-serif font-bold text-lead text-zine-ink">
          {BT.igniteTitle(status.cityName, status.cityCount, status.cityGoal)}
        </p>
        {onChangeCity && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onChangeCity();
            }}
            className="shrink-0 min-h-[36px] px-2.5 rounded-full bg-zine-card text-cap font-bold text-zine-terracotta cursor-pointer"
          >
            {BT.changeCityBtn}
          </button>
        )}
      </div>

      <div className="h-2.5 w-full rounded-full bg-zine-card overflow-hidden">
        <div className="h-full rounded-full bg-zine-terracotta transition-all" style={{ width: `${pct}%` }} />
      </div>

      <p className="text-sm2 text-zine-inkMuted leading-relaxed">
        {BT.igniteText(status.radiusKm)}
      </p>

      <button
        type="button"
        onClick={handleShare}
        className="w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
      >
        <Sparkles size={18} />
        <span>{BT.igniteBtn} (Threads и Telegram)</span>
      </button>
    </section>
  );
};

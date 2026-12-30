import React, { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService } from '../../services/telegram';
import { formatTime } from '../../types';
import { WANT_NOW_TEXTS as T } from '../../texts/wantNow';

export const AVAILABLE_HOURS = 3;

const toastStyle = {
  background: 'rgb(var(--c-card-elevated))',
  color: 'rgb(var(--c-ink))',
  borderColor: 'rgb(var(--c-border))',
  pointerEvents: 'none' as const
};

// Сколько осталось: «2:41»
const leftText = (until: number) => {
  const min = Math.max(0, Math.ceil((until - Date.now()) / 60000));
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
};

interface DurationPreset {
  id: string;
  label: string;
  sub: string;
  cta: string;
  hours: number;
}

function getMinskClock(now: Date): { h: number; m: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Minsk',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours()) % 24;
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? now.getMinutes());
    if (Number.isFinite(h) && Number.isFinite(m)) return { h, m };
  } catch {
    // fallback на локальные часы устройства
  }
  return { h: now.getHours(), m: now.getMinutes() };
}

function buildWantNowDurations(now = new Date()): { options: DurationPreset[]; defaultId: string } {
  const { h, m } = getMinskClock(now);
  const mins = h * 60 + m;
  const plusClock = (hrs: number) =>
    formatTime(new Date(Math.round((now.getTime() + hrs * 3600000) / 60000) * 60000).toISOString());

  const hoursTo23 = (23 * 60 - mins) / 60;
  const hoursTo02 = (mins < 2 * 60 ? 2 * 60 - mins : 26 * 60 - mins) / 60;

  // Утро и день (07:00 .. 18:29): даём «На 3 часа», «До вечера (23:00)» и «До ночи (02:00)»
  if (h >= 7 && mins <= 18 * 60 + 29) {
    return {
      options: [
        { id: '3h', label: 'На 3 часа', sub: `до ${plusClock(3)}`, cta: 'на 3 часа', hours: 3 },
        { id: 'evening', label: 'До вечера', sub: 'до 23:00', cta: 'до 23:00', hours: hoursTo23 },
        { id: 'night', label: 'До ночи', sub: 'до 02:00', cta: 'до 02:00', hours: hoursTo02 }
      ],
      defaultId: h >= 10 && h < 18 ? 'evening' : '3h'
    };
  }

  // Вечер (18:30 .. 21:30): до 02:00 остаётся 4.5-7.5 ч
  if (mins >= 18 * 60 + 30 && mins <= 21 * 60 + 30) {
    return {
      options: [
        { id: '2h', label: 'На 2 часа', sub: `до ${plusClock(2)}`, cta: 'на 2 часа', hours: 2 },
        { id: '3h', label: 'На 3 часа', sub: `до ${plusClock(3)}`, cta: 'на 3 часа', hours: 3 },
        { id: 'night', label: 'До ночи', sub: 'до 02:00', cta: 'до 02:00', hours: hoursTo02 }
      ],
      defaultId: '3h'
    };
  }

  // Поздний вечер и ночь (21:31 .. 06:59)
  return {
    options: [
      { id: '2h', label: 'На 2 часа', sub: `до ${plusClock(2)}`, cta: 'на 2 часа', hours: 2 },
      { id: '3h', label: 'На 3 часа', sub: `до ${plusClock(3)}`, cta: 'на 3 часа', hours: 3 },
      { id: '6h', label: 'На 6 часов', sub: `до ${plusClock(6)}`, cta: 'на 6 часов', hours: 6 }
    ],
    defaultId: '3h'
  };
}

/**
 * «⚡ Могу сейчас»: кнопка в шапке «Людей» и компактная шторка с выбором времени и фильтром свободных людей.
 */
export const WantNowButton: React.FC<{
  availableUntil?: string | null;
  isVisible: boolean;
  onSet: (hours: number) => Promise<void>;
  onOpenProfile: () => void;
  look: 'map' | 'people';
  compact?: boolean;
  availableNearbyCount?: number;
  isFilteringAvailable?: boolean;
  onToggleAvailableFilter?: (next: boolean) => void;
}> = ({
  availableUntil,
  isVisible,
  onSet,
  onOpenProfile,
  look,
  compact = false,
  availableNearbyCount = 0,
  isFilteringAvailable = false,
  onToggleAvailableFilter
}) => {
  const until = availableUntil ? new Date(availableUntil).getTime() : 0;
  const [minuteTick, tick] = useState(0);
  const isOn = until > Date.now();
  useEffect(() => {
    if (!isOn) return;
    const id = window.setInterval(() => tick((n) => n + 1), 60000);
    return () => window.clearInterval(id);
  }, [isOn]);

  const [sheet, setSheet] = useState<'info' | 'on' | 'hidden' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { options, defaultId } = useMemo(() => buildWantNowDurations(new Date()), [sheet, minuteTick]);
  const [selectedId, setSelectedId] = useState<string>(defaultId);

  useEffect(() => {
    if (sheet) setSelectedId(defaultId);
  }, [sheet, defaultId]);

  const selectedOption = options.find((o) => o.id === selectedId) || options[0];

  const change = async (hours: number) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onSet(hours);
      setSheet(null);
      if (hours > 0) {
        const untilStr = formatTime(new Date(Math.round((Date.now() + hours * 3600000) / 60000) * 60000).toISOString());
        toast.success(T.turnedOnToast(untilStr), { style: toastStyle });
      } else {
        toast(T.turnedOffToast, { style: toastStyle });
      }
    } catch (err: any) {
      telegramService.alert(err?.message || T.error);
    } finally {
      setIsSaving(false);
    }
  };

  const openSheet = () => {
    telegramService.haptic('selection');
    setSheet(isOn ? 'on' : isVisible ? 'info' : 'hidden');
  };

  const handleToggleNearbyFilter = () => {
    if (!onToggleAvailableFilter) return;
    telegramService.haptic('light');
    onToggleAvailableFilter(!isFilteringAvailable);
    setSheet(null);
  };

  const showInlineHint = look === 'people' && !compact;
  const size = look === 'map' ? 'w-14 h-14' : 'w-11 h-11';
  const offLook =
    look === 'map'
      ? 'bg-zine-cardElevated border border-zine-border shadow-zine-float dark:bg-[#433C36] dark:border-white/25'
      : 'bg-zine-cardElevated border border-zine-border shadow-zine-sm';

  const nearbyBanner = (
    <div className="rounded-zine-sm border border-zine-border bg-zine-card p-3.5">
      {availableNearbyCount > 0 ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2FA36B] opacity-65 motion-reduce:hidden" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#2FA36B]" />
            </span>
            <p className="text-sm2 font-semibold leading-snug text-zine-ink">
              {T.nearbyReady(availableNearbyCount, isOn)}
            </p>
          </div>
          {onToggleAvailableFilter && (
            <button
              type="button"
              onClick={handleToggleNearbyFilter}
              className="min-h-[40px] shrink-0 rounded-full border border-zine-border bg-zine-cardElevated px-3.5 text-cap font-bold text-zine-ink active:scale-[0.98] transition-transform cursor-pointer"
            >
              {isFilteringAvailable ? T.showAllPeople : T.showNearby}
            </button>
          )}
        </div>
      ) : (
        <p className="text-cap font-medium leading-relaxed text-zine-inkMuted">
          ⚡ {T.nearbyEmpty}
        </p>
      )}
    </div>
  );

  const durationGrid = (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label={isOn ? T.updateDurationTitle : T.durationTitle}>
      {options.map((opt) => {
        const active = opt.id === selectedOption.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              telegramService.haptic('selection');
              setSelectedId(opt.id);
            }}
            className={`min-h-[54px] rounded-zine-sm border px-2 py-2 text-center transition-colors active:scale-[0.98] cursor-pointer ${
              active
                ? 'border-[#2FA36B] bg-[#2FA36B]/14 text-zine-ink ring-1 ring-[#2FA36B]'
                : 'border-zine-border bg-zine-card text-zine-ink'
            }`}
          >
            <span className="block text-cap font-bold leading-tight">{opt.label}</span>
            <span className="mt-0.5 block text-[11.5px] font-medium tabular-nums text-zine-inkMuted">{opt.sub}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {showInlineHint ? (
        <button
          type="button"
          data-analytics="people_want_now_filters"
          onClick={openSheet}
          aria-label={isOn ? T.onLabel(formatTime(availableUntil)) : `${T.hintTitle}, ${T.hintSub}`}
          className="group flex min-h-[44px] min-w-0 max-w-full items-center gap-2.5 rounded-full py-0.5 pr-2 text-left active:scale-[0.98] transition-transform motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta"
        >
          <span
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform group-active:scale-95 ${
              isOn ? 'bg-[#2FA36B] shadow-zine-float' : offLook
            }`}
          >
            <span className="text-[21px] leading-none">⚡</span>
          </span>
          <span className="min-w-0 leading-tight">
            {isOn ? (
              <>
                <span className="block truncate text-[13.5px] font-bold text-[#2FA36B] dark:text-[#4CD08D]">
                  {T.activeHintTitle}
                </span>
                <span className="mt-0.5 block truncate text-xs font-medium tabular-nums text-zine-inkMuted">
                  {T.activeHintSub(leftText(until), formatTime(availableUntil))}
                </span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1 text-[13.5px] font-bold text-zine-ink">
                  <span aria-hidden="true" className="shrink-0 font-extrabold text-zine-terracotta">←</span>
                  <span className="truncate">{T.hintTitle}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs font-medium text-zine-inkMuted">
                  {T.hintSub}
                </span>
              </>
            )}
          </span>
        </button>
      ) : (
        <button
          type="button"
          data-analytics="people_want_now"
          onClick={openSheet}
          aria-label={isOn ? T.onLabel(formatTime(availableUntil)) : T.label}
          className={`relative ${size} shrink-0 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta ${
            isOn ? 'bg-[#2FA36B] shadow-zine-float' : offLook
          }`}
        >
          <span className={`${look === 'map' ? 'text-[26px]' : 'text-[22px]'} leading-none`}>⚡</span>
          {isOn && (
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-5 px-1.5 rounded-full bg-white text-[#1F7A4D] text-[12px] font-bold leading-5 tabular-nums shadow-zine-sm">
              {leftText(until)}
            </span>
          )}
        </button>
      )}

      {sheet === 'info' && (
        <BottomSheet title={T.infoTitle} onClose={() => setSheet(null)}>
          <div className="space-y-4">
            <p className="text-body leading-snug text-zine-inkMuted">{T.infoLead}</p>

            {nearbyBanner}

            <div>
              <p className="mb-2 text-sm2 font-bold text-zine-ink">{T.durationTitle}</p>
              {durationGrid}
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => change(selectedOption.hours)}
            className="mt-5 w-full min-h-[52px] rounded-zine-sm bg-[#2FA36B] text-white text-body font-bold flex items-center justify-center cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {isSaving ? <Loader2 size={22} className="animate-spin" /> : T.turnOnWith(selectedOption.cta)}
          </button>
          <button
            type="button"
            onClick={() => setSheet(null)}
            className="mt-2 w-full min-h-[46px] rounded-zine-sm bg-zine-card text-body font-semibold text-zine-ink cursor-pointer active:scale-[0.98] transition-transform"
          >
            {T.notNow}
          </button>
        </BottomSheet>
      )}

      {sheet === 'on' && (
        <BottomSheet title={T.onTitle} onClose={() => setSheet(null)}>
          <div className="space-y-4">
            <p className="text-body leading-snug text-zine-inkMuted">{T.onText(formatTime(availableUntil))}</p>

            {availableNearbyCount > 0 && nearbyBanner}

            <div>
              <p className="mb-2 text-sm2 font-bold text-zine-ink">{T.updateDurationTitle}</p>
              {durationGrid}
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => change(selectedOption.hours)}
            className="mt-5 w-full min-h-[48px] rounded-zine-sm bg-[#2FA36B] text-white text-body font-bold flex items-center justify-center cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {isSaving ? <Loader2 size={20} className="animate-spin" /> : T.updateWith(selectedOption.cta)}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => change(0)}
            className="mt-2 w-full min-h-[46px] rounded-zine-sm bg-zine-card text-body font-bold text-zine-ink flex items-center justify-center cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {T.turnOff}
          </button>
        </BottomSheet>
      )}

      {sheet === 'hidden' && (
        <BottomSheet title={T.hiddenTitle} onClose={() => setSheet(null)}>
          <p className="text-body text-zine-inkMuted">{T.hiddenText}</p>
          <button
            type="button"
            onClick={() => {
              setSheet(null);
              onOpenProfile();
            }}
            className="mt-5 w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
          >
            {T.openProfile}
          </button>
        </BottomSheet>
      )}
    </>
  );
};

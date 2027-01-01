import { getLanguage, useLanguage } from '../../i18n/language';
import { dateLocale, ui } from '../../i18n/translate';
import { beDays, beShort } from '../../i18n/eventLabels';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import {
  AnyaWeeklyComfort,
  AnyaWeeklyMood,
  AnyaWeeklyPlan,
  AnyaWeeklyPlanMatch,
  AnyaWeeklyTimeSlot,
  AnyaWeeklyWhen
} from '../../services/api';
import { telegramService } from '../../services/telegram';
import { askBotAccess } from '../../services/botAccess';

const QUICK_WHEN_OPTIONS: Array<{ value: Exclude<AnyaWeeklyWhen, 'dates' | 'unsure'>; label: string; short: string }> = [
  { value: 'today', label: 'Сегодня', short: 'сегодня' },
  { value: 'tomorrow', label: 'Завтра', short: 'завтра' },
  { value: 'weekend', label: 'Выходные', short: 'на выходных' }
];

const TIME_SLOT_OPTIONS: Array<{
  value: AnyaWeeklyTimeSlot;
  emoji: string;
  label: string;
  hours: string;
  short: string;
  endHour: number; // до какого часа по Минску слот ещё не прошёл для «Сегодня»
}> = [
  { value: 'morning', emoji: '🌅', label: 'Утром', hours: '8:00 - 12:00', short: 'утром', endHour: 12 },
  { value: 'day', emoji: '☀️', label: 'Днём', hours: '12:00 - 17:00', short: 'днём', endHour: 17 },
  { value: 'evening', emoji: '🌆', label: 'Вечером', hours: '17:00 - 22:00', short: 'вечером', endHour: 22 },
  { value: 'night', emoji: '🌙', label: 'Ночью', hours: 'после 22:00', short: 'ночью', endHour: 29 }
];

const MOOD_OPTIONS: Array<{ value: AnyaWeeklyMood; emoji: string; label: string; short: string }> = [
  { value: 'coffee', emoji: '☕', label: 'Посидеть за кофе', short: 'кофе' },
  { value: 'walk', emoji: '🚶', label: 'Прогуляться', short: 'прогулка' },
  { value: 'games', emoji: '🎲', label: 'Во что-нибудь поиграть', short: 'игры' },
  { value: 'people', emoji: '🫂', label: 'Познакомиться с новыми людьми', short: 'новые люди' },
  { value: 'anything', emoji: '🎉', label: 'Куда-нибудь выбраться, всё равно куда', short: 'выбраться куда-нибудь' }
];

const COMFORT_OPTIONS: Array<{ value: AnyaWeeklyComfort; emoji: string; label: string; short: string }> = [
  { value: 'duo', emoji: '🤝', label: 'Пойти с кем-то вдвоём заранее', short: 'вдвоём заранее' },
  { value: 'small', emoji: '☕', label: 'В маленькой компании', short: 'маленькая компания' },
  { value: 'big', emoji: '🎉', label: 'В большой компании', short: 'большая компания' },
  { value: 'meet_at_door', emoji: '🚪', label: 'Главное, чтобы кто-нибудь встретил', short: 'чтобы встретили' }
];

const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

const shortDateFmt = () => new Intl.DateTimeFormat(dateLocale(), {
  timeZone: 'Europe/Minsk',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit'
});

function currentMinskNow(): { hour: number; todayKey: string; year: number; month: number; day: number } {
  const m = new Date(Date.now() + 3 * 3600 * 1000);
  const year = m.getUTCFullYear();
  const month = m.getUTCMonth();
  const day = m.getUTCDate();
  const hour = m.getUTCHours();
  const todayKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { hour, todayKey, year, month, day };
}

interface CalendarCell {
  key: string;
  dayNum: number;
  monthShort: string;
  isToday: boolean;
  isWeekend: boolean;
  disabled: boolean;
}

function buildTwoWeekCalendar(): CalendarCell[] {
  const { year, month, day, todayKey } = currentMinskNow();
  const todayUtc = new Date(Date.UTC(year, month, day));
  // Понедельник текущей недели (0=Пн .. 6=Вс)
  const jsDow = todayUtc.getUTCDay(); // 0=Вс, 1=Пн..
  const mondayOffset = jsDow === 0 ? -6 : 1 - jsDow;
  const startMonday = new Date(Date.UTC(year, month, day + mondayOffset));
  const maxDateKey = (() => {
    const maxD = new Date(Date.UTC(year, month, day + 14));
    return `${maxD.getUTCFullYear()}-${String(maxD.getUTCMonth() + 1).padStart(2, '0')}-${String(maxD.getUTCDate()).padStart(2, '0')}`;
  })();

  // Строим 2 или 3 недели так, чтобы поместились ближайшие 14 дней
  const totalCells = mondayOffset <= -4 ? 21 : 14;
  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(Date.UTC(startMonday.getUTCFullYear(), startMonday.getUTCMonth(), startMonday.getUTCDate() + i));
    const y = d.getUTCFullYear();
    const mo = d.getUTCMonth();
    const da = d.getUTCDate();
    const key = `${y}-${String(mo + 1).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
    const col = i % 7;
    cells.push({
      key,
      dayNum: da,
      monthShort: (getLanguage() === 'be' ? beShort : SHORT_MONTHS)[mo],
      isToday: key === todayKey,
      isWeekend: col >= 5,
      disabled: key < todayKey || key > maxDateKey
    });
  }
  return cells;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function filterFutureDateKeys(keys?: string[], todayKey = currentMinskNow().todayKey): string[] {
  if (!keys?.length) return [];
  return [...new Set(keys.filter((k) => DATE_KEY_RE.test(k) && k >= todayKey))].sort();
}

function deriveFormSelection(plan: AnyaWeeklyPlan | null, shouldShowCard: boolean, todayKey: string) {
  if (!plan || plan.when === 'unsure') {
    return {
      when: null as AnyaWeeklyWhen | null,
      calendarOpen: false,
      dates: [] as string[],
      slots: [] as AnyaWeeklyTimeSlot[],
      mood: null as AnyaWeeklyMood | null
    };
  }
  const validDates = filterFutureDateKeys(plan.customDates, todayKey);
  if (plan.when === 'dates') {
    if (validDates.length === 0) {
      return {
        when: null as AnyaWeeklyWhen | null,
        calendarOpen: false,
        dates: [] as string[],
        slots: [] as AnyaWeeklyTimeSlot[],
        mood: null as AnyaWeeklyMood | null
      };
    }
    return {
      when: 'dates' as AnyaWeeklyWhen,
      calendarOpen: true,
      dates: validDates,
      slots: plan.timeSlots || [],
      mood: plan.mood || null
    };
  }
  // Если наступила новая неделя (shouldShowCard), не предвыбираем старое «Сегодня / Завтра / Выходные» с прошлой недели
  if (shouldShowCard) {
    return {
      when: null as AnyaWeeklyWhen | null,
      calendarOpen: false,
      dates: [] as string[],
      slots: [] as AnyaWeeklyTimeSlot[],
      mood: null as AnyaWeeklyMood | null
    };
  }
  return {
    when: plan.when,
    calendarOpen: false,
    dates: [] as string[],
    slots: plan.timeSlots || [],
    mood: plan.mood || null
  };
}

export function formatDateKeysShort(keys?: string[]): string {
  if (!keys?.length) return '';
  const months = getLanguage() === 'be' ? beShort : SHORT_MONTHS;
  const sorted = [...new Set(keys)].sort();
  const uniqueMonths = new Set(sorted.map((k) => k.slice(0, 7))).size;
  const maxFull = uniqueMonths > 1 ? 4 : 5;
  const shown = sorted.length > maxFull ? sorted.slice(0, 4) : sorted;
  const rest = sorted.length - shown.length;

  const groups: Array<{ ym: string; monthLabel: string; days: number[] }> = [];
  for (const k of shown) {
    const [y, m, d] = k.split('-').map(Number);
    if (!y || !m || !d) continue;
    const ym = `${y}-${m}`;
    const monthLabel = months[(m || 1) - 1] || '';
    const last = groups[groups.length - 1];
    if (last && last.ym === ym) {
      last.days.push(d);
    } else {
      groups.push({ ym, monthLabel, days: [d] });
    }
  }

  const text = groups.map((g) => `${g.days.join(', ')} ${g.monthLabel}`.trim()).join(', ');
  return rest > 0 ? `${text} +${rest}` : text;
}

function normMatchText(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function shareTitlePrefix(a: string, b: string): boolean {
  const wa = a.split(' ').filter((w) => w.length >= 3);
  const wb = b.split(' ').filter((w) => w.length >= 3);
  return wa.length >= 2 && wb.length >= 2 && wa[0] === wb[0] && wa[1] === wb[1];
}

function sameLocationText(a?: string, b?: string): boolean {
  const la = normMatchText(a).replace(/\bул\b/g, '').replace(/\s+/g, ' ').trim();
  const lb = normMatchText(b).replace(/\bул\b/g, '').replace(/\s+/g, ' ').trim();
  if (!la || !lb || la === 'минск' || lb === 'минск') return false;
  if (la === lb) return true;
  const headA = la.split(' ').slice(0, 3).join(' ');
  const headB = lb.split(' ').slice(0, 3).join(' ');
  return headA.length >= 8 && headA === headB;
}

function dedupeAnyaMatches(list: AnyaWeeklyPlanMatch[]): AnyaWeeklyPlanMatch[] {
  const out: AnyaWeeklyPlanMatch[] = [];
  for (const item of list) {
    const id = String(item.id || '');
    const normTitle = normMatchText(item.title);
    const ts = new Date(item.dateTime).getTime();
    const isDup = out.some((kept) => {
      if (id && String(kept.id || '') === id) return true;
      const keptTitle = normMatchText(kept.title);
      if (normTitle.length >= 4 && normTitle === keptTitle) return true;
      const keptTs = new Date(kept.dateTime).getTime();
      if (
        Number.isFinite(ts) &&
        Number.isFinite(keptTs) &&
        Math.abs(ts - keptTs) <= 120 * 60 * 1000 &&
        sameLocationText(item.locationName, kept.locationName) &&
        shareTitlePrefix(normTitle, keptTitle)
      ) {
        return true;
      }
      return false;
    });
    if (!isDup) out.push(item);
  }
  return out;
}

function formatTimeSlotsShort(slots?: AnyaWeeklyTimeSlot[]): string {
  if (!slots || slots.length === 0 || slots.length >= TIME_SLOT_OPTIONS.length) return '';
  return TIME_SLOT_OPTIONS.filter((o) => slots.includes(o.value))
    .map((o) => ui(o.short))
    .join(', ');
}

function formatMatchPrice(ev: AnyaWeeklyPlanMatch): string {
  if (ev.priceNote) return ev.priceNote;
  if (typeof ev.price === 'number' && ev.price > 0) return `${ev.price} BYN`;
  return ui('бесплатно');
}

function planSummaryText(plan: AnyaWeeklyPlan, includeComfort = false): string {
  let whenShort = '';
  if (plan.when === 'dates') {
    const futureDates = filterFutureDateKeys(plan.customDates);
    whenShort = formatDateKeysShort(futureDates) || 'выбранные дни';
  } else {
    whenShort = QUICK_WHEN_OPTIONS.find((w) => w.value === plan.when)?.short || '';
  }
  const slotsShort = formatTimeSlotsShort(plan.timeSlots);
  const moodShort = plan.mood ? MOOD_OPTIONS.find((m) => m.value === plan.mood)?.short : '';
  const comfortShort =
    includeComfort && plan.comfort ? COMFORT_OPTIONS.find((c) => c.value === plan.comfort)?.short : '';
  return [whenShort, slotsShort, moodShort, comfortShort].filter(Boolean).map(ui).join(' · ');
}

export interface AnyaWeeklySavePayload {
  when: AnyaWeeklyWhen;
  customDates?: string[];
  timeSlots?: AnyaWeeklyTimeSlot[];
  mood?: AnyaWeeklyMood;
  comfort?: AnyaWeeklyComfort;
}

export interface AnyaWeeklyCardProps {
  variant: 'banner' | 'reel';
  plan: AnyaWeeklyPlan | null;
  shouldShowCard: boolean;
  matchingEvents: AnyaWeeklyPlanMatch[];
  unseenCount?: number;
  initialEdit?: boolean;
  loading?: boolean;
  onSave: (payload: AnyaWeeklySavePayload) => Promise<void>;
  onToggleNotify?: (enabled: boolean) => Promise<void>;
  onMarkSeen?: (eventIds: string[]) => void;
  onOpenEvent: (eventId: string) => void;
  onDismissUnsure?: () => void;
  onScrollToMeetups?: () => void;
}

type Step = 'when' | 'mood' | 'comfort' | 'done';

export const AnyaWeeklyCard: React.FC<AnyaWeeklyCardProps> = ({
  variant,
  plan,
  shouldShowCard,
  matchingEvents,
  unseenCount = 0,
  initialEdit = false,
  loading = false,
  onSave,
  onMarkSeen,
  onOpenEvent,
  onDismissUnsure,
  onScrollToMeetups
}) => {
  const { hour: minskHour, todayKey } = currentMinskNow();
  const initialSelection = deriveFormSelection(plan, shouldShowCard, todayKey);

  const [expanded, setExpanded] = useState(initialEdit || shouldShowCard);
  const [step, setStep] = useState<Step>(initialEdit || shouldShowCard ? 'when' : 'done');
  const [pickedWhen, setPickedWhen] = useState<AnyaWeeklyWhen | null>(initialSelection.when);
  const [calendarOpen, setCalendarOpen] = useState(initialSelection.calendarOpen);
  const [pickedDates, setPickedDates] = useState<string[]>(initialSelection.dates);
  const [pickedSlots, setPickedSlots] = useState<AnyaWeeklyTimeSlot[]>(initialSelection.slots);
  const [pickedMood, setPickedMood] = useState<AnyaWeeklyMood | null>(initialSelection.mood);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [lastPayload, setLastPayload] = useState<AnyaWeeklySavePayload | null>(null);
  const [highlightedNewIds, setHighlightedNewIds] = useState<string[]>([]);

  const language = useLanguage();
  const calendarCells = useMemo(() => buildTwoWeekCalendar(), [language, todayKey]);
  const validPickedDates = useMemo(() => filterFutureDateKeys(pickedDates, todayKey), [pickedDates, todayKey]);
  const uniqueMatches = useMemo(() => dedupeAnyaMatches(matchingEvents), [matchingEvents]);
  const effectiveUnseenCount = useMemo(() => {
    const counted = uniqueMatches.filter((m) => m.isNew).length;
    return unseenCount > 0 ? Math.min(unseenCount, Math.max(1, counted)) : 0;
  }, [uniqueMatches, unseenCount]);

  // Синхронизируем начальное состояние, когда ответ сервера пришёл уже после монтирования
  const [initialized, setInitialized] = useState(!loading);
  useEffect(() => {
    if (!loading && !initialized) {
      const nextSel = deriveFormSelection(plan, shouldShowCard, currentMinskNow().todayKey);
      setInitialized(true);
      setExpanded(initialEdit || shouldShowCard);
      setStep(initialEdit || shouldShowCard ? 'when' : 'done');
      setPickedWhen(nextSel.when);
      setCalendarOpen(nextSel.calendarOpen);
      setPickedDates(nextSel.dates);
      setPickedSlots(nextSel.slots);
      setPickedMood(nextSel.mood);
    }
  }, [loading, initialized, initialEdit, shouldShowCard, plan]);

  // Когда пользователь открыл экран готовой подборки Ани:
  // визуально держим точку и подсветку «Новое» до клика по сходке или сворачивания, а на сервер сразу отмечаем просмотр
  useEffect(() => {
    if (!expanded || step !== 'done') return;
    const newIds = uniqueMatches.filter((e) => e.isNew).map((e) => e.id);
    if (!newIds.length) return;
    setHighlightedNewIds((prev) => [...new Set([...prev, ...newIds])]);
    if (!onMarkSeen) return;
    const timer = window.setTimeout(() => {
      onMarkSeen(newIds);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [expanded, step, uniqueMatches, onMarkSeen]);

  if (loading) {
    if (variant === 'reel') return null;
    return (
      <div
        className="rounded-zine border border-zine-border bg-zine-card p-4 animate-pulse space-y-3"
        role="status"
        aria-label="Загружаем карточку Ани"
      >
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-zine-border/60 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-32 rounded-full bg-zine-border/60" />
            <div className="h-5 w-4/5 rounded-full bg-zine-border/60" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="h-11 rounded-zine-sm bg-zine-border/50" />
          <div className="h-11 rounded-zine-sm bg-zine-border/50" />
          <div className="h-11 rounded-zine-sm bg-zine-border/50" />
        </div>
      </div>
    );
  }

  // В режиме полноэкранных карточек (reel) после «Пока не знаю» слайд не держим
  if (variant === 'reel' && !shouldShowCard && plan?.when === 'unsure' && !expanded) {
    return null;
  }

  const isSlotPastForToday = (slot: AnyaWeeklyTimeSlot): boolean => {
    if (pickedWhen !== 'today') return false;
    const opt = TIME_SLOT_OPTIONS.find((o) => o.value === slot);
    return opt ? minskHour >= opt.endHour : false;
  };

  const submit = async (payload: AnyaWeeklySavePayload) => {
    if (saving) return;
    setSaving(true);
    setError('');
    setLastPayload(payload);
    if (payload.when !== 'unsure') {
      void askBotAccess().catch(() => {});
    }
    try {
      await onSave(payload);
      telegramService.haptic('success');
      if (payload.when === 'unsure') {
        setExpanded(false);
        onDismissUnsure?.();
      } else {
        setStep('done');
        setExpanded(true);
      }
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || 'Не получилось сохранить ответ. Попробуй ещё раз');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickWhenClick = (when: Exclude<AnyaWeeklyWhen, 'dates' | 'unsure'>) => {
    telegramService.haptic('selection');
    setError('');
    setPickedWhen(when);
    setPickedDates([]);
    setCalendarOpen(false);
    if (when === 'today') {
      // Убираем уже прошедшие сегодня слоты
      setPickedSlots((prev) =>
        prev.filter((s) => {
          const opt = TIME_SLOT_OPTIONS.find((o) => o.value === s);
          return opt ? minskHour < opt.endHour : true;
        })
      );
    }
  };

  const handleToggleCalendar = () => {
    telegramService.haptic('selection');
    setError('');
    const nextOpen = !calendarOpen;
    setCalendarOpen(nextOpen);
    if (nextOpen) {
      setPickedWhen('dates');
    } else if (pickedWhen === 'dates' && validPickedDates.length === 0) {
      setPickedWhen(null);
    }
  };

  const handleToggleDate = (dateKey: string) => {
    telegramService.haptic('selection');
    setError('');
    const freshToday = currentMinskNow().todayKey;
    if (dateKey < freshToday) return;
    setPickedWhen('dates');
    setPickedDates((prev) => {
      const cleanPrev = filterFutureDateKeys(prev, freshToday);
      if (cleanPrev.includes(dateKey)) {
        return cleanPrev.filter((k) => k !== dateKey);
      }
      return [...cleanPrev, dateKey].sort();
    });
  };

  const handleClearDates = () => {
    telegramService.haptic('selection');
    setError('');
    setPickedDates([]);
    if (!calendarOpen && pickedWhen === 'dates') {
      setPickedWhen(null);
    }
  };

  const handleToggleSlot = (slot: AnyaWeeklyTimeSlot) => {
    if (isSlotPastForToday(slot)) return;
    telegramService.haptic('selection');
    setPickedSlots((prev) => {
      const next = prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot];
      // Если выбраны все доступные 4 части суток - сбрасываем в «В любое время»
      return next.length === TIME_SLOT_OPTIONS.length ? [] : next;
    });
  };

  const hasValidDaySelection =
    pickedWhen === 'today' ||
    pickedWhen === 'tomorrow' ||
    pickedWhen === 'weekend' ||
    (pickedWhen === 'dates' && validPickedDates.length > 0);

  const handleStep1Next = () => {
    if (!hasValidDaySelection) return;
    telegramService.haptic('light');
    setError('');
    setStep('mood');
  };

  const handleMoodClick = (mood: AnyaWeeklyMood) => {
    telegramService.haptic('light');
    setError('');
    setPickedMood(mood);
    setStep('comfort');
  };

  const handleComfortClick = (comfort?: AnyaWeeklyComfort) => {
    telegramService.haptic('light');
    if (!pickedWhen || pickedWhen === 'unsure') return;
    const cleanDates = filterFutureDateKeys(pickedDates, currentMinskNow().todayKey);
    if (pickedWhen === 'dates' && cleanDates.length === 0) {
      setStep('when');
      return;
    }
    const validSlots =
      pickedWhen === 'today' ? pickedSlots.filter((s) => !isSlotPastForToday(s)) : pickedSlots;
    void submit({
      when: pickedWhen,
      ...(pickedWhen === 'dates' ? { customDates: cleanDates } : {}),
      ...(validSlots.length > 0 ? { timeSlots: validSlots } : {}),
      ...(pickedMood ? { mood: pickedMood } : {}),
      ...(comfort ? { comfort } : {})
    });
  };

  const startEdit = () => {
    telegramService.haptic('selection');
    setError('');
    const nextSel = deriveFormSelection(plan, false, currentMinskNow().todayKey);
    setPickedWhen(nextSel.when);
    setCalendarOpen(nextSel.calendarOpen);
    setPickedDates(nextSel.dates);
    setPickedSlots(nextSel.slots);
    setPickedMood(nextSel.mood);
    setStep('when');
    setExpanded(true);
  };

  // Свёрнутая строчка в режиме «По дням» (и в шторке «Хочу»), когда карточка закрыта
  if (variant === 'banner' && !expanded) {
    const hasActivePlan = Boolean(
      plan &&
        plan.when !== 'unsure' &&
        (plan.when !== 'dates' || filterFutureDateKeys(plan.customDates, todayKey).length > 0)
    );
    const hasNew = hasActivePlan && effectiveUnseenCount > 0;
    return (
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('selection');
          setStep(hasActivePlan ? 'done' : 'when');
          setExpanded(true);
        }}
        className={`w-full min-h-[52px] rounded-zine border px-3.5 py-2.5 flex items-center gap-3 text-left shadow-zine-sm active:scale-[0.98] transition-transform cursor-pointer ${
          hasNew
            ? 'border-zine-terracotta/60 bg-zine-terracotta/[0.08]'
            : 'border-zine-terracotta/30 bg-zine-cardElevated'
        }`}
      >
        <div className="relative shrink-0">
          <img
            src="/anya-plaster/anya-avatar.webp"
            alt="Аня"
            className="w-9 h-9 rounded-full object-cover border border-zine-terracotta/30"
          />
          {hasNew && (
            <span
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-zine-paper tabular-nums"
              aria-hidden="true"
            >
              +{effectiveUnseenCount}
            </span>
          )}
        </div>
        <span className="min-w-0 flex-1">
          <span className="block font-hand text-[18px] leading-none text-zine-terracotta">
            {hasNew ? 'Аня нашла для тебя!' : hasActivePlan ? 'Аня запомнила' : 'Подбор от Ани'}
          </span>
          <span className="mt-0.5 block text-sm2 font-semibold text-zine-ink truncate">
            {hasActivePlan && plan ? planSummaryText(plan) : 'Когда тебя позвать?'}
          </span>
        </span>
        {hasNew ? (
          <span className="shrink-0 rounded-full bg-zine-terracotta px-2.5 py-1 text-cap font-bold text-white flex items-center gap-0.5 shadow-sm">
            Новое
            <ChevronRight size={15} aria-hidden="true" />
          </span>
        ) : hasActivePlan && uniqueMatches.length > 0 ? (
          <span className="shrink-0 rounded-full bg-zine-terracotta/12 px-2.5 py-1 text-cap font-bold text-zine-terracotta flex items-center gap-0.5">
            {uniqueMatches.length} сходки
            <ChevronRight size={15} aria-hidden="true" />
          </span>
        ) : (
          <span className="shrink-0 text-cap font-bold text-zine-terracotta flex items-center gap-0.5">
            {hasActivePlan ? 'Открыть' : 'Выбрать'}
            <ChevronRight size={16} aria-hidden="true" />
          </span>
        )}
      </button>
    );
  }

  const anyaPose = step === 'done' ? '/iskra/wink.png' : step === 'when' ? '/iskra/wave.png' : '/iskra/explain.png';
  const stepIndex = step === 'when' ? 1 : step === 'mood' ? 2 : step === 'comfort' ? 3 : 3;

  const cardInner = (
    <div className="relative overflow-hidden rounded-zine border-2 border-zine-terracotta/35 bg-zine-cardElevated p-4 sm:p-5 shadow-zine">
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-zine-mustard/20 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-8 -bottom-10 h-28 w-28 rounded-full bg-zine-terracotta/10 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative z-10">
        {/* Шапка с Аней и прогрессом */}
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <div className="w-[58px] h-[58px] rounded-2xl bg-zine-mustard/20 border border-zine-terracotta/25 overflow-hidden flex items-end justify-center">
              <img
                src={anyaPose}
                alt="Аня, помощница ГУЛЯЙ!"
                className="w-[54px] h-[54px] object-contain"
              />
            </div>
            <span
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-zine-terracotta text-white flex items-center justify-center shadow-sm"
              aria-hidden="true"
            >
              <Sparkles size={13} />
            </span>
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-hand text-[19px] leading-none text-zine-terracotta whitespace-nowrap">
                {step === 'done' ? 'Аня запомнила' : 'Подбор от Ани'}
              </span>
              {step !== 'done' && (
                <span className="shrink-0 flex items-center gap-1.5">
                  <span className="text-[12px] font-bold text-zine-inkMuted tabular-nums whitespace-nowrap">
                    {stepIndex} из 3
                  </span>
                  {variant === 'banner' && !shouldShowCard && (
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('selection');
                        setExpanded(false);
                      }}
                      className="text-[12px] font-bold text-zine-terracotta whitespace-nowrap active:scale-95 transition-transform cursor-pointer"
                    >
                      Свернуть
                    </button>
                  )}
                </span>
              )}
            </div>
            <h2 className="mt-1 font-serif font-bold text-[18px] leading-snug text-zine-ink">
              {step === 'when' && 'Когда тебя можно позвать погулять? 🤗'}
              {step === 'mood' && 'А чего сейчас хочется?'}
              {step === 'comfort' && 'Как тебе будет комфортнее?'}
              {step === 'done' &&
                (uniqueMatches.length > 0
                  ? 'Вот что уже подходит под твоё время!'
                  : 'Запомнила! Буду иметь в виду на эту неделю')}
            </h2>
          </div>
        </div>

        {/* Шаг 1: Дни + время суток */}
        {step === 'when' && (
          <div className="mt-3.5 space-y-2.5">
            {/* Быстрые кнопки дней */}
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_WHEN_OPTIONS.map((opt) => {
                const active = pickedWhen === opt.value && !calendarOpen;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={saving}
                    aria-pressed={active}
                    onClick={() => handleQuickWhenClick(opt.value)}
                    className={`min-h-[46px] px-2 py-2 rounded-zine-sm border text-[14px] leading-tight font-bold text-center flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60 ${
                      active
                        ? 'bg-zine-terracotta border-zine-terracotta text-white shadow-sm'
                        : 'bg-zine-paper border-zine-terracotta/30 text-zine-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Широкая кнопка выбора конкретных дней + быстрый сброс */}
            <div
              className={`w-full rounded-zine-sm border flex items-stretch overflow-hidden ${
                pickedWhen === 'dates'
                  ? 'border-zine-terracotta bg-zine-terracotta/12 text-zine-ink'
                  : 'border-zine-border bg-zine-paper text-zine-ink'
              }`}
            >
              <button
                type="button"
                disabled={saving}
                aria-expanded={calendarOpen}
                onClick={handleToggleCalendar}
                className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2 text-sm2 font-bold flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <CalendarDays size={17} className="shrink-0 text-zine-terracotta" aria-hidden="true" />
                  <span className="truncate">
                    {validPickedDates.length > 0
                      ? ui(`Дни: ${formatDateKeysShort(validPickedDates)}`)
                      : ui('Выбрать конкретные дни')}
                  </span>
                </span>
                <ChevronDown
                  size={17}
                  className={`shrink-0 text-zine-inkMuted transition-transform ${calendarOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {validPickedDates.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  aria-label={ui('Сбросить выбранные дни')}
                  onClick={handleClearDates}
                  className="shrink-0 w-11 min-h-[46px] border-l border-zine-terracotta/25 flex items-center justify-center text-zine-inkMuted active:scale-95 transition-transform cursor-pointer"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Раскрывающийся мини-календарь на 2 недели */}
            {calendarOpen && (
              <div className="rounded-zine-sm border border-zine-border bg-zine-paper p-2.5 space-y-1.5">
                <div className="grid grid-cols-7 gap-1 text-center">
                  {(language === 'be' ? [...beDays.slice(1), beDays[0]] : WEEKDAY_HEADERS).map((wd, idx) => (
                    <span
                      key={wd}
                      className={`text-[11px] font-bold ${idx >= 5 ? 'text-zine-terracotta' : 'text-zine-inkMuted'}`}
                    >
                      {wd}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cell) => {
                    const selected = validPickedDates.includes(cell.key);
                    const showMonth = cell.dayNum === 1 || cell.isToday;
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        disabled={cell.disabled || saving}
                        aria-pressed={selected}
                        aria-label={`${cell.dayNum} ${cell.monthShort}`}
                        onClick={() => handleToggleDate(cell.key)}
                        className={`min-h-[44px] rounded-lg flex flex-col items-center justify-center leading-none transition-transform active:scale-95 cursor-pointer disabled:opacity-30 disabled:cursor-default ${
                          selected
                            ? 'bg-zine-terracotta text-white font-bold shadow-sm'
                            : cell.isToday
                              ? 'border border-zine-terracotta/50 bg-zine-mustard/15 text-zine-ink font-bold'
                              : cell.isWeekend
                                ? 'bg-zine-card text-zine-terracotta font-semibold'
                                : 'bg-zine-card/70 text-zine-ink font-semibold'
                        }`}
                      >
                        <span className="text-[14px] tabular-nums">{cell.dayNum}</span>
                        {showMonth && (
                          <span
                            className={`mt-0.5 text-[10px] ${
                              selected ? 'text-white/90' : 'text-zine-inkMuted'
                            }`}
                          >
                            {cell.isToday ? (language === 'be' ? 'сён' : 'сег') : cell.monthShort}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {validPickedDates.length > 0 && (
                  <div className="pt-1 border-t border-zine-border/60 flex items-center justify-between gap-2">
                    <span className="pl-1 text-cap font-semibold text-zine-inkMuted">
                      {ui(`Выбрано дней: ${validPickedDates.length}`)}
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleClearDates}
                      className="min-h-[44px] px-3 rounded-zine-sm text-cap font-bold text-zine-terracotta active:scale-95 transition-transform cursor-pointer"
                    >
                      {ui('Сбросить')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Выбор времени суток - появляется сразу после выбора дня/дат */}
            {hasValidDaySelection && (
              <div className="pt-1 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-cap font-bold text-zine-ink">В какое время?</span>
                  <span className="text-cap text-zine-inkMuted">можно отметить несколько</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {TIME_SLOT_OPTIONS.map((slot) => {
                    const past = isSlotPastForToday(slot.value);
                    const active = !past && pickedSlots.includes(slot.value);
                    return (
                      <button
                        key={slot.value}
                        type="button"
                        disabled={past || saving}
                        aria-pressed={active}
                        onClick={() => handleToggleSlot(slot.value)}
                        className={`min-h-[48px] px-2.5 py-1.5 rounded-zine-sm border text-left flex items-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                          active
                            ? 'border-zine-terracotta bg-zine-terracotta/15 text-zine-ink'
                            : 'border-zine-border bg-zine-paper text-zine-ink'
                        }`}
                      >
                        <span className="text-[17px] leading-none shrink-0" aria-hidden="true">
                          {slot.emoji}
                        </span>
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block text-[13px] font-bold">{slot.label}</span>
                          <span className="block text-[11px] text-zine-inkMuted tabular-nums">
                            {past ? 'уже прошло' : ui(slot.hours)}
                          </span>
                        </span>
                        {active && <Check size={15} className="shrink-0 text-zine-terracotta" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={saving}
                  aria-pressed={pickedSlots.length === 0}
                  onClick={() => {
                    telegramService.haptic('selection');
                    setPickedSlots([]);
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-zine-sm border text-cap font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer ${
                    pickedSlots.length === 0
                      ? 'border-zine-terracotta bg-zine-terracotta/12 text-zine-terracotta'
                      : 'border-zine-border bg-zine-paper text-zine-inkMuted'
                  }`}
                >
                  {pickedSlots.length === 0 && <Check size={14} aria-hidden="true" />}
                  <span>В любое время дня</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleStep1Next}
                  className="w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer shadow-sm"
                >
                  <span>Дальше</span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                telegramService.haptic('light');
                void submit({ when: 'unsure' });
              }}
              className="w-full min-h-[44px] px-3 rounded-zine-sm text-cap font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
            >
              Пока не знаю своих планов
            </button>
          </div>
        )}

        {/* Шаг 2: Чего хочется */}
        {step === 'mood' && (
          <div className="mt-4 space-y-2">
            {MOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={saving}
                onClick={() => handleMoodClick(opt.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-zine-sm border border-zine-border bg-zine-paper text-left text-sm2 font-semibold text-zine-ink flex items-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
              >
                <span className="text-[19px] leading-none shrink-0" aria-hidden="true">
                  {opt.emoji}
                </span>
                <span className="flex-1 leading-snug">{opt.label}</span>
                <ChevronRight size={16} className="shrink-0 text-zine-inkMuted" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                telegramService.haptic('selection');
                setStep('when');
              }}
              className="min-h-[44px] px-1 inline-flex items-center gap-1 text-sm2 font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              Назад
            </button>
          </div>
        )}

        {/* Шаг 3: Как комфортнее (необязательный) */}
        {step === 'comfort' && (
          <div className="mt-4 space-y-2">
            <p className="text-sm2 text-zine-inkMuted">
              Необязательно, но так мне проще подобрать спокойную компанию.
            </p>
            {COMFORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={saving}
                onClick={() => handleComfortClick(opt.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-zine-sm border border-zine-border bg-zine-paper text-left text-sm2 font-semibold text-zine-ink flex items-center gap-2.5 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
              >
                <span className="text-[18px] leading-none shrink-0" aria-hidden="true">
                  {opt.emoji}
                </span>
                <span className="flex-1 leading-snug">{opt.label}</span>
              </button>
            ))}
            <div className="pt-1 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  telegramService.haptic('selection');
                  setStep('mood');
                }}
                className="min-h-[44px] px-1 inline-flex items-center gap-1 text-sm2 font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Назад
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleComfortClick(undefined)}
                className="min-h-[44px] px-4 rounded-full bg-zine-terracotta/12 text-sm2 font-bold text-zine-terracotta active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Сохраняю...' : 'Пропустить'}
              </button>
            </div>
          </div>
        )}

        {/* Итог + подходящие сходки прямо сейчас */}
        {step === 'done' && (
          <div className="mt-3.5 space-y-3">
            {plan && plan.when !== 'unsure' && (
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-zine-sage/15 px-3 py-1 text-cap font-bold text-zine-ink">
                <span>Твой выбор: {planSummaryText(plan, true)}</span>
              </div>
            )}

            {uniqueMatches.length > 0 ? (
              <div className="space-y-2.5">
                <div className="space-y-2">
                  {uniqueMatches.map((ev) => {
                    const showNew = Boolean(ev.isNew || highlightedNewIds.includes(ev.id));
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          telegramService.haptic('light');
                          setHighlightedNewIds((prev) => prev.filter((id) => id !== ev.id));
                          onMarkSeen?.([ev.id]);
                          onOpenEvent(ev.id);
                        }}
                        className={`w-full min-h-[54px] rounded-zine-sm border px-3.5 py-2.5 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer ${
                          showNew
                            ? 'border-zine-terracotta/55 bg-zine-terracotta/[0.07]'
                            : 'border-zine-border bg-zine-paper'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            {showNew && (
                              <span
                                className="mt-1.5 w-2.5 h-2.5 rounded-full bg-zine-terracotta shrink-0 ring-2 ring-zine-terracotta/25"
                                aria-label="Новая сходка"
                              />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="font-serif text-body font-bold text-zine-ink leading-snug line-clamp-2">
                                {ev.title}
                              </span>
                            </span>
                            {showNew && (
                              <span className="shrink-0 mt-0.5 px-2 py-0.5 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold uppercase tracking-wide">
                                Новое
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-cap text-zine-inkMuted">
                            {shortDateFmt().format(new Date(ev.dateTime))} · {formatMatchPrice(ev)}
                          </span>
                          {ev.locationName && (
                            <span className="mt-0.5 block text-cap text-zine-inkMuted truncate">
                              {ev.locationName}
                            </span>
                          )}
                          {ev.reason && (
                            <span className="mt-0.5 block text-cap font-semibold text-zine-sage">
                              {ev.reason}
                            </span>
                          )}
                        </span>
                        <ChevronRight size={18} className="shrink-0 text-zine-terracotta" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
                <p className="rounded-zine-sm bg-zine-mustard/12 border border-zine-border/70 px-3 py-2.5 text-cap text-zine-inkMuted leading-relaxed">
                  Если на это время появится ещё что-то интересное для тебя, я позову тебя в боте и покажу тут в приложении. Спасибо, что уделяешь время! 🤗
                </p>
              </div>
            ) : (
              <p className="rounded-zine-sm bg-zine-mustard/12 border border-zine-border/70 px-3.5 py-2.5 text-sm2 text-zine-inkMuted leading-relaxed">
                На это время пока тихо, но если появится что-то интересное для тебя, я позову тебя в боте и покажу тут в приложении. Спасибо, что уделяешь время! 🤗
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={startEdit}
                className="min-h-[44px] px-3 rounded-full bg-zine-card border border-zine-border text-sm2 font-bold text-zine-ink active:scale-[0.98] transition-transform cursor-pointer"
              >
                Изменить планы
              </button>
              {variant === 'banner' ? (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setHighlightedNewIds([]);
                    setExpanded(false);
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
                >
                  Свернуть
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    onScrollToMeetups?.();
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold inline-flex items-center gap-1 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  К сходкам
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Ошибка сохранения */}
        {error && (
          <div className="mt-3 rounded-zine-sm border border-zine-terracotta/40 bg-zine-terracotta/10 px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="text-cap font-semibold text-zine-ink">{error}</span>
            {lastPayload && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submit(lastPayload)}
                className="shrink-0 min-h-[36px] px-3 rounded-full bg-zine-terracotta text-white text-cap font-bold cursor-pointer"
              >
                Ещё раз
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (variant === 'reel') {
    return (
      <div className="h-full snap-start px-3 pt-2 pb-4 flex flex-col justify-between overflow-y-auto no-scrollbar">
        <div className="my-auto">{cardInner}</div>
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('selection');
            onScrollToMeetups?.();
          }}
          className="mt-3 mx-auto min-h-[44px] px-4 inline-flex items-center gap-1.5 text-cap font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
        >
          <span>Листай вниз к сходкам</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return cardInner;
};

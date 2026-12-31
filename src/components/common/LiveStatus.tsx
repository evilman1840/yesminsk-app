import { useEffect, useId, useRef, useState } from 'react';
import { Bell, Plus, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import { useBackButton } from '../../hooks/useTelegram';
import { telegramService } from '../../services/telegram';
import { offerPhrases, shortOffer, upperFirst, wantChips } from '../../texts/liveStatus';
import type { AppEvent, LiveStatus } from '../../types';
import { usePlus } from '../../plus/context';
import { splitChips, wishIntents } from '../../plus/wishIntent';
import { WishPilotCard } from '../../plus/WishPilot';

export function currentLiveStatus(status?: LiveStatus | null) {
  return status && Date.parse(status.expiresAt) > Date.now() ? status : null;
}

export function useLiveStatus(status?: LiveStatus | null) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!currentLiveStatus(status) || !status) return;
    const timer = window.setTimeout(() => refresh(value => value + 1), Date.parse(status.expiresAt) - Date.now() + 20);
    return () => window.clearTimeout(timer);
  }, [status?.expiresAt]);
  return currentLiveStatus(status);
}

export function useLiveStatusExpiry(users: { liveStatus?: LiveStatus | null }[], enabled = true) {
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const next = users.reduce((time, user) => {
      const active = currentLiveStatus(user.liveStatus);
      return active ? Math.min(time, Date.parse(active.expiresAt)) : time;
    }, Infinity);
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => refresh(value => value + 1), Math.max(0, next - Date.now()) + 20);
    return () => window.clearTimeout(timer);
  }, [users, enabled, revision]);
  return revision;
}

export function LiveStatusText({ status, compact = false, onPhoto = false }: { status?: LiveStatus | null; compact?: boolean; onPhoto?: boolean }) {
  const active = useLiveStatus(status);
  if (!active) return null;
  if (onPhoto) return <span className="relative inline-grid w-fit max-w-[min(100%,240px)] gap-1 rounded-2xl border border-zine-border bg-zine-cardElevated px-3 py-2 text-left text-cap leading-tight text-zine-ink shadow-zine">
    <span aria-hidden className="absolute -bottom-1 left-4 h-2 w-2 rotate-45 border-b border-r border-zine-border bg-zine-cardElevated" />
    {active.want && <span className="relative min-w-0 font-bold [overflow-wrap:anywhere]">{upperFirst(active.want)}</span>}
    {active.offer && <span className="relative min-w-0 text-zine-inkMuted [overflow-wrap:anywhere]"><b className="mr-1 font-semibold">Могу:</b>{active.offer}</span>}
  </span>;
  if (compact) return <span className="relative grid max-w-[min(100%,17rem)] gap-y-0.5 rounded-2xl border border-zine-border bg-zine-cardElevated px-2.5 py-1.5 text-cap leading-tight text-zine-ink shadow-zine-sm">
    <span aria-hidden className="absolute -left-1 top-2.5 size-2 rotate-45 border-b border-l border-zine-border bg-zine-cardElevated" />
    {active.want && <span className="relative truncate font-bold">{upperFirst(active.want)}</span>}
    {active.offer && <span className="relative truncate text-zine-inkMuted">{shortOffer(active.offer)}</span>}
  </span>;
  return <span className="block rounded-zine-sm bg-zine-card p-3 text-sm2 text-zine-ink break-words space-y-1">
    {active.want && <span className="block font-bold">{upperFirst(active.want)}</span>}
    {active.offer && <span className="block text-zine-inkMuted"><b className="font-semibold text-zine-ink">Могу:</b> {active.offer}</span>}
  </span>;
}

const press = 'transition-transform motion-reduce:transition-none motion-safe:active:scale-[0.97]';
const toastStyle = {
  background: 'rgb(var(--c-card-elevated))',
  color: 'rgb(var(--c-ink))',
  borderColor: 'rgb(var(--c-border))',
  pointerEvents: 'none' as const,
};

function hoursUntilEvening(): number {
  try {
    const minskHour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/Minsk', hour: '2-digit', hour12: false }));
    const diff = 23 - minskHour;
    if (diff >= 4 && diff <= 14) return diff;
  } catch {
    /* fallback */
  }
  return 6;
}

const hourMs = 3600000;
export function LiveStatusEditor({ status, visible = true, mapHidden = false, onClose, onSave, events, onOpenMeetup, onOpenActivity, activityUnread = 0 }: {
  status?: LiveStatus | null;
  visible?: boolean;
  mapHidden?: boolean;
  events?: AppEvent[];
  onOpenMeetup?: (event: AppEvent) => void;
  onClose: () => void;
  onSave: (want: string, offer: string, hours: number, alsoWantNow?: boolean) => Promise<{ pendingReview?: true }>;
  onOpenActivity?: () => void;
  activityUnread?: number;
}) {
  const active = useLiveStatus(status);
  const { enabled, hidden } = usePlus();
  const pilot = enabled && !hidden && visible && events && onOpenMeetup;
  const [allIdeas, setAllIdeas] = useState(false);
  const [submittedWant, setSubmittedWant] = useState('');
  const eveningHours = hoursUntilEvening();
  const quickDurations = [
    { label: '3 ч', value: 3 },
    { label: 'До вечера', value: eveningHours === 3 ? 6 : eveningHours },
    { label: 'Сутки', value: 24 },
  ];
  const presetValues = quickDurations.map((d) => d.value);

  const [want, setWant] = useState(active?.want || '');
  const [offer, setOffer] = useState(active?.offer || '');
  const [showOffer, setShowOffer] = useState(Boolean(active?.offer));
  const [hours, setHours] = useState(
    String(active ? Math.min(48, Math.max(1, Math.ceil((Date.parse(active.expiresAt) - Date.now()) / hourMs))) : quickDurations[1].value)
  );
  const [customHours, setCustomHours] = useState(() => Boolean(active) && !presetValues.includes(Number(hours)));
  const [alsoWantNow, setAlsoWantNow] = useState(true);
  const [open, setOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [failure, setFailure] = useState<{ message: string; clearing: boolean } | null>(null);
  const offerId = useId();
  const reducedMotion = useReducedMotion();

  const shortIdeas = ['на кофе', 'погулять', 'в кино', 'в настолки', 'на квиз'];
  const ideas = !enabled ? wantChips : allIdeas ? splitChips :
    splitChips.filter(c => shortIdeas.includes(c.value) || c.value === want.trim().toLowerCase());
  const duration = Number(hours);
  const validDuration = Number.isInteger(duration) && duration >= 1 && duration <= 48;

  useBackButton(open && !submittedWant ? () => closeButton.current?.click() : null);

  const save = async (targetDuration: number) => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setFailure(null);
    try {
      const { pendingReview } = await onSave(want, offer, targetDuration, visible && !hidden && alsoWantNow);
      const offerWish = targetDuration && !pendingReview && pilot && wishIntents(want).length;
      if (pendingReview) toast('Статус скрыт до проверки', { style: toastStyle });
      else if (targetDuration && !offerWish) {
        toast.success(
          hidden || !visible ? 'Планы сохранены. Видимость не изменилась.'
            : mapHidden ? 'Планы обновлены в анкете. Метка скрыта.'
            : alsoWantNow ? 'Планы на карте и ⚡ в «Людях» включены' : 'Планы на карте обновлены',
          { style: toastStyle }
        );
      }
      else if (!targetDuration) toast.success('Статус снят', { style: toastStyle });
      telegramService.haptic('success');
      if (offerWish) setSubmittedWant(want);
      else closeButton.current?.click();
    } catch (err) {
      setFailure({ message: err instanceof Error ? err.message : 'Не удалось сохранить статус', clearing: targetDuration === 0 });
      telegramService.haptic('error');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  const chooseHours = (value: number) => {
    telegramService.haptic('light');
    setHours(String(value));
    setCustomHours(false);
  };

  if (submittedWant && pilot) return <WishPilotCard want={submittedWant} events={events} onOpenMeetup={onOpenMeetup} onClose={onClose} />;

  const headerButton = `relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-zine-inkMuted hover:bg-zine-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta ${press}`;

  return <Drawer.Root open={open} onOpenChange={setOpen} autoFocus={false} onAnimationEnd={open => { if (!open) onClose(); }}>
    <Drawer.Portal>
      <Drawer.Overlay className="fixed inset-0 z-[60] bg-zine-ink/50 motion-reduce:!animate-none" />
      <Drawer.Content className="fixed inset-x-0 bottom-0 z-[61] mx-auto flex max-h-[calc(min(100dvh,var(--tg-viewport-height,100dvh))-max(16px,env(safe-area-inset-top),var(--tg-safe-area-inset-top,0px),var(--tg-content-safe-area-inset-top,0px)))] w-full max-w-[420px] flex-col rounded-t-zine-lg bg-zine-cardElevated text-zine-ink shadow-zine-float outline-none motion-reduce:!animate-none">
        <div className="shrink-0 px-4 pb-2 pt-3">
          <Drawer.Handle className="!h-1 !w-10 !bg-zine-border" />
          <div className="mt-2 flex items-center gap-1">
            <Drawer.Title className="flex-1 font-serif text-title font-bold">Планы на сегодня</Drawer.Title>
            {onOpenActivity && <button type="button" aria-label={activityUnread ? `Уведомления и новости, новых: ${activityUnread}` : 'Уведомления и новости'}
              className={headerButton} onClick={() => { telegramService.haptic('light'); onOpenActivity(); }}>
              <Bell size={20} aria-hidden />
              {activityUnread > 0 && <span aria-hidden className="absolute right-2 top-2 h-2 w-2 rounded-full bg-zine-terracotta ring-2 ring-zine-cardElevated" />}
            </button>}
            <Drawer.Close ref={closeButton} type="button" aria-label="Закрыть" className={`${headerButton} bg-zine-card`}>
              <X size={21} aria-hidden />
            </Drawer.Close>
          </div>
          <Drawer.Description className="mt-1 text-cap text-zine-inkMuted">{hidden || !visible
            ? 'Тебя не видно на карте и в «Людях». Планы появятся, если вернёшь анкету до окончания статуса.'
            : mapHidden ? 'Планы появятся в анкете. Метка на карте останется скрытой.'
            : 'Планы будут видны в анкете и рядом с меткой на карте.'}
          </Drawer.Description>
        </div>

        <form className="flex min-h-0 flex-col" onSubmit={event => { event.preventDefault(); if (validDuration && (want.trim() || offer.trim())) void save(duration); }}>
          <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 pt-2">
            <div>
              <label className="block text-sm2 font-bold">Куда зовёшь или чего хочется?
                <input
                  className="field mt-2"
                  value={want}
                  maxLength={45}
                  onChange={event => setWant(event.target.value)}
                  placeholder="Например, на кофе или погулять"
                />
              </label>

              {/* Живые чипы всегда открыты: 1 тап и готово */}
              <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Быстрые идеи">
                {ideas.map((chip) => {
                  const selected = want.trim().toLowerCase() === chip.value.toLowerCase();
                  return (
                    <button
                      type="button"
                      key={chip.value}
                      aria-pressed={selected}
                      onClick={() => {
                        telegramService.haptic('selection');
                        setWant(selected ? '' : chip.value);
                      }}
                      className={`min-h-11 px-3 py-1.5 rounded-full border text-cap font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${press} ${
                        selected
                          ? 'border-zine-terracotta bg-zine-terracotta/15 text-zine-ink font-bold'
                          : 'border-zine-border bg-zine-card text-zine-ink'
                      }`}
                    >
                      <span aria-hidden>{chip.emoji}</span>
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
                {enabled && <button type="button" aria-expanded={allIdeas} onClick={() => {
                  telegramService.haptic('selection'); setAllIdeas(v => !v);
                }} className={`min-h-11 rounded-full border border-dashed border-zine-inkMuted/50 px-3 text-cap font-bold text-zine-ink ${press}`}>
                  {allIdeas ? 'Свернуть' : 'Ещё идеи'}
                </button>}
              </div>
            </div>

            {/* Дополнительное «Могу»: скрыто по умолчанию, чтобы не перегружать */}
            <div>
              <button
                type="button"
                aria-expanded={showOffer}
                aria-controls={showOffer ? offerId : undefined}
                onClick={() => {
                  telegramService.haptic('light');
                  setShowOffer((v) => !v);
                }}
                className={`inline-flex min-h-11 items-center gap-1.5 text-sm2 font-semibold text-zine-inkMuted cursor-pointer ${press}`}
              >
                <Plus size={16} aria-hidden className={`transition-transform ${showOffer ? 'rotate-45' : ''}`} />
                <span>{showOffer ? 'Скрыть «чем могу поделиться»' : 'Добавить, чем могу поделиться'}</span>
              </button>

              <AnimatePresence initial={false}>
                {showOffer && (
                  <motion.div
                    key={offerId}
                    id={offerId}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 350, damping: 30 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-1 pb-1 space-y-2">
                      <input
                        aria-label="Чем могу поделиться"
                        className="field"
                        value={offer}
                        maxLength={45}
                        onChange={event => setOffer(event.target.value)}
                        placeholder={offerPhrases[0]}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {offerPhrases.map((phrase) => {
                          const selected = offer.trim().toLowerCase() === phrase.toLowerCase();
                          return (
                            <button
                              type="button"
                              aria-pressed={selected}
                              key={phrase}
                              onClick={() => {
                                telegramService.haptic('light');
                                setOffer(selected ? '' : phrase);
                              }}
                              className={`min-h-11 rounded-full border px-3 text-cap font-semibold cursor-pointer ${press} ${
                                selected
                                  ? 'border-zine-sage bg-zine-sage/15 text-zine-ink'
                                  : 'border-zine-border bg-zine-card text-zine-inkMuted'
                              }`}
                            >
                              {phrase}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm2 font-bold">Сколько показывать</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {quickDurations.map((opt) => (
                  <button
                    type="button"
                    aria-pressed={!customHours && duration === opt.value}
                    key={opt.label}
                    onClick={() => chooseHours(opt.value)}
                    className={`min-h-11 rounded-full bg-zine-card border border-zine-border px-2 text-cap font-bold tabular-nums cursor-pointer aria-pressed:bg-zine-ink aria-pressed:border-zine-ink aria-pressed:text-zine-paper ${press}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-expanded={customHours}
                  onClick={() => {
                    telegramService.haptic('light');
                    if (validDuration || !customHours) setCustomHours(!customHours);
                  }}
                  className={`min-h-11 text-sm2 font-semibold text-zine-inkMuted cursor-pointer ${press}`}
                >
                  Своё время{!customHours && validDuration && !presetValues.includes(duration) ? ` · ${duration} ч` : ''}
                </button>
                {customHours && (
                  <label className="flex items-center gap-2 text-cap text-zine-inkMuted">
                    <input
                      aria-label="Своё время в часах"
                      className="field min-h-11 !w-[72px] !px-2 text-center tabular-nums"
                      type="number"
                      min={1}
                      max={48}
                      required
                      inputMode="numeric"
                      value={hours}
                      onChange={event => setHours(event.target.value)}
                    />
                    от 1 до 48 ч
                  </label>
                )}
              </div>
            </fieldset>

            {visible && !hidden && <button
              type="button"
              role="switch"
              aria-checked={alsoWantNow}
              onClick={() => {
                telegramService.haptic('selection');
                setAlsoWantNow((v) => !v);
              }}
              className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-zine-sm border border-zine-border bg-zine-card px-3.5 py-2.5 text-left cursor-pointer ${press}`}
            >
              <span className="min-w-0">
                <span className="block text-sm2 font-bold text-zine-ink">⚡ Могу сейчас</span>
                <span className="mt-0.5 block text-cap text-zine-inkMuted">На это время анкета поднимется в «Людях»</span>
              </span>
              <span aria-hidden className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors ${alsoWantNow ? 'bg-zine-sage' : 'bg-zine-inkMuted'}`}>
                <span className={`block h-6 w-6 rounded-full bg-zine-cardElevated shadow motion-safe:transition-transform ${alsoWantNow ? 'translate-x-5' : 'translate-x-0'}`} />
              </span>
            </button>}

            {active && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(0)}
                className={`min-h-11 text-sm2 font-semibold text-zine-inkMuted disabled:opacity-50 cursor-pointer ${press}`}
              >
                {failure?.clearing ? 'Повторить снятие' : 'Снять статус'}
              </button>
            )}
          </div>
          <div className="shrink-0 space-y-2 border-t border-zine-border bg-zine-cardElevated px-4 pt-3 pb-[calc(12px+max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px),var(--tg-content-safe-area-inset-bottom,0px)))]">
            {active && <p className="text-cap text-zine-inkMuted">Текущий статус до {new Date(active.expiresAt).toLocaleString('ru-RU', { timeZone: 'Europe/Minsk', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} по Минску.</p>}
            {failure && <p role="alert" className="text-cap text-zine-danger">{failure.message}</p>}
            <button
              type="submit"
              aria-busy={saving}
              disabled={saving || !validDuration || (!want.trim() && !offer.trim())}
              className={`min-h-12 w-full rounded-zine-sm bg-zine-ink px-3 font-bold text-zine-paper disabled:bg-zine-card disabled:text-zine-inkMuted cursor-pointer ${press}`}
            >
              {saving ? 'Сохраняем…' : failure && !failure.clearing ? 'Попробовать ещё раз' : active ? 'Обновить планы' : hidden || !visible || mapHidden ? 'Сохранить планы' : 'Показать на карте'}
            </button>
          </div>
        </form>
      </Drawer.Content>
    </Drawer.Portal>
  </Drawer.Root>;
}

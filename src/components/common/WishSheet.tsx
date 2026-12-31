import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Check, MapPin, Users, Trash2, Plus } from 'lucide-react';
import { AppEvent, EventTemplate, CUSTOM_TEMPLATE, PlaceItem, WishItem, WishSummaryItem, WishWindow } from '../../types';
import { api, AnyaWeeklyPlanResponse } from '../../services/api';
import { AnyaWeeklyCard, AnyaWeeklySavePayload } from '../events/AnyaWeeklyCard';
import { telegramService } from '../../services/telegram';
import { loadTemplates, cachedTemplates } from '../../utils/templatesStore';
import { BottomSheet } from '../ui/BottomSheet';
import { WISH_TEXTS as T, wishLine, wishProgress, wishCounter } from '../../texts/wishes';
import { SUGGEST_TEXTS as SG } from '../../texts/suggest';
import { SuggestPlaceSheet } from './SuggestPlaceSheet';
import { getSavedUserCity } from '../../config/belarusCities';
import { askBotAccess } from '../../services/botAccess';
import { MeetupSuggestionRows } from './MeetupSuggestionRows';

const lateInMinsk = () => new Date(Date.now() + 3 * 3600000).getUTCHours() >= 20;
const WINDOWS: WishWindow[] = ['today', 'tomorrow', 'weekend', 'week'];
// Счётчики этих желаний не показываем на карточках мест
export const DELICATE_KINDS = ['support'];

// Обязательный выбор в шаблоне (вид спорта): без «Другое», желания совпадают по конкретному виду
const subFieldOf = (tpl?: EventTemplate | null) => {
  const f = tpl?.fields.find((x) => x.type === 'select' && x.required);
  return f ? { ...f, options: (f.options || []).filter((o) => o.value !== 'other') } : null;
};

type Wishes = Awaited<ReturnType<typeof api.getWishes>>;
type Page = 'all' | 'mine' | 'details' | 'places' | 'others' | 'saved';
const primary = 'w-full min-h-[50px] px-3 rounded-zine-sm text-body font-bold bg-zine-ink text-zine-paper active:scale-[0.98] transition-transform disabled:bg-zine-card disabled:text-zine-inkMuted';
const row = 'w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 rounded-zine-sm text-left text-sm2 font-semibold transition-transform active:scale-[0.98]';
const backStyle = 'min-h-[44px] flex items-center gap-1 text-sm2 font-bold text-zine-terracotta active:scale-[0.98] transition-transform';
const tones = ['bg-zine-mustard/15','bg-zine-sage/15','bg-zine-terracotta/10','bg-zine-plum/10','bg-zine-sky/10','bg-zine-blush/15'];
const titles: Record<string, string> = { coffee: 'На кофе', walk: 'Погулять', sport: 'Спорт', cinema: 'В кино' };
const order = ['coffee', 'walk', 'boardgames', 'cinema', 'sport', 'relax'];
const label = (t: EventTemplate) => titles[t.key] || t.name;
const allowsCounts = (key: string) => key !== CUSTOM_TEMPLATE && !DELICATE_KINDS.includes(key);
const wanting = (n: number) => n % 10 === 1 && n % 100 !== 11 ? `${n} хочет` : `${n} хотят`;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const tap = () => telegramService.haptic('selection');

export const WishSheet: React.FC<{
  places?: PlaceItem[];
  presetPlace?: PlaceItem | null;
  onClose: () => void;
  onChanged?: () => void;
  onOpenPeople?: (item: WishSummaryItem) => void;
  onOpenKind?: (kind: string, includesMe: boolean) => void;
  onOpenMeetup?: (event: AppEvent) => void;
  onOpenEventById?: (eventId: string) => void;
  onAnyaPlanChanged?: (res: AnyaWeeklyPlanResponse) => void;
  presetKind?: string | null;
  presetSport?: string | null;
  onCreated?: (wish: WishItem) => void;
  onReturn?: () => void;
  returnLabel?: string;
  presetWindow?: WishWindow | null;
  quick?: boolean;
  focusMine?: boolean;
  focusWishId?: string;
}> = ({ places = [], presetPlace, onClose, onChanged, onOpenPeople, onOpenKind, onOpenMeetup, onOpenEventById, onAnyaPlanChanged,
  presetKind = null, presetSport = null, onCreated, onReturn, returnLabel, presetWindow = null, quick: quickStart = false, focusMine, focusWishId }) => {
  const [page, setPage] = useState<Page>(focusMine || focusWishId ? 'mine' : presetKind ? 'details' : 'all');
  const [templates, setTemplates] = useState(cachedTemplates());
  const [data, setData] = useState<Wishes | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [quick, setQuick] = useState(quickStart && Boolean(presetKind));
  const [kind, setKind] = useState(presetKind);
  const [sport, setSport] = useState<string | null>(presetKind === CUSTOM_TEMPLATE ? null : presetSport);
  const [custom, setCustom] = useState(presetKind === CUSTOM_TEMPLATE ? presetSport || '' : '');
  const [time, setTime] = useState(presetWindow);
  const [place, setPlace] = useState(presetPlace ?? null);
  const [query, setQuery] = useState('');
  const [suggest, setSuggest] = useState(false);
  const [suggested, setSuggested] = useState('');
  const [saved, setSaved] = useState<WishItem | null>(null);
  const [selectedWish, setSelectedWish] = useState<string | null>(focusWishId ?? null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [anyaWeekly, setAnyaWeekly] = useState<AnyaWeeklyPlanResponse | null>(null);
  const [anyaLoading, setAnyaLoading] = useState(!presetPlace);
  const [openAnyaEdit] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('anyaEdit') === '1') {
        url.searchParams.delete('anyaEdit');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  });
  const top = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLDivElement>(null);
  const mine = data?.mine ?? [];
  const max = data?.maxActive ?? 5;
  const full = mine.length >= max;
  const kinds = useMemo(() => {
    const list = (templates ?? []).filter(t => t.key !== CUSTOM_TEMPLATE && t.wishPhrase);
    const rank = (key: string) => order.includes(key) ? order.indexOf(key) : order.length;
    return list.sort((a,b) => rank(a.key) - rank(b.key));
  }, [templates]);
  const tpl = kinds.find(t => t.key === kind);
  const field = subFieldOf(tpl);
  const pickedOption = field?.options.find(o => o.value === sport);
  const isCustom = kind === CUSTOM_TEMPLATE;
  const canChooseTime = isCustom ? custom.replace(/[^a-zа-яё]/gi, '').length >= 2 : Boolean(tpl && (!field || sport));
  // Минск, UTC+3. До последнего автоматического варианта в 22:00
  // нужно строго больше двух часов. Ручной поиск на сегодня остаётся.
  const [late, setLate] = useState(lateInMinsk);
  useEffect(() => {
    const refresh = () => setLate(lateInMinsk());
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const instant = quick && !isCustom && !presetWindow;
  const others = (data?.summary ?? []).filter(s => s.count > Number(s.includesMe) &&
    (!presetPlace || (s.placeId === presetPlace.id && !DELICATE_KINDS.includes(s.kind)))).sort((a,b) => b.count - a.count);
  const filteredPlaces = places.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,30);
  const placeName = (id: string | null) => places.find(p => p.id === id)?.name;
  const load = async () => {
    setLoadError(false);
    try {
      const [list, result, weekly] = await Promise.all([
        loadTemplates(),
        api.getWishes(),
        presetPlace ? Promise.resolve(null) : api.getAnyaWeeklyPlan().catch(() => null)
      ]);
      if (!list.length) throw new Error('Нет шаблонов');
      setTemplates(list);
      setData(result);
      if (weekly) setAnyaWeekly(weekly);
      setAnyaLoading(false);
      if (result.mine.length >= result.maxActive) setPage('mine');
      else if (presetKind && presetKind !== CUSTOM_TEMPLATE && !list.some(t => t.key === presetKind && t.wishPhrase)) setPage('all');
    } catch {
      setAnyaLoading(false);
      setLoadError(true);
    }
  };
  const handleSaveAnyaPlan = async (payload: AnyaWeeklySavePayload) => {
    const res = await api.saveAnyaWeeklyPlan(payload);
    setAnyaWeekly(res);
    onAnyaPlanChanged?.(res);
    if (res.wishCreated) {
      const fresh = await api.getWishes().catch(() => null);
      if (fresh) setData(fresh);
      onChanged?.();
    }
  };
  const handleMarkAnyaSeen = (eventIds: string[]) => {
    if (!eventIds.length) return;
    const idSet = new Set(eventIds.map(String));
    setAnyaWeekly((prev) => {
      if (!prev) return prev;
      const updated = prev.matchingEvents.map((m) => (idSet.has(String(m.id)) ? { ...m, isNew: false } : m));
      const next = {
        ...prev,
        matchingEvents: updated,
        unseenCount: updated.filter((m) => m.isNew).length
      };
      onAnyaPlanChanged?.(next);
      return next;
    });
    api.markAnyaWeeklyMatchesSeen(eventIds).catch(() => {});
  };
  const handleToggleAnyaNotify = async (enabled: boolean) => {
    const res = await api.setAnyaWeeklyNotify(enabled);
    setAnyaWeekly((prev) => {
      const next = prev ? { ...prev, plan: res.plan } : null;
      if (next) onAnyaPlanChanged?.(next);
      return next;
    });
  };
  useEffect(() => { void load(); }, []);
  const ready = Boolean(data && templates);
  useEffect(() => {
    if (ready) (page === 'mine' && focused.current ? focused.current : top.current)?.scrollIntoView({ block: 'start' });
  }, [page, ready]);
  const go = (next: Page) => {
    tap();
    setError('');
    setRemoving(null);
    setPage(next);
  };
  const choose = (key: string) => {
    setKind(key);
    setTime(presetWindow);
    setSport(null);
    setCustom('');
    setQuick(false);
    setPlace(presetPlace ?? null);
    setSuggested('');
    go('details');
  };
  const save = async (choice: Pick<WishItem, 'kind' | 'sport' | 'timeWindow' | 'placeId'>) => {
    if (busy || full) return;
    setBusy(true);
    setError('');
    void askBotAccess();
    try {
      const { wish } = await api.createWish(choice);
      telegramService.haptic('success');
      setSaved(wish);
      onCreated?.(wish);
      setData(prev => prev && {
        ...prev,
        mine: [wish, ...prev.mine],
        summary: prev.summary.map(s => s.kind === wish.kind && s.sport === wish.sport && s.timeWindow === wish.timeWindow && s.placeId === wish.placeId && !s.includesMe
          ? { ...s, includesMe: true, count: s.count + 1 } : s)
      });
      setSelectedWish(wish.id);
      setPage('saved');
      onChanged?.();
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || T.failed);
      if (err?.status === 409) {
        setPage('mine');
        await load();
      }
    } finally { setBusy(false); }
  };
  const saveSelection = (timeWindow: WishWindow) => {
    if (kind && canChooseTime) void save({ kind, sport: isCustom ? custom.trim() : sport, timeWindow, placeId: place?.id ?? null });
  };
  const cancel = async (id: string) => {
    setBusy(true);
    setError('');
    try {
      await api.cancelWish(id);
      setData(prev => prev && { ...prev, mine: prev.mine.filter(w => w.id !== id) });
      setRemoving(null);
      onChanged?.();
      await load();
    } catch { setError('Не удалось убрать желание. Попробуй ещё раз.'); }
    finally { setBusy(false); }
  };
  const countAt = (window: WishWindow) => {
    if (!kind || !allowsCounts(kind) || !canChooseTime) return 0;
    if (place) {
      const item = others.find(s => s.kind === kind && s.sport === sport && s.timeWindow === window && s.placeId === place.id);
      return item ? item.count - Number(item.includesMe) : 0;
    }
    return data?.windowCounts?.find(s => s.kind === kind && s.sport === sport && s.timeWindow === window)?.count ?? 0;
  };
  const returnToOffer = page === 'details' && kind === presetKind && onReturn;
  const back = returnToOffer ? () => { tap(); onReturn(); } : page === 'places' ? () => go('details') :
    page === 'others' || page === 'details' || (page === 'mine' && !full) ? () => go('all') : undefined;
  const title = page === 'saved' ? 'Желание сохранено' : page === 'places' ? 'Где встретимся?' :
    page === 'others' ? 'Уже хотят' : page === 'details' && isCustom ? (presetSport === 'квиз' && custom.trim() === 'квиз' ? '💡 Квиз' : '✍️ Своё') : page === 'details' && tpl ? `${tpl.emoji} ${label(tpl)}` : T.sheetTitle;
  const submit = isCustom || field ? T.submit : `Хочу ${tpl?.wishPhrase || ''}`;
  const total = (key: string) => !presetPlace && allowsCounts(key) ? data?.kindCounts?.[key] ?? 0 : 0;
  const kindsWithPeople = kinds.filter(t => total(t.key) > 0);
  const kindsWithoutPeople = kinds.filter(t => total(t.key) === 0);
  const defaultCount = Math.max(6, kindsWithPeople.length);
  const displayKinds = [...kindsWithPeople, ...kindsWithoutPeople];
  const progress = (w: WishItem) => {
    const n = w.status === 'matched' ? w.groupSize : 1;
    return <div className="space-y-2 text-sm2 text-zine-inkMuted">
      <ProgressDots n={n} of={data?.proposeAt ?? 3} />
      <p>{wishProgress(n, data?.proposeAt ?? 3)}</p>
    </div>;
  };
  const people = (key: string, variant: string | null, window: WishWindow | null, id: string | null) => {
    if (!allowsCounts(key)) return null;
    const match = window && others.find(s => s.kind === key && s.sport === variant && s.timeWindow === window && (!id || s.placeId === id));
    const show = match && onOpenPeople ? () => {
      const allPlaces = data?.windowCounts?.find(s => s.kind === key && s.sport === variant && s.timeWindow === window);
      if (id || !allPlaces) return onOpenPeople(match);
      const includesMe = mine.some(w => w.kind === key && w.sport === variant && w.timeWindow === window && w.placeId === id);
      onOpenPeople({ ...match, placeId: id, includesMe, count: allPlaces.count + Number(includesMe) });
    } : !window && !id && !variant && total(key) && onOpenKind ? () => onOpenKind(key, mine.some(w => w.kind === key)) : null;
    return show ? <button className={row + ' bg-zine-card'} onClick={() => { tap(); show(); }}>
      <Users size={18} /><span className="flex-1">Посмотреть, кто хочет</span><ChevronRight size={17} />
    </button> : null;
  };
  const detailsFooter = page === 'details' && !instant && !full;
  const footer = !ready || loadError ? null : page === 'saved' ? (
    <button className={primary} onClick={onClose}>Готово</button>
  ) : detailsFooter || error || busy ? (
    <div className="space-y-2">
      {error && <p role="alert" className="text-sm2 text-zine-danger">{error}</p>}
      {detailsFooter ? <button className={primary} disabled={!canChooseTime || !time || busy} onClick={() => time && saveSelection(time)}>
        {busy ? 'Сохраняем…' : !canChooseTime ? (isCustom ? T.pickCustomFirst : T.pickSubFirst) : !time ? T.pickWhenFirst : submit}
      </button> : busy && <p role="status" className="text-sm2">Обновляем…</p>}
    </div>
  ) : null;

  return <BottomSheet title={title} onClose={onClose} onBack={busy ? undefined : back} footer={footer}>
    <div ref={top} className="space-y-3 text-zine-ink">
      {loadError ? (
        <div className="space-y-3">
          <p>Не удалось загрузить желания. Попробуем ещё раз?</p>
          <button className={primary} onClick={load}>Повторить</button>
        </div>
      ) : !ready ? (
        <div role="status" aria-label="Загружаем желания" className="grid grid-cols-2 gap-2">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-24 rounded-zine bg-zine-card animate-pulse" />)}
        </div>
      ) : <>
        {(page === 'all' || page === 'mine') && !presetPlace && (anyaLoading || anyaWeekly) && (
          <AnyaWeeklyCard
            variant="banner"
            plan={anyaWeekly?.plan || null}
            shouldShowCard={Boolean(anyaWeekly?.shouldShowCard)}
            matchingEvents={anyaWeekly?.matchingEvents || []}
            unseenCount={anyaWeekly?.unseenCount || 0}
            initialEdit={openAnyaEdit}
            loading={anyaLoading}
            onSave={handleSaveAnyaPlan}
            onToggleNotify={handleToggleAnyaNotify}
            onMarkSeen={handleMarkAnyaSeen}
            onOpenEvent={(id) => {
              if (onOpenEventById) {
                onOpenEventById(id);
              } else if (onOpenMeetup) {
                void api.getEventById(id).then((ev) => ev && onOpenMeetup(ev)).catch(() => {});
              }
            }}
          />
        )}
        {(page === 'all' || page === 'mine') && (
          <div className="flex rounded-full bg-zine-card p-1">
            {(['all', 'mine'] as const).map(tab => (
              <button key={tab} disabled={busy} aria-pressed={page === tab} onClick={() => go(tab)}
                className={`flex-1 min-h-[44px] rounded-full font-bold text-sm2 transition-transform active:scale-[0.98] ${page === tab ? 'bg-zine-cardElevated shadow-zine-sm' : 'text-zine-inkMuted'}`}>
                {tab === 'all' ? 'Все желания' : `Мои · ${mine.length}`}
              </button>
            ))}
          </div>
        )}
        {back && page !== 'mine' && (
          <button disabled={busy} className={backStyle} onClick={back}>
            <ChevronLeft size={17} />{page === 'places' ? 'К выбору времени' : returnToOffer ? returnLabel : 'Все желания'}
          </button>
        )}
        {page === 'all' && <>
          {full ? <button className={row + ' bg-zine-mustard/15'} onClick={() => go('mine')}>Уже {max} из {max}. Управлять желаниями <ChevronRight size={17} /></button> :
            <p className="text-sm2 text-zine-inkMuted">{presetPlace ? `📍 ${presetPlace.name}` : 'Отметь, что интересно. Бот поможет найти компанию.'}</p>}
          <div className="grid grid-cols-2 gap-2">
            {displayKinds.slice(0, expanded ? undefined : defaultCount).map((t, i) => (
              <button key={t.key} onClick={() => full ? go('mine') : choose(t.key)}
                className={`flex flex-col items-start justify-center gap-1 min-h-[98px] rounded-zine p-3 text-left active:scale-[0.98] transition-transform ${tones[i % tones.length]}`}>
                <span aria-hidden className="text-[24px] leading-none">{t.emoji}</span>
                <span className="font-serif font-bold text-body leading-tight break-words max-w-full">{label(t)}</span>
                {total(t.key) > 0 && <span className="text-cap font-semibold text-zine-inkMuted">{wanting(total(t.key))}</span>}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {displayKinds.length > defaultCount && <button className={row + ' bg-zine-card flex-1 justify-center'} aria-expanded={expanded}
              onClick={() => { tap(); setExpanded(!expanded); }}>{expanded ? 'Свернуть' : 'Ещё варианты'}</button>}
            <button className={row + ' bg-zine-card flex-1 justify-center'} onClick={() => full ? go('mine') : choose(CUSTOM_TEMPLATE)}>✍️ Своё</button>
          </div>
          {others.length > 0 && <button className={row + ' text-zine-terracotta'} onClick={() => go('others')}>
            {onOpenPeople ? 'Кто что хочет' : 'Уже хотят сюда'} <ChevronRight size={18} />
          </button>}
        </>}

        {page === 'details' && <>
          {kind && total(kind) > 0 && !sport && !place && <p className="text-sm2 text-zine-inkMuted">
            {wanting(total(kind))} · все даты
          </p>}
          {isCustom && <div>
            <label className="font-bold">{T.customLabel}
              <input autoFocus={!presetSport} className="field mt-2" value={custom} maxLength={40} placeholder={T.customPlaceholder}
                onChange={e => { setCustom(e.target.value); setError(''); }} />
            </label>
            <p className="mt-2 text-cap text-zine-inkMuted">{T.customHint}</p>
          </div>}
          {pickedOption && <button className={row + ' bg-zine-card'} disabled={busy}
            onClick={() => { tap(); setSport(null); setTime(null); setError(''); }}>
            <span>{pickedOption.emoji} {pickedOption.label}</span>
            <span className="text-zine-terracotta">Сменить</span>
          </button>}
          {field && !pickedOption && <div className="space-y-2">
            <h4 className="font-bold">{field.label || T.sportLabel}</h4>
            <div className="flex flex-wrap gap-1.5">
              {field.options.map(o => (
                <button key={o.value} disabled={busy} aria-pressed={sport === o.value}
                  className={`min-h-[44px] px-3 rounded-full font-semibold text-sm2 active:scale-[0.98] transition-transform ${sport === o.value ? 'bg-zine-ink text-zine-paper' : 'bg-zine-card'}`}
                  onClick={() => { tap(); setSport(o.value); setError(''); top.current?.scrollIntoView({ block: 'start' }); }}>
                  {o.emoji} {o.label}
                </button>
              ))}
            </div>
          </div>}
          {(canChooseTime || isCustom) && <>
            <h4 className="font-serif font-bold text-lead">{instant ? T.quickHint : 'Когда тебе удобно?'}</h4>
            <div className="space-y-1.5">
              {late && <p className="pb-2 text-sm2 text-zine-inkMuted">На сегодня бот уже не успеет предложить время. Можно выбрать завтра или посмотреть готовые Сходки на сегодня.</p>}
              {WINDOWS.map(w => {
                const count = countAt(w);
                return <button key={w} disabled={busy} aria-pressed={time === w}
                  onClick={() => { tap(); setTime(w); setError(''); if (instant) saveSelection(w); }}
                  className={row + (time === w ? ' bg-zine-ink text-zine-paper' : ' bg-zine-card')}>
                  <span className="flex-1">{T.windows[w]}</span>
                  {count > 0 && <span className="text-cap">{wanting(count)}</span>}
                  {time === w && <Check size={17} />}
                </button>;
              })}
            </div>
          </>}
          <button className={row} disabled={busy} onClick={() => { setQuick(false); setQuery(''); go('places'); }}>
            <MapPin size={18} className="shrink-0" /><span className="truncate flex-1">{place?.name || 'Где угодно'}</span>
            <span className="text-zine-terracotta">Изменить</span>
          </button>
          {suggested && <p className="text-cap text-zine-inkMuted">{suggested}</p>}
          {kind && people(kind, sport, time, place?.id ?? null)}
        </>}

        {page === 'places' && <>
          <input type="search" className="field" placeholder={T.placeSearch} aria-label={T.placeSearch} value={query} onChange={e => setQuery(e.target.value)} />
          <button className={row + ' bg-zine-card'} onClick={() => { setPlace(null); go('details'); }}>{T.anywhere}{!place && <Check size={17} />}</button>
          <button className={row + ' text-zine-terracotta'} onClick={() => setSuggest(true)}>
            {getSavedUserCity().isMinsk ? SG.wishButton : SG.wishButtonRegional}
          </button>
          {!filteredPlaces.length && <p className="text-sm2 text-zine-inkMuted">{T.noPlaces}</p>}
          {filteredPlaces.map(p => <button key={p.id} className={row + ' bg-zine-card'} onClick={() => { setPlace(p); go('details'); }}>
            {p.name}{place?.id === p.id && <Check size={17} />}
          </button>)}
          {suggest && <SuggestPlaceSheet category={tpl?.placeTypes?.[0]} context={tpl ? `«Хочу сходить»: ${tpl.wishPhrase}` : undefined}
            onClose={() => setSuggest(false)} onDone={(name, published) => { setSuggest(false); setSuggested(SG.doneText(name, published)); go('details'); }} />}
        </>}

        {page === 'others' && <>
          <p className="text-sm2 text-zine-inkMuted">{onOpenPeople ? T.othersHint : 'Нажми, чтобы отметить такое же желание.'}</p>
          {others.map(s => <button className={row + ' bg-zine-card'} key={JSON.stringify([s.kind,s.sport,s.timeWindow,s.placeId])}
            disabled={busy || (!onOpenPeople && (s.includesMe || full))}
            onClick={() => onOpenPeople ? onOpenPeople(s) : save({kind: s.kind, sport: s.sport, timeWindow: s.timeWindow, placeId: s.placeId})}>
            <span>{wishCounter(s)}{placeName(s.placeId) && ` · ${placeName(s.placeId)}`}</span>
            {onOpenPeople ? <ChevronRight className="shrink-0" size={18} /> : s.includesMe ? <Check size={18} /> : <Plus size={18} />}
          </button>)}
        </>}

        {page === 'saved' && saved && <>
          <div className="rounded-zine bg-zine-sage/10 p-4 space-y-3" role="status">
            <div className="font-serif text-lead font-bold break-words">🙌 {capitalize(wishLine(saved))}</div>
            {placeName(saved.placeId) && <p className="text-sm2">📍 {placeName(saved.placeId)}</p>}
            {progress(saved)}
          </div>
          {people(saved.kind, saved.sport, saved.timeWindow, saved.placeId)}
          {onOpenMeetup && allowsCounts(saved.kind) && <WishMeetupMatches wishId={saved.id} onOpen={onOpenMeetup} />}
          <button className={row} onClick={() => { setSelectedWish(null); go('mine'); }}>{T.myWishesChip}<ChevronRight size={18} /></button>
        </>}

        {page === 'mine' && <>
          <p className="text-sm2 text-zine-inkMuted">{full ? `Уже ${max} из ${max}. Убери одно желание, чтобы добавить новое.` :
            mine.length ? `Активные желания · ${mine.length} из ${max}` : 'Здесь появятся твои желания и подходящие сходки.'}</p>
          {mine.map(w => <div key={w.id} ref={selectedWish === w.id ? focused : undefined} className="space-y-2 p-4 bg-zine-card rounded-zine">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-serif text-body font-bold break-words">{kinds.find(t => t.key === w.kind)?.emoji || '✍️'} {capitalize(w.what)}</h4>
                <p className="text-sm2 text-zine-inkMuted">{capitalize(w.when)} · {placeName(w.placeId) || (w.placeId ? 'Место выбрано' : 'Где угодно')}</p>
              </div>
              <button className="w-11 h-11 shrink-0 grid place-items-center rounded-full bg-zine-cardElevated active:scale-[0.98] transition-transform" aria-label={T.cancel}
                disabled={busy} onClick={() => { tap(); setRemoving(w.id); }}><Trash2 size={18} /></button>
            </div>
            {removing === w.id && <div className="flex gap-2">
              <button disabled={busy} className={row + ' bg-zine-cardElevated flex-1'} onClick={() => setRemoving(null)}>Оставить</button>
              <button disabled={busy} className={row + ' text-zine-danger flex-1'} onClick={() => cancel(w.id)}>Убрать</button>
            </div>}
            {progress(w)}
            {onOpenMeetup && allowsCounts(w.kind) && <>
              <button aria-expanded={selectedWish === w.id} className={backStyle} onClick={() => { tap(); setSelectedWish(selectedWish === w.id ? null : w.id); }}>
                {selectedWish === w.id ? 'Свернуть сходки' : 'Посмотреть сходки'} <ChevronRight size={16} />
              </button>
              {selectedWish === w.id && <WishMeetupMatches wishId={w.id} onOpen={onOpenMeetup} />}
            </>}
          </div>)}
          {!full && <button disabled={busy} className={primary} onClick={() => go('all')}>{mine.length ? '+ Ещё желание' : 'Выбрать занятие'}</button>}
        </>}
      </>}
    </div>
  </BottomSheet>;
};

function WishMeetupMatches({ wishId, onOpen }: { wishId: string; onOpen: (event: AppEvent) => void }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.getWishMeetups>> | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setError(false);
    try { setResult(await api.getWishMeetups(wishId)); }
    catch { setError(true); }
  };
  useEffect(() => { void load(); }, [wishId]);

  const toggle = async () => {
    if (!result || busy) return;
    setBusy(true);
    try {
      if (!result.watching && !await askBotAccess(true)) {
        telegramService.alert('Разреши боту писать в Telegram, чтобы получать такие приглашения.');
        return;
      }
      const watch = await api.setWishMeetupWatch(wishId, !result.watching);
      setResult({ ...result, ...watch });
      telegramService.haptic('success');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  if (error) return <button type="button" onClick={() => void load()} className="min-h-[44px] text-sm2 font-bold text-zine-terracotta">Не получилось загрузить. Попробовать ещё раз</button>;
  if (!result) return <div role="status" aria-label="Ищем сходки" className="h-20 rounded-zine-sm bg-zine-card animate-pulse" />;
  return (
    <div className="space-y-2 pb-1">
      {result.items.length ? (
        <><h4 className="text-body font-bold">Подходящие сходки</h4><MeetupSuggestionRows items={result.items.map(event => ({ event }))} onOpen={({ event }) => {
          api.markWishMeetupOpened(wishId, event.id);
          onOpen(event);
        }} /></>
      ) : <p className="text-sm2 text-zine-inkMuted">На это время подходящих сходок пока нет.</p>}
      {result.attempted ? <p className="py-2 text-sm2 text-zine-inkMuted">{result.sent
        ? 'Бот уже прислал новую сходку по этому желанию.'
        : 'Оповещение завершилось. Актуальные сходки появятся здесь.'}</p> : (
        <>
          <button type="button" disabled={busy} aria-pressed={result.watching} onClick={() => void toggle()}
            className="w-full min-h-[44px] rounded-zine-sm bg-zine-sage/15 px-3 text-sm2 font-bold text-zine-ink active:scale-[0.98] transition-transform disabled:opacity-50">
            {result.watching ? '🔔 Оповещение включено · выключить' : result.items.length ? '🔔 Написать, если появится ещё' : '🔔 Написать, когда появится сходка'}
          </button>
          {result.watching && <p className="text-sm2 text-zine-inkMuted">Бот напишет один раз, если найдёт новую сходку на выбранное время.</p>}
        </>
      )}
    </div>
  );
}

// Точки прогресса группы: ● ● ○ — сколько уже есть из нужных для предложения бота
const ProgressDots: React.FC<{ n: number; of: number }> = ({ n, of }) => (
  <span className="mt-1 flex gap-1" aria-hidden>
    {Array.from({ length: of }, (_, i) => (
      <span key={i} className={`w-2 h-2 rounded-full ${i < n ? 'bg-zine-sage' : 'bg-zine-border'}`} />
    ))}
  </span>
);

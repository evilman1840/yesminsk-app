import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Loader2, Check } from 'lucide-react';
import { AppEvent, EventTemplate, CUSTOM_TEMPLATE, PlaceItem, WishItem, WishSummaryItem, WishWindow } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { loadTemplates, cachedTemplates } from '../../utils/templatesStore';
import { BottomSheet } from '../ui/BottomSheet';
import { WISH_TEXTS as T, wishLine, wishProgress } from '../../texts/wishes';
import { SUGGEST_TEXTS as SG } from '../../texts/suggest';
import { SuggestPlaceSheet } from './SuggestPlaceSheet';
import { getSavedUserCity } from '../../config/belarusCities';
import { askBotAccess } from '../../services/botAccess';
import { MeetupSuggestionRows } from './MeetupSuggestionRows';

const WINDOWS: WishWindow[] = ['today', 'tomorrow', 'weekend', 'week'];
// Счётчики этих желаний не показываем на карточках мест
export const DELICATE_KINDS = ['support'];

// Обязательный выбор в шаблоне (вид спорта): без «Другое», желания совпадают по конкретному виду
const subFieldOf = (tpl?: EventTemplate | null) => {
  const f = tpl?.fields.find((x) => x.type === 'select' && x.required);
  return f ? { ...f, options: (f.options || []).filter((o) => o.value !== 'other') } : null;
};

/**
 * «Хочу сходить»: что, когда, где (необязательно) → «Хочу!». Тут же свои желания и чужие счётчики.
 * Быстрый режим (quick): вид уже выбран, остаётся нажать «когда», и желание сохранено; место и списки по ссылке
 */
export const WishSheet: React.FC<{
  places?: PlaceItem[];
  presetPlace?: PlaceItem | null;
  onClose: () => void;
  onChanged?: () => void;
  onCreated?: (sameCount: number, groupSize: number) => void; // отметили — шторку закрывает родитель и показывает, что дальше
  onOpenPeople?: (item: WishSummaryItem) => void; // «76 человек хотят…» — кто это
  onOpenMeetup?: (event: AppEvent) => void;
  presetKind?: string | null; // вид желания уже выбран: чип в ленте, пустой фильтр
  presetWindow?: WishWindow | null;
  quick?: boolean;
  focusMine?: boolean; // открыть сразу на «Моих желаниях» (упёрлись в лимит)
  focusWishId?: string;
}> = ({ places = [], presetPlace, onClose, onChanged, onCreated, onOpenPeople, onOpenMeetup, presetKind = null, presetWindow = null, quick: quickStart = false, focusMine = false, focusWishId }) => {
  const [templates, setTemplates] = useState<EventTemplate[] | null>(cachedTemplates());
  const [mine, setMine] = useState<WishItem[]>([]);
  const [summary, setSummary] = useState<WishSummaryItem[]>([]);
  const [maxActive, setMaxActive] = useState(5);
  const [proposeAt, setProposeAt] = useState(3);
  const [quick, setQuick] = useState(quickStart);

  const [kind, setKind] = useState<string | null>(presetKind);
  const [sport, setSport] = useState<string | null>(null);
  const [timeWindow, setTimeWindow] = useState<WishWindow | null>(presetWindow);
  const [place, setPlace] = useState<PlaceItem | null>(presetPlace || null);
  const [isPlacePicker, setIsPlacePicker] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ sameCount: number } | null>(null);
  const [selectedWish, setSelectedWish] = useState<string | null>(focusWishId || null);
  const [error, setError] = useState<string | null>(null);
  const [hintField, setHintField] = useState<'what' | 'sub' | 'custom' | 'when' | null>(null);
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [suggested, setSuggested] = useState<{ name: string; published?: boolean } | null>(null);
  const userCity = getSavedUserCity();
  const [customText, setCustomText] = useState(''); // «Своё»: чего хочется, своими словами

  const whatRef = useRef<HTMLElement>(null);
  const customRef = useRef<HTMLElement>(null);
  const subRef = useRef<HTMLElement>(null);
  const whenRef = useRef<HTMLElement>(null);

  const kinds = (templates || []).filter((t) => t.key !== CUSTOM_TEMPLATE && t.wishPhrase);
  const tpl = kinds.find((t) => t.key === kind) || null;
  const subField = subFieldOf(tpl);
  const isCustom = kind === CUSTOM_TEMPLATE;
  const customValid = !isCustom || customText.trim().replace(/[^a-zа-яё]/gi, '').length >= 2;
  const ready = Boolean(kind && timeWindow && (!subField || sport) && customValid);

  const refresh = () =>
    api
      .getWishes()
      .then((r) => {
        setMine(r.mine || []);
        setSummary(r.summary || []);
        setMaxActive(r.maxActive || 5);
        setProposeAt(r.proposeAt || 3);
      })
      .catch(() => {});

  useEffect(() => {
    if (!templates) loadTemplates().then(setTemplates);
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const placeName = (id: string | null) => (id ? places.find((p) => p.id === id)?.name : null);

  const create = async (data: { kind: string; sport?: string | null; timeWindow: WishWindow; placeId?: string | null }) => {
    setBusy(true);
    setError(null);
    // Желание — бот должен суметь написать о совпадении
    askBotAccess();
    try {
      const res = await api.createWish(data);
      telegramService.haptic('success');
      const showMatches = onOpenMeetup && res.wish.kind !== CUSTOM_TEMPLATE && !DELICATE_KINDS.includes(res.wish.kind);
      if (onCreated && !showMatches) {
        onChanged?.();
        onCreated(res.sameCount, res.wish?.groupSize || 0);
        return;
      }
      setDone({ sameCount: res.sameCount });
      setKind(null);
      setSport(null);
      setCustomText('');
      setTimeWindow(null);
      if (showMatches) {
        setQuick(false);
        setSelectedWish(res.wish.id);
      }
      await refresh();
      if (showMatches) requestAnimationFrame(() => mineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      onChanged?.();
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || T.failed);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (w: WishItem) => {
    telegramService.haptic('light');
    setMine((list) => list.filter((x) => x.id !== w.id));
    await api.cancelWish(w.id).catch(() => {});
    refresh();
    onChanged?.();
  };

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? places.filter((p) => p.name.toLowerCase().includes(q)) : places).slice(0, 30);
  }, [places, query]);

  // Чужие желания: только если хочет кто-то кроме меня; в карточке места — без «поныть» (деликатная тема)
  const others = summary
    .filter((s) => !(s.includesMe && s.count === 1))
    .filter((s) => !presetPlace || (s.placeId === presetPlace.id && !DELICATE_KINDS.includes(s.kind)))
    .sort((a, b) => b.count - a.count);
  const chip = (on: boolean) =>
    `h-10 px-3.5 rounded-full border-2 text-sm2 font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
      on ? 'border-zine-terracotta bg-zine-terracotta/10 text-zine-terracotta' : 'border-zine-border bg-zine-cardElevated text-zine-ink'
    }`;
  const atLimit = mine.length >= maxActive;
  // Желаний уже максимум — быстрый режим не поможет: показываем всё, чтобы было что убрать
  useEffect(() => {
    if (atLimit) setQuick(false);
  }, [atLimit]);
  const mineRef = useRef<HTMLElement>(null);
  const focusedWishRef = useRef<HTMLDivElement>(null);
  const scrollToMine = () => {
    telegramService.haptic('selection');
    mineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const [isMineFocused, setIsMineFocused] = useState(!focusMine);
  useEffect(() => {
    if (isMineFocused || !mine.length) return;
    setIsMineFocused(true);
    const id = requestAnimationFrame(() => (focusedWishRef.current || mineRef.current)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [mine.length, isMineFocused]);
  // Быстрый режим: всё выбрано — сразу сохраняем, без кнопки внизу (свой текст — по кнопке, его ещё печатают)
  const quickSubmit = (next: { sport?: string | null; timeWindow?: WishWindow | null }) => {
    const w = next.timeWindow !== undefined ? next.timeWindow : timeWindow;
    const sp = next.sport !== undefined ? next.sport : sport;
    if (!quick || isCustom || busy || atLimit || !kind || !w || (subField && !sp)) return;
    create({ kind, sport: sp, timeWindow: w, placeId: place?.id || null });
  };

  // Нажатие на нижнюю кнопку: если чего-то не хватает, не молчим, а подсказываем и прокручиваем к нужному полю
  const missingStep: 'what' | 'sub' | 'custom' | 'when' | null = !kind
    ? 'what'
    : isCustom && !customValid
      ? 'custom'
      : subField && !sport
        ? 'sub'
        : !timeWindow
          ? 'when'
          : null;

  const submitLabel = atLimit
    ? T.limitGoMine(maxActive)
    : missingStep === 'when'
      ? T.pickWhenFirst
      : missingStep === 'sub'
        ? T.pickSubFirst
        : missingStep === 'custom'
          ? T.pickCustomFirst
          : T.submit;

  const handleFooterClick = () => {
    if (busy) return;
    if (atLimit) {
      scrollToMine();
      return;
    }
    if (missingStep) {
      telegramService.haptic('light');
      setHintField(missingStep);
      const refMap = { what: whatRef, custom: customRef, sub: subRef, when: whenRef };
      refMap[missingStep].current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (kind && timeWindow) {
      setHintField(null);
      create({ kind, sport: isCustom ? customText.trim() : sport, timeWindow, placeId: place?.id || null });
    }
  };

  return (
    <BottomSheet
      title={T.sheetTitle}
      onClose={onClose}
      footer={
        !isPlacePicker && (!quick || isCustom) && (
          <div className="space-y-2">
            {error && <p className="p-2.5 rounded-zine-sm bg-zine-danger/10 text-sm2 font-semibold text-zine-danger text-center">{error}</p>}
            <button
              type="button"
              disabled={busy}
              onClick={handleFooterClick}
              className={`w-full h-14 rounded-zine-sm text-lead font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.98] cursor-pointer ${
                ready && !atLimit ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-ink border border-zine-border'
              }`}
            >
              {busy ? <Loader2 size={22} className="animate-spin" /> : submitLabel}
            </button>
          </div>
        )
      }
    >
      {isPlacePicker ? (
        <div>
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={T.placeSearch} className="field" autoFocus />
          <div className="mt-3 space-y-1">
            {filteredPlaces.length === 0 && <p className="text-sm2 text-zine-inkMuted">{T.noPlaces}</p>}
            {filteredPlaces.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  telegramService.haptic('selection');
                  setPlace(p);
                  setIsPlacePicker(false);
                }}
                className="w-full p-3 rounded-zine-sm bg-zine-card text-left text-body font-semibold text-zine-ink cursor-pointer"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-body text-zine-inkMuted">{quick && !isCustom ? T.quickHint : T.sheetHint}</p>
            {!quick && mine.length > 0 && (
              <button
                type="button"
                onClick={scrollToMine}
                className="shrink-0 min-h-10 px-3 rounded-full bg-zine-card border border-zine-border text-sm2 font-bold text-zine-terracotta flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
              >
                <span>{T.myWishesChip}</span>
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-zine-terracotta text-white text-cap font-bold flex items-center justify-center">{mine.length}</span>
              </button>
            )}
          </div>
          {quick && atLimit && <p className="p-3 rounded-zine-sm bg-zine-card text-sm2 font-semibold text-zine-ink">{T.limit(maxActive)}</p>}

          {done && (
            <div className="p-3 rounded-zine-sm bg-zine-sage/15 text-body text-zine-ink">
              <p className="font-semibold">{T.created}</p>
              {done.sameCount > 0 && <p className="mt-1">{T.sameCount(done.sameCount)}</p>}
            </div>
          )}
          {quick && error && <p className="p-3 rounded-zine-sm bg-zine-danger/10 text-sm2 font-semibold text-zine-danger">{error}</p>}

          <section ref={whatRef} className={hintField === 'what' ? 'p-2.5 -mx-2.5 rounded-zine-sm bg-zine-terracotta/10 transition-colors' : ''}>
            <h4 className="mb-2 text-sm2 font-bold text-zine-ink">{T.whatLabel}</h4>
            {!templates ? (
              <Loader2 size={20} className="animate-spin text-zine-inkMuted" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {kinds.map((t) => (
                  <button
                    type="button"
                    key={t.key}
                    onClick={() => {
                      telegramService.haptic('selection');
                      setKind(t.key);
                      setSport(null);
                      setDone(null);
                      setError(null);
                      setHintField(null);
                      const nextHasSub = Boolean(subFieldOf(t));
                      if (!nextHasSub && !timeWindow) {
                        requestAnimationFrame(() => whenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
                      } else if (nextHasSub) {
                        requestAnimationFrame(() => subRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
                      }
                    }}
                    className={chip(kind === t.key)}
                  >
                    <span>{t.emoji}</span>
                    {t.name}
                  </button>
                ))}
                {/* Своё: вписать, чего хочется */}
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setKind(CUSTOM_TEMPLATE);
                    setSport(null);
                    setDone(null);
                    setError(null);
                    setHintField(null);
                  }}
                  className={chip(isCustom)}
                >
                  <span>✍️</span>
                  {T.customChip}
                </button>
              </div>
            )}
          </section>

          {isCustom && (
            <section ref={customRef} className={hintField === 'custom' ? 'p-2.5 -mx-2.5 rounded-zine-sm bg-zine-terracotta/10 transition-colors' : ''}>
              <h4 className="mb-2 text-sm2 font-bold text-zine-ink">{T.customLabel}</h4>
              <input type="text" value={customText} onChange={(e) => { setCustomText(e.target.value.slice(0, 40)); setHintField(null); setError(null); }} placeholder={T.customPlaceholder} className="field" autoFocus />
              <p className="mt-1.5 text-cap text-zine-inkMuted">{T.customHint}</p>
            </section>
          )}

          {subField && (
            <section ref={subRef} className={hintField === 'sub' ? 'p-2.5 -mx-2.5 rounded-zine-sm bg-zine-terracotta/10 transition-colors' : ''}>
              <h4 className="mb-2 text-sm2 font-bold text-zine-ink">{subField.label || T.sportLabel}</h4>
              <div className="flex flex-wrap gap-2">
                {subField.options.map((o) => (
                  <button
                    type="button"
                    key={o.value}
                    onClick={() => {
                      telegramService.haptic('selection');
                      setSport(o.value);
                      setHintField(null);
                      setError(null);
                      if (!quick && !timeWindow) {
                        requestAnimationFrame(() => whenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
                      }
                      quickSubmit({ sport: o.value });
                    }}
                    className={chip(sport === o.value)}
                  >
                    {o.emoji && <span>{o.emoji}</span>}
                    {o.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section ref={whenRef} className={hintField === 'when' ? 'p-2.5 -mx-2.5 rounded-zine-sm bg-zine-terracotta/10 transition-colors' : ''}>
            <h4 className="mb-2 text-sm2 font-bold text-zine-ink">{T.whenLabel}</h4>
            <div className="flex flex-wrap gap-2">
              {WINDOWS.map((w) => (
                <button
                  type="button"
                  key={w}
                  onClick={() => {
                    telegramService.haptic('selection');
                    setTimeWindow(w);
                    setDone(null);
                    setError(null);
                    setHintField(null);
                    quickSubmit({ timeWindow: w });
                  }}
                  className={chip(timeWindow === w)}
                >
                  {T.windows[w]}
                </button>
              ))}
            </div>
          </section>

          {quick ? (
            <button type="button" onClick={() => setQuick(false)} className="text-sm2 font-semibold text-zine-mustard cursor-pointer">
              {T.quickMore} →
            </button>
          ) : (
          <>
          <section>
            <h4 className="mb-2 text-sm2 font-bold text-zine-ink">{T.whereLabel}</h4>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setPlace(null)} className={chip(!place)}>
                {T.anywhere}
              </button>
              {place ? (
                <button type="button" onClick={() => setIsPlacePicker(true)} className={chip(true)}>
                  📍 <span className="max-w-[200px] truncate">{place.name}</span>
                </button>
              ) : (
                places.length > 0 && (
                  <button type="button" onClick={() => setIsPlacePicker(true)} className={chip(false)}>
                    {T.pickPlace}
                  </button>
                )
              )}
              {/* Нужного места нет в базе — можно предложить или сразу добавить своё */}
              <button type="button" onClick={() => setIsSuggestOpen(true)} className={chip(false)}>
                {userCity.isMinsk ? SG.wishButton : SG.wishButtonRegional}
              </button>
            </div>
            {suggested && <p className="mt-2 text-sm2 text-zine-ink">{SG.doneText(suggested.name, suggested.published)}</p>}
          </section>
          {isSuggestOpen && (
            <SuggestPlaceSheet
              category={tpl?.placeTypes?.[0]}
              context={tpl ? `«Хочу сходить»: ${tpl.wishPhrase}` : undefined}
              onClose={() => setIsSuggestOpen(false)}
              onDone={(name, published) => {
                setIsSuggestOpen(false);
                setSuggested({ name, published });
              }}
            />
          )}

          {/* Чужие желания: нажать — хотеть того же */}
          {others.length > 0 && (
            <section>
              <h4 className="text-sm2 font-bold text-zine-ink">{T.othersTitle}</h4>
              <p className="mb-2 text-cap text-zine-inkMuted">{T.othersHint}</p>
              <div className="space-y-2">
                {others.map((s) => (
                  <button
                    type="button"
                    key={`${s.kind}-${s.sport}-${s.timeWindow}-${s.placeId}`}
                    disabled={!onOpenPeople && (s.includesMe || busy || atLimit)}
                    onClick={() => (onOpenPeople ? onOpenPeople(s) : create({ kind: s.kind, sport: s.sport, timeWindow: s.timeWindow, placeId: s.placeId }))}
                    className="w-full p-3 rounded-zine-sm bg-zine-card flex items-center gap-3 text-left cursor-pointer disabled:cursor-default"
                  >
                    <span className="min-w-0 flex-1 text-body text-zine-ink">
                      <b>🙋 {T.barCounter(s.count, s.what, s.when)}</b>
                      {placeName(s.placeId) && <span className="text-zine-inkMuted"> · {placeName(s.placeId)}</span>}
                    </span>
                    {s.includesMe && <span className="shrink-0 text-sm2 font-bold text-zine-sage">{T.meToo}</span>}
                  </button>
                ))}
              </div>
            </section>
          )}

          {mine.length > 0 && (
            <section ref={mineRef}>
              <h4 className="mb-2 text-sm2 font-bold text-zine-ink">{T.mineTitle}</h4>
              <div className="space-y-2">
                {mine.map((w) => (
                  <div key={w.id} ref={w.id === focusWishId ? focusedWishRef : undefined} className="p-3 rounded-zine-sm border border-zine-border">
                    <div className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold text-zine-ink">
                        {wishLine(w)}
                        {placeName(w.placeId) ? ` · ${placeName(w.placeId)}` : ''}
                      </span>
                      {/* Что дальше: сколько вас и когда бот предложит время и место */}
                      {w.status === 'matched' ? (
                        <span className="text-cap font-semibold text-zine-sage flex items-center gap-1">
                          <Check size={14} strokeWidth={3} className="shrink-0" /> {wishProgress(w.groupSize, proposeAt)}
                        </span>
                      ) : (
                        <span className="block text-cap text-zine-inkMuted">{T.progressAlone}</span>
                      )}
                      <ProgressDots n={w.status === 'matched' ? w.groupSize : 1} of={proposeAt} />
                    </span>
                    <button type="button" aria-label={T.cancel} onClick={() => cancel(w)} className="w-10 h-10 shrink-0 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center cursor-pointer">
                      <X size={18} />
                    </button>
                    </div>
                    {onOpenMeetup && w.kind !== CUSTOM_TEMPLATE && !DELICATE_KINDS.includes(w.kind) && (
                      <div className="mt-2">
                        <button type="button" aria-expanded={selectedWish === w.id}
                          onClick={() => setSelectedWish(selectedWish === w.id ? null : w.id)}
                          className="min-h-[44px] text-sm2 font-bold text-zine-terracotta">
                          {selectedWish === w.id ? 'Свернуть сходки' : 'Посмотреть подходящие сходки'}
                        </button>
                        {selectedWish === w.id && <WishMeetupMatches wishId={w.id} onOpen={onOpenMeetup} />}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
          </>
          )}
        </div>
      )}
    </BottomSheet>
  );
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
        <MeetupSuggestionRows items={result.items.map(event => ({ event }))} onOpen={({ event }) => {
          api.markWishMeetupOpened(wishId, event.id);
          onOpen(event);
        }} />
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

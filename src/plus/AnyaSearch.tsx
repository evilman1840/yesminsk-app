import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import { isOwnPhoto, NO_PHOTO, thumb } from '../utils/thumb';
import { trackPlus } from './tracking';
import {
  activities, times, groups, defaults, recentSearch, saveSearch, wishFor,
  type SearchUser, type SearchCard, type SearchFilters, type SearchResponse
} from './search';

interface Props {
  onProfile: (user: SearchUser) => void;
  onWant: (kind?: string, sport?: string) => void;
  initialFilters?: boolean;
}

const touch = 'min-h-[46px] flex items-center justify-center gap-2 rounded-zine-sm text-sm2 font-bold px-3 py-2 transition-transform active:scale-[0.98]';
const primary = touch + ' w-full text-white bg-zine-terracotta';
const secondary = touch + ' w-full bg-zine-card border border-zine-border text-zine-ink';
const link = touch + ' text-zine-terracotta';
const group = 'rounded-zine bg-zine-card border border-zine-border p-4 space-y-3';
const tap = () => telegramService.haptic('light');

function numberOf(count: number, limited: boolean) {
  const end = count % 10, teens = count % 100;
  const noun = teens > 10 && teens < 15 ? 'анкет' : end === 1 ? 'анкета' : end > 1 && end < 5 ? 'анкеты' : 'анкет';
  return count + ' ' + noun + (limited ? ' или больше' : '');
}

function Summary({ filters: f }: { filters: SearchFilters }) {
  return <>{[activities[f.activity], f.time !== 'any' && times[f.time], f.group !== 'any' && groups[f.group],
    f.flexible && 'И кому размер не важен', f.seen && 'Уже попадались'].filter(Boolean).join(' · ')}</>;
}

function Field<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Record<T, string>; onChange: (value: T) => void;
}) {
  return <label className="block font-bold text-sm2">
    {label}
    <select value={value} onChange={event => onChange(event.target.value as T)}
      className="mt-1 block w-full min-w-0 min-h-[48px] px-2 rounded-zine-sm border border-zine-border bg-zine-paper text-zine-ink text-[16px] font-medium">
      {Object.keys(options).map(key => <option key={key} value={key}>{options[key as T]}</option>)}
    </select>
  </label>;
}

function Intro({ card, open, onStep, index, length }: {
  card: SearchCard; open: () => void; onStep: (offset: number) => void; index: number; length: number;
}) {
  const { user, activity, fromWish, previous, hook, why, caveat, opener } = card;
  const [phrase, setPhrase] = useState(false);
  return <article className={group}>
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm2 text-zine-terracotta font-bold">{activities[activity]}</span>
      {length > 1 && <div className="flex items-center shrink-0">
        <button type="button" className={link} aria-label="Предыдущая анкета" onClick={() => onStep(-1)}><ChevronLeft size={20} /></button>
        <span className="text-sm2 tabular-nums">{index + 1}/{length}</span>
        <button type="button" className={link} aria-label="Следующая анкета" onClick={() => onStep(1)}><ChevronRight size={20} /></button>
      </div>}
    </div>
    <button type="button" className="flex w-full items-center gap-3 text-left active:scale-[0.98] transition-transform" onClick={open}>
      <img className="rounded-zine-sm shrink-0 object-cover w-[94px] h-[112px] -rotate-2 shadow-zine-sm bg-zine-paper"
        alt="" src={isOwnPhoto(user.avatarUrl) ? thumb(user.avatarUrl) : NO_PHOTO}
        onError={e => { if (!e.currentTarget.src.endsWith(NO_PHOTO)) e.currentTarget.src = NO_PHOTO; }}/>
      <div className="min-w-0">
        <h3 className="font-serif font-bold text-lg leading-tight break-words">{user.firstName}, {user.age}</h3>
        {previous && <div className="text-sm2 text-zine-inkMuted my-1">Уже попадалась в ленте</div>}
        {fromWish && <div className="text-sm2 text-zine-terracotta my-1">Из твоего «Хочу»</div>}
      </div>
    </button>
    <div className="space-y-2 pt-1">
      <h4 className="font-serif font-bold text-lg leading-tight">{hook}</h4>
      <p className="text-body leading-snug">{why}</p>
      <p className="text-sm2 text-zine-inkMuted">{caveat}</p>
    </div>
    <button type="button" className={primary} onClick={open}>Открыть анкету <ArrowRight size={18}/></button>
    <button type="button" className={link + ' w-full'} aria-expanded={phrase} onClick={() => {
      tap();
      if (!phrase) trackPlus('anya_opener');
      setPhrase(!phrase);
    }}>{phrase ? 'Свернуть подсказку' : 'Что написать после взаимности?'}</button>
    {phrase && <div className="bg-zine-paper p-4 rounded-zine-sm text-body select-text">
      <p>{opener}</p>
      <p className="mt-2 text-sm2 text-zine-inkMuted">Можно взять за основу и написать по-своему. Сама я ничего не отправлю.</p>
    </div>}
  </article>;
}

export function AnyaSearch({ onProfile, onWant, initialFilters = false }: Props) {
  const [editing, setEditing] = useState(initialFilters);
  const [filters, setFilters] = useState<SearchFilters>(() => initialFilters ? { ...defaults, activity: 'any' } : defaults);
  const [last, setLast] = useState(recentSearch);
  const [result, setResult] = useState<SearchResponse>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [index, setIndex] = useState(0);
  const first = useRef(true);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (first.current && initialFilters) trackPlus('search_opened');
    first.current = false;
  }, [initialFilters]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (!editing) trackPlus('anya_requested');
      try {
        const data = await api.plusSearch(filters, editing, controller.signal);
        if (controller.signal.aborted) return;
        setResult(data);
        if (!editing) trackPlus(data.cards.length ? 'anya_shown' : 'anya_empty');
      } catch {
        if (controller.signal.aborted) return;
        setError(true);
        trackPlus('anya_error');
      }
    }, editing ? 360 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [filters, editing, retry]);

  function change(patch: Partial<SearchFilters>, edit = editing) {
    tap();
    const next = { ...filters, ...patch };
    setResult(undefined);
    setError(false);
    setIndex(0);
    setFilters(next);
    setEditing(edit);
    if (!edit) {
      trackPlus('search_applied');
      saveSearch(next);
      setLast(next);
      top.current?.scrollIntoView({ block: 'nearest' });
    }
  }

  function adjust() {
    trackPlus('search_opened');
    trackPlus('anya_corrected');
    change({}, true);
    top.current?.scrollIntoView({ block: 'nearest' });
  }

  function want() {
    tap();
    trackPlus('anya_want');
    onWant(...wishFor(filters.activity));
  }

  const card = result?.cards[index];
  const count = result && numberOf(result.count, result.limited);
  const canRepeat = last && JSON.stringify(last) !== JSON.stringify(filters);

  return <div className="min-w-0 space-y-3 text-zine-ink pb-4">
    <div ref={top} className="flex items-center gap-3">
      <img src="/anya-plaster/anya-avatar.webp" className="rounded-full object-cover w-12 h-12 shrink-0" alt=""/>
      <div>
        <h2 className="text-lg font-serif font-bold leading-tight">{editing ? 'Кого тебе поискать?' : 'Выбор Ани'}</h2>
        <p className="text-sm2 text-zine-inkMuted">В твоём городе, с учётом настроек обеих анкет</p>
      </div>
    </div>
    {editing ? <section className={group}>
      <Field label="Что хочется сделать вместе?" value={filters.activity} options={activities} onChange={activity => change({ activity })} />
      <Field label="Когда обычно удобно?" value={filters.time} options={times} onChange={time => change({ time })} />
      <Field label="Сколько вас будет?" value={filters.group} options={groups} onChange={group => change({ group, flexible: false })} />
      {filters.group !== 'any' && <button type="button" className={secondary} aria-pressed={filters.flexible}
        onClick={() => change({ flexible: !filters.flexible })}>
        {filters.flexible ? '✓ ' : '+ '}И те, кому размер компании не важен
      </button>}
      <p className="text-sm2 text-zine-inkMuted">Если время или компания важны, покажу только анкеты с таким ответом.</p>
      <div className="grid grid-cols-2 gap-1">
        {[false, true].map(seen => <button key={String(seen)} type="button" aria-pressed={filters.seen === seen}
          className={touch + (filters.seen === seen ? ' bg-zine-terracotta/15 text-zine-terracotta' : ' bg-zine-paper')}
          onClick={() => { if (seen !== filters.seen) change({ seen }); }}>
          {seen ? 'Уже в ленте' : 'Новые'}{result && ' · ' + (seen === filters.seen ? result.count : result.seenCount)}
        </button>)}
      </div>
      {result && result.count > 0 && <button type="button" className={primary} onClick={() => change({}, false)}>
        {result.count > 3 ? 'Выбрать три для знакомства' : 'Показать ' + (result.count === 1 ? 'анкету' : 'анкеты')}
      </button>}
    </section> : <button type="button" onClick={adjust} className={secondary + ' justify-between text-left'}>
      <span className="flex-1"><Summary filters={filters}/></span><SlidersHorizontal size={18}/>
      <span>Изменить</span>
    </button>}
    <div aria-live="polite" className="space-y-3">
      {error ? <div className={group} role="alert">
        <p>Не получилось проверить анкеты. Попробуем ещё раз?</p>
        <button type="button" className={primary} onClick={() => { tap(); setError(false); setRetry(n => n + 1); }}>Повторить</button>
      </div> : !result ? <div role="status" aria-label="Смотрю анкеты" className={group + ' motion-safe:animate-pulse'}>
        {!editing && <div className="h-24 w-24 rounded-zine-sm bg-zine-border/60"/>}
        <div className="h-4 rounded-full w-4/5 bg-zine-border/60"/>
        <div className="h-4 rounded-full w-3/5 bg-zine-border/60"/>
        <div className="h-11 rounded-zine-sm bg-zine-border/60"/>
      </div> : result.count === 0 ? <div className={group}>
        <p className="font-serif font-bold text-lg leading-tight">{filters.seen ? 'В просмотренных пока никого не нашла' : 'Пока без новых анкет'}</p>
        <p className="text-sm2">{filters.activity === 'auto' ? 'Я сверила твои открытые ответы и активные «Хочу». Попробуем поискать по конкретному занятию?' :
          'С этими условиями у меня нет подходящей анкеты. Можно оставить «Хочу» бесплатно и найти компанию на сходку.'}</p>
        {!editing && <button type="button" className={primary} onClick={adjust}>Изменить поиск</button>}
        <button type="button" className={secondary} onClick={want}>Оставить «Хочу»</button>
      </div> : !editing && card && <>
        <p className="text-sm2 text-zine-inkMuted">{count}{result.count > result.cards.length ? '. Выбрала три для знакомства' : ''}</p>
        <Intro key={card.user.telegramId} card={card} index={index} length={result.cards.length}
          open={() => { tap(); trackPlus('anya_opened'); onProfile(card.user); }}
          onStep={offset => { tap(); setIndex((index + offset + result.cards.length) % result.cards.length); }} />
        <button type="button" className={secondary} onClick={adjust}>Не то, хочу поменять условия</button>
      </>}
      {!editing && result && result.flexCount > 0 && <button type="button" className={secondary} onClick={() => change({ flexible: true })}>
        Подойдут и те, кому размер компании не важен? +{result.flexCount}
      </button>}
      {!editing && result && result.seenCount > 0 && <button type="button" className={secondary} onClick={() => change({ seen: !filters.seen })}>
        {filters.seen ? 'Только новые' : 'Показать уже виденные'} · {result.seenCount}
      </button>}
      {result?.limited && <p className="text-sm2 text-zine-inkMuted">Получилось проверить только часть анкет. Вариантов может быть больше.</p>}
    </div>
    {canRepeat && <button type="button" className={secondary + ' flex-col text-left'} onClick={() => change(last, false)}>
      Повторить прошлый поиск<span className="font-medium text-zine-inkMuted"><Summary filters={last}/></span>
    </button>}
    <p className="text-sm2 text-zine-inkMuted">Смотрю анкеты тех, кто заходил за неделю. Новые здесь те, что не попадались в ленте за 30 дней.</p>
  </div>;
}

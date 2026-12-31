import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, SlidersHorizontal, X, Clock, Users, Compass, Check, MessageCircle } from 'lucide-react';
import { Drawer } from 'vaul';
import { useBackButton } from '../hooks/useTelegram';
import './AnyaSearch.css';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import { isOwnPhoto, NO_PHOTO, thumb } from '../utils/thumb';
import { usePlus, usePlusTracking } from './context';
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
const primary = touch + ' w-full as-primary';
const secondary = touch + ' w-full bg-zine-card border border-zine-border text-zine-ink';
const link = touch + ' as-link';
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

function Field<T extends string>({ label, value, options, onChange, icon: Icon }: {
  label: string; value: T; options: Record<T, string>; onChange: (value: T) => void; icon: typeof Clock;
}) {
  const [open, setOpen] = useState(false);
  useBackButton(open ? () => setOpen(false) : null);
  return <Drawer.Root open={open} onOpenChange={setOpen} shouldScaleBackground={false}>
    <Drawer.Trigger className="as-field" onClick={tap}>
      <Icon size={20} aria-hidden />
      <span><small>{label}</small>{options[value]}</span>
      <ChevronRight size={19} aria-hidden />
    </Drawer.Trigger>
    <Drawer.Portal>
      <Drawer.Overlay className="as-veil" />
      <Drawer.Content className="as-sheet" aria-describedby={undefined}>
        <Drawer.Handle />
        <div className="as-row">
          <Drawer.Title className="font-serif font-bold text-title">{label}</Drawer.Title>
          <Drawer.Close aria-label="Закрыть выбор"><X size={21}/></Drawer.Close>
        </div>
        <div className="as-options">
          {(Object.keys(options) as T[]).map(option => <button key={option} type="button" aria-pressed={option === value}
            onClick={() => { setOpen(false); if (option !== value) onChange(option); }}>
            {options[option]}{value === option && <Check size={18}/>}
          </button>)}
        </div>
      </Drawer.Content>
    </Drawer.Portal>
  </Drawer.Root>;
}

const avatar = <img className="as-avatar" src="/anya-plaster/anya-avatar.webp" alt="" />;

function Intro({ card, open, onStep, index, length }: {
  card: SearchCard; open: () => void; onStep: (offset: number) => void; index: number; length: number;
}) {
  const { user, activity, fromWish, previous, hook, why, caveat, opener } = card;
  const trackPlus = usePlusTracking();
  const [phrase, setPhrase] = useState(false);
  const start = useRef<{ x:number; y:number }>();
  // На первое место ставим конкретное предложение, если человек сам об этом написал.
  const lines = why.match(/[^.]+\.?/g)?.map(line => line.trim()) || [why];
  const strongest = lines.findIndex(line => /предлагают|Есть кому|Любимое занятие/.test(line));
  if (strongest > 0) lines.unshift(...lines.splice(strongest, 1));
  return <article className="as-letter">
    <div key={user.telegramId} className="as-page"
      onTouchStart={e => { start.current = e.touches.length === 1 ? { x:e.touches[0].clientX, y:e.touches[0].clientY } : undefined; }}
      onTouchEnd={e => {
        if (!start.current || length < 2) return;
        const dx = e.changedTouches[0].clientX - start.current.x;
        const dy = e.changedTouches[0].clientY - start.current.y;
        start.current = undefined;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 2) onStep(dx < 0 ? 1 : -1);
      }}>
      <button type="button" onClick={open} className="as-person">
        <span className="as-photo">
          <img alt="" src={isOwnPhoto(user.avatarUrl) ? thumb(user.avatarUrl) : NO_PHOTO}
            onError={e => { if (!e.currentTarget.src.endsWith(NO_PHOTO)) e.currentTarget.src = NO_PHOTO; }}/>
        </span>
        <span className="as-name">
          <small>{index + 1} из {length}{previous ? ' · Уже в ленте' : ''}</small>
          <b>{user.firstName}, {user.age}</b>
          <span>{activities[activity]}</span>
          {fromWish && <small>Из твоего «Хочу»</small>}
        </span>
      </button>
      <div className="as-from">{avatar}<span>От Ани</span></div>
      <h3>{hook}</h3>
      <p className="as-facts">{lines.join(' ')}</p>
      <p className="as-note">{caveat}</p>
    </div>
    <div className="as-actions">
      {length > 1 && <button type="button" aria-label="Предыдущая анкета" onClick={() => onStep(-1)}><ChevronLeft/></button>}
      <button type="button" className={primary} onClick={open}>Открыть анкету</button>
      {length > 1 && <button type="button" aria-label="Следующая анкета" onClick={() => onStep(1)}><ChevronRight/></button>}
    </div>
    <button type="button" className={link + ' w-full'} aria-expanded={phrase} onClick={() => {
      tap();
      if (!phrase) trackPlus('anya_opener');
      setPhrase(!phrase);
    }}><MessageCircle size={17} />{phrase ? 'Свернуть подсказку' : 'Что написать после взаимности?'}</button>
    {phrase && <div className="as-page bg-zine-paper p-4 rounded-zine-sm text-body select-text">
      <p>{opener}</p>
      <p className="mt-2 text-sm2 text-zine-inkMuted">Можно взять за основу и написать по-своему. Сама я ничего не отправлю.</p>
    </div>}
  </article>;
}

export function AnyaSearch({ onProfile, onWant, initialFilters = false }: Props) {
  const { preview } = usePlus();
  const trackPlus = usePlusTracking();
  const [editing, setEditing] = useState(initialFilters);
  const [filters, setFilters] = useState<SearchFilters>(() => initialFilters ? { ...defaults, activity: 'any' } : defaults);
  const [last, setLast] = useState(() => preview ? undefined : recentSearch());
  const [result, setResult] = useState<SearchResponse>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [index, setIndex] = useState(0);
  const first = useRef(true);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (first.current && initialFilters) trackPlus('search_opened');
    first.current = false;
  }, [initialFilters, trackPlus]);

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
  }, [filters, editing, retry, trackPlus]);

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
      if (!preview) saveSearch(next);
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

  return <div className="as-search min-w-0 space-y-3 text-zine-ink pb-4">
    <div ref={top}>
      {editing ? <div className="as-ask">{avatar}<div>
        <h2 className="font-serif font-bold text-lead">Кого тебе поискать?</h2>
        <p className="text-sm2 text-zine-inkMuted">Смотрю в твоём городе. Учитываю пожелания обоих.</p>
      </div></div> : <button type="button" onClick={adjust} className="as-summary">
        <SlidersHorizontal size={18}/><span><Summary filters={filters}/></span><b>Изменить</b>
      </button>}
    </div>
    {editing && <section className="as-settings">
      <Field label="Занятие" icon={Compass} value={filters.activity} options={activities} onChange={activity => change({ activity })} />
      <Field label="Когда удобно" icon={Clock} value={filters.time} options={times} onChange={time => change({ time })} />
      <Field label="Компания" icon={Users} value={filters.group} options={groups} onChange={group => change({ group, flexible: false })} />
      {filters.group !== 'any' && <button type="button" className="as-flex" aria-pressed={filters.flexible}
        onClick={() => change({ flexible: !filters.flexible })}>
        <span>{filters.flexible && <Check size={16}/>}</span>И те, кому размер компании не важен{result?.flexCount ? ' (+' + result.flexCount + ')' : ''}
      </button>}
      <div className="as-choice">
        {[false, true].map(seen => <button key={String(seen)} type="button" aria-pressed={filters.seen === seen}
          onClick={() => { if (seen !== filters.seen) change({ seen }); }}>
          {seen ? 'Уже в ленте' : 'Новые'}{result ? ' · ' + (seen === filters.seen ? result.count : result.seenCount) : ' …'}
        </button>)}
      </div>
      <p className="as-note">{filters.time !== 'any' || filters.group !== 'any'
        ? 'Покажу только тех, кто указал выбранные условия.' : 'Если важно, когда встретиться и сколько вас будет, уточни это здесь.'}</p>
      {result && result.count > 0 && <button type="button" className={primary} onClick={() => change({}, false)}>
        {result.count > 3 ? 'Выбрать три для знакомства' : 'Показать ' + (result.count === 1 ? 'анкету' : 'анкеты')}<ArrowRight size={18}/>
      </button>}
    </section>}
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
          result.seenCount ? 'Есть варианты в другой подборке. Можно также бесплатно оставить «Хочу», чтобы собрать компанию на сходку.' :
          'Можно изменить условия или бесплатно оставить «Хочу», чтобы собрать компанию на сходку.'}</p>
        {!editing && <button type="button" className={primary} onClick={adjust}>Изменить поиск</button>}
        <button type="button" className={editing ? primary : secondary} onClick={want}>Оставить «Хочу»</button>
      </div> : !editing && card && <>

        <Intro key={card.user.telegramId} card={card} index={index} length={result.cards.length}
          open={() => { tap(); trackPlus('anya_opened'); onProfile(card.user); }}
          onStep={offset => { tap(); setIndex((index + offset + result.cards.length) % result.cards.length); }} />
        <p className="as-note text-center">{count} по твоим условиям{result.count > result.cards.length ? '. Выбрала три для знакомства.' : '.'}</p>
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
    <p className="text-sm2 text-zine-inkMuted">Ищу среди тех, кто заходил за неделю. Новые анкеты не попадались тебе в ленте за последние 30 дней.</p>
  </div>;
}

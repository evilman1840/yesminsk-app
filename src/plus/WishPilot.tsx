import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronRight, MapPin } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import { BottomSheet } from '../components/ui/BottomSheet';
import { WishSheet } from '../components/common/WishSheet';
import type { AppEvent, PlaceItem } from '../types';
import { usePlus, usePlusTracking } from './context';
import { BoardgamePlan, recordVisitStages, rememberBoardgame } from './wishVisits';
import { WishIntent, wishIntents } from './wishIntent';

const row = 'flex min-h-12 w-full items-center justify-between gap-2 rounded-zine-sm bg-zine-card px-4 py-2 text-left text-sm2 font-bold text-zine-ink transition-transform active:scale-[0.98] disabled:opacity-60';
const primary = row + ' !justify-center !bg-zine-ink !text-zine-paper';
const when = (at: string) => new Date(at).toLocaleString('ru-RU', {
  timeZone: 'Europe/Minsk', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
});
type Props = {
  events: AppEvent[];
  places?: PlaceItem[];
  onOpenMeetup: (event: AppEvent) => void;
  onDraft?: (draft: NonNullable<BoardgamePlan['draft']>, game: string, minPlayers: 3 | 4, place?: PlaceItem) => void;
  want?: string;
  onClose?: () => void;
  onChanged?: () => void;
  revision?: number;
};

export function WishPilotCard(props: Props) {
  const { enabled, hidden } = usePlus();
  return enabled && !hidden ? <Pilot {...props} /> : null;
}

function Pilot({ events, places, onOpenMeetup, onDraft, want, onClose, onChanged, revision }: Props) {
  const trackPlus = usePlusTracking();
  const status = want !== undefined;
  const reduce = useReducedMotion();
  const intents = wishIntents(want || '');
  const games = intents.some(i => i.kind === 'boardgames');
  const [picked, setPicked] = useState<WishIntent>();
  const [game, setGame] = useState('');
  const [minPlayers, setMinPlayers] = useState<3 | 4>();
  const [welcome, setWelcome] = useState(false);
  const [data, setData] = useState<BoardgamePlan>();
  const [open, setOpen] = useState(status);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const seen = useRef(new Set<string>());
  const card = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (status && !games) return;
    let active = true;
    setFailed(false);
    api.boardgamePilot({ action: 'load', statusOnly: status }).then(next => {
      recordVisitStages(next, trackPlus);
      if (active) setData(next);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retry, status, games, revision, trackPlus]);

  const event = data?.eventIds?.map(id => events.find(e => e.id === id))
    .find(e => e && !e.isJoined && !e.isHidden && Date.parse(e.dateTime) > Date.now()
      && (!e.maxParticipants || e.participantsCount < e.maxParticipants));
  const checkIn = status ? undefined : data?.checkIn;
  const draft = status || !onDraft || !data?.draft || Date.parse(data.draft.at) <= Date.now() ? undefined : data.draft;
  const place = draft?.placeId ? places?.find(p => p.id === draft.placeId) : undefined;
  const offerDraft = draft && (!draft.placeId || place) ? draft : undefined;
  const stage = checkIn ? undefined : event ? 'wish_card_seen' : offerDraft ? 'wish_host_seen' : undefined;
  const key = event?.id || offerDraft?.at;
  const waiting = !data && !failed && (!status || games);
  const current = useRef(true);
  useEffect(() => {
    current.current = true;
    return () => { current.current = false; };
  }, []);
  const close = () => { current.current = false; setOpen(false); onClose?.(); };

  useEffect(() => {
    if (status && !seen.current.has('offer')) {
      seen.current.add('offer');
      trackPlus('wish_offer_seen');
    }
    const el = card.current;
    if (!stage || !key || seen.current.has(key) || !el) return;
    const viewed = () => {
      if (document.visibilityState !== 'visible' || seen.current.has(key)) return;
      seen.current.add(key);
      trackPlus(stage);
    };
    if (!('IntersectionObserver' in window)) { viewed(); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) viewed(); }, { threshold: 0.6 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [stage, key, status, open, trackPlus]);

  const choose = (item: WishIntent) => {
    telegramService.haptic('selection');
    trackPlus('wish_intent_selected');
    setPicked(item);
  };
  if (picked) return <WishSheet onReturn={() => setPicked(undefined)} returnLabel={event ? 'К приглашению' : 'К планам'} presetKind={picked.kind} presetSport={picked.sport} places={places}
    onCreated={() => trackPlus('wish_created')}
    onOpenMeetup={e => { close(); onOpenMeetup(e); }}
    onChanged={onChanged} onClose={() => { setPicked(undefined); close(); }} />;

  const enter = async (e: AppEvent) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api.boardgamePilot({ action: 'open', eventId: e.id, statusOnly: status });
      if (!current.current) return;
      rememberBoardgame(e.id);
      if (r.first) trackPlus('wish_card_opened');
      telegramService.haptic('selection');
      close();
      onOpenMeetup(e);
    } catch {
      setFailed(true);
      setData(undefined);
    } finally { setBusy(false); }
  };

  const answer = async (attended: boolean) => {
    if (!checkIn || busy) return;
    setBusy(true);
    try {
      const result = await api.boardgamePilot({ action: 'answer', eventId: checkIn.id, attended });
      recordVisitStages(result, trackPlus);
      if (!current.current) return;
      telegramService.haptic('success');
      setData(prev => ({ ...prev, checkIn: undefined }));
      close();
      setRetry(n => n + 1);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const error = <button className={row} onClick={() => { setFailed(false); setRetry(n => n + 1); }}>
    Не удалось проверить Сходки. Повторить
  </button>;
  const skeleton = <div role="status" aria-label="Ищу подходящую встречу" className={(open ? 'h-40' : 'h-12') + ' w-full motion-safe:animate-pulse rounded-zine-sm bg-zine-card'} />;

  if (!open) {
    if (waiting) return skeleton;
    if (failed) return error;
    if (!checkIn && !event && !offerDraft) return null;
    return <button ref={card} className={row + ' !bg-zine-mustard/25'} onClick={() => { telegramService.haptic('selection'); current.current = true; setOpen(true); }}>
      <span className="min-w-0 truncate">🎲 {checkIn ? 'Получилось прийти на настолки?' : event ? 'Можно на настолки · ' + when(event.dateTime) : 'Соберёшь стол на четверых?'}</span>
      <ChevronRight className="shrink-0" size={18} />
    </button>;
  }

  return <BottomSheet title={checkIn ? 'Как всё прошло?' : event ? 'Есть место за столом' : status ? 'Планы сохранены' : 'Настолки на четверых'} onClose={close}>
    <motion.div key={waiting ? 'loading' : 'ready'} initial={reduce ? false : { opacity: 0.4, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }} className="space-y-3 pb-3 text-sm2 text-zine-ink [overflow-wrap:anywhere]">
      {waiting && skeleton}
      {failed && error}
      {checkIn ? <>
        <p className="font-serif text-lead font-bold">{checkIn.title}</p>
        <p className="text-zine-inkMuted">{when(checkIn.at)}</p><p>Получилось прийти на эту встречу?</p>
        <button className={primary} disabled={busy} onClick={() => void answer(true)}>Да, получилось</button>
        <button className={row} disabled={busy} onClick={() => void answer(false)}>Нет, не получилось</button>
      </> : event ? <>
        {status && <p className="text-cap text-zine-inkMuted">Планы сохранены. Вот Сходка на это время.</p>}
        <div className="space-y-3 rounded-zine border border-zine-mustard/40 bg-zine-mustard/10 p-4">
          <h3 className="font-serif text-lead font-bold">🎲 {event.title.replace(/^🎲\s*/, '')}</h3>
          <div className="space-y-1.5">
            <p className="flex items-center gap-2 font-bold"><CalendarDays size={17} aria-hidden />{when(event.dateTime)}</p>
            <p className="flex items-start gap-2"><MapPin size={17} className="mt-0.5 shrink-0" aria-hidden />{event.locationName}</p>
          </div>
          <p className="border-t border-zine-mustard/40 pt-2">Ведёт {event.creator.name} · {event.donation ? 'Взнос по желанию' : event.isPaid ? (event.price ? 'Взнос ' + event.price + ' руб.' : 'Есть расходы') : 'Без взноса'}</p>
          {event.welcome && <p className="text-zine-inkMuted">«{event.welcome}»</p>}
        </div>
        <button ref={card} className={primary} disabled={busy} onClick={() => void enter(event)}>{busy ? 'Проверяю места…' : 'Открыть Сходку'}</button>
        <p className="text-center text-cap text-zine-inkMuted">Решишь, идти ли, в карточке Сходки.</p>
        <div className="flex gap-2">
          <button disabled={busy} className={row + ' flex-1 !justify-center !px-2'} onClick={() => choose({ label: 'Настолки', kind: 'boardgames' })}>В другое время</button>
          <button disabled={busy} className={row + ' flex-1 !justify-center !px-2'} onClick={() => choose({ label: 'Квиз', kind: 'custom', sport: 'квиз' })}>Ищу квиз</button>
        </div>
      </> : offerDraft ? <>
        <p>Рядом ищут компанию для игры. Хочешь собрать свой стол?</p>
        <div className="rounded-zine bg-zine-card p-4">
          <p className="font-serif text-lead font-bold">{when(offerDraft.at)}{place ? ' · ' + place.name : ''}</p>
          <p className="mt-1 text-cap text-zine-inkMuted">Это время подходит по желаниям. Записей пока нет.</p>
        </div>
        <label className="block font-bold">Во что сыграете?
          <input value={game} className="field mt-2" maxLength={42} placeholder="Например, Каркассон" onChange={e => setGame(e.target.value)} />
        </label>
        <fieldset>
          <legend className="font-bold">Если вас будет трое?</legend>
          <div className="mt-2 flex gap-2">
            {([3,4] as const).map(n => <button key={n} aria-pressed={minPlayers === n}
              className={row + ' flex-1 !justify-center text-center' + (minPlayers === n ? ' !bg-zine-ink !text-zine-paper' : '')}
              onClick={() => { telegramService.haptic('selection'); setMinPlayers(n); }}>
              {n === 3 ? 'Можно втроём' : 'Нужны четверо'}
            </button>)}
          </div>
        </fieldset>
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
          <input className="h-5 w-5 shrink-0 accent-zine-terracotta" type="checkbox" checked={welcome}
            onChange={e => { telegramService.haptic('selection'); setWelcome(e.target.checked); }} />
          Встречу новичков у входа и объясню правила
        </label>
        <button className={primary} disabled={!game.trim() || !minPlayers || !welcome} onClick={() => {
          if (!minPlayers || !welcome || !game.trim()) return;
          trackPlus('wish_host_opened');
          close();
          onDraft?.(offerDraft, game.trim(), minPlayers, place);
        }}>Открыть черновик Сходки</button>
        <p className="text-cap text-zine-inkMuted">Дальше проверь место, время и расходы. После публикации Сходку увидят в обычной ленте.</p>
      </> : status && !waiting ? <>
        <p>{games && !waiting && !failed ? 'На это время пока нет свободного стола. ' : ''}Поискать компанию через «Хочу сходить»?</p>
        <p className="text-zine-inkMuted">Выбери день. Когда подтвердишь желание, его увидят другие люди, а бот сможет написать о совпадении.</p>
        {intents.map(item => <button key={item.label} className={intents.length === 1 ? primary : row} onClick={() => choose(item)}>{intents.length === 1 ? 'Выбрать день' : item.label}<ChevronRight size={18} /></button>)}
      </> : !waiting && !failed && <p>Сейчас эта встреча недоступна. Загляни в общую ленту.</p>}
      <button className={row + ' !justify-center !bg-transparent'} onClick={close}>{status ? 'Оставить только статус' : 'Закрыть'}</button>
    </motion.div>
  </BottomSheet>;
}

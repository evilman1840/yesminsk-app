import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import { BottomSheet } from '../components/ui/BottomSheet';
import { WishSheet } from '../components/common/WishSheet';
import type { AppEvent, PlaceItem } from '../types';
import { usePlus } from './context';
import { trackPlus } from './tracking';
import { BoardgamePlan, recordVisitStages, rememberBoardgame } from './wishVisits';
import { WishIntent, wishIntents } from './wishIntent';

const row = 'flex min-h-12 w-full items-center justify-between gap-2 rounded-zine-sm bg-zine-card px-4 py-2 text-left text-sm2 font-bold text-zine-ink transition-transform active:scale-[0.98] disabled:opacity-60';
const primary = row + ' !justify-center !bg-zine-terracotta !text-zine-paper';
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
  const status = want !== undefined;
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
      recordVisitStages(next);
      if (active) setData(next);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retry, status, games, revision]);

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
  const close = () => { setOpen(false); onClose?.(); };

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
  }, [stage, key, status, open]);

  const choose = (item: WishIntent) => {
    telegramService.haptic('selection');
    trackPlus('wish_intent_selected');
    setPicked(item);
  };
  if (picked) return <WishSheet presetKind={picked.kind} presetSport={picked.sport} places={places}
    onCreated={() => trackPlus('wish_created')}
    onOpenMeetup={e => { close(); onOpenMeetup(e); }}
    onChanged={onChanged} onClose={() => { setPicked(undefined); close(); }} />;

  const enter = async (e: AppEvent) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api.boardgamePilot({ action: 'open', eventId: e.id, statusOnly: status });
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
      recordVisitStages(result);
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
  const skeleton = <div role="status" aria-label="Ищу подходящую встречу" className="h-12 w-full animate-pulse rounded-zine-sm bg-zine-card" />;

  if (!open) {
    if (waiting) return skeleton;
    if (failed) return error;
    if (!checkIn && !event && !offerDraft) return null;
    return <button ref={card} className={row + ' !bg-zine-mustard/25'} onClick={() => { telegramService.haptic('selection'); setOpen(true); }}>
      <span className="min-w-0 truncate">🎲 {checkIn ? 'Получилось прийти на настолки?' : event ? 'Можно на настолки · ' + when(event.dateTime) : 'Соберёшь стол на четверых?'}</span>
      <ChevronRight className="shrink-0" size={18} />
    </button>;
  }

  return <BottomSheet title={status ? 'Статус сохранён' : checkIn ? 'Как всё прошло?' : event ? 'Есть место за столом' : 'Настолки на четверых'} onClose={close}>
    <div className="space-y-3 pb-3 text-sm2 text-zine-ink">
      {waiting && skeleton}
      {failed && error}
      {checkIn ? <>
        <p className="font-serif text-lead font-bold">{checkIn.title}</p>
        <p>{when(checkIn.at)}. Получилось прийти на эту встречу?</p>
        <button className={primary} disabled={busy} onClick={() => void answer(true)}>Да, получилось</button>
        <button className={row} disabled={busy} onClick={() => void answer(false)}>Нет, не получилось</button>
      </> : event ? <>
        <div className="space-y-2 rounded-zine bg-zine-card p-4">
          <h3 className="font-serif text-lead font-bold">🎲 {event.title}</h3>
          <p>{when(event.dateTime)} · {event.locationName}</p>
          <p>Ведёт {event.creator.name}. {event.donation ? 'Взнос по желанию.' : event.isPaid ? (event.price ? 'Взнос ' + event.price + ' руб.' : 'Есть расходы, посмотри условия.') : 'Без взноса.'}</p>
          {event.welcome && <p>{event.welcome}</p>}
        </div>
        <button ref={card} className={primary} disabled={busy} onClick={() => void enter(event)}>Посмотреть условия и записаться</button>
        <p className="text-cap text-zine-inkMuted">Запись только после подтверждения в карточке Сходки.</p>
        <button className={row} onClick={() => choose({ label: 'Настолки', kind: 'boardgames' })}>В другое время <ChevronRight size={18} /></button>
        <button className={row} onClick={() => choose({ label: 'Квиз', kind: 'custom', sport: 'квиз' })}>Ищу только квиз <ChevronRight size={18} /></button>
      </> : offerDraft ? <>
        <p>Рядом хотят на настолки. В анкете у тебя отмечено, что можешь собрать встречу и объяснить правила.</p>
        <div className="rounded-zine bg-zine-card p-4">
          <p className="font-serif text-lead font-bold">{when(offerDraft.at)}{place ? ' · ' + place.name : ''}</p>
          <p className="mt-1 text-cap text-zine-inkMuted">Время из желаний. Записей пока нет.</p>
        </div>
        <label className="block font-bold">Во что сыграете?
          <input value={game} className="field mt-2" maxLength={42} placeholder="Например, Каркассон" onChange={e => setGame(e.target.value)} />
        </label>
        <fieldset>
          <legend className="font-bold">Сколько человек нужно вместе с тобой?</legend>
          <div className="mt-2 flex gap-2">
            {([3,4] as const).map(n => <button key={n} aria-pressed={minPlayers === n}
              className={row + ' flex-1 !justify-center text-center' + (minPlayers === n ? ' !bg-zine-ink !text-zine-paper' : '')}
              onClick={() => { telegramService.haptic('selection'); setMinPlayers(n); }}>
              {n === 3 ? 'Можно втроём' : 'Только вчетвером'}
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
        <p>{games && !waiting && !failed ? 'Свободного стола на это время пока не видно. ' : ''}Хочешь ещё поискать компанию в «Хочу сходить»?</p>
        <p className="text-zine-inkMuted">Выбери день и подтверди желание. Его увидят другие люди, а бот сможет написать о совпадении. Сам статус этого не делает.</p>
        {intents.map(item => <button key={item.label} className={row} onClick={() => choose(item)}>{item.label}<ChevronRight size={18} /></button>)}
      </> : !waiting && !failed && <p>Сейчас эта встреча недоступна. Загляни в общую ленту.</p>}
      <button className={row + ' !justify-center !bg-transparent'} onClick={close}>{status ? 'Оставить только статус' : 'Закрыть'}</button>
    </div>
  </BottomSheet>;
}

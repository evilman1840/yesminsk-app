import { newsEdition } from '../services/api';
import { GOALS_CONFIG, type ActivityGoal } from '../types';
import { MemberCard } from './MemberCard';
import { api } from '../services/api';
import { Letter, actionLabels, type Post } from '../announcements/Update';
import React, { useEffect, useRef, useState } from 'react';
import {
  ContactRound,
  BadgeCheck,
  MessageCircle,
  Lightbulb,
  Bug,
  ShieldAlert,
  Scale,
  ArrowLeftRight,
  Heart,
  Send,
  SlidersHorizontal,
  Inbox,
  CheckCheck,
  ChevronRight,
  Plus,
  LockKeyhole
} from 'lucide-react';
import { isOwnPhoto, thumb } from '../utils/thumb';
import { toast } from 'sonner';
import { useClosingConfirmation } from '../hooks/useTelegram';
import { BottomSheet } from '../components/ui/BottomSheet';
import { telegramService } from '../services/telegram';
import { call, labels, Page, Person, Settings, Summary, Topic } from './useContact';
type Props = {
  onSelfTest: () => void;
  previewPost?: (post: Post) => void;
  page: Page;
  previewAvatar?: string;
  summary?: Summary;
  banned: boolean;
  show: (p: Page) => void;
  close: () => void;
  refresh: () => void;
};
const states = { pending: 'Нужен ответ', waiting: 'Ждём уточнения', closed: 'Закрыто' };
type State = keyof typeof states;
type Row = { id: string; state: State; topic: Topic; at: string; urgent: boolean; name?: string; unread: boolean };
type Entry = {
  text: string;
  at: string;
  by: 'owner' | 'helper' | 'user' | 'system' | 'anya';
  name?: string;
  portrait?: string;
  mine: boolean;
  n: number;
};
type Chat = Row & {
  version: string;
  ownerPortrait?: string;
  canUnban?: boolean;
  entries: Entry[];
  read: number;
  reason?: string;
  recipient?: Person;
  complaint?: { event: boolean; name?: string; comment?: string };
};
type ProfileLabel = { age?: number; city?: string };
type Details = {
  reporter?: ProfileLabel & { name: string };
  reason?: string;
  targetType?: 'user' | 'event';
  profile?: ProfileLabel & { portrait?: string; photosHidden: boolean; photoCount?: number; goals?: ActivityGoal[] };
  photo?: boolean;
  hidden?: boolean;
  bio?: string;
  target?: Person | null;
  event?: string;
  status: string;
  comment: string;
  lines: { text: string; from: string }[];
};
type Helper = Person & { topics: Topic[]; reply: boolean };
const tap =
  'min-h-[44px] px-3 rounded-2xl font-bold text-sm2 transition-transform active:scale-[0.98] disabled:opacity-50 ';
const minor = tap + 'bg-zine-card text-zine-ink';
const primary = tap + 'bg-zine-terracotta text-white';
const card = 'rounded-2xl bg-zine-card p-4 border border-zine-border/60 ';
const topicStyles = {
  question: { icon: MessageCircle, color: 'text-zine-sky', prompt: 'Задай вопрос…' },
  idea: { icon: Lightbulb, color: 'text-zine-mustardInk', prompt: 'Поделись идеей…' },
  bug: { icon: Bug, color: 'text-zine-plum', prompt: 'Что не работает?' },
  complaint: { icon: ShieldAlert, color: 'text-zine-terracotta', prompt: 'Что случилось?' },
  appeal: { icon: Scale, color: 'text-zine-sage', prompt: 'Опиши ситуацию…' }
};
const stamp = (at: string) =>
  new Date(at).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
const reason = (e: unknown) =>
  e instanceof Error && 'status' in e ? e.message : 'Связь прервалась. Попробуй ещё раз';
function Loading() {
  return (
    <div aria-label="Загружаем чат" className="space-y-3 animate-pulse">
      {[1, 2, 3].map((n) => (
        <div key={n} className="rounded-2xl bg-zine-card h-20" />
      ))}
    </div>
  );
}
function Retry({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div role="alert" className="text-sm2 text-zine-ink py-2">
      {error}{' '}
      <button className={minor} onClick={retry}>
        Повторить
      </button>
    </div>
  );
}
function Check({ title, value, toggle }: { title: string; value: boolean; toggle: () => void }) {
  return (
    <label className="flex items-center justify-between gap-3 min-h-[48px] text-sm2 font-semibold">
      {title}
      <input type="checkbox" className="w-5 h-5 accent-zine-terracotta" checked={value} onChange={toggle} />
    </label>
  );
}
export default function ContactSheet(p: Props) {
  const { page, show, close, summary } = p;
  if (page.desk && !summary)
    return (
      <BottomSheet title="Обращения" onClose={close}>
        <Loading />
      </BottomSheet>
    );
  if (page.desk && !summary?.scopes.length)
    return (
      <BottomSheet title="Обращения" onClose={close}>
        Доступ закрыт
      </BottomSheet>
    );
  if (page.team && summary?.root) return <Team {...p} />;
  if (page.list) return <Queue {...p} />;
  return <Conversation key={String(page.desk) + (page.id || page.to?.account || page.topic || 'home')} {...p} />;
}
function Announcements({ back, preview }: { back: () => void; preview: (post: Post) => void }) {
  const [items, setItems] = useState<Post[]>();
  const [failed, setFailed] = useState(false);
  const [rev, reload] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    api.getNews().then(rows => {
      if (active) setItems(rows.map(newsEdition).filter((n): n is Post =>
        !!n.announcement && Object.hasOwnProperty.call(actionLabels, n.announcement.target)));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [rev]);
  return (
    <BottomSheet title="Объявления" onClose={back}>
      <div className="space-y-3">
        <p className="text-sm2 text-zine-inkMuted">Только для тебя. Карточка появится через 4 секунды на карте. Можно повторять сколько угодно.</p>
        {failed ? <Retry error="Не удалось загрузить объявления" retry={() => reload(x => x + 1)} /> :
          !items ? <Loading /> : !items.length ? (
            <div className={card}>Пока нет объявлений для просмотра.
              <button className={minor + ' w-full mt-2'} onClick={back}>К обращениям</button>
            </div>
          ) : items.map(post => (
            <article key={post.id} className={card}>
              <div className="flex items-center gap-3">
                <Letter />
                <div className="min-w-0">
                  <p className="text-cap text-zine-inkMuted">{Date.parse(post.announcement.until) > Date.now() ? 'Показ до ' + stamp(post.announcement.until) : 'Показ завершён'}</p>
                  <h3 className="font-serif font-bold text-title leading-tight break-words">{post.announcement.title}</h3>
                </div>
              </div>
              <p className="my-3 text-sm2 break-words">{post.announcement.summary}</p>
              <button className={primary + ' w-full'} onClick={() => {
                telegramService.haptic('light');
                preview(post);
              }}>Посмотреть на себе</button>
            </article>
          ))}
      </div>
    </BottomSheet>
  );
}

function Queue({ page, summary, show, close, banned, previewPost }: Props) {
  const [announcements, browse] = useState(false);
  const desk = !!page.desk;
  const [state, filter] = useState(desk ? 'pending' : '');
  const [topic, choose] = useState('');
  const [offset, from] = useState(0);
  const [data, set] = useState<{ items: Row[]; more: boolean }>();
  const [error, fail] = useState('');
  const [rev, refresh] = useState(0);
  useEffect(() => {
    let alive = true,
      timer: number;
    set(undefined);
    fail('');
    async function load() {
      try {
        const r = await call<{ items: Row[]; more: boolean }>('list', {
          desk,
          state: state || undefined,
          topic: topic || undefined,
          offset
        });
        if (alive) {
          set(r);
          fail('');
          timer = window.setTimeout(load, 12000);
        }
      } catch (e) {
        if (alive) fail(reason(e));
      }
    }
    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [state, topic, offset, desk, rev]);
  if (desk && summary?.root && announcements && previewPost)
    return <Announcements back={() => browse(false)} preview={previewPost} />;
  return (
    <BottomSheet
      title={desk ? 'Обращения' : 'Мои темы'}
      onClose={close}
      headerAction={
        desk && summary?.root ? (
          <button onClick={() => show({ desk, team: true })} className={minor}>
            Команда
          </button>
        ) : undefined
      }
    >
      {desk ? (
        <div className="grid grid-cols-2 gap-2 mb-3">
          <select
            aria-label="Статус"
            className={minor}
            value={state}
            onChange={(e) => {
              filter(e.target.value);
              from(0);
            }}
          >
            <option value="">Все статусы</option>
            <option value="unread">Непрочитанные</option>
            {Object.entries(states).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select
            aria-label="Тема"
            className={minor}
            value={topic}
            onChange={(e) => {
              choose(e.target.value);
              from(0);
            }}
          >
            <option value="">Все темы</option>
            {summary?.scopes.map((t) => (
              <option key={t} value={t}>
                {labels[t]}
              </option>
            ))}
          </select>
          {summary?.preview ? (
            <>
              <button className={minor} onClick={() => show({ desk: true, topic: 'question' })}>
                Написать себе
              </button>
              <button className={minor} onClick={() => show({ desk: true, topic: 'news' })}>
                Тест новости
              </button>
              <button className={primary + ' col-span-2'} onClick={() => show({ topic: 'question' })}>
                Создать обращение от себя
              </button>
            </>
          ) : (
            summary?.root && (
              <>
                <button className={minor + (previewPost ? '' : ' col-span-2')} onClick={() => show({ desk, team: true })}>
                  Написать человеку
                </button>
                {previewPost && <button className={minor + ' text-zine-terracotta'} onClick={() => browse(true)}>
                  Объявления
                </button>}
              </>
            )
          )}
        </div>
      ) : (
        <button
          className={primary + ' mb-3 w-full'}
          onClick={() => show({ topic: banned ? 'appeal' : 'question' })}
        >
          + {banned ? 'Обжаловать блокировку' : 'Новая тема'}
        </button>
      )}
      {error ? (
        <Retry error={error} retry={() => refresh(rev + 1)} />
      ) : !data ? (
        <Loading />
      ) : data.items.length === 0 ? (
        <div className={card}>
          Здесь пока нет обращений.{' '}
          <button
            className={minor}
            onClick={() => {
              filter('');
              choose('');
              from(0);
              refresh(rev + 1);
            }}
          >
            Обновить
          </button>
        </div>
      ) : (
        data.items.map((r) => (
          <button
            key={r.id}
            onClick={() => show({ desk, id: r.id })}
            className={
              card + 'w-full mb-2 flex items-center text-left gap-2 active:scale-[0.98] transition-transform'
            }
          >
            <span className="min-w-0 flex-1">
              <span className="block font-serif font-bold truncate">
                {r.urgent ? '⚠️ ' : ''}
                {desk ? r.name || 'Участник' : labels[r.topic]}
              </span>
              <span className="block text-cap text-zine-inkMuted">
                {desk ? labels[r.topic] + ' · ' + states[r.state] : r.state === 'closed' ? 'Закрыто' : 'Открыто'} ·{' '}
                {stamp(r.at)}
              </span>
            </span>
            {r.unread && <b className="text-cap text-zine-terracotta">Новое</b>}
            <ChevronRight size={17} />
          </button>
        ))
      )}
      {!!offset && (
        <button className={minor} onClick={() => from(offset - 40)}>
          Назад
        </button>
      )}{' '}
      {data?.more && (
        <button className={minor} onClick={() => from(offset + 40)}>
          Дальше
        </button>
      )}
    </BottomSheet>
  );
}
function Team({ show, close, summary }: Props) {
  const preview = summary?.preview;
  const [items, set] = useState<Helper[]>(),
    [user, pick] = useState<Helper>(),
    [value, enter] = useState(''),
    [busy, lock] = useState(false),
    [error, fail] = useState('');
  const back = () => show({ desk: true, list: true });
  const load = () =>
    call<{ items: Helper[] }>('team')
      .then((r) => {
        set(r.items);
        fail('');
      })
      .catch((e) => fail(reason(e)));
  useEffect(() => {
    if (preview) {
      pick({ account: 'demo', name: 'Тестовый помощник', topics: ['idea'], reply: false });
      return;
    }
    void load();
  }, []);
  async function act(save = false) {
    if (preview) {
      toast.success('Это пример. Доступ никому не выдан');
      return;
    }
    if (busy) return;
    lock(true);
    fail('');
    try {
      if (save && user) {
        await call('grant', { account: user.account, topics: user.topics, reply: user.reply });
        pick(undefined);
        enter('');
        await load();
        toast.success(user.topics.length ? 'Права сохранены' : 'Доступ отозван');
      } else {
        const u = await call<Person>('lookup', { telegram: Number(value) });
        pick(items?.find((i) => i.account === u.account) || { ...u, topics: [], reply: false });
      }
    } catch (e) {
      fail(reason(e));
    } finally {
      lock(false);
    }
  }
  return (
    <BottomSheet title="Команда" onBack={back} onClose={close}>
      <button className={minor + ' mb-2'} onClick={back}>
        К обращениям
      </button>
      {preview ? (
        <p className={card}>Пример настройки прав. Никто не получит доступ к чату.</p>
      ) : (
        <div className={card}>
          <p className="font-bold">Найти участника</p>
          <p className="text-cap text-zine-inkMuted mb-2">Свой Telegram ID можно узнать командой /myid в боте.</p>
          <div className="flex gap-2">
            <input
              aria-label="Telegram ID"
              className="field min-w-0 flex-1"
              value={value}
              inputMode="numeric"
              placeholder="Telegram ID"
              onChange={(e) => {
                enter(e.target.value);
                pick(undefined);
              }}
            />
            <button className={primary} disabled={busy || !/^\d+$/.test(value)} onClick={() => act()}>
              Найти
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="py-2 text-zine-danger">
          {error}
        </p>
      )}
      {user ? (
        <div className={card + 'mt-3'}>
          <h3 className="font-serif font-bold text-lead break-words">{user.name}</h3>
          {user.banned ? (
            <p>Аккаунт заблокирован</p>
          ) : (
            <>
              {!preview && (
                <div className="flex flex-wrap gap-2 py-2">
                  <button className={primary} onClick={() => show({ desk: true, to: user })}>
                    Написать
                  </button>
                  <button className={minor} onClick={() => show({ desk: true, to: user, topic: 'news' })}>
                    Новость
                  </button>
                </div>
              )}
              <p className="font-bold mt-4">Доступ помощника</p>
              <p className="text-cap text-zine-inkMuted">
                Откроются все обращения выбранных категорий, включая историю. Жалобы, обжалования и управление
                командой останутся только у тебя.
              </p>
              {(['question', 'bug', 'idea'] as Topic[]).map((t) => (
                <Check
                  key={t}
                  title={labels[t]}
                  value={user.topics.includes(t)}
                  toggle={() =>
                    pick({
                      ...user,
                      topics: user.topics.includes(t) ? user.topics.filter((x) => x !== t) : [...user.topics, t]
                    })
                  }
                />
              ))}
              <Check
                title="Отвечать и закрывать"
                value={user.reply}
                toggle={() => pick({ ...user, reply: !user.reply })}
              />
            </>
          )}
          <button
            disabled={busy || (!user.topics.length && !items?.some((i) => i.account === user.account))}
            onClick={() => act(true)}
            className={primary + ' w-full mt-2'}
          >
            {preview ? 'Проверить настройки' : !user.topics.length ? 'Отозвать доступ' : 'Сохранить права'}
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <h3 className="font-serif font-bold">Помощники</h3>
          {items?.map((u) => (
            <button
              key={u.account}
              className={minor + ' w-full mt-2'}
              onClick={() => pick(u.banned ? { ...u, topics: [] } : u)}
            >
              {u.name} · {u.topics.map((t) => labels[t]).join(', ')}
            </button>
          ))}
          {items?.length === 0 && (
            <p className="text-sm2 mt-2">Пока только ты. Найди человека, чтобы дать доступ.</p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
function Preferences({ prefs, close, refresh }: { prefs: Settings; close: () => void; refresh: () => void }) {
  const [value, set] = useState(prefs),
    [busy, lock] = useState(false);
  const toggle = (k: keyof Settings) => set({ ...value, [k]: !value[k] });
  return (
    <BottomSheet title="Уведомления" onClose={close}>
      <Check title="Ответы в Telegram" value={value.notify} toggle={() => toggle('notify')} />
      <Check title="Новости в чате" value={value.news} toggle={() => toggle('news')} />
      {value.news && <Check title="Новости в Telegram" value={value.pushNews} toggle={() => toggle('pushNews')} />}
      <button
        disabled={busy}
        className={primary + ' w-full mt-3'}
        onClick={async () => {
          lock(true);
          try {
            await call('prefs', value);
            refresh();
            close();
            toast.success('Сохранено');
          } catch (e) {
            toast.error(reason(e));
            lock(false);
          }
        }}
      >
        Сохранить
      </button>
    </BottomSheet>
  );
}
function Bubble({ item, read, ownerPortrait }: { item: Entry; read: number; ownerPortrait?: string }) {
  const [failed, setFailed] = useState<string>();
  const staff = item.by !== 'user';
  const img =
    item.by === 'owner' ? ownerPortrait : item.by === 'anya' ? '/anya-plaster/anya-avatar.webp' : item.portrait;
  return (
    <div data-entry={item.n} className={'flex gap-2 ' + (item.mine ? 'justify-end' : '')}>
      {staff &&
        !item.mine &&
        (img && failed !== img ? (
          <img alt="" onError={() => setFailed(img)} src={img} className="w-9 h-9 rounded-full object-cover" />
        ) : (
          <BadgeCheck className="text-zine-terracotta" />
        ))}
      <div
        className={
          'max-w-[84%] rounded-2xl px-3.5 py-2.5 ' +
          (item.mine ? 'bg-zine-terracotta/10 rounded-br-sm' : 'bg-zine-card rounded-bl-sm')
        }
      >
        {staff && (
          <div className="flex items-center gap-1 text-cap font-bold text-zine-terracotta">
            <BadgeCheck size={16} className="shrink-0" />
            <span className="break-words min-w-0">
              {item.by === 'owner'
                ? 'Миша Спасатель, автор ГУЛЯЙ!'
                : item.by === 'anya'
                  ? 'Аня · ИИ-помощница'
                  : (item.name || 'Помощник') + ' · команда ГУЛЯЙ!'}
            </span>
          </div>
        )}
        <p className="whitespace-pre-wrap break-words text-body leading-snug">{item.text}</p>
        <div className="mt-1 flex justify-end items-center gap-1 text-[12px] text-zine-inkMuted">
          {stamp(item.at)}{' '}
          {item.mine &&
            (read >= item.n ? (
              <>
                <CheckCheck size={15} /> Прочитано
              </>
            ) : (
              '· Отправлено'
            ))}
        </div>
      </div>
    </div>
  );
}
function ReportInfo({ details, chat }: { details: Details; chat: Chat }) {
  const [open, setOpen] = useState(false);
  const { reporter, target, profile, event, hidden, bio } = details;
  const isEvent = details.targetType === 'event' || !!event;
  const author = [reporter?.name || chat.name || 'Участник', reporter?.age, reporter?.city].filter(Boolean).join(' · ');
  const name = [target?.name, profile?.age, profile?.city].filter(Boolean).join(' · ');
  return (
    <>
      <dl className={card + 'space-y-3'}>
        <div><dt className="text-sm2 text-zine-inkMuted">Жалоба от</dt><dd className="font-bold">{author}</dd></div>
        {isEvent && <div><dt className="text-sm2 text-zine-inkMuted">На сходку</dt><dd className="font-bold">{event || 'Сходка недоступна'}</dd></div>}
        <div>
          <dt className="text-sm2 text-zine-inkMuted">{isEvent ? 'Организатор' : 'На кого'}</dt>
          <dd className="font-bold">{name || 'Анкета недоступна'}</dd>
        </div>
        <div><dt className="text-sm2 text-zine-inkMuted">Причина</dt><dd className="font-bold">{details.reason || chat.reason}</dd></div>
        <div>
          <dt className="text-sm2 text-zine-inkMuted">Комментарий автора жалобы</dt>
          <dd className="whitespace-pre-wrap">{details.comment || 'Без комментария'}</dd>
        </div>
      </dl>
      {hidden && <p>Анкета временно скрыта</p>}
      {target && (
        <button className={primary + ' w-full'} onClick={() => {
          telegramService.haptic('light');
          setOpen(true);
        }}>
          {isEvent ? 'Открыть анкету организатора' : 'Открыть анкету'} · {target.name}
        </button>
      )}
      {open && target && (
        <BottomSheet title="Анкета" onClose={() => setOpen(false)}>
          <div className="space-y-3 break-words">
            <h4 className="text-title font-bold font-serif">{name}</h4>
            {profile?.photosHidden ? <p>Фото скрыты</p> : profile && (
              <>
                {profile.portrait && <img src={profile.portrait} className="rounded-2xl h-36 w-36 object-cover" alt="" />}
                <p>Фото в анкете · {profile.photoCount}</p>
              </>
            )}
            <p className="whitespace-pre-wrap">{bio || 'О себе пока ничего не написано'}</p>
            <div className="flex flex-wrap gap-2">
              {profile?.goals?.map(g => GOALS_CONFIG[g] && (
                <span key={g} className="rounded-full bg-zine-card px-3 py-2 text-sm2">
                  {GOALS_CONFIG[g].emoji} {GOALS_CONFIG[g].label}
                </span>
              ))}
            </div>
            <button className={minor + ' w-full'} onClick={() => setOpen(false)}>К жалобе</button>
          </div>
        </BottomSheet>
      )}
    </>
  );
}
function Conversation({ page, summary, banned, refresh, close, show, previewAvatar, onSelfTest }: Props) {
  const desk = !!page.desk;
  const [chat, set] = useState<Chat>(),
    [text, write] = useState(''),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [rev, again] = useState(0);
  const [topic, choose] = useState<Topic>(banned ? 'appeal' : page.topic || 'question');
  useClosingConfirmation(!!text.trim());
  const [confirm, ask] = useState<{ decision: string; label: string }>();
  const [decisionReason, setDecisionReason] = useState('');
  const [prefs, settings] = useState(false),
    [details, inspect] = useState<Details>();
  const [loading, load] = useState(!page.topic && !page.to);
  const draft = useRef<HTMLTextAreaElement>(null),
    key = useRef(''),
    end = useRef<HTMLDivElement>(null),
    read = useRef(0),
    last = useRef(0);
  const memberRef = useRef<HTMLDivElement>(null);
  const showMember = desk && summary?.root && !summary.preview && chat && !error && !loading;
  const history = () => show({ desk, list: true });
  const writable = !desk || summary?.reply;
  const target = summary?.preview ? 'Только себе' : chat?.name || page.to?.name;
  const selfTest = summary?.preview && desk && !page.id && !page.to && topic === 'question';
  const allowed =
    writable &&
    !error &&
    !loading &&
    chat?.topic !== 'news' &&
    (!(banned || (summary?.preview && !desk && topic === 'appeal')) || !chat || chat.state === 'waiting');
  useEffect(() => {
    let active = true,
      timer: number,
      version: string | undefined;
    async function fetchChat() {
      try {
        if (!document.hidden) {
          let id = page.id;
          if (!id && !page.topic && !page.to) {
            const list = await call<{ items: Row[] }>('list', { desk });
            const recent =
              list.items.find((i) => i.unread && i.topic !== 'news') ||
              list.items.find((i) => i.topic !== 'news' && i.state !== 'closed') ||
              list.items[0];
            if (recent && active) {
              show({ id: recent.id, desk });
              return;
            }
          }
          if (id) {
            const data = await call<Chat | { unchanged: true }>('open', { id, desk, version });
            if ('unchanged' in data) {
              if (active) timer = window.setTimeout(fetchChat, 2200);
              return;
            }
            version = data.version;
            if (active) {
              set(data);
              choose(data.topic);
              fail('');
              load(false);
              timer = window.setTimeout(fetchChat, 2200);
            }
          } else if (active) {
            load(false);
            fail('');
          }
        } else if (active) timer = window.setTimeout(fetchChat, 1800);
      } catch (e) {
        if (active) {
          fail(reason(e));
          if ([403, 404].includes((e as { status?: number }).status || 0)) {
            set(undefined);
            inspect(undefined);
            refresh();
          }
        }
      }
    }
    const resume = () => {
      if (!document.hidden) again((n) => n + 1);
    };
    document.addEventListener('visibilitychange', resume);
    void fetchChat();
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [page.id, desk, rev, summary?.fresh?.n, summary?.count]);
  useEffect(() => {
    if (!chat || !end.current) return;
    const tail = end.current,
      n = chat.entries.length;
    if (n !== last.current) {
      const scroller = tail.parentElement?.parentElement?.parentElement;
      if (
        !last.current ||
        chat.entries[n - 1]?.mine ||
        (scroller && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 190)
      )
        tail.scrollIntoView({ block: 'end' });
      last.current = n;
    }
    if (prefs || details || !writable || read.current >= n) return;
    const mark = () => {
      const rect = tail.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + 3, rect.top);
      if (document.hidden || rect.top <= 0 || !hit || !tail.contains(hit)) return;
      read.current = n;
      void call('read', { id: chat.id, desk, size: n })
        .then(refresh)
        .catch(() => {
          read.current = 0;
        });
    };
    const observer = new IntersectionObserver(mark);
    observer.observe(tail);
    document.addEventListener('visibilitychange', mark);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', mark);
    };
  }, [chat, prefs, details]);
  async function send() {
    if (!allowed || busy || !text.trim()) return;
    lock(true);
    try {
      key.current ||= crypto.randomUUID();
      const pending = call<{ id: string }>('send', {
        desk,
        ...(chat ? { id: chat.id } : { topic, to: page.to?.account }),
        text,
        key: key.current
      });
      if (selfTest) {
        onSelfTest();
        toast('Тестовое сообщение через 10 секунд');
        await pending;
        refresh();
        return;
      }
      const result = await pending;
      write('');
      if (draft.current) draft.current.style.height = 'auto';
      key.current = '';
      telegramService.haptic('success');
      refresh();
      if (chat) again((n) => n + 1);
      else show({ desk, id: result.id });
    } catch (e) {
      toast.error(reason(e));
      telegramService.haptic('error');
    } finally {
      lock(false);
    }
  }
  async function status(state: State) {
    if (!chat || busy) return;
    lock(true);
    try {
      await call('status', { state, id: chat.id, size: chat.entries.length });
      refresh();
      again((n) => n + 1);
      telegramService.haptic('success');
    } catch (e) {
      toast.error(reason(e));
    } finally {
      lock(false);
    }
  }
  const decision = (decision: string, label: string) => (
    <button className={minor + ' w-full'} disabled={busy} onClick={() => {
        setDecisionReason(decision === 'ban' ? (chat?.reason || '') : '');
        ask({ decision, label });
      }}>
      {label}
    </button>
  );
  async function moderate() {
    if (!chat || !confirm || busy) return;
    lock(true);
    try {
      await call('moderate', {
        id: chat.id,
        decision: confirm.decision,
        reason: decisionReason.trim() || undefined
      });
      ask(undefined);
      inspect(undefined);
      toast.success('Решение сохранено');
      again((n) => n + 1);
    } catch (e) {
      toast.error(reason(e));
    } finally {
      lock(false);
    }
  }
  const firstView = !desk && !chat && !banned && !loading && !error;
  const footer = (
    <>
      {desk && chat && writable && topic !== 'news' && (
        <div className="flex gap-2 mb-2">
          {(Object.keys(states) as State[])
            .filter((s) => s !== chat.state)
            .map((s) => (
              <button key={s} disabled={busy} className={minor + ' flex-1'} onClick={() => status(s)}>
                {s === 'closed' ? 'Закрыть' : states[s]}
              </button>
            ))}
        </div>
      )}
      {desk && target && (
        <p className="text-cap font-bold text-zine-terracotta mb-1 truncate">
          {selfTest ? 'Только тебе · Отправка через 10 секунд' : 'Кому пишешь · ' + target}
        </p>
      )}
      {allowed ? (
        <div className="flex items-end gap-2 pb-2 [@media(max-height:630px)]:pb-0">
          <textarea
            ref={draft}
            rows={1}
            aria-label="Сообщение"
            maxLength={1000}
            value={text}
            readOnly={busy}
            onChange={(e) => {
              write(e.target.value);
              key.current = '';
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
            }}
            className="min-w-0 flex-1 px-4 py-3 bg-zine-card border border-zine-border rounded-3xl text-body resize-none min-h-[48px]"
            placeholder={
              topic === 'news'
                ? 'Текст новости…'
                : desk
                  ? 'Ответить…'
                  : firstView
                    ? topicStyles[topic].prompt
                    : 'Напиши сообщение…'
            }
          />
          <button
            className={primary + ' grid place-items-center w-12 h-12 !rounded-full'}
            aria-label="Отправить"
            disabled={busy || !text.trim()}
            onClick={send}
          >
            <Send size={20} />
          </button>
        </div>
      ) : (
        !loading && (
          <p className="text-sm2 text-zine-inkMuted pb-2">
            {banned || (!desk && topic === 'appeal')
              ? 'Обжалование можно подать раз в сутки. Если нужны детали, здесь появится вопрос.'
              : topic === 'news'
                ? 'Новость · Ответы отключены'
                : 'Только просмотр'}
          </p>
        )
      )}
    </>
  );
  return (
    <BottomSheet
      title={desk ? 'Обращение' : banned ? 'Обжалование' : 'Чат с ГУЛЯЙ!'}
      onClose={close}
      onBack={desk ? history : close}
      headerAction={
        <>
          {showMember && (
            <button type="button" className="w-11 h-11 grid place-items-center" aria-label="Карточка участника"
              onClick={() => memberRef.current?.scrollIntoView({ block: 'start' })}>
              <ContactRound size={21} />
            </button>
          )}
          {!firstView && (
            <button className="w-11 h-11 grid place-items-center" aria-label="Все темы" onClick={history}>
              <Inbox size={21} />
            </button>
          )}
          {!desk && !banned && summary && (
            <button
              className="w-11 h-11 grid place-items-center"
              aria-label="Настройки чата"
              onClick={() => settings(true)}
            >
              <SlidersHorizontal size={19} />
            </button>
          )}
        </>
      }
      footer={footer}
    >
      {summary?.preview && (
        <div className="mb-2 flex items-center justify-between gap-1 rounded-full bg-zine-sage/15 pl-3 pr-1 text-cap font-bold">
          <span className="flex items-center gap-1.5">
            <LockKeyhole size={14} />
            {desk ? 'Администратор' : 'Участник'} · тест
          </span>
          <button
            className="flex min-h-[44px] items-center gap-1.5 px-2 text-zine-ink transition-transform active:scale-[0.98] disabled:opacity-50"
            aria-label={desk ? 'Как участник' : 'Как администратор'}
            disabled={busy || !!text.trim()}
            onClick={() => {
              telegramService.haptic('selection');
              show(
                chat ? { desk: !desk, id: chat.id } : desk ? { topic: 'question' } : { desk: true, list: true }
              );
            }}
          >
            <ArrowLeftRight size={16} />
            {desk ? 'В чат' : 'В админку'}
          </button>
        </div>
      )}
      <div className={firstView ? 'space-y-3 [@media(max-height:630px)]:space-y-1.5' : 'space-y-3 min-h-[43dvh]'}>
        {error ? (
          <Retry error={error} retry={() => again(rev + 1)} />
        ) : loading ? (
          <Loading />
        ) : !chat && !desk ? (
          <>
            <div className="rounded-2xl border border-zine-terracotta/15 bg-zine-terracotta/[0.055] px-4 py-3 [@media(max-height:630px)]:py-1.5 max-[365px]:px-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <h3 className="flex items-center gap-2 font-hand text-[30px] leading-[1.15] max-[365px]:text-[26px] [@media(max-height:630px)]:text-[26px]">
                  Привет!{' '}
                  <Heart
                    aria-hidden
                    size={19}
                    className="max-[350px]:hidden -rotate-12 text-zine-terracotta fill-zine-terracotta/15"
                  />
                </h3>
                <span className="flex items-center gap-1 font-bold text-cap text-zine-terracotta">
                  <BadgeCheck size={17} /> Официальный чат
                </span>
              </div>
              <p className="mt-1 min-h-[42px] text-balance text-sm2 text-zine-ink [@media(max-height:630px)]:mt-0" aria-live="polite">
                {banned
                  ? 'Опиши ситуацию одним сообщением. Обжалование увидит автор ГУЛЯЙ!'
                  : topic === 'complaint'
                    ? summary?.preview
                      ? 'Жалобу видишь только ты. Тест без блокировки.'
                      : 'Чтобы скрыть человека, нажми «Пожаловаться» в анкете или чате.'
                    : topic === 'appeal'
                      ? 'Тест без блокировки. Можно отправить одно сообщение.'
                      : 'Напиши команде ГУЛЯЙ! Ответим, как только сможем.'}
              </p>
            </div>
            {!banned && (
              <div
                className="grid grid-cols-2 gap-2 [@media(max-height:630px)]:gap-y-1.5"
                role="group"
                aria-label="Тема сообщения"
              >
                {(Object.keys(topicStyles) as (keyof typeof topicStyles)[])
                  .filter((t) => t !== 'appeal' || summary?.preview)
                  .map((t) => {
                    const { icon: Icon, color } = topicStyles[t];
                    const selected = topic === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          choose(t);
                          telegramService.haptic('selection');
                        }}
                        className={
                          'flex min-h-[48px] [@media(max-height:630px)]:min-h-[44px] items-center gap-2 rounded-2xl border px-3 text-left text-sm2 font-bold transition-transform active:scale-[0.98] max-[365px]:px-2 max-[365px]:gap-1 max-[365px]:text-[14px] ' +
                          (selected
                            ? 'border-zine-terracotta bg-zine-terracotta/10'
                            : 'border-zine-border bg-zine-cardElevated')
                        }
                      >
                        <Icon
                          aria-hidden
                          size={18}
                          className={'shrink-0 ' + (selected ? 'text-zine-terracotta' : color)}
                        />
                        {labels[t]}
                      </button>
                    );
                  })}
                <button
                  className={
                    minor + ' flex items-center justify-between gap-1 ' + (summary?.preview ? '' : 'col-span-2')
                  }
                  onClick={history}
                >
                  <span className="flex items-center gap-2">
                    <Inbox size={18} />
                    Мои темы
                  </span>
                  <ChevronRight size={16} className="max-[365px]:hidden" />
                </button>
              </div>
            )}
            <p className="text-center text-cap text-zine-inkMuted">Храним чат 30 дней после закрытия</p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 items-center">
              <span className="rounded-full bg-zine-sage/15 font-bold text-sm2 px-3 py-1">{labels[topic]}</span>
              {chat && (
                <span className="text-cap text-zine-inkMuted">
                  {desk ? states[chat.state] : chat.state === 'closed' ? 'Закрыто' : 'Открыто'}
                </span>
              )}
              {!desk && !banned && (
                <button
                  onClick={() => show({ topic: 'question' })}
                  className={minor + ' ml-auto flex items-center gap-1'}
                >
                  <Plus size={16} />
                  Тема
                </button>
              )}
            </div>
            {showMember && (
              <div ref={memberRef}>
                {chat.topic === 'complaint' && <p className="font-bold mb-2 break-words">Жалоба от · {chat.name || 'Участник'}</p>}
                <MemberCard key={chat.id + ':' + chat.canUnban} id={chat.id} />
              </div>
            )}
            {chat?.canUnban && decision('unban', 'Снять блокировку')}
            {chat?.reason && (
              <div className={card}>
                {chat.complaint && (
                  <p className="font-bold mb-1 break-words">
                    {chat.complaint.event ? 'На сходку' : 'На кого'} ·{' '}
                    {chat.complaint.name || (chat.complaint.event ? 'Сходка недоступна' : 'Анкета недоступна')}
                  </p>
                )}
                <p className="font-bold">{desk && <span>Причина · </span>}{chat.reason}</p>
                {chat.complaint?.comment && (
                  <div className="mt-2">
                    <p className="text-sm2 text-zine-inkMuted">Комментарий автора жалобы</p>
                    <p className="whitespace-pre-wrap break-words">{chat.complaint.comment}</p>
                  </div>
                )}
                {desk && summary?.root && (
                  <button
                    className={minor + ' mt-2'}
                    onClick={() =>
                      call<Details>('context', { id: chat.id })
                        .then(inspect)
                        .catch((e) => toast.error(reason(e)))
                    }
                  >
                    Подробности жалобы
                  </button>
                )}
              </div>
            )}
            {chat?.entries.map((item, i) => (
              <React.Fragment key={item.n}>
                {item.by === 'system' ? (
                  <p className="text-center text-cap text-zine-inkMuted">
                    {item.text} · {stamp(item.at)}
                  </p>
                ) : (
                  <Bubble
                    item={item}
                    read={chat.read}
                    ownerPortrait={isOwnPhoto(previewAvatar) ? thumb(previewAvatar) : chat.ownerPortrait}
                  />
                )}
                {!desk && i === 0 && item.by === 'user' && (
                  <p className="text-center text-cap text-zine-inkMuted">
                    Сообщение получено. Ответим, как только сможем.
                    <br />
                    Автоматическое уведомление
                  </p>
                )}
              </React.Fragment>
            ))}
            {chat?.state === 'closed' && !desk && topic !== 'news' && (
              <p className="text-cap text-center text-zine-inkMuted">
                Тема закрыта. Переписка удалится через 30 дней.
              </p>
            )}
          </>
        )}
        {chat && <div className="h-1" ref={end} />}
      </div>
      {prefs && summary && <Preferences prefs={summary.prefs} refresh={refresh} close={() => settings(false)} />}
      {details && chat && (
        <BottomSheet title="Материалы жалобы" onClose={() => inspect(undefined)}>
          <div className="space-y-3 break-words">
            <ReportInfo details={details} chat={chat} />
            {details.lines.map((l, i) => (
              <p key={i} className={card}>
                {l.from} · {l.text}
              </p>
            ))}
            {details.target && (
              <>
                <p className="text-sm2">Откроется отдельный разговор. Имя заявителя и жалоба не передаются.</p>
                <button className={minor} onClick={() => show({ desk: true, to: details.target || undefined })}>
                  Написать отдельно · {details.target.name}
                </button>
              </>
            )}
            {details.status === 'open' && details.target && (
              <>
                <p className="font-bold mt-4">Модерация</p>
                {details.photo && (
                  <>
                    {decision('removePhotos', 'Удалить фото')}
                    {decision('restorePhotos', 'Вернуть фото')}
                  </>
                )}
                {details.event && decision('hide', 'Скрыть сходку')}
                {decision('dismiss', 'Отклонить жалобы на ' + (details.event ? 'сходку' : 'анкету'))}
                {decision('ban', 'Заблокировать · ' + details.target.name)}
              </>
            )}
          </div>
        </BottomSheet>
      )}
      {confirm && (
        <BottomSheet title="Подтвердить решение?" onClose={() => ask(undefined)}>
          <p className="font-bold break-words">{confirm.label}</p>
          {confirm.decision === 'ban' || confirm.decision === 'unban' ? (
            <label className="block text-sm2 my-3">
              {confirm.decision === 'ban' ? 'Причина блокировки' : 'Почему снимаешь блокировку?'}
              <textarea
                className="mt-2 w-full rounded-2xl p-3 text-body bg-zine-card border border-zine-border"
                rows={2}
                maxLength={240}
                placeholder={confirm.decision === 'ban' ? 'Укажи причину' : 'По итогам обжалования'}
                value={decisionReason}
                onChange={event => setDecisionReason(event.target.value)}
              />
              <span className="block text-cap text-zine-inkMuted">
                Только для тебя. Не указывай имена и личные данные.
                {confirm.decision === 'ban' ? ' Сходки участника будут скрыты.' : ' Если оставить пустым, сохраним «По итогам обжалования».'}
              </span>
            </label>
          ) : (
            <p className="text-sm2 my-3">
              Это отдельное действие модератора. Отклонение жалоб затронет все открытые жалобы на эту цель и вернёт её видимость.
            </p>
          )}
          <button className={primary + ' w-full'} disabled={busy || (confirm.decision === 'ban' && !decisionReason.trim())} onClick={moderate}>
            Подтвердить
          </button>
          <button className={minor + ' w-full mt-2'} onClick={() => ask(undefined)}>
            Отмена
          </button>
        </BottomSheet>
      )}
    </BottomSheet>
  );
}

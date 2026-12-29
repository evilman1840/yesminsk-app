import React, { useEffect, useState } from 'react';
import { History as HistoryIcon, ChevronRight, Copy, LockKeyhole, UserRound, Flag } from 'lucide-react';
import { toast } from 'sonner';
import { BottomSheet } from '../components/ui/BottomSheet';
import { GOALS_CONFIG, type ActivityGoal } from '../types';
import { telegramService } from '../services/telegram';
import { call } from './useContact';

type Restriction = { at: string; ban: boolean; reason: string; source: string; evidence?: { words: string[]; text: string } };
type Member = {
  bans?: Restriction[];
  name: string;
  telegramId: number;
  age?: number;
  city?: string;
  portrait?: string;
  bio?: string;
  joined?: string;
  goals?: ActivityGoal[];
  banned: boolean;
  hidden: boolean;
  photosHidden: boolean;
  count: number;
};
type Complaint = {
  id: string;
  author: string;
  authorId?: number;
  reason: string;
  comment: string;
  at: string;
  status: 'open' | 'dismissed' | 'actioned';
  evidence: boolean;
};
type Reports = { items: Complaint[]; more: boolean; actions: { ban: boolean; at: string }[] };
type Lines = { lines: { text: string; from: string; at: string }[] };
const state = { open: 'На проверке', dismissed: 'Отклонена', actioned: 'Приняты меры' };
const tap =
  'min-h-[44px] px-3 rounded-2xl font-bold text-sm2 transition-transform active:scale-[0.98] bg-zine-cardElevated ';
const paper = 'rounded-2xl border border-zine-border/70 bg-zine-card p-4 break-words ';
const date = (v: string) =>
  new Date(v).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Minsk' });

function Load<T>({
  get,
  children
}: {
  get: (signal: AbortSignal) => Promise<T>;
  children: (data: T) => React.ReactNode;
}) {
  const [data, set] = useState<T>();
  const [error, fail] = useState(false);
  const [rev, retry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fail(false);
    get(abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) set(result);
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    return () => abort.abort();
  }, [rev]);
  if (error)
    return (
      <div role="alert" className="text-sm2">
        Не удалось загрузить данные.{' '}
        <button className={tap} onClick={() => retry((x) => x + 1)}>
          Повторить
        </button>
      </div>
    );
  if (!data) return <div aria-label="Загрузка" className="animate-pulse rounded-2xl h-28 bg-zine-card" />;
  return <>{children(data)}</>;
}

function ComplaintItem({ id, item }: { id: string; item: Complaint }) {
  const [open, expand] = useState(false);
  return (
    <article className={paper + 'space-y-2'}>
      <p className="text-cap text-zine-inkMuted">
        {date(item.at)} · {state[item.status]}
      </p>
      <h4 className="font-serif font-bold text-body">{item.reason}</h4>
      <p className="text-sm2">
        От кого · <b>{item.author}</b>
        {item.authorId && <span className="select-text"> · ID {item.authorId}</span>}
      </p>
      <p className="text-sm2 whitespace-pre-wrap">{item.comment || 'Без комментария'}</p>
      {item.evidence && (
        <>
          <button className={tap + 'w-full'} aria-expanded={open} onClick={() => expand(!open)}>
            {open ? 'Скрыть сообщения' : 'Сообщения из жалобы'}
          </button>
          {open && (
            <Load<Lines> get={(signal) => call('evidence', { id, report: item.id }, signal)}>
              {({ lines }) =>
                lines.length ? (
                  lines.map((line, i) => (
                    <div key={i} className="rounded-xl bg-zine-paper p-3 text-sm2 whitespace-pre-wrap">
                      <b className="block text-cap text-zine-inkMuted">
                        {line.from} · {date(line.at)}
                      </b>
                      {line.text}
                    </div>
                  ))
                ) : (
                  <p className="text-cap text-zine-inkMuted">Сообщения больше недоступны</p>
                )
              }
            </Load>
          )}
        </>
      )}
    </article>
  );
}

function History({ id, name, close }: { id: string; name: string; close: () => void }) {
  const [pages, setPages] = useState<string[]>([]);
  const before = pages[pages.length - 1];
  return (
    <BottomSheet title="История жалоб" onClose={close}>
      <div className="space-y-3">
        <p className="text-sm2 break-words">
          На кого · <b>{name}</b>
        </p>
        <p className="flex items-center gap-2 text-cap text-zine-inkMuted">
          <LockKeyhole size={15} />
          Заявители видны только тебе
        </p>
        <Load<Reports> key={before || 'first'} get={(signal) => call('reports', { id, before }, signal)}>
          {({ items, more, actions }) => (
            <>
              {!!actions.length && (
                <div className="text-sm2 space-y-1">
                  <b>Запросы из админки</b>
                  {actions.map((a, i) => (
                    <p key={i}>
                      {date(a.at)} · {a.ban ? 'Запрос блокировки' : 'Запрос разблокировки'}
                    </p>
                  ))}
                </div>
              )}
              {!items.length && <div className={paper}>На этот аккаунт нет сохранённых жалоб.</div>}
              {items.map((item) => (
                <ComplaintItem key={item.id} id={id} item={item} />
              ))}
              {more && (
                <button className={tap} onClick={() => setPages([...pages, items[items.length - 1].id])}>
                  Более ранние
                </button>
              )}
            </>
          )}
        </Load>
        {!!pages.length && (
          <button className={tap} onClick={() => setPages(pages.slice(0, -1))}>
            Более новые
          </button>
        )}
        <button className={tap + 'w-full'} onClick={close}>
          К обращению
        </button>
      </div>
    </BottomSheet>
  );
}

export function MemberCard({ id }: { id: string }) {
  const [view, show] = useState<'profile' | 'history' | 'bans'>();
  const [revision, reload] = useState(0);
  useEffect(() => {
    const resume = () => {
      if (!document.hidden) reload((n) => n + 1);
    };
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, []);
  return (
    <Load<Member> key={revision} get={(signal) => call('member', { id }, signal)}>
      {(m) => {
        const bans = m.bans || [];
        const last = bans[0];
        const label = [m.name, m.age, m.city].filter(Boolean).join(' · ');
        const copy = async () => {
          try {
            await navigator.clipboard.writeText(String(m.telegramId));
            telegramService.haptic('success');
            toast.success('Telegram ID скопирован');
          } catch {
            toast.error('Выдели и скопируй номер вручную');
          }
        };
        return (
          <section className={paper + 'py-3 space-y-2'}>
            <div className="flex gap-3 items-center">
              {m.portrait ? (
                <img src={m.portrait} className="rounded-full h-12 w-12 object-cover" alt="" />
              ) : (
                <span className="rounded-full h-12 w-12 shrink-0 bg-zine-terracotta/10 text-zine-terracotta grid place-items-center">
                  <UserRound size={23} />
                </span>
              )}
              <div className="flex-1 min-w-0">
                <h4 className="font-serif text-body font-bold leading-tight">{label}</h4>
                {m.banned ? (
                  <span className="text-cap font-bold text-zine-danger">
                    {last?.ban ? 'Блокировка · ' + date(last.at) : 'Аккаунт заблокирован'}
                  </span>
                ) : m.hidden ? (
                  <span className="text-cap">Анкета скрыта</span>
                ) : null}
              </div>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm2 select-text">
                Telegram ID <b>{m.telegramId}</b>
              </span>
              <button
                aria-label="Скопировать Telegram ID"
                className={tap + ' text-zine-terracotta'}
                onClick={copy}
              >
                <Copy size={18} />
              </button>
            </div>
            <div className="flex gap-2">
              <button className={tap + ' flex-1'} onClick={() => show('profile')}>
                Анкета
              </button>
              <button
                className={tap + ' flex items-center justify-center gap-1.5'}
                onClick={() => show('history')}
              >
                <Flag size={15} />
                Жалобы · {m.count}
              </button>
            </div>
            {(m.banned || last) && (
              <button
                type="button"
                className={tap + ' w-full flex gap-2 items-center text-left py-2'}
                onClick={() => { telegramService.haptic('light'); show('bans'); }}
              >
                <HistoryIcon size={17} className="shrink-0 text-zine-terracotta" />
                <span className="min-w-0 flex-1">
                  История блокировок
                  <span className="block text-cap font-normal text-zine-inkMuted truncate">
                    {m.banned
                      ? last?.ban
                        ? last.evidence?.words.length ? last.evidence.words.join(', ') : last.reason
                        : 'Дата и причина не сохранены'
                      : last && 'Снята · ' + date(last.at)}
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0" />
              </button>
            )}
            {view === 'bans' && (
              <BottomSheet title="История блокировок" onClose={() => show(undefined)}>
                <div className="space-y-3 break-words">
                  <p className="font-bold">{label}</p>
                  <p className="text-cap text-zine-inkMuted">Только для тебя · Время Минска</p>
                  {bans.map((record, i) => (
                    <article key={i} className={paper + 'space-y-1'}>
                      <h4
                        className={
                          'font-serif font-bold text-body ' + (record.ban ? 'text-zine-danger' : 'text-zine-sage')
                        }
                      >
                        {record.ban ? 'Аккаунт заблокирован' : 'Блокировка снята'}
                      </h4>
                      <p className="text-cap text-zine-inkMuted">
                        {date(record.at)} · {record.source}
                      </p>
                      <p className="whitespace-pre-wrap text-sm2">{record.reason}</p>
                      {record.ban && record.evidence ? (
                        <div className="ph-no-capture space-y-2 pt-2 [overflow-wrap:anywhere]">
                          <p className="text-cap font-bold text-zine-inkMuted">Что нашёл фильтр</p>
                          <div className="flex flex-wrap gap-1.5">
                            {record.evidence.words.map(word => (
                              <b key={word} dir="auto" className="max-w-full rounded-xl bg-zine-terracotta/10 text-zine-terracotta px-2 py-1 text-sm2">{word}</b>
                            ))}
                          </div>
                          <p className="text-cap font-bold text-zine-inkMuted">Текст, вызвавший блокировку</p>
                          <blockquote dir="auto" className="select-text whitespace-pre-wrap rounded-xl bg-zine-cardElevated p-3 text-sm2 leading-relaxed">{record.evidence.text}</blockquote>
                          <p className="text-cap text-zine-inkMuted">Текст доступен 7 дней с момента блокировки.</p>
                        </div>
                      ) : record.ban && record.source === 'Автоматический фильтр' ? (
                        <p className="text-cap text-zine-inkMuted">Текст не сохранился или срок хранения истёк.</p>
                      ) : null}
                    </article>
                  ))}
                  {((m.banned && !last) || bans[bans.length - 1]?.ban === false) && (
                    <p className={paper + 'text-sm2'}>Дата и причина прежней блокировки не сохранились.</p>
                  )}
                  <button className={tap + ' w-full'} onClick={() => show(undefined)}>
                    К обращению
                  </button>
                </div>
              </BottomSheet>
            )}
            {view === 'profile' && (
              <BottomSheet title="Анкета" onClose={() => show(undefined)}>
                <div className="space-y-3 break-words">
                  {m.portrait && <img src={m.portrait} className="rounded-2xl h-36 w-36 object-cover" alt="" />}
                  <h4 className="text-title font-bold font-serif">{label}</h4>
                  <p className="select-text text-sm2">Telegram ID {m.telegramId}</p>
                  {m.joined && <p className="text-cap text-zine-inkMuted">В ГУЛЯЙ! с {date(m.joined)}</p>}
                  {m.banned && (
                    <p className="text-sm2 text-zine-danger">
                      Аккаунт заблокирован.{' '}
                      {last?.ban ? date(last.at) + ' · ' + last.reason : 'Точная дата не сохранена.'}
                    </p>
                  )}
                  {m.photosHidden && <p>Фото скрыты</p>}
                  <p className="whitespace-pre-wrap">{m.bio || 'О себе пока ничего не написано'}</p>
                  <div className="flex flex-wrap gap-2">
                    {m.goals?.map(
                      (g) =>
                        GOALS_CONFIG[g] && (
                          <span className="rounded-full bg-zine-card px-3 py-2 text-sm2" key={g}>
                            {GOALS_CONFIG[g].emoji} {GOALS_CONFIG[g].label}
                          </span>
                        )
                    )}
                  </div>
                  <button className={tap + ' w-full'} onClick={() => show(undefined)}>
                    К обращению
                  </button>
                </div>
              </BottomSheet>
            )}
            {view === 'history' && <History id={id} name={m.name} close={() => show(undefined)} />}
          </section>
        );
      }}
    </Load>
  );
}

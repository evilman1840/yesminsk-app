import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, X } from 'lucide-react';
import { useBackButton } from '../hooks/useTelegram';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import type { UserProfile } from '../types';
import { usePlus, type PlusPage } from './context';
import { trackPlus } from './tracking';
import { AnyaSearch } from './AnyaSearch';
import { Fitting } from './Fitting';
import { PlusStories } from './Stories';
import './PlusHub.css';

type Props = {
  user: UserProfile;
  onWant: (kind?: string, sport?: string) => void;
  onMeetups: () => void;
  onProfile: (profile: UserProfile) => void;
};
type Member = { id: number; name: string; username?: string; level: 'plus' | 'club' | null; until?: string; requested: boolean };
const when = (date: string) => new Date(date).toLocaleString('ru-RU', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Minsk'
});
const message = (e: unknown) => e instanceof Error && (e as Error & { status?: number }).status
  ? e.message : 'Не получилось связаться с ГУЛЯЙ! Попробуй ещё раз.';
const tap = () => telegramService.haptic('light');
const pages: Record<PlusPage,string> = {
  home: 'ГУЛЯЙ+', fit: 'Примерочная', anya: 'Подборка Ани', search: 'Поиск по анкетам',
  visibility: 'Кто меня видит', club: 'У Печки ГУЛЯЙ!', manage: 'Участники теста', company: 'Собрать компанию', stories: 'Как это работает'
};
function ListItem({ title, text, emoji, onClick }: {title:string; text:string; emoji:string; onClick:()=>void}) {
  return <button className="gp-line" type="button" onClick={() => { tap(); onClick(); }}>
    <span aria-hidden="true">{emoji}</span><span><b>{title}</b><small>{text}</small></span><ChevronRight size={17} />
  </button>;
}

function Members() {
  const [members, list] = useState<Member[] | null>(null);
  const [query, change] = useState('');
  const [selected, select] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [notice, setNotice] = useState('');
  async function run(op: 'list'|'resolve'|'grant'|'revoke', tier?: Member['level']) {
    if (busy) return;
    if (op !== 'list') tap();
    fail(''); setNotice(''); setBusy(true);
    try {
      if (op === 'resolve') select(await api.plus<Member>({ op, query }));
      else {
        const updated = await api.plus<Member[]>({ op, id: selected?.id, tier });
        list(updated); select(null); change('');
        if (op !== 'list') setNotice(op === 'grant' ? 'Готово. Доступ открыт на 7 дней с этого момента.' : 'Тест отключён. Доступ в Telegram-чат меняется отдельно.');
      }
    } catch (e) { fail(message(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { void run('list'); }, []);
  return <>
    <section className="gp-box">
      <h2>Кому открыть тест?</h2>
      <p>Введи @username или числовой Telegram ID из ГУЛЯЙ! Сверь ID перед выдачей. Имена в Telegram могут меняться.</p>
      <form onSubmit={e => { e.preventDefault(); void run('resolve'); }}>
        <input aria-label="Найти участника" value={query} autoCapitalize="none" autoComplete="off" maxLength={33}
          placeholder="@username или ID" disabled={busy} onChange={e => { select(null); change(e.target.value); setNotice(''); }} />
        <button className="gp-btn inverse" disabled={busy || !query.trim()}>Найти</button>
      </form>
      {selected && <div className="gp-found">
        <b>{selected.name} {selected.username && '@' + selected.username}</b>
        <p>ID {selected.id} · {selected.level && selected.until ? 'до ' + when(selected.until) : 'без доступа'}</p>
        <p>Семь дней с момента нажатия. При смене уровня срок начинается заново. Сообщение не отправится.</p>
        <button className="gp-btn" disabled={busy} onClick={() => run('grant','plus')}>Дать ГУЛЯЙ+ на 7 дней</button>
        <button className="gp-btn" disabled={busy} onClick={() => run('grant','club')}>Дать «У Печки» на 7 дней</button>
        {selected.level && <button className="gp-btn inverse" disabled={busy} onClick={() => run('revoke')}>Отключить тест</button>}
      </div>}
      {busy && <div role="status" aria-label="Проверяю доступ" className="gp-skeleton" />}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
    <section className="gp-box">
      <h2>Доступ и заявки в клуб</h2>
      {!members?.length && !busy && <p>{members ? 'Пока здесь только ты. Добавить человека можно выше.' : 'Не удалось получить список.'}</p>}
      {members?.map(m => <ListItem key={m.id} emoji={m.level === 'club' ? '🔥' : '🎟️'}
        title={m.name + (m.username ? ' @' + m.username : '')} text={(m.level && m.until ?
          (m.level === 'club' ? 'Клуб' : 'Плюс') + ' до ' + when(m.until) : 'Тест завершён') + (m.requested ? ' · хочет в клуб' : '')}
        onClick={() => { if (!busy) { change(String(m.id)); select(m); setNotice(''); fail(''); document.querySelector('.gp-scroll')?.scrollTo(0,0); } }} />)}
      <button className="gp-btn inverse" disabled={busy} onClick={() => run('list')}>Обновить список</button>
    </section>
  </>;
}

export default function PlusHub({ user, onWant, onMeetups, onProfile }: Props) {
  const plus = usePlus();
  const { page, open, close } = plus;
  const [error, fail] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, ask] = useState(false);
  const [seal, showSeal] = useState(false);
  const [last, retry] = useState<number>();
  const root = useRef<HTMLDivElement>(null);
  const back = () => { tap(); if (page === 'home') close(); else { showSeal(false); open(); } };
  useBackButton(page === 'fit' || page === 'stories' ? null : back);
  useEffect(() => {
    root.current?.scrollTo(0,0); fail(''); ask(false); retry(undefined);
    if (page === 'club') trackPlus('club_chat');
  },[page]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    tap(); fail(''); setBusy(true);
    try { await fn(); ask(false); }
    catch (e) { fail(message(e)); }
    finally { setBusy(false); }
  }
  const profile = (id: number) => run(async () => {
    retry(id);
    const fresh = await api.getPublicUser(id, true);
    if (root.current && root.current.dataset.page === page) onProfile(fresh);
  });
  if (!page) return null;
  if (page === 'stories') return <PlusStories user={user} onClose={close}
    onNavigate={target => open(target)} />;
  const price = plus.interest ? 'Отозвать согласие' : 'Сообщить мне один раз';
  const after = !plus.enabled;
  return <div className="gp-screen" role="dialog" aria-modal="true" aria-label={pages[page]}>
    <header>
      <button type="button" aria-label={page === 'home' ? 'Закрыть' : 'Назад'} onClick={back}>{page === 'home' ? <X /> : <ArrowLeft />}</button>
      <h1>{after ? 'Настройки после теста' : pages[page]}</h1>
      {page !== 'home' && <button type="button" aria-label="Закрыть" onClick={close}><X size={20} /></button>}
    </header>
    <div className="gp-scroll" ref={root} data-page={page}>
      {page === 'home' && !after && <>
        <section className="gp-ticket">
          <div className="gp-stamp">{plus.level === 'club' ? '🔥 У Печки' : 'Закрытый тест'}</div>
          <h2>{user.firstName}, что попробуем?</h2>
          <p>{plus.expiresAt ? 'Бесплатно до ' + when(plus.expiresAt) + ' по Минску.' : 'У тебя открыт весь тест без срока.'} Без карты и списаний.</p>
          <button className="gp-btn" onClick={() => { tap(); open('stories'); }}>Смотреть 5 сторис</button>
        </section>
        <section className="gp-box gp-menu">
          <ListItem emoji="💌" title="Кого нашла Аня" text="Кого легко пропустить и с чего начать разговор" onClick={() => open('anya')} />
          <ListItem emoji="🔎" title="Поиск по анкетам" text="Выбери занятие и уточни, с кем хочется встретиться" onClick={() => open('search')} />
          <ListItem emoji="🎲" title="Собрать компанию" text="Выбери время для настолок или найди встречу" onClick={() => open('company')} />
          <ListItem emoji="🎟️" title="Примерочная" text="Посмотри, как будет выглядеть твоя анкета" onClick={() => open('fit')} />
          <ListItem emoji={plus.hidden ? '🫥' : '☀️'} title="Инкогнито и подъём" text={plus.hidden ? 'Инкогнито включено' : plus.boostUntil ? 'Подъём до ' + when(plus.boostUntil) : 'Выбери, когда тебя увидят'} onClick={() => open('visibility')} />
          <ListItem emoji="🔥" title="У Печки ГУЛЯЙ!" text="Сургуч Хранителя и закрытый чат с Мишей" onClick={() => open('club')} />
        </section>
        {plus.owner && <button className="gp-btn inverse" onClick={() => { tap(); open('manage'); }}>Участники теста</button>}
      </>}
      {page === 'home' && after && <section className="gp-box">
        <h2>Тест завершён</h2><p>Все знакомства и переписки остались. Списаний нет.</p>
        {plus.requested && <button className="gp-btn inverse" disabled={busy} onClick={() => run(() => plus.notify('club',false))}>Отозвать заявку в клуб</button>}
      </section>}
      {page === 'home' && (!after || plus.interest) && <section className="gp-box">
        <h2>Оставить ГУЛЯЙ+?</h2>
        <p>Планирую цену 9,90 р. в месяц. {plus.interest ? 'При запуске придёт одно сообщение.' : 'Сообщить один раз, когда можно будет подключить? Это не подписка.'}</p>
        <button className="gp-btn inverse" disabled={busy} onClick={() => run(() => plus.notify('plus',!plus.interest))}>{price}</button>
      </section>}
      {page === 'company' && <>
        <section className="gp-box">
          <h2>🎲 Когда тебе удобно сыграть?</h2>
          <p>Выбери время в «Хочу сходить». Если рядом будет подходящая игра со свободным местом, покажу её в «Сходках».</p>
          <p>Желание и запись бесплатны. У самой встречи может быть взнос.</p>
          {plus.hidden ? <p>В инкогнито личные предложения настолок выключены. В общей ленте можно найти встречу, но участники увидят тебя после записи.</p>
            : <button className="gp-btn" onClick={() => { tap(); onWant('boardgames'); }}>Хочу на настолки</button>}
          <button className="gp-btn inverse" onClick={() => { tap(); onMeetups(); }}>Посмотреть сходки</button>
        </section>
        <section className="gp-box">
          <h2>Хочешь собрать свой стол?</h2>
          <p>Если в твоей анкете отмечены настолки, готовность организовать сходку и объяснить правила, проверю, кому ещё хочется сыграть. Когда рядом есть такое желание, в «Сходках» может появиться предложение собрать стол.</p>
          <p>Время и место выбираешь ты. Без твоего подтверждения встреча не опубликуется.</p>
        </section>
      </>}
      {page === 'fit' && <Fitting user={user} onBack={back} previewSeal={seal} />}
      {(page === 'anya' || page === 'search') && <AnyaSearch key={page} initialFilters={page === 'search'}
        onProfile={u => void profile(u.telegramId)} onWant={onWant} />}
      {(page === 'visibility' || (after && plus.hidden)) && <section className="gp-box">
        <h2>{plus.hidden ? 'Инкогнито включено' : 'Сначала решу, кому махнуть'}</h2>
        <p>В инкогнито тебя нет в поиске, ленте и на карте. Анкету могут открыть те, кому ты отправляешь привет. Это касается и прошлых приветов.</p>
        <p>На сходках и в чатах тебя по-прежнему видно. Ранее открытые карточки и фото могут сохраниться. После теста инкогнито останется, пока ты не выключишь его здесь.</p>
        {plus.boostUntil && <p>Включение инкогнито остановит подъём.</p>}
        <button className="gp-btn" disabled={busy} onClick={() => run(() => plus.setHidden(!plus.hidden))}>{plus.hidden ? 'Выключить инкогнито' : 'Включить инкогнито'}</button>
      </section>}
      {page === 'visibility' && <section className="gp-box">
        <h2>Поднять анкету</h2>
        <p>Раз в неделю до двух часов выше в ленте у участников теста, которым подходишь. Если никто не увидит карточку, попытка вернётся.</p>
        {plus.boostTried && <p><b>Просмотров при подъёме · {plus.boostViews}</b></p>}
        {plus.boostUntil && <p>Подъём действует до {when(plus.boostUntil)}.</p>}
        {plus.boostNext && <p>Следующая попытка с {when(plus.boostNext)} при действующем доступе.</p>}
        {plus.hidden || plus.paused ? <p>Сначала включи показ анкеты в «Людях» и выключи инкогнито.</p>
          : !plus.boostNext && <button className="gp-btn" disabled={busy} onClick={() => confirm ? run(plus.boost) : ask(true)}>
            {confirm ? 'Да, начать подъём сейчас' : 'Поднять анкету'}</button>}
        {confirm && <button className="gp-btn inverse" onClick={() => ask(false)}>В другой раз</button>}
      </section>}
      {page === 'club' && <section className="gp-box gp-club">
        <img src="/plus/seal.webp" width="72" height="72" alt="" />
        <h2>Здесь можно собраться своим кругом</h2>
        <p>Я готовлю для нас закрытый чат «У Печки ГУЛЯЙ!». Познакомимся, договоримся о встречах и вместе решим, что попробовать в приложении первым.</p>
        <p className="gp-sign">🤗 Миша Спасатель</p>
        <p>В клуб входят все возможности ГУЛЯЙ+ и сургуч Хранителя. Чат пока готовится, приглашения нет.</p>
        <button className="gp-btn" onClick={() => { tap(); showSeal(true); open('fit'); }}>Примерить сургуч</button>
        {plus.level !== 'club' && <>
          <p>{plus.requested ? 'Заявка у Миши. Она даёт согласие на одно приглашение.' : 'Можно попросить одно приглашение в тест клуба. Доступ открывает Миша вручную.'}</p>
          <button disabled={busy} className="gp-btn inverse" onClick={() => run(() => plus.notify('club', !plus.requested))}>{plus.requested ? 'Отозвать заявку' : 'Хочу приглашение'}</button>
        </>}
      </section>}
      {page === 'manage' && plus.owner && <Members />}
      {busy && <div className="gp-skeleton" role="status" aria-label="Загружаю" />}
      {error && <section role="alert" className="gp-box gp-error">{error}
        <button className="gp-btn inverse" disabled={busy} onClick={() => last ? profile(last) : fail('')}>{last ? 'Попробовать ещё раз' : 'Понятно'}</button></section>}
    </div>
  </div>;
}

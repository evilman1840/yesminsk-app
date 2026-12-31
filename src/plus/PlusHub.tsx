import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ModeStamp, PlusHome, StoryLink } from './PlusHome';
import { ArrowLeft, ChevronRight, X } from 'lucide-react';
import { useBackButton } from '../hooks/useTelegram';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
import type { UserProfile } from '../types';
import { PlusContext, usePlus, usePlusTracking, type PlusPage } from './context';
import { AnyaSearch } from './AnyaSearch';
import { Fitting } from './Fitting';
import { PlusStories } from './Stories';
import './PlusHub.css';

type Props = {
  user: UserProfile;
  viewingProfile?: boolean;
  onWant: (kind?: string, sport?: string) => void;
  onMeetups: () => void;
  onQuestionnaire: () => void;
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
  visibility: 'Инкогнито', boost: 'Выше в ленте', club: 'У Печки ГУЛЯЙ!', manage: 'Участники теста', company: 'Собрать компанию', stories: 'Как это работает'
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

export default function PlusHub(props: Props) {
  const plus = usePlus();
  if (!plus.preview) return <Hub {...props} />;
  // Remount the navigation stack on role changes. Keep the real account outside this subtree.
  return <PlusContext.Provider value={{ ...plus, ...plus.preview }}>
    <Hub {...props} />
  </PlusContext.Provider>;
}

function Hub({ user, viewingProfile, onWant, onMeetups, onQuestionnaire, onProfile }: Props) {
  const plus = usePlus();
  const trackPlus = usePlusTracking();
  const { page, open, close } = plus;
  const [error, fail] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, ask] = useState(false);
  const reduce = useReducedMotion();
  const wasHome = useRef(false);
  const oldScroll = useRef(0);
  const [seal, showSeal] = useState(false);
  const [last, retry] = useState<number>();
  const root = useRef<HTMLDivElement>(null);
  const back = () => {
    tap();
    if (page === 'home') close();
    else if (page === 'fit' && seal) { showSeal(false); open('club'); }
    else open();
  };
  useBackButton(viewingProfile || page === 'fit' || page === 'stories' ? null : back);
  useEffect(() => {
    if (page === 'home') wasHome.current = true;
    root.current?.scrollTo(0,page === 'home' ? oldScroll.current : 0); fail(''); ask(false); retry(undefined);
    if (page === 'club') trackPlus('club_chat');
  },[page, trackPlus]);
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
  if (page === 'stories') return <PlusStories user={user} onClose={() => wasHome.current || plus.preview ? open() : close()}
    onNavigate={target => open(target)} />;
  const price = plus.interest ? 'Отозвать согласие' : 'Сообщить мне один раз';
  const after = !plus.enabled;
  return <div className="gp-screen" style={viewingProfile ? { display:'none' } : undefined} role="dialog" aria-modal="true" aria-label={pages[page]}>
    <header>
      <button type="button" aria-label={page === 'home' ? 'Закрыть' : 'Назад'} onClick={back}>{page === 'home' ? <X /> : <ArrowLeft />}</button>
      <h1>{after ? 'Настройки после теста' : pages[page]}</h1>
      {page === 'home' && plus.enabled && <StoryLink />}
      {page !== 'home' && <button type="button" aria-label="Закрыть" onClick={close}><X size={20} /></button>}
    </header>
    <motion.div key={page} className="gp-scroll" ref={root} data-page={page}
      onScroll={e => { if (page === 'home') oldScroll.current = e.currentTarget.scrollTop; }}
      initial={reduce ? false : { opacity: 0.6, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ y: { type:'spring', stiffness:350, damping:30 }, opacity:{ duration:0.15 } }}>
      {page === 'home' && !after && <PlusHome name={user.firstName} until={plus.expiresAt ? when(plus.expiresAt) : ''} />}
      {plus.preview && page !== 'home' && page !== 'fit' && <p className="gp-preview-note">
        {page === 'visibility' || page === 'boost' ? 'Пробный режим. Реальная видимость анкеты не меняется.' :
          page === 'club' ? 'Пробный режим. Заявка останется только здесь.' :
          'Пробный режим. Приветы и запись на сходки настоящие.'}
      </p>}
      {page === 'home' && after && <section className="gp-box">
        <h2>Тест завершён</h2><p>Все знакомства и переписки остались. Списаний нет.</p>
        {plus.requested && <button className="gp-btn inverse" disabled={busy} onClick={() => run(() => plus.notify('club',false))}>Отозвать заявку в клуб</button>}
      </section>}
      {page === 'home' && (!after || plus.interest) && <section className="gp-box">
        <h2>ГУЛЯЙ+ после теста</h2>
        <p>Ничего не спишется. Планирую цену 9,90 р. в месяц. {plus.interest ? 'При запуске придёт одно сообщение.' : 'Сообщить один раз, когда можно будет подключить? Это не подписка.'}</p>
        <button className="gp-btn inverse" disabled={busy} onClick={() => run(() => plus.notify('plus',!plus.interest))}>{price}</button>
      </section>}
      {page === 'company' && <>
        <section className="gp-box gp-invite">
          <div className="gp-postcard"><img src="/plus/story-03-time.webp" alt="" /><span>Настолки</span></div>
          <h2>Когда тебе удобно сыграть?</h2>
          <p>Выбери время в «Хочу сходить». Если рядом будет подходящая игра со свободным местом, покажу её в «Сходках».</p>
          <p className="gp-hint">Запись бесплатная. На встрече может быть взнос.</p>
          {plus.hidden ? <p>В инкогнито личные предложения настолок выключены. В общей ленте можно найти встречу, но участники увидят тебя после записи.</p>
            : <button className="gp-btn" onClick={() => { tap(); onWant('boardgames'); }}>Хочу на настолки</button>}
          <button className="gp-btn inverse" onClick={() => { tap(); onMeetups(); }}>Посмотреть сходки</button>
        </section>
        <section className="gp-box">
          <h2>Хочешь собрать свой стол?</h2>
          <p>Отметь в анкете три пункта. Если поблизости кто-то хочет играть, я смогу предложить тебе черновик встречи.</p>
          <ul className="gp-points"><li>Настольные игры</li><li>Организовать сходку</li><li>Объяснить правила настольной игры</li></ul>
          <p className="gp-hint">Публикуешь только ты, когда всё устроит.</p>
          <button type="button" className="gp-btn inverse" onClick={() => { tap(); onQuestionnaire(); }}>Проверить мою анкету</button>
        </section>
      </>}
      {page === 'fit' && <Fitting user={user} onBack={back} previewSeal={seal} />}
      {(page === 'anya' || page === 'search') && <AnyaSearch key={page} initialFilters={page === 'search'}
        onProfile={u => void profile(u.telegramId)} onWant={onWant} />}
      {(page === 'visibility' || (after && plus.hidden)) && <section className="gp-box">
        <div className="gp-mode"><ModeStamp mode="visibility" />
          <h2>{after ? 'Инкогнито' : 'Кто меня видит?'}<small role="status">{plus.hidden ? 'Инкогнито включено' : 'Инкогнито выключено'}</small></h2></div>
        <ul className="gp-points">
          <li>В инкогнито тебя нет на карте, в ленте и поиске.</li>
          <li>Анкету могут открыть те, кому ты отправляешь привет. Прошлые приветы тоже считаются.</li>
          <li>В чатах и на сходках тебя видно. Старые копии анкет и фото могут сохраниться.</li>
        </ul>
        <p className="gp-hint">Инкогнито останется и после теста, пока ты здесь его не выключишь.</p>
        {plus.boostUntil && <p>Сейчас твоя анкета выше в ленте. Инкогнито прервёт этот показ.</p>}
        <button className="gp-btn" disabled={busy} onClick={() => run(() => plus.setHidden(!plus.hidden))}>{plus.hidden ? 'Выключить инкогнито' : 'Включить инкогнито'}</button>
      </section>}
      {page === 'boost' && !after && <section className="gp-box">
        <div className="gp-mode"><ModeStamp mode="boost" />
          <h2>{plus.boostUntil ? 'Анкета уже выше в ленте' : 'Пусть тебя заметят раньше'}
            <small role="status">{plus.boostUntil ? 'До ' + when(plus.boostUntil) : 'Раз в неделю · до двух часов'}</small></h2></div>
        <p>Я покажу твою анкету ближе к началу ленты у тех участников теста, которым ты подходишь. Если просмотров не будет, попытка вернётся.</p>
        {plus.boostTried && <p><b>Просмотров за это время · {plus.boostViews}</b></p>}
        {plus.boostNext && <p>Снова можно с {when(plus.boostNext)}, если у тебя будет ГУЛЯЙ+.</p>}
        {plus.paused ? <p className="gp-hint">Анкета на паузе. Её можно включить в «Я».</p>
          : plus.hidden ? <>
            <p className="gp-hint">Сейчас твоя анкета скрыта. Чтобы вернуться в ленту, сначала выключи инкогнито.</p>
            <button type="button" className="gp-btn inverse" onClick={() => { tap(); open('visibility'); }}>К настройкам инкогнито</button>
          </> : !plus.boostNext && <>
            {confirm && <p className="gp-hint">Есть время пообщаться сейчас? Если анкету посмотрят, повторить можно будет через неделю.</p>}
            <button className="gp-btn" disabled={busy} onClick={() => { if (confirm) void run(plus.boost); else { tap(); ask(true); } }}>
              {confirm ? 'Да, показать сейчас' : 'Показать мою анкету выше'}</button>
            {confirm && <button className="gp-btn inverse" disabled={busy} onClick={() => ask(false)}>В другой раз</button>}
          </>}
      </section>}
      {page === 'club' && <section className="gp-box gp-club">
        <div className="gp-note">
          <img src="/plus/seal.webp" width="72" height="72" alt="" />
          <span className="gp-letter-note">Письмо от Миши</span>
          <h2>Хочу собрать нас за одним столом</h2>
          <p>Я готовлю для нас закрытый чат «У Печки ГУЛЯЙ!». Познакомимся, договоримся о встречах и вместе решим, что попробовать в приложении первым.</p>
          <p className="gp-sign">🤗 Миша Спасатель</p>
        </div>
        <p>Уже сейчас в клубе есть весь ГУЛЯЙ+ и сургуч Хранителя для твоей анкеты.</p>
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
    </motion.div>
  </div>;
}

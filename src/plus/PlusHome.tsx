import { ArrowUpRight, ChevronRight, EyeOff, Gift, Play, Undo2, UserPlus } from 'lucide-react';
import { telegramService } from '../services/telegram';
import { usePlus, type PlusPage } from './context';

const features = [
  ['search','Поиск по анкетам','05-boost'],
  ['company','Собрать компанию','03-time'],
  ['fit','Примерочная','01-style'],
] as const;

export function ModeStamp({ mode }: { mode: 'visibility' | 'boost' }) {
  return <span aria-hidden="true" className={'gp-stamp-icon gp-stamp-' + mode}>
    {mode === 'visibility' ? <EyeOff size={28} strokeWidth={1.9} /> :
      <svg width="37" height="32" viewBox="0 0 37 32" fill="none" stroke="currentColor"
        strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
        <rect x="2.5" y="4" width="19" height="21" rx="4" fill="var(--raised)" />
        <circle cx="12" cy="11.5" r="3" />
        <path d="M6.5 20c1-5 10-5 11 0M5 29h14M29.5 22V5m-5 5 5-5 5 5" />
      </svg>}
  </span>;
}

export function StoryLink() {
  const plus = usePlus();
  return <button type="button" className="gp-story-link" onClick={() => {
    telegramService.haptic('light'); plus.open('stories');
  }}><Play size={14} fill="currentColor" aria-hidden />5 сторис</button>;
}

export function PlusHome({name, until}: {name:string; until:string}) {
  const plus = usePlus();
  const go = (page: PlusPage) => { telegramService.haptic('light'); plus.open(page); };
  const first = name.trim().split(/\s/)[0];
  const club = plus.level === 'club';
  const boostHint = plus.paused ? 'Анкета на паузе' : plus.hidden ? 'Сейчас инкогнито' :
    plus.boostUntil ? 'Уже работает' : plus.boostNext ? 'Когда снова?' : 'Показать анкету раньше';
  return <div className="gp-home">
    {(plus.owner || plus.preview) && <div className="gp-role">
      <button type="button" onClick={() => {
        telegramService.haptic('light');
        if (plus.preview) plus.exitGift();
        else plus.startGift();
      }}>
        {plus.preview ? <Undo2 size={20} /> : <Gift size={20} />}
        {plus.preview ? 'Вернуться в режим владельца' : 'Пройти неделю как участник'}
        <ChevronRight size={18} />
      </button>
      <p>{plus.preview ? 'Настройки ГУЛЯЙ+ пробные. Приветы и записи на сходки настоящие.' :
        'Начни с первой сторис без «У Печки». Подарок для 50% пока только в примере.'}</p>
    </div>}
    <div className="gp-access">
      <span>{club ? 'У Печки' : 'Тест Плюса'}</span>
      <small>{until ? 'Бесплатно до ' + until : 'Весь тест без ограничения срока'}</small>
    </div>
    <button className="gp-letter" type="button" onClick={() => go('anya')}>
      <span className="gp-letter-note">{first && first.length < 14 ? first + ', смотри!' : 'Тебе от Ани'}</span>
      <span className="gp-letter-title">Кого нашла Аня</span>
      <span className="gp-letter-copy">Что вас сближает и как начать разговор</span>
      <span className="gp-letter-action">К подборке <ArrowUpRight size={17} aria-hidden /></span>
      <img src="/iskra/wink.png" alt="" width="140" height="140" />
    </button>
    <div className="gp-choice">
      {features.map(([page,title,art]) => <button key={page} className={'gp-tile gp-' + page} type="button" onClick={() => go(page)}>
        <span className="gp-thumb"><img alt="" src={'/plus/story-' + art + '.webp'} loading="lazy" decoding="async" /></span>
        <span>{title}</span>
        <ArrowUpRight size={17} aria-hidden />
      </button>)}
      <button className="gp-tile gp-mode-tile" type="button" onClick={() => go('visibility')}>
        <ModeStamp mode="visibility" /><ArrowUpRight size={17} aria-hidden />
        <span>Инкогнито<small>{plus.hidden ? 'Включено' : 'Скрыть анкету'}</small></span>
      </button>
      <button className="gp-tile gp-mode-tile" type="button" onClick={() => go('boost')}>
        <ModeStamp mode="boost" /><ArrowUpRight size={17} aria-hidden />
        <span>Выше в ленте<small>{boostHint}</small></span>
      </button>
    </div>
    <button className="gp-hearth" type="button" onClick={() => go('club')}>
      <img alt="" src="/plus/seal.webp" width="56" height="56" />
      <span><b>У Печки ГУЛЯЙ!</b><small>{plus.requested ? 'Заявка на приглашение у Миши' : 'Сургуч и закрытый чат с Мишей'}</small></span>
      <ChevronRight size={19} aria-hidden/>
    </button>
    {plus.owner && <button className="gp-manage" onClick={() => go('manage')}><UserPlus size={19}/>Участники теста<ChevronRight size={18}/></button>}
  </div>;
}

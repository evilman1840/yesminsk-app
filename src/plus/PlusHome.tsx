import { ArrowUpRight, ChevronRight, Play, UserPlus } from 'lucide-react';
import { telegramService } from '../services/telegram';
import { usePlus, type PlusPage } from './context';

const features = [
  ['search','Поиск по анкетам','05-boost'],
  ['company','Собрать компанию','03-time'],
  ['fit','Примерочная','01-style'],
  ['visibility','Инкогнито и подъём','04-incognito'],
] as const;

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
  return <div className="gp-home">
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
        {page === 'visibility' && (plus.hidden || plus.boostUntil) &&
          <small>{plus.hidden ? 'Скрыто' : 'Подъём'}</small>}
      </button>)}
    </div>
    <button className="gp-hearth" type="button" onClick={() => go('club')}>
      <img alt="" src="/plus/seal.webp" width="56" height="56" />
      <span><b>У Печки ГУЛЯЙ!</b><small>{plus.requested ? 'Заявка на приглашение у Миши' : 'Сургуч и закрытый чат с Мишей'}</small></span>
      <ChevronRight size={19} aria-hidden/>
    </button>
    {plus.owner && <button className="gp-manage" onClick={() => go('manage')}><UserPlus size={19}/>Участники теста<ChevronRight size={18}/></button>}
  </div>;
}

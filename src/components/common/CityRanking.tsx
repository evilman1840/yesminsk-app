import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { localCards, ordered, position, tabs, weeklyCard, type Ranking, type Town, type BoardCard } from '../../utils/ranking';

const action = 'w-full min-h-12 py-2 px-3 rounded-zine-sm bg-zine-terracotta text-white font-bold active:scale-[0.98]';
const row = 'w-full min-h-12 p-3 rounded-zine-sm bg-zine-card text-zine-ink flex justify-between gap-2 items-center text-left active:scale-[0.98]';
export function CityRanking({ ownId, ownName, onClose }: { ownId?: string; ownName?: string; onClose: () => void }) {
  const [data, setData] = useState<Ranking>();
  const [failed, fail] = useState(false);
  const [reload, retry] = useState(0);
  const [tab, select] = useState(0);
  const [query, search] = useState('');
  const [town, pick] = useState<Town>();
  const [limit, more] = useState(15);
  useEffect(() => {
    let active = true;
    api.getCityRanking().then(d => {
      if (!Array.isArray(d.towns) || !d.towns.length) throw Error();
      if (active) setData(d);
    }).catch(() => { if (active) fail(true); });
    return () => { active = false; };
  }, [reload]);
  const towns = data?.towns || [];
  const minsk = towns.find(t => t.id === 'minsk');
  const rows = ordered(towns, tab);
  const visible = rows.map((t, i) => ({ t, i })).filter(({t}) => t.name.toLowerCase().replace(/ё/g, 'е').includes(query.trim().toLowerCase().replace(/ё/g, 'е')));
  const tap = () => telegramService.haptic('selection');
  function share(card: BoardCard) {
    tap();
    onClose();
    telegramService.shareRanking(card, town?.id);
  }
  return <BottomSheet key={town?.id ?? 'list'} title={town?.name || '🔥 Зажигаем Беларусь!'} onClose={town ? () => pick(undefined) : onClose}>
    <div className="space-y-3 text-zine-ink">
      {failed ? <><p>Не удалось загрузить рейтинг.</p><button className={action} onClick={() => { tap(); fail(false); retry(reload + 1); }}>Попробовать ещё</button></>
        : !data ? <div role="status" aria-label="Загружаем рейтинг" className="space-y-3 animate-pulse">{[1,2,3,4].map(i => <div key={i} className="h-14 bg-zine-card rounded-zine-sm" />)}</div>
        : town ? <>
          <button className="min-h-11 text-zine-terracotta font-bold" onClick={() => { tap(); pick(undefined); }}>‹ К рейтингу</button>
          <p className="font-serif text-lead font-bold">{town.count ? 'В ГУЛЯЙ! уже ' + town.count : 'Здесь пока тихо. Начнём с тебя?'}</p>
          <p className="text-sm2">Выбери открытку. Перед отправкой сможешь изменить текст.</p>
          {localCards(town, towns, ownId === town.id || Boolean(ownId?.startsWith('geo:') && town.id.startsWith('area-') && town.name === ownName && towns.filter(t => t.name === ownName).length === 1)).map((card,i) => <button key={i} className={row} onClick={() => share(card)}>
            <span><b>{card.title}</b><span className="block text-sm2 text-zine-inkMuted">{card.lines[0]}</span></span> ›
          </button>)}
        </> : <>
          <div className="grid grid-cols-3 gap-1">{tabs.map((label,i) => <button key={label} aria-pressed={i === tab}
            className={'min-h-12 p-1 rounded-zine-sm text-xs font-bold active:scale-[0.98] ' + (i === tab ? 'bg-zine-mustard text-zine-ink dark:text-zine-paper' : 'bg-zine-card')}
            onClick={() => { tap(); select(i); search(''); more(15); }}>{label}</button>)}</div>
          <p className="text-sm2 text-zine-inkMuted">{[
            'Новые участники за 7 дней по текущему месту в анкете. Нажми на название, чтобы позвать своих.',
            'От 15 участников. По 25 баллов за долю людей с полной анкетой, взаимным 👋 рядом, организацией и участием в подтверждённых встречах. Активность за 30 дней.',
            'Здесь собирается первая компания. Чем ближе цель, тем выше место. Выбери, где хочешь помочь.'
          ][tab]}</p>
          {tab === 0 && rows.length > 0 && <button className={action} onClick={() => share(weeklyCard(data))}>Поделиться итогами недели</button>}
          {rows.length > 0 && <input className="field w-full min-h-11 text-base" aria-label="Найти в списке" placeholder="Город, посёлок или деревня" value={query} onChange={e => { search(e.target.value); more(15); }} />}
          {visible.slice(0,limit).map(({t,i}) => <button key={t.id} className={row} onClick={() => { tap(); pick(t); }}>
            <span><b>{tab !== 2 && position(rows, i, tab) + '. '}{t.name}</b>
              <span className="block text-xs text-zine-inkMuted">{tab === 2 ? (t.count ? 'Позвать своих' : 'Собрать первых') : 'Всего ' + t.count}</span>
            </span>
            <b className="shrink-0">{tab === 0 ? '+' + t.joined : tab === 1 ? t.score + '/100' : t.count + ' из ' + t.goal} ›</b>
          </button>)}
          {!visible.length && <p className="p-4 bg-zine-card rounded-zine-sm">{query ? 'В этом списке пока нет такого места.' : 'Пока нет результатов. Позови земляков, чтобы начать!'}</p>}
          {visible.length > limit && <button className={row} onClick={() => { tap(); more(limit + 15); }}>Показать ещё</button>}
          {minsk && <button className={row} onClick={() => { tap(); pick(minsk); }}><span>Минск · вне зачёта</span><b>{minsk.count} ›</b></button>}
          <button className={row} onClick={() => { tap(); onClose(); telegramService.shareApp(); }}>Выбрать другое место и позвать друзей ›</button>
          <p className="text-xs text-zine-inkMuted">Небольшие деревни рядом могут учитываться вместе. Обновлено {new Date(data.asOf).toLocaleString('ru-RU', {timeZone:'Europe/Minsk'})} по Минску.</p>
        </>}
    </div>
  </BottomSheet>;
}

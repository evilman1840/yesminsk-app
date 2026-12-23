import React,{useState} from 'react';
import { telegramService } from '../../services/telegram';
import { AppEvent, EventPayload, audienceLabel } from '../../types';
import { BottomSheet } from '../ui/BottomSheet';

export const tones=['bg-zine-mustard/15','bg-zine-sage/15','bg-zine-terracotta/10','bg-zine-plum/10','bg-zine-sky/10','bg-zine-blush/15'];
const options=[60,90,120,180,0];
const time=(n:number)=>[Math.floor(n/60)?Math.floor(n/60)+' ч':'',n%60?n%60+' мин':''].filter(Boolean).join(' ')||'Не знаю';
const button='min-h-[44px] px-3 rounded-zine-sm font-bold text-cap active:scale-[0.98] transition-transform ';
export const cost=(v:Pick<EventPayload,'isPaid'|'payTo'|'price'|'donation'>)=>!v.isPaid?'Бесплатно':v.payTo==='host'&&v.donation?'Донат по желанию':v.price?v.price+' BYN'+(v.payTo==='host'?' организатору':' заведению'):v.payTo==='host'?'Взнос организатору':'По чеку';
export function Duration({minutes,start,onChange}:{minutes:number;start:string;onChange:(n:number)=>void}) {
  const [custom,show]=useState(!options.includes(minutes));
  const end=new Date(Date.parse(start)+minutes*60000);
  const select=(n:number)=>{telegramService.haptic('selection');show(false);onChange(n);};
  return <div className="space-y-2 pt-2 border-t border-zine-border">
    <p className="text-sm2 font-bold">Длительность {minutes>0 && Number.isFinite(+end) && <span className="text-zine-sage">· до {end.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}{end.toDateString()!==new Date(start).toDateString()?' на следующий день':''}</span>}</p>
    <div className="grid grid-cols-3 gap-1">
      {options.map(n=><button type="button" key={n} aria-pressed={!custom&&minutes===n} onClick={()=>select(n)}
        className={button+(!custom&&minutes===n?'bg-zine-terracotta text-white':'bg-zine-cardElevated')}>{time(n)}</button>)}
      <button type="button" className={button+(custom?'bg-zine-terracotta text-white':'bg-zine-cardElevated')} onClick={()=>{show(true);if(!minutes)onChange(30);}}>Другая</button>
    </div>
    {custom && <div className="grid grid-cols-2 gap-3 text-cap">{['Часы','Минуты'].map((l,i)=><label key={l}>{l}
      <select aria-label={l} className="field" value={i?minutes%60:Math.floor(minutes/60)} onChange={e=>onChange(Math.min(1440,Math.max(1,i?Math.floor(minutes/60)*60+Number(e.target.value):Number(e.target.value)*60+minutes%60)))}>
        {Array.from({length:i?60:25},(_,n)=><option key={n} value={n}>{n}</option>)}
      </select></label>)}</div>}
  </div>;
}
export function GatherPreview({value:v,photo,back,submit,busy,error,native}:{value:EventPayload;photo?:string;back:()=>void;submit:()=>void;busy:boolean;error?:string|null;native:boolean}) {
  return <BottomSheet title="Так увидят сходку" onClose={back} onBack={back} footer={<div className="flex gap-2">
    <button className={button+'bg-zine-card flex-1'} disabled={busy} onClick={back}>Изменить</button>
    {!native && <button className={button+'bg-zine-terracotta text-white flex-[2]'} disabled={busy} onClick={submit}>{busy?'Публикую…':'Опубликовать'}</button>}
  </div>}>
    {error && <p role="alert" className="mb-2 text-sm2 text-zine-danger">{error}</p>}
    <div className="rounded-zine overflow-hidden bg-zine-card border border-zine-border">
      {photo && <img className="w-full h-40 object-cover" alt="" src={photo}/>}
      <div className="p-4 space-y-3 text-sm2 break-words">
        <h3 className="font-serif font-bold text-xl">{v.title}</h3>
        <p className="font-bold">{new Date(v.dateTime).toLocaleString('ru-RU',{day:'numeric',month:'short',weekday:'short',hour:'2-digit',minute:'2-digit'})} · {v.durationMinutes?time(v.durationMinutes):'Без точной длительности'}</p>
        <p>📍 {v.locationName}</p>
        <p>{v.maxParticipants?'Мест с тобой: '+v.maxParticipants:'Без лимита мест'} · {cost(v)} {v.payFor}</p>
        <p className="whitespace-pre-line">{v.description}</p>
        {(v.welcome||v.welcomesSolo) && <p className="text-zine-sage font-bold">🤝 {v.welcome||'Встречу новичков на месте'}</p>}
        <p className="text-cap text-zine-inkMuted">{[v.byRequest?'По заявке':'Открытая запись',v.weekly?'Каждую неделю':'',audienceLabel(v)].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  </BottomSheet>;
}
export function GatherSuccess({event:e,done,open,support}:{event:AppEvent;done:()=>void;open:()=>void;support:()=>void}) {
  return <BottomSheet title="Сходка опубликована" onClose={done}>
    <div className="space-y-3 text-sm2">
      <h3 className="font-serif text-xl font-bold">{e.title}</h3>
      <p>Сходка появится в ленте и может попасть в личные рекомендации. В общем чате можно договориться о деталях.</p>
      <button className={button+'w-full bg-zine-terracotta text-white'} onClick={()=>{telegramService.haptic('light');telegramService.shareEvent(e);}}>Позвать друзей в Telegram</button>
      <button className={button+'w-full bg-zine-card'} onClick={open}>Открыть сходку и чат</button>
      {e.isPaid && e.payTo==='host' && <div className="rounded-zine bg-zine-mustard/15 p-4">
        <strong>Помоги ГУЛЯЙ! собирать больше встреч</strong>
        <p className="my-2">Если получаешь взносы, можешь поделиться небольшой частью. Это добровольно.</p>
        <button className={button+'w-full bg-zine-card text-zine-terracotta'} onClick={support}>💛 Поддержать ГУЛЯЙ!</button>
      </div>}
      <button className={button+'w-full text-zine-inkMuted'} onClick={done}>Готово</button>
    </div>
  </BottomSheet>;
}

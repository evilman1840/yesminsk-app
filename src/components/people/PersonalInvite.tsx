import React,{useEffect,useRef} from 'react';
import { ForYouItem } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { photoSrc } from '../common/PhotoPicker';
import { EventLikeButton } from '../common/EventLikeButton';

const key=()=> 'yesminsk:invite:'+telegramService.getUser()?.id;
const today=()=>Math.floor((Date.now()+10800000)/86400000);
export function shownToday():string[] {
  try {
    const saved=JSON.parse(localStorage.getItem(key())||'null');
    return saved?.day===today() && Array.isArray(saved.ids)?saved.ids:[];
  } catch{return [];}
}
export function noteShown(ids:string[]) {
  const prior=shownToday();
  const fresh=ids.filter(id=>!prior.includes(id)).slice(0,Math.max(0,3-prior.length));
  try {localStorage.setItem(key(),JSON.stringify({day:today(),ids:[...prior,...fresh]}));}catch{}
  fresh.forEach(id=>void api.meetupInterest(id,'view').catch(()=>{}));
}
export function PersonalInvite({item,onOpen,onHide,onMore}:{item:ForYouItem;onOpen:()=>void;onHide:()=>void;onMore?:()=>void}) {
  const {event:e,reason}=item;
  const ref=useRef<HTMLDivElement>(null);
  const name=telegramService.getUser()?.first_name?.trim().split(' ')[0];
  useEffect(()=>{
    if(!ref.current || typeof IntersectionObserver==='undefined') return;
    const obs=new IntersectionObserver(entries=>{
      if(!entries.some(v=>v.intersectionRatio>=0.6)) return;
      obs.disconnect();
      noteShown([e.id]);
    },{threshold:0.6});
    obs.observe(ref.current);
    return ()=>obs.disconnect();
  },[e.id]);
  return <div ref={ref} className="h-full px-3 py-1.5 flex flex-col">
    <div className="my-auto flex flex-col overflow-y-auto rounded-zine bg-zine-card border border-zine-border">
      <img alt="" className="w-full h-[16vh] min-h-[72px] object-cover" src={e.photos?.[0]?photoSrc(e.photos[0]):'/meetup-trails.png'}/>
      <div className="shrink-0 px-4 max-[350px]:px-3 pt-2 pb-1.5 space-y-1 [@media(min-height:800px)]:space-y-2 text-sm2 text-zine-ink">
        <p className="font-hand text-[24px] leading-tight text-zine-terracotta break-words">✨ {name?name+', кажется, тебе сюда':'Кажется, тебе сюда'}</p>
        <h3 className="font-serif font-bold text-xl leading-tight break-words">{e.title}</h3>
        <p className="font-bold">{new Date(e.dateTime).toLocaleString('ru-RU',{timeZone:'Europe/Minsk',weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})} · {!e.isPaid?'Бесплатно':e.donation?'Донат по желанию':e.price?e.price+' BYN':e.payTo==='host'?'Взнос организатору':'Каждый за себя'}</p>
        <p>📍 {e.locationName}</p>
        <p>Собирает {e.creator.name} · {e.participantsCount===1?'Пока только организатор':'Идут '+e.participantsCount}</p>
        <div className="rounded-zine-sm px-3 py-2 bg-zine-sage/10 text-sm2">
          {reason.split(' · ').slice(0,3).map(r=><p key={r}>{r}</p>)}
          {(e.welcome||e.welcomesSolo) && <p className="mt-1 font-bold">«{e.welcome||'Встречу новичков на месте'}»</p>}
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="flex-1 min-h-[48px] bg-zine-terracotta rounded-zine-sm text-white font-bold active:scale-[0.98] transition-transform cursor-pointer"
            onClick={()=>{telegramService.haptic('light');void api.meetupInterest(e.id,'open').catch(()=>{});onOpen();}}>Хочу с ними!</button>
          <EventLikeButton event={e}/>
        </div>
        <div className="flex items-center justify-between gap-2">
          {onMore && (
            <button
              type="button"
              className="min-h-[44px] text-left text-sm2 leading-tight font-bold text-zine-terracotta underline decoration-zine-terracotta/45 underline-offset-4 active:scale-[0.98] transition-transform cursor-pointer"
              onClick={() => {
                telegramService.haptic('light');
                onMore();
              }}
            >
              Покажи мне ещё сходки
            </button>
          )}
          <button
            type="button"
            className={`${onMore ? 'px-2 shrink-0' : 'w-full'} min-h-[44px] text-zine-inkMuted font-semibold active:scale-[0.98] transition-transform cursor-pointer`}
            onClick={onHide}
          >
            Не подходит
          </button>
        </div>
      </div>
    </div>
  </div>;
}

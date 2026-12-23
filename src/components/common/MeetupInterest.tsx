import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AppEvent } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { EVENT_UPDATED } from '../../context/eventUpdates';
import { HostDonateSheet } from './HostDonateSheet';

export async function changeWatch(id:string, action:'off'|'remind'|'seat') {
  try {
    const {watch,at} = await api.meetupInterest(id,action);
    window.dispatchEvent(new CustomEvent(EVENT_UPDATED,{detail:{id,watch}}));
    telegramService.haptic('success');
    toast.success(watch==='seat'?'Бот напишет, если дойдёт твоя очередь':watch==='remind'?
      'Бот напомнит '+new Date(at).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+', если запись открыта':'Уведомление отменено');
  } catch {toast.error('Не получилось. Открой сходку заново и проверь места.');}
}
export function offerReminder(ev:AppEvent) {
  const hours=(Date.parse(ev.dateTime)-Date.now())/3600000;
  if (ev.isJoined || ev.notForMe || ev.watch || ev.creator.telegramId===telegramService.getUser()?.id || hours<=3 ||
      (ev.maxParticipants && ev.participantsCount>=ev.maxParticipants)) return;
  toast('Напомнить об этой сходке '+(hours>24?'накануне':'за несколько часов')+'?',{
    duration:8000,description:'Одно сообщение в Telegram, если запись открыта. Убери сердечко, чтобы отменить.',
    action:{label:'Напомнить',onClick:()=>void changeWatch(ev.id,'remind')}
  });
}

export function MeetupInterest({event,host,full}:{event:AppEvent;host:boolean;full:boolean}) {
  const [state,set]=useState(event);
  const [donate,show]=useState(false);
  const [busy,wait]=useState(false);
  useEffect(()=>set(event),[event]);
  useEffect(()=>{
    const update=(e:Event)=>{
      const v=(e as CustomEvent<Partial<AppEvent>>).detail;
      if(v?.id===event.id) set(old=>({...old,...v,...(v.isLiked===false && old.watch==='remind'?{watch:null}:{})}));
    };
    window.addEventListener(EVENT_UPDATED,update);
    return ()=>window.removeEventListener(EVENT_UPDATED,update);
  },[event.id]);
  const s=event.hostStats;
  const btn='w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta/10 text-zine-terracotta text-sm2 font-bold active:scale-[0.98] transition-transform';
  if(host && s) return <div className="p-4 rounded-zine border border-zine-border bg-zine-card space-y-2 text-sm2">
    <strong>Как собирается компания</strong>
    <p>Увидели приглашение {s.seen} · Открыли {s.opened}</p>
    <p>❤️ {event.likesCount||0} · Записались {s.joined} · Подтвердили {s.confirmed}</p>
    <p className="text-cap text-zine-inkMuted">Показы и открытия в «Людях» с согласия на аналитику. Записи из всех источников без гостей и организатора.</p>
    {s.attended!=null && <p className="font-bold">По твоим отметкам пришли {s.attended} из {s.joined}</p>}
    {event.isPaid && event.payTo==='host' && s.attended!=null && s.attended>0 && <>
      <p>ГУЛЯЙ! помог собрать компанию. Поддержи проект частью взносов, если можешь 💛</p>
      <button className={btn} onClick={()=>show(true)}>Поддержать ГУЛЯЙ!</button>
      {donate && <HostDonateSheet onClose={()=>show(false)}/>}
    </>}
  </div>;
  if(host || event.isJoined || event.notForMe || Date.parse(event.dateTime)<=Date.now()) return null;
  const action=state.watch?'off':full?'seat':state.isLiked && Date.parse(event.dateTime)>Date.now()+10800000?'remind':null;
  if(!action) return null;
  return <div className="space-y-1">
    <button className={btn} disabled={busy} onClick={async()=>{wait(true);await changeWatch(event.id,action);wait(false);}}>
      {action==='off'?'Отменить уведомление':full?'Сообщить, когда освободится место':'Напомнить перед встречей'}
    </button>
    <p className="text-cap text-zine-inkMuted">{(state.watch==='seat'||(!state.watch&&full))?'Бот пишет по очереди. Место нужно занять самостоятельно.':'Одно сообщение в Telegram, если запись открыта.'}</p>
  </div>;
}

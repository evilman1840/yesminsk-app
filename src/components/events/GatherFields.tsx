import React,{useEffect,useMemo,useRef,useState} from 'react';
import { AtSign, Check, Copy, ImageDown, RefreshCw, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { getSavedUserCity, inCityPhrase } from '../../config/belarusCities';
import { CARD_URL, DONATE_COPY, HOST_CARD_URL_BY_RUB } from '../../config/donate';
import { api } from '../../services/api';
import { telegramService, withBridgeUtm } from '../../services/telegram';
import { AppEvent, EventPayload, audienceLabel } from '../../types';
import { markHostDonateSeen } from '../../utils/hostDonate';
import { ThanksSheet } from '../common/DonateSheet';
import { BottomSheet } from '../ui/BottomSheet';
import { Pechka, TierIcon } from '../ui/Pechka';

export const tones=['bg-zine-mustard/15','bg-zine-sage/15','bg-zine-terracotta/10','bg-zine-plum/10','bg-zine-sky/10','bg-zine-blush/15'];
const options=[60,90,120,180,0];
const time=(n:number)=>[Math.floor(n/60)?Math.floor(n/60)+' ч':'',n%60?n%60+' мин':''].filter(Boolean).join(' ')||'Не знаю';
const button='min-h-[44px] px-3 rounded-zine-sm font-bold text-cap active:scale-[0.98] transition-transform cursor-pointer ';
export const cost=(v:Pick<EventPayload,'isPaid'|'payTo'|'price'|'donation'>)=>!v.isPaid?'Бесплатно':v.payTo==='host'&&v.donation?'Донат по желанию':v.price?v.price+' BYN'+(v.payTo==='host'?' организатору':' (каждый сам)'):v.payTo==='host'?'Взнос организатору':'Каждый платит сам';

const HOST_DONATE_TIERS = [
  { kind: 'one', name: 'Пончик', rub: 3 },
  { kind: 'plate', name: 'Тарелка', rub: 15 },
  { kind: 'box', name: 'Коробка', rub: 30 },
  { kind: 'hill', name: 'Гора', rub: 90 }
] as const;

const ERIP = DONATE_COPY[0];

function stripLongDash(s: string): string {
  return s.replace(/\s*—\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

function buildMeetupThreadsTemplates(e: AppEvent): Array<{ id: string; label: string; text: string }> {
  const saved = getSavedUserCity();
  const cityName = (saved.cityName || 'Минск').trim();
  const inCity = inCityPhrase(saved.cityId, cityName);
  const whereCity = inCity === 'рядом с тобой' ? `в районе ${cityName}` : inCity;
  const cleanTitle = stripLongDash(e.title || 'встречу');
  const when = new Date(e.dateTime).toLocaleString('ru-RU', {
    timeZone: 'Europe/Minsk',
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit'
  });
  const rawLoc = stripLongDash((e.locationName || '').replace(/,\s*точное место решим вместе/i, '').trim());
  const locPart = rawLoc ? `, ${rawLoc}` : '';

  return [
    {
      id: 'warm',
      label: '👋 Свои',
      text: stripLongDash(
        `Собираю тёплую компанию ${whereCity} на «${cleanTitle}» (${when}${locPart}). Можно спокойно прийти без компании, познакомимся на месте. Кто с нами? 👋`
      )
    },
    {
      id: 'question',
      label: '💬 Вопрос',
      text: stripLongDash(
        `${cityName}, кто хочет выбраться из дома (${when})? Собираемся на «${cleanTitle}»${locPart}, ищу ещё несколько приятных людей за компанию. Кому скинуть детали? ☕`
      )
    },
    {
      id: 'short',
      label: '📍 Коротко',
      text: stripLongDash(
        `Есть живой план ${whereCity}: «${cleanTitle}», ${when}${locPart}. Без пафоса и неловкости, новичков встречу на месте. Пишите в комменты или ищите встречу в ГУЛЯЙ! ✨`
      )
    }
  ];
}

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
    <button type="button" className={button+'bg-zine-card flex-1'} disabled={busy} onClick={back}>Изменить</button>
    {!native && <button type="button" className={button+'bg-zine-terracotta text-white flex-[2]'} disabled={busy} onClick={submit}>{busy?'Публикую…':'Опубликовать'}</button>}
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

export function GatherSuccess({event:e,done,open}:{event:AppEvent;done:()=>void;open:()=>void;support?:()=>void}) {
  const isHostPaid = Boolean(e.isPaid && (e.payTo === 'host' || e.donation));
  const templates = useMemo(() => buildMeetupThreadsTemplates(e), [e]);
  const [selectedTpl, setSelectedTpl] = useState<string>(templates[0].id);
  const [postText, setPostText] = useState<string>(templates[0].text);
  const [generating, setGenerating] = useState(false);
  const [generatedOnce, setGeneratedOnce] = useState(false);
  const [copiedComment, setCopiedComment] = useState(false);
  const [tier, setTier] = useState(1); // 15 р. по умолчанию
  const [copiedErip, setCopiedErip] = useState(false);
  const [thanksOpen, setThanksOpen] = useState(false);
  const usedTextsRef = useRef<string[]>(templates.map((t) => t.text));

  useEffect(() => {
    if (isHostPaid && e.id) {
      markHostDonateSeen([String(e.id)]);
    }
  }, [isHostPaid, e.id]);

  if (thanksOpen) {
    return <ThanksSheet onClose={done} />;
  }

  const eventLink = `https://gulyai.app/e/${e.id}`;
  const whenLabel = new Date(e.dateTime).toLocaleString('ru-RU', {
    timeZone: 'Europe/Minsk',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit'
  });

  const handlePickTemplate = (tpl: { id: string; text: string }) => {
    telegramService.haptic('selection');
    setSelectedTpl(tpl.id);
    setPostText(tpl.text);
  };

  const handleGenerateAi = async () => {
    if (generating) return;
    setGenerating(true);
    setSelectedTpl('ai');
    telegramService.haptic('selection');
    try {
      const res = await api.generateThreadsPost({
        mood: 'interests',
        eventTitle: stripLongDash(e.title),
        eventWhen: whenLabel,
        eventLocation: e.locationName ? stripLongDash(e.locationName) : undefined,
        avoidTexts: usedTextsRef.current.slice(-6)
      });
      const clean = stripLongDash(res.post || '');
      if (!clean) throw new Error('empty');
      setPostText(clean);
      usedTextsRef.current = [...usedTextsRef.current.slice(-5), clean];
      setGeneratedOnce(true);
      telegramService.haptic('success');
    } catch {
      const nextIdx = (templates.findIndex((t) => t.text === postText) + 1) % templates.length;
      const fallback = templates[Math.max(0, nextIdx)];
      setSelectedTpl(fallback.id);
      setPostText(fallback.text);
      setGeneratedOnce(true);
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenThreads = () => {
    telegramService.haptic('medium');
    const clean = (postText.trim() || templates[0].text).trim();
    telegramService.openLink(`https://www.threads.net/intent/post?text=${encodeURIComponent(clean)}`);
  };

  const handleCopyCommentLink = async () => {
    const tracked = withBridgeUtm(eventLink, { src: 'threads', post: 'host_publish_comment' });
    const ok = await copyText(`Подробности и запись на встречу в ГУЛЯЙ! 👇\n${tracked}`);
    if (!ok) {
      telegramService.haptic('error');
      toast.error('Не получилось скопировать ссылку');
      return;
    }
    telegramService.haptic('success');
    setCopiedComment(true);
    toast.success('Ссылка скопирована! Вставь её комментарием к посту в Threads');
    window.setTimeout(() => setCopiedComment(false), 2600);
  };

  const handleCopyErip = async () => {
    const ok = await copyText(ERIP.copy);
    if (!ok) {
      telegramService.haptic('error');
      toast.error('Не получилось скопировать счёт');
      return;
    }
    telegramService.haptic('success');
    setCopiedErip(true);
    toast.success('Счёт ЕРИП скопирован! Пополни его в приложении своего банка');
    window.setTimeout(() => setCopiedErip(false), 2600);
  };

  const rub = HOST_DONATE_TIERS[tier].rub;

  return (
    <BottomSheet
      title="Сходка опубликована"
      onClose={done}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={button + 'bg-zine-card text-zine-ink whitespace-nowrap'}
            onClick={() => {
              telegramService.haptic('light');
              open();
            }}
          >
            К сходке и чату
          </button>
          <button
            type="button"
            className={button + 'bg-zine-card text-zine-inkMuted whitespace-nowrap'}
            onClick={() => {
              telegramService.haptic('light');
              done();
            }}
          >
            Готово
          </button>
        </div>
      }
    >
      <div className="space-y-2.5">
        {/* ВЕРХНЯЯ ПОЛОВИНА: Рассказать в Threads с готовыми шаблонами, чтобы пришло больше людей */}
        <section className="rounded-zine bg-zine-card border border-zine-border p-3 space-y-2 text-sm2">
          <div className="space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-serif font-bold text-[16px] leading-tight text-zine-ink whitespace-nowrap">
                @ Позови в Threads
              </p>
              <span className="min-w-0 px-2 py-0.5 rounded-full bg-zine-sage/15 text-zine-sage text-xs font-bold truncate max-w-[145px]">
                {e.title}
              </span>
            </div>
            <p className="text-xs text-zine-inkMuted leading-snug">
              Пост приведёт ещё людей из города. Выбери шаблон:
            </p>
          </div>

          {/* Готовые шаблоны + ИИ-вариант */}
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Готовые шаблоны для Threads">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                disabled={generating}
                aria-pressed={selectedTpl === tpl.id}
                onClick={() => handlePickTemplate(tpl)}
                className={`min-h-[44px] px-1 rounded-zine-sm text-[11.5px] font-bold flex items-center justify-center text-center whitespace-nowrap leading-none active:scale-[0.98] transition-transform cursor-pointer ${
                  selectedTpl === tpl.id
                    ? 'bg-zine-ink text-zine-paper shadow-zine-sm'
                    : 'bg-zine-paper border border-zine-border text-zine-ink'
                }`}
              >
                {tpl.label}
              </button>
            ))}
            <button
              type="button"
              disabled={generating}
              aria-pressed={selectedTpl === 'ai'}
              onClick={handleGenerateAi}
              className={`min-h-[44px] px-1 rounded-zine-sm text-[11.5px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60 ${
                selectedTpl === 'ai'
                  ? 'bg-zine-ink text-zine-paper shadow-zine-sm'
                  : 'bg-zine-terracotta/12 text-zine-terracotta border border-zine-terracotta/30'
              }`}
            >
              {generatedOnce ? <RefreshCw size={12} className={generating ? 'animate-spin' : ''} /> : <Sparkles size={12} />}
              <span>Ещё</span>
            </button>
          </div>

          {/* Редактируемый готовый текст без ссылки в теле поста */}
          <div className="rounded-zine-sm bg-zine-paper border border-zine-border px-2.5 py-1.5">
            {generating ? (
              <div className="space-y-1.5 py-1 animate-pulse" role="status" aria-label="Подбираем живой текст">
                <div className="h-3 rounded-full bg-zine-border w-11/12" />
                <div className="h-3 rounded-full bg-zine-border w-full" />
                <div className="h-3 rounded-full bg-zine-border w-3/4" />
              </div>
            ) : (
              <textarea
                value={postText}
                onChange={(ev) => setPostText(ev.target.value)}
                rows={3}
                aria-label="Готовый текст поста для Threads"
                className="w-full bg-transparent text-xs text-zine-ink leading-snug resize-none focus:outline-none"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={generating || !postText.trim()}
              onClick={handleOpenThreads}
              className="w-full min-h-[44px] px-3 rounded-zine-sm bg-zine-ink text-zine-paper text-sm2 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
            >
              <AtSign size={17} />
              <span>Открыть Threads с текстом</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleCopyCommentLink}
                className={`min-h-[44px] px-2 rounded-zine-sm text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer ${
                  copiedComment
                    ? 'bg-zine-sage text-white'
                    : 'bg-zine-paper border border-zine-border text-zine-ink'
                }`}
              >
                {copiedComment ? <Check size={14} strokeWidth={3} /> : <Copy size={14} />}
                <span>{copiedComment ? 'Скопировано!' : 'Ссылка к посту'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  telegramService.shareEvent(e);
                }}
                className="min-h-[44px] px-2 rounded-zine-sm bg-zine-paper border border-zine-border text-xs font-bold text-zine-ink inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
              >
                <ImageDown size={14} />
                <span>Открытка</span>
              </button>
            </div>
          </div>
        </section>

        {/* НИЖНЯЯ ПОЛОВИНА (для платных / донатных сходок организатора): усиленная тёплая просьба о донате */}
        {isHostPaid ? (
          <section className="rounded-zine border-2 border-zine-terracotta/55 bg-zine-terracotta/10 p-3 space-y-2 text-sm2">
            <div className="flex items-start gap-2.5">
              <Pechka mood="happy" size={44} className="shrink-0 -my-1" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-serif font-bold text-[16px] leading-tight text-zine-ink">
                  💛 Поддержи ГУЛЯЙ!
                </p>
                <p className="text-xs text-zine-ink leading-snug">
                  {e.donation
                    ? 'Делаю ГУЛЯЙ! один каждый день и бесплатно зову людей. Поделись частью донатов со встречи на развитие проекта.'
                    : 'Делаю ГУЛЯЙ! один каждый день и бесплатно собираю встречи без комиссий. Поделись частью взносов на развитие проекта.'}
                </p>
                <p className="text-xs font-bold text-zine-terracotta">
                  Добровольно · 🤗 Миша Спасатель
                </p>
              </div>
            </div>

            {/* Выбор суммы доната прямо на экране */}
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Сумма поддержки ГУЛЯЙ!">
              {HOST_DONATE_TIERS.map((t, idx) => (
                <button
                  key={t.kind}
                  type="button"
                  aria-pressed={tier === idx}
                  onClick={() => {
                    telegramService.haptic('selection');
                    setTier(idx);
                  }}
                  className={`min-h-[50px] py-1 px-1 rounded-zine-sm border-2 flex flex-col items-center justify-center gap-0.5 active:scale-[0.98] transition-transform cursor-pointer ${
                    tier === idx
                      ? 'border-zine-terracotta bg-zine-cardElevated shadow-zine-sm'
                      : 'border-zine-border bg-zine-card'
                  }`}
                >
                  <span className="h-[22px] flex items-center">
                    <TierIcon kind={t.kind} />
                  </span>
                  <span className="text-[12px] font-extrabold text-zine-ink leading-none">{t.rub} р.</span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('medium');
                  telegramService.openLink(HOST_CARD_URL_BY_RUB[rub] || CARD_URL);
                }}
                className="w-full min-h-[46px] px-3 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold shadow-zine-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
              >
                <span>💳 Поддержать ГУЛЯЙ! · {rub} р.</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyErip}
                  className={`min-h-[44px] px-2 rounded-zine-sm text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer ${
                    copiedErip
                      ? 'bg-zine-sage text-white'
                      : 'bg-zine-cardElevated border border-zine-border text-zine-ink'
                  }`}
                >
                  {copiedErip ? <Check size={14} strokeWidth={3} /> : <span>{ERIP.emoji}</span>}
                  <span>{copiedErip ? 'ЕРИП скопирован' : 'Счёт ЕРИП'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    telegramService.openLink(CARD_URL);
                  }}
                  className="min-h-[44px] px-2 rounded-zine-sm bg-zine-cardElevated border border-zine-border text-xs font-bold text-zine-terracotta inline-flex items-center justify-center gap-1 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <span>Другая сумма</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setThanksOpen(true);
                }}
                className="w-full min-h-[44px] text-xs font-bold text-zine-inkMuted underline underline-offset-2 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
              >
                Печка накормлена · получить значок 🍩
              </button>
            </div>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              telegramService.shareToTelegram(
                withBridgeUtm(eventLink, { src: 'telegram', post: 'event_share' }),
                `Пойдём вместе? «${stripLongDash(e.title)}», ${whenLabel} 👋`
              );
            }}
            className="w-full min-h-[46px] px-3 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Send size={17} />
            <span>Отправить друзьям в Telegram</span>
          </button>
        )}
      </div>
    </BottomSheet>
  );
}

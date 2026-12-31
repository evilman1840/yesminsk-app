import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Camera, Check, Eye, EyeOff, Flame, KeyRound, Leaf, Sparkles, Sun, Ticket, TramFront, X } from 'lucide-react';
import { useMainButton, useBackButton } from '../../hooks/useTelegram';
import { telegramService } from '../../services/telegram';
import './PlusFittingRoom.css';

export type Material = 'cotton' | 'linen' | 'tram' | 'kraft';
type View = 'feed' | 'profile' | 'inbox';
const materials: Record<Material, string> = {
  cotton: 'Хлопок', linen: 'Лён', tram: 'Билет №6', kraft: 'Сургуч'
};
const views: Record<View, string> = { feed: 'В ленте', profile: 'В анкете', inbox: 'В «Хотят»' };
export type FittingChoice = { material: Material; badge: boolean };
type Props = {
  name: string;
  photo?: string;
  phrase?: string;
  tabs: Array<string | undefined>;
  caption: string;
  initial: FittingChoice;
  art?: Partial<Record<Material | 'seal', string>>;
  canWearSeal?: boolean;
  requested?: boolean;
  previewSeal?: boolean;
  onApply: (value: FittingChoice) => Promise<void>;
  onRequestSeal: () => Promise<void>;
  onTrack?: (action: 'fit_linen' | 'fit_tram' | 'fit_seal' | 'fit_compare' | 'fit_badge') => void;
  onChangePhoto?: () => void;
  onBack?: () => void;
  demo?: boolean;
};

function Swatch({ kind, art }: { kind: Material; art?: Props['art'] }) {
  if (kind === 'kraft' && art?.seal) return <img alt="" className="fit-seal-sample" src={art.seal} draggable={false}/>;
  return <span aria-hidden className={'fit-swatch fit-' + kind}>
    {kind === 'linen' ? <Leaf size={22} /> : kind === 'tram' ? <Ticket size={22} /> :
      kind === 'kraft' ? <Flame size={22} /> : <span className="fit-weave" />}
  </span>;
}

/** Same footprint as the current overlay. The caller supplies only publicly visible text. */
export function PlusPlaster({ kind, art, phrase }: {
  kind: Material; art?: Props['art']; phrase: string
}) {
  const [unavailable, setUnavailable] = useState('');
  const [missingSeal, setMissingSeal] = useState(false);
  const asset = art?.[kind] || (kind === 'cotton' ? '/anya-plaster/plaster-3d.webp' : '');
  const bg = asset !== unavailable ? asset : '';
  return <span className={'fit-base fit-' + kind + (bg ? ' fit-has-art' : '')}>
    {bg && <img key={bg} src={bg} alt="" draggable={false} onError={() => setUnavailable(bg)}/>}
    {!bg && kind === 'linen' && <Leaf className="fit-print" size={27} />}
    {!bg && kind === 'tram' && <TramFront className="fit-print" size={25} />}
    {kind === 'tram' && <b className="fit-number">№6</b>}
    {kind === 'kraft' && (art?.seal && !missingSeal ? <img className="fit-seal-img" src={art.seal} alt="" draggable={false} onError={() => setMissingSeal(true)} /> :
      <span className="fit-seal"><Flame strokeWidth={2.2} size={26} /></span>)}
    <span className="fit-phrase">{phrase}</span>
  </span>;
}

export function PlusFittingRoom({ name, photo, phrase, tabs, caption, initial, art, canWearSeal,
  requested, previewSeal, onApply, onRequestSeal, onTrack, onChangePhoto, onBack, demo }: Props) {
  const [view, setView] = useState<View>('feed');
  const [draft, setDraft] = useState<FittingChoice>({ material: previewSeal ? 'kraft' : initial.material === 'cotton' ? 'tram' : initial.material, badge: initial.badge });
  const [compare, setCompare] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const [loaded, setLoaded] = useState<{ src: string; state: 'ready' | 'error' }>();
  const photoState = loaded && loaded.src === photo ? loaded.state : 'loading';
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<number | null>(null);
  useEffect(() => { setTab(null); }, [view]);
  const shown = compare ? initial : draft;
  const kind = shown.material;
  const club = draft.material === 'kraft' && !canWearSeal;
  const same = initial.material === draft.material && (initial.badge === draft.badge || initial.material === 'cotton');
  const disabled = busy || compare || (draft.material !== 'cotton' && (!photo || photoState !== 'ready')) ||
    (club ? requested || (!demo && !consent) : same);
  const label = busy ? 'Секунду…' : compare ? 'Вернуться к примерке' : error ? 'Попробовать ещё раз' :
    club ? (requested ? 'Интерес сохранён' : 'Мне интересен клуб') :
    same ? 'Так выглядит твоя анкета' : draft.material === 'cotton' ? 'Вернуть обычную анкету' :
    demo ? 'Примерить в макете' : 'Применить';
  const reset = () => { setMessage(''); setError(false); setCompare(false); setTab(null); };
  const submit = async () => {
    if (compare) { setCompare(false); return; }
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true); setError(false);
    try {
      if (club) await onRequestSeal();
      else await onApply(draft.material === 'cotton' ? {...draft, badge: false} : draft);
      telegramService.haptic('success');
      setMessage(demo ? club ? 'Пробный выбор. Заявка никуда не ушла.' : 'Готово! Этот образ виден только в макете.' :
        club ? 'Спасибо! Сургуч остался в примерочной.' : 'Оформление сохранено');
    } catch {
      setError(true); setMessage('Не получилось. Попробуй ещё раз.');
      telegramService.haptic('error');
    } finally { lock.current = false; setBusy(false); }
  };
  useBackButton(tab !== null ? () => setTab(null) : compare ? () => setCompare(false) : onBack);
  const native = useMainButton({text: label, enabled: compare || !disabled, loading: busy, onClick: submit});
  const toggle = () => {
    if (!compare) onTrack?.('fit_compare');
    setCompare(v => !v); setTab(null); telegramService.haptic('selection');
  };
  const select = (material: Material) => {
    reset(); setConsent(false); setDraft({...draft, material});
    if (material !== 'cotton') onTrack?.(material === 'kraft' ? 'fit_seal' : material === 'tram' ? 'fit_tram' : 'fit_linen');
    telegramService.haptic('selection');
  };
  return <section className="fit-room" aria-label="Примерочная" data-club={club && !requested && !compare}>
    <div className="fit-styles" aria-label="Материал">
      {(Object.keys(materials) as Material[]).map(k =>
        <button type="button" disabled={busy} key={k} aria-pressed={!compare && draft.material === k}
          onClick={() => select(k)}>
          <Swatch kind={k} art={art}/><span>{materials[k]}</span>
          {initial.material === k && <span className="fit-checked" aria-label="Сохранено"><Check size={12}/></span>}
        </button>)}
    </div>
    <div className={'fit-frame fit-frame-' + kind + ' fit-view-' + view}>
      <div className="fit-photo">
        {photo && photoState !== 'error' && <img key={photo + reload} alt={'Предпросмотр • ' + name} src={photo}
          onError={() => setLoaded({src:photo, state:'error'})} onLoad={() => setLoaded({src:photo, state:'ready'})} />}
        {photo && photoState === 'loading' && <div className="fit-loading" aria-label="Загружаем фото" />}
        {!photo || photoState === 'error' ? <div className="fit-empty">
          <span>{photo ? 'Фото не загрузилось' : 'Сначала добавь фото в свою анкету'}</span>
          <button type="button" onClick={photo ? () => { setLoaded(undefined); setReload(r => r+1); } : onChangePhoto ?? onBack}>
            {photo ? 'Попробовать ещё раз' : onChangePhoto ? 'Выбрать фото' : 'Назад'}</button>
        </div> : null}
        {photo && photoState === 'ready' && <>
          {kind !== 'cotton' && shown.badge && <span className="fit-mark">{kind === 'kraft' ? 'У Печки' : 'ГУЛЯЙ+'}</span>}
          {onChangePhoto && <button type="button" className="fit-camera" onClick={onChangePhoto} aria-label="Сменить фото"><Camera size={19}/></button>}
          {(phrase || kind !== 'cotton') && <div className="fit-overlay">
            {phrase && view !== 'profile' && tabs.some(Boolean) && <div className="fit-tabs">{[Sparkles, Sun, KeyRound].map((Icon,i) => tabs[i] && <button key={i} type="button"
              data-tab={i}
              aria-label={['Мой вайб', 'Я без маски', 'Ключ ко мне'][i]} aria-expanded={tab === i}
              onClick={() => setTab(tab === i ? null : i)}><Icon aria-hidden size={18} style={{marginTop: 4}}/></button>)}</div>}
            <PlusPlaster key={kind} kind={kind} art={art} phrase={phrase || name}/>
          </div>}
          {tab !== null && <button type="button" className="fit-postit" onClick={() => setTab(null)}>
            <X size={16}/>{tabs[tab]}</button>}
        </>}
      </div>
      <div className="fit-caption">
        <div><strong>{name}</strong><small>{view === 'inbox' ? 'Передаёт привет' : caption}</small></div>
        <button type="button" className="fit-compare" aria-pressed={compare} disabled={busy} onClick={toggle}>
          <ArrowLeftRight size={16}/>{compare ? 'К примерке' : 'Сравнить'}
        </button>
      </div>
      {view === 'profile' && tabs.some(Boolean) && <div className="fit-details">{tabs.find(Boolean)}</div>}
    </div>
    <div className="fit-views" aria-label="Где посмотреть">
      {(Object.keys(views) as View[]).map(k => <button type="button" key={k} aria-pressed={view === k}
        onClick={() => { setView(k); telegramService.haptic('selection'); }}>{views[k]}</button>)}
    </div>
    <div className="fit-info">
      <div><strong>{kind === 'kraft' ? 'Сургуч Хранителя' : kind === 'tram' ? 'Билет трамвая №6' :
        kind === 'linen' ? 'Шалфейный лён' : 'Хлопок'}</strong>
        <small>{kind === 'kraft' ? (canWearSeal ? 'Клуб «У Печки»' : 'Только примерка') :
          kind === 'cotton' ? 'Обычная анкета' : 'ГУЛЯЙ+'}</small></div>
      {kind !== 'cotton' && !compare && <button type="button" className="fit-badge" disabled={busy}
        aria-pressed={draft.badge} onClick={() => { reset(); setDraft({...draft,badge:!draft.badge}); onTrack?.('fit_badge'); telegramService.haptic('selection'); }}>
        {draft.badge ? <Eye size={16}/> : <EyeOff size={16}/>}{draft.badge ? 'Скрыть знак' : 'Показать знак'}</button>}
    </div>
    {!demo && club && !compare && !requested && <div className="fit-club">
      <strong>Закрытый чат «У Печки ГУЛЯЙ!»</strong>
      <label className="fit-consent">
        <input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />
        <span>Миша может прислать одно приглашение в тест клуба. Без оплаты и подписки.</span>
      </label>
    </div>}
    {!native && <button type="button" className="fit-primary" disabled={disabled && !compare} onClick={submit}>{label}</button>}
    <div className="fit-message" role="status">{compare ? 'Так тебя видят сейчас' : error || message ? message :
      demo ? 'Примерка только здесь. Анкета в ГУЛЯЙ! не изменится.' : club ? '' :
        'Оформление увидят только участники теста.'}</div>
  </section>;
}

import React, { useRef, useState } from 'react';
import { ArrowLeftRight, Check, Eye, EyeOff, Flame, Leaf, Ticket, TramFront } from 'lucide-react';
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
  renderPreview: (view: View, choice: FittingChoice) => React.ReactNode;
  initial: FittingChoice;
  art?: Partial<Record<Material | 'seal', string>>;
  canWearSeal?: boolean;
  requested?: boolean;
  previewSeal?: boolean;
  onApply: (value: FittingChoice) => Promise<void>;
  onRequestSeal: () => Promise<void>;
  onTrack?: (action: 'fit_linen' | 'fit_tram' | 'fit_seal' | 'fit_compare' | 'fit_badge') => void;
  onBack?: () => void;
  demo?: boolean;
  previewOnly?: boolean;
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

export function PlusFittingRoom({ name, photo, renderPreview, initial, art, canWearSeal,
  requested, previewSeal, onApply, onRequestSeal, onTrack, onBack, demo, previewOnly }: Props) {
  const [view, setView] = useState<View>('feed');
  const [draft, setDraft] = useState<FittingChoice>({
    material: previewSeal ? 'kraft' : initial.material === 'cotton' ? 'tram' : initial.material,
    badge: Boolean(previewSeal || initial.material === 'cotton' || initial.badge)
  });
  const [compare, setCompare] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const preview = useRef<HTMLDivElement>(null);
  const revealPreview = () => {
    requestAnimationFrame(() => {
      const frame = preview.current;
      if (!frame) return;
      frame.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    });
  };
  const [loaded, setLoaded] = useState<{ src: string; state: 'ready' | 'error' }>();
  const photoState = loaded && loaded.src === photo ? loaded.state : 'loading';
  const [reload, setReload] = useState(0);
  const shown = compare ? initial : draft;
  const kind = shown.material;
  const club = draft.material === 'kraft' && !canWearSeal;
  const same = initial.material === draft.material && (initial.badge === draft.badge || initial.material === 'cotton');
  const disabled = busy || compare || (draft.material !== 'cotton' && (!photo || photoState !== 'ready')) ||
    (club ? requested || (!demo && !consent) : same);
  const label = busy ? 'Секунду…' : compare ? 'Вернуться к примерке' : error ? 'Попробовать ещё раз' :
    club ? (requested ? 'Интерес сохранён' : 'Мне интересен клуб') :
    same ? 'Так выглядит твоя анкета' : draft.material === 'cotton' ? 'Вернуть обычную анкету' :
    demo ? 'Примерить в макете' : draft.badge ? 'Применить со знаком' : 'Применить';
  const reset = () => { setMessage(''); setError(false); setCompare(false); };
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
  useBackButton(compare ? () => setCompare(false) : onBack);
  const native = useMainButton({text: label, enabled: compare || !disabled, loading: busy, onClick: submit});
  const toggle = () => {
    if (!compare) onTrack?.('fit_compare');
    setCompare(v => !v); revealPreview(); telegramService.haptic('selection');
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
    <div className="fit-views" aria-label="Где посмотреть">
      {(Object.keys(views) as View[]).map(k => <button type="button" key={k} aria-pressed={view === k}
        onClick={() => { setView(k); revealPreview(); telegramService.haptic('selection'); }}>{views[k]}</button>)}
    </div>
    <div ref={preview} className={'fit-frame fit-frame-' + kind + ' fit-view-' + view}>
      {photo && photoState === 'loading' && <img key={reload} className="fit-preload" alt="" src={photo}
        onError={() => setLoaded({src:photo, state:'error'})} onLoad={() => setLoaded({src:photo, state:'ready'})} />}
      {photo && photoState === 'loading' && <div className="fit-loading" role="status" aria-label="Загружаем фото" />}
      {!photo || photoState === 'error' ? <div className="fit-empty">
        <span>{photo ? 'Фото не загрузилось' : 'Сначала добавь фото в свою анкету'}</span>
        <button type="button" onClick={photo ? () => { setLoaded(undefined); setReload(r => r+1); } : onBack}>
          {photo ? 'Попробовать ещё раз' : 'Назад'}</button>
      </div> : null}
      {photo && photoState === 'ready' && <div className="fit-live" role="img"
        aria-label={'Предпросмотр • ' + name + ' • ' + views[view] + ' • ' + materials[kind]}>
        {renderPreview(view, shown)}
      </div>}
    </div>
    <div className="fit-tools">
      <button type="button" className="fit-compare" aria-pressed={compare} disabled={busy} onClick={toggle}>
        <ArrowLeftRight size={16}/>{compare ? 'К примерке' : 'Сравнить'}
      </button>
      {kind !== 'cotton' && !compare && <button type="button" className="fit-badge" disabled={busy}
        aria-pressed={draft.badge} onClick={() => { reset(); setDraft({...draft,badge:!draft.badge}); revealPreview(); onTrack?.('fit_badge'); telegramService.haptic('selection'); }}>
        {draft.badge ? <Eye size={16}/> : <EyeOff size={16}/>}{draft.badge ? 'Скрыть знак' : 'Показать знак'}</button>}
    </div>
    <div className="fit-info">
      <div><strong>{kind === 'kraft' ? 'Сургуч Хранителя' : kind === 'tram' ? 'Билет трамвая №6' :
        kind === 'linen' ? 'Шалфейный лён' : 'Хлопок'}</strong>
        <small>{kind === 'kraft' ? (canWearSeal ? 'Клуб «У Печки»' : 'Только примерка') :
          kind === 'cotton' ? 'Обычная анкета' : 'ГУЛЯЙ+'}</small></div>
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
      demo || previewOnly ? 'Примерка и заявки останутся здесь. Твоя анкета не изменится.' : club ? '' :
        'Оформление увидят только участники теста.'}</div>
  </section>;
}

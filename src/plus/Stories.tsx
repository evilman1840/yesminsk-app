import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useBackButton, useMainButton } from '../hooks/useTelegram';
import { telegramService } from '../services/telegram';
import type { UserProfile } from '../types';
import { isOwnPhoto } from '../utils/thumb';
import { usePlus, usePlusTracking } from './context';
import { PlusPlaster } from '../components/plaster/PlusFittingRoom';
import { PLUS_ART, visiblePlaster } from './Look';
import './Stories.css';

type Props = {
  user: UserProfile;
  onClose: () => void;
  onNavigate: (target: 'fit' | 'anya' | 'company' | 'visibility' | 'boost') => void;
};

const slides = [
  { section: '🤗 Миша Спасатель', title: 'Тебе подарок!',
    text: 'Я дарю тебе ГУЛЯЙ+ на 7 дней. Попробуй все платные возможности бесплатно, без подписки и списаний. Начни с примерки!',
    action: 'В примерочную', target: 'fit', event: 'story_style', art: '01-style' },
  { section: 'Подборка Ани', title: 'С кем сыграть партию?',
    text: 'В ленте легко пропустить пару слов про любимую игру. Я поищу, кто разделяет твои интересы, и подскажу, с чего начать разговор.',
    action: 'К подборке Ани', target: 'anya', event: 'story_anya', art: '02-anya' },
  { section: 'Сходки', title: 'За столом есть место?',
    text: 'Отметь, когда тебе удобно сыграть в настолки. Если рядом будет игра со свободным местом, покажу её в «Сходках».',
    action: 'Собрать компанию', target: 'company', event: 'story_company', art: '03-time' },
  { section: 'Инкогнито', title: 'Знакомься в своём темпе',
    text: 'Скрой анкету в ленте, поиске и на карте. В чатах и на сходках тебя видно. Кто получал твой привет, сможет открыть анкету.',
    action: 'Как работает инкогнито', target: 'visibility', event: 'story_4', art: '04-incognito' },
  { section: 'Выше в ленте', title: 'Пусть тебя заметят раньше',
    text: 'Есть время пообщаться? Раз в неделю я могу показать тебя выше в ленте на срок до двух часов. Только тем участникам теста, кому ты подходишь.',
    action: 'Как стать заметнее', target: 'boost', event: 'story_boost', art: '05-boost' },
] as const;

export function PlusStories(props: Props) {
  const {enabled} = usePlus();
  return enabled ? <Stories {...props} /> : null;
}

function Stories({ user, onClose, onNavigate }: Props) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<number[]>([]);
  const artFailed = failed.includes(index);
  const [photoFailed, setPhotoFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const last = useRef<number | null>(null);
  const start = useRef<{x: number; y: number} | null>(null);
  const swiped = useRef(false);
  const photo = isOwnPhoto(user.avatarUrl) && !photoFailed;
  const { level, expiresAt, owner, preview } = usePlus();
  const trackPlus = usePlusTracking();
  const clubGift = level === 'club' && !owner;
  const until = expiresAt && new Date(expiresAt).toLocaleString('ru-RU', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Minsk'
  });
  // The 50% rollout is only a rehearsal for the owner. Real grants are still manual.
  const welcome = preview
    ? 'Сегодня я подарил ГУЛЯЙ+ на 7 дней только 50% участников. Ты в их числе! Попробуй всё бесплатно, без подписки и списаний.'
    : clubGift ? 'Я дарю тебе 7 дней в клубе «У Печки». Попробуй весь ГУЛЯЙ+ и примерь сургуч Хранителя. Без подписки и списаний.'
    : photo ? slides[0].text : 'Я дарю тебе ГУЛЯЙ+ на 7 дней. Без подписки и списаний. Добавь фото, чтобы примерить новый пластырь.';
  const slide = slides[index];
  const phrase = visiblePlaster(user)?.plasterPhrase || user.firstName;
  const go = (step: number) => {
    const next = index + step;
    if (next < 0 || next >= slides.length) return;
    telegramService.haptic('selection');
    setIndex(next);
  };
  const act = () => {
    telegramService.haptic('light');
    trackPlus('story_action');
    onNavigate(slide.target);
  };
  useBackButton(onClose);
  const native = useMainButton({text: slide.action, onClick: act});
  useEffect(() => {
    if (last.current === index) return;
    if (last.current === null) trackPlus('story_open');
    last.current = index;
    trackPlus(slide.event);
  }, [index, slide, trackPlus]);
  useEffect(() => {
    const node = dialog.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (node.showModal) node.showModal();
    else node.setAttribute('open', '');
    return () => { node.close?.(); document.body.style.overflow = old; };
  }, []);

  return <dialog ref={dialog} className="plus-stories" aria-label="Сторис ГУЛЯЙ+"
    onCancel={e => { e.preventDefault(); onClose(); }}
    onKeyDown={e => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="plus-story" style={{ '--story-offset': (-100 * index) + '%' } as React.CSSProperties}
      onTouchStart={e => {
        swiped.current = false;
        const t = e.touches[0];
        start.current = e.touches.length === 1 ? {x:t.clientX, y:t.clientY} : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={e => {
        const origin = start.current;
        start.current = null;
        if (!origin || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - origin.x;
        const dy = e.changedTouches[0].clientY - origin.y;
        if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        swiped.current = true;
        go(dx < 0 ? 1 : -1);
      }}
      onClickCapture={e => {
        if (swiped.current && e.detail) e.stopPropagation();
        swiped.current = false;
      }}
      onPointerDown={() => { swiped.current = false; }}>
      <div className="plus-story-top">
        <div className="plus-story-bars" aria-hidden="true">
          {slides.map((s, i) => <i key={s.art} className={index >= i ? 'read' : ''}/>)}
        </div>
        <div><strong>ГУЛЯЙ<span>+</span></strong>
          <small>{owner ? 'Предпросмотр' : until ? 'До ' + until : 'Закрытый тест'}</small>
          <button type="button" aria-label="Закрыть" onClick={onClose}><X size={21}/></button>
        </div>
      </div>
      <div className="plus-story-stage">
        <div className="plus-story-track" aria-hidden="true">
          {slides.map((s, i) => <div key={s.art} className="plus-story-art">
            {!failed.includes(i) && <img alt="" draggable={false} src={'/plus/story-' + s.art + '.webp'}
              onError={() => setFailed(list => [...list, i])} />}
            {i === 0 && <div className="plus-story-photo">
              {photo ? <img alt="" src={user.avatarUrl} draggable={false} onError={() => setPhotoFailed(true)} /> :
                <span>Здесь будет твоё фото</span>}
              <PlusPlaster kind="tram" art={PLUS_ART} phrase={phrase} />
            </div>}
          </div>)}
        </div>
        <div className="plus-story-tap">
          <button type="button" aria-label="Предыдущая сторис" disabled={!index} onClick={() => go(-1)}><ChevronLeft/></button>
          {artFailed && <button type="button" className="plus-story-retry" onClick={() => setFailed(list => list.filter(i => i !== index))}>Загрузить картинку ещё раз</button>}
          <button type="button" aria-label="Следующая сторис" disabled={index === slides.length - 1} onClick={() => go(1)}><ChevronRight/></button>
        </div>
      </div>
      <div className="plus-story-bottom">
        <div className="plus-story-clip" aria-live="polite" aria-atomic="true">
          <div className="plus-story-track">
            {slides.map((s, i) => <div key={s.art} aria-hidden={i !== index} className="plus-story-copy">
              <div className="plus-story-count">{i > 0 && <img src="/anya-plaster/anya-avatar.webp" alt="Аня" />}
                {s.section}<span>{i + 1} из {slides.length}</span>
              </div>
              <h2>{s.title}</h2>
              <p>{i === 0 ? welcome : s.text}</p>
            </div>)}
          </div>
        </div>
        {!native && <button type="button" onClick={act}>{slide.action}<ArrowRight size={18}/></button>}
      </div>
    </div>
  </dialog>;
}

export function useCardShine(rootRef: React.RefObject<HTMLElement>, active: boolean) {
  useEffect(() => {
    const root = rootRef.current;
    if (!active || !root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame: HTMLElement | null = null;
    let raf = 0;
    const reset = () => {
      cancelAnimationFrame(raf);
      if (!frame) return;
      frame.removeAttribute('data-shine');
      for (const prop of ['--tilt-x', '--tilt-y', '--shine-x', '--shine-y']) frame.style.removeProperty(prop);
      frame = null;
    };
    const move = (e: PointerEvent) => {
      if (!e.isPrimary || reduced.matches) return;
      const card = (e.target as Element).closest<HTMLElement>('.fit-frame');
      if (card !== frame) reset();
      if (!card) return;
      frame = card;
      const {clientX, clientY} = e;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect();
        const x = (clientX - box.left) / box.width;
        const y = (clientY - box.top) / box.height;
        if (!box.width || !box.height || x < 0 || x > 1 || y < 0 || y > 1) return reset();
        card.setAttribute('data-shine', '');
        card.style.setProperty('--tilt-x', (0.5 - y) * 11 + 'deg');
        card.style.setProperty('--tilt-y', (x - 0.5) * 14 + 'deg');
        card.style.setProperty('--shine-x', x * 100 + '%');
        card.style.setProperty('--shine-y', y * 100 + '%');
      });
    };
    const out = (e: PointerEvent) => {
      if (frame && !frame.contains(e.relatedTarget as Node | null)) reset();
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerdown', move);
    root.addEventListener('pointerout', out);
    root.addEventListener('pointercancel', reset);
    window.addEventListener('pointerup', reset);
    window.addEventListener('blur', reset);
    reduced.addEventListener?.('change', reset);
    return () => {
      reset();
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerdown', move);
      root.removeEventListener('pointerout', out);
      root.removeEventListener('pointercancel', reset);
      window.removeEventListener('pointerup', reset);
      window.removeEventListener('blur', reset);
      reduced.removeEventListener?.('change', reset);
    };
  }, [rootRef, active]);
}

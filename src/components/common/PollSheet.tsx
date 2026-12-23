import React, { useEffect, useRef, useState } from 'react';
import { AtSign, Check, ChevronRight, ImageDown, Loader2, Pencil } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { api } from '../../services/api';
import { telegramService, withBridgeUtm } from '../../services/telegram';
import { PollData, POLL_CUSTOM } from '../../types';
import { POLL_TEXTS as T } from '../../texts/poll';
import { PARTNERS, type Partner } from '../partners/partners';

const CUSTOM_MAX = 200;
const PARTNER_REFERENCE = /\[\[partner_([a-z0-9]+)\]\]/g;
const KIND_NOTE_REFERENCE = /\[\[kind_note\]\]/gi;
const KIND_NOTE_IMAGE = '/kind-note-2026.jpg';

export const isKindNotePoll = (poll: Pick<PollData, 'note'>) => Boolean(poll.note && /\[\[kind_note\]\]/i.test(poll.note));

// Строка в шапке после голоса: «🗳 Отдам даром · 54%»; ничья - «🗳 Пока поровну»
export const pollLeaderText = (poll: PollData) => {
  if (!poll.results?.length) return null;
  const top = Math.max(...poll.results.map((r) => r.percent));
  const leaders = poll.results.filter((r) => r.percent === top);
  if (leaders.length > 1 || top === 0) return T.leaderTie;
  if (leaders[0].key === POLL_CUSTOM) return T.leader(isKindNotePoll(poll) ? T.kindNoteOwn : T.leaderIdeas, Math.round(top));
  const o = poll.options.find((x) => x.key === leaders[0].key);
  if (!o) return null;
  const short = o.short || o.label.split(/\s+/)[0];
  return T.leader(short.charAt(0).toUpperCase() + short.slice(1), Math.round(top));
};

/**
 * Опрос автора: можно отметить несколько вариантов и отправить, «Свой вариант» раскрывает поле.
 * После голоса - итоги полосками (доля проголосовавших за каждый) и мягкий призыв к донату
 */
export const PollSheet: React.FC<{
  poll: PollData;
  onClose: () => void;
  onVoted: (poll: PollData) => void;
  onDonate: () => void;
  onAction?: (tab: string) => void;
  onOpenPartner: (partner: Partner) => void;
}> = ({ poll, onClose, onVoted, onDonate, onAction, onOpenPartner }) => {
  const [isRevoting, setIsRevoting] = useState(false);
  const [picked, setPicked] = useState<string[]>(poll.myVote?.options || []);
  const [custom, setCustom] = useState(poll.myVote?.custom || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [photoState, setPhotoState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const isCustomOpen = picked.includes(POLL_CUSTOM);
  const isKindNote = isKindNotePoll(poll);
  const showResults = Boolean(poll.myVote && poll.results) && !isRevoting;

  useEffect(() => {
    if (showResults) {
      resultsTopRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [showResults]);

  // Команда /poll передаёт ссылки и метки в пояснении, например [[partner_remarka]] или [[kind_note]].
  const rawNote = poll.note || '';
  const note = rawNote.replace(PARTNER_REFERENCE, '').replace(KIND_NOTE_REFERENCE, '').trim();
  const partnerIds = new Set(Array.from(rawNote.matchAll(PARTNER_REFERENCE), (match) => match[1]));
  const partners = Array.from(partnerIds).flatMap((id) => PARTNERS.filter((partner) => partner.id === id));
  const partnerLinks = partners.length > 0 && (
    <div className="mt-3 space-y-2">
      {partners.map((partner) => (
        <a
          key={partner.id}
          href={telegramService.partnerLink(partner.id)}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            telegramService.haptic('light');
            onOpenPartner(partner);
          }}
          className="flex min-h-[48px] items-center gap-3 rounded-zine-sm bg-zine-card px-3 py-2 text-zine-ink active:scale-[0.98] transition-transform"
        >
          <span className="flex-1 min-w-0">
            <span className="block text-body font-bold">{partner.name}</span>
            <span className="block text-sm2 text-zine-inkMuted">{partner.discount.value} {partner.discount.what}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-zine-terracotta" aria-hidden="true" />
        </a>
      ))}
    </div>
  );

  const toggle = (key: string) => {
    telegramService.haptic('selection');
    setError(null);
    setPicked((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const vote = async () => {
    if (busy) return;
    if (!picked.length) return setError(T.pickFirst);
    if (isCustomOpen && !custom.trim()) return setError(isKindNote ? 'Напиши свою добрую записку' : 'Напиши свой вариант');
    setError(null);
    setBusy(true);
    try {
      const next = await api.votePoll(poll.id, picked, isCustomOpen ? custom.trim() : undefined);
      telegramService.haptic('success');
      setIsRevoting(false);
      onVoted(next);
    } catch (err: any) {
      setError(err?.message || 'Не получилось сохранить голос, попробуй ещё раз');
    } finally {
      setBusy(false);
    }
  };

  const handleShareToThreads = () => {
    telegramService.haptic('medium');
    const me = telegramService.getUser();
    const savedCityId = typeof localStorage !== 'undefined' ? localStorage.getItem('yesminsk_city_id') || 'minsk' : 'minsk';
    const cleanSlug = /^[a-z0-9_]+$/i.test(savedCityId) ? savedCityId.toLowerCase() : '';
    const baseLink = me?.id
      ? `https://gulyai.app/i/${me.id}${cleanSlug ? `_${cleanSlug}` : ''}`
      : 'https://t.me/yesminsk_app_bot/start';
    const trackedLink = withBridgeUtm(baseLink, { src: 'threads', post: 'kind_note_2026' });
    const postText = T.kindNoteThreadsPost(trackedLink);
    telegramService.openLink(`https://www.threads.net/intent/post?text=${encodeURIComponent(postText)}`);
  };

  const handleSendPhotoToBot = async () => {
    if (photoState === 'sending') return;
    setPhotoState('sending');
    setPhotoError(null);
    telegramService.haptic('medium');
    try {
      const res = await fetch(KIND_NOTE_IMAGE);
      if (!res.ok) throw new Error('Не получилось загрузить картинку');
      const blob = await res.blob();
      const imageDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read_failed')));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(blob);
      });
      await api.sendPostcardToBot({
        imageDataUrl,
        cityName: 'Тайная почта добра'
      });
      telegramService.haptic('success');
      setPhotoState('sent');
    } catch (err: any) {
      telegramService.haptic('error');
      setPhotoState('idle');
      setPhotoError(err?.message || 'Не получилось прислать фото в бота, попробуй ещё раз');
    }
  };

  const labelOf = (key: string) =>
    key === POLL_CUSTOM
      ? { emoji: '✏️', label: isKindNote ? T.kindNoteOwn : T.ownIdeas }
      : poll.options.find((o) => o.key === key) || { emoji: '', label: key };

  if (showResults) {
    const mine = poll.myVote!.options;
    return (
      <BottomSheet
        title={T.title}
        onClose={onClose}
        footer={
          <div className="space-y-2">
            {poll.action && onAction ? (
              // Опрос с призывом: главная кнопка - само действие (например, сыграть партию)
              <button
                onClick={() => {
                  telegramService.haptic('medium');
                  onAction(poll.action!.tab);
                }}
                className="w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                {poll.action.text}
              </button>
            ) : (
              <button
                onClick={() => {
                  telegramService.haptic('medium');
                  onDonate();
                }}
                className="w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <span className="heartbeat block">❤️</span>
                {T.donate}
              </button>
            )}
            <button onClick={onClose} className="w-full h-11 rounded-zine-sm bg-zine-card text-zine-ink text-sm2 font-bold cursor-pointer active:scale-[0.98] transition-transform">
              {T.done}
            </button>
          </div>
        }
      >
        <div ref={resultsTopRef} className="flex items-center justify-between gap-3">
          <p className="text-lead font-bold text-zine-ink">{isKindNote ? T.kindNoteThanks : T.thanks}</p>
          <span className="shrink-0 h-6 px-2.5 rounded-full bg-zine-sage/15 text-zine-sage text-cap font-bold leading-6">{T.counted}</span>
        </div>
        <p className="mt-1 text-sm2 text-zine-inkMuted">{poll.question}</p>
        {partnerLinks}

        {isKindNote && (
          <div className="mt-3.5 rounded-zine-sm bg-zine-card border border-zine-border overflow-hidden">
            <div className="relative w-full aspect-[4/3] bg-zine-border/40 overflow-hidden">
              {!imgLoaded && <div className="absolute inset-0 animate-pulse bg-zine-border/60" aria-hidden="true" />}
              <img
                src={KIND_NOTE_IMAGE}
                alt="Тёплое письмо «ТЕБЕ..» с печатью крыла, горячий чай и мандарины у зимнего окна"
                onLoad={() => setImgLoaded(true)}
                className={`w-full h-full object-cover block transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
              />
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm2 text-zine-ink leading-relaxed">{T.kindNoteCardText}</p>
              <button
                type="button"
                onClick={handleShareToThreads}
                className="w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-ink text-zine-paper text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <AtSign size={19} />
                <span>{T.kindNoteThreadsBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleSendPhotoToBot}
                disabled={photoState === 'sending'}
                className={`w-full min-h-[44px] px-3 rounded-zine-sm text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60 ${
                  photoState === 'sent'
                    ? 'bg-zine-sage text-white'
                    : 'bg-zine-paper border border-zine-border text-zine-ink'
                }`}
              >
                {photoState === 'sent' ? <Check size={16} strokeWidth={3} /> : <ImageDown size={16} />}
                <span>
                  {photoState === 'sending'
                    ? T.kindNoteSendingPhoto
                    : photoState === 'sent'
                      ? T.kindNoteSentPhoto
                      : T.kindNoteSendPhotoBtn}
                </span>
              </button>
              {photoState === 'sent' && (
                <div className="p-3 rounded-zine-sm bg-zine-sage/12 border border-zine-sage/30 text-xs text-zine-ink leading-snug">
                  {T.kindNoteSentPhotoHint}
                </div>
              )}
              {photoError && (
                <div role="alert" className="p-3 rounded-zine-sm bg-zine-danger/10 border border-zine-danger/25 text-xs text-zine-ink leading-snug">
                  {photoError}
                </div>
              )}
            </div>
          </div>
        )}

        {mine.includes(POLL_CUSTOM) && poll.myVote!.custom && (
          <p className="mt-3.5 p-3 rounded-zine-sm bg-zine-card text-sm2 text-zine-ink">
            {isKindNote ? T.kindNoteMine(poll.myVote!.custom) : T.myIdea(poll.myVote!.custom)}
          </p>
        )}

        {isKindNote && (
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-zine-inkMuted">{T.kindNoteResultsTitle}</p>
        )}

        <div className={`${isKindNote ? 'mt-2.5' : 'mt-4'} space-y-3.5`}>
          {poll.results!.map(({ key, percent }) => {
            const o = labelOf(key);
            const isMine = mine.includes(key);
            return (
              <div key={key}>
                <div className="flex items-baseline justify-between gap-3 text-sm2">
                  <span className="min-w-0 text-zine-ink">
                    {o.emoji && <span className="mr-1.5">{o.emoji}</span>}
                    {o.label}
                    {isMine && <span className="font-bold text-zine-terracotta"> · {T.mine}</span>}
                  </span>
                  <span className={`shrink-0 tabular-nums ${isMine ? 'font-bold text-zine-ink' : 'text-zine-inkMuted'}`}>{percent}%</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-zine-card overflow-hidden">
                  <div className={`h-full rounded-full bg-zine-terracotta ${isMine ? '' : 'opacity-40'}`} style={{ width: `${percent}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-cap text-zine-inkMuted">{T.votes(poll.total)}</p>
          <button
            onClick={() => {
              telegramService.haptic('selection');
              setPicked(mine);
              setIsRevoting(true);
            }}
            className="min-h-[44px] px-1 text-sm2 font-semibold text-zine-inkMuted underline underline-offset-2 cursor-pointer"
          >
            {T.revote}
          </button>
        </div>

        {!poll.action && !isKindNote && <div className="mt-2 p-3.5 rounded-zine-sm bg-zine-card text-sm2 text-zine-ink">{T.donateNote}</div>}
      </BottomSheet>
    );
  }

  const optionClass = (selected: boolean) =>
    `w-full p-3 rounded-zine-sm border-2 flex items-center gap-3 text-left transition-colors cursor-pointer active:scale-[0.99] ${
      selected ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-cardElevated'
    }`;
  const icon = (content: React.ReactNode) => (
    <span className="shrink-0 w-10 h-10 rounded-[12px] bg-zine-card flex items-center justify-center text-[20px] leading-none">{content}</span>
  );
  const check = (selected: boolean) => (
    <span
      aria-hidden
      className={`shrink-0 w-6 h-6 rounded-[8px] border-2 flex items-center justify-center ${
        selected ? 'bg-zine-terracotta border-zine-terracotta text-white' : 'border-zine-border bg-zine-cardElevated'
      }`}
    >
      {selected && <Check size={16} strokeWidth={3} />}
    </span>
  );

  return (
    <BottomSheet
      title={T.title}
      onClose={onClose}
      footer={
        <button
          onClick={vote}
          disabled={busy}
          className={`w-full h-12 rounded-zine-sm text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform ${
            picked.length ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-inkMuted'
          }`}
        >
          {busy && <Loader2 size={18} className="animate-spin" />}
          {T.send(picked.length)}
        </button>
      }
    >
      <p className="text-lead font-bold text-zine-ink">{poll.question}</p>
      {note && <p className="mt-1.5 text-sm2 text-zine-inkMuted">{note}</p>}
      {partnerLinks}
      <p className="mt-2 text-cap text-zine-inkMuted">{T.pickHint}</p>

      <div className="mt-3 space-y-2">
        {poll.options.map((o) => {
          const selected = picked.includes(o.key);
          return (
            <button key={o.key} role="checkbox" aria-checked={selected} onClick={() => toggle(o.key)} className={optionClass(selected)}>
              {icon(o.emoji || '•')}
              <span className="flex-1 min-w-0 text-body font-semibold text-zine-ink">{o.label}</span>
              {check(selected)}
            </button>
          );
        })}

        {poll.allowCustom && (
          <div className={`${optionClass(isCustomOpen)} flex-col !items-stretch`}>
            <button type="button" role="checkbox" aria-checked={isCustomOpen} onClick={() => toggle(POLL_CUSTOM)} className="min-h-[44px] flex items-center gap-3 text-left cursor-pointer">
              {icon(<Pencil size={18} className="text-zine-ink" />)}
              <span className="flex-1 min-w-0 text-body font-semibold text-zine-ink">{isKindNote ? T.kindNoteCustom : T.custom}</span>
              {check(isCustomOpen)}
            </button>
            {isCustomOpen && (
              <>
                <textarea
                  value={custom}
                  onChange={(e) => {
                    setCustom(e.target.value.slice(0, CUSTOM_MAX));
                    setError(null);
                  }}
                  placeholder={isKindNote ? T.kindNotePlaceholder : T.customPlaceholder}
                  rows={3}
                  autoFocus
                  className="field mt-3 resize-none"
                />
                <div className="mt-1 text-right text-cap text-zine-inkMuted tabular-nums">
                  {custom.length}/{CUSTOM_MAX}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {error && <p className="mt-3 text-sm2 text-zine-danger">{error}</p>}
      <p className="mt-4 text-center text-cap text-zine-inkMuted">{T.votes(poll.total)}</p>
    </BottomSheet>
  );
};

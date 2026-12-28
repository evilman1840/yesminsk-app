import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCheck, Clock, Flag, Loader2, Reply, Send, Shield, UserX, X } from 'lucide-react';
import type { AnyaVibeChoice, DirectChatData, DirectChatMessage, DirectChatsSummary, DirectChatThreadSummary, MeetupChatReaction, UserProfile } from '../../types';
import { CASUAL_PACE_INFO } from '../../types';
import { api } from '../../services/api';
import { askBotAccess } from '../../services/botAccess';
import { telegramService } from '../../services/telegram';
import { useOpenUser } from '../../context/openUser';
import { thumb } from '../../utils/thumb';
import { BottomSheet } from '../ui/BottomSheet';
import { ReportSheet } from './ReportSheet';
import { ChatDonateEnvelope, ChatDonateSheet } from './ChatDonatePrompt';
import { canShowChatDonate, getChatDonateVariant } from '../../utils/chatDonate';
import { markCoinSeen } from './ConnectSheets';
import { AnyaChatCard } from './AnyaChatCard';

export interface DirectChatSheetProps {
  peerId: number;
  peerName?: string;
  peerAvatarUrl?: string;
  myAvatarUrl?: string;
  onClose: () => void;
  onRead?: (peerId: number) => void;
  onMessageSent?: (peerId: number, text: string) => void;
  onGoTogether?: (peerId: number) => void;
  onDuel?: (peerId: number, name: string) => void;
  onBlockedOrReported?: (peerId: number) => void;
}

const MINSK_TZ = 'Europe/Minsk';
const GROUP_WINDOW_MS = 5 * 60_000;
const CHAT_REACTIONS = ['👍', '❤️', '😂', '🔥', '🙏'] as const;

const hhmm = (at: string) =>
  new Date(at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: MINSK_TZ });

const dayKey = (at: string) =>
  new Date(at).toLocaleDateString('en-CA', { timeZone: MINSK_TZ });

const dayLabel = (at: string) => {
  const key = dayKey(at);
  const now = new Date();
  if (key === dayKey(now.toISOString())) return 'Сегодня';
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (key === dayKey(yesterday.toISOString())) return 'Вчера';
  return new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: MINSK_TZ });
};

const TINTS = [
  'bg-zine-terracotta/15 text-zine-terracotta',
  'bg-zine-sage/20 text-zine-sage',
  'bg-zine-mustard/20 text-zine-mustardInk',
  'bg-zine-sky/15 text-zine-sky',
  'bg-zine-plum/15 text-zine-plum'
];

const toggleLocalReaction = (list: MeetupChatReaction[] | undefined, emoji: string): MeetupChatReaction[] => {
  const next = (list || []).map((r) => ({ ...r }));
  const found = next.find((r) => r.emoji === emoji);
  if (found) {
    if (found.mine) {
      found.mine = false;
      found.count = Math.max(0, found.count - 1);
    } else {
      found.mine = true;
      found.count += 1;
    }
    return next.filter((r) => r.count > 0);
  }
  return [...next, { emoji, count: 1, mine: true }];
};

const ChatAvatar: React.FC<{
  src?: string;
  name: string;
  userId?: number;
  size?: string;
  onClick?: () => void;
}> = ({ src, name, userId = 0, size = 'w-9 h-9 text-sm2', onClick }) => {
  const tint = TINTS[Math.abs(userId) % TINTS.length];
  const imgSrc = thumb(src);
  const inner = imgSrc ? (
    <img src={imgSrc} alt={name} className={`${size} rounded-full object-cover bg-zine-card shrink-0`} loading="lazy" />
  ) : (
    <span className={`${size} rounded-full font-bold flex items-center justify-center shrink-0 ${tint}`}>
      {(name.trim()[0] || '?').toUpperCase()}
    </span>
  );
  if (!onClick) return inner;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Открыть анкету: ${name}`}
      className="shrink-0 rounded-full active:scale-95 transition-transform cursor-pointer"
    >
      {inner}
    </button>
  );
};

export const DirectChatSheet: React.FC<DirectChatSheetProps> = ({
  peerId,
  peerName,
  peerAvatarUrl,
  myAvatarUrl,
  onClose,
  onRead,
  onMessageSent,
  onGoTogether,
  onDuel,
  onBlockedOrReported
}) => {
  const [data, setData] = useState<DirectChatData | null>(null);
  const [older, setOlder] = useState<DirectChatMessage[]>([]);
  const [olderBefore, setOlderBefore] = useState<string | null>();
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [openingHint, setOpeningHint] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendingPhrase, setSendingPhrase] = useState<string | null>(null);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<DirectChatMessage | null>(null);
  const [reactingKey, setReactingKey] = useState<string | null>(null);
  const [swipeState, setSwipeState] = useState<{ id: string; offset: number } | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [donateSheetOpen, setDonateSheetOpen] = useState(false);
  const [donateDismissed, setDonateDismissed] = useState(false);
  const [donateVariant] = useState(() => getChatDonateVariant(telegramService.getUser()?.id));

  const openUser = useOpenUser();
  const retrySend = useRef<{ text: string; replyToId?: string; clientId: string }>();
  const requestId = useRef(0);
  const mounted = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const activeMenuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suppressEnterNewline = useRef(false);
  const gestureRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    locked: 'none' | 'horizontal' | 'vertical';
    offset: number;
    hapticFired: boolean;
    longPressTimer: number | null;
    longPressFired: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const knownLast = useRef<string>();
  const scrollToNew = useRef(true);

  const earlier = olderBefore === undefined ? data?.before : olderBefore;

  const refresh = useCallback(async (quiet = false) => {
    const id = ++requestId.current;
    try {
      const next = await api.getDirectChat(peerId, undefined, quiet);
      if (!mounted.current || id !== requestId.current) return;
      const marker = bottom.current;
      const scroller = marker?.closest('.overflow-y-auto');
      scrollToNew.current = !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 100;
      setData(next);
      setError('');
      if (next.firstMove) markCoinSeen(peerId);
      onRead?.(peerId);
    } catch (err: any) {
      if (!mounted.current || id !== requestId.current) return;
      if (!quiet || [401, 403, 404, 410].includes(err?.status)) {
        setData(null);
        setOlder([]);
        setOlderBefore(undefined);
        setError(err?.message || 'Не получилось загрузить чат. Попробуй ещё раз');
      }
    }
  }, [peerId, onRead]);

  useEffect(() => {
    ['/iskra/envelope.png', '/iskra/leave.png'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden && !reportOpen && !safetyOpen) void refresh(true);
    }, 10000);
    return () => {
      mounted.current = false;
      requestId.current++;
      window.clearInterval(timer);
    };
  }, [refresh, reportOpen, safetyOpen]);

  const latest = data?.messages.length ? data.messages[data.messages.length - 1].id : undefined;
  useEffect(() => {
    if (latest && knownLast.current !== latest && scrollToNew.current) {
      bottom.current?.scrollIntoView({ block: 'end' });
    }
    knownLast.current = latest;
  }, [latest]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);

  const patchMessageReactions = (messageId: string, updater: (prev?: MeetupChatReaction[]) => MeetupChatReaction[]) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: prev.messages.map((m) => (m.id === messageId ? { ...m, reactions: updater(m.reactions) } : m))
      };
    });
    setOlder((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions: updater(m.reactions) } : m)));
  };

  const handleReact = async (m: DirectChatMessage, emoji: string) => {
    const key = `${m.id}:${emoji}`;
    if (reactingKey === key) return;
    setReactingKey(key);
    setActiveMessageId(null);
    setSendError('');
    telegramService.haptic('selection');
    const prevReactions = m.reactions;
    patchMessageReactions(m.id, (curr) => toggleLocalReaction(curr, emoji));
    try {
      const res = await api.toggleDirectChatReaction(peerId, m.id, emoji);
      if (mounted.current && res?.reactions) {
        patchMessageReactions(m.id, () => res.reactions);
      }
    } catch (err: any) {
      if (!mounted.current) return;
      patchMessageReactions(m.id, () => prevReactions || []);
      telegramService.haptic('error');
      setSendError(err?.message || 'Не получилось поставить реакцию');
    } finally {
      if (mounted.current) setReactingKey(null);
    }
  };

  const loadEarlier = async () => {
    if (!earlier || loadingEarlier) return;
    setLoadingEarlier(true);
    setSendError('');
    try {
      const page = await api.getDirectChat(peerId, earlier);
      if (mounted.current) {
        setOlder((prev) => [...page.messages, ...prev].filter((m, i, all) => all.findIndex((x) => x.id === m.id) === i));
        setOlderBefore(page.before);
      }
    } catch (err: any) {
      if (mounted.current) setSendError(err?.message || 'Не получилось загрузить предыдущие сообщения');
    } finally {
      if (mounted.current) setLoadingEarlier(false);
    }
  };

  const sendText = async (raw: string, fromPhrase = false, confirmRepeatedOpening = false) => {
    const clean = raw.trim();
    if (!clean || sending) return;
    setSending(true);
    if (fromPhrase) setSendingPhrase(clean);
    setSendError('');
    setOpeningHint('');
    const replyToId = fromPhrase ? undefined : replyingTo?.id;
    try {
      if (retrySend.current?.text !== clean || retrySend.current?.replyToId !== replyToId) {
        retrySend.current = { text: clean, replyToId, clientId: crypto.randomUUID() };
      }
      const res = await api.sendDirectChatMessage(peerId, clean, retrySend.current.clientId, replyToId, confirmRepeatedOpening);
      if (!mounted.current) return;
      retrySend.current = undefined;
      if (!fromPhrase) setText('');
      setReplyingTo(null);
      setActiveMessageId(null);
      telegramService.haptic(fromPhrase ? 'light' : 'success');
      void askBotAccess();
      onMessageSent?.(peerId, clean);
      if (res?.message) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                phrases: [],
                messages: prev.messages.some((m) => m.id === res.message!.id)
                  ? prev.messages
                  : [...prev.messages, res.message!]
              }
            : prev
        );
      } else {
        await refresh();
      }
      bottom.current?.scrollIntoView({ block: 'end' });
    } catch (err: any) {
      if (!mounted.current) return;
      if (err?.data?.code === 'REPEATED_CHAT_OPENING') {
        telegramService.haptic('light');
        setOpeningHint(err.message);
        return;
      }
      telegramService.haptic('error');
      setSendError(err?.message || 'Сообщение не ушло. Попробуй ещё раз');
      if (err?.status === 403) void refresh(true);
    } finally {
      if (mounted.current) {
        setSending(false);
        setSendingPhrase(null);
      }
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendText(text, false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.altKey &&
      !event.repeat &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      suppressEnterNewline.current = true;
      window.setTimeout(() => {
        suppressEnterNewline.current = false;
      }, 50);
      if (text.trim() && !sending) {
        void sendText(text, false);
      }
    }
  };

  const handleTextChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.target.value;
    const inputType = (event.nativeEvent as InputEvent | undefined)?.inputType;
    if (suppressEnterNewline.current && (inputType === 'insertLineBreak' || next === '\n' || next === `${text}\n`)) {
      suppressEnterNewline.current = false;
      return;
    }
    suppressEnterNewline.current = false;
    setText(next);
    setOpeningHint('');
  };

  const handleBlock = async () => {
    if (blocking) return;
    setBlocking(true);
    setSendError('');
    try {
      await api.reactToUser(peerId, 'dislike');
      telegramService.haptic('warning');
      onBlockedOrReported?.(peerId);
      onClose();
    } catch (err: any) {
      if (mounted.current) {
        telegramService.haptic('error');
        setSendError(err?.message || 'Не получилось скрыть пользователя. Попробуй ещё раз');
      }
    } finally {
      if (mounted.current) setBlocking(false);
    }
  };

  const startReply = (m: DirectChatMessage) => {
    telegramService.haptic('light');
    setReplyingTo(m);
    setActiveMessageId(null);
    window.setTimeout(() => textareaRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (!activeMessageId) return;
    const t = window.setTimeout(() => {
      activeMenuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 35);
    return () => window.clearTimeout(t);
  }, [activeMessageId]);

  useEffect(() => {
    return () => {
      if (gestureRef.current?.longPressTimer) {
        window.clearTimeout(gestureRef.current.longPressTimer);
      }
    };
  }, []);

  const clearGestureTimer = () => {
    if (gestureRef.current?.longPressTimer) {
      window.clearTimeout(gestureRef.current.longPressTimer);
      gestureRef.current.longPressTimer = null;
    }
  };

  const handleBubbleTouchStart = (m: DirectChatMessage, e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    clearGestureTimer();
    const touch = e.touches[0];
    const timer = window.setTimeout(() => {
      if (!gestureRef.current || gestureRef.current.id !== m.id) return;
      gestureRef.current.longPressFired = true;
      suppressClickRef.current = true;
      telegramService.haptic('medium');
      setActiveMessageId(m.id);
    }, 380);
    gestureRef.current = {
      id: m.id,
      startX: touch.clientX,
      startY: touch.clientY,
      locked: 'none',
      offset: 0,
      hapticFired: false,
      longPressTimer: timer,
      longPressFired: false
    };
  };

  const handleBubbleTouchMove = (m: DirectChatMessage, e: React.TouchEvent) => {
    const g = gestureRef.current;
    if (!g || g.id !== m.id || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      clearGestureTimer();
    }
    if (g.locked === 'none' && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      if (dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        g.locked = 'horizontal';
      } else {
        g.locked = 'vertical';
      }
    }
    if (g.locked === 'horizontal') {
      const nextOffset = Math.max(-64, Math.min(0, dx * 0.72));
      g.offset = nextOffset;
      if (nextOffset <= -40 && !g.hapticFired) {
        g.hapticFired = true;
        telegramService.haptic('light');
      }
      setSwipeState({ id: m.id, offset: nextOffset });
    }
  };

  const handleBubbleTouchEnd = (m: DirectChatMessage) => {
    const g = gestureRef.current;
    clearGestureTimer();
    if (!g || g.id !== m.id) return;
    if (g.locked === 'horizontal') {
      suppressClickRef.current = true;
      const shouldReply = g.offset <= -40;
      setSwipeState(null);
      gestureRef.current = null;
      if (shouldReply) startReply(m);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
      return;
    }
    if (g.longPressFired) {
      gestureRef.current = null;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
      return;
    }
    gestureRef.current = null;
  };

  const handleAnyaChoice = async (choice: 0 | 1) => {
    setSendError('');
    try {
      const res = await api.answerDirectChatAnyaNote(peerId, choice);
      if (!mounted.current) return;
      telegramService.haptic('success');
      void askBotAccess();
      setData((prev) => (prev ? { ...prev, anyaNote: res.anyaNote } : prev));
    } catch (err: any) {
      if (!mounted.current) return;
      telegramService.haptic('error');
      setSendError(err?.message || 'Не получилось сохранить ответ. Попробуй ещё раз');
    }
  };

  const handleAnyaNextRound = async () => {
    setSendError('');
    try {
      const res = await api.nextDirectChatAnyaNote(peerId);
      if (!mounted.current) return;
      telegramService.haptic('light');
      setData((prev) => (prev ? { ...prev, anyaNote: res.anyaNote } : prev));
    } catch (err: any) {
      if (!mounted.current) return;
      telegramService.haptic('error');
      setSendError(err?.message || 'Не получилось открыть следующий вопрос');
    }
  };

  const handleAnyaVibe = async (answer: AnyaVibeChoice) => {
    setSendError('');
    try {
      const res = await api.answerDirectChatAnyaVibe(peerId, answer);
      if (!mounted.current) return;
      telegramService.haptic('success');
      setData((prev) => (prev ? { ...prev, anyaNote: res.anyaNote } : prev));
    } catch (err: any) {
      if (!mounted.current) return;
      telegramService.haptic('error');
      setSendError(err?.message || 'Не получилось сохранить ответ');
    }
  };

  const displayName = data?.peer.firstName || peerName || 'Чат';
  const displayAvatar = data?.peer.avatarUrl ?? peerAvatarUrl;
  const recentIds = new Set(data?.messages.map((m) => m.id));
  const messages = data ? [...older.filter((m) => !recentIds.has(m.id)), ...data.messages] : [];
  const peerReadAtMs = data?.peerReadAt ? new Date(data.peerReadAt).getTime() : 0;
  const ttlDays = data?.expiresInDays || 7;

  const showDonate = !donateDismissed && canShowChatDonate('direct', messages, !data?.canSend || safetyOpen || reportOpen);

  return (
    <>
      <BottomSheet
        title="Личный чат"
        onClose={onClose}
        footer={
          data?.canSend ? (
            <form onSubmit={handleSubmit}>
              {sendError && (
                <p role="alert" className="mb-2 text-sm2 font-semibold text-zine-danger">
                  {sendError}
                </p>
              )}
              {openingHint && (
                <div className="mb-2 rounded-zine-sm bg-zine-mustard/10 px-3 pt-3 text-sm2 text-zine-ink">
                  <p role="status">{openingHint}</p>
                  <button
                    type="button"
                    onClick={() => void sendText(text, false, true)}
                    disabled={sending || !text.trim()}
                    className="min-h-11 font-semibold underline underline-offset-4 active:scale-[0.98] transition-transform disabled:opacity-40"
                  >
                    Отправить как есть
                  </button>
                </div>
              )}
              {replyingTo && (
                <div className="mb-2 flex items-center justify-between gap-2 rounded-r-zine-sm border-l-2 border-zine-terracotta bg-zine-card px-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 text-cap font-bold text-zine-terracotta">
                      <Reply size={13} className="shrink-0" />
                      <span className="truncate">Ответ: {replyingTo.mine ? 'Ты' : replyingTo.name}</span>
                    </p>
                    <p className="truncate text-cap text-zine-inkMuted">{replyingTo.text}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Отменить ответ"
                    onClick={() => setReplyingTo(null)}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zine-inkMuted active:bg-zine-border cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2 pb-1">
                <div className="relative flex-1 min-w-0">
                  <textarea
                    ref={textareaRef}
                    value={text}
                    onChange={handleTextChange}
                    onKeyDown={handleKeyDown}
                    enterKeyHint="send"
                    placeholder="Напиши сообщение…"
                    aria-label="Сообщение"
                    maxLength={1000}
                    rows={1}
                    readOnly={sending}
                    className="field min-h-[46px] max-h-28 w-full rounded-2xl py-2.5 text-base leading-snug"
                  />
                  {text.length > 850 && (
                    <span className="pointer-events-none absolute right-3 bottom-1.5 text-[11px] font-semibold text-zine-inkMuted">
                      {1000 - text.length}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  aria-label="Отправить сообщение"
                  disabled={sending || !text.trim()}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-zine-terracotta text-white transition-transform active:scale-[0.95] disabled:opacity-40 cursor-pointer"
                >
                  {sending && !sendingPhrase ? <Loader2 size={19} className="animate-spin" /> : <Send size={19} />}
                </button>
              </div>
            </form>
          ) : undefined
        }
      >
        <div className="space-y-3 pt-1">
          {/* Шапка собеседника и быстрые действия */}
          <div className="rounded-zine border border-zine-border/70 bg-zine-card/80 p-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  openUser(peerId);
                }}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-80 cursor-pointer"
              >
                <ChatAvatar src={displayAvatar} name={displayName} userId={peerId} size="w-11 h-11 text-body" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-body font-bold text-zine-ink">
                    {displayName}
                    {data?.peer.age ? `, ${data.peer.age}` : ''}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-cap text-zine-inkMuted">
                    <Clock size={12} className="shrink-0" />
                    <span className="truncate">Чат хранится {ttlDays} дней тишины</span>
                  </span>
                </span>
              </button>

              <button
                type="button"
                aria-label="Безопасность и жалобы"
                aria-expanded={safetyOpen}
                onClick={() => {
                  telegramService.haptic('light');
                  setSafetyOpen((v) => !v);
                  setConfirmBlock(false);
                }}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-transform active:scale-[0.95] cursor-pointer ${
                  safetyOpen
                    ? 'border-zine-terracotta bg-zine-terracotta/15 text-zine-terracotta'
                    : 'border-zine-border bg-zine-cardElevated text-zine-inkMuted'
                }`}
              >
                <Shield size={19} />
              </button>
            </div>

            {/* Встроенная панель безопасности (блокировка в один шаг или жалоба) */}
            {safetyOpen && (
              <div className="mt-2.5 rounded-zine-sm border border-zine-border bg-zine-cardElevated p-3">
                {confirmBlock ? (
                  <div>
                    <p className="text-sm2 font-semibold text-zine-ink">
                      Заблокировать и скрыть {displayName}? Вы больше не увидите друг друга, и чат закроется.
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        disabled={blocking}
                        onClick={() => void handleBlock()}
                        className="flex min-h-[44px] flex-1 items-center justify-center rounded-zine-sm bg-zine-danger px-3 text-sm2 font-bold text-white transition-transform active:scale-[0.98] cursor-pointer"
                      >
                        {blocking ? <Loader2 size={18} className="animate-spin" /> : 'Да, скрыть'}
                      </button>
                      <button
                        type="button"
                        disabled={blocking}
                        onClick={() => setConfirmBlock(false)}
                        className="flex min-h-[44px] flex-1 items-center justify-center rounded-zine-sm border border-zine-border bg-zine-card px-3 text-sm2 font-semibold text-zine-ink transition-transform active:scale-[0.98] cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('warning');
                        setConfirmBlock(true);
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-zine-sm bg-zine-card px-3.5 text-left text-sm2 font-semibold text-zine-ink transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      <UserX size={17} className="shrink-0 text-zine-inkMuted" />
                      <span>Заблокировать и скрыть</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        telegramService.haptic('warning');
                        setSafetyOpen(false);
                        setReportOpen(true);
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-zine-sm bg-zine-danger/10 px-3.5 text-left text-sm2 font-bold text-zine-danger transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      <Flag size={17} className="shrink-0" />
                      <span>Пожаловаться</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Приватная карточка совпавших форматов (видна только вам двоим) */}
          {data?.comfort && (data.comfort.mutualSerious || data.comfort.mutualCasual) && (
            <div className="rounded-zine-sm border border-[#C77D86]/35 bg-[#C77D86]/10 px-3.5 py-2.5 space-y-1.5">
              {data.comfort.mutualSerious && (
                <p className="text-sm2 font-semibold text-zine-ink leading-snug">
                  ❤️ Вы оба открыты к серьёзным отношениям
                </p>
              )}
              {data.comfort.mutualCasual && (
                <div className="space-y-0.5">
                  <p className="text-sm2 font-semibold text-zine-ink leading-snug">
                    🔥 У вас совпал формат: без обязательств
                  </p>
                  {data.comfort.peerCasualPace && (
                    <p className="text-cap text-zine-inkMuted leading-snug">
                      Выбранный темп ({displayName}): {CASUAL_PACE_INFO[data.comfort.peerCasualPace].emoji}{' '}
                      {CASUAL_PACE_INFO[data.comfort.peerCasualPace].label}
                    </p>
                  )}
                </div>
              )}
              <p className="text-[11px] text-zine-inkMuted">
                Эту пометку видите только вы вдвоём
              </p>
            </div>
          )}

          {/* Состояние ошибки */}
          {error && (
            <div role="alert" className="rounded-zine border border-zine-border bg-zine-card p-5 text-center">
              <p className="text-body text-zine-ink">{error}</p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="mt-3 min-h-[44px] rounded-full bg-zine-terracotta/15 px-5 text-sm2 font-bold text-zine-terracotta transition-transform active:scale-[0.98] cursor-pointer"
              >
                Попробовать ещё раз
              </button>
            </div>
          )}

          {/* Состояние загрузки: тёплые скелетоны облачков */}
          {!data && !error && (
            <div aria-label="Загружаю чат" className="space-y-3.5 py-3">
              <div className="flex items-end gap-2">
                <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-zine-card" />
                <div className="h-14 w-3/4 animate-pulse rounded-2xl rounded-bl-md bg-zine-card" />
              </div>
              <div className="ml-auto h-12 w-3/5 animate-pulse rounded-2xl rounded-br-md bg-zine-sage/15" />
              <div className="flex items-end gap-2">
                <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-zine-card" />
                <div className="h-16 w-4/5 animate-pulse rounded-2xl rounded-bl-md bg-zine-card" />
              </div>
            </div>
          )}

          {/* Подгрузка более ранних сообщений */}
          {data && earlier && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadEarlier}
                disabled={loadingEarlier}
                className="min-h-[44px] rounded-full bg-zine-card px-4 text-sm2 font-bold text-zine-terracotta transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                {loadingEarlier ? 'Загружаю…' : 'Предыдущие сообщения'}
              </button>
            </div>
          )}

          {/* Записка от Ани: в чистом чате в полный размер, в активной переписке - компактная закладка */}
          {data?.anyaNote && (
            <AnyaChatCard
              note={data.anyaNote}
              peerName={displayName}
              hasMessages={messages.length > 0}
              onSelectChoice={handleAnyaChoice}
              onNextRound={handleAnyaNextRound}
              onAnswerVibe={handleAnyaVibe}
            />
          )}

          {/* Запасное пустое состояние, если чат пуст, а записка Ани не загрузилась */}
          {data && messages.length === 0 && !data.anyaNote && (
            <div className="rounded-zine border border-zine-border/70 bg-zine-card p-5 text-center space-y-1.5">
              <p className="font-serif text-body font-bold text-zine-ink">
                Вы на связи - напиши первое сообщение
              </p>
              <p className="text-sm2 text-zine-inkMuted leading-snug">
                Можно спокойно познакомиться и договориться о встрече прямо здесь
              </p>
            </div>
          )}

          {/* Лента сообщений */}
          {data && messages.length > 0 && (
            <div className="space-y-1 pb-1">
              <p className="text-center text-[11px] text-zine-inkMuted">
                Свайп влево: ответить · удерживай или нажми для реакции
              </p>
              {messages.map((m, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : null;
                const next = idx < messages.length - 1 ? messages[idx + 1] : null;
                const showDate = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
                const sameAsPrev =
                  !showDate &&
                  prev !== null &&
                  prev.senderId === m.senderId &&
                  new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_WINDOW_MS;
                const sameAsNext =
                  next !== null &&
                  dayKey(next.createdAt) === dayKey(m.createdAt) &&
                  next.senderId === m.senderId &&
                  new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() < GROUP_WINDOW_MS;
                const isActive = activeMessageId === m.id;
                const reactions = m.reactions || [];
                const swipeOffset = swipeState?.id === m.id ? swipeState.offset : 0;
                const swipeReady = swipeOffset <= -40;

                return (
                  <React.Fragment key={m.id}>
                    {showDate && (
                      <div className="flex justify-center py-2">
                        <span className="rounded-full bg-zine-card px-3 py-1 text-cap font-semibold text-zine-inkMuted">
                          {dayLabel(m.createdAt)}
                        </span>
                      </div>
                    )}
                    <div className={`${sameAsPrev ? 'mt-0.5' : 'mt-3'} relative overflow-x-clip`}>
                      <div className={`flex items-end gap-2 ${m.mine ? 'justify-end' : 'justify-start'}`}>
                        {!m.mine && (
                          sameAsNext ? (
                            <span className="w-8 shrink-0" aria-hidden />
                          ) : (
                            <ChatAvatar
                              src={m.avatarUrl || displayAvatar}
                              name={m.name}
                              userId={m.senderId}
                              size="w-8 h-8 text-cap"
                              onClick={() => {
                                telegramService.haptic('light');
                                openUser(m.senderId);
                              }}
                            />
                          )
                        )}
                        <div className={`min-w-0 max-w-[82%] flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
                          <div className={`relative flex items-end gap-1 max-w-full ${m.mine ? 'flex-row-reverse' : 'flex-row'}`}>
                            <div
                              role="button"
                              tabIndex={0}
                              aria-expanded={isActive}
                              onTouchStart={(e) => handleBubbleTouchStart(m, e)}
                              onTouchMove={(e) => handleBubbleTouchMove(m, e)}
                              onTouchEnd={() => handleBubbleTouchEnd(m)}
                              onTouchCancel={() => handleBubbleTouchEnd(m)}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                telegramService.haptic('medium');
                                setActiveMessageId(m.id);
                              }}
                              onClick={() => {
                                if (suppressClickRef.current) {
                                  suppressClickRef.current = false;
                                  return;
                                }
                                telegramService.haptic('light');
                                setActiveMessageId((curr) => (curr === m.id ? null : m.id));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setActiveMessageId((curr) => (curr === m.id ? null : m.id));
                                }
                              }}
                              style={{
                                transform: swipeOffset ? `translateX(${swipeOffset}px)` : undefined,
                                transition: swipeOffset ? 'none' : 'transform 160ms ease-out'
                              }}
                              className={`min-w-0 flex-1 select-none rounded-2xl px-3.5 py-2 text-left cursor-pointer ${
                                m.mine
                                  ? 'rounded-br-md border border-zine-sage/30 bg-zine-sage/20'
                                  : 'rounded-bl-md border border-zine-border/60 bg-zine-card'
                              } ${isActive ? 'ring-2 ring-zine-terracotta/40' : ''}`}
                            >
                              {m.replyTo && (
                                <div className="mb-1.5 rounded-r-lg border-l-2 border-zine-terracotta/70 bg-black/[0.04] dark:bg-white/[0.07] px-2.5 py-1">
                                  <p className="truncate text-[11px] font-bold text-zine-terracotta">{m.replyTo.senderName}</p>
                                  <p className="truncate text-cap text-zine-inkMuted">{m.replyTo.text}</p>
                                </div>
                              )}
                              <p className="whitespace-pre-wrap break-words text-body leading-snug text-zine-ink">{m.text}</p>
                              {(() => {
                                const isRead = m.mine && (Boolean(m.read) || (peerReadAtMs > 0 && new Date(m.createdAt).getTime() <= peerReadAtMs));
                                return (
                                  <div className="mt-1 flex items-center justify-end gap-1 text-[11px] leading-none text-zine-inkMuted">
                                    <span>{hhmm(m.createdAt)}</span>
                                    {m.mine && (
                                      <span
                                        className="inline-flex items-center"
                                        title={isRead ? 'Прочитано' : 'Отправлено'}
                                        aria-label={isRead ? 'Прочитано' : 'Отправлено'}
                                      >
                                        {isRead ? (
                                          <CheckCheck size={14} strokeWidth={2.25} className="text-zine-sage" aria-hidden />
                                        ) : (
                                          <Check size={14} strokeWidth={2.25} className="text-zine-inkMuted/75" aria-hidden />
                                        )}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                            {swipeOffset < -8 ? (
                              <span
                                aria-hidden="true"
                                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors ${
                                  swipeReady
                                    ? 'bg-zine-terracotta text-white scale-105'
                                    : 'bg-zine-card text-zine-inkMuted'
                                }`}
                              >
                                <Reply size={16} />
                              </span>
                            ) : (
                              !m.mine && (
                                <button
                                  type="button"
                                  aria-label={`Ответить: ${m.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    startReply(m);
                                  }}
                                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zine-inkMuted/80 hover:bg-zine-card active:scale-90 active:bg-zine-terracotta/15 active:text-zine-terracotta transition-transform cursor-pointer"
                                >
                                  <Reply size={16} />
                                </button>
                              )
                            )}
                          </div>

                          {/* Реакции под сообщением */}
                          {reactions.length > 0 && (
                            <div className={`mt-1 flex flex-wrap gap-1 ${m.mine ? 'justify-end' : 'justify-start'}`}>
                              {reactions.map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  onClick={() => void handleReact(m, r.emoji)}
                                  className={`inline-flex min-h-[30px] items-center gap-1 rounded-full border px-2.5 text-cap font-bold transition-transform active:scale-95 cursor-pointer ${
                                    r.mine
                                      ? 'border-zine-terracotta/50 bg-zine-terracotta/15 text-zine-ink'
                                      : 'border-zine-border bg-zine-card text-zine-inkMuted'
                                  }`}
                                >
                                  <span>{r.emoji}</span>
                                  <span>{r.count}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Панель эмодзи по нажатию или удержанию (автоматически подкручивается в видимую область) */}
                          {isActive && (
                            <div
                              ref={activeMenuRef}
                              className="mt-1.5 scroll-mb-4 rounded-zine-sm border border-zine-border bg-zine-cardElevated p-1.5 shadow-sm"
                            >
                              <div className="flex items-center gap-0.5">
                                {CHAT_REACTIONS.map((emoji) => {
                                  const active = reactions.some((r) => r.emoji === emoji && r.mine);
                                  return (
                                    <button
                                      key={emoji}
                                      type="button"
                                      aria-label={`Реакция ${emoji}`}
                                      onClick={() => void handleReact(m, emoji)}
                                      className={`grid h-10 w-10 place-items-center rounded-full text-[19px] transition-transform active:scale-90 cursor-pointer ${
                                        active ? 'bg-zine-terracotta/15 ring-1 ring-zine-terracotta' : 'active:bg-zine-card'
                                      }`}
                                    >
                                      {emoji}
                                    </button>
                                  );
                                })}
                                {!m.mine && (
                                  <button
                                    type="button"
                                    aria-label="Пожаловаться на сообщение"
                                    onClick={() => {
                                      setActiveMessageId(null);
                                      setReportOpen(true);
                                    }}
                                    className="ml-1 grid h-10 w-10 place-items-center rounded-full border-l border-zine-border/70 text-zine-inkMuted active:text-zine-danger cursor-pointer"
                                  >
                                    <Flag size={16} />
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}
          {showDonate && donateVariant === 'inline_sheet' && (
            <ChatDonateEnvelope
              kind="direct"
              variant={donateVariant}
              onOpen={() => setDonateSheetOpen(true)}
              onLater={() => setDonateDismissed(true)}
            />
          )}
          <div ref={bottom} />
        </div>
      </BottomSheet>

      {donateSheetOpen && (
        <ChatDonateSheet
          kind="direct"
          variant={donateVariant}
          onClose={() => setDonateSheetOpen(false)}
          onSnoozed={() => setDonateDismissed(true)}
        />
      )}

      {reportOpen && (
        <ReportSheet
          targetType="user"
          targetId={peerId}
          targetName={displayName}
          onClose={() => setReportOpen(false)}
          onReported={() => {
            onBlockedOrReported?.(peerId);
            onClose();
          }}
          contextNote="Модератор увидит последние 10 сообщений этого диалога, чтобы справедливо разобраться. Человек сразу скроется для тебя."
          submit={async (reason, comment) => {
            await api.reportDirectChat(peerId, reason, comment);
          }}
          successText="Жалоба отправлена. Этот человек и чат с ним больше не будут тебе показываться."
        />
      )}
    </>
  );
};

/**
 * Шторка-пояснение по кнопке «?» рядом с «💬 Написать» в «На связи».
 */
export const DirectChatRulesSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <BottomSheet title="Как устроен личный чат" onClose={onClose}>
    <div className="space-y-3.5">
      {[
        {
          emoji: '🤝',
          title: 'Чат дружбы и уважения',
          text: 'ГУЛЯЙ! создан для тёплого общения, прогулок и компаний. Уважай чужие границы и спокойное «нет», не дави и не навязывайся. Если собеседник не отвечает, это нормально.'
        },
        {
          emoji: '🔒',
          title: 'Личный Telegram скрыт',
          text: 'Вы переписываетесь прямо здесь, внутри приложения. Свой ник в Telegram каждый даёт сам, только если захочет. Переписка хранится 7 дней после последнего сообщения.'
        },
        {
          emoji: '❤️',
          title: 'Если ищешь отношения или близость',
          text: 'Такие форматы возможны только по взаимному согласию. Отметь их в своей анкете в разделе «Комфортно»: серьёзные отношения увидят только те, кто выбрал то же самое, а близость раскроется только здесь в чате после взаимного 👋, если совпало у обоих.'
        },
        {
          emoji: '🛡',
          title: 'Всегда можно закрыть диалог',
          text: 'В шапке чата есть кнопка щита: можно в один шаг скрыть человека или пожаловаться. При жалобе модератор увидит последние 10 сообщений этого диалога, чтобы справедливо разобраться.'
        }
      ].map((item) => (
        <div key={item.title} className="flex gap-3 rounded-zine-sm bg-zine-card p-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-zine-cardElevated text-[20px]">
            {item.emoji}
          </span>
          <div className="min-w-0">
            <p className="text-body font-bold text-zine-ink leading-snug">{item.title}</p>
            <p className="mt-1 text-sm2 text-zine-inkMuted leading-snug">{item.text}</p>
          </div>
        </div>
      ))}
    </div>
    <button
      type="button"
      onClick={() => {
        telegramService.haptic('light');
        onClose();
      }}
      className="mt-5 w-full min-h-[48px] rounded-full bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer"
    >
      Понятно
    </button>
  </BottomSheet>
);

/**
 * Смахиваемое уведомление сверху экрана внутри приложения при новом сообщении в личном чате.
 */
export interface DirectChatToastData {
  peerId: number;
  name: string;
  avatarUrl?: string;
  preview: string;
}

export const DirectChatToast: React.FC<{
  toast: DirectChatToastData | null;
  onOpen: (toast: DirectChatToastData) => void;
  onDismiss: () => void;
}> = ({ toast, onOpen, onDismiss }) => (
  <AnimatePresence>
    {toast && (
      <motion.div
        key={`${toast.peerId}:${toast.preview}`}
        initial={{ y: -96, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -96, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        drag="y"
        dragConstraints={{ top: -120, bottom: 0 }}
        dragElastic={0.15}
        onDragEnd={(_, info) => {
          if (info.offset.y < -36 || info.velocity.y < -250) {
            telegramService.haptic('light');
            onDismiss();
          }
        }}
        className="fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+12px)] z-[85] mx-auto max-w-[400px]"
      >
        <div className="flex items-center gap-2.5 rounded-zine border-2 border-zine-terracotta/50 bg-zine-cardElevated p-2.5 shadow-zine-float">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('medium');
              onOpen(toast);
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-80 cursor-pointer"
          >
            <ChatAvatar src={toast.avatarUrl} name={toast.name} userId={toast.peerId} size="w-11 h-11 text-body" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm2 font-bold text-zine-ink">
                💬 {toast.name} пишет тебе
              </span>
              <span className="block truncate text-cap text-zine-inkMuted">
                {toast.preview || 'Нажми, чтобы открыть чат'}
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label="Закрыть уведомление"
            onClick={() => {
              telegramService.haptic('light');
              onDismiss();
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zine-inkMuted active:bg-zine-card cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

/**
 * Одноразовая шторка анонса нового личного чата и раздела «Комфортно» для тех,
 * кто ещё не настраивал «Комфортно» и зашёл в приложение (максимальный охват).
 */
export const CHAT_COMFORT_INTRO_KEY = 'yesminsk_chat_comfort_intro_v1';

export const ChatComfortAnnouncementSheet: React.FC<{
  onOpenProfile: () => void;
  onClose: () => void;
}> = ({ onOpenProfile, onClose }) => (
  <BottomSheet title="Личный чат и новые настройки 💬" onClose={onClose}>
    <div className="space-y-3">
      <div className="flex gap-3 rounded-zine-sm bg-zine-card p-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-zine-terracotta/15 text-[20px]">
          💬
        </span>
        <div className="min-w-0">
          <p className="text-body font-bold text-zine-ink leading-snug">Личный чат прямо внутри приложения</p>
          <p className="mt-1 text-sm2 text-zine-inkMuted leading-snug">
            Теперь после взаимного 👋 можно спокойно переписываться здесь, не светя свой Telegram. Если человек не подходит, его можно скрыть одним нажатием.
          </p>
        </div>
      </div>

      <div className="flex gap-3 rounded-zine-sm border border-[#C77D86]/35 bg-[#C77D86]/10 p-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-zine-cardElevated text-[20px]">
          🔒
        </span>
        <div className="min-w-0">
          <p className="text-body font-bold text-zine-ink leading-snug">Тайные галочки в «Комфортно»</p>
          <p className="mt-1 text-sm2 text-zine-ink leading-snug">
            В анкете (вкладка «Я» → «Комфортно») появились галочки для тех, кто ищет <b>серьёзные отношения</b> или <b>близость</b>. Их видят <b>только те, кто выбрал то же самое</b> - для всех остальных всё остаётся чисто по-дружески.
          </p>
        </div>
      </div>

      <p className="pt-0.5 text-center text-sm2 text-zine-inkMuted">
        Загляни проверить свою анкету!
      </p>
    </div>

    <div className="mt-4 space-y-2">
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('medium');
          onOpenProfile();
        }}
        className="w-full min-h-[48px] rounded-full bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer"
      >
        ⚙️ Проверить анкету
      </button>
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('light');
          onClose();
        }}
        className="w-full min-h-[44px] rounded-full text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
      >
        Понятно
      </button>
    </div>
  </BottomSheet>
);

function formatDirectTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.toLocaleDateString('ru-RU', { timeZone: MINSK_TZ }) ===
    now.toLocaleDateString('ru-RU', { timeZone: MINSK_TZ });
  if (sameDay) {
    return date.toLocaleTimeString('ru-RU', { timeZone: MINSK_TZ, hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('ru-RU', { timeZone: MINSK_TZ, day: 'numeric', month: 'short' });
}

export const DirectChatsListSheet: React.FC<{
  contact?:{unread:boolean;open:()=>void};
  summary: DirectChatsSummary;
  matches: UserProfile[];
  onOpenChat: (peer: { id: number; name: string; avatarUrl?: string }) => void;
  onOpenProfiles: () => void;
  onOpenFeed: () => void;
  onClose: () => void;
}> = ({ contact,summary, matches, onOpenChat, onOpenProfiles, onOpenFeed, onClose }) => {
  const matchById = new Map<number, UserProfile>(matches.map((m) => [Number(m.telegramId), m]));
  const threadEntries: Array<{
    peerId: number;
    name: string;
    avatarUrl?: string;
    thread: DirectChatThreadSummary;
  }> = Object.entries(summary.threads || {})
    .map(([key, thread]) => {
      const peerId = Number(key);
      const matched = matchById.get(peerId);
      return {
        peerId,
        name: thread.peerName || matched?.firstName || 'Собеседник',
        avatarUrl: thread.peerAvatarUrl || matched?.avatarUrl,
        thread
      };
    })
    .filter((item) => Number.isFinite(item.peerId) && item.peerId > 0)
    .sort((a, b) => {
      if ((a.thread.unreadCount > 0) !== (b.thread.unreadCount > 0)) {
        return a.thread.unreadCount > 0 ? -1 : 1;
      }
      return (new Date(b.thread.lastMessageAt).getTime() || 0) - (new Date(a.thread.lastMessageAt).getTime() || 0);
    });

  const activePeerIds = new Set(threadEntries.map((x) => x.peerId));
  const waitingMatches = matches.filter((m) => !activePeerIds.has(Number(m.telegramId)));
  const isEmpty = threadEntries.length === 0 && waitingMatches.length === 0;

  return (
    <BottomSheet title="Личные чаты" onClose={onClose}>
      {contact&&<button onClick={contact.open} className="mb-4 flex w-full items-center gap-3 rounded-2xl p-4 text-left bg-zine-terracotta/10 border border-zine-terracotta/25 active:scale-[0.98] transition-transform">
        <span className="rounded-full bg-zine-cardElevated grid place-items-center w-11 h-11 text-[24px]">🧡</span>
        <span className="flex-1"><b className="block font-serif text-lead">Чат с ГУЛЯЙ!</b><span className="text-cap text-zine-inkMuted">{contact.unread?'Новое сообщение':'Официальный чат · Вопросы и идеи'}</span></span>
        {contact.unread&&<span className="rounded-full bg-zine-terracotta w-3 h-3"/>}
      </button>}
      {isEmpty ? (
        <div className="py-7 text-center space-y-2.5">
          <div className="text-[42px] leading-none" aria-hidden>🤝</div>
          <p className="font-serif font-bold text-lead text-zine-ink">Пока нет личных переписок</p>
          <p className="text-sm2 text-zine-inkMuted">
            Передай привет 👋 тем, кто близок по духу в разделе «Люди». При взаимности здесь сразу откроется личный чат.
          </p>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onClose();
              onOpenFeed();
            }}
            className="mt-2 w-full min-h-[48px] px-5 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer"
          >
            Найти людей рядом
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {threadEntries.length > 0 && (
            <div className="space-y-2">
              {threadEntries.map(({ peerId, name, avatarUrl, thread }) => {
                const unread = thread.unreadCount > 0;
                return (
                  <button
                    key={peerId}
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onClose();
                      onOpenChat({ id: peerId, name, avatarUrl });
                    }}
                    className={`w-full min-h-[64px] p-3 rounded-zine-sm border flex items-center gap-3 text-left active:scale-[0.98] transition-transform cursor-pointer ${
                      unread
                        ? 'bg-zine-terracotta/10 border-zine-terracotta/40'
                        : 'bg-zine-card border-zine-border'
                    }`}
                  >
                    <ChatAvatar src={avatarUrl} name={name} userId={peerId} size="w-11 h-11 text-sm2" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm2 font-bold text-zine-ink">{name}</span>
                        <span className="shrink-0 text-xs text-zine-inkMuted tabular-nums">
                          {formatDirectTime(thread.lastMessageAt)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="min-w-0 flex-1 flex items-center gap-1 text-xs text-zine-inkMuted">
                          {thread.lastMessageMine && (
                            thread.lastMessageRead ? (
                              <CheckCheck size={14} className="shrink-0 text-zine-sage" />
                            ) : (
                              <Check size={14} className="shrink-0 text-zine-inkMuted" />
                            )
                          )}
                          <span className="truncate">
                            {thread.lastMessageMine ? `Ты: ${thread.lastMessagePreview}` : thread.lastMessagePreview}
                          </span>
                        </span>
                        {unread && (
                          <span className="shrink-0 min-w-5 px-1.5 py-0.5 rounded-full bg-zine-terracotta text-white text-xs font-extrabold text-center tabular-nums leading-none">
                            {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {waitingMatches.length > 0 && (
            <div className="space-y-2">
              <p className="px-1 text-xs font-bold uppercase tracking-wider text-zine-inkMuted">
                На связи · ещё не списались
              </p>
              <div className="space-y-1.5">
                {waitingMatches.map((m) => (
                  <button
                    key={m.telegramId}
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onClose();
                      onOpenChat({ id: m.telegramId, name: m.firstName, avatarUrl: m.avatarUrl });
                    }}
                    className="w-full min-h-[56px] p-2.5 rounded-zine-sm bg-zine-card border border-zine-border flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <span className="min-w-0 flex items-center gap-2.5">
                      <ChatAvatar src={m.avatarUrl} name={m.firstName} userId={m.telegramId} size="w-10 h-10 text-sm2" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm2 font-bold text-zine-ink">
                          {m.firstName}{m.age ? `, ${m.age}` : ''}
                        </span>
                        <span className="block truncate text-xs text-zine-inkMuted">Взаимный привет</span>
                      </span>
                    </span>
                    <span className="shrink-0 px-3 py-1.5 rounded-full bg-zine-terracotta/12 text-zine-terracotta text-xs font-bold">
                      Написать 👋
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matches.length > 0 && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                onClose();
                onOpenProfiles();
              }}
              className="w-full min-h-[44px] px-4 rounded-zine-sm bg-zine-paper border border-zine-border text-xs font-bold text-zine-inkMuted active:scale-[0.98] transition-transform cursor-pointer"
            >
              Посмотреть анкеты «На связи» ({matches.length})
            </button>
          )}
        </div>
      )}
    </BottomSheet>
  );
};



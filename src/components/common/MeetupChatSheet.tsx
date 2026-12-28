import { subscribeChat, openGroups, refreshInbox } from '../../services/chatUpdates';
import { useChatScroll } from './useChatScroll';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock, Flag, Loader2, MessageCircle, Reply, Send, ShieldAlert, X } from 'lucide-react';
import type { MeetupChatData, MeetupChatKind, MeetupChatMessage, MeetupChatReaction, MeetupChatSummaryItem, MeetupChatsSummary } from '../../types';
import { api } from '../../services/api';
import { askBotAccess } from '../../services/botAccess';
import { telegramService } from '../../services/telegram';
import { useOpenUser } from '../../context/openUser';
import { thumb } from '../../utils/thumb';
import { BottomSheet } from '../ui/BottomSheet';
import { ReportSheet } from './ReportSheet';
import { ChatDonateEnvelope, ChatDonateSheet } from './ChatDonatePrompt';
import { canShowChatDonate, getChatDonateVariant } from '../../utils/chatDonate';

type Props = {
  eventId: string;
  kind: MeetupChatKind;
  eventTitle?: string;
  askerId?: number;
  avatars?: Record<number, string>;
  onRead?: (eventId: string) => void;
  onClose: () => void;
};

const MINSK_TZ = 'Europe/Minsk';
const GROUP_WINDOW_MS = 5 * 60_000;
const CHAT_REACTIONS = ['👍', '❤️', '😂', '🔥', '🙏'] as const;

const hhmm = (at: string) =>
  new Date(at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: MINSK_TZ });

const closeTime = (at: string) =>
  new Date(at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: MINSK_TZ });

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
}> = ({ src, name, userId = 0, size = 'w-8 h-8 text-cap', onClick }) => {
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

export function MeetupChatSheet({ askerId: initialAskerId, ...props }: Props) {
  const [askerId, setAskerId] = useState(initialAskerId);
  return (
    <ChatView
      key={`${props.eventId}:${props.kind}:${askerId ?? ''}`}
      {...props}
      askerId={askerId}
      onChoose={setAskerId}
    />
  );
}

function ChatView({ eventId, kind, eventTitle, askerId, avatars, onRead, onClose, onChoose }: Props & { onChoose: (id?: number) => void }) {
  const [data, setData] = useState<MeetupChatData | null>(null);
  const [older, setOlder] = useState<MeetupChatMessage[]>([]);
  const [olderBefore, setOlderBefore] = useState<string | null>();
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState<MeetupChatMessage | null>(null);
  const [donateSheetOpen, setDonateSheetOpen] = useState(false);
  const [donateDismissed, setDonateDismissed] = useState(false);
  const [donateVariant] = useState(() => getChatDonateVariant(telegramService.getUser()?.id));
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<MeetupChatMessage | null>(null);
  const [reactingKey, setReactingKey] = useState<string | null>(null);
  const [swipeState, setSwipeState] = useState<{ id: string; offset: number } | null>(null);
  const openUser = useOpenUser();
  const retrySend = useRef<{ text: string; replyToId?: string; clientId: string }>();
  const requestId = useRef(0);
  const mounted = useRef(false);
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
  const list = data && 'threads' in data ? data.threads : null;
  const thread = data && 'messages' in data ? data : null;
  const earlier = olderBefore === undefined ? thread?.before : olderBefore;

  const readCallback = useRef(onRead);
  readCallback.current = onRead;
  const { bottom, measure, jump, shortcut } = useChatScroll(thread?.messages[thread.messages.length - 1]?.id, () => void refresh(true));
  const refresh = useCallback(async (quiet = false) => {
    const id = ++requestId.current;
    const peek = quiet && !measure();
    try {
      const next = await api.getMeetupChat(eventId, kind, askerId, undefined, quiet, peek);
      if (!mounted.current || id !== requestId.current) return;
      measure();
      setData(next);
      setError('');
      if (!peek && kind === 'group') readCallback.current?.(eventId);
    } catch (err: any) {
      if (!mounted.current || id !== requestId.current) return;
      if (!quiet || [401, 403, 404, 410].includes(err.status)) {
        setData(null);
        setOlder([]);
        setOlderBefore(undefined);
        setError(err.status === 404 ? 'Эта переписка сейчас недоступна' : (err.message || 'Не получилось загрузить переписку'));
      }
    }
  }, [eventId, kind, askerId]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (reporting) return;
    void refresh();
    const unsubscribe = subscribeChat('meetup', () => {
      if (!document.hidden) void refresh(true);
    });
    return () => {
      unsubscribe();
      requestId.current++;
    };
  }, [refresh, reporting]);

  useEffect(() => {
    if (kind !== 'group') return;
    openGroups.add(eventId);
    return () => { openGroups.delete(eventId); refreshInbox('meetup'); };
  }, [eventId, kind]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);

  // Когда открывается панель реакций (особенно у нижнего сообщения), плавно подкручиваем её в видимую область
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

  const patchMessageReactions = (messageId: string, updater: (prev?: MeetupChatReaction[]) => MeetupChatReaction[]) => {
    setData((prev) => {
      if (!prev || !('messages' in prev)) return prev;
      return {
        ...prev,
        messages: prev.messages.map((m) => (m.id === messageId ? { ...m, reactions: updater(m.reactions) } : m))
      };
    });
    setOlder((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions: updater(m.reactions) } : m)));
  };

  const handleReact = async (m: MeetupChatMessage, emoji: string) => {
    if (data?.chatPaused) return;
    const key = `${m.id}:${emoji}`;
    if (reactingKey === key) return;
    setReactingKey(key);
    setActiveMessageId(null);
    setSendError('');
    telegramService.haptic('selection');
    const prevReactions = m.reactions;
    patchMessageReactions(m.id, (curr) => toggleLocalReaction(curr, emoji));
    try {
      const res = await api.toggleMeetupChatReaction(eventId, m.id, kind, emoji, askerId);
      if (mounted.current && res?.reactions) {
        patchMessageReactions(m.id, () => res.reactions);
      }
    } catch (err: any) {
      if (!mounted.current) return;
      patchMessageReactions(m.id, () => prevReactions || []);
      telegramService.haptic('error');
      setSendError(err.message || 'Не получилось поставить реакцию');
      if (err.status === 403) void refresh(true);
    } finally {
      if (mounted.current) setReactingKey(null);
    }
  };

  const loadEarlier = async () => {
    if (!earlier || loadingEarlier) return;
    setLoadingEarlier(true);
    setSendError('');
    try {
      const page = await api.getMeetupChat(eventId, kind, askerId, earlier);
      if (mounted.current && 'messages' in page) {
        setOlder((prev) => [...page.messages, ...prev].filter((m, i, all) => all.findIndex((x) => x.id === m.id) === i));
        setOlderBefore(page.before);
      }
    } catch (err: any) {
      if (mounted.current) setSendError(err.message || 'Не получилось загрузить предыдущие сообщения');
    } finally {
      if (mounted.current) setLoadingEarlier(false);
    }
  };

  const send = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setSendError('');
    const replyToId = replyingTo?.id;
    try {
      if (retrySend.current?.text !== clean || retrySend.current?.replyToId !== replyToId) {
        retrySend.current = { text: clean, replyToId, clientId: crypto.randomUUID() };
      }
      const result = await api.sendMeetupChatMessage(eventId, kind, clean, retrySend.current.clientId, askerId, replyToId);
      if (!mounted.current) return;
      retrySend.current = undefined;
      setText('');
      setReplyingTo(null);
      setActiveMessageId(null);
      telegramService.haptic('success');
      if (kind === 'question' || kind === 'group') void askBotAccess();
      if (result?.message) {
        requestId.current++;
        setData(prev => prev && 'messages' in prev && !prev.messages.some(m => m.id === result.message.id)
          ? { ...prev, messages: [...prev.messages, result.message] } : prev);
      } else {
        await refresh(true);
      }
      jump();
    } catch (err: any) {
      if (!mounted.current) return;
      telegramService.haptic('error');
      setSendError(err.message || 'Сообщение не ушло. Попробуй ещё раз');
      if (err.status === 403) void refresh(true);
    } finally {
      if (mounted.current) setSending(false);
    }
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
        void send();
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
  };

  const handleOpenProfile = (userId?: number) => {
    if (!userId) return;
    telegramService.haptic('light');
    openUser(userId);
  };

  const startReply = (m: MeetupChatMessage) => {
    telegramService.haptic('light');
    setReplyingTo(m);
    setActiveMessageId(null);
    window.setTimeout(() => textareaRef.current?.focus(), 40);
  };

  const clearGestureTimer = () => {
    if (gestureRef.current?.longPressTimer) {
      window.clearTimeout(gestureRef.current.longPressTimer);
      gestureRef.current.longPressTimer = null;
    }
  };

  const handleBubbleTouchStart = (m: MeetupChatMessage, e: React.TouchEvent) => {
    if (data?.chatPaused || e.touches.length !== 1) return;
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

  const handleBubbleTouchMove = (m: MeetupChatMessage, canSwipeReply: boolean, e: React.TouchEvent) => {
    const g = gestureRef.current;
    if (!g || g.id !== m.id || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      clearGestureTimer();
    }
    if (g.locked === 'none' && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      if (canSwipeReply && dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.15) {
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

  const handleBubbleTouchEnd = (m: MeetupChatMessage) => {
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

  const title = kind === 'group' ? 'Чат сходки' : list ? 'Вопросы по сходке' : 'Переписка по сходке';
  const recentIds = new Set(thread?.messages.map((m) => m.id));
  const messages = thread ? [...older.filter((m) => !recentIds.has(m.id)), ...thread.messages] : [];
  const avatarOf = (userId?: number, direct?: string) => direct || (userId ? avatars?.[userId] : undefined);
  const showDonate = !donateDismissed && canShowChatDonate('meetup', messages, !thread?.canSend || Boolean(data?.chatPaused) || Boolean(reporting));

  return <>
    <BottomSheet
      title={title}
      onClose={onClose}
      footer={thread?.canSend ? (
        <form onSubmit={send}>
          {shortcut}
          {sendError && <p role="alert" className="mb-2 text-sm2 font-semibold text-zine-danger">{sendError}</p>}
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
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zine-inkMuted active:bg-zine-border cursor-pointer"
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
                placeholder={kind === 'question' && !messages.length ? 'Напиши свой вопрос…' : 'Напиши сообщение…'}
                aria-label="Сообщение"
                maxLength={600}
                rows={1}
                readOnly={sending}
                className="field min-h-[46px] max-h-28 w-full rounded-2xl py-2.5 text-base leading-snug"
              />
              {text.length > 480 && (
                <span className="pointer-events-none absolute right-3 bottom-1.5 text-[11px] font-semibold text-zine-inkMuted">
                  {600 - text.length}
                </span>
              )}
            </div>
            <button
              type="submit"
              onMouseDown={(e) => e.preventDefault()}
              aria-label="Отправить сообщение"
              disabled={sending || !text.trim()}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-zine-terracotta text-white transition-transform active:scale-[0.95] disabled:opacity-40 cursor-pointer"
            >
              {sending ? <Loader2 size={19} className="animate-spin" /> : <Send size={19} />}
            </button>
          </div>
        </form>
      ) : undefined}
    >
      <div className="space-y-3 pt-1">
        {/* Компактная плашка с названием сходки и сроком жизни переписки */}
        {(data?.title || eventTitle || data?.expiresAt) && (
          <div className="rounded-zine-sm border border-zine-border/70 bg-zine-card/70 px-3.5 py-2.5">
            {(data?.title || eventTitle) && (
              <p className="break-words font-serif font-bold text-body text-zine-ink leading-snug">
                {data?.title || eventTitle}
              </p>
            )}
            {data?.expiresAt && (
              <p className="mt-1 flex items-center gap-1.5 text-cap text-zine-inkMuted">
                <Clock size={13} className="shrink-0" />
                <span>Чат до {closeTime(data.expiresAt)} по Минску</span>
              </p>
            )}
          </div>
        )}

        {/* Чат временно отключён на проверку после стоп-слова */}
        {data?.chatPaused && (
          <div role="status" className="flex items-start gap-2.5 rounded-zine-sm border border-zine-terracotta/40 bg-zine-terracotta/10 p-3.5">
            <ShieldAlert size={19} className="mt-0.5 shrink-0 text-zine-terracotta" />
            <p className="text-sm2 text-zine-ink leading-snug">
              Чат временно отключён на проверку модератором. Как только всё проверим, переписка снова откроется.
            </p>
          </div>
        )}

        {/* Состояние ошибки */}
        {error && (
          <div role="alert" className="rounded-zine bg-zine-card border border-zine-border p-4 text-center">
            <p className="text-body text-zine-ink">{error}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="mt-3 min-h-[44px] px-5 rounded-full bg-zine-terracotta/15 font-bold text-sm2 text-zine-terracotta active:scale-[0.98] transition-transform cursor-pointer"
            >
              Попробовать ещё раз
            </button>
          </div>
        )}

        {/* Скелетон загрузки */}
        {!data && !error && (
          <div aria-label="Загружаю переписку" className="space-y-3.5 py-3">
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

        {/* Список вопросов для организатора */}
        {list && (
          list.length ? (
            <div className="space-y-2">
              {list.map((row) => (
                <button
                  type="button"
                  key={row.askerId}
                  onClick={() => {
                    telegramService.haptic('light');
                    onChoose(row.askerId);
                  }}
                  className="flex min-h-[64px] w-full items-center gap-3 rounded-zine border border-zine-border/70 bg-zine-card px-3.5 py-2.5 text-left transition-transform active:scale-[0.98] cursor-pointer"
                >
                  <ChatAvatar
                    src={avatarOf(row.askerId, row.avatarUrl)}
                    name={row.name}
                    userId={row.askerId}
                    size="w-11 h-11 text-body"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-bold text-zine-ink">{row.name}</p>
                    <p className="text-cap text-zine-inkMuted">Открыть переписку</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-cap text-zine-inkMuted">
                    <span>{hhmm(row.updatedAt)}</span>
                    <ChevronRight size={18} />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-zine bg-zine-card p-5 text-center">
              <div className="mx-auto mb-2.5 grid h-11 w-11 place-items-center rounded-full bg-zine-terracotta/10 text-zine-terracotta">
                <MessageCircle size={22} />
              </div>
              <p className="text-body font-semibold text-zine-ink">Вопросов пока нет</p>
              <p className="mt-1 text-sm2 text-zine-inkMuted">
                Когда кто-то напишет по сходке, переписка появится здесь.
              </p>
            </div>
          )
        )}

        {/* Открытая переписка (общий чат или личный вопрос) */}
        {thread && <>
          {(askerId !== undefined || thread.peerName) && (
            <div className="flex items-center gap-2.5 rounded-zine-sm bg-zine-card/60 px-2.5 py-2">
              {askerId !== undefined && (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    onChoose();
                  }}
                  aria-label="Все вопросы"
                  className="flex min-h-[44px] items-center gap-0.5 pr-1.5 font-bold text-sm2 text-zine-terracotta active:opacity-70 cursor-pointer"
                >
                  <ChevronLeft size={19} />
                  <span>Все вопросы</span>
                </button>
              )}
              {thread.peerName && (
                <button
                  type="button"
                  onClick={() => handleOpenProfile(thread.peerId ?? askerId)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-80 cursor-pointer"
                >
                  <ChatAvatar
                    src={avatarOf(thread.peerId ?? askerId, thread.peerAvatarUrl)}
                    name={thread.peerName}
                    userId={thread.peerId ?? askerId}
                    size="w-9 h-9 text-sm2"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm2 font-bold text-zine-ink">{thread.peerName}</span>
                    <span className="block text-cap text-zine-inkMuted">Личная переписка</span>
                  </span>
                </button>
              )}
            </div>
          )}

          {earlier && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadEarlier}
                disabled={loadingEarlier}
                className="min-h-[44px] rounded-full bg-zine-card px-4 text-sm2 font-bold text-zine-terracotta active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-50"
              >
                {loadingEarlier ? 'Загружаю…' : 'Предыдущие сообщения'}
              </button>
            </div>
          )}

          {!messages.length && (
            <div className="rounded-zine bg-zine-card p-5 text-center">
              <div className="mx-auto mb-2.5 grid h-11 w-11 place-items-center rounded-full bg-zine-sage/15 text-zine-sage">
                <MessageCircle size={22} />
              </div>
              <p className="text-sm2 text-zine-ink leading-relaxed">
                {kind === 'group'
                  ? 'Здесь можно договориться, где встретиться, или предупредить, что опаздываешь.'
                  : thread.canSend
                    ? 'Уточни у организатора всё, что поможет решить, идти ли на сходку.'
                    : data?.chatPaused
                      ? 'Чат сейчас на проверке у модератора.'
                      : 'Сходка уже закончилась, поэтому новый вопрос задать нельзя.'}
              </p>
            </div>
          )}

          {messages.length > 0 && (
            <div className="space-y-1 pb-1">
              {!data?.chatPaused && (
                <p className="text-center text-[11px] text-zine-inkMuted">
                  {thread.canSend
                    ? 'Смахни влево для ответа · Нажми для реакции'
                    : 'Удерживай или нажми на сообщение для реакции'}
                </p>
              )}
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
                const canSwipeReply = Boolean(thread.canSend && !data?.chatPaused);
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
                              src={avatarOf(m.senderId, m.avatarUrl)}
                              name={m.name}
                              userId={m.senderId}
                              size="w-8 h-8 text-cap"
                              onClick={() => handleOpenProfile(m.senderId)}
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
                              onTouchMove={(e) => handleBubbleTouchMove(m, canSwipeReply, e)}
                              onTouchEnd={() => handleBubbleTouchEnd(m)}
                              onTouchCancel={() => handleBubbleTouchEnd(m)}
                              onContextMenu={(e) => {
                                if (data?.chatPaused) return;
                                e.preventDefault();
                                telegramService.haptic('medium');
                                setActiveMessageId(m.id);
                              }}
                              onClick={() => {
                                if (data?.chatPaused) return;
                                if (suppressClickRef.current) {
                                  suppressClickRef.current = false;
                                  return;
                                }
                                telegramService.haptic('light');
                                setActiveMessageId((curr) => (curr === m.id ? null : m.id));
                              }}
                              onKeyDown={(e) => {
                                if (!data?.chatPaused && (e.key === 'Enter' || e.key === ' ')) {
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
                              {!m.mine && !sameAsPrev && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenProfile(m.senderId);
                                  }}
                                  className="mb-0.5 block max-w-full truncate text-left text-cap font-bold text-zine-terracotta active:opacity-70 cursor-pointer"
                                >
                                  {m.name}
                                </button>
                              )}
                              {m.replyTo && (
                                <div className="mb-1.5 rounded-r-lg border-l-2 border-zine-terracotta/70 bg-black/[0.04] dark:bg-white/[0.07] px-2.5 py-1">
                                  <p className="truncate text-[11px] font-bold text-zine-terracotta">{m.replyTo.senderName}</p>
                                  <p className="truncate text-cap text-zine-inkMuted">{m.replyTo.text}</p>
                                </div>
                              )}
                              <p className="whitespace-pre-wrap break-words text-body leading-snug text-zine-ink">{m.text}</p>
                              <p className="mt-1 text-right text-[11px] leading-none text-zine-inkMuted">{hhmm(m.createdAt)}</p>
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
                              kind === 'group' && !m.mine && thread.canSend && !data?.chatPaused && (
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
                                  disabled={Boolean(data?.chatPaused)}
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
                          {isActive && !data?.chatPaused && (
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
                                      setReporting(m);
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
              kind="meetup"
              variant={donateVariant}
              onOpen={() => setDonateSheetOpen(true)}
              onLater={() => setDonateDismissed(true)}
            />
          )}
          <div ref={bottom} />
        </>}
      </div>
    </BottomSheet>
    {donateSheetOpen && (
      <ChatDonateSheet
        kind="meetup"
        variant={donateVariant}
        onClose={() => setDonateSheetOpen(false)}
        onSnoozed={() => setDonateDismissed(true)}
      />
    )}
    {reporting && (
      <ReportSheet
        targetType="user"
        targetId={reporting.senderId}
        targetName={reporting.name}
        onClose={() => setReporting(null)}
        onReported={() => {
          setOlder((items) => items.filter((m) => m.senderId !== reporting.senderId));
          void refresh();
        }}
        submit={async (reason, comment) => {
          const excerpt = `Сообщение по сходке «${data?.title || eventTitle || ''}»: ${reporting.text}`;
          return api.report('user', reporting.senderId, reason, [comment, excerpt].filter(Boolean).join('\n').slice(0, 500));
        }}
        successText="Жалоба отправлена. Сообщения этого человека будут скрыты."
      />
    )}
  </>;
}

export interface MeetupChatToastData {
  eventId: string;
  eventTitle: string;
  senderName: string;
  preview: string;
  replyToMe?: boolean;
}

export const MeetupChatToast: React.FC<{
  toast: MeetupChatToastData | null;
  onOpen: (toast: MeetupChatToastData) => void;
  onDismiss: () => void;
}> = ({ toast, onOpen, onDismiss }) => (
  <AnimatePresence>
    {toast && (
      <motion.div
        key={`${toast.eventId}:${toast.preview}`}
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
        <div className="flex items-center gap-2.5 rounded-zine border-2 border-zine-sage/60 bg-zine-cardElevated p-2.5 shadow-zine-float">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('medium');
              onOpen(toast);
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-80 cursor-pointer"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zine-sage/15 text-zine-sage">
              {toast.replyToMe ? <Reply size={20} /> : <MessageCircle size={20} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm2 font-bold text-zine-ink">
                {toast.replyToMe ? `↩️ ${toast.senderName} отвечает тебе` : `💬 ${toast.senderName} · ${toast.eventTitle}`}
              </span>
              <span className="block truncate text-cap text-zine-inkMuted">
                {toast.replyToMe ? `${toast.eventTitle}: ${toast.preview}` : (toast.preview || 'Нажми, чтобы открыть чат сходки')}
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

function formatChatTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk' }) ===
    now.toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk' });
  if (sameDay) {
    return date.toLocaleTimeString('ru-RU', { timeZone: 'Europe/Minsk', hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk', day: 'numeric', month: 'short' });
}

export const MeetupChatsListSheet: React.FC<{
  summary: MeetupChatsSummary;
  onOpenChat: (eventId: string) => void;
  onOpenEvents: () => void;
  onClose: () => void;
}> = ({ summary, onOpenChat, onOpenEvents, onClose }) => {
  const threads: MeetupChatSummaryItem[] = Object.values(summary.threads || {}).sort((a, b) => {
    if ((a.unreadCount > 0) !== (b.unreadCount > 0)) return a.unreadCount > 0 ? -1 : 1;
    return (new Date(b.lastMessageAt).getTime() || 0) - (new Date(a.lastMessageAt).getTime() || 0);
  });

  return (
    <BottomSheet title="Чаты сходок" onClose={onClose}>
      {threads.length === 0 ? (
        <div className="py-7 text-center space-y-2.5">
          <div className="text-[42px] leading-none" aria-hidden>💬</div>
          <p className="font-serif font-bold text-lead text-zine-ink">В чатах сходок пока тихо</p>
          <p className="text-sm2 text-zine-inkMuted">
            Когда ты запишешься на встречу и там начнут общаться, все переписки появятся прямо здесь.
          </p>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onClose();
              onOpenEvents();
            }}
            className="mt-2 w-full min-h-[48px] px-5 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer"
          >
            Посмотреть сходки
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {threads.map((t) => {
            const unread = t.unreadCount > 0;
            return (
              <button
                key={t.eventId}
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  onClose();
                  onOpenChat(t.eventId);
                }}
                className={`w-full min-h-[64px] p-3.5 rounded-zine-sm border flex items-center gap-3 text-left active:scale-[0.98] transition-transform cursor-pointer ${
                  unread
                    ? 'bg-zine-terracotta/10 border-zine-terracotta/40'
                    : 'bg-zine-card border-zine-border'
                }`}
              >
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${
                    unread ? 'bg-zine-terracotta text-white' : 'bg-zine-sage/15 text-zine-sage'
                  }`}
                >
                  {t.replyToMe ? <Reply size={20} /> : <MessageCircle size={20} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm2 font-bold text-zine-ink">{t.eventTitle}</span>
                    <span className="shrink-0 text-xs text-zine-inkMuted tabular-nums">{formatChatTime(t.lastMessageAt)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-zine-inkMuted">
                      {t.replyToMe
                        ? `↩️ ${t.lastMessageSenderName}: ${t.lastMessagePreview}`
                        : `${t.lastMessageSenderName}: ${t.lastMessagePreview}`}
                    </span>
                    {unread && (
                      <span className="shrink-0 min-w-5 px-1.5 py-0.5 rounded-full bg-zine-terracotta text-white text-xs font-extrabold text-center tabular-nums leading-none">
                        {t.unreadCount > 99 ? '99+' : t.unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </BottomSheet>
  );
};

export interface HostJoinItem {
  key: string;
  eventId: string;
  eventTitle: string;
  participantId: number;
  participantName: string;
  participantAvatar?: string;
  guests: number;
  pending: boolean;
  joinedAt?: string;
  isUnseen: boolean;
}

export const HostJoinToast: React.FC<{
  join: HostJoinItem | null;
  onOpen: (join: HostJoinItem) => void;
  onDismiss: () => void;
}> = ({ join, onOpen, onDismiss }) => (
  <AnimatePresence>
    {join && (
      <motion.div
        key={join.key}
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
        <div className="flex items-center gap-2.5 rounded-zine border-2 border-zine-terracotta/60 bg-zine-cardElevated p-2.5 shadow-zine-float">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('medium');
              onOpen(join);
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-80 cursor-pointer"
          >
            {join.participantAvatar ? (
              <img
                src={thumb(join.participantAvatar)}
                alt={join.participantName}
                className="h-11 w-11 shrink-0 rounded-full object-cover border border-zine-border"
              />
            ) : (
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zine-terracotta/15 text-[18px]">
                {join.pending ? '📝' : '🙌'}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm2 font-bold text-zine-ink">
                {join.pending
                  ? `📝 Заявка от ${join.participantName}`
                  : `🙌 ${join.participantName}${join.guests > 0 ? ` +${join.guests}` : ''} идёт на твою сходку`}
              </span>
              <span className="block truncate text-cap text-zine-inkMuted">
                «{join.eventTitle}» · нажми, чтобы открыть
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

export const HostJoinsSheet: React.FC<{
  items: HostJoinItem[];
  onOpenEvent: (eventId: string) => void;
  onOpenChat: (eventId: string) => void;
  onClose: () => void;
}> = ({ items, onOpenEvent, onOpenChat, onClose }) => (
  <BottomSheet title="Новые участники на сходках" onClose={onClose}>
    {items.length === 0 ? (
      <div className="py-7 text-center space-y-2">
        <div className="text-[42px] leading-none" aria-hidden>🙌</div>
        <p className="font-serif font-bold text-lead text-zine-ink">Пока новых записей нет</p>
        <p className="text-sm2 text-zine-inkMuted">
          Когда кто-то присоединится к твоей сходке, здесь появится уведомление.
        </p>
      </div>
    ) : (
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.key}
            className={`p-3 rounded-zine-sm border flex items-center justify-between gap-2.5 ${
              item.isUnseen
                ? 'bg-zine-terracotta/10 border-zine-terracotta/40'
                : 'bg-zine-card border-zine-border'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                onClose();
                onOpenEvent(item.eventId);
              }}
              className="min-w-0 flex-1 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
            >
              {item.participantAvatar ? (
                <img
                  src={thumb(item.participantAvatar)}
                  alt={item.participantName}
                  className="h-11 w-11 shrink-0 rounded-full object-cover border border-zine-border"
                />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zine-terracotta/15 text-[18px]">
                  {item.pending ? '📝' : '🙌'}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm2 font-bold text-zine-ink">
                    {item.participantName}{item.guests > 0 ? ` +${item.guests}` : ''}
                  </span>
                  {item.isUnseen && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold leading-none">
                      нов.
                    </span>
                  )}
                </span>
                <span className="block truncate text-xs text-zine-inkMuted">
                  {item.pending ? '📝 Ждёт подтверждения · ' : '🙌 Идёт · '}«{item.eventTitle}»
                </span>
                {item.joinedAt && (
                  <span className="block text-[11px] text-zine-inkMuted/80">
                    {formatChatTime(item.joinedAt)}
                  </span>
                )}
              </span>
            </button>
            {!item.pending ? (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  onClose();
                  onOpenChat(item.eventId);
                }}
                className="shrink-0 min-h-[44px] px-3 rounded-zine-sm bg-zine-paper border border-zine-border text-xs font-bold text-zine-ink active:scale-[0.98] transition-transform cursor-pointer"
              >
                💬 Чат
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  onClose();
                  onOpenEvent(item.eventId);
                }}
                className="shrink-0 min-h-[44px] px-3 rounded-zine-sm bg-zine-terracotta text-white text-xs font-bold active:scale-[0.98] transition-transform cursor-pointer"
              >
                Открыть
              </button>
            )}
          </div>
        ))}
      </div>
    )}
  </BottomSheet>
);

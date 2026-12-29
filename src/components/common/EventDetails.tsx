import { ui } from '../../i18n/translate';
import { getLanguage } from '../../i18n/language';
import { eventBadge } from '../../i18n/eventLabels';
import { MeetupInterest } from './MeetupInterest';
import { HostTimeRequestsCard, TimeRequestSheet, timeRequestShort } from './TimeRequestSheet';
import { useAnalyticsView } from '../../analytics/hooks';
import React, { useEffect, useRef, useState } from 'react';
import { thumb } from '../../utils/thumb';
import { Check, ChevronDown, ChevronRight, Clock, MapPin, Users, Send, Share2, Navigation, Loader2, UserMinus, Pencil, Minus, Plus, Edit2, Trash2, Repeat2, MessageCircle, MessagesSquare, ExternalLink } from 'lucide-react';
import { AppEvent, JoinOptions, MeetupChatKind, eventCategoryOf, EVENT_TAGS, companyNote, SUPPORT_RULES, audienceLabel, isGathering, isUnclaimedExternal } from '../../types';
import { HelpLine } from './HelpLine';
import { telegramService } from '../../services/telegram';
import { formatEventDate } from '../../screens/MapScreen';
import { ReportSheet } from './ReportSheet';
import { JoinSheet } from './JoinSheet';
import { MeetupChatSheet } from './MeetupChatSheet';
import { MEETUP_TEXTS, priceLabel } from '../../texts/meetups';
import { photoSrc } from './PhotoPicker';
import { PhotoLightbox } from './PhotoLightbox';
import { useOpenUser } from '../../context/openUser';
import { useIsAdmin, EVENT_DELETED } from '../../context/admin';
import { formatEventLocation } from '../../config/belarusCities';
import { confirmAttendance, EVENT_UPDATED, EVENT_EDIT, repeatEvent } from '../../context/eventUpdates';
import { HostBadges } from './HostBadges';
import { EVENT_MESSAGE_TEXTS as EM } from '../../texts/eventMessage';
import { api } from '../../services/api';
import { BottomSheet } from '../ui/BottomSheet';
import { BringBuddySheet } from './BuddySheets';
import { BUDDY_TEXTS } from '../../texts/buddies';
import { NEARBY_TEXTS } from '../../texts/nearby';
import { toast } from 'sonner';
import { EventLikeButton } from './EventLikeButton';

/**
 * Подробности сходки: когда, где, сколько идёт, кнопки «Пойду!», «Позвать друзей» и «Организатору»
 */
// Строка «Идут: 7 из 10 · 3 компании · 👶 2»
export const eventPeopleLine = (ev: AppEvent) => {
  const groups = ev.groupsCount ?? ev.participantsCount;
  return [
    isGathering(ev) ? MEETUP_TEXTS.gathering(ev.participantsCount || 1) : `Идут: ${ev.participantsCount || 1}${ev.maxParticipants ? ` из ${ev.maxParticipants}` : ''}`,
    groups && groups < ev.participantsCount ? `${groups} ${groups === 1 ? 'компания' : groups < 5 ? 'компании' : 'компаний'}` : '',
    ev.withKidsCount ? `👶 ${ev.withKidsCount}` : ''
  ]
    .filter(Boolean)
    .join(' · ');
};

// 1 место, 2 места, 5 мест
export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many;
};

// «сегодня», «завтра», «через 3 дня» — по календарным дням
export const relativeDay = (iso: string) => {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date(iso)) - day(new Date())) / 86400000);
  if (diff < 0) return ui('уже прошла');
  if (diff === 0) return ui('сегодня');
  if (diff === 1) return ui('завтра');
  if (diff === 2) return ui('послезавтра');
  if (getLanguage() === 'be') return `праз ${diff} ${plural(diff, 'дзень', 'дні', 'дзён')}`;
  return `через ${diff} ${plural(diff, 'день', 'дня', 'дней')}`;
};

const Avatar: React.FC<{ src?: string; name: string; size?: string }> = ({ src, name, size = 'w-12 h-12' }) =>
  src ? (
    <img src={src} alt={name} className={`${size} rounded-full object-cover bg-zine-card shrink-0`} loading="lazy" />
  ) : (
    <span className={`${size} rounded-full bg-zine-card text-zine-inkMuted font-bold flex items-center justify-center shrink-0`}>{name.slice(0, 1)}</span>
  );

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => <h4 className="mb-2 text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{children}</h4>;

export const EventDetails: React.FC<{
  event: AppEvent;
  entryPoint?: 'bottom_notice';
  // options — с кем идёшь; null — «Не пойду»
  onJoin: (options: JoinOptions | null) => Promise<unknown> | void;
  onJoinIntent?: () => void;
  onReported?: () => void;
  openBuddy?: boolean; // «Позвать ещё» от бота: сразу открыть «👯 Позвать с собой»
  openAttendance?: boolean; // «Нет, отмечу» от бота: сразу к списку «Кто пришёл»
  openClaim?: boolean; // startapp=claim_<id>: сразу открыть окно «Забрать встречу себе»
}> = ({ event: eventProp, onJoin, onJoinIntent, onReported, openBuddy, openAttendance, openClaim, entryPoint }) => {
  // «Точно приду» или отказ участнику нажали здесь: шторка на карте держит свою копию сходки, поэтому ответ сервера подмешиваем сами.
  // Пришла новая сходка сверху — своя копия больше не нужна
  useAnalyticsView('gulyai_meetup_opened', eventProp.id, { entry_point: entryPoint, meetup_id: eventProp.id });
  const [localEvent, setLocalEvent] = useState<AppEvent | null>(null);
  useEffect(() => {
    setLocalEvent(null);
    setPhotoViewerIndex(null);
    setByRequestInfoOpen(false);
    setComfortOpen(false);
    setIsTimeRequestOpen(false);
  }, [eventProp]);
  const [photoViewerIndex, setPhotoViewerIndex] = useState<number | null>(null);
  const [byRequestInfoOpen, setByRequestInfoOpen] = useState(false);
  const [comfortOpen, setComfortOpen] = useState(false);
  const [isTimeRequestOpen, setIsTimeRequestOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [removing, setRemoving] = useState<{ telegramId: number; name: string } | null>(null);
  const [counting, setCounting] = useState<{ telegramId: number; name: string; people: number } | null>(null); // «По записи»: сколько человек
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [noShowBusy, setNoShowBusy] = useState<number | null>(null);
  const [isAttendanceSaving, setIsAttendanceSaving] = useState(false);
  const attendanceRef = useRef<HTMLDivElement>(null);
  const event = localEvent && localEvent.id === eventProp.id ? { ...eventProp, ...localEvent } : eventProp;
  const unclaimedExt = isUnclaimedExternal(event);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [isBuddyOpen, setIsBuddyOpen] = useState(false);
  const [isClaimOpen, setIsClaimOpen] = useState(false);
  useEffect(() => {
    if (openClaim && unclaimedExt && !event.external?.myClaimPending) setIsClaimOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openClaim, event.id]);
  const cat = eventCategoryOf(event);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isMessageOpen, setIsMessageOpen] = useState(false);
  const [chatKind, setChatKind] = useState<MeetupChatKind | null>(null);
  useEffect(() => setChatKind(null), [event.id]);
  const openUser = useOpenUser();
  const isAdmin = useIsAdmin();
  const [isAdminDeleteOpen, setIsAdminDeleteOpen] = useState(false);
  const isCreator = Number(event.creator?.telegramId) === Number(telegramService.getUser()?.id);
  const [isDeleting, setIsDeleting] = useState(false);
  // Своя сходка: удалить отсюда же. Списки и открытые шторки уберут её по EVENT_DELETED.
  // Если уже кто-то записался — сначала предлагаем передать сходку: раньше единственный способ «не пойти»
  // был удалить её для всех (так пропадали почти все сходки, собранные ботом из «Хочу сходить»)
  const deleteOwn = async () => {
    if (isDeleting) return;
    const upcoming = new Date(event.dateTime).getTime() > Date.now();
    const heir = upcoming ? others.find((p) => !(p.pending ?? (event.byRequest && !p.approved))) : undefined;
    if (heir) {
      telegramService.haptic('warning');
      const title = event.title.length > 60 ? `${event.title.slice(0, 59)}…` : event.title;
      const choice = await telegramService.choose(MEETUP_TEXTS.leaveAsk(title, heir.name), [
        { id: 'handover', text: MEETUP_TEXTS.leaveHandover(heir.name) },
        { id: 'delete', text: MEETUP_TEXTS.leaveDelete, destructive: true }
      ]);
      if (!choice) return;
      if (choice === 'handover') {
        setIsDeleting(true);
        try {
          const res = await api.handoverEvent(String(event.id));
          telegramService.haptic('success');
          if (res.event?.id) window.dispatchEvent(new CustomEvent<AppEvent>(EVENT_UPDATED, { detail: res.event }));
          onReported?.();
          telegramService.alert(MEETUP_TEXTS.handedOver(res.newHost));
        } catch (err: any) {
          telegramService.alert(err?.message || MEETUP_TEXTS.handoverFailed);
        } finally {
          setIsDeleting(false);
        }
        return;
      }
    } else if (!(await telegramService.confirm(`Удалить сходку «${event.title}»?`, { destructive: true }))) return;
    setIsDeleting(true);
    try {
      await api.deleteEvent(String(event.id));
      telegramService.haptic('success');
      window.dispatchEvent(new CustomEvent<string>(EVENT_DELETED, { detail: String(event.id) }));
      onReported?.();
    } catch (err: any) {
      telegramService.alert(err?.message || 'Ошибка удаления');
    } finally {
      setIsDeleting(false);
    }
  };
  const isFull = !event.isJoined && Boolean(event.maxParticipants) && (event.participantsCount || 1) >= event.maxParticipants;
  const notForMe = !event.isJoined ? event.notForMe : undefined;
  // Сходка началась: организатор отмечает, кто не пришёл; подтверждать и убирать уже незачем
  const isStarted = new Date(event.dateTime).getTime() <= Date.now();
  // «По записи»: подтверждённую запись меняет только организатор
  const myPending = event.myPending ?? (event.isJoined && event.byRequest && !event.myApproved && !isCreator);
  const approvedLock = Boolean(event.byRequest && event.myApproved && !isCreator);
  const chatExpiresAt = event.chatExpiresAt
    ? new Date(event.chatExpiresAt).getTime()
    : new Date(event.dateTime).getTime() + ((event.durationMinutes || 120) + 48 * 60) * 60_000;
  const chatOpen = Number.isFinite(chatExpiresAt) && chatExpiresAt > Date.now();
  const canUseGroupChat = chatOpen && (isCreator || (Boolean(event.isJoined) && !myPending));
  const canAskHost = chatOpen && !unclaimedExt && !isCreator && !notForMe && (!event.isJoined || myPending);
  const openChat = (kind: MeetupChatKind) => {
    telegramService.haptic('light');
    setChatKind(kind);
  };
  // Ответ сервера после действий организатора: обновляем здесь и в остальных экранах
  const applyUpdate = (updated: AppEvent) => {
    const merged = { ...event, ...updated, id: event.id };
    setLocalEvent(merged);
    window.dispatchEvent(new CustomEvent<AppEvent>(EVENT_UPDATED, { detail: merged }));
  };

  const [lat, lng] = event.coordinates || [0, 0];
  const routeUrl = `https://yandex.by/maps/?rtext=~${lat},${lng}&rtt=pd`;
  const myNote = companyNote(event.myGuests, event.myWithKids);
  const taken = event.participantsCount || 1;
  const left = event.maxParticipants ? Math.max(0, event.maxParticipants - taken) : null;
  // Кто идёт, кроме организатора (сервер присылает всех)
  const others = (event.participants || []).filter((p) => Number(p.telegramId) !== Number(event.creator?.telegramId));
  // «👯 идут вместе»: пришли по приглашению знакомого
  const buddyNames = (event.participants || []).filter((p) => p.buddy).map((p) => p.name);
  // «👯 Позвать с собой» отключено по решению Миши — главная кнопка «Пойду!» на всю ширину
  const canBringBuddy = false;
  // «Нет, отмечу» из бота: прокрутить к списку «Кто пришёл»
  useEffect(() => {
    if (!openAttendance || !isCreator || !isStarted) return;
    const t = setTimeout(() => attendanceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAttendance]);
  useEffect(() => {
    if (openBuddy && canBringBuddy) setIsBuddyOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openBuddy]);
  const renderBuddyButton = (fullWidth = false) =>
    canBringBuddy && (
      <button
        onClick={() => {
          telegramService.haptic('selection');
          setIsBuddyOpen(true);
        }}
        className={`${
          fullWidth ? 'w-full h-12 px-3' : 'flex-1 min-w-0 h-14 px-2'
        } rounded-zine-sm border-2 border-zine-terracotta text-zine-terracotta text-body font-bold whitespace-nowrap flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer`}
      >
        {/* В узкой паре кнопок на экранах <380px прячем 👯, чтобы надпись влезла целиком */}
        <span aria-hidden className={fullWidth ? 'mr-1.5' : 'mr-1.5 max-[379px]:hidden'}>👯</span>
        <span className="truncate">{BUDDY_TEXTS.bringBuddy.replace('👯', '').trim()}</span>
      </button>
    );
  const buddyButton = renderBuddyButton(false);
  const moreGroups = Math.max(0, (event.groupsCount ?? event.participantsCount) - 1 - others.length);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm2 text-zine-inkMuted">Нравится идея? Сохрани сходку или поделись с друзьями</p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              telegramService.shareEvent(event);
            }}
            aria-label="Поделиться сходкой"
            className="shrink-0 w-14 h-14 rounded-full flex items-center justify-center border border-zine-border bg-zine-paper text-zine-ink shadow-sm active:scale-[0.98] transition-transform cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta"
          >
            <Share2 size={22} />
          </button>
          <EventLikeButton event={event} />
        </div>
      </div>
      {/* Фото сходки листаются пальцем */}
      {event.photos && event.photos.length > 0 && (
        <div className="-mx-5 mb-4 px-5 flex gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-5">
          {event.photos.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setPhotoViewerIndex(i);
              }}
              onTouchStart={(e) => {
                if (e.touches.length >= 2) {
                  e.stopPropagation();
                  telegramService.haptic('light');
                  setPhotoViewerIndex(i);
                }
              }}
              aria-label={`Открыть фото ${i + 1}`}
              className={`${event.photos!.length > 1 ? 'w-[85%]' : 'w-full'} shrink-0 snap-start aspect-[4/3] rounded-zine bg-zine-card overflow-hidden cursor-zoom-in active:scale-[0.99] transition-transform`}
            >
              <img
                src={photoSrc(url)}
                alt=""
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}

      {photoViewerIndex !== null && event.photos && event.photos.length > 0 && (
        <PhotoLightbox
          photos={event.photos.map(photoSrc)}
          index={photoViewerIndex}
          alt={event.title}
          onClose={() => setPhotoViewerIndex(null)}
        />
      )}

      {isAdmin && event.isHidden && (
        <div className="mb-3 p-3 rounded-zine-sm border border-zine-danger/40 bg-zine-danger/10 text-sm2 font-semibold text-zine-danger">
          🙈 Сходка сейчас скрыта из общей ленты (жалобы, стоп-слова или решение модератора)
        </div>
      )}

      {event.isOfficial && <p className="text-sm2 font-bold text-zine-terracotta">⭐ Тут рады новичкам</p>}

      {/* Категория и пометки */}
      <div className={`${event.isOfficial ? 'mt-2' : ''} flex flex-wrap gap-1.5`}>
        {cat && (
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm2 font-semibold ${cat.badgeBg} ${cat.badgeText}`}>
            {cat.emoji} {cat.label}
          </span>
        )}
        {audienceLabel(event) && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-blush/20 text-zine-ink">{audienceLabel(event)}</span>
        )}
        {(event.tags || []).map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-card text-zine-ink">
            {EVENT_TAGS[t].emoji} {EVENT_TAGS[t].label}
          </span>
        ))}
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-card text-zine-ink">{priceLabel(event, true)}</span>
        {event.weekly && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-sage/15 text-zine-sage">
            <span aria-hidden>🔁</span>
            <span>{event.weeklyLabel || 'Каждую неделю'}</span>
          </span>
        )}
        {event.welcomesSolo && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-sage/15 text-zine-sage">
            <span aria-hidden>🤝</span>
            <span>Встречу новичков</span>
          </span>
        )}
        {event.byRequest && (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-terracotta/10 text-zine-terracotta">{MEETUP_TEXTS.byRequestBadge}</span>
        )}
        {(event.badges || []).map((b) => (
          <span key={b} className="inline-flex items-center px-3 py-1 rounded-full text-sm2 font-semibold bg-zine-card text-zine-ink">
            {eventBadge(b, event.extras)}
          </span>
        ))}
      </div>

      {/* Когда, где, кто идёт — одним списком */}
      <div className="mt-4 rounded-zine border border-zine-border divide-y divide-zine-border">
        <div className="px-4 py-3 flex items-center gap-3">
          <Clock size={19} className="shrink-0 text-zine-terracotta" />
          <span className="text-body text-zine-ink">
            <b>{formatEventDate(event.dateTime)}</b>
            <span className="text-zine-inkMuted"> · {relativeDay(event.dateTime)}</span>
            {event.durationMinutes ? <span className="text-zine-inkMuted"> · {MEETUP_TEXTS.duration(event.durationMinutes)}</span> : null}
            {event.weekly && (
              <span className="block mt-0.5 text-sm2 font-semibold text-zine-sage">
                🔁 Регулярная встреча: {(event.weeklyLabel || 'каждую неделю').toLowerCase()}
                {isCreator ? ' · следующую дату бот предложит в 1 тап' : ''}
              </span>
            )}
          </span>
        </div>
        {!isCreator && !event.isJoined && !isStarted && !notForMe && !unclaimedExt && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              setIsTimeRequestOpen(true);
            }}
            className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer active:scale-[0.99] transition-transform ${
              event.myTimeRequest ? 'bg-zine-sage/10 text-zine-sage' : 'bg-zine-card/60 text-zine-terracotta'
            }`}
          >
            <span className="min-w-0 text-sm2 font-semibold leading-snug">
              {event.myTimeRequest
                ? `🕒 Твоё пожелание: ${timeRequestShort(event.myTimeRequest.slot)} · изменить`
                : '🕒 Хочется, но время не подходит?'}
            </span>
            <ChevronRight size={17} className="shrink-0 opacity-80" aria-hidden="true" />
          </button>
        )}
        <button onClick={() => lat && telegramService.openLink(routeUrl)} className="w-full px-4 py-3 flex items-center gap-3 text-left cursor-pointer">
          <MapPin size={19} className="shrink-0 text-zine-terracotta" />
          <span className="min-w-0 text-body text-zine-ink underline decoration-zine-border underline-offset-4">
            {formatEventLocation(event, { alwaysShowCity: true })}
          </span>
        </button>
      </div>

      {/* «По записи»: что это значит и что делать — своё для организатора, нового человека, заявки и подтверждённой записи */}
      {event.byRequest && (
        <div className="mt-4 rounded-zine-sm border-2 border-zine-terracotta/40 bg-zine-terracotta/10">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              setByRequestInfoOpen((v) => !v);
            }}
            aria-expanded={byRequestInfoOpen}
            className="w-full min-h-[48px] px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <span className="text-body font-bold text-zine-ink">{MEETUP_TEXTS.byRequestInfoTitle}</span>
            <ChevronDown size={20} className={`shrink-0 text-zine-inkMuted transition-transform ${byRequestInfoOpen ? 'rotate-180' : ''}`} />
          </button>
          <div className={`grid transition-all duration-200 ${byRequestInfoOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
            <div className="overflow-hidden">
              <p className="px-3.5 pb-3.5 text-sm2 text-zine-ink">
                {isCreator
                  ? MEETUP_TEXTS.byRequestInfoHost
                  : approvedLock
                    ? MEETUP_TEXTS.byRequestInfoApproved
                    : event.isJoined
                      ? MEETUP_TEXTS.byRequestInfoPending(event.creator?.username || '')
                      : MEETUP_TEXTS.byRequestInfoGuest}
              </p>
            </div>
          </div>
        </div>
      )}

      {unclaimedExt && event.external?.url && (
        <div className="mt-4 p-4 rounded-zine border-2 border-dashed border-zine-mustard/70 bg-zine-mustard/15">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 w-5 h-5 shrink-0 rounded-full bg-zine-ink text-zine-paper text-[12px] font-extrabold leading-none flex items-center justify-center" aria-hidden>@</span>
            <p className="min-w-0 flex-1 text-body font-bold text-zine-ink leading-snug">
              {MEETUP_TEXTS.externalBannerTitle(event.external.authorHandle, event.external.authorName)}
            </p>
          </div>
          <p className="mt-1.5 text-sm2 text-zine-inkMuted">{MEETUP_TEXTS.externalBannerText}</p>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('medium');
              telegramService.openLink(event.external!.url);
            }}
            className="mt-3 w-full min-h-[48px] px-4 rounded-zine-sm bg-zine-ink text-zine-paper text-body font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <ExternalLink size={18} className="shrink-0" />
            <span>{MEETUP_TEXTS.externalOpenPost}</span>
          </button>
        </div>
      )}

      {event.welcome && <p className="font-bold text-sm2 text-zine-sage">🤝 {event.creator.name} · «{event.welcome}»</p>}
      {isCreator && <HostTimeRequestsCard event={event} joinedCount={others.length} isStarted={isStarted} />}
      <MeetupInterest event={event} host={isCreator} full={isFull}/>
      {event.description && (
        <section className="mt-5">
          <SectionTitle>О сходке</SectionTitle>
          <p className="text-body text-zine-ink whitespace-pre-line">{event.description}</p>
        </section>
      )}

      {/* Кто идёт: организатор, участники и свободные места */}
      <section className="mt-5">
        <SectionTitle>{unclaimedExt ? MEETUP_TEXTS.externalCompanionsTitle : 'Кто идёт'}</SectionTitle>
        {unclaimedExt ? (
          others.length === 0 ? (
            <p className="text-sm2 text-zine-inkMuted">{MEETUP_TEXTS.externalCompanionsEmpty}</p>
          ) : null
        ) : (
        <div>
        <div className="flex items-center gap-3">
          {/* Нажать на организатора — его анкета. Значки — рядом с именем, чтобы «организатор · провёл N сходок» не обрезалось;
              строка под именем переносится, а не режется. div, а не button: внутри кнопка значков */}
          <div
            role="button"
            tabIndex={isCreator ? -1 : 0}
            aria-disabled={isCreator}
            onClick={() => !isCreator && openUser(Number(event.creator.telegramId))}
            onKeyDown={(e) => {
              if (!isCreator && (e.key === 'Enter' || e.key === ' ')) openUser(Number(event.creator.telegramId));
            }}
            className={`min-w-0 flex-1 flex items-center gap-3 text-left ${isCreator ? '' : 'cursor-pointer'}`}
          >
            <Avatar src={thumb(event.creator?.avatarUrl)} name={event.creator?.name || '?'} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="min-w-0 text-body font-bold text-zine-ink truncate">{isCreator ? 'Ты' : event.creator?.name}</span>
                <HostBadges host={event.host} compact />
              </span>
              <span className="block text-sm2 text-zine-inkMuted">
                {event.host?.held ? `организатор · ${MEETUP_TEXTS.hostedShort(event.host.held)}` : 'собирает сходку'}
                {event.host?.excellent ? ` · 😍 ${event.host.excellent}` : ''}
                {event.host?.followers ? ` · 🔔 ${event.host.followers}` : ''}
              </span>
            </span>
          </div>
          {event.creator?.username && !isCreator && (
            <button
              onClick={() => {
                telegramService.haptic('medium');
                telegramService.openChat(event.creator.username);
              }}
              className="h-10 px-4 shrink-0 rounded-full bg-zine-card text-zine-ink text-sm2 font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Send size={16} /> Написать
            </button>
          )}
        </div>
        {!isCreator && Number(event.creator?.telegramId) > 0 && (
          <HostFollowButton
            hostId={Number(event.creator.telegramId)}
            hostName={event.creator?.name || ''}
            following={Boolean(event.isFollowingHost)}
            onChanged={(following, followers) => {
              const nextHost = { ...(event.host || { held: 0 }), followers: followers > 0 ? followers : undefined };
              setLocalEvent({ ...event, isFollowingHost: following, host: nextHost });
              window.dispatchEvent(new CustomEvent(EVENT_UPDATED, { detail: { id: event.id, isFollowingHost: following, host: nextHost } }));
            }}
          />
        )}
        </div>
        )}

        {/* Организатору — чат сходки и вопросы по сходке */}
        {isCreator && chatOpen && (
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => openChat('group')}
              className="w-full min-h-[48px] px-4 rounded-zine-sm border border-zine-sage/30 bg-zine-sage/15 text-zine-ink text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <MessageCircle size={19} className="shrink-0 text-zine-sage" />
              <span>Чат сходки</span>
            </button>
            <button
              type="button"
              onClick={() => openChat('question')}
              className="w-full min-h-[48px] px-4 rounded-zine-sm border border-zine-border bg-zine-card text-zine-ink text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <MessagesSquare size={19} className="shrink-0 text-zine-terracotta" />
              <span>Вопросы по сходке</span>
            </button>
          </div>
        )}

        {/* Организатору — список с Telegram участников и «Написать участникам» */}
        {isCreator && others.length > 0 && (
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => setIsMessageOpen(true)}
              className="w-full h-12 rounded-zine-sm bg-zine-ink text-zine-paper text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
            >
              {EM.button(others.length)}
            </button>
            {event.buddyPairs ? <p className="text-sm2 font-semibold text-zine-ink">{BUDDY_TEXTS.pairsForHost(event.buddyPairs)}</p> : null}
            {/* Сходка уже началась — отметить, кто не пришёл (внутренний рейтинг, человеку не сообщаем) */}
            {isStarted && (
              <div ref={attendanceRef} className="scroll-mt-4 pt-1">
                <SectionTitle>{MEETUP_TEXTS.attendanceTitle}</SectionTitle>
                <p className="p-3 rounded-zine-sm bg-zine-card text-sm2 text-zine-ink">{MEETUP_TEXTS.attendanceHint}</p>
              </div>
            )}
            {!isStarted && others.some((p) => p.pending ?? (event.byRequest && !p.approved)) && (
              <p className="text-sm2 font-bold text-zine-terracotta">⏳ {MEETUP_TEXTS.pendingCount(others.filter((p) => p.pending ?? (event.byRequest && !p.approved)).length)}</p>
            )}
            {others.map((p) => (
              <div key={p.telegramId}>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => openUser(p.telegramId)} className="min-w-0 flex-1 flex items-center gap-3 text-left cursor-pointer">
                    <Avatar src={thumb(p.avatarUrl)} name={p.name} size="w-10 h-10" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold text-zine-ink truncate">
                        {p.name}
                        {p.guests && !event.byRequest ? ` +${p.guests}` : ''}
                        {p.withKids ? ' 👶' : ''}
                      </span>
                      <span className="block text-cap text-zine-inkMuted truncate">
                        {event.byRequest && <span className="font-semibold text-zine-ink">{MEETUP_TEXTS.peopleCount(1 + (p.guests || 0))} · </span>}
                        {p.confirmed && <span className="font-semibold text-zine-sage">✅ {MEETUP_TEXTS.confirmedOne} · </span>}
                        {p.buddy && <span className="font-semibold text-zine-terracotta">{BUDDY_TEXTS.goingTogether} · </span>}
                        {(p.pending ?? (event.byRequest && !p.approved)) && 'Ждёт подтверждения'}
                      </span>
                    </span>
                  </button>
                  {event.byRequest && !isStarted && (
                    <button
                      type="button"
                      aria-label={MEETUP_TEXTS.peopleOne}
                      onClick={() => setCounting({ telegramId: p.telegramId, name: p.name, people: 1 + (p.guests || 0) })}
                      className="w-10 h-10 shrink-0 rounded-full bg-zine-card text-zine-ink flex items-center justify-center cursor-pointer"
                    >
                      <Pencil size={16} />
                    </button>
                  )}
                  {!isStarted && (
                    <button
                      type="button"
                      aria-label={EM.removeOne}
                      onClick={() => setRemoving({ telegramId: p.telegramId, name: p.name })}
                      className="w-10 h-10 shrink-0 rounded-full bg-zine-card text-zine-danger flex items-center justify-center cursor-pointer"
                    >
                      <UserMinus size={16} />
                    </button>
                  )}

                </div>
                {/* «По записи»: заявка ждёт — подтвердить */}
                {/* «Кто пришёл»: галочка стоит у всех, снять — «Не пришёл(ла)» */}
                {isStarted && !(p.pending ?? (event.byRequest && !p.approved)) && (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!p.noShow}
                    disabled={noShowBusy === p.telegramId}
                    onClick={async () => {
                      setNoShowBusy(p.telegramId);
                      try {
                        applyUpdate(await api.markNoShow(String(event.id), p.telegramId, !p.noShow));
                        telegramService.haptic('selection');
                      } catch (err: any) {
                        telegramService.haptic('error');
                        telegramService.alert(err?.message || 'Не получилось, попробуй ещё раз');
                      } finally {
                        setNoShowBusy(null);
                      }
                    }}
                    className="mt-1 ml-[52px] min-h-[44px] pr-3 inline-flex items-center gap-2.5 text-sm2 font-semibold text-zine-ink select-none active:opacity-70"
                  >
                    <span
                      className={`w-6 h-6 shrink-0 rounded-md flex items-center justify-center border-2 ${
                        p.noShow ? 'border-zine-border bg-zine-paper' : 'border-zine-sage bg-zine-sage text-white'
                      }`}
                    >
                      {noShowBusy === p.telegramId ? <Loader2 size={14} className="animate-spin" /> : !p.noShow ? <Check size={15} strokeWidth={3} /> : null}
                    </span>
                    <span className={p.noShow ? 'text-zine-inkMuted line-through' : ''}>{MEETUP_TEXTS.attendanceCame(p.name)}</span>
                  </button>
                )}
                {!isStarted && (p.pending ?? (event.byRequest && !p.approved)) && (
                  <button
                    type="button"
                    disabled={approvingId === p.telegramId}
                    onClick={async () => {
                      setApprovingId(p.telegramId);
                      try {
                        applyUpdate(await api.updateParticipant(String(event.id), p.telegramId, { approve: true }));
                        telegramService.haptic('success');
                      } catch (err: any) {
                        telegramService.alert(err?.message || 'Не получилось, попробуй ещё раз');
                      } finally {
                        setApprovingId(null);
                      }
                    }}
                    className="mt-1.5 ml-[52px] h-9 px-4 rounded-full bg-zine-sage text-white text-sm2 font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    {approvingId === p.telegramId ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} strokeWidth={3} />}
                    {MEETUP_TEXTS.approveOne}
                  </button>
                )}
              </div>
            ))}
            {/* «Готово»: список проверен — так считаем честную явку, даже если пришли все */}
            {isStarted &&
              (event.attendanceAnswer ? (
                <p className="text-sm2 font-semibold text-zine-sage">{MEETUP_TEXTS.attendanceSaved}</p>
              ) : (
                <button
                  type="button"
                  disabled={isAttendanceSaving}
                  onClick={async () => {
                    setIsAttendanceSaving(true);
                    telegramService.haptic('medium');
                    try {
                      applyUpdate(await api.confirmAttendance(String(event.id)));
                      telegramService.haptic('success');
                    } catch (err: any) {
                      telegramService.haptic('error');
                      telegramService.alert(err?.message || 'Не получилось, попробуй ещё раз');
                    } finally {
                      setIsAttendanceSaving(false);
                    }
                  }}
                  className="w-full h-12 rounded-zine-sm bg-zine-sage text-white text-body font-bold flex items-center justify-center gap-2 select-none active:scale-[0.99] transition-transform"
                >
                  {isAttendanceSaving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} strokeWidth={3} />}
                  {MEETUP_TEXTS.attendanceDone}
                </button>
              ))}
          </div>
        )}

        {!isCreator && others.length > 0 && (
          <div className="mt-3 -mx-5 px-5 flex gap-3 overflow-x-auto no-scrollbar">
            {others.map((p) => (
              <button type="button" key={p.telegramId} onClick={() => openUser(p.telegramId)} className="w-14 shrink-0 flex flex-col items-center gap-1 cursor-pointer">
                <div className="relative">
                  <Avatar src={thumb(p.avatarUrl)} name={p.name} size="w-12 h-12" />
                  {p.confirmed && (
                    <span
                      aria-label={MEETUP_TEXTS.confirmedBadge}
                      title={MEETUP_TEXTS.confirmedBadge}
                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-zine-sage text-white flex items-center justify-center shadow"
                    >
                      <Check size={12} strokeWidth={3.5} />
                    </span>
                  )}
                  {p.buddy && (
                    <span aria-label={BUDDY_TEXTS.goingTogether} title={BUDDY_TEXTS.goingTogether} className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-zine-cardElevated text-[12px] flex items-center justify-center shadow">
                      👯
                    </span>
                  )}
                  {(p.guests || p.withKids) && (
                    <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-zine-cardElevated text-[11px] font-bold text-zine-ink shadow">
                      {p.withKids ? '👶' : ''}
                      {p.guests ? `+${p.guests}` : ''}
                    </span>
                  )}
                </div>
                <span className="w-full text-center text-cap text-zine-ink truncate">{p.name}</span>
              </button>
            ))}
            {moreGroups > 0 && (
              <div className="w-14 shrink-0 flex flex-col items-center gap-1">
                <span className="w-12 h-12 rounded-full bg-zine-card text-zine-inkMuted text-sm2 font-bold flex items-center justify-center">+{moreGroups}</span>
                <span className="text-cap text-zine-inkMuted">ещё</span>
              </div>
            )}
          </div>
        )}

        {!isCreator && buddyNames.length > 1 && <p className="mt-2 text-sm2 font-semibold text-zine-terracotta">{BUDDY_TEXTS.together(buddyNames.join(', '))}</p>}
        {(!unclaimedExt || (event.participantsCount || 0) > 0) && (
          <div className="mt-3 flex items-center gap-2 text-sm2 text-zine-inkMuted">
            <Users size={17} className="shrink-0 text-zine-terracotta" />
            <span>{unclaimedExt ? MEETUP_TEXTS.externalCompanionsCount(event.participantsCount || others.length) : eventPeopleLine(event)}</span>
          </div>
        )}
        {event.maxParticipants ? (
          <div className="mt-2">
            <div className="h-2 rounded-full bg-zine-card overflow-hidden">
              <div className="h-full rounded-full bg-zine-terracotta" style={{ width: `${Math.min(100, (taken / event.maxParticipants) * 100)}%` }} />
            </div>
            <p className={`mt-1 text-cap font-semibold ${left ? 'text-zine-inkMuted' : 'text-zine-danger'}`}>
              {left ? `Свободно ${left} ${plural(left, 'место', 'места', 'мест')}` : 'Мест больше нет'}
            </p>
          </div>
        ) : null}

        {!isCreator && (canUseGroupChat || canAskHost) && (
          <div className="mt-4 space-y-2">
            {canUseGroupChat && (
              <button
                type="button"
                onClick={() => openChat('group')}
                className="w-full min-h-[48px] px-4 rounded-zine-sm border border-zine-sage/30 bg-zine-sage/15 text-zine-ink text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <MessageCircle size={19} className="shrink-0 text-zine-sage" />
                <span>{unclaimedExt ? MEETUP_TEXTS.externalChatBtn : 'Чат сходки'}</span>
              </button>
            )}
            {canAskHost && (
              <button
                type="button"
                onClick={() => openChat('question')}
                className="w-full min-h-[48px] px-4 rounded-zine-sm border border-zine-border bg-zine-card text-zine-ink text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <MessageCircle size={19} className="shrink-0 text-zine-terracotta" />
                <span>Спросить организатора</span>
              </button>
            )}
            {myPending && <p className="text-sm2 text-zine-inkMuted">Чат сходки откроется после одобрения заявки.</p>}
          </div>
        )}
      </section>

      {/* «Стесняешься идти?» — тем, кто ещё не был на сходках: свёрнуто по умолчанию, раскрывается по клику */}
      {event.comfort && !event.isJoined && !isCreator && !notForMe && (
        <div className="mt-4 rounded-zine bg-zine-sage/15">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              setComfortOpen((v) => !v);
            }}
            aria-expanded={comfortOpen}
            className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <span className="text-body font-bold text-zine-ink">{NEARBY_TEXTS.comfortTitle}</span>
            <ChevronDown size={20} className={`shrink-0 text-zine-inkMuted transition-transform ${comfortOpen ? 'rotate-180' : ''}`} />
          </button>
          <div className={`grid transition-all duration-200 ${comfortOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
            <div className="overflow-hidden">
              <ul className="px-4 pb-4 space-y-1">
                {event.comfort.lines.map((line) => (
                  <li key={line} className="text-sm2 text-zine-ink">
                    • {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* «Поныть» — правила встречи и куда обращаться, если совсем тяжело */}
      {event.category === 'support' && (
        <div className="mt-4 p-4 rounded-zine bg-zine-blush/15">
          <p className="text-body font-bold text-zine-ink">🫂 Правила встречи</p>
          <ul className="mt-1.5 space-y-1">
            {SUPPORT_RULES.map((r) => (
              <li key={r} className="text-sm2 text-zine-ink">
                • {r}
              </li>
            ))}
          </ul>
          <HelpLine className="mt-3" />
        </div>
      )}
      {(event.tags || []).includes('empaths') && <p className="mt-3 text-sm2 text-zine-inkMuted">🫶 Записаться могут только те, кто отметил «Эмпат» в анкете.</p>}

      {/* Позвать и маршрут */}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <SmallAction
          onClick={() => {
            telegramService.haptic('selection');
            telegramService.shareEvent(event);
          }}
          icon={<Share2 size={20} />}
          label="Позвать друзей"
        />
        <SmallAction onClick={() => telegramService.openLink(routeUrl)} icon={<Navigation size={20} />} label="Маршрут" />
      </div>

      {/* Для автора встречи из Threads: забрать карточку в своё управление */}
      {unclaimedExt && (
        <div className="mt-4 p-4 rounded-zine bg-zine-card border border-zine-border">
          <p className="text-body font-bold text-zine-ink">{MEETUP_TEXTS.externalClaimTitle}</p>
          <p className="mt-1 text-sm2 text-zine-inkMuted">{MEETUP_TEXTS.externalClaimText}</p>
          {event.external?.myClaimPending ? (
            <p className="mt-3 text-sm2 font-semibold text-zine-sage">{MEETUP_TEXTS.externalClaimPending}</p>
          ) : (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIsClaimOpen(true);
              }}
              className="mt-3 w-full min-h-[48px] px-4 rounded-zine-sm border-2 border-zine-terracotta text-zine-terracotta text-sm2 font-bold flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer"
            >
              {MEETUP_TEXTS.externalClaimBtn}
            </button>
          )}
        </div>
      )}

      {!isCreator && (
        <button onClick={() => setIsReportOpen(true)} className="mt-3 w-full h-10 text-sm2 text-zine-inkMuted cursor-pointer">
          Пожаловаться на сходку
        </button>
      )}
      {isAdmin && !isCreator && (
        <button onClick={() => setIsAdminDeleteOpen(true)} className="w-full h-10 text-sm2 font-semibold text-zine-danger cursor-pointer">
          {MEETUP_TEXTS.adminDelete}
        </button>
      )}
      {/* Заходит и на нижний отступ шторки — чтобы под кнопкой не просвечивал текст */}
      <div
        className="sticky z-10 -mx-5 -mb-4 mt-3 px-5 pt-3 bg-zine-cardElevated border-t border-zine-border"
        style={{ bottom: 'calc(-1 * max(8px, env(safe-area-inset-bottom)))', paddingBottom: 'calc(12px + max(8px, env(safe-area-inset-bottom)))' }}
      >
        {/* Главное действие — закреплено внизу шторки. Своя сходка — вместо «Пойду» управление */}
        {isCreator ? (
          <div className="flex flex-col gap-2">
            {renderBuddyButton(true)}
            <div className="flex gap-2">
              {/* Сходка прошла — менять нечего, зато можно собрать такую же ещё раз */}
              {isStarted ? (
                <button
                  onClick={() => {
                    telegramService.haptic('selection');
                    repeatEvent(event);
                  }}
                  className={`flex-1 min-w-0 ${canBringBuddy ? 'h-12 text-body' : 'h-14 text-lead'} rounded-zine-sm bg-zine-ink text-zine-paper font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer`}
                >
                  <Repeat2 size={20} className="shrink-0" />
                  <span className="truncate">{MEETUP_TEXTS.repeat}</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    telegramService.haptic('selection');
                    window.dispatchEvent(new CustomEvent<AppEvent>(EVENT_EDIT, { detail: event }));
                  }}
                  className={`flex-1 min-w-0 ${canBringBuddy ? 'h-12 text-body' : 'h-14 text-lead'} rounded-zine-sm bg-zine-ink text-zine-paper font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer`}
                >
                  <Edit2 size={18} className="shrink-0" />
                  <span className="truncate">Изменить</span>
                </button>
              )}
              {/* Будущую тоже можно повторить: «каждую субботу» собирают заранее */}
              {!isStarted && (
                <button
                  onClick={() => {
                    telegramService.haptic('selection');
                    repeatEvent(event);
                  }}
                  aria-label={MEETUP_TEXTS.repeatMeetup}
                  className={`${canBringBuddy ? 'w-12 h-12' : 'w-14 h-14'} shrink-0 rounded-zine-sm border border-zine-border text-zine-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer`}
                >
                  <Repeat2 size={20} />
                </button>
              )}
              <button
                onClick={deleteOwn}
                disabled={isDeleting}
                aria-label="Удалить сходку"
                className={`${canBringBuddy ? 'w-12 h-12' : 'w-14 h-14'} shrink-0 rounded-zine-sm border border-zine-border text-zine-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer`}
              >
                {isDeleting ? <Loader2 size={20} className="animate-spin" /> : <Trash2 size={20} />}
              </button>
            </div>
          </div>
        ) : unclaimedExt && event.external?.url ? (
          <div className="flex gap-2">
            <button
              data-analytics="meetup_join"
              data-analytics-meetup-id={event.isJoined ? undefined : event.id}
              onClick={() => {
                telegramService.haptic('medium');
                setIsJoinOpen(true);
              }}
              disabled={Boolean(notForMe)}
              className={`flex-1 min-w-0 h-14 px-2.5 rounded-zine-sm text-[15px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer ${
                event.isJoined ? 'bg-zine-sage/15 text-zine-sage' : notForMe ? 'bg-zine-card text-zine-inkMuted cursor-default' : 'border-2 border-zine-terracotta text-zine-terracotta'
              }`}
            >
              {event.isJoined ? (
                <>
                  <Check size={18} strokeWidth={3} className="shrink-0" />
                  <span className="truncate">Я иду{myNote ? ` (${myNote})` : ' за компанию'}</span>
                </>
              ) : (
                <span className="truncate">{MEETUP_TEXTS.externalGoBtn}</span>
              )}
            </button>
            <button
              onClick={() => {
                telegramService.haptic('medium');
                telegramService.openLink(event.external!.url);
              }}
              className="shrink-0 h-14 px-3.5 rounded-zine-sm bg-zine-terracotta text-white text-[15px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ExternalLink size={17} className="shrink-0" />
              <span>{MEETUP_TEXTS.externalOpenBtn}</span>
            </button>
          </div>
        ) : (
        <div className="space-y-2">
        {event.welcomesSolo && !event.isJoined && !isFull && !notForMe && (
          <p className="px-3 py-1.5 rounded-full bg-zine-sage/15 text-center text-xs font-bold text-zine-sage">
            🤝 Можно прийти без компании - организатор встретит на месте
          </p>
        )}
        <div className="flex gap-2">
        <button
          data-analytics="meetup_join"
          data-analytics-meetup-id={event.isJoined ? undefined : event.id}
          onClick={() => {
            if (!event.isJoined) onJoinIntent?.();
            telegramService.haptic('medium');
            setIsJoinOpen(true);
          }}
          disabled={isFull || approvedLock || Boolean(notForMe)}
          className={`${buddyButton ? 'flex-1 min-w-0 px-2 text-body gap-1.5 whitespace-nowrap' : 'w-full text-lead gap-2'} h-14 rounded-zine-sm font-bold flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer ${
            event.isJoined ? 'bg-zine-sage/15 text-zine-sage' : isFull || notForMe ? 'bg-zine-card text-zine-inkMuted cursor-default' : 'bg-zine-terracotta text-white'
          }`}
        >
          {isFull ? (
            <span>Мест нет: все {event.maxParticipants} заняты</span>
          ) : notForMe ? (
            <span className="px-4 text-center text-body">{notForMe}</span>
          ) : event.isJoined && (event.byRequest || myPending) ? (
            approvedLock ? (
              <>
                <Check size={22} strokeWidth={3} />
                <span>{MEETUP_TEXTS.requestApproved(myNote)}</span>
              </>
            ) : (
              <span>{MEETUP_TEXTS.requestPending(myNote)}</span>
            )
          ) : event.isJoined ? (
            <>
              <Check size={buddyButton ? 18 : 22} strokeWidth={3} className="shrink-0" />
              {/* Рядом «👯 Позвать с собой» — коротко, нажатие всё так же открывает изменение */}
              <span className="truncate">Я иду{myNote ? ` (${myNote})` : ''}{buddyButton ? '' : ' · изменить'}</span>
            </>
          ) : (
            <span>{event.byRequest ? MEETUP_TEXTS.requestJoin : 'Пойду!'}</span>
          )}
        </button>
        {buddyButton}
        </div>
        </div>
        )}
        {/* «По записи»: заявка ждёт — можно отменить; подтверждена — только через организатора */}
        {event.isJoined && !isCreator && (event.byRequest || myPending) && (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="min-w-0 text-sm2 text-zine-inkMuted">
              {approvedLock ? MEETUP_TEXTS.requestApprovedHint(event.creator?.username || '') : MEETUP_TEXTS.requestPendingHint}
            </span>
            {approvedLock ? (
              event.creator?.username && (
                <button
                  onClick={() => telegramService.openChat(event.creator.username!)}
                  className="h-10 px-4 shrink-0 rounded-full bg-zine-card text-body font-bold text-zine-ink flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={16} /> {MEETUP_TEXTS.requestWriteHost}
                </button>
              )
            ) : (
              <button
                onClick={async () => {
                  if (!(await telegramService.confirm(MEETUP_TEXTS.notGoingConfirm(event.title), { okText: MEETUP_TEXTS.notGoingOk, destructive: true }))) return;
                  await onJoin(null);
                }}
                className="h-10 px-1 shrink-0 text-body font-bold text-zine-danger underline underline-offset-4 cursor-pointer"
              >
                {MEETUP_TEXTS.requestCancel}
              </button>
            )}
          </div>
        )}
        {event.isJoined && !isCreator && !event.byRequest && !myPending && (
          <div className={`mt-2 flex items-center ${unclaimedExt ? 'justify-end' : 'justify-between'} gap-3`}>
            {!unclaimedExt && (
              event.myConfirmed ? (
                <span className="min-w-0 text-sm2 text-zine-inkMuted">{MEETUP_TEXTS.confirmedMine}</span>
              ) : (
                <button
                  onClick={async () => {
                    setIsConfirming(true);
                    const updated = await confirmAttendance(event);
                    if (updated) setLocalEvent(updated);
                    setIsConfirming(false);
                  }}
                  disabled={isConfirming}
                  className="h-10 px-4 rounded-full bg-zine-sage text-white text-body font-bold flex items-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {isConfirming ? <Loader2 size={18} className="animate-spin" /> : MEETUP_TEXTS.confirmGo}
                </button>
              )
            )}
            <button
              onClick={async () => {
                if (!(await telegramService.confirm(MEETUP_TEXTS.notGoingConfirm(event.title), { okText: MEETUP_TEXTS.notGoingOk, destructive: true }))) return;
                await onJoin(null);
              }}
              className="h-10 px-1 shrink-0 text-body font-bold text-zine-danger underline underline-offset-4 cursor-pointer"
            >
              {MEETUP_TEXTS.notGoing}
            </button>
          </div>
        )}
      </div>

      {counting && <PeopleCountSheet eventId={String(event.id)} person={counting} onClose={() => setCounting(null)} onSaved={applyUpdate} />}
      {removing && (
        <RemoveParticipantSheet
          eventId={String(event.id)}
          person={removing}
          onClose={() => setRemoving(null)}
          onRemoved={(updated) => {
            const merged = { ...event, ...updated, id: event.id };
            setLocalEvent(merged);
            window.dispatchEvent(new CustomEvent<AppEvent>(EVENT_UPDATED, { detail: merged }));
          }}
        />
      )}
      {isAdminDeleteOpen && (
        <AdminDeleteSheet
          event={event}
          onClose={() => setIsAdminDeleteOpen(false)}
          onDeleted={() => {
            window.dispatchEvent(new CustomEvent<string>(EVENT_DELETED, { detail: String(event.id) }));
            onReported?.();
          }}
        />
      )}
      {isMessageOpen && <MessageParticipantsSheet eventId={String(event.id)} onClose={() => setIsMessageOpen(false)} />}
      {chatKind && (
        <MeetupChatSheet
          eventId={String(event.id)}
          eventTitle={event.title}
          kind={chatKind}
          avatars={Object.fromEntries([
            ...(event.creator?.avatarUrl ? [[Number(event.creator.telegramId), event.creator.avatarUrl]] : []),
            ...(event.participants || []).filter((p) => p.avatarUrl).map((p) => [Number(p.telegramId), p.avatarUrl!])
          ])}
          onClose={() => setChatKind(null)}
        />
      )}

      {isBuddyOpen && <BringBuddySheet event={event} onClose={() => setIsBuddyOpen(false)} />}
      {isClaimOpen && (
        <ClaimEventSheet
          event={event}
          onClose={() => setIsClaimOpen(false)}
          onClaimed={(updated) => {
            applyUpdate(updated);
            setIsClaimOpen(false);
          }}
        />
      )}
      {isTimeRequestOpen && (
        <TimeRequestSheet
          event={event}
          onClose={() => setIsTimeRequestOpen(false)}
          onSaved={(myTimeRequest) => setLocalEvent({ ...event, myTimeRequest })}
        />
      )}
      {isJoinOpen && <JoinSheet event={event} onConfirm={async (o) => onJoin(o)} onLeave={async () => onJoin(null)} onClose={() => setIsJoinOpen(false)} />}
      {isReportOpen && <ReportSheet targetType="event" targetId={event.id} targetName={event.title} onClose={() => setIsReportOpen(false)} onReported={() => onReported?.()} />}
    </div>
  );
};

const ClaimEventSheet: React.FC<{
  event: AppEvent;
  onClose: () => void;
  onClaimed: (updated: AppEvent) => void;
}> = ({ event, onClose, onClaimed }) => {
  const [handle, setHandle] = useState(event.external?.authorHandle || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <BottomSheet title={MEETUP_TEXTS.externalClaimSheetTitle} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{MEETUP_TEXTS.externalClaimSheetHint}</p>
      <input
        type="text"
        value={handle}
        onChange={(e) => setHandle(e.target.value.slice(0, 60))}
        placeholder={MEETUP_TEXTS.externalClaimHandlePlaceholder}
        className="field mt-4"
      />
      {error && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{error}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await api.claimExternalEvent(String(event.id), handle.trim());
            telegramService.haptic('success');
            onClaimed(res.event);
            telegramService.alert(MEETUP_TEXTS.externalClaimDone, 'info');
          } catch (err: any) {
            telegramService.haptic('error');
            setError(err?.message || 'Не получилось отправить запрос, попробуй ещё раз');
          } finally {
            setBusy(false);
          }
        }}
        className="mt-4 w-full h-14 rounded-zine-sm bg-zine-terracotta text-white text-lead font-bold flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer"
      >
        {busy ? <Loader2 size={22} className="animate-spin" /> : MEETUP_TEXTS.externalClaimSubmit}
      </button>
    </BottomSheet>
  );
};

const SmallAction: React.FC<{ onClick: () => void; icon: React.ReactNode; label: string }> = ({ onClick, icon, label }) => (
  <button
    onClick={onClick}
    className="h-[64px] rounded-zine-sm bg-zine-card text-zine-ink text-sm2 font-semibold flex flex-col items-center justify-center gap-1 active:scale-[0.97] transition-transform cursor-pointer"
  >
    {icon}
    <span>{label}</span>
  </button>
);

/**
 * «По записи»: организатор меняет, сколько человек с участником (вместе с детьми)
 */
const PeopleCountSheet: React.FC<{
  eventId: string;
  person: { telegramId: number; name: string; people: number };
  onClose: () => void;
  onSaved: (event: AppEvent) => void;
}> = ({ eventId, person, onClose, onSaved }) => {
  const [people, setPeople] = useState(person.people);
  const [busy, setBusy] = useState(false);
  const step = (d: number) => {
    telegramService.haptic('selection');
    setPeople((n) => Math.min(50, Math.max(1, n + d)));
  };
  return (
    <BottomSheet title={MEETUP_TEXTS.peopleTitle(person.name)} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{MEETUP_TEXTS.peopleHint}</p>
      <div className="mt-4 p-4 rounded-zine bg-zine-card flex items-center justify-between gap-3">
        <span className="text-lead font-bold text-zine-ink">{MEETUP_TEXTS.peopleCount(people)}</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={people <= 1}
            aria-label="Меньше"
            className="w-11 h-11 rounded-full bg-zine-cardElevated border border-zine-border text-zine-ink flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Minus size={20} />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Больше"
            className="w-11 h-11 rounded-full bg-zine-terracotta text-white flex items-center justify-center cursor-pointer"
          >
            <Plus size={20} />
          </button>
        </span>
      </div>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            onSaved(await api.updateParticipant(eventId, person.telegramId, { people }));
            telegramService.haptic('success');
            onClose();
          } catch (err: any) {
            telegramService.alert(err?.message || 'Не получилось, попробуй ещё раз');
          } finally {
            setBusy(false);
          }
        }}
        className="mt-4 w-full h-14 rounded-zine-sm bg-zine-terracotta text-white text-lead font-bold flex items-center justify-center cursor-pointer"
      >
        {busy ? <Loader2 size={22} className="animate-spin" /> : MEETUP_TEXTS.peopleSave}
      </button>
    </BottomSheet>
  );
};

// Организатор пишет участникам: бот перешлёт всем, кто записан
// Организатор отказывает участнику; причина по желанию
const RemoveParticipantSheet: React.FC<{ eventId: string; person: { telegramId: number; name: string }; onClose: () => void; onRemoved: (ev: AppEvent) => void }> = ({
  eventId,
  person,
  onClose,
  onRemoved
}) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  if (reporting) return (
    <ReportSheet
      targetType="user"
      targetId={person.telegramId}
      targetName={person.name}
      actionLabel="Пожаловаться и убрать"
      onClose={() => setReporting(false)}
      onReported={onClose}
      submit={async (reason, comment) => {
        const report=await api.report('user', person.telegramId, reason, comment);
        onRemoved(await api.removeParticipant(eventId, person.telegramId, ''));return report;
      }}
    />
  );
  return (
    <BottomSheet title={EM.removeTitle(person.name)} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{EM.removeHint}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 800))} rows={3} placeholder={EM.removePlaceholder} className="field mt-4" />
      {error && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{error}</p>}
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const updated = await api.removeParticipant(eventId, person.telegramId, text.trim());
            telegramService.haptic('success');
            onClose();
            onRemoved(updated);
          } catch (err: any) {
            setError(err?.message || EM.removeFailed);
          } finally {
            setBusy(false);
          }
        }}
        className="mt-4 w-full h-14 rounded-zine-sm bg-zine-danger text-white text-lead font-bold flex items-center justify-center cursor-pointer"
      >
        {busy ? <Loader2 size={22} className="animate-spin" /> : EM.removeSend}
      </button>
      <button type="button" disabled={busy} onClick={() => setReporting(true)} className="mt-2 min-h-[44px] w-full text-sm2 font-semibold text-zine-ink underline active:scale-[0.98] transition-transform">
        Пожаловаться и убрать
      </button>
    </BottomSheet>
  );
};

// Модератор удаляет чужую сходку и пишет организатору, почему
const AdminDeleteSheet: React.FC<{ event: AppEvent; onClose: () => void; onDeleted: () => void }> = ({ event, onClose, onDeleted }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <BottomSheet title={MEETUP_TEXTS.adminDeleteTitle} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{MEETUP_TEXTS.adminDeleteHint(event.title)}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 800))} rows={4} placeholder={MEETUP_TEXTS.adminDeletePlaceholder} className="field mt-4" autoFocus />
      {error && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{error}</p>}
      <button
        disabled={!text.trim() || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await api.adminDeleteEvent(String(event.id), text.trim());
            telegramService.haptic('success');
            onClose();
            onDeleted();
          } catch (err: any) {
            setError(err?.message || MEETUP_TEXTS.adminDeleteFailed);
          } finally {
            setBusy(false);
          }
        }}
        className={`mt-4 w-full h-14 rounded-zine-sm text-lead font-bold flex items-center justify-center cursor-pointer ${
          text.trim() ? 'bg-zine-danger text-white' : 'bg-zine-card text-zine-inkMuted cursor-default'
        }`}
      >
        {busy ? <Loader2 size={22} className="animate-spin" /> : MEETUP_TEXTS.adminDeleteSend}
      </button>
    </BottomSheet>
  );
};

const MessageParticipantsSheet: React.FC<{ eventId: string; onClose: () => void }> = ({ eventId, onClose }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <BottomSheet title={EM.title} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{EM.hint}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 800))} rows={4} placeholder={EM.placeholder} className="field mt-4" autoFocus />
      {error && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{error}</p>}
      {result && <p className="mt-2 text-sm2 font-semibold text-zine-sage">{result}</p>}
      <button
        disabled={!text.trim() || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await api.messageEventParticipants(eventId, text.trim());
            telegramService.haptic('success');
            setResult(EM.sent(res.sent));
            setText('');
            window.setTimeout(onClose, 1500);
          } catch (err: any) {
            setError(err?.message || EM.failed);
          } finally {
            setBusy(false);
          }
        }}
        className={`mt-4 w-full h-14 rounded-zine-sm text-lead font-bold flex items-center justify-center cursor-pointer ${
          text.trim() ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-inkMuted cursor-default'
        }`}
      >
        {busy ? <Loader2 size={22} className="animate-spin" /> : EM.send}
      </button>
    </BottomSheet>
  );
};

const HostFollowButton: React.FC<{
  hostId: number;
  hostName: string;
  following: boolean;
  onChanged: (following: boolean, followers: number) => void;
}> = ({ hostId, hostName, following, onChanged }) => {
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        telegramService.haptic('selection');
        try {
          const res = await api.toggleHostFollow(hostId, !following);
          onChanged(res.following, res.followers);
          telegramService.haptic('success');
          toast.success(res.following ? MEETUP_TEXTS.hostFollowToastOn(hostName) : MEETUP_TEXTS.hostFollowToastOff);
        } catch (err: any) {
          telegramService.haptic('error');
          toast.error(err?.message || 'Не получилось обновить подписку');
        } finally {
          setBusy(false);
        }
      }}
      className={`mt-3 w-full min-h-[44px] px-4 rounded-full border text-sm2 font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer ${
        following
          ? 'bg-zine-sage/15 border-zine-sage/45 text-zine-sage'
          : 'bg-zine-mustard/15 border-zine-mustard/55 text-zine-mustardInk'
      }`}
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <span>{following ? MEETUP_TEXTS.hostFollowingBtn : MEETUP_TEXTS.hostFollowBtn}</span>}
    </button>
  );
};

import { cityWaveBadge, isCityWave, PeopleCitySheet, PeopleScope, PersonCities, cityNames } from '../components/people/PeopleCities';
import { isOwnPhoto } from '../utils/thumb';
import { ui } from '../i18n/translate';
import { CityIgniteCard, type InvitationContext } from '../components/common/CityIgniteCard';
import { invitationSettings } from '../utils/cityCampaign';
import { LiveStatusText, useLiveStatusExpiry } from '../components/common/LiveStatus';
import { MeetupExperience } from '../components/common/MeetupExperience';
import { NavDrawerSlot } from '../components/common/AppNavOverlays';
import { SerialTvSlot } from '../serial/SerialBits';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { SlidersHorizontal, ChevronLeft, ChevronRight, Loader2, X, HelpCircle, Check, CheckCheck } from 'lucide-react';
import { AppEvent, DirectChatsSummary, DirectChatThreadSummary, ForYouItem, MeetupCreateRequest, PlaceItem, WishSummaryItem, UserProfile, ActivityGoal, goalsOf, commonGoalIds, GOES_WITH, isVentingNow, GoalFilter, matchesGoalFilter, isAvailableNow, formatTime } from '../types';
import { telegramService } from '../services/telegram';
import { getSavedUserCity } from '../config/belarusCities';
import { ReactionType, useWaveState, WavesLeftNote, WavesOutCard } from '../components/common/Reactions';
import { DirectChatRulesSheet } from '../components/common/DirectChatSheet';
import { goalFilterItems } from '../components/ui/GoalChips';
import { SwipeReel } from '../components/ui/SwipeReel';
import { photoSrc } from '../components/common/PhotoPicker';
import { PhotoLightbox } from '../components/common/PhotoLightbox';
import { USERNAME_TEXTS } from '../texts/profile';
import { PHOTO_TEXTS } from '../texts/photos';
import { FEED_TEXTS } from '../texts/feed';
import { BUDDY_TEXTS } from '../texts/buddies';
import { HELLO_TEXTS, DUEL_TEXTS } from '../texts/hello';
import { UndoToast } from '../components/ui/UndoToast';
import { markPersonSeen } from '../utils/seenPeople';
import { InboxVisit } from '../analytics/inbox';
import { track, whenAnalyticsEnabled } from '../analytics/runtime';
import { pickReelWishes, reelSlotAfter } from '../utils/invitationSlots';
import { InvitationReel } from '../components/common/WishReel';
import type { IdeaViewer } from '../texts/meetupIdeas';
import { PactReel, pactPlan, isPactSlot } from '../components/people/PactReel';
import { peopleMeetupsAllowed, notePeopleMeetupHidden } from '../components/people/MeetupSlot';
import { PersonalInvite, shownToday, noteShown } from "../components/people/PersonalInvite";
import { MeetupPostcard } from '../components/people/MeetupPostcard';
import { SharedPeopleAnswers } from '../components/people/SharedPeopleAnswers';
import { GameReel, GameLaunch, gameReelAllowed, gameReelOrder } from '../components/people/GameReel';
import { AnyaPlasterOverlay, PhoenixWingButton } from '../components/plaster/AnyaPlasterOverlay';
import { usePlus } from '../plus/context';
import { LookBadge, LookPatch, useDisplayedLook, visiblePlaster } from '../plus/Look';
import { AnyaSynergySheet, buildFeedSynergyMap, buildQuickSynergyPreview, type PairSynergyPreview } from '../components/plaster/AnyaPlasterSheet';
import { PlasterInFeedCard } from '../components/plaster/AnyaOwnerSheets';
import type { PlasterTabKey } from '../types';
import { api } from '../services/api';
import {
  PeopleFiltersSheet,
  PeopleFilters,
  MyPrefs,
  applyPeopleFilters,
  countActiveFilters
} from '../components/people/PeopleFilters';

export interface FeedScreenProps {
  users: UserProfile[];
  photoOnly?: boolean;
  onPhotoOnlyChange?: (next: boolean) => void;
  photoOnlyBusy?: boolean;
  photoOnlyReady?: boolean;
  likedMe?: UserProfile[];
  matches?: UserProfile[];
  onSelectUser: (user: UserProfile, fromInbox: boolean) => void;
  onReact: (user: UserProfile, type: ReactionType) => Promise<unknown> | void;
  onUnmatch?: (user: UserProfile) => Promise<void>;        // «Отменить» в «На связи»
  onGoTogether?: (user: UserProfile) => void;              // «👯 Пойдём на сходку вместе» в «На связи»
  onHello?: (user: UserProfile) => void;                   // открыть личный чат 1 на 1
  onDuel?: (user: UserProfile) => void;                    // «🎲 Сыграть»: позвать в игру
  directChats?: DirectChatsSummary;                        // непрочитанные и свежие сообщения для «На связи»
  onSkip?: (user: UserProfile) => void;                    // свайп влево: пропустить на 3 дня
  onDeclineWave?: (user: UserProfile) => Promise<void>;
  onUnskip?: (user: UserProfile, index: number) => void;   // «Вернуть»
  onOpenWishKind?: (kind: string, sport?: string) => void; // нажали «Тоже хочет: …» — кто ещё хочет и «Собрать сходку»
  isTourist?: boolean;
  selectedGoal: GoalFilter;
  onSelectGoal: (goal: GoalFilter) => void;
  myPrefs: MyPrefs;
  peopleScope: PeopleScope;
  onScopeChange: (scope: PeopleScope) => void;
  peopleFilters: PeopleFilters; // общие с картой, живут в App и уходят на сервер
  onOpenProfilePreferences: () => void;
  onChangePeopleFilters: (f: PeopleFilters) => void;
  peopleTotal?: number | null; // сколько подходит под фильтры на сервере
  peopleLoading?: boolean;
  hasMorePeople?: boolean;
  onLoadMorePeople?: () => void; // долистали — следующие 300
  myGoals?: ActivityGoal[]; // подсветить общие интересы
  invitation?: InvitationContext;
  topSlot?: React.ReactNode; // например, «Первые шаги» для новичков
  myUsername?: string; // нет — подсказываем завести (иначе на связи не напишут)
  wantNowSlot?: React.ReactNode; // «⚡ Хочу сейчас» слева в шапке
  // «Хочу сходить» между анкетами, как в «Сходках»
  wishSummary?: WishSummaryItem[];
  viewer?: IdeaViewer;
  places?: PlaceItem[];
  onCreateMeetup?: (request: MeetupCreateRequest) => void;
  onOpenWishPeople?: (item: WishSummaryItem) => void;
  onOpenWish?: (mine?: boolean, wishId?: string) => void;
  onWishesChanged?: () => void;
  personalMeetups?: ForYouItem[];
  onOpenEvent?: (event: AppEvent) => void;
  onOpenMoreMeetups?: () => void;
  onPlayGame?: (launch: GameLaunch) => void; // «Сыграем?» между анкетами; нет — игры закрыты
  openTab?: { tab: 'all' | 'likes' | 'matches'; at: number }; // открыть вкладку снаружи (бот: «Посмотреть» → «Хотят»)
  anyaPlasterOpen?: boolean;
  myHasPlaster?: boolean;
  onOpenPlaster?: (user: UserProfile, tab: PlasterTabKey) => void;
  onOpenWingInfo?: () => void;
  onStartPlasterInterview?: () => void;
}

type FeedTab = 'all' | 'likes' | 'matches';
const press = 'transition-transform active:scale-[0.97] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta';

export const FeedScreen: React.FC<FeedScreenProps> = ({
  users,
  photoOnly = false,
  onPhotoOnlyChange, photoOnlyBusy, photoOnlyReady,
  likedMe = [],
  matches = [],
  onSelectUser,
  onReact,
  onUnmatch,
  onGoTogether,
  onHello,
  onDuel,
  directChats,
  onSkip,
  onDeclineWave,
  onUnskip,
  isTourist = false,
  selectedGoal,
  onSelectGoal,
  myPrefs,
  peopleScope, onScopeChange,
  peopleFilters: filters,
  onOpenProfilePreferences,
  onChangePeopleFilters: setFilters,
  peopleTotal,
  peopleLoading,
  hasMorePeople,
  onLoadMorePeople,
  myGoals,
  invitation,
  topSlot,
  myUsername,
  onOpenWishKind,
  wantNowSlot,
  wishSummary = [],
  viewer = {},
  places,
  onCreateMeetup,
  onOpenWishPeople,
  onOpenWish,
  onWishesChanged,
  personalMeetups = [],
  onOpenEvent,
  onOpenMoreMeetups,
  onPlayGame,
  openTab,
  anyaPlasterOpen = false,
  myHasPlaster = false,
  onOpenPlaster,
  onOpenWingInfo,
  onStartPlasterInterview
}) => {
  const plusFeed = usePlus();
  const [plasterCoachSeen, setPlasterCoachSeen] = useState(() => {
    try { return localStorage.getItem('gulyai_plaster_coach_seen') === '1'; } catch { return false; }
  });
  const [plasterInFeedHidden, setPlasterInFeedHidden] = useState(() => {
    try { return localStorage.getItem('gulyai_plaster_infeed_hidden') === '1'; } catch { return false; }
  });
  const dismissPlasterCoach = () => {
    setPlasterCoachSeen(true);
    try { localStorage.setItem('gulyai_plaster_coach_seen', '1'); } catch {}
  };
  const dismissPlasterInFeed = () => {
    setPlasterInFeedHidden(true);
    try { localStorage.setItem('gulyai_plaster_infeed_hidden', '1'); } catch {}
  };
  let firstPlasterShown = false;
  const [ideaSeed] = useState(() => Math.floor(Math.random() * 120));
  const reelWishes = pickReelWishes(wishSummary, places);
  // «Договоримся?»: решаем один раз за открытие ленты, после какой анкеты показать
  const [pact] = useState(pactPlan);
  const [pactAgreedAt, setPactAgreedAt] = useState<number | null>(null); // согласились в этой ленте — дальше карточку не повторяем
  // Карточки между анкетами — только во «Все»: в «👋» и «На связи» свои люди.
  const wishSlotAt = (i: number) => tab === 'all' && onCreateMeetup ? reelSlotAfter(i) : null;
  // Если еженедельное напоминание попало на 15-ю анкету, переносим на 17-ю.
  const isPactAt = (i: number) =>
    tab === 'all' && isPactSlot(pact, pact?.first === 14 && onCreateMeetup ? i - 2 : i) &&
    i <= filteredUsers.length - 2 && (pactAgreedAt === null || i <= pactAgreedAt);
  const [meetupsOn] = useState(peopleMeetupsAllowed);
  const [hiddenMeetupGroups, setHiddenMeetupGroups] = useState<Set<number>>(new Set());
  const [isMeetupInView, setIsMeetupInView] = useState(false);
  const [now] = useState(Date.now);
  // Keep the slots stable when a heart removes an item from the live recommendation list.
  const [shown] = useState(shownToday);
  const [pinned,setPinned]=useState<ForYouItem[]>([]);
  const control = Number(telegramService.getUser()?.id)%10===0;
  const candidates = personalMeetups.filter(({ event, personal }) => {
    const time = new Date(event.dateTime).getTime();
    return personal && !event.isLiked && !shown.includes(event.id) && !event.isJoined && !event.notForMe && event.category !== 'support'
      && (event.tags || []).every(tag => tag !== 'empaths')
      && (!event.maxParticipants || event.participantsCount < event.maxParticipants)
      && time > now && time <= now + 7 * 24 * 60 * 60 * 1000;
  }).sort((a, b) => Number(Boolean(b.wishId)) - Number(Boolean(a.wishId)));

  useEffect(()=>{
    if (!pinned.length && candidates.length && meetupsOn) setPinned(candidates.slice(0,3-shown.length));
  },[personalMeetups,meetupsOn,shown.length,pinned.length]);
  const feedMeetups = pinned.map(saved=>personalMeetups.find(x=>x.event.id===saved.event.id) || saved);
  const canShowMore=peopleMeetupsAllowed();
  const meetupSlotAt = (i: number) => {
    if (tab !== 'all' || !meetupsOn || !onOpenEvent || i < 6 || i > filteredUsers.length - 2) return null;
    const group = Math.floor((i - 6) / 17);
    if (group + shown.length >= 3 || (!canShowMore && !hiddenMeetupGroups.has(group))) return null;
    const start = 6 + group * 17;
    const taken = (index: number) => wishSlotAt(index) !== null || isPactAt(index);
    const slot = [start, start + 1, start + 2].find(index => !taken(index - 1) && !taken(index) && !taken(index + 1));
    if (slot !== i) return null;
    const size = control ? 2 : 1;
    const items = feedMeetups.slice(group * size,group * size + size).filter(x=>hiddenMeetupGroups.has(group) || candidates.some(c=>c.event.id===x.event.id));
    return items.length ? { group, items, wishId: items.find(item => item.wishId)?.wishId } : null;
  };
  // «Сыграем?» — один раз за ленту, примерно после 7-й анкеты: первое свободное место после 7–10-й
  const [gameOn] = useState(() => Boolean(onPlayGame) && gameReelAllowed());
  // «Не показывать»: убираем эту карточку и все дальше; те, что выше, остаются, чтобы лента не прыгала
  const [gameHiddenFrom, setGameHiddenFrom] = useState(Infinity);
  const [gameKinds] = useState(gameReelOrder);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  // Цель встречи выбирается в той же шторке — считаем её вместе с фильтрами
  const activeFilters = countActiveFilters(filters, myPrefs) + Number(selectedGoal !== 'all') + Number(photoOnly);
  const activeGoal = selectedGoal !== 'all' ? goalFilterItems().find((g) => g.id === selectedGoal) : undefined;

  const [citiesOpen, setCitiesOpen] = useState(false);
  const openCities = () => { telegramService.haptic('light'); setCitiesOpen(true); };
  const scopeTitle = peopleScope === 'nearby' ? getSavedUserCity().cityName + ' ' + ui('и рядом')
    : peopleScope === 'all' ? ui('Вся Беларусь') : cityNames(peopleScope.slice(0, 1)) + (peopleScope.length > 1 ? ' +' + (peopleScope.length - 1) : '');
  const [tab, setTab] = useState<FeedTab>(openTab?.tab ?? (likedMe.length > 0 ? 'likes' : 'all'));
  useEffect(() => {
    if (openTab) setTab(openTab.tab);
  }, [openTab]);
  // Только что пропущенный — можно вернуть
  const [justSkipped, setJustSkipped] = useState<{ user: UserProfile; index: number } | null>(null);
  // После «Вернуть» — сразу показываем вернувшегося человека
  const listRef = useRef<HTMLDivElement>(null);
  const inboxRoot = useRef<HTMLDivElement>(null);
  // Включая автоматический выбор вкладки и повторный переход из меню или бота.
  const inbox = React.useMemo(() => tab === 'likes' ? new InboxVisit(track) : null, [tab, openTab?.at]);
  useEffect(() => {
    const root = inboxRoot.current;
    if (!inbox || !root) return;
    let stop: (() => void) | undefined;
    const unsubscribe = whenAnalyticsEnabled(() => { stop ??= inbox.start(root); });
    return () => { unsubscribe(); stop?.(); };
  }, [inbox]);
  const [scrollToUser, setScrollToUser] = useState<number | null>(null);

  // Фильтры действуют на «Рядом»; тех, кому уже отправлен «привет» или кто уже «На связи», повторно в «Рядом» не показываем.
  // В «На связи» поднимаем наверх пары с непрочитанными и свежими сообщениями.
  useLiveStatusExpiry(users, filters.liveStatusOnly);
  const nearbyFiltered = applyPeopleFilters(users, filters, myPrefs).filter((u) => !u.iLiked && !u.isMatch);
  const sortedMatches = (() => {
    const threads = directChats?.threads;
    if (!threads || !Object.keys(threads).length) return matches;
    return [...matches].sort((a, b) => {
      const ta = threads[String(a.telegramId)];
      const tb = threads[String(b.telegramId)];
      const ua = ta?.unreadCount || 0;
      const ub = tb?.unreadCount || 0;
      if ((ua > 0) !== (ub > 0)) return ua > 0 ? -1 : 1;
      const timeA = ta?.lastMessageAt ? new Date(ta.lastMessageAt).getTime() : 0;
      const timeB = tb?.lastMessageAt ? new Date(tb.lastMessageAt).getTime() : 0;
      if (timeA !== timeB) return timeB - timeA;
      return 0;
    });
  })();
  const tabUsers = tab === 'likes' ? likedMe : tab === 'matches' ? sortedMatches : nearbyFiltered;
  // Ошибка относится только к этой версии фото в текущей ленте. На сервер пропуск не отправляем.
  const requirePhoto = tab === 'all' && photoOnly;
  const [failedPhotos, setFailedPhotos] = useState<Map<number, string>>(() => new Map());
  useEffect(() => {
    const reset = () => setFailedPhotos(new Map());
    if (!requirePhoto) return reset();
    window.addEventListener('online', reset);
    return () => window.removeEventListener('online', reset);
  }, [requirePhoto]);
  const feedCandidates = tabUsers.filter((u) => matchesGoalFilter(u, selectedGoal));
  const filteredUsers = requirePhoto
    ? feedCandidates.filter(u => isOwnPhoto(u.avatarUrl) && failedPhotos.get(u.telegramId) !== u.avatarUrl)
    : feedCandidates;
  const photosUnavailable = requirePhoto && !filteredUsers.length && feedCandidates.some(u => failedPhotos.has(u.telegramId));
  const retryPhotos = photosUnavailable && (
    <div className="p-5 rounded-zine bg-zine-card text-center">
      <p className="text-body text-zine-inkMuted mb-4">{ui('Не получилось загрузить фото, попробуй ещё раз')}</p>
      <button type="button" className={`h-12 px-6 rounded-full bg-zine-terracotta text-zine-paper font-bold ${press}`}
        onClick={() => {
          telegramService.haptic('light');
          setFailedPhotos(new Map());
          if (hasMorePeople) onLoadMorePeople?.();
        }}>
        {ui('Попробовать ещё раз')}
      </button>
    </div>
  );
  const feedSynergyMap = React.useMemo(
    () => (anyaPlasterOpen ? buildFeedSynergyMap(filteredUsers, myGoals, viewer as Partial<UserProfile>) : new Map<number, PairSynergyPreview>()),
    [anyaPlasterOpen, filteredUsers, myGoals, viewer]
  );
  // «Сыграем?» после 12-й анкеты (подальше от рекомендованных сходок), потом после 23-й и 37-й
  const gameSlots = (() => {
    if (tab !== 'all' || !gameOn) return [];
    const slots: number[] = [];
    for (const target of [11, 22, 36]) {
      for (let i = target; i <= target + 3 && i <= filteredUsers.length - 2; i++) {
        if (wishSlotAt(i) === null && !isPactAt(i) && meetupSlotAt(i) === null) {
          if (i < gameHiddenFrom) slots.push(i);
          break;
        }
      }
    }
    return slots;
  })();
  const guidesCount = users.filter((u) => u.isGuide).length;

  const totalUnreadChats = directChats?.totalUnread || 0;
  const tabs: { id: FeedTab; label: string; count: number; highlight?: boolean }[] = [
    { id: 'all', label: peopleScope === 'nearby' ? 'Рядом' : 'Люди', count: 0 },
    { id: 'likes', label: 'Хотят', count: likedMe.length },
    { id: 'matches', label: 'На связи', count: totalUnreadChats > 0 ? totalUnreadChats : matches.length, highlight: totalUnreadChats > 0 }
  ];

  useLayoutEffect(() => {
    if (!scrollToUser) return;
    const index = filteredUsers.findIndex((u) => u.telegramId === scrollToUser);
    const list = listRef.current;
    if (index >= 0 && list) {
      setScrollToUser(null);
      // Карточки «Хочу сходить» выше анкеты тоже занимают по экрану
      const extraCards = filteredUsers.slice(0, index).reduce((n, _, i) => n + Number(wishSlotAt(i) !== null) + Number(isPactAt(i)) + Number(meetupSlotAt(i) !== null) + Number(gameSlots.includes(i)), 0);
      list.scrollTo({ top: (index + extraCards + (hasIntroRef.current ? 1 : 0)) * list.clientHeight });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollToUser, filteredUsers.length]);

  const showGuidesBanner = isTourist && tab === 'all' && selectedGoal !== 'guides' && guidesCount > 0;
  const [hintUser, setHintUser] = useState<number | null>(null);
  const hintId = invitation?.userId;
  React.useEffect(() => {
    if (tab !== 'all' || !hintId) { setHintUser(null); return; }
    if (invitationSettings(hintId).due) setHintUser(hintId);
  }, [tab, hintId]);
  const inviteHint = tab === 'all' && invitation && hintUser === hintId ? invitation : null;
  const hasIntro = tab === 'all' && (Boolean(inviteHint) || Boolean(topSlot) || showGuidesBanner);
  const isEmpty = filteredUsers.length === 0 && !hasIntro;
  const postcard = tab === 'all' && peopleScope !== 'all' && !hasMorePeople ? (
    <div className="w-full rounded-zine border border-zine-border bg-zine-cardElevated p-5 text-center">
      <div className="text-[40px]" aria-hidden>💌</div>
      <h3 className="font-serif font-bold text-title text-zine-ink">{ui('А если чуть дальше?')}</h3>
      <p className="mt-2 mb-4 text-body text-zine-inkMuted">{ui('Здесь пока больше нет анкет. Вдруг твой будущий друг живёт в другом городе?')}</p>
      <button type="button" onClick={openCities} className="min-h-[48px] px-5 rounded-full bg-zine-terracotta text-zine-paper font-bold active:scale-[0.98] transition-transform">{ui('Посмотреть другие города')}</button>
    </div>
  ) : null;
  const loadingNearby = tab === 'all' && peopleLoading;
  useEffect(() => {
    const root = listRef.current;
    const postcards = root?.querySelectorAll('[data-meetup-reel]');
    if (tab !== 'all' || !root || !postcards?.length || typeof IntersectionObserver === 'undefined') {
      setIsMeetupInView(false);
      return;
    }
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.intersectionRatio >= 0.6) {
          visible.add(entry.target);
          const ids=entry.target.getAttribute('data-bundle')?.split(',').filter(id=>!shownToday().includes(id));
          if(ids?.length)noteShown(ids);
        }
        else visible.delete(entry.target);
      });
      setIsMeetupInView(visible.size > 0);
    }, { root, threshold: 0.6 });
    postcards.forEach(postcard => observer.observe(postcard));
    return () => observer.disconnect();
  }, [tab, selectedGoal, filteredUsers.length, personalMeetups, pinned, hiddenMeetupGroups, loadingNearby, pactAgreedAt]);
  const hasIntroRef = useRef(hasIntro);
  hasIntroRef.current = hasIntro;
  const hint =
    selectedGoal === 'guides'
      ? '🧭 Покажут город бесплатно. Об условиях договаривайтесь лично.'
      : selectedGoal === 'empaths'
      ? '🫶 Те, кто отметил: умею слушать и поддерживать.'
      : selectedGoal === 'venting'
      ? FEED_TEXTS.ventingHint
      : '';

  return (
    <div className="h-full w-full bg-zine-paper flex flex-col overflow-hidden">
      {/* Шапка на однотонном фоне: слева ☰ меню/уведомления, по центру вкладки, справа профиль */}
      <div className="relative shrink-0 px-3 pt-2.5 pb-2">
        <div className="flex items-center gap-2">
          <NavDrawerSlot />

          {/* Вкладки: рядом / хотят пообщаться / на связи */}
          <div className="flex h-[44px] min-w-0 flex-1 items-center overflow-x-auto rounded-full border border-zine-border bg-zine-cardElevated p-0.5 shadow-zine-sm no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (tab === t.id) return;
                  telegramService.haptic('light');
                  setJustSkipped(null);
                  setTab(t.id);
                }}
                aria-label={`${t.label}${t.count > 0 ? `: ${t.count}` : ''}`}
                aria-pressed={tab === t.id}
                className={`flex h-full min-w-max flex-[1_0_auto] items-center justify-center gap-1 rounded-full px-1.5 text-[13px] font-bold leading-none whitespace-nowrap focus-visible:-outline-offset-2 ${
                  tab === t.id ? 'bg-zine-terracotta/15 text-zine-ink' : 'text-zine-inkMuted'
                } ${press}`}
              >
                <span>{t.label}</span>
                {t.count > 0 && (
                  <span
                    aria-hidden="true"
                    className={`min-w-4 rounded-full px-1.5 py-0.5 text-center text-xs font-bold tabular-nums ${
                      t.highlight ? 'bg-zine-terracotta text-white' : 'bg-zine-terracotta/15 text-zine-ink'
                    }`}
                  >
                    {t.count > 99 ? '99+' : t.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <SerialTvSlot />
        </div>

        {/* Вторая строка только в «Рядом»: кнопка «Свободен сейчас», активная цель и фильтры */}
        {(tab === 'all' || activeGoal) && (
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {tab === 'all' && (
                React.isValidElement<{ compact?: boolean }>(wantNowSlot)
                  ? React.cloneElement(wantNowSlot, {
                      compact: true
                    })
                  : wantNowSlot
              )}
              {tab === 'all' && isMeetupInView ? (
                <h2 className="min-w-0 flex-1 truncate text-center font-serif text-[clamp(15px,4.6vw,20px)] font-bold leading-[1.05] text-zine-ink">
                  Найди <span className="text-zine-terracotta">ДРУЗЕЙ</span><br />на сходке
                </h2>
              ) : activeGoal ? (
                <button
                  onClick={() => {
                    telegramService.haptic('selection');
                    onSelectGoal('all');
                  }}
                  className="h-9 pl-3 pr-2 rounded-full bg-zine-ink text-zine-paper text-sm2 font-semibold flex items-center gap-1.5 cursor-pointer truncate"
                >
                  {activeGoal.emoji && <span className="text-[16px] leading-none">{activeGoal.emoji}</span>}
                  <span className="truncate">{activeGoal.label}</span>
                  <X size={16} className="shrink-0 opacity-60" />
                </button>
              ) : tab === 'all' && filters.availableOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setFilters({ ...filters, availableOnly: false });
                  }}
                  className="h-9 pl-3 pr-2 rounded-full border border-[#2FA36B]/40 bg-[#2FA36B]/14 text-[#1F7A4D] dark:text-[#4CD08D] text-sm2 font-bold flex items-center gap-1.5 cursor-pointer truncate active:scale-[0.98] transition-transform"
                >
                  <span aria-hidden className="text-[14px] leading-none">⚡</span>
                  <span className="truncate">Свободны сейчас</span>
                  <X size={15} className="shrink-0 opacity-75" />
                </button>
              ) : (
                tab === 'all' && <button type="button" onClick={openCities}
                  className="flex-1 min-w-0 flex items-center justify-center gap-1 min-h-[44px] rounded-full bg-zine-card px-2 text-sm2 font-bold text-zine-ink active:scale-[0.98] transition-transform">
                  📍 <span className="truncate">{scopeTitle}</span> ⌄
                </button>
              )}
            </div>

            {plusFeed.enabled && tab === 'all' && <button type="button" aria-label="ГУЛЯЙ+" title="ГУЛЯЙ+"
              className="relative grid size-[44px] shrink-0 place-items-center rounded-full bg-zine-mustard/15 border border-zine-mustard/40 shadow-zine-sm text-zine-ink transition-transform active:scale-[0.98]"
              onClick={() => { telegramService.haptic('light'); plusFeed.open(); }}>
              <span className="font-serif font-bold text-xl leading-none -rotate-6">Г<span className="text-zine-terracotta">+</span></span>
            </button>}
            {tab === 'all' && (
              <button
                type="button"
                data-analytics="people_filters"
                onClick={() => {
                  telegramService.haptic('light');
                  setIsFiltersOpen(true);
                }}
                aria-label={activeFilters > 0 ? `Фильтры: ${activeFilters}` : 'Фильтры'}
                className={`relative grid size-[44px] shrink-0 place-items-center rounded-full border border-zine-border bg-zine-cardElevated text-zine-ink shadow-zine-sm ${press}`}
              >
                <span className={`grid size-8 place-items-center rounded-full ${activeFilters > 0 ? 'bg-zine-terracotta/15' : 'bg-zine-card'}`}>
                  <SlidersHorizontal size={18} aria-hidden />
                </span>
                {activeFilters > 0 && (
                  <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-zine-paper bg-zine-terracotta px-1 text-xs font-bold leading-none text-white">
                    {activeFilters}
                  </span>
                )}
              </button>
            )}
          </div>
        )}
        {/* Смена заголовка на сходке не должна менять высоту ленты: все карточки
            занимают по экрану, и сдвиг вернёт наблюдатель за порог видимости. */}
        {tab === 'all' && (activeGoal || filters.availableOnly) && (
          <button type="button" onClick={openCities} className="w-full min-h-[44px] truncate text-sm2 font-bold text-zine-ink active:scale-[0.98] transition-transform">
            📍 {scopeTitle} ⌄
          </button>
        )}
        {tab !== 'all' && hint && <p className="mt-2 px-1 text-cap font-semibold text-zine-inkMuted">{hint}</p>}

        {/* Плашка пропуска живёт в шапке поверх второй строки, чтобы не перекрывать фото следующей анкеты */}
        {justSkipped && (
          <UndoToast
            compact
            topClass="bottom-2"
            text={`Скрыто: ${justSkipped.user.firstName}`}
            subtext={FEED_TEXTS.skipped}
            onDone={() => setJustSkipped(null)}
            onUndo={() => {
              onUnskip?.(justSkipped.user, Math.max(0, justSkipped.index));
              setScrollToUser(justSkipped.user.telegramId);
              setJustSkipped(null);
            }}
            secondary={{
              label: '🙈',
              ariaLabel: 'Скрыть навсегда',
              onClick: () => {
                telegramService.haptic('medium');
                onReact(justSkipped.user, 'dislike');
                setJustSkipped(null);
              }
            }}
          />
        )}
      </div>

      <div ref={inboxRoot} className="relative flex-1 min-h-0">
      {isEmpty && !loadingNearby && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
          {retryPhotos || (tab === 'all' && activeFilters > 0 && users.length > 0 ? (
            <div className="w-full p-8 rounded-zine bg-zine-card text-center">
              <div className="text-[44px] mb-3">🔍</div>
              <h3 className="font-serif font-bold text-title text-zine-ink mb-2">Под фильтры никто не подходит</h3>
              <p className="text-body text-zine-inkMuted mb-5">Попробуй ослабить фильтры, например увеличить расстояние.</p>
              <button data-analytics="people_filters" onClick={() => setIsFiltersOpen(true)} className="h-12 px-6 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer">
                Изменить фильтры
              </button>
            </div>
          ) : (
            postcard || <EmptyState tab={tab} />
          ))}
        </div>
      )}
        {loadingNearby ? (
          <div className="flex h-full flex-col gap-4 px-4 pb-5 pt-2 motion-safe:animate-pulse" role="status">
            <span className="sr-only">Загружаем анкеты</span>
            <div className="flex-1 rounded-zine bg-zine-card" />
            <div className="h-6 w-36 rounded-full bg-zine-card" />
            <div className="h-4 w-24 rounded-full bg-zine-card" />
            <div className="h-12 rounded-full bg-zine-card" />
          </div>
        ) : (
        <div
          key={`${tab}-${selectedGoal}`}
          ref={listRef}
          onTouchStart={() => { if (justSkipped) setJustSkipped(null); }}
          onWheel={() => { if (justSkipped) setJustSkipped(null); }}
          className={`relative h-full overflow-y-auto snap-y snap-mandatory no-scrollbar ${isEmpty ? 'pointer-events-none' : ''}`}
        >
          {/* Вступление: «Первые шаги» и подсказка туристам */}
          {hasIntro && (
            <section className="relative h-full w-full snap-start snap-always overflow-y-auto no-scrollbar bg-zine-paper px-4 pt-4 pb-6 flex flex-col gap-4">
              {inviteHint && <CityIgniteCard {...inviteHint} onDismiss={() => setHintUser(null)} />}
              {topSlot}
              {showGuidesBanner && (
                <section className="p-4 rounded-zine bg-zine-cardElevated border border-zine-sky/25">
                  <p className="text-lead font-bold text-zine-ink">🧳 Впервые {getSavedUserCity().inCity}?</p>
                  <p className="mt-1 text-body text-zine-inkMuted">Местные жители готовы показать тебе город бесплатно, просто из любви к родному месту. Обо всех условиях договаривайтесь лично.</p>
                  <button
                    onClick={() => {
                      telegramService.haptic('selection');
                      onSelectGoal('guides');
                    }}
                    className="mt-3 w-full h-12 rounded-zine-sm bg-zine-sky text-white text-body font-bold cursor-pointer"
                  >
                    🧭 Кто покажет город ({guidesCount})
                  </button>
                </section>
              )}
              {filteredUsers.length === 0 && (retryPhotos || postcard || <EmptyState tab={tab} />)}
            </section>
          )}

          <AnimatePresence>
          {filteredUsers.map((user, index) => {
            const slot = wishSlotAt(index);
            const meetup = meetupSlotAt(index);
            return (
            <React.Fragment key={user.id}>
            <PersonReel
              user={user}
              tab={tab}
              inbox={inbox}
              isFirst={index === 0 && !hasIntro}
              eagerPhoto={index < 2}
              onPhotoFailed={requirePhoto ? () => setFailedPhotos(prev => new Map(prev).set(user.telegramId, user.avatarUrl)) : undefined}
              nextAvatarUrl={filteredUsers[index + 1]?.avatarUrl}
              myGoals={myGoals}
              anyaPlasterOpen={anyaPlasterOpen}
              viewerProfile={viewer as Partial<UserProfile>}
              viewerAvatarUrl={(viewer as UserProfile)?.avatarUrl}
              synergyPreview={feedSynergyMap.get(user.telegramId)}
              onOpen={() => {
                telegramService.haptic('selection');
                onSelectUser(user, tab === 'likes');
              }}
              onReact={onReact}
              onUnmatch={onUnmatch ? () => onUnmatch(user) : undefined}
              onGoTogether={onGoTogether ? () => onGoTogether(user) : undefined}
              onHello={onHello ? () => onHello(user) : undefined}
              onDuel={onDuel ? () => onDuel(user) : undefined}
              chatThread={directChats?.threads[String(user.telegramId)]}
              onOpenWishKind={onOpenWishKind}
              onDeclineWave={tab === 'likes' && onDeclineWave ? () => onDeclineWave(user) : undefined}
              onSkip={() => {
                setJustSkipped({ user, index: users.findIndex((u) => u.telegramId === user.telegramId) });
                onSkip ? onSkip(user) : onReact(user, 'dislike');
              }}
              onOpenPlaster={onOpenPlaster}
              onOpenWingInfo={onOpenWingInfo}
              showFirstPlasterCoach={Boolean(
                anyaPlasterOpen &&
                !myHasPlaster &&
                !plasterCoachSeen &&
                tab === 'all' &&
                user.anyaPlaster &&
                !firstPlasterShown &&
                (firstPlasterShown = true)
              )}
              onDismissPlasterCoach={dismissPlasterCoach}
            />
            {anyaPlasterOpen && !myHasPlaster && !plasterInFeedHidden && tab === 'all' && index === 1 && onStartPlasterInterview && (
              <PlasterInFeedCard
                onStartInterview={onStartPlasterInterview}
                onDismiss={dismissPlasterInFeed}
              />
            )}
            {isPactAt(index) && <PactReel onAgree={() => setPactAgreedAt(index)} />}
            {onPlayGame && gameSlots.includes(index) && (
              <GameReel kind={gameKinds[[11, 22, 36].findIndex((t) => index >= t && index <= t + 3)]} fallback="move" onPlay={onPlayGame} onHide={() => setGameHiddenFrom(index)} />
            )}
            {slot !== null && onCreateMeetup && (
              <InvitationReel screen="people" slot={slot} seed={ideaSeed} viewer={viewer} wishes={reelWishes} places={places}
                onCreate={onCreateMeetup} onWho={onOpenWishPeople} onOpenMine={() => onOpenWish?.(true)} onChanged={onWishesChanged} />
            )}
            {meetup && (
              <section className="h-full snap-start snap-always" aria-label="Подборка сходок"
                data-bundle={control&&!hiddenMeetupGroups.has(meetup.group)?meetup.items.map(item=>item.event.id).join(','):undefined}
                data-meetup-reel={hiddenMeetupGroups.has(meetup.group) ? undefined : ''}>
                {hiddenMeetupGroups.has(meetup.group) ? (
                  <p className="grid h-full place-items-center p-4 text-center text-body text-zine-inkMuted">Листай дальше, чтобы вернуться к анкетам.</p>
                ) : !control ? (
                  <PersonalInvite key={meetup.items[0].event.id} item={meetup.items[0]} onOpen={()=>{
                    const {event,wishId}=meetup.items[0];
                    if(wishId) api.markWishMeetupOpened(wishId,event.id);
                    onOpenEvent?.(event);
                  }} onMore={onOpenMoreMeetups} onHide={()=>{
                    telegramService.haptic('light');
                    notePeopleMeetupHidden();
                    void api.hideEvent(meetup.items[0].event.id).catch(()=>{});
                    setHiddenMeetupGroups(previous=>new Set([...previous,meetup.group]));
                  }}/>
                ) : (
                  <MeetupPostcard items={meetup.items}
                    onOpen={({ event, wishId }) => {
                      void api.meetupInterest(event.id,'open').catch(()=>{});
                      if (wishId) api.markWishMeetupOpened(wishId, event.id);
                      onOpenEvent?.(event);
                    }}
                    onHide={() => {
                      telegramService.haptic('light');
                      notePeopleMeetupHidden();
                      setHiddenMeetupGroups(previous => new Set([...previous, meetup.group]));
                    }}
                    hasMatchingWish={Boolean(meetup.wishId)}
                    onWishAction={onOpenWish ? () => onOpenWish(Boolean(meetup.wishId), meetup.wishId) : undefined}
                  />
                )}
              </section>
            )}
            </React.Fragment>
            );
          })}
          </AnimatePresence>
          {filteredUsers.length > 0 && postcard && <section className="snap-start snap-always h-full px-4 flex items-center">{postcard}</section>}
          {(!isEmpty || photosUnavailable) && tab === 'all' && hasMorePeople && onLoadMorePeople && <LoadMoreSentinel onVisible={onLoadMorePeople} />}
        </div>
        )}

      </div>

      {citiesOpen && <PeopleCitySheet value={peopleScope} onApply={onScopeChange} onClose={() => setCitiesOpen(false)} />}
      {isFiltersOpen && (
        <PeopleFiltersSheet
          onOpenProfilePreferences={onOpenProfilePreferences}
          peopleActions={wantNowSlot}
          scopeTitle={scopeTitle}
          photoOnly={photoOnly}
          onPhotoOnlyChange={onPhotoOnlyChange}
          photoOnlyBusy={photoOnlyBusy}
          photoOnlyReady={photoOnlyReady}
          loading={peopleLoading}
          hideDistance={peopleScope !== 'nearby'}
          value={filters}
          onChange={setFilters}
          goal={selectedGoal}
          onGoalChange={onSelectGoal}
          myPrefs={myPrefs}
          anyaPlasterOpen={anyaPlasterOpen}
          // На сервере подходит больше, чем уже загружено; «Покажут город» и «Эмпаты» — только на месте
          resultCount={
            selectedGoal === 'guides' || selectedGoal === 'empaths' || selectedGoal === 'venting' || peopleTotal == null
              ? applyPeopleFilters(users, filters, myPrefs).filter((u) => !u.iLiked && !u.isMatch && matchesGoalFilter(u, selectedGoal)).length
              : peopleTotal
          }
          onClose={() => setIsFiltersOpen(false)}
        />
      )}
    </div>
  );
};

// Невидимая отметка в конце списка: за 6 анкет до конца пачки просим следующие 30 анкет
const LoadMoreSentinel: React.FC<{ onVisible: () => void }> = ({ onVisible }) => {
  const ref = useRef<HTMLDivElement>(null);
  const onVisibleRef = useRef(onVisible);
  onVisibleRef.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && onVisibleRef.current(),
      { root: el.parentElement, rootMargin: '0px 0px 600% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} aria-hidden className="h-px w-full shrink-0" />;
};

// Для главного фото под фильтром сами обрабатываем ошибку до подстановки буквы в main.tsx.
const ReelPhoto = ({ onFailed, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { onFailed?: () => void }) => {
  const [retry, setRetry] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!onFailed) return <img {...props} />;

  const failed = () => {
    if (retry) return onFailed();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setRetry(true), 800);
  };
  return (
    <img {...props} key={Number(retry)} data-required-photo="" style={{ visibility: 'hidden' }}
      onError={failed}
      onLoad={event => {
        const img = event.currentTarget;
        if (img.naturalWidth <= 2 && img.naturalHeight <= 2) return failed();
        img.style.visibility = 'visible';
        props.onLoad?.(event);
      }}
    />
  );
};

const ignorePreviewAction = () => {};

// Та же карточка, что в «Людях». У примерки нет собеседника и его истории просмотров.
export function FeedCardPreview({ user, liked }: { user: UserProfile; liked: boolean }) {
  const profile = { ...user, anyaPlaster: visiblePlaster(user), likedMe: liked,
    isMatch: false, iLiked: false, mutualSerious: false };
  return (
    <div {...{ inert: '' }} aria-hidden="true"
      className="feed-card-preview w-full h-full pointer-events-none [&_*]:!pointer-events-none">
      <PersonReel preview user={profile} tab={liked ? 'likes' : 'all'} isFirst anyaPlasterOpen
        onOpen={ignorePreviewAction} onReact={ignorePreviewAction} onSkip={ignorePreviewAction}
        onOpenPlaster={ignorePreviewAction} onOpenWingInfo={ignorePreviewAction} />
    </div>
  );
}

/**
 * Человек: сверху чистое фото, под ним анкета на сплошном фоне и кнопки 🙈 и 👋 под большим пальцем
 */
export const PersonReel: React.FC<{
  user: UserProfile;
  tab: FeedTab;
  preview?: boolean;
  inbox?: InboxVisit | null;
  isFirst: boolean;
  eagerPhoto?: boolean;
  onPhotoFailed?: () => void;
  nextAvatarUrl?: string;
  myGoals?: ActivityGoal[];
  anyaPlasterOpen?: boolean;
  viewerProfile?: Partial<UserProfile>;
  viewerAvatarUrl?: string;
  synergyPreview?: PairSynergyPreview;
  onOpen: () => void;
  onReact: (user: UserProfile, type: ReactionType) => Promise<unknown> | void;
  onSkip: () => void;
  onDeclineWave?: () => Promise<void>;
  onUnmatch?: () => Promise<void>;
  onGoTogether?: () => void;
  onHello?: () => void;
  onDuel?: () => void;
  chatThread?: DirectChatThreadSummary;
  onOpenWishKind?: (kind: string, sport?: string) => void;
  onOpenPlaster?: (user: UserProfile, tab: PlasterTabKey) => void;
  onOpenWingInfo?: () => void;
  showFirstPlasterCoach?: boolean;
  onDismissPlasterCoach?: () => void;
}> = ({ user, tab, preview = false, inbox, isFirst, onPhotoFailed, eagerPhoto = isFirst, nextAvatarUrl, myGoals, anyaPlasterOpen = false, viewerProfile, viewerAvatarUrl, synergyPreview, onOpen, onReact, onSkip, onDeclineWave, onUnmatch, onGoTogether, onHello, onDuel, chatThread, onOpenWishKind, onOpenPlaster, onOpenWingInfo, showFirstPlasterCoach, onDismissPlasterCoach }) => {
  const [busy, setBusy] = useState<ReactionType | 'unmatch' | 'decline' | null>(null);
  const [isConfirmingHide, setIsConfirmingHide] = useState(false);
  const [isConfirmingUnmatch, setIsConfirmingUnmatch] = useState(false);
  const [chatRulesOpen, setChatRulesOpen] = useState(false);
  const [synergyOpen, setSynergyOpen] = useState(false);
  const common = new Set(commonGoalIds(user, myGoals));
  const goals = goalsOf(user);
  // Карточка на экране полсекунды — посмотрели (лицо замечаешь и при быстром листании): в следующий раз человек будет ниже
  const [loadedAvatar, setLoadedAvatar] = useState<string>();
  const canMarkSeen = !onPhotoFailed || loadedAvatar === user.avatarUrl;
  const seenRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview || !inbox) return;
    // Учитываем весь SwipeReel, а не только фотографию в его верхней части.
    const card = seenRef.current?.closest('section');
    if (card) return inbox.register(card, user.telegramId);
  }, [preview, inbox, user.telegramId]);
  const nextPreloadedRef = useRef<string>('');
  useEffect(() => {
    const el = seenRef.current;
    if (preview || !el) return;
    let timer: number | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (canMarkSeen) timer = window.setTimeout(() => markPersonSeen(user.telegramId), 500);
          // Пока человек смотрит текущую карточку, заранее прогреваем главное фото следующей анкеты в ленте
          if (nextAvatarUrl && nextPreloadedRef.current !== nextAvatarUrl) {
            nextPreloadedRef.current = nextAvatarUrl;
            const img = new Image();
            img.src = nextAvatarUrl;
          }
        } else {
          window.clearTimeout(timer);
        }
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [preview, user.telegramId, nextAvatarUrl, canMarkSeen]);
  // Главное фото и ещё до 5
  const gallery = [user.avatarUrl, ...(user.photos || []).map(photoSrc)];
  const [photoIndex, setPhotoIndex] = useState(0);
  const displayedLook = useDisplayedLook(user);
  const look = photoIndex === 0 ? displayedLook : undefined;
  const [photoOpen, setPhotoOpen] = useState(false);
  // Главное фото загрузилось — подгружаем только второе; остальные — когда начали листать.
  // Раньше качали все 5 фото каждой анкеты в ленте, даже если их не смотрели: лишний трафик
  const preloaded = useRef(0);
  const preload = (upTo: number) => {
    gallery.slice(preloaded.current + 1, upTo).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
    preloaded.current = Math.max(preloaded.current, upTo - 1);
  };
  const preloadNext = () => preload(2);
  const preloadGallery = () => preload(gallery.length);
  const showPhoto = (step: number) => {
    preloadGallery();
    telegramService.haptic('selection');
    setPhotoIndex((i) => (i + step + gallery.length) % gallery.length);
  };
  // Статусы человека: на связи, хочет пообщаться, гид, «поныть», «могу сейчас».
  // «🍩 Кормлю ГУЛЯЙ-Печку» — плашкой на фото, чтобы не занимать место под ним
  // На своей вкладке «На связи» и «Хочет пообщаться» не повторяем; «Эмпат» — в анкете
  const statuses = [
    isCityWave(user) && cityWaveBadge,
    user.mutualSerious && {
      text: '❤️ Оба ищете серьёзные отношения',
      cls: 'bg-[#C77D86]/55 backdrop-blur-sm border border-white/25 text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.35)]'
    },
    user.isMatch && tab !== 'matches' && { text: '🤝 На связи', cls: 'bg-zine-sage text-white' },
    user.likedMe && !user.isMatch && !isCityWave(user) && tab !== 'likes' && { text: '👋 Хочет пообщаться', cls: 'bg-zine-ink text-zine-paper' },
    isAvailableNow(user) && { text: `⚡ Могу сейчас · до ${formatTime(user.availableUntil)}`, cls: 'bg-[#2FA36B] text-white' },
    isVentingNow(user) && { text: `🫂 Хочется поныть · до ${formatTime(user.ventUntil)}`, cls: 'bg-[#C77D86] text-white' },
    user.isGuide && { text: '🧭 Покажу город', cls: 'bg-zine-sky text-white' }
  ].filter(Boolean) as { text: string; cls: string }[];
  const quota = useWaveState(user); // дневной лимит 👋: 'out' — закончились, число — осталось ≤3
  const waves = preview ? null : quota;
  const canLike = !user.isMatch && !user.iLiked && waves !== 'out';

  // «Скрыть» убирает человека навсегда — сначала спрашиваем
  const react = async (type: ReactionType) => {
    if (busy) return;
    if (type === 'dislike' && !isConfirmingHide) {
      telegramService.haptic('light');
      setIsConfirmingHide(true);
      return;
    }
    telegramService.haptic(type === 'like' ? 'light' : 'medium');
    setBusy(type);
    try {
      const ok = await onReact(user, type);
      if (ok !== false && type === 'like' && tab === 'all' && !user.likedMe) {
        toast.success(`👋 Привет отправлен ${user.firstName}`);
      }
    } finally {
      setBusy(null);
      setIsConfirmingHide(false);
    }
  };

  // «Отменить» в «На связи» — сначала спрашиваем
  const unmatch = async () => {
    if (busy || !onUnmatch) return;
    telegramService.haptic('medium');
    setBusy('unmatch');
    try {
      await onUnmatch();
    } catch {
      telegramService.alert(FEED_TEXTS.unmatchFailed);
    } finally {
      setBusy(null);
      setIsConfirmingUnmatch(false);
    }
  };

  const declineWave = async () => {
    if (busy || !onDeclineWave) return;
    setBusy('decline');
    try {
      await onDeclineWave();
      telegramService.haptic('success');
      toast.success(FEED_TEXTS.waveDeclined);
    } catch {
      telegramService.haptic('error');
      toast.error(FEED_TEXTS.waveDeclineFailed);
    } finally {
      setBusy(null);
    }
  };

  const confirmBox = (text: string, yes: React.ReactNode, onYes: () => void, no: string, onNo: () => void) => (
    <div className="p-3 rounded-zine-sm bg-zine-card">
      <p className="text-sm2 mb-2.5">{text}</p>
      <div className="flex gap-2">
        <button onClick={onYes} className="flex-1 h-12 rounded-full bg-zine-danger text-white text-body font-bold flex items-center justify-center cursor-pointer">
          {yes}
        </button>
        <button onClick={onNo} className="flex-1 h-12 rounded-full bg-zine-ink text-zine-paper text-body font-semibold cursor-pointer">
          {no}
        </button>
      </div>
    </div>
  );

  return (
    <SwipeReel
      animateCard={!preview}
      className="flex flex-col"
      rightLabel={canLike && !busy ? '👋 Привет' : undefined}
      leftLabel={user.isMatch || busy ? undefined : onDeclineWave ? FEED_TEXTS.declineWave : tab === 'all' ? FEED_TEXTS.skipStamp : undefined}
      leftBehavior="remove"
      onSwipe={(dir) => {
        if (dir === 'right') react('like');
        else if (onDeclineWave) void declineWave();
        else if (tab === 'all') onSkip();
      }}
    >
      {/* Фото: при включённом режиме пластыря - высокое фото v30 (1-е: пластырь, 2-е: прозрачное стекло «О себе», 3+: стеклянные пилюли) */}
      <div
        ref={seenRef}
        onTouchStart={(e) => {
          if (e.touches.length >= 2) {
            e.stopPropagation();
            preloadGallery();
            telegramService.haptic('light');
            setPhotoOpen(true);
          }
        }}
        className={`${preview ? 'feed-card-preview-photo ' : ''}relative mx-3 flex-1 ${anyaPlasterOpen ? 'min-h-[42%]' : 'min-h-[26%]'} rounded-zine overflow-hidden bg-zine-card ${
          user.mutualSerious ? 'ring-2 ring-[#C77D86]' : ''
        }`}
      >
        <ReelPhoto
          key={photoIndex === 0 && onPhotoFailed ? user.avatarUrl : 'regular'}
          onFailed={photoIndex === 0 ? onPhotoFailed : undefined}
          src={gallery[photoIndex] || user.avatarUrl}
          alt={user.firstName}
          draggable={false}
          onClick={onOpen}
          onLoad={() => {
            if (photoIndex === 0 && onPhotoFailed) setLoadedAvatar(user.avatarUrl);
            if (!preview) preloadNext();
          }}
          className="absolute inset-0 h-full w-full object-cover cursor-pointer"
          loading={eagerPhoto ? 'eager' : 'lazy'}
          fetchPriority={isFirst ? 'high' : undefined}
          decoding="async"
        />
        {/* Несколько фото: тап слева и справа листает, как в сторис; по центру - анкета */}
        {gallery.length > 1 && (
          <>
            {anyaPlasterOpen ? (
              <div className="absolute top-2.5 inset-x-3.5 z-10 flex gap-1.5 pointer-events-none" aria-hidden>
                {gallery.map((src, i) => (
                  <span key={src} className={`h-[3.5px] flex-1 rounded-full ${i === photoIndex ? 'bg-white' : 'bg-white/40'}`} />
                ))}
              </div>
            ) : (
              <div className="absolute top-2.5 inset-x-0 z-10 flex justify-center gap-1.5 pointer-events-none" aria-hidden>
                {gallery.map((src, i) => (
                  <span key={src} className={`w-1.5 h-1.5 rounded-full ${i === photoIndex ? 'bg-white' : 'bg-white/45'}`} />
                ))}
              </div>
            )}
            <button
              type="button"
              aria-label={PHOTO_TEXTS.galleryPrev}
              onClick={() => showPhoto(-1)}
              className={`absolute left-0 top-0 ${anyaPlasterOpen && photoIndex === 0 && user.anyaPlaster ? 'bottom-20' : 'bottom-0'} w-[30%] z-10 flex items-center justify-start pl-2 cursor-pointer`}
            >
              <span className="w-9 h-9 rounded-full bg-black/30 backdrop-blur-sm text-white/90 flex items-center justify-center">
                <ChevronLeft size={22} />
              </span>
            </button>
            <button
              type="button"
              aria-label={PHOTO_TEXTS.galleryNext}
              onClick={() => showPhoto(1)}
              className={`absolute right-0 top-0 ${anyaPlasterOpen && photoIndex === 0 && user.anyaPlaster ? 'bottom-20' : 'bottom-0'} w-[30%] z-10 flex items-center justify-end pr-2 cursor-pointer`}
            >
              <span className="w-9 h-9 rounded-full bg-black/30 backdrop-blur-sm text-white/90 flex items-center justify-center">
                <ChevronRight size={22} />
              </span>
            </button>
          </>
        )}
        {look?.badge && <div className={`absolute ${anyaPlasterOpen && gallery.length > 1 ? 'top-5' : 'top-3'} right-3 z-20 pointer-events-none`}><LookBadge look={look} /></div>}
        {statuses.length > 0 && <span className={`absolute ${anyaPlasterOpen && gallery.length > 1 ? 'top-5' : 'top-3'} left-3 z-20 ${look?.badge ? 'max-w-[calc(100%-125px)]' : 'max-w-[calc(100%-24px)]'} truncate h-8 px-3 rounded-full text-sm2 font-semibold flex items-center pointer-events-none ${statuses[0].cls}`}>{ui(statuses[0].text)}</span>}

        {anyaPlasterOpen ? (
          photoIndex === 0 ? (
            user.anyaPlaster && onOpenPlaster ? (
              <AnyaPlasterOverlay
                material={look?.material}
                plaster={user.anyaPlaster}
                onOpenTab={(t) => onOpenPlaster(user, t)}
                showCoachHint={showFirstPlasterCoach}
                onDismissCoach={onDismissPlasterCoach}
              />
            ) : (
              <div className="absolute bottom-2.5 inset-x-3 z-20 pointer-events-none grid justify-items-start">
                <LiveStatusText status={user.liveStatus} compact />
                <MeetupExperience user={user} onPhoto />
                {look && <LookPatch look={look} user={user} />}
              </div>
            )
          ) : photoIndex === 1 && user.bio?.trim() ? (
            <button
              type="button"
              data-no-swipe
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              className="absolute inset-x-3 bottom-3 z-20 rounded-[18px] px-3.5 py-2.5 text-left flex items-start gap-2 cursor-pointer active:scale-[0.99] transition-transform"
              style={{
                background: 'linear-gradient(135deg, rgba(26,20,16,0.40) 0%, rgba(38,29,23,0.32) 100%)',
                backdropFilter: 'blur(5px) saturate(1.2)',
                WebkitBackdropFilter: 'blur(5px) saturate(1.2)',
                border: '1px solid rgba(255,251,244,0.34)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 6px 18px rgba(12,8,5,0.22)'
              }}
            >
              <span
                aria-hidden="true"
                className="font-serif font-bold text-[26px] leading-[0.82] text-[#F8CA78] shrink-0 mt-0.5 select-none"
                style={{ textShadow: '0 1px 3px rgba(12,8,5,0.45)' }}
              >
                “
              </span>
              <span
                className="flex-1 min-w-0 text-[13.6px] font-semibold leading-[1.36] text-[#FFFDF9] line-clamp-3"
                style={{ textShadow: '0 1px 3px rgba(12,8,5,0.72)' }}
              >
                {user.bio}
              </span>
            </button>
          ) : (
            (goals.length > 0 || (user.goesWith && GOES_WITH[user.goesWith])) && (
              <div data-no-swipe className="absolute inset-x-0 bottom-3 z-20 flex items-center">
                <div
                  className="w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pl-3 pr-9 py-0.5"
                  style={{
                    maskImage: 'linear-gradient(90deg, #000 0%, #000 88%, rgba(0,0,0,0.18) 98%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(90deg, #000 0%, #000 88%, rgba(0,0,0,0.18) 98%, transparent 100%)'
                  }}
                >
                  {goals.filter((g) => common.has(g.id)).map((goal) => (
                    <span
                      key={goal.id}
                      className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.8px] font-bold text-[#FFFDF9] inline-flex items-center gap-1"
                      style={{
                        background: 'linear-gradient(135deg, rgba(226,160,63,0.38) 0%, rgba(32,23,15,0.36) 100%)',
                        backdropFilter: 'blur(4.5px) saturate(1.2)',
                        WebkitBackdropFilter: 'blur(4.5px) saturate(1.2)',
                        border: '1.3px solid rgba(252,210,124,0.86)',
                        textShadow: '0 1px 2.5px rgba(10,7,5,0.72)'
                      }}
                    >
                      ★ {goal.emoji} {goal.label}
                    </span>
                  ))}
                  {user.goesWith && GOES_WITH[user.goesWith] && (
                    <span
                      className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.8px] font-bold text-[#FFFDF9] inline-flex items-center gap-1"
                      style={{
                        background: 'rgba(24,18,14,0.36)',
                        backdropFilter: 'blur(4.5px) saturate(1.2)',
                        WebkitBackdropFilter: 'blur(4.5px) saturate(1.2)',
                        border: '1px solid rgba(255,251,244,0.38)',
                        textShadow: '0 1px 2.5px rgba(10,7,5,0.72)'
                      }}
                    >
                      {GOES_WITH[user.goesWith].emoji} {GOES_WITH[user.goesWith].label}
                    </span>
                  )}
                  {goals.filter((g) => !common.has(g.id)).map((goal) => (
                    <span
                      key={goal.id}
                      className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.8px] font-bold text-[#FFFDF9] inline-flex items-center gap-1"
                      style={{
                        background: 'rgba(24,18,14,0.36)',
                        backdropFilter: 'blur(4.5px) saturate(1.2)',
                        WebkitBackdropFilter: 'blur(4.5px) saturate(1.2)',
                        border: '1px solid rgba(255,251,244,0.38)',
                        textShadow: '0 1px 2.5px rgba(10,7,5,0.72)'
                      }}
                    >
                      {goal.emoji} {goal.label}
                    </span>
                  ))}
                </div>
                {goals.length + Number(Boolean(user.goesWith)) > 2 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full bg-black/45 backdrop-blur-sm text-white text-[13px] font-extrabold flex items-center justify-center"
                  >
                    ›
                  </span>
                )}
              </div>
            )
          )
        ) : photoIndex === 0 && user.anyaPlaster && onOpenPlaster ? (
          <AnyaPlasterOverlay
            material={look?.material}
            plaster={user.anyaPlaster}
            onOpenTab={(t) => onOpenPlaster(user, t)}
            showCoachHint={showFirstPlasterCoach}
            onDismissCoach={onDismissPlasterCoach}
          />
        ) : (
          <div className="absolute bottom-2.5 inset-x-3 z-20 pointer-events-none grid justify-items-start">
            <LiveStatusText status={user.liveStatus} compact />
            <MeetupExperience user={user} onPhoto />
            {look && <LookPatch look={look} user={user} />}
          </div>
        )}
      </div>

      {photoOpen && (
        <PhotoLightbox
          photos={gallery.filter(Boolean)}
          index={photoIndex}
          alt={user.firstName}
          onIndexChange={(i) => setPhotoIndex(i)}
          onClose={() => setPhotoOpen(false)}
        />
      )}

      {synergyOpen && (
        <AnyaSynergySheet
          user={user}
          viewer={viewerProfile}
          viewerAvatarUrl={viewerAvatarUrl}
          myGoals={myGoals}
          preview={synergyPreview}
          onClose={() => setSynergyOpen(false)}
          onWave={canLike ? () => void react('like') : undefined}
          onOpenFullProfile={() => {
            setSynergyOpen(false);
            onOpen();
          }}
        />
      )}

      {/* Нижняя часть карточки: при включённом режиме пластыря - лаконичный эталонный стек v30 с капсулой «Ты ✦ Фото» */}
      {anyaPlasterOpen ? (
        <div
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest('button')) onOpen();
          }}
          className="shrink-0 px-3.5 pt-2.5 text-zine-ink cursor-pointer space-y-2"
        >
          {statuses.length > 1 && (
            <div data-no-swipe className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {statuses.slice(1).map((st) => (
                <span key={ui(st.text)} className={`h-6 px-2.5 shrink-0 whitespace-nowrap rounded-full text-cap font-bold flex items-center ${st.cls}`}>
                  {ui(st.text)}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="min-w-0 flex items-center gap-1">
              <h2 className="min-w-0 flex items-center gap-1 font-serif font-bold text-[21px] leading-tight">
                <span className="truncate">
                  {user.firstName}
                  {user.age ? <span className="font-sans font-medium text-zine-inkMuted">, {user.age}</span> : null}
                </span>
              </h2>
              {user.anyaPlaster?.hasOpennessWing && onOpenWingInfo && (
                <PhoenixWingButton onClick={() => onOpenWingInfo()} size={23} />
              )}
              <ChevronRight size={20} className="shrink-0 text-zine-inkMuted/70" aria-hidden />
            </div>

            {user.isMatch && onUnmatch && !isConfirmingUnmatch ? (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('warning');
                  setIsConfirmingUnmatch(true);
                }}
                className="shrink-0 h-8 pl-2 pr-2.5 rounded-full border border-zine-border text-zine-inkMuted text-cap font-semibold flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              >
                <X size={14} />
                {FEED_TEXTS.unmatch}
              </button>
            ) : null}
          </div>
          <PersonCities user={user} />

          {user.isMatch && chatThread?.lastMessagePreview ? (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                if (onHello) onHello();
                else if (user.username) telegramService.openChat(user.username);
              }}
              className={`w-full rounded-2xl border px-3 py-2 text-left flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer ${
                chatThread.unreadCount
                  ? 'border-zine-terracotta/40 bg-zine-terracotta/10 text-zine-ink'
                  : 'border-zine-border/70 bg-zine-card text-zine-ink'
              }`}
            >
              <span className="min-w-0 flex-1 truncate text-sm2 font-semibold">
                <span className="text-zine-inkMuted font-normal">{chatThread.lastMessageMine ? 'Ты: ' : '💬 '}</span>
                {chatThread.lastMessagePreview}
              </span>
              {chatThread.lastMessageMine && (
                <span
                  className="shrink-0 inline-flex items-center"
                  aria-label={chatThread.lastMessageRead ? 'Прочитано' : 'Отправлено'}
                >
                  {chatThread.lastMessageRead ? (
                    <CheckCheck size={15} strokeWidth={2.25} className="text-zine-sage" aria-hidden />
                  ) : (
                    <Check size={15} strokeWidth={2.25} className="text-zine-inkMuted/75" aria-hidden />
                  )}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              data-no-swipe
              onClick={(e) => {
                e.stopPropagation();
                telegramService.haptic('light');
                setSynergyOpen(true);
              }}
              className="w-full rounded-2xl bg-zine-terracotta/10 dark:bg-zine-cardElevated border border-zine-terracotta/30 px-3 py-2 text-left flex items-center gap-2.5 active:scale-[0.985] transition-transform cursor-pointer"
            >
              <span className="relative w-[46px] h-[30px] shrink-0">
                {viewerAvatarUrl ? (
                  <img
                    src={viewerAvatarUrl}
                    alt="Ты"
                    loading={eagerPhoto ? 'eager' : 'lazy'}
                    decoding="async"
                    className="absolute left-0 top-0 w-[30px] h-[30px] rounded-full object-cover border-2 border-zine-cardElevated"
                  />
                ) : (
                  <span className="absolute left-0 top-0 w-[30px] h-[30px] rounded-full bg-[#E8CFAF] text-[#3D2718] text-[10.5px] font-extrabold flex items-center justify-center border-2 border-zine-cardElevated">
                    Ты
                  </span>
                )}
                <img
                  src={user.avatarUrl}
                  alt={user.firstName}
                  loading={eagerPhoto ? 'eager' : 'lazy'}
                  decoding="async"
                  className="absolute left-[17px] top-0 w-[30px] h-[30px] rounded-full object-cover border-2 border-zine-cardElevated"
                />
                <span className="absolute left-[13px] -bottom-0.5 w-[15px] h-[15px] rounded-full bg-zine-terracotta text-white text-[9px] flex items-center justify-center border-[1.5px] border-zine-cardElevated">
                  ✦
                </span>
              </span>
              <span className="flex-1 min-w-0 font-serif font-bold text-[13.6px] leading-[1.2] text-zine-ink line-clamp-2">
                {ui(preview ? 'Ты + я · Что у нас общего?' : (synergyPreview ?? buildQuickSynergyPreview(user, myGoals, viewerProfile)).line)}
              </span>
              <span className="text-zine-terracotta font-extrabold text-[17px] leading-none shrink-0">›</span>
            </button>
          )}
        </div>
      ) : (
        <div
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest('button')) onOpen();
          }}
          className="shrink-0 px-4 pt-3 text-zine-ink cursor-pointer"
        >
          {/* Статусы — компактной строкой */}
          {statuses.length > 1 && (
            <div data-no-swipe className="mb-1.5 flex gap-1.5 overflow-x-auto no-scrollbar">
              {statuses.slice(1).map((st) => (
                <span key={ui(st.text)} className={`h-7 px-2.5 shrink-0 whitespace-nowrap rounded-full text-cap font-bold flex items-center ${st.cls}`}>
                  {ui(st.text)}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <h2 className="flex-1 min-w-0 flex items-center gap-1 font-serif font-bold text-title leading-tight">
              <span className="truncate">
                {user.firstName}
                {user.age ? <span className="font-sans font-medium text-zine-inkMuted">, {user.age}</span> : null}
              </span>
              {user.anyaPlaster?.hasOpennessWing && onOpenWingInfo && (
                <PhoenixWingButton onClick={() => onOpenWingInfo()} size={19} />
              )}
              <ChevronRight size={22} className="shrink-0 text-zine-inkMuted/70" aria-hidden />
            </h2>
            {user.isMatch && onUnmatch && !isConfirmingUnmatch && (
              <button
                onClick={() => {
                  telegramService.haptic('warning');
                  setIsConfirmingUnmatch(true);
                }}
                className="shrink-0 h-8 pl-2 pr-2.5 rounded-full border border-zine-border text-zine-inkMuted text-cap font-semibold flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
              >
                <X size={14} />
                {FEED_TEXTS.unmatch}
              </button>
            )}
          </div>
          <PersonCities user={user} />
          {tab === 'all' && <SharedPeopleAnswers answers={user.sharedAnswers} compact />}
          {!user.isMatch && user.questionnaire?.activities?.length > 0 && <p className="mt-1 text-sm2 line-clamp-1"><b>Позови на:</b> {user.questionnaire.activities.join(' · ')}</p>}
          {(goals.length > 0 || (user.goesWith && GOES_WITH[user.goesWith])) && (
          <div data-no-swipe className="mt-2 -mx-4 px-4 flex gap-1.5 overflow-x-auto no-scrollbar fade-right">
            {goals.filter((g) => common.has(g.id)).map((goal) => (
              <span key={goal.id} className="h-8 px-3 shrink-0 whitespace-nowrap rounded-full border border-zine-mustard bg-zine-mustard/15 text-zine-mustardInk text-sm2 font-semibold flex items-center gap-1.5">
                {goal.emoji} {goal.label}
              </span>
            ))}
            {user.goesWith && GOES_WITH[user.goesWith] && (
              <span className="h-8 px-3 shrink-0 whitespace-nowrap rounded-full border border-zine-border bg-zine-card text-sm2 font-semibold flex items-center gap-1.5">
                {GOES_WITH[user.goesWith].emoji} {GOES_WITH[user.goesWith].label}
              </span>
            )}
            {goals.filter((g) => !common.has(g.id)).map((goal) => (
              <span key={goal.id} className="h-8 px-3 shrink-0 whitespace-nowrap rounded-full border border-zine-border bg-zine-card text-sm2 font-semibold flex items-center gap-1.5">
                {goal.emoji} {goal.label}
              </span>
            ))}
          </div>
          )}
          {user.why && user.why.length > 0 && (
            <div data-no-swipe className="mt-2 -mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar fade-right text-sm2 font-semibold text-zine-mustard whitespace-nowrap">
              {user.why.map((reason, i) => {
                const isWish = i === user.why!.length - 1 && !!user.wishKinds?.length && !!onOpenWishKind;
                return (
                  <React.Fragment key={reason}>
                    {i > 0 && <span className="shrink-0 text-zine-mustard/60">·</span>}
                    {isWish ? (
                      <button
                        onClick={() => {
                          telegramService.haptic('selection');
                          onOpenWishKind!(user.wishKinds![0].kind, user.wishKinds![0].sport);
                        }}
                        className="shrink-0 flex items-center gap-1 underline underline-offset-4 decoration-zine-mustard/60 cursor-pointer"
                      >
                        {ui(reason)}
                        <ChevronRight size={16} className="shrink-0" />
                      </button>
                    ) : (
                      <span className="shrink-0">{ui(reason)}</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
          {user.bio && <p className="mt-2 text-sm2 text-zine-inkMuted line-clamp-2">{user.bio}</p>}
          {user.isMatch && chatThread?.lastMessagePreview && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                if (onHello) onHello();
                else if (user.username) telegramService.openChat(user.username);
              }}
              className={`mt-2.5 w-full rounded-zine-sm border px-3 py-2 text-left flex items-center justify-between gap-2 active:scale-[0.99] transition-transform cursor-pointer ${
                chatThread.unreadCount
                  ? 'border-zine-terracotta/40 bg-zine-terracotta/10 text-zine-ink'
                  : 'border-zine-border/70 bg-zine-card text-zine-ink'
              }`}
            >
              <span className="min-w-0 flex-1 truncate text-sm2 font-semibold">
                <span className="text-zine-inkMuted font-normal">{chatThread.lastMessageMine ? 'Ты: ' : '💬 '}</span>
                {chatThread.lastMessagePreview}
              </span>
              {chatThread.lastMessageMine && (
                <span
                  className="shrink-0 inline-flex items-center"
                  aria-label={chatThread.lastMessageRead ? 'Прочитано' : 'Отправлено'}
                >
                  {chatThread.lastMessageRead ? (
                    <CheckCheck size={15} strokeWidth={2.25} className="text-zine-sage" aria-hidden />
                  ) : (
                    <Check size={15} strokeWidth={2.25} className="text-zine-inkMuted/75" aria-hidden />
                  )}
                </span>
              )}
            </button>
          )}
        </div>
      )}

      {/* Кнопки под большим пальцем; подтверждения — на их месте */}
      <div className={`shrink-0 ${anyaPlasterOpen ? 'px-3.5 pt-2 pb-2.5' : 'px-4 pt-3 pb-3'} text-zine-ink`}>
        {isConfirmingUnmatch ? (
          confirmBox(FEED_TEXTS.unmatchConfirm, busy === 'unmatch' ? <Loader2 size={20} className="animate-spin" /> : FEED_TEXTS.unmatchYes, unmatch, FEED_TEXTS.unmatchNo, () => setIsConfirmingUnmatch(false))
        ) : isConfirmingHide ? (
          confirmBox('🙈 Скрыть навсегда? Вы больше не увидите друг друга.', busy ? <Loader2 size={20} className="animate-spin" /> : 'Да, скрыть', () => react('dislike'), 'Нет', () => setIsConfirmingHide(false))
        ) : user.isMatch ? (
          <div>
            <div className="flex items-center gap-2">
              <button
                data-analytics="chat_open"
                onClick={() => {
                  telegramService.haptic('medium');
                  if (onHello) onHello();
                  else if (user.username) telegramService.openChat(user.username);
                }}
                className="flex-1 min-h-[48px] rounded-full bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <span>💬 Написать</span>
                {Boolean(chatThread?.unreadCount) && (
                  <span className="min-w-5 rounded-full bg-white px-1.5 py-0.5 text-center text-cap font-bold leading-none text-zine-terracotta tabular-nums">
                    {chatThread!.unreadCount > 99 ? '99+' : chatThread!.unreadCount}
                  </span>
                )}
              </button>
              {onDuel && (
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    onDuel();
                  }}
                  className="min-h-[48px] px-4 shrink-0 rounded-full bg-zine-mustard/20 text-zine-ink text-sm2 font-bold flex items-center justify-center cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {DUEL_TEXTS.btn}
                </button>
              )}
              <button
                type="button"
                aria-label="Как устроен чат и правила общения"
                onClick={() => {
                  telegramService.haptic('light');
                  setChatRulesOpen(true);
                }}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-zine-border bg-zine-cardElevated text-zine-inkMuted active:scale-[0.95] transition-transform cursor-pointer"
              >
                <HelpCircle size={20} />
              </button>
            </div>
            {chatRulesOpen && <DirectChatRulesSheet onClose={() => setChatRulesOpen(false)} />}
          </div>
        ) : (
          waves === 'out' ? (
            <WavesOutCard
              rounded="rounded-full"
              hideButton={
                <button onClick={() => react('dislike')} className={`flex-1 h-12 rounded-full border border-zine-border text-body font-semibold flex items-center justify-center gap-2 cursor-pointer ${press}`}>
                  <span className="text-[20px] leading-none">🙈</span>
                  Скрыть
                </button>
              }
            />
          ) : (
          <div>
          <div className="flex gap-2">
            <button onClick={() => react('dislike')} className={`flex-1 h-12 rounded-full border border-zine-border text-body font-semibold flex items-center justify-center gap-2 cursor-pointer ${press}`}>
              <span className="text-[20px] leading-none">🙈</span>
              Скрыть
            </button>
            <button
              data-analytics={preview ? undefined : 'person_wave'} onClick={() => react('like')}
              disabled={user.iLiked}
              className={`flex-[1.6] h-12 rounded-full text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer ${press} ${user.iLiked ? 'bg-zine-sage' : 'bg-zine-terracotta'}`}
            >
              {busy === 'like' ? <Loader2 size={20} className="animate-spin" /> : <span className="text-[20px] leading-none">👋</span>}
              {user.iLiked ? 'Привет отправлен' : 'Пообщаться'}
            </button>
          </div>
          {typeof waves === 'number' && <WavesLeftNote left={waves} />}
          </div>
          )
        )}
      </div>
    </SwipeReel>
  );
};

const EmptyState: React.FC<{ tab: FeedTab }> = ({ tab }) => {
  const content = {
    likes: { emoji: '👋', title: 'Пока никто не передал привет', text: 'Когда кто-то захочет пообщаться, он появится здесь, а бот пришлёт уведомление.' },
    matches: { emoji: '🤝', title: 'Пока никого на связи', text: 'Нажимай 👋 на анкетах. Когда человек ответит тем же, здесь появится кнопка «Написать».' },
    all: { emoji: '🗺', title: 'Здесь пока никого', text: 'Позови друзей, вместе веселее. А ещё загляни чуть позже.' }
  }[tab];

  return (
    <div className="mt-6 p-8 rounded-zine bg-zine-card text-center">
      <div className="text-[44px] mb-3">{content.emoji}</div>
      <h3 className="font-serif font-bold text-title text-zine-ink mb-2">{ui(content.title)}</h3>
      <p className="text-body text-zine-inkMuted">{ui(content.text)}</p>
      {tab === 'all' && (
        <button
          onClick={() => telegramService.shareApp()}
          className="mt-5 h-12 px-6 rounded-full bg-zine-terracotta text-white text-body font-bold cursor-pointer"
        >
          💌 Позвать друзей
        </button>
      )}
    </div>
  );
};

export default FeedScreen;

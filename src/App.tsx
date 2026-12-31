import { PeopleScope, readScope, scopeParams } from './components/people/PeopleCities';
import { newsEdition } from './services/api';
import { applyLanguageSettings, useLanguage } from './i18n/language';
import { useUpdate, type Post as AnnouncementPost } from './announcements/Update';
import type { UpdateTarget } from './services/api';
import { openGroups, refreshInbox, watchChats, type ChatChannel } from './services/chatUpdates';
import { DONATION_SOURCES, type DonationSource } from './analytics/contract';
import { configureAnalytics, analyticsSessionScreen } from './analytics/runtime';
import { AnalyticsScreen } from './analytics/contract';
import { ProfileInviteBanner } from './profile/ProfileInviteBanner';
import { Questionnaire, questionnaireComplete, QUESTIONNAIRE_VERSION, type MissingProfileSection } from './profile/questionnaire';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Toaster, toast as contactToast } from 'sonner';
import { YMaps } from '@pbe/react-yandex-maps';
import { setWaveQuota, setOpenMeetups } from './utils/waves';
import { WAVE_TEXTS } from './texts/waves';
import { telegramService, ShareData, SHARE_EVENT } from './services/telegram';
import { api } from './services/api';
import { MapScreen } from './screens/MapScreen';
import { PARTNERS, type Partner } from './components/partners/partners';
import { PartnerDiscountsSheet } from './components/partners/PartnerDiscountsSheet';
import { PartnerSheet } from './components/partners/PartnerSheet';
import { AgePrompt } from './components/common/AgePrompt';
import { GenderPrompt } from './components/common/GenderPrompt';
import { ACCOUNT_TEXTS } from './texts/account';
import { DeleteAccountSheet } from './components/common/DeleteAccountSheet';
import { AddToHomeSheet } from './components/common/AddToHomeSheet';
import { HelpSheet } from './components/common/HelpSheet';
import { OpenUserContext } from './context/openUser';
import { OpenChatContext } from './context/openChat';
import { FiveSearchContext } from './context/fiveSearch';
import { FiveTopToasts, GlobalFiveSearchStrip, useFiveBeaconController } from './components/games/FiveBeaconOverlay';
import { GoTogetherContext } from './context/connect';
import { DuelSheet, markCoinSeen } from './components/common/ConnectSheets';
import { useContact, openContact, type Person as ContactPerson } from './contact/useContact';
import { PlusContext, usePlusController } from './plus/context';
import { trackPlus } from './plus/tracking';
const PlusHub = React.lazy(() => import('./plus/PlusHub'));
const NewYearStory = React.lazy(() => import('./newYear/NewYearStory'));
const ContactSheet=React.lazy(()=>import('./contact/ContactSheet'));
import type { DirectChatToastData } from './components/common/DirectChatSheet';
import { askBotAccess, setBotAccessKnown, botAccessOk, onBotAccessChange } from './services/botAccess';
import { PeopleFilters, loadFilters, saveFilters, filterQuery } from './components/people/PeopleFilters';
import { WantNowButton } from './components/common/WantNowButton';
import { Notice, NoticeHelpList } from './components/common/NoticeBar';
import { isAvailableNow, type AnyaPlasterOwn, type AnyaPlasterPublic, type PlasterTabKey } from './types';
import { UserBottomSheet } from './components/common/UserBottomSheet';
import { PhoenixWingIcon } from './components/plaster/AnyaPlasterOverlay';

// Второстепенные вкладки и тяжёлые шторки грузятся отдельными чанками, чтобы первый экран («Карта») стартовал мгновенно
const FeedScreen = React.lazy(() => import('./screens/FeedScreen').then((m) => ({ default: m.FeedScreen })));
const EventsScreen = React.lazy(() => import('./screens/EventsScreen').then((m) => ({ default: m.EventsScreen })));
const OnboardingScreen = React.lazy(() => import('./screens/OnboardingScreen').then((m) => ({ default: m.OnboardingScreen })));
const ProfileFormScreen = React.lazy(() => import('./screens/ProfileFormScreen').then((m) => ({ default: m.ProfileFormScreen })));
const DirectChatSheet = React.lazy(() => import('./components/common/DirectChatSheet').then((m) => ({ default: m.DirectChatSheet })));
const DirectChatsListSheet = React.lazy(() => import('./components/common/DirectChatSheet').then((m) => ({ default: m.DirectChatsListSheet })));
const DirectChatToast = React.lazy(() => import('./components/common/DirectChatSheet').then((m) => ({ default: m.DirectChatToast })));
const AnyaPlasterSheet = React.lazy(() => import('./components/plaster/AnyaPlasterSheet').then((m) => ({ default: m.AnyaPlasterSheet })));
const OpennessWingSheet = React.lazy(() => import('./components/plaster/AnyaPlasterSheet').then((m) => ({ default: m.OpennessWingSheet })));
const PlasterManageSheet = React.lazy(() => import('./components/plaster/AnyaOwnerSheets').then((m) => ({ default: m.PlasterManageSheet })));
const PlasterWelcomeSheet = React.lazy(() => import('./components/plaster/AnyaOwnerSheets').then((m) => ({ default: m.PlasterWelcomeSheet })));
const AnyaInterviewSheet = React.lazy(() => import('./components/plaster/AnyaInterviewSheet').then((m) => ({ default: m.AnyaInterviewSheet })));
import { ActivityButton, ActivitySheet } from './components/common/ActivityCenter';
import {
  AppSideDrawer,
  FollowedHostsSheet,
  NavDrawerButton,
  NavDrawerProvider,
  ProfileAccountSheet,
  ProfileAvatarButton
} from './components/common/AppNavOverlays';
import { HostsSheet } from './components/common/HostBadges';
import { syncBoardgameVisit } from './plus/wishVisits';
import { LiveStatusEditor, currentLiveStatus } from './components/common/LiveStatus';
import { readActivitySeen, markActivitySeen } from './utils/activitySeen';
import { pickMeetupCallouts } from './components/map/MeetupCallout';
import { NOTICE_TEXTS } from './texts/notices';
import { NEARBY_TEXTS, NEARBY_DEFAULT, NearbySettings } from './texts/nearby';
import { USERNAME_TEXTS } from './texts/profile';
import { WishMembersSheet } from './components/common/WishMembersSheet';
import { WishKindSheet } from './components/common/WishKindSheet';
import { MatchModal, ReactionType } from './components/common/Reactions';
import { ServerWakingBanner } from './components/common/ServerWakingBanner';
import { TabBar, TabId } from './components/ui/TabBar';
import { BottomSheet } from './components/ui/BottomSheet';
import { MeetupDetailsSheet } from './components/common/MeetupDetailsSheet';
import { GatherSuccess } from './components/events/GatherFields';
import { SmartInviteSheet } from './components/common/SmartInviteSheet';
import { HolidayMoodOverlay } from './components/common/HolidayMoodOverlay';
import { AppPinchZoom } from './components/common/AppPinchZoom';
import type { ForYouItem } from './types';
import { HostJoinItem, HostJoinsSheet, HostJoinToast, MeetupChatSheet, MeetupChatsListSheet, MeetupChatToast, MeetupChatToastData } from './components/common/MeetupChatSheet';
import { DonateSheet } from './components/common/DonateSheet';
import { DonationFeedbackSheet } from './components/common/DonationFeedbackSheet';
import { HostDonateSheet } from './components/common/HostDonateSheet';
import { markHostDonateSeen, takeHostDonateTurn, unseenHostEvents } from './utils/hostDonate';
import { PollSheet } from './components/common/PollSheet';
import { POLL_TEXTS } from './texts/poll';
// Куда может вести кнопка после голоса в опросе
const POLL_TABS: TabId[] = ['main', 'feed', 'events', 'places', 'games'];
import { isReleased, useSerial, SerialSource } from './serial/useSerial';
import { EPISODES, SERIAL_PUBLIC } from './serial/episodes';
import { SerialDefs, SerialResumeStrip, SerialSheet, SerialStrip, SerialTvProvider } from './serial/SerialBits';
import type { SerialEpisode } from './serial/episodes';
import type { GameLaunch } from './components/people/GameReel';
import { FirstStepsCard } from './components/people/FirstSteps';
import { ShareSheet } from './components/common/ShareSheet';
import { CityPickerSheet, SelectedCityResult } from './components/common/CityPickerSheet';

const ForYouSheet = React.lazy(() => import('./components/common/SmartGatherBlock').then((m) => ({ default: m.ForYouSheet })));
const WarmNewspaperScreen = React.lazy(() => import('./components/common/WarmNewspaperScreen').then((m) => ({ default: m.WarmNewspaperScreen })));
const NewsScreen = React.lazy(() => import('./screens/NewsScreen').then((m) => ({ default: m.NewsScreen })));
const SerialIntro = React.lazy(() => import('./serial/SerialIntro').then((m) => ({ default: m.SerialIntro })));
const SerialPlayer = React.lazy(() => import('./serial/SerialPlayer').then((m) => ({ default: m.SerialPlayer })));
const PlacesScreen = React.lazy(() => import('./screens/PlacesScreen').then((m) => ({ default: m.PlacesScreen })));
const GamesScreen = React.lazy(() => import('./screens/GamesScreen').then((m) => ({ default: m.GamesScreen })));
const AdminAllEventsSheet = React.lazy(() => import('./components/common/AdminAllEventsSheet').then((m) => ({ default: m.AdminAllEventsSheet })));

import { findCityBySlug, inCityPhrase, rememberVillage } from './config/belarusCities';
import type { CityStatus } from './types';
import type { MapMode } from './screens/MapScreen';
import { NewsItem } from './services/api';
import { AREA_COORDINATES } from './config/areas';
import { LegalUpdateOverlay } from './components/common/Legal';
import { LEGAL_VERSION } from './texts/legal';
import { AdminContext, EVENT_DELETED } from './context/admin';
import { EVENT_UPDATED, EVENT_EDIT } from './context/eventUpdates';
import { UserProfile, LiveStatus, ActivityGoal, GoalFilter, AppEvent, PlaceItem, Gender, PreferredGender, AgeRange, EventCategory, JoinOptions, GoesWith, DigestFrequency, EventPayload, MeetupCreateRequest, WishWindow, WishSummaryItem, placeForMeetup, PollData } from './types';
import { WISH_TEXTS, wishCounter, wishNotices } from './texts/wishes';
import { FEED_TEXTS } from './texts/feed';
import { GoTogetherSheet } from './components/common/BuddySheets';
import { MEETUP_TEXTS } from './texts/meetups';

// Сколько анкет просим за раз: на карту — до 300 точек, в ленту «Люди» — лёгкими пачками по 30 с незаметной догрузкой
const PEOPLE_PAGE = 300;
const PEOPLE_FEED_PAGE = 30;
import { loadBadgeSeenEvents, markBadgeSeenEvents } from './utils/seenEvents';
import { isOwnPhoto } from './utils/thumb';


// Точки районов, которые поправили ([lat, lng] было → стало): меняем сохранённую на телефоне, чтобы старая не вернулась в анкету
try {
  const p = JSON.parse(localStorage.getItem('yesminsk_user_coords') || 'null');
  const moved: [number[], [number, number]][] = [
    [[53.862, 27.44], [53.868, 27.54]], // Минск-Мир
    [[53.866, 27.66], [53.879, 27.678]], // Ангарская
    [[53.952, 27.5], [53.94, 27.48]], // Лебяжий
    [[53.897, 27.425], [53.884, 27.437]], // Сухарево
    [[53.942, 27.59], [53.947, 27.607]] // Зелёный Луг
  ];
  const hit = Array.isArray(p) && moved.find(([o]) => o[0] === p[0] && o[1] === p[1]);
  if (hit) localStorage.setItem('yesminsk_user_coords', JSON.stringify(hit[1]));
} catch (e) {}

const getSavedCoordinates = (): [number, number] => {
  try {
    const saved = localStorage.getItem('yesminsk_user_coords');
    if (saved) {
      const p = JSON.parse(saved);
      if (Array.isArray(p) && p.length === 2 && !isNaN(p[0]) && p[0] > 40) {
        return [Number(p[0]), Number(p[1])];
      }
    }
  } catch (e) {}
  return AREA_COORDINATES['Немига / Центр'] || [53.9045, 27.5520];
};

export const App: React.FC = () => {
  const language = useLanguage();
  const [currentScreen, setCurrentScreen] = useState<
    'onboarding' | 'profile_create' | 'main' | 'feed' | 'events' | 'places' | 'news' | 'profile_edit' | 'banned' | 'deleted' | 'games'
  >(() => {
    if (import.meta.env.DEV) {
      const ds = new URLSearchParams(window.location.search).get('devScreen');
      if (ds === 'onboarding') return 'onboarding';
      if (ds === 'feed') return 'feed';
      if (ds === 'profile') return 'profile_edit';
    }
    return 'main';
  });
  const currentScreenRef = useRef(currentScreen);
  currentScreenRef.current = currentScreen;
  // Мини-игры: открыли по ссылке на партию или приглашению знакомого
  const [gameLaunch, setGameLaunch] = useState<GameLaunch>({});

  const tgUser = telegramService.getUser();
  const [currentUser, setCurrentUser] = useState({
    telegramId: tgUser?.id || 0,
    name: tgUser?.first_name || '',
    username: tgUser?.username || '',
    age: '25',
    ageConfirmed: false, // человек сам указал возраст (25 стоит по умолчанию)
    profileCompleted: false, // указал возраст и интересы — только тогда анкету видят другие
    questionnaire: undefined as Questionnaire | undefined,
    profileInviteSeenVersion: 0,
    analyticsAvailable: false,
    bio: '',
    gender: 'not_specified' as Gender,
    preferredGender: 'all' as PreferredGender,
    preferredAgeRange: { min: 18, max: 99 } as AgeRange,
    openToSerious: false,
    openToCasual: false,
    casualPace: 'chat_first' as import('./types').CasualPace,
    photoOnly: false, // «Только с теми, у кого есть фото»
    goals: ['walk'] as ActivityGoal[],
    goal: 'walk' as ActivityGoal,
    customGoal: '',
    goesWith: undefined as GoesWith | undefined,
    digest: 'weekend' as DigestFrequency,
    isEmpath: false,
    ventUntil: null as string | null,
    avatarUrl: tgUser?.photo_url || '',
    area: 'Немига / Центр',
    frequentCityIds: [] as string[],
    cityId: (typeof localStorage !== 'undefined' && localStorage.getItem('yesminsk_city_id')) || 'minsk',
    cityName: (typeof localStorage !== 'undefined' && localStorage.getItem('yesminsk_city_name')) || 'Минск',
    isTourist: false,
    isProfileActive: true,
    mapHidden: false,
    isGuide: false,
    guideAbout: '',
    photos: [] as string[],
    liveStatus: null as LiveStatus | null,
    availableUntil: null as string | null,
    coordinates: getSavedCoordinates(),
    shownCoordinates: null as [number, number] | null, // где тебя видят другие (смещённая метка)
    locationManual: false, // метку поставили вручную
    nearby: NEARBY_DEFAULT as NearbySettings, // «Сходки рядом»: звать ли через бота, как часто и как далеко
    legalVersion: '' as string, // какую редакцию Соглашения и Политики человек принял
    hasAgreedToRules: false,
    genderConfirmed: false, // пол выбран самим человеком
    isSupporter: false,
    hostedCount: undefined as number | undefined,
    hostActive: false,
    invitedCount: undefined as number | undefined,
    attendedCount: undefined as number | undefined
  });

  const launchTargetInitial = useMemo(() => telegramService.getLaunchTarget(), []);
  const [cityStatus, setCityStatus] = useState<CityStatus | null>(() => {
    if (import.meta.env.DEV) {
      const devCity = new URLSearchParams(window.location.search).get('devCity');
      const found = devCity ? findCityBySlug(devCity) : null;
      if (found) {
        return {
          cityId: found.slug,
          cityName: found.name,
          center: found.coords,
          cityCount: 6,
          cityGoal: found.kind === 'town' || found.kind === 'village' ? 10 : 15,
          ignited: false,
          radiusKm: 35,
          inCity: inCityPhrase(found.slug, found.name)
        };
      }
    }
    return null;
  });
  const [isBelarusMapView, setIsBelarusMapView] = useState(false);
  const isBelarusMapViewRef = useRef(false);
  isBelarusMapViewRef.current = isBelarusMapView;
  const [isGlobalCityPickerOpen, setIsGlobalCityPickerOpen] = useState(false);
  const [onboardingSuggestedCity, setOnboardingSuggestedCity] = useState<(SelectedCityResult & { inviterName?: string }) | null>(() => {
    const found = launchTargetInitial.citySlug ? findCityBySlug(launchTargetInitial.citySlug) : null;
    return found ? { cityId: found.slug, cityName: found.name, cityCoords: found.coords } : null;
  });
  const [pendingCitySwitch, setPendingCitySwitch] = useState<(SelectedCityResult & { inviterName?: string }) | null>(() => {
    if (import.meta.env.DEV) {
      const switchTo = new URLSearchParams(window.location.search).get('devSwitchCity');
      const found = switchTo ? findCityBySlug(switchTo) : null;
      if (found) return { cityId: found.slug, cityName: found.name, cityCoords: found.coords };
    }
    return null;
  });

  // Раздельные списки для «Карты» и «Людей»: переключение вкладок мгновенное, без сброса и скелетона
  const [mapUsers, setMapUsers] = useState<UserProfile[]>([]);
  const [peopleUsers, setPeopleUsers] = useState<UserProfile[]>([]);
  const updateAllUserLists = useCallback((updater: (prev: UserProfile[]) => UserProfile[]) => {
    setMapUsers(updater);
    setPeopleUsers(updater);
  }, []);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [storyPreview, setStoryPreview] = useState<import('./newYear/NewYearStory').StoryPreview | null>(null);
  const closeStory = useCallback(() => setStoryPreview(null), []);
  const [isAdmin, setIsAdmin] = useState(false);
  const isAdminRef = useRef(false); // для разбора ссылки при запуске: состояние ещё не обновилось
  // Игры: пока проверяет автор — вкладка и человечки на карте только у админов. Открыть всем — GAMES_OPEN=1 на сервере
  const [gamesOpen, setGamesOpen] = useState(false);
  const gamesOpenRef = useRef(false);
  const [anyaPlasterOpen, setAnyaPlasterOpen] = useState(true);
  const [myAnyaPlaster, setMyAnyaPlaster] = useState<AnyaPlasterOwn | null>(null);
  const [plasterWelcomeSeenAt, setPlasterWelcomeSeenAt] = useState<string | null>(null);
  const [plasterWelcomeDismissed, setPlasterWelcomeDismissed] = useState(false);
  const [plasterSheetTarget, setPlasterSheetTarget] = useState<{
    user: UserProfile;
    plaster: AnyaPlasterPublic;
    tab: PlasterTabKey;
    isOwn?: boolean;
  } | null>(null);
  const [wingInfoOpen, setWingInfoOpen] = useState(false);
  const [plasterManageOpen, setPlasterManageOpen] = useState(false);
  const [anyaInterviewOpen, setAnyaInterviewOpen] = useState(false);
  const [gamesPhase, setGamesPhase] = useState<'menu' | 'search' | 'game'>('menu');
  // Новая вкладка «Игры» покачивается, пока в неё ни разу не зашли
  const [gamesNudge, setGamesNudge] = useState(() => {
    try {
      return localStorage.getItem('yesminsk_games_tab_seen') !== '1';
    } catch {
      return true;
    }
  });
  const fromPlus = useRef<number | null>(null);
  const [selectedUser, selectUser] = useState<UserProfile | null>(null);
  const [profileFromInbox, setProfileFromInbox] = useState(false);
  const setSelectedUser = useCallback((next: React.SetStateAction<UserProfile | null>, fromInbox = false) => {
    // Обновление уже открытой анкеты сохраняет источник. Новое открытие задаёт его заново.
    if (typeof next !== 'function') {
      fromPlus.current = null;
      setProfileFromInbox(fromInbox);
    }
    selectUser(next);
  }, []);
  const [selectedGoal, setSelectedGoal] = useState<GoalFilter>('all');
  const [apiError, setApiError] = useState<string | null>(null);
  const [isMapUsersLoaded, setIsMapUsersLoaded] = useState(false);
  const [isPeopleUsersLoaded, setIsPeopleUsersLoaded] = useState(false);
  const isMapUsersLoadedRef = useRef(false);
  const isPeopleUsersLoadedRef = useRef(false);
  isMapUsersLoadedRef.current = isMapUsersLoaded;
  isPeopleUsersLoadedRef.current = isPeopleUsersLoaded;
  // Анкета пришла с сервера? До этого форму не показываем — иначе она заполнится пустыми значениями и «Сохранить» их перезапишет
  // Анкета с сервера получена. Пока нет — анкету не показываем и не сохраняем,
  // иначе значения по умолчанию (25 лет, пустое описание) затрут настоящие
  const [isMeLoaded, setIsMeLoaded] = useState(false);
  // Пока человек проходит регистрацию, код вкладок ему ещё не нужен.
  useEffect(() => {
    if (!isMeLoaded || !currentUser.profileCompleted || !currentUser.hasAgreedToRules) return;
    const timer = window.setTimeout(() => {
      void import('./screens/FeedScreen');
      void import('./screens/EventsScreen');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [isMeLoaded, currentUser.profileCompleted, currentUser.hasAgreedToRules]);
  const [meFailed, setMeFailed] = useState(false);
  const [hasContact,setHasContact]=useState(false);
  const [bannedDeleteOpen, setBannedDeleteOpen] = useState(false);
  const [deletedWhileBanned, setDeletedWhileBanned] = useState(false);
  const plus = usePlusController(isMeLoaded && currentUser.hasAgreedToRules && currentUser.ageConfirmed &&
    currentUser.profileCompleted && currentUser.legalVersion === LEGAL_VERSION &&
    !['banned','deleted','onboarding'].includes(currentScreen) ? currentUser.telegramId : 0);
  const deleteAccountRequest = useRef<Promise<void> | null>(null);
  const isMeLoadedRef = useRef(false);
  useEffect(() => {
    isMeLoadedRef.current = isMeLoaded;
  }, [isMeLoaded]);
  useEffect(() => {
    const screen: AnalyticsScreen = ({ main:'map', feed:'people', events:'meetups', places:'places', news:'news', games:'games', profile_edit:'profile' } as const)[currentScreen] || 'registration';
    analyticsSessionScreen(screen);
  }, [currentScreen]);
  useEffect(() => {
    configureAnalytics(isMeLoaded && currentUser.analyticsAvailable && currentUser.hasAgreedToRules && currentUser.legalVersion === LEGAL_VERSION && !['deleted','banned'].includes(currentScreen), (events,keepalive)=>api.sendAnalytics(events,keepalive));
  }, [isMeLoaded,currentUser.analyticsAvailable,currentUser.hasAgreedToRules,currentUser.legalVersion,currentScreen]);
  const [profileInviteOpen, setProfileInviteOpen] = useState(false);
  const [focusQuestionnaire, setFocusQuestionnaire] = useState(false);
  const [focusProfileSection, setFocusProfileSection] = useState<MissingProfileSection | 'preferences' | null>(null);
  const [inviteDismissed, setInviteDismissed] = useState(false);
  // Deep links always open their intended content first; no startup announcements during this session.
  const inviteDeepLink = useMemo(() => Object.values(telegramService.getLaunchTarget()).some(v => v !== undefined && v !== false), []);
  // Автопоказ полноэкранного приглашения на входе убран (76,4% закрывали за 5 с): теперь оно спокойно живёт внутри карточки «Мой профиль»
  const invitePending = false;
  const markProfileInviteSeen = useCallback(() => {
    try { localStorage.setItem(`gulyai_profile_invite_${currentUser.telegramId}`, String(QUESTIONNAIRE_VERSION)); } catch {}
    api.acknowledgeProfileInvite().then(({ version }) => setCurrentUser(prev => ({ ...prev, profileInviteSeenVersion: version }))).catch(() => {});
  }, [currentUser.telegramId]);
  const [isFirstStepsHidden, setIsFirstStepsHidden] = useState(() => {
    try {
      return localStorage.getItem('yesminsk_first_steps_hidden') === '1';
    } catch {
      return false;
    }
  });
  const [likedMe, setLikedMe] = useState<UserProfile[]>([]);
  const [matches, setMatches] = useState<UserProfile[]>([]);
  const [matchPopupUser, setMatchPopupUser] = useState<UserProfile | null>(null);
  const [matchCoin, setMatchCoin] = useState<'me' | 'them' | null>(null); // жребий «кто пишет первым» для «Вы на связи!»
  // Сериал «Не Одна Дома»: какая серия сейчас играет и откуда её открыли
  const [serialPlaying, setSerialPlaying] = useState<{ ep: SerialEpisode; source: SerialSource; frame?: number } | null>(null);
  // Нажал «Попробовать» — серия ждёт: после доната продолжится сама, после перехода на экран — плашка «Досмотреть»
  const [serialResume, setSerialResume] = useState<{ ep: SerialEpisode; source: SerialSource; frame: number; afterDonate: boolean } | null>(null);
  const [serialSheetOpen, setSerialSheetOpen] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [activitySeen, setActivitySeen] = useState<Set<string>>(new Set());
  useEffect(() => { setActivitySeen(readActivitySeen(currentUser.telegramId)); }, [currentUser.telegramId]);
  // «Момент радости» после новой сходки ждёт, пока человек уйдёт с экрана создания
  const serialJoyPending = useRef(false);
  // Сериал снят с интерфейса, включая администратора и локальный просмотр.
  const serialOn = SERIAL_PUBLIC && isMeLoaded;
  const serial = useSerial(serialOn, isAdmin);
  // Момент радости: серию сами не включаем (её тут же закрывали), а возвращаем плашку «Смотреть» над меню
  const playSerialJoy = () => {
    serial.takeJoy();
  };
  // Премьера: письмо Миши на весь экран — один раз каждому, когда вышла первая серия
  const [introSeen, setIntroSeen] = useState(() => {
    try {
      return localStorage.getItem('serial_intro_seen') === '1';
    } catch {
      return true;
    }
  });
  const closeIntro = () => {
    setIntroSeen(true);
    try {
      localStorage.setItem('serial_intro_seen', '1');
    } catch {
      /* приватный режим */
    }
  };
  // Сходка, открытая по ссылке-приглашению или из уведомления бота
  const [sharedEvent, setSharedEvent] = useState<AppEvent | null>(null);
  const [linkedMeetupChat, setLinkedMeetupChat] = useState<{ eventId: string; kind: 'group' | 'question'; askerId?: number } | null>(null);
  const linkedMeetupChatRef = useRef<{ eventId: string; kind: 'group' | 'question'; askerId?: number } | null>(null);
  linkedMeetupChatRef.current = linkedMeetupChat;
  const [meetupChatsSummary, setMeetupChatsSummary] = useState<import('./types').MeetupChatsSummary>({ totalUnread: 0, threads: {} });
  const [isMeetupChatsOpen, setIsMeetupChatsOpen] = useState(false);
  const [isDirectChatsOpen, setIsDirectChatsOpen] = useState(false);
  const [isHostJoinsOpen, setIsHostJoinsOpen] = useState(false);
  const [hostJoinToast, setHostJoinToast] = useState<HostJoinItem | null>(null);
  const [seenHostJoins, setSeenHostJoins] = useState<Set<string>>(new Set());
  const hostJoinsLoadedRef = useRef(false);
  const toastedHostJoinsRef = useRef<Set<string>>(new Set());
  const [meetupChatToast, setMeetupChatToast] = useState<MeetupChatToastData | null>(null);
  const knownMeetupChatTimesRef = useRef<Record<string, string> | null>(null);
  const markMeetupChatReadLocal = useCallback((eventId: string) => {
    setMeetupChatsSummary((prev) => {
      const existing = prev.threads[eventId];
      if (!existing || !existing.unreadCount) return prev;
      const nextThreads = {
        ...prev.threads,
        [eventId]: { ...existing, unreadCount: 0, replyToMe: false }
      };
      const nextTotal = Object.values(nextThreads).reduce((sum, t) => sum + (t.unreadCount || 0), 0);
      return { totalUnread: nextTotal, threads: nextThreads };
    });
  }, []);
  const [noticeEventId, setNoticeEventId] = useState<string | null>(null);
  useEffect(() => { if (!sharedEvent) setNoticeEventId(null); }, [sharedEvent?.id]);
  const [sharedEventAttendance, setSharedEventAttendance] = useState(false); // «Нет, отмечу» от бота: сразу к «Кто пришёл»
  const [sharedEventBuddy, setSharedEventBuddy] = useState(false); // «Позвать ещё» от бота: открыть сходку сразу с «👯 Позвать с собой»
  const [sharedEventClaim, setSharedEventClaim] = useState(false); // startapp=claim_<id>: сразу открыть «Забрать встречу себе»
  const [publishedEventFromBot, setPublishedEventFromBot] = useState<AppEvent | null>(null); // ?event=<id>&threads=1 из сообщения бота после публикации
  const [forYouItems, setForYouItems] = useState<ForYouItem[]>([]);
  const [forYouLoading, setForYouLoading] = useState(false);
  const [forYouError, setForYouError] = useState(false);
  const [isForYouOpen, setIsForYouOpen] = useState(false);
  const [smartInvite, setSmartInvite] = useState<{
    id: string;
    status: 'loading' | 'error' | 'ready';
    items: Array<Pick<ForYouItem, 'event' | 'reason'>>;
  } | null>(null);
  const activeSmartInviteRef = useRef<string | null>(null);
  const [smartInviteEventId, setSmartInviteEventId] = useState<string | null>(null);
  const [isNewspaperMode, setIsNewspaperMode] = useState(false);
  const forYouLoadedOnceRef = useRef(false);
  const forYouActedRef = useRef<Set<string>>(new Set());
  const [goTogetherWith, setGoTogetherWith] = useState<UserProfile | null>(null); // «👯 Пойдём на сходку вместе» из «На связи»
  const [goTogetherFromBot, setGoTogetherFromBot] = useState(false); // шторку открыли кнопкой из «Вы на связи!»
  // Личный чат 1 на 1 и «🎲 Сыграть» с человеком «На связи»
  const [directChatWith, setDirectChatWith] = useState<{ id: number; name: string; avatarUrl?: string } | null>(null);
  const [directChatsSummary, setDirectChatsSummary] = useState<import('./types').DirectChatsSummary>({ totalUnread: 0, threads: {} });
  const [chatToast, setChatToast] = useState<DirectChatToastData | null>(null);
  const directChatWithRef = useRef<{ id: number; name: string; avatarUrl?: string } | null>(null);
  directChatWithRef.current = directChatWith;
  const knownChatTimesRef = useRef<Record<string, string> | null>(null);
  const [duelWith, setDuelWith] = useState<{ id: number; name: string } | null>(null);
  // Перед первым 👋: только пол (можно «не указывать»)
  const [waveGate, setWaveGate] = useState<{ user: UserProfile; step: 'gender' } | null>(null);
  const waveGateResolve = useRef<((ok: boolean) => void) | null>(null);

  // Новости проекта и счётчик непрочитанных
  const [originalNews, setNews] = useState<NewsItem[]>([]);
  const news = React.useMemo(() => originalNews.map(newsEdition), [originalNews, language]);
  const [isNewsLoading, setIsNewsLoading] = useState(true);
  const [newsSeenAt, setNewsSeenAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('yesminsk_news_seen_at')) || 0;
    } catch {
      return 0;
    }
  });
  const [isDonateOpen, setIsDonateOpen] = useState(false);
  const [donationSource, setDonationSource] = useState<DonationSource>();
  const [alreadySupporting, setAlreadySupporting] = useState(false);
  const [donationFeedbackSource, setDonationFeedbackSource] = useState<DonationSource>();
  const supportLinkOpened = useRef(false);
  const openSupport = (source?: DonationSource, already = false) => {
    setDonationSource(source);
    setAlreadySupporting(already);
    setIsDonateOpen(true);
  };
  useEffect(() => {
    const start = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
    const raw = start?.startsWith('support_') ? start.slice(8) : new URLSearchParams(window.location.search).get('support');
    const feedbackSource = (['bot_week1', 'bot_week3'] as const).find(value => value + '_later' === raw);
    const source = feedbackSource ?? DONATION_SOURCES.find(value => value === raw || value + '_already' === raw);
    if (!source || supportLinkOpened.current || !isMeLoaded || !currentUser.ageConfirmed || !currentUser.hasAgreedToRules || currentUser.legalVersion !== LEGAL_VERSION || ['deleted', 'banned'].includes(currentScreen)) return;
    supportLinkOpened.current = true;
    if (feedbackSource) setDonationFeedbackSource(feedbackSource);
    else openSupport(source, raw?.endsWith('_already'));
  }, [isMeLoaded, currentUser.ageConfirmed, currentUser.hasAgreedToRules, currentUser.legalVersion, currentScreen]);
  // Организатор сходки с оплатой ему (отметили позже, не при создании): при входе — окно «Донат для ГУЛЯЙ»
  const [isHostDonateOpen, setIsHostDonateOpen] = useState(false);
  const hostDonateChecked = useRef(false);
  const [isPollOpen, setIsPollOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isGlobalStatusEditorOpen, setIsGlobalStatusEditorOpen] = useState(false);
  const [isMyAuthorsOpen, setIsMyAuthorsOpen] = useState(false);
  const [isMonthHostsOpen, setIsMonthHostsOpen] = useState(false);
  const [isAdminEventsOpen, setIsAdminEventsOpen] = useState(false);
  const [isDiscountsOpen, setIsDiscountsOpen] = useState(false);
  const [pollPartner, setPollPartner] = useState<Partner | null>(null);
  const [openMineAt, setOpenMineAt] = useState<number>(0);
  const [openLikedAt, setOpenLikedAt] = useState<number>(0);
  const [followingCount, setFollowingCount] = useState<number>(0);
  const [isGlobalHelpOpen, setIsGlobalHelpOpen] = useState(false);
  const lastMainTabRef = useRef<TabId>('main');

  // Окно «Поделиться» (позвать друзей, позвать на сходку)
  const [shareData, setShareData] = useState<ShareData | null>(null);
  useEffect(() => {
    const onShare = (e: Event) => setShareData((e as CustomEvent<ShareData>).detail);
    window.addEventListener(SHARE_EVENT, onShare);
    return () => window.removeEventListener(SHARE_EVENT, onShare);
  }, []);

  // Организатор нажал «Изменить» в подробной карточке: форма живёт во вкладке «Сходки» — закрываем шторки и идём туда
  useEffect(() => {
    const onEdit = (e: Event) => {
      setSharedEvent(null);
      setIsAdminEventsOpen(false);
      setPendingEdit((e as CustomEvent<AppEvent>).detail);
      setCurrentScreen('events');
    };
    window.addEventListener(EVENT_EDIT, onEdit);
    return () => window.removeEventListener(EVENT_EDIT, onEdit);
  }, []);

  // Модератор удалил сходку из любой шторки — убираем её из списка и закрываем открытую по ссылке
  useEffect(() => {
    const onDeleted = (e: Event) => {
      const id = String((e as CustomEvent<string>).detail);
      setEvents((prev) => prev.filter((ev) => ev.id !== id && (ev as any)._id !== id));
      setForYouItems((prev) => prev.filter((x) => String(x.event.id) !== id));
      setSharedEvent((cur) => (cur && cur.id === id ? null : cur));
    };
    window.addEventListener(EVENT_DELETED, onDeleted);
    return () => window.removeEventListener(EVENT_DELETED, onDeleted);
  }, []);

  // «Точно приду» или лайк нажали в шторке — обновляем сходку в списках и синхронизируем «Подобрано для тебя»
  useEffect(() => {
    const onUpdated = (e: Event) => {
      const ev = (e as CustomEvent<AppEvent>).detail;
      const evId = String(ev.id || '');
      if (evId && (ev.isJoined || ev.isLiked)) {
        forYouActedRef.current.add(evId);
      }
      setEvents((prev) => prev.map((x) => (x.id === ev.id ? { ...x, ...ev } : x)));
      setForYouItems((prev) =>
        prev
          .map((x) => (String(x.event.id) === evId ? { ...x, event: { ...x.event, ...ev } } : x))
          .filter((x) => !x.event.isJoined && !x.event.isLiked)
      );
      setSharedEvent((cur) => (cur && cur.id === ev.id ? { ...cur, ...ev } : cur));
    };
    window.addEventListener(EVENT_UPDATED, onUpdated);
    return () => window.removeEventListener(EVENT_UPDATED, onUpdated);
  }, []);

  // Места по вайбу
  const [places, setPlaces] = useState<PlaceItem[]>([]);
  // Вкладка карты запоминается; при первом входе выбираем её сами после загрузки данных
  const [mapMode, setMapModeState] = useState<MapMode>(() => {
    try {
      const saved = localStorage.getItem('yesminsk_map_mode');
      return saved === 'all' || saved === 'people' || saved === 'events' || saved === 'places' ? saved : 'all';
    } catch {
      return 'all';
    }
  });
  const setMapMode = (mode: MapMode) => {
    setMapModeState(mode);
    try {
      localStorage.setItem('yesminsk_map_mode', mode);
    } catch {
      // не страшно
    }
  };
  const [initialPlaceId, setInitialPlaceId] = useState<string | null>(null);
  // Открыть форму сходки: из карточки места, по ссылке из бота или поста
  const [isAgePromptDismissed, setIsAgePromptDismissed] = useState(false);
  // Для openUserById: актуальные списки без пересоздания функции
  const usersRef = useRef<UserProfile[]>([]);
  const peopleUsersLenRef = useRef(0);
  const likedMeRef = useRef<UserProfile[]>([]);
  const matchesRef = useRef<UserProfile[]>([]);
  const currentUserIdRef = useRef<number>(0);
  usersRef.current = peopleUsers.length ? [...peopleUsers, ...mapUsers] : mapUsers;
  peopleUsersLenRef.current = peopleUsers.length;
  likedMeRef.current = likedMe;
  matchesRef.current = matches;
  currentUserIdRef.current = currentUser.telegramId;
  // Совет «добавь на экран телефона»: один раз, со второго открытия, если ещё не добавлено
  const [isHomeTipOpen, setIsHomeTipOpen] = useState(false);
  // Строка подсказок: может ли бот писать и открытые из неё шторки
  const [isBotOk, setIsBotOk] = useState(botAccessOk);
  const [isBotBlocked, setIsBotBlocked] = useState(false); // бот упёрся в блокировку: человек остановил бота
  useEffect(() => onBotAccessChange(() => setIsBotOk(botAccessOk())), []);
  // «👯 Пойдём вместе»: случайный вариант подсказки, один на запуск
  const [buddyTip] = useState(() => NOTICE_TEXTS.buddyVariants[Math.floor(Math.random() * NOTICE_TEXTS.buddyVariants.length)]);
  const [noticeSheet, setNoticeSheet] = useState<'username' | 'pin' | 'safety' | 'buddy' | 'all' | null>(null);
  const [tip, setTip] = useState<{ id: string; text: string; first?: boolean } | null>(null); // запись автора (/tip, /tiptop в боте)
  const [poll, setPoll] = useState<PollData | null>(null); // опрос автора (/poll в боте)
  // «Закрепи чат»: Telegram не говорит, закреплён ли чат, — верим «Всё сделано» или крестику, больше не показываем
  const [isPinDone, setIsPinDone] = useState(() => {
    try {
      return localStorage.getItem('yesminsk_pin_done') === '1';
    } catch {
      return false;
    }
  });
  // «Сходки рядом»: подсказка висит, пока человек не откроет блок в анкете или не закроет её
  const [focusNearby, setFocusNearby] = useState(false);
  const [isNearbySeen, setIsNearbySeen] = useState(() => {
    try {
      return localStorage.getItem('yesminsk_nearby_seen') === '1';
    } catch {
      return false;
    }
  });
  const markNearbySeen = () => {
    setIsNearbySeen(true);
    try {
      localStorage.setItem('yesminsk_nearby_seen', '1');
    } catch {
      // не запомнили — подсказка вернётся после перезапуска
    }
  };
  const markPinDone = () => {
    setIsPinDone(true);
    try {
      localStorage.setItem('yesminsk_pin_done', '1');
    } catch {
      // не запомнили — подсказка вернётся после перезапуска
    }
  };
  useEffect(() => {
    try {
      const launches = Number(localStorage.getItem('yesminsk_launches') || '0') + 1;
      localStorage.setItem('yesminsk_launches', String(launches));
      if (launches < 2 || localStorage.getItem('yesminsk_home_tip_shown')) return;
      telegramService.homeScreenStatus().then((status) => {
        if (status === 'added') return;
        window.setTimeout(() => setIsHomeTipOpen(true), 4000);
      });
    } catch (e) {}
  }, []);
  const closeHomeTip = () => {
    setIsHomeTipOpen(false);
    try {
      localStorage.setItem('yesminsk_home_tip_shown', '1');
    } catch (e) {}
  };
  const [pendingWish, setPendingWish] = useState<{ placeId?: string; mine?: boolean; kind?: string; sport?: string | null; wishId?: string } | null>(null);
  const [wishMembersGroup, setWishMembersGroup] = useState<string | null>(null);
  const [wishKind, setWishKind] = useState<{ kind: string; sport?: string; iWant?: boolean; exact?: { window: WishWindow; placeId?: string | null; counter: string; includesMe: boolean } } | null>(null); // «Тоже хотят» из карточки в «Людях»
  const [pendingCreate, setPendingCreate] = useState<MeetupCreateRequest | null>(null);
  const [pendingEdit, setPendingEdit] = useState<AppEvent | null>(null); // «Изменить» в подробной карточке своей сходки

  const fetchPlaces = useCallback(async (): Promise<PlaceItem[]> => {
    try {
      const data = await api.getPlaces();
      setPlaces(data);
      return data;
    } catch (err) {
      console.warn('Ошибка загрузки мест:', err);
      return [];
    }
  }, []);

  useEffect(() => {
    const reloadPlaces = () => {
      fetchPlaces();
    };
    window.addEventListener('gulyai:places-changed', reloadPlaces);
    return () => window.removeEventListener('gulyai:places-changed', reloadPlaces);
  }, [fetchPlaces]);
  const unreadNews = news.filter(n => new Date(n.createdAt).getTime() > newsSeenAt).length;

  const [wishSummary, setWishSummary] = useState<WishSummaryItem[]>([]);
  const [totalWishes, setTotalWishes] = useState<number | null>(null);
  const fetchWishes = useCallback(() => {
    api
      .getWishes()
      .then((r) => {
        setWishSummary(r.summary || []);
        setTotalWishes(typeof r.totalActive === 'number' ? r.totalActive : null);
      })
      .catch(() => {});
  }, []);
  const fetchNews = useCallback(async () => {
    // Запись автора и «Хочу сходить» для строки подсказок грузим вместе с новостями
    api.getTip().then(setTip).catch(() => {});
    api.getPoll().then(setPoll).catch(() => {});
    fetchWishes();
    try {
      setNews(await api.getNews());
    } catch (err) {
      console.warn('Ошибка загрузки новостей:', err);
    } finally {
      setIsNewsLoading(false);
    }
  }, [fetchWishes]);

  const markNewsSeen = () => {
    const now = Date.now();
    setNewsSeenAt(now);
    try {
      localStorage.setItem('yesminsk_news_seen_at', String(now));
    } catch {
      // не страшно: счётчик просто покажется снова
    }
  };
  const [feedOpenTab, setFeedOpenTab] = useState<{ tab: 'all' | 'likes' | 'matches'; at: number } | undefined>(undefined);
  const [launchNotice, setLaunchNotice] = useState<{ title: string; text: string; tab: 'events' | 'feed' } | null>(null);

  const currentUserCoordsRef = useRef(currentUser.coordinates);
  useEffect(() => {
    currentUserCoordsRef.current = currentUser.coordinates;
  }, [currentUser.coordinates]);

  // Фильтры людей — общие для карты и «Людей» (хранятся на устройстве) и уходят на сервер:
  // он отбирает из всех анкет, а не из уже присланных 300
  const scopeKey = 'gulyai_people_scope_' + (tgUser?.id || 0);
  const [peopleScope, setPeopleScope] = useState<PeopleScope>(() => readScope(scopeKey));
  const scopeRef = useRef(peopleScope);
  const [peopleFilters, setPeopleFilters] = useState<PeopleFilters>(loadFilters);
  const peopleFiltersRef = useRef(peopleFilters);
  useEffect(() => {
    peopleFiltersRef.current = peopleFilters;
    saveFilters(peopleFilters);
  }, [peopleFilters]);
  // Сколько людей подходит под фильтры на сервере — для «Показать (N)» отдельно для карты и ленты
  const [mapTotal, setMapTotal] = useState<number | null>(null);
  const [peopleTotal, setPeopleTotal] = useState<number | null>(null);
  const [serverAvailableCount, setServerAvailableCount] = useState<number | null>(null);
  // Лента «Люди» грузится лёгкими порциями по 30; если пришла полная порция — можно догружать дальше
  const [hasMorePeople, setHasMorePeople] = useState(false);
  const mapRequest = useRef(0);
  const peopleRequest = useRef(0); // новые фильтры — ответ на старую догрузку уже не нужен
  const mapStaleRef = useRef(true);
  const peopleStaleRef = useRef(true);
  const backgroundSyncTimer = useRef<number | undefined>(undefined);
  const isLoadingMorePeople = useRef(false);
  // «Покажут город» и «Эмпаты» — не цели встречи: фильтруем на месте, с сервера берём всех
  const serverGoal = selectedGoal === 'guides' || selectedGoal === 'empaths' || selectedGoal === 'venting' ? 'all' : selectedGoal;

  // Загрузка списка для конкретной вкладки («Карта» или «Люди») за один запрос вместе с total
  const fetchNearbyForSurface = useCallback(async (surface: 'map' | 'people', opts?: { silent?: boolean; applyCities?: boolean }) => {
    const reqCounter = surface === 'people' ? peopleRequest : mapRequest;
    const request = ++reqCounter.current;
    if (surface === 'people') peopleStaleRef.current = false;
    else mapStaleRef.current = false;
    const pageLimit = surface === 'people' ? PEOPLE_FEED_PAGE : PEOPLE_PAGE;
    try {
      if (!opts?.silent) setApiError(null);
      const coords = currentUserCoordsRef.current || getSavedCoordinates();
      const base = filterQuery(peopleFiltersRef.current);
      const { filters, scope } = surface === 'people'
        ? scopeParams(scopeRef.current, base)
        : { filters: base, scope: isBelarusMapViewRef.current ? 'all' as const : 'city' as const };
      if (surface === 'people' && opts?.applyCities) filters.applyCities = '1';
      const res = await api.getNearbyUsersWithMeta({
        goal: serverGoal,
        surface,
        scope,
        lat: coords[0],
        lng: coords[1],
        radiusKm: 25,
        filters,
        limit: pageLimit
      });
      if (request !== reqCounter.current) return;

      if (res.hasMeta) {
        if (surface === 'people') {
          setPeopleTotal(res.total);
          if (typeof res.availableCount === 'number') setServerAvailableCount(res.availableCount);
        } else {
          setMapTotal(res.total);
          if (typeof res.availableCount === 'number') setServerAvailableCount((prev) => prev ?? res.availableCount ?? null);
        }
        if (res.cityStatus) setCityStatus(res.cityStatus);
      } else {
        // Страховка на минуту деплоя, если клиент обновился раньше сервера
        api
          .getNearbyCount({ goal: serverGoal, surface, scope, filters })
          .then((r) => {
            if (request !== reqCounter.current) return;
            if (surface === 'people') setPeopleTotal(r.total);
            else setMapTotal(r.total);
            if (r.cityStatus) setCityStatus(r.cityStatus);
          })
          .catch(() => {});
      }

      if (surface === 'people') {
        setPeopleUsers(res.users);
        setHasMorePeople(res.users.length >= PEOPLE_FEED_PAGE);
        setIsPeopleUsersLoaded(true);
        // Заранее прогреваем главные фото первых двух анкет, чтобы при открытии «Людей» лица появились без паузы
        res.users.slice(0, 2).forEach((u) => {
          if (u.avatarUrl) {
            const img = new Image();
            img.src = u.avatarUrl;
          }
        });
      } else {
        setMapUsers(res.users);
        setIsMapUsersLoaded(true);
      }
    } catch (err: any) {
      if (request !== reqCounter.current) return;
      if (surface === 'people') peopleStaleRef.current = true;
      else mapStaleRef.current = true;
      if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('devCity')) {
        if (surface === 'people') setIsPeopleUsersLoaded(true);
        else setIsMapUsersLoaded(true);
        return;
      }
      if (!opts?.silent) {
        console.warn('Ошибка загрузки пользователей:', err);
        setApiError('Не получилось загрузить людей рядом. Попробуй ещё раз 🙏');
      }
    }
  }, [serverGoal]);

  // Обновить активную вкладку сразу, а соседнюю — параллельно с минимальной задержкой, не дожидаясь тяжёлой карты на 300 точек
  const fetchNearbyUsers = useCallback(async () => {
    const activeSurface: 'map' | 'people' = currentScreenRef.current === 'feed' ? 'people' : 'map';
    const otherSurface: 'map' | 'people' = activeSurface === 'people' ? 'map' : 'people';
    if (otherSurface === 'people') peopleStaleRef.current = true;
    else mapStaleRef.current = true;
    window.clearTimeout(backgroundSyncTimer.current);
    backgroundSyncTimer.current = window.setTimeout(() => {
      void fetchNearbyForSurface(otherSurface, { silent: true });
    }, 120);
    await fetchNearbyForSurface(activeSurface);
  }, [fetchNearbyForSurface]);

  // Это общая настройка видимости анкеты. Обычный сброс поиска её не меняет.
  const refreshAfterSave = useRef(fetchNearbyUsers);
  refreshAfterSave.current = fetchNearbyUsers;
  const [savingPhotoOnly, setSavingPhotoOnly] = useState(false);
  const photoSavePending = useRef(false);
  const changePhotoOnly = async (next: boolean) => {
    if (!isMeLoadedRef.current || photoSavePending.current) return;
    photoSavePending.current = true;
    setSavingPhotoOnly(true);
    try {
      const result = await api.updateProfile({ photoOnly: next });
      if (result?.user?.photoOnly !== next) throw new Error('photoOnly');
      setCurrentUser(prev => ({ ...prev, photoOnly: next }));
      // Не оставляем карточки со старыми ссылками Telegram даже при ошибке обновления.
      peopleRequest.current++;
      mapRequest.current++;
      setPeopleUsers([]);
      setMapUsers([]);
      setPeopleTotal(null);
      setMapTotal(null);
      setHasMorePeople(false);
      setIsPeopleUsersLoaded(false);
      setIsMapUsersLoaded(false);
      void refreshAfterSave.current();
      telegramService.haptic('success');
    } catch {
      telegramService.haptic('error');
      contactToast.error('Не получилось сохранить, попробуй ещё раз');
    } finally {
      photoSavePending.current = false;
      setSavingPhotoOnly(false);
    }
  };

  // Долистали «Людей» — следующие 30 анкет (без повторов: пока листали, кого-то могли пропустить)
  const loadMorePeople = useCallback(async () => {
    if (!hasMorePeople || isLoadingMorePeople.current) return;
    isLoadingMorePeople.current = true;
    const request = peopleRequest.current;
    try {
      const data = await api.getNearbyUsers({
        goal: serverGoal,
        surface: 'people',
        ...scopeParams(scopeRef.current, filterQuery(peopleFiltersRef.current)),
        offset: peopleUsersLenRef.current,
        limit: PEOPLE_FEED_PAGE
      });
      if (request !== peopleRequest.current || !Array.isArray(data)) return;
      setPeopleUsers((prev) => {
        const have = new Set(prev.map((u) => u.telegramId));
        return [...prev, ...data.filter((u) => !have.has(u.telegramId))];
      });
      setHasMorePeople(data.length >= PEOPLE_FEED_PAGE);
    } catch {
      // не догрузилось — попробуем, когда снова долистают
    } finally {
      isLoadingMorePeople.current = false;
    }
  }, [hasMorePeople, serverGoal]);

  // Переключение на «Карту» или «Люди»: если список уже прогрет и свежий — открываем за 0 мс без запроса
  const isFirstScreenMount = useRef(true);
  useEffect(() => {
    if (isFirstScreenMount.current) {
      isFirstScreenMount.current = false;
      return;
    }
    if (currentScreen === 'feed') {
      if (!isPeopleUsersLoadedRef.current || peopleStaleRef.current) {
        void fetchNearbyForSurface('people');
      }
    } else if (currentScreen === 'main') {
      if (!isMapUsersLoadedRef.current || mapStaleRef.current) {
        void fetchNearbyForSurface('map');
      }
    }
  }, [currentScreen, fetchNearbyForSurface]);

  useEffect(() => () => window.clearTimeout(backgroundSyncTimer.current), []);

  // Поменяли фильтры — перезагружаем с сервера, когда человек перестал нажимать
  const isFirstFilters = useRef(true);
  useEffect(() => {
    if (isFirstFilters.current) {
      isFirstFilters.current = false;
      return;
    }
    const t = window.setTimeout(() => fetchNearbyUsers(), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peopleFilters]);

  // Загрузка событий
  const fetchEvents = useCallback(async (scopeOverride?: 'city' | 'all'): Promise<AppEvent[]> => {
    try {
      const scope = scopeOverride || (isBelarusMapViewRef.current ? 'all' : 'city');
      const data = await api.getEvents({ scope });
      setEvents(data || []);
      return data || [];
    } catch (err: any) {
      console.warn('Ошибка загрузки событий:', err);
      return [];
    }
  }, []);

  const fetchForYou = useCallback(async () => {
    if (!forYouLoadedOnceRef.current) setForYouLoading(true);
    setForYouError(false);
    try {
      const res = await api.getForYouEvents({ limit: 18 });
      forYouLoadedOnceRef.current = true;
      const cutoff = Date.now() - 30 * 60 * 1000;
      const fresh = (res.items || []).filter((x) => !forYouActedRef.current.has(String(x.event.id)));
      setForYouItems((prev) => {
        if (prev.length === 0) return fresh;
        const freshMap = new Map(fresh.map((x) => [String(x.event.id), x]));
        // Сохраняем уже догруженные через «Подобрать мне ещё» карточки, убирая только скрытые/лайкнутые/записанные/прошедшие
        const kept = prev
          .filter((x) => {
            const id = String(x.event.id);
            if (forYouActedRef.current.has(id)) return false;
            if (x.event.isJoined || x.event.isLiked) return false;
            return new Date(x.event.dateTime).getTime() > cutoff;
          })
          .map((x) => {
            const updated = freshMap.get(String(x.event.id));
            return updated ? { ...updated, seen: x.seen || updated.seen } : x;
          });
        const keptIds = new Set(kept.map((x) => String(x.event.id)));
        const brandNew = fresh.filter((x) => !keptIds.has(String(x.event.id)));
        return [...brandNew, ...kept];
      });
    } catch {
      if (!forYouLoadedOnceRef.current) setForYouError(true);
    } finally {
      setForYouLoading(false);
    }
  }, []);

  const closeSmartInvite = () => {
    activeSmartInviteRef.current = null;
    setSmartInvite(null);
  };

  const openSmartInviteEvent = (event: AppEvent, legacy = false) => {
    setSmartInviteEventId(String(event.id));
    setSharedEvent(event);
    api.markSmartInvite(String(event.id), legacy ? 'legacy_open' : 'open');
  };

  const loadSmartInvite = async (id: string) => {
    activeSmartInviteRef.current = id;
    setSmartInvite({ id, status: 'loading', items: [] });
    try {
      const { single, items } = await api.getSmartInvite(id);
      if (activeSmartInviteRef.current !== id) return;
      if (single && items[0]) {
        closeSmartInvite();
        openSmartInviteEvent(items[0].event);
      } else {
        setSmartInvite({ id, status: 'ready', items });
      }
    } catch (error) {
      if (activeSmartInviteRef.current !== id) return;
      setSmartInvite({ id, status: (error as { status?: number })?.status === 404 ? 'ready' : 'error', items: [] });
    }
  };

  useEffect(() => {
    if (!isMeLoaded) return;
    if (currentScreenRef.current === 'events') {
      void fetchForYou();
      return;
    }
    const t = window.setTimeout(() => void fetchForYou(), 450);
    return () => window.clearTimeout(t);
  }, [isMeLoaded, fetchForYou]);

  useEffect(() => {
    if (hostDonateChecked.current || !isMeLoaded || !events.length) return;
    hostDonateChecked.current = true;
    const mine = unseenHostEvents(events, currentUser.telegramId);
    if (mine.length && takeHostDonateTurn()) {
      markHostDonateSeen(mine.map((e) => String(e.id)));
      setIsHostDonateOpen(true);
    }
  }, [events, isMeLoaded, currentUser.telegramId]);

  // «Хотят пообщаться» и «На связи». Если кто-то ответил 👋, пока нас не было, показываем окно
  const inboxRequest = useRef(0);
  const fetchInbox = useCallback(async (showNewMatch = false) => {
    const request = ++inboxRequest.current;
    try {
      const data = await api.getInbox();
      if (request !== inboxRequest.current) return;
      setLikedMe(data.likedMe || []);
      setMatches(data.matches || []);

      if (showNewMatch && data.matches?.length) {
        let seen: number[] = [];
        try {
          seen = JSON.parse(localStorage.getItem('yesminsk_seen_matches') || '[]');
        } catch (e) {}
        const fresh = data.matches.find((m) => !seen.includes(m.telegramId));
        if (fresh) setMatchPopupUser(fresh);
        try {
          localStorage.setItem('yesminsk_seen_matches', JSON.stringify(data.matches.map((m) => m.telegramId)));
        } catch (e) {}
      }
    } catch (err) {
      console.warn('Ошибка загрузки входящих приветов:', err);
    }
  }, []);

  // Один сигнал на оба списка и открытый диалог.
  useEffect(() => {
    if (!isMeLoaded) return;
    let cancelled = false;
    let directRequest = 0, meetupRequest = 0;
    const poll = async (channel?: ChatChannel) => {
      if (document.hidden) return;
      const directId = channel !== 'meetup' ? ++directRequest : 0;
      const meetupId = channel !== 'direct' ? ++meetupRequest : 0;
      try {
        const [summary, meetupSummary]: [
          import('./types').DirectChatsSummary | null,
          import('./types').MeetupChatsSummary | null
        ] = await Promise.all([
          directId ? api.getDirectChatsSummary(true).catch(() => null) : null,
          meetupId ? api.getMeetupChatsSummary(true).catch(() => null) : null
        ]);
        if (cancelled) return;
        if (summary && directId === directRequest) {
          setDirectChatsSummary(summary);
          const prev = knownChatTimesRef.current;
          const next: Record<string, string> = {};
          let fresh: DirectChatToastData | null = null;
          let freshAt = 0;
          for (const [key, thread] of Object.entries(summary.threads || {})) {
            next[key] = thread.lastMessageAt;
            const peerId = Number(key);
            const isFreshDirect = Boolean(prev && prev[key] !== thread.lastMessageAt);
            const isInitialDirect = prev === null;
            if (
              (isFreshDirect || isInitialDirect) &&
              thread.unreadCount > 0 &&
              !thread.lastMessageMine &&
              directChatWithRef.current?.id !== peerId
            ) {
              const ts = new Date(thread.lastMessageAt).getTime() || 0;
              if (ts >= freshAt) {
                freshAt = ts;
                const knownPeer = matchesRef.current.find((m) => m.telegramId === peerId);
                fresh = {
                  peerId,
                  name: thread.peerName || knownPeer?.firstName || 'Собеседник',
                  avatarUrl: thread.peerAvatarUrl || knownPeer?.avatarUrl,
                  preview: thread.lastMessagePreview
                };
              }
            }
          }
          knownChatTimesRef.current = next;
          if (fresh) {
            telegramService.haptic('light');
            setChatToast(fresh);
          }
        }
        if (meetupSummary && meetupId === meetupRequest) {
          setMeetupChatsSummary(meetupSummary);
          const prevMeetup = knownMeetupChatTimesRef.current;
          const nextMeetup: Record<string, string> = {};
          let freshMeetup: MeetupChatToastData | null = null;
          let freshMeetupAt = 0;
          for (const [eventKey, thread] of Object.entries(meetupSummary.threads || {})) {
            nextMeetup[eventKey] = thread.lastMessageAt;
            const isOpenHere = openGroups.has(eventKey) || (linkedMeetupChatRef.current?.kind === 'group' && linkedMeetupChatRef.current.eventId === eventKey);
            const isFreshAfterInit = Boolean(prevMeetup && prevMeetup[eventKey] !== thread.lastMessageAt);
            const isInitialUnread = prevMeetup === null;
            if (
              (isFreshAfterInit || isInitialUnread) &&
              thread.unreadCount > 0 &&
              !thread.lastMessageMine &&
              !isOpenHere
            ) {
              const ts = new Date(thread.lastMessageAt).getTime() || 0;
              if (ts >= freshMeetupAt) {
                freshMeetupAt = ts;
                freshMeetup = {
                  eventId: eventKey,
                  eventTitle: thread.eventTitle,
                  senderName: thread.lastMessageSenderName,
                  preview: thread.lastMessagePreview,
                  replyToMe: thread.replyToMe
                };
              }
            }
          }
          knownMeetupChatTimesRef.current = nextMeetup;
          if (freshMeetup) {
            telegramService.haptic('light');
            setMeetupChatToast(freshMeetup);
          }
        }
      } catch {
        // тихо пропускаем временный сбой сети
      }
    };
    const stop = watchChats(poll);
    return () => {
      cancelled = true;
      stop();
    };
  }, [isMeLoaded, currentUser.telegramId]);

  useEffect(() => {
    if (!chatToast) return;
    const t = window.setTimeout(() => setChatToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [chatToast]);

  useEffect(() => {
    if (!meetupChatToast) return;
    const t = window.setTimeout(() => setMeetupChatToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [meetupChatToast]);

  useEffect(() => {
    if (!hostJoinToast) return;
    const t = window.setTimeout(() => setHostJoinToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [hostJoinToast]);

  // Запоминаем просмотренные записи участников на мои сходки
  const hostJoinsStorageKey = currentUser.telegramId ? `yesminsk_host_joins_seen_${currentUser.telegramId}` : '';
  useEffect(() => {
    if (!hostJoinsStorageKey) return;
    try {
      const raw = JSON.parse(localStorage.getItem(hostJoinsStorageKey) || '[]');
      if (Array.isArray(raw)) setSeenHostJoins(new Set(raw.map(String)));
    } catch {}
    hostJoinsLoadedRef.current = true;
  }, [hostJoinsStorageKey]);

  const markHostJoinKeysSeen = useCallback((keys: string[]) => {
    if (!keys.length || !hostJoinsStorageKey) return;
    setSeenHostJoins((prev) => {
      if (keys.every((k) => prev.has(k))) return prev;
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      try {
        localStorage.setItem(hostJoinsStorageKey, JSON.stringify([...next].slice(-400)));
      } catch {}
      return next;
    });
  }, [hostJoinsStorageKey]);

  const hostJoinItems = useMemo<HostJoinItem[]>(() => {
    if (!currentUser.telegramId) return [];
    const now = Date.now();
    const recentCutoff = now - 48 * 3600 * 1000;
    const list: HostJoinItem[] = [];
    for (const ev of events) {
      if (Number(ev.creator?.telegramId) !== Number(currentUser.telegramId)) continue;
      if (new Date(ev.dateTime).getTime() <= now - 2 * 3600 * 1000) continue;
      for (const p of ev.participants || []) {
        if (Number(p.telegramId) === Number(currentUser.telegramId)) continue;
        const key = `${ev.id}:${p.telegramId}:${p.pending ? 'req' : 'ok'}`;
        const joinedMs = p.joinedAt ? new Date(p.joinedAt).getTime() : 0;
        const isRecent = joinedMs > 0 ? joinedMs >= recentCutoff : Boolean(p.pending);
        const isUnseen = isRecent && !seenHostJoins.has(key);
        if (!isRecent && !isUnseen) continue;
        list.push({
          key,
          eventId: String(ev.id),
          eventTitle: ev.title,
          participantId: p.telegramId,
          participantName: p.name || 'Участник',
          participantAvatar: p.avatarUrl,
          guests: p.guests || 0,
          pending: Boolean(p.pending),
          joinedAt: p.joinedAt,
          isUnseen
        });
      }
    }
    return list.sort((a, b) => {
      if (a.isUnseen !== b.isUnseen) return a.isUnseen ? -1 : 1;
      return (b.joinedAt ? new Date(b.joinedAt).getTime() : 0) - (a.joinedAt ? new Date(a.joinedAt).getTime() : 0);
    });
  }, [events, currentUser.telegramId, seenHostJoins]);

  const unseenHostJoins = useMemo(() => hostJoinItems.filter((x) => x.isUnseen), [hostJoinItems]);

  // Если организатор открыл карточку своей сходки, считаем новых участников на ней просмотренными
  useEffect(() => {
    if (!sharedEvent) return;
    const keys = unseenHostJoins.filter((x) => x.eventId === String(sharedEvent.id)).map((x) => x.key);
    if (keys.length) markHostJoinKeysSeen(keys);
  }, [sharedEvent, unseenHostJoins, markHostJoinKeysSeen]);

  // Всплывающее уведомление сверху, когда появляется новый участник на моей сходке
  useEffect(() => {
    if (!isMeLoaded || !hostJoinsLoadedRef.current || !unseenHostJoins.length) return;
    const fresh = unseenHostJoins.find(
      (item) => !toastedHostJoinsRef.current.has(item.key) && String(sharedEvent?.id || '') !== item.eventId
    );
    if (!fresh) return;
    for (const item of unseenHostJoins) toastedHostJoinsRef.current.add(item.key);
    telegramService.haptic('light');
    setHostJoinToast(fresh);
  }, [isMeLoaded, unseenHostJoins, sharedEvent?.id]);

  // Если у меня есть будущие собственные сходки — раз в 30 секунд тихо обновляем список участников
  const hasUpcomingHostedMeetup = useMemo(() => {
    if (!currentUser.telegramId) return false;
    const now = Date.now();
    return events.some(
      (e) => Number(e.creator?.telegramId) === Number(currentUser.telegramId) && new Date(e.dateTime).getTime() > now
    );
  }, [events, currentUser.telegramId]);

  useEffect(() => {
    if (!isMeLoaded || !hasUpcomingHostedMeetup) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) fetchEvents();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [isMeLoaded, hasUpcomingHostedMeetup, fetchEvents]);

  // Инициализация один раз при старте приложения
  useEffect(() => {
    telegramService.init();

    const initUserData = async () => {
      // Волна 1 (0 мс): грузим строго то, что рисует первый экран прямо сейчас, без очереди из 8 запросов!
      const needPlacesNow = Boolean(
        launchTargetInitial.create?.placeId || launchTargetInitial.placeId || launchTargetInitial.tab === 'places'
      );
      const startOnFeed =
        launchTargetInitial.tab === 'feed' ||
        launchTargetInitial.tab === 'likes' ||
        currentScreenRef.current === 'feed';
      const firstSurface: 'map' | 'people' = startOnFeed ? 'people' : 'map';
      const secondSurface: 'map' | 'people' = firstSurface === 'people' ? 'map' : 'people';

      const wave1EventsPromise = fetchEvents();
      const wave1PlacesPromise = needPlacesNow ? fetchPlaces() : Promise.resolve([] as PlaceItem[]);
      void fetchNearbyForSurface(firstSurface);

      // Волна 2: тихо подгружаем данные «Людей», чатов, мест и новостей.
      window.setTimeout(() => {
        void fetchNearbyForSurface(secondSurface, { silent: true });
        void fetchInbox(true);
        void fetchNews();
        if (!needPlacesNow) void fetchPlaces();
      }, 350);
      try {
        // Сервер перезапускается или просыпается — пробуем ещё (около 20 секунд)
        let me: any = null;
        const devPreviewActive =
          import.meta.env.DEV &&
          (new URLSearchParams(window.location.search).has('devScreen') ||
            new URLSearchParams(window.location.search).has('devCity') ||
            new URLSearchParams(window.location.search).has('devAdmin'));
        const retryDelays = devPreviewActive ? [0] : [0, 1500, 3000, 5000, 8000];
        for (const delay of retryDelays) {
          if (delay) await new Promise((res) => setTimeout(res, delay));
          try {
            me = await api.getMe(launchTargetInitial.inviterId);
            break;
          } catch (e: any) {
            // 4xx (кроме 408/429) — повтор не поможет
            const code = Number(e?.status || 0);
            if (code >= 400 && code < 500 && code !== 408 && code !== 429) throw e;
          }
        }
        if (!me) throw new Error('me unavailable');
        if (me.isAdmin && me.newYearPreview) setStoryPreview(me.newYearPreview);
        else if (me.newYearLetter) setStoryPreview(me.newYearLetter);
        setHasContact(me.contactEnabled===true);
        setIsAdmin(Boolean(me.isAdmin));
        isAdminRef.current = Boolean(me.isAdmin);
        setGamesOpen(Boolean(me.gamesOpen));
        if (me.cityId && me.cityName && me.cityNameBe) {
          rememberVillage({ slug: me.cityId, name: me.cityName, nameBe: me.cityNameBe });
        }
        applyLanguageSettings(me);
        gamesOpenRef.current = Boolean(me.gamesOpen);
        setAnyaPlasterOpen(me.anyaPlasterOpen !== false);
        setMyAnyaPlaster(me.anyaPlaster || null);
        setPlasterWelcomeSeenAt(me.plasterWelcomeSeenAt || null);
        if (me.anyaPlasterOpen !== false) {
          const sp = new URLSearchParams(window.location.search).get('tgWebAppStartParam')
            || (window as any).Telegram?.WebApp?.initDataUnsafe?.start_param
            || '';
          if (sp === 'anya_interview') setAnyaInterviewOpen(true);
        }
        if (me?.isBanned) {
          setDeletedWhileBanned(me.accountDeleted === true);
          setCurrentScreen(me.accountDeleted === true ? 'deleted' : 'banned');
          return;
        }

        if (me) {
          let userCoords = getSavedCoordinates();
          const hasSaved = Boolean(localStorage.getItem('yesminsk_user_coords'));

          if (!hasSaved) {
            if (Array.isArray(me.coordinates) && me.coordinates.length === 2) {
              userCoords = me.coordinates[0] > 40
                ? [Number(me.coordinates[0]), Number(me.coordinates[1])]
                : [Number(me.coordinates[1]), Number(me.coordinates[0])];
            } else if (me.locationExact?.coordinates && Array.isArray(me.locationExact.coordinates)) {
              userCoords = [Number(me.locationExact.coordinates[1]), Number(me.locationExact.coordinates[0])];
            } else if (me.areaName && AREA_COORDINATES[me.areaName]) {
              userCoords = AREA_COORDINATES[me.areaName];
            }
          }

          setWaveQuota(me.waves); // дневной лимит 👋
          setCurrentUser(prev => ({
            ...prev,
            telegramId: me.telegramId || tgUser?.id || prev.telegramId,
            name: me.firstName || tgUser?.first_name || prev.name,
            username: me.username || tgUser?.username || prev.username,
            age: me.age ? String(me.age) : prev.age,
            // Старые анкеты: если возраст не 25, его точно меняли руками
            ageConfirmed: Boolean(me.ageConfirmed) || (Boolean(me.age) && Number(me.age) !== 25),
            analyticsAvailable: Boolean(me.analyticsAvailable),
            questionnaire: me.questionnaire,
            profileInviteSeenVersion: me.profileInviteSeenVersion || 0,
            bio: me.bio ?? prev.bio,
            gender: me.gender || prev.gender,
            preferredGender: me.preferredGender || prev.preferredGender,
            preferredAgeRange: me.preferredAgeRange || prev.preferredAgeRange,
            openToSerious: Boolean(me.openToSerious),
            openToCasual: Boolean(me.openToCasual),
            casualPace: me.casualPace || prev.casualPace,
            photoOnly: Boolean(me.photoOnly),
            // Пока анкета не заполнена, интересы не подставляем (иначе стоял бы «Погулять» по умолчанию)
            goals: me.profileCompleted ? me.goals || (me.goal ? [me.goal] : prev.goals) : [],
            profileCompleted: Boolean(me.profileCompleted),
            goal: me.goal || prev.goal,
            customGoal: me.customGoal || '',
            goesWith: me.goesWith || undefined,
            digest: me.digest || 'weekend',
            isEmpath: Boolean(me.isEmpath),
            ventUntil: me.ventUntil || null,
            avatarUrl: me.avatarUrl || tgUser?.photo_url || prev.avatarUrl,
            area: me.areaName || prev.area,
            frequentCityIds: me.frequentCityIds || [],
            cityId: me.cityId || 'minsk',
            cityName: me.cityName || 'Минск',
            isTourist: Boolean(me.isTourist),
            isProfileActive: me.isProfileActive !== false,
            mapHidden: me.mapHidden === true,
            isGuide: Boolean(me.isGuide),
            guideAbout: me.guideAbout || '',
            photos: me.photos || [],
            liveStatus: me.liveStatus || null,
            availableUntil: me.availableUntil || null,
            coordinates: userCoords,
            shownCoordinates: Array.isArray(me.shownCoordinates) ? me.shownCoordinates : null,
            legalVersion: me.legalVersion || '',
            genderConfirmed: Boolean(me.genderConfirmed) || (Boolean(me.gender) && me.gender !== 'not_specified'),
            hasAgreedToRules: Boolean(me.hasAgreedToRules),
            locationManual: Boolean(me.locationManual),
            nearby: me.nearby || prev.nearby,
            isSupporter: Boolean(me.isSupporter),
            hostedCount: typeof me.hostedCount === 'number' ? me.hostedCount : prev.hostedCount,
            hostActive: Boolean(me.hostActive),
            invitedCount: typeof me.invitedCount === 'number' ? me.invitedCount : prev.invitedCount,
            attendedCount: typeof me.attendedCount === 'number' ? me.attendedCount : prev.attendedCount
          }));
          if (me.cityStatus) setCityStatus(me.cityStatus);
          try {
            localStorage.setItem('yesminsk_city_id', me.cityId || 'minsk');
            localStorage.setItem('yesminsk_city_name', me.cityName || 'Минск');
          } catch {}

          // Прямая ссылка города (?startapp=city_grodno) или приглашение друга (?startapp=inv_123_... / деревня geo:...)
          const linkSlugCity = launchTargetInitial.citySlug ? findCityBySlug(launchTargetInitial.citySlug) : null;
          const linkCity: (SelectedCityResult & { inviterName?: string }) | null = linkSlugCity
            ? { cityId: linkSlugCity.slug, cityName: linkSlugCity.name, cityCoords: linkSlugCity.coords }
            : me.inviterCity?.cityId && me.inviterCity?.cityName && Array.isArray(me.inviterCity?.cityCoords)
              ? {
                  cityId: me.inviterCity.cityId,
                  cityName: me.inviterCity.cityName,
                  cityCoords: me.inviterCity.cityCoords,
                  inviterName: me.inviterCity.inviterName
                }
              : null;
          if (linkCity) {
            if (me.hasAgreedToRules === false) {
              setOnboardingSuggestedCity(linkCity);
            } else if (!launchTargetInitial.poll && (me.cityId || 'minsk') !== linkCity.cityId) {
              setPendingCitySwitch(linkCity);
            }
          }

          // Может ли бот писать: сервер знает про «Старт» в боте, Telegram — про разрешение при запуске
          setBotAccessKnown(me.canMessage === true);
          setIsBotBlocked(me.canMessage === false);
          // Уже зарегистрированным, кому бот не может писать, — тоже спрашиваем, но не чаще раза в 3 дня
          if (me.hasAgreedToRules && !botAccessOk()) {
            try {
              const last = Number(localStorage.getItem('yesminsk_bot_ask_at') || '0');
              if (Date.now() - last > 3 * 24 * 60 * 60 * 1000) {
                localStorage.setItem('yesminsk_bot_ask_at', String(Date.now()));
                window.setTimeout(() => askBotAccess(), 2000);
              }
            } catch (e) {}
          }

          if (me.hasAgreedToRules === false) {
            setCurrentScreen('onboarding');
          } else if (!me.profileCompleted) {
            // Приветствие прошёл, а анкету не дозаполнил — сначала анкета
            setCurrentScreen('profile_create');
          }
        }
        setIsMeLoaded(true);
        setMeFailed(false);
      } catch (err) {
        console.warn('Профиль me не получен:', err);
        setMeFailed(true);
        if (import.meta.env.DEV) {
          const devParams = new URLSearchParams(window.location.search);
          const devScreen = devParams.get('devScreen');
          const devCity = devParams.get('devCity');
          const found = devCity ? findCityBySlug(devCity) : null;
          if (found) {
            try {
              localStorage.setItem('yesminsk_city_id', found.slug);
              localStorage.setItem('yesminsk_city_name', found.name);
            } catch {}
            setCurrentUser((prev) => ({
              ...prev,
              cityId: found.slug,
              cityName: found.name,
              area: found.name,
              coordinates: found.coords,
              invitedCount: 3,
              hostedCount: 1
            }));
            const mockCityUsers: UserProfile[] = [
              {
                id: '9001',
                telegramId: 9001,
                firstName: 'Катя',
                age: 26,
                gender: 'female',
                preferredGender: 'all',
                preferredAgeRange: { min: 18, max: 99 },
                avatarUrl: '/no-photo.svg',
                bio: 'Люблю уютные кофейни, настолки и вечерние прогулки по нашему городу.',
                goal: 'cafe_bar',
                goals: ['cafe_bar', 'walk'],
                coordinates: [found.coords[0] + 0.004, found.coords[1] + 0.005],
                areaName: found.name,
                cityId: found.slug,
                cityName: found.name,
                invitedCount: 3,
                attendedCount: 2
              },
              {
                id: '9002',
                telegramId: 9002,
                firstName: 'Дима',
                age: 29,
                gender: 'male',
                preferredGender: 'all',
                preferredAgeRange: { min: 18, max: 99 },
                avatarUrl: '/no-photo.svg',
                bio: 'Ищу компанию на прогулки и квизы на выходных.',
                goal: 'walk',
                goals: ['walk', 'boardgames'],
                coordinates: [found.coords[0] - 0.003, found.coords[1] - 0.004],
                areaName: found.name,
                cityId: found.slug,
                cityName: found.name,
                invitedCount: 1
              }
            ];
            setMapUsers(mockCityUsers);
            setPeopleUsers(mockCityUsers);
            setIsMapUsersLoaded(true);
            setIsPeopleUsersLoaded(true);
            setApiError(null);
            setMeFailed(false);
            setIsMeLoaded(true);
          }
          if (devParams.has('devAdmin')) {
            setIsAdmin(true);
            isAdminRef.current = true;
            setCurrentUser((prev) => ({ ...prev, ageConfirmed: true, legalVersion: LEGAL_VERSION }));
            setApiError(null);
            setMeFailed(false);
            setIsMeLoaded(true);
          }
          if (devScreen === 'onboarding') {
            setApiError(null);
            setCurrentScreen('onboarding');
          } else if (devScreen === 'feed') {
            setApiError(null);
            setCurrentScreen('feed');
          } else if (devScreen === 'profile') {
            setApiError(null);
            setMeFailed(false);
            setIsMeLoaded(true);
            setCurrentScreen('profile_edit');
          } else if (devScreen === 'places') {
            setApiError(null);
            setMeFailed(false);
            setIsMeLoaded(true);
            setCurrentScreen('places');
          }
        }
      }

      // Открыли по ссылке на сходку, опрос или из уведомления бота
      const target = telegramService.getLaunchTarget();
      if (target.poll) {
        setIsPollOpen(true);
        api
          .getPoll()
          .then((p) => {
            if (p) setPoll(p);
          })
          .catch(() => {});
      }
      if (target.smartInviteId) {
        setIsNewspaperMode(false);
        setCurrentScreen(prev => (prev === 'main' ? 'events' : prev));
        void loadSmartInvite(target.smartInviteId);
      }
      const [loadedEvents, loadedPlaces] = await Promise.all([wave1EventsPromise, wave1PlacesPromise]);

      if (target.tab === 'events') {
        setCurrentScreen(prev => (prev === 'main' ? 'events' : prev));
      }
      // «Заполнить анкету» из напоминания бота
      if (target.tab === 'profile') {
        setCurrentScreen(prev => (prev === 'main' ? 'profile_edit' : prev));
      }
      // «⚙️ Настроить или выключить» под приглашением «Сходки рядом» — анкета сразу на этом блоке
      if (target.settings === 'nearby') {
        setFocusNearby(true);
        markNearbySeen();
        setCurrentScreen(prev => (prev === 'main' ? 'profile_edit' : prev));
      }
      // Открыли сходку из приглашения «Сходки рядом» — отмечаем для статистики
      if (target.nearPing) api.nearbyOpened(target.nearPing).catch(() => {});
      // Игры пока проверяет автор: раздел открывается только админам, приглашение от админа — любому.
      // «Трактор в Минске» по ссылке startapp=tractor — всем, кому открыт раздел
      if (target.game && (target.game.code || target.game.id || target.game.sea?.code || target.game.sea?.id || target.game.draw?.id || gamesOpenRef.current)) {
        setGameLaunch(target.game);
        setCurrentScreen(prev => (prev === 'main' ? 'games' : prev));
      }
      // Ссылка на серию (Reels, сторис, посты): сразу эта серия, а не вышла ещё — свежая из вышедших.
      // Новичку тоже: сначала то, за чем пришёл, после серии — правила и анкета. Премьеру поверх уже не показываем
      if (target.serial !== undefined && SERIAL_PUBLIC) {
        const out = EPISODES.filter((e) => isReleased(e));
        const ep = out.find((e) => e.n === target.serial) || out[out.length - 1];
        if (ep) {
          closeIntro();
          setSerialPlaying({ ep, source: 'link' });
        }
      }
      if (target.tab === 'places') {
        setCurrentScreen(prev => (prev === 'main' ? 'places' : prev));
      }
      if (target.tab === 'feed') {
        if (new URLSearchParams(window.location.search).get('from') === 'return_test') {
          setFeedOpenTab({ tab: 'all', at: Date.now() });
        }
        setCurrentScreen(prev => (prev === 'main' ? 'feed' : prev));
        fetchInbox();
      }
      // «Посмотреть» из вечерней сводки 👋: «Люди» → «Хотят»
      if (target.tab === 'likes') {
        setCurrentScreen(prev => (prev === 'main' ? 'feed' : prev));
        setFeedOpenTab({ tab: 'likes', at: Date.now() });
        fetchInbox();
      }
      if (target.placeId) {
        setMapModeState('places');
        setInitialPlaceId(target.placeId);
      }
      // «Посмотреть анкету» из сообщения бота: открываем анкету этого человека
      if (target.userId) {
        api
          .getPublicUser(target.userId)
          .then((u) => {
            if (!u) return;
            setCurrentScreen('feed');
            // «👯 Пойдём вместе» из «Вы на связи!»: сразу выбор сходки; если уже не на связи — просто анкета
            if (target.together && u.isMatch) {
              setGoTogetherFromBot(true);
              setGoTogetherWith(u);
            } else if ((target.chat || target.hello) && u.isMatch) setDirectChatWith({ id: u.telegramId, name: u.firstName, avatarUrl: u.avatarUrl });
            else if (target.duel && u.isMatch && gamesOpenRef.current) setDuelWith({ id: u.telegramId, name: u.firstName });
            else setSelectedUser(u);
          })
          .catch(() => setLaunchNotice({ title: 'Анкета не найдена', text: 'Эта анкета скрыта или удалена. Загляни в «Люди», там есть и другие.', tab: 'feed' }));
      }
      // «Кто ещё хочет» из «Хочу сходить»
      if (target.wishGroupId) setWishMembersGroup(target.wishGroupId);
      // «Хочу сходить» из сообщения бота: лента сходок и сразу шторка желаний
      if (target.want) {
        setIsNewspaperMode(false);
        setPendingWish({ placeId: target.want.placeId });
        setCurrentScreen((prev) => (prev === 'main' ? 'events' : prev));
      }
      // «Собрать сходку» по ссылке: шаблон, время и место уже выбраны
      if (target.create) {
        setIsNewspaperMode(false);
        const place = target.create.placeId ? loadedPlaces.find((p) => p.id === target.create!.placeId) : undefined;
        setPendingCreate({
          template: target.create.template,
          when: target.create.when,
          place: place ? placeForMeetup(place) : undefined,
          source: 'link',
          wishGroupId: target.create.wishGroupId,
          opt: target.create.opt
        });
        setCurrentScreen((prev) => (prev === 'main' ? 'events' : prev));
      }
      if (target.forYou && !target.smartInviteId) {
        setIsNewspaperMode(true);
        setCurrentScreen('events');
      }
      if (target.repeatEventId) {
        const openRepeat = (ev: AppEvent) => {
          setIsNewspaperMode(false);
          setCurrentScreen('events');
          setPendingEdit({ ...ev, repeat: true, weekly: true });
        };
        const fromLoaded = loadedEvents.find((e) => String(e.id) === target.repeatEventId);
        if (fromLoaded) openRepeat(fromLoaded);
        else {
          api
            .getPastMine()
            .then(async (past) => {
              const hit = past.find((e) => String(e.id) === target.repeatEventId) || (await api.getEventById(target.repeatEventId!).catch(() => null));
              if (hit) openRepeat(hit);
            })
            .catch(() => {});
        }
      }
      if (target.eventId && target.meetupChat) {
        setLinkedMeetupChat({ eventId: target.eventId, kind: target.meetupChat.kind, askerId: target.meetupChat.askerId });
      } else if (target.eventId && !target.smartInviteId) {
        const found =
          loadedEvents.find((e) => String(e.id) === target.eventId) ||
          (await api.getEventById(target.eventId).catch(() => null));
        if (found) {
          if (target.threads) setPublishedEventFromBot(found);
          else if (target.legacySmartInvite) openSmartInviteEvent(found, true);
          else setSharedEvent(found);
          if (target.buddy) setSharedEventBuddy(true);
          if (target.attendance) setSharedEventAttendance(true);
          if (target.claim) setSharedEventClaim(true);
          // «✅ Точно приду» / «❌ Отменить» из напоминания или сообщения организатора
          if (found.isJoined && target.rsvp === 'yes' && !found.myConfirmed) {
            api.confirmEvent(found.id)
              .then((ev) => {
                const updated = { ...found, ...ev, id: found.id };
                setEvents((prev) => prev.map((e) => (e.id === found.id ? updated : e)));
                setSharedEvent(updated);
                telegramService.haptic('success');
              })
              .catch((e: any) => telegramService.alert(e?.message || 'Не получилось отметить, попробуй ещё раз'));
          }
          if (found.isJoined && target.rsvp === 'no') {
            telegramService.confirm(MEETUP_TEXTS.notGoingConfirm(found.title), { okText: MEETUP_TEXTS.notGoingOk, destructive: true }).then(async (ok) => {
              if (!ok) return;
              const updated = await handleJoinEvent(found, null, 'bot');
              if (updated) setSharedEvent(updated);
            });
          }
        } else setLaunchNotice({ title: 'Сходка не найдена', text: 'Эта сходка уже прошла или отменена. Загляни в «Сходки», там есть другие встречи.', tab: 'events' });
      }
    };

    initUserData();
  }, []);

  const isFirstGoal = useRef(true);
  useEffect(() => {
    if (isFirstGoal.current) {
      isFirstGoal.current = false;
      return;
    }
    void fetchNearbyUsers();
  }, [selectedGoal, fetchNearbyUsers]);

  // Сохранение профиля
  const handleSaveProfile = async (formData: {
    questionnaire?: Questionnaire;
    name: string;
    age: string;
    ageConfirmed?: boolean;
    genderConfirmed?: boolean;
    bio: string;
    gender?: Gender;
    preferredGender?: PreferredGender;
    preferredAgeRange?: AgeRange;
    openToSerious?: boolean;
    openToCasual?: boolean;
    casualPace?: import('./types').CasualPace;
    photoOnly?: boolean;
    goals: ActivityGoal[];
    goal: ActivityGoal;
    customGoal?: string;
    goesWith?: GoesWith;
    digest?: DigestFrequency;
    isEmpath?: boolean;
    avatarUrl?: string;
    photos?: string[];
    area: string;
    frequentCityIds?: string[];
    cityId?: string;
    cityName?: string;
    cityCoords?: [number, number];
    isTourist?: boolean;
    isGuide?: boolean;
    guideAbout?: string;
    coordinates?: [number, number];
    customCoordinates?: [number, number];
  }) => {
    if (!isMeLoadedRef.current) throw new Error('Анкета ещё не загрузилась, попробуй через минуту');
    const rawCoords = formData.coordinates || formData.customCoordinates;
    const coords: [number, number] = (rawCoords && Array.isArray(rawCoords) && rawCoords.length === 2 && !isNaN(rawCoords[0]))
      ? rawCoords
      : (AREA_COORDINATES[formData.area] || [53.9045, 27.5615]);

    try {
      localStorage.setItem('yesminsk_user_coords', JSON.stringify(coords));
    } catch (e) {}

    const res = await api.updateProfile({
      questionnaire: formData.questionnaire,
      name: formData.name,
      firstName: formData.name,
      age: Number(formData.age) || 25,
      ageConfirmed: formData.ageConfirmed,
      bio: formData.bio,
      gender: formData.gender || 'not_specified',
      genderConfirmed: formData.genderConfirmed,
      preferredGender: formData.preferredGender || 'all',
      preferredAgeRange: formData.preferredAgeRange || { min: 18, max: 99 },
      openToSerious: Boolean(formData.openToSerious),
      openToCasual: Boolean(formData.openToCasual),
      casualPace: formData.casualPace || 'chat_first',
      photoOnly: formData.photoOnly,
      goal: formData.goal,
      goals: formData.goals,
      customGoal: formData.customGoal,
      goesWith: formData.goesWith,
      digest: formData.digest,
      isEmpath: formData.isEmpath,
      avatarUrl: formData.avatarUrl,
      photos: formData.photos,
      areaName: formData.area,
      frequentCityIds: formData.frequentCityIds,
      cityId: formData.cityId,
      cityName: formData.cityName,
      cityCoords: formData.cityCoords,
      isTourist: formData.isTourist,
      isGuide: formData.isGuide,
      guideAbout: formData.guideAbout,
      coordinates: coords
    });

    // Сверяем: сервер действительно записал то, что отправили? Если нет — покажем, что именно
    const saved = res?.user;
    if (res?.cityStatus) setCityStatus(res.cityStatus);
    if (formData.cityId || saved?.cityId) {
      try {
        localStorage.setItem('yesminsk_city_id', saved?.cityId || formData.cityId || 'minsk');
        localStorage.setItem('yesminsk_city_name', saved?.cityName || formData.cityName || 'Минск');
      } catch {}
    }
    if (res?.shownCoordinates) setCurrentUser(prev => ({ ...prev, shownCoordinates: res.shownCoordinates, locationManual: Boolean(res.locationManual) }));
    if (saved) {
      const notSaved: string[] = [];
      if (formData.isEmpath !== undefined && Boolean(saved.isEmpath) !== Boolean(formData.isEmpath)) notSaved.push('«Я эмпат»');
      if (formData.goesWith && saved.goesWith !== formData.goesWith) notSaved.push('«Обычно хожу»');
      if (formData.area && saved.areaName !== formData.area) notSaved.push('район');
      if (formData.questionnaire && JSON.stringify(saved.questionnaire) !== JSON.stringify(formData.questionnaire)) {
        // The server canonicalises blanks and exclusives, so use its saved representation.
        if (!saved.questionnaire) notSaved.push('новые ответы');
      }
      if (notSaved.length) {
        console.warn('Профиль: сервер не сохранил', notSaved);
        throw new Error(`Сервер не сохранил: ${notSaved.join(', ')}. Сделай скриншот и напиши разработчику`);
      }
    }

    setCurrentUser(prev => ({
      ...prev,
      ...formData,
      frequentCityIds: saved?.frequentCityIds ?? formData.frequentCityIds ?? prev.frequentCityIds,
      questionnaire: saved?.questionnaire || formData.questionnaire || prev.questionnaire,
      avatarUrl: formData.avatarUrl || prev?.avatarUrl, // фото не меняли — оставляем прежнее
      profileCompleted: prev.profileCompleted || Boolean(formData.ageConfirmed && formData.goals?.length),
      photos: formData.photos ? formData.photos.map((id) => `/api/photos/${encodeURIComponent(id)}?v=2`) : prev.photos,
      coordinates: coords
    }));

    // После первой анкеты продолжаем путь по кнопке из тестового приглашения.
    const launch = new URLSearchParams(window.location.search);
    const tab = launch.get('tab');
    const next = launch.get('from') === 'return_test' && (tab === 'feed' || tab === 'events') ? tab : 'main';
    setCurrentScreen(prev => (prev === 'profile_create' ? next : prev));
    await Promise.all([fetchNearbyUsers(), fetchEvents(), fetchPlaces(), fetchForYou()]);
  };

  // Пожаловались на человека — убираем его отовсюду у того, кто пожаловался
  const handleUserReported = (userOrId: UserProfile | number) => {
    const id = typeof userOrId === 'number' ? userOrId : userOrId.telegramId;
    updateAllUserLists(prev => prev.filter(u => u.telegramId !== id));
    setLikedMe(prev => prev.filter(u => u.telegramId !== id));
    setMatches(prev => prev.filter(u => u.telegramId !== id));
    setDirectChatsSummary((prev) => {
      const key = String(id);
      const removed = prev.threads[key];
      if (!removed) return prev;
      const nextThreads = { ...prev.threads };
      delete nextThreads[key];
      return {
        totalUnread: Math.max(0, prev.totalUnread - (removed.unreadCount || 0)),
        threads: nextThreads
      };
    });
    setSelectedUser(null);
  };

  // Кружки на «Карте» приходят без галереи доп. фото (_mapNoGallery): шторка человека открывается за 0 мс, а доп. фото тихо дотягиваются следом
  useEffect(() => {
    const id = selectedUser?.telegramId;
    if (!id || (!((selectedUser as any)?._mapNoGallery) && !((selectedUser as any)?._mapLite))) return;
    let cancelled = false;
    api
      .getPublicUser(id)
      .then((full) => {
        if (cancelled || !full) return;
        const merged: UserProfile = { ...selectedUser, ...full, ...({ _mapNoGallery: false, _mapLite: false } as any) };
        setSelectedUser((prev) => (prev?.telegramId === id ? merged : prev));
        setMapUsers((prev) => prev.map((u) => (u.telegramId === id ? merged : u)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedUser]);

  // 👋 Пообщаться / 🙈 Скрыть
  // Открыть анкету по id (аватарки в «Кто идёт» и т.п.): сначала из того, что уже загружено, потом с сервера
  const openUserById = useCallback((telegramId: number) => {
    if (!telegramId) return;
    // Своя анкета (например, «Автор места» — это ты) — открываем «Я»
    if (telegramId === currentUserIdRef.current) {
      setSelectedUser(null);
      setCurrentScreen('profile_edit');
      return;
    }
    const known = [...usersRef.current, ...likedMeRef.current, ...matchesRef.current].find((u) => u.telegramId === telegramId);
    if (known) {
      setSelectedUser(known);
      return;
    }
    api
      .getPublicUser(telegramId)
      .then((u) => u && setSelectedUser(u))
      .catch(() => telegramService.alert('Эта анкета скрыта или удалена'));
  }, []);

  // «👯 Пойдём вместе» по id (например, после партии с человеком «На связи»)
  const goTogetherById = useCallback((telegramId: number) => {
    const known = matchesRef.current.find((u) => u.telegramId === telegramId);
    if (known) {
      setGoTogetherWith(known);
      return;
    }
    api
      .getPublicUser(String(telegramId))
      .then((u) => u?.isMatch && setGoTogetherWith(u))
      .catch(() => {});
  }, []);

  // «Пропустить» свайпом: убираем из ленты сейчас, вернётся через 3 дня
  const handleSkip = (user: UserProfile) => {
    const id = user.telegramId;
    updateAllUserLists(prev => prev.filter(u => u.telegramId !== id));
    api.skipUser(id).catch(() => {});
  };
  const handleDeclineWave = async (user: UserProfile) => {
    const id = user.telegramId;
    await api.declineWave(id);
    inboxRequest.current++; // Ответ на запрос, начатый до отказа, может ещё содержать этот привет.
    setLikedMe(prev => prev.filter(u => u.telegramId !== id));
    updateAllUserLists(prev => prev.map(u => u.telegramId === id && !u.isMatch ? { ...u, likedMe: false } : u));
  };
  const handleUnskip = (user: UserProfile, index: number) => {
    setPeopleUsers(prev => (prev.some(u => u.telegramId === user.telegramId) ? prev : [...prev.slice(0, index), user, ...prev.slice(index)]));
    setMapUsers(prev => (prev.some(u => u.telegramId === user.telegramId) ? prev : [user, ...prev]));
    api.skipUser(user.telegramId, true).catch(() => {});
  };

  // Шторка перед первым 👋 (только пол, @username больше не нужен)
  const openWaveGate = (user: UserProfile, step: 'gender') =>
    new Promise<boolean>((resolve) => {
      waveGateResolve.current?.(false);
      waveGateResolve.current = resolve;
      if (step === 'gender') api.waveGateEvent('gender_shown');
      setWaveGate({ user, step });
    });
  const finishWaveGate = () => {
    const gate = waveGate;
    const resolve = waveGateResolve.current;
    waveGateResolve.current = null;
    setWaveGate(null);
    if (gate) sendReaction(gate.user, 'like').then((ok) => resolve?.(ok));
    else resolve?.(false);
  };
  const leaveWaveGate = () => {
    api.waveGateEvent('left');
    waveGateResolve.current?.(false);
    waveGateResolve.current = null;
    setWaveGate(null);
  };

  const handleReact = async (user: UserProfile, type: ReactionType): Promise<boolean> => {
    if (type === 'like') {
      if (!currentUser.genderConfirmed) return openWaveGate(user, 'gender');
    }
    return sendReaction(user, type);
  };

  const sendReaction = async (user: UserProfile, type: ReactionType): Promise<boolean> => {
    // 👋 — чтобы бот смог сообщить, когда ответят взаимно
    if (type === 'like') askBotAccess();
    try {
      const viaAnya = plus.enabled && type === 'like' && fromPlus.current === user.telegramId;
      const result = await api.reactToUser(user.telegramId, type);
      if (viaAnya) {
        trackPlus('anya_wave');
        if (result.isMatch) trackPlus('anya_mutual');
        fromPlus.current = null;
      }
      const id = user.telegramId;

      if (type === 'dislike') {
        // Человек скрыт навсегда — убираем отовсюду
        updateAllUserLists(prev => prev.filter(u => u.telegramId !== id));
        setLikedMe(prev => prev.filter(u => u.telegramId !== id));
        setMatches(prev => prev.filter(u => u.telegramId !== id));
        setSelectedUser(null);
        return true;
      }

      setWaveQuota((result as any).waves); // сколько 👋 осталось на сегодня
      const updated: UserProfile = { ...user, ...(result.user || {}), iLiked: true, isMatch: result.isMatch };
      const patch = (list: UserProfile[]) => list.map(u => (u.telegramId === id ? { ...u, ...updated } : u));
      updateAllUserLists(patch);
      setSelectedUser(prev => (prev?.telegramId === id ? { ...prev, ...updated } : prev));
      setLikedMe(prev => prev.filter(u => u.telegramId !== id));

      if (result.isMatch) {
        setMatches(prev => [updated, ...prev.filter(u => u.telegramId !== id)]);
        try {
          const seen = JSON.parse(localStorage.getItem('yesminsk_seen_matches') || '[]');
          localStorage.setItem('yesminsk_seen_matches', JSON.stringify([...seen, id]));
        } catch (e) {}
        telegramService.haptic('success');
        setMatchCoin(result.firstMove || null);
        if (result.firstMove) markCoinSeen(id); // монетку уже видел здесь — в «Что написать» сразу итог
        setMatchPopupUser(updated);
      }
      return true;
    } catch (err: any) {
      // Сервер не видит пола (например, анкету меняли с другого устройства) — открываем шторку выбора пола
      if (err?.data?.code === 'NEED_GENDER') {
        setCurrentUser((prev) => ({ ...prev, genderConfirmed: false }));
        return openWaveGate(user, 'gender');
      }
      // Дневной лимит 👋: в анкете вместо кнопки появится карточка, здесь — то же предложение заглянуть в сходки
      if (err?.data?.code === 'DAILY_WAVE_LIMIT') {
        setWaveQuota(err.data.waves);
        const ok = await telegramService.confirm(`${WAVE_TEXTS.outTitle}\n\n${WAVE_TEXTS.outText}`, { okText: WAVE_TEXTS.openMeetups });
        if (ok) openMeetupsTab();
        return false;
      }
      telegramService.alert(err.message || 'Не удалось сохранить реакцию');
      return false;
    }
  };

  // «Смотреть сходки» из карточки «👋 закончились»: закрываем анкету и списки, открываем «Сходки»
  const openMeetupsTab = () => {
    setSelectedUser(null);
    setWishKind(null);
    setCurrentScreen('events');
  };
  setOpenMeetups(openMeetupsTab);

  // «Отменить» в «На связи»: мой 👋 снят, человек остаётся в «Рядом» как обычная анкета
  const handleUnmatch = async (user: UserProfile) => {
    const id = user.telegramId;
    await api.unmatchUser(id);
    const undone = (u: UserProfile) => (u.telegramId === id ? { ...u, iLiked: false, isMatch: false, username: undefined } : u);
    setMatches(prev => prev.filter(u => u.telegramId !== id));
    updateAllUserLists(prev => prev.map(undone));
    setSelectedUser(prev => (prev ? undone(prev) : prev));
  };

  // Фильтр по цели. «🫂 Хочется поныть» видят только эмпаты — остальным объясняем и предлагаем анкету
  const handleSelectGoal = (goal: GoalFilter) => {
    if (goal === 'venting' && !currentUser.isEmpath) {
      telegramService.confirm(FEED_TEXTS.ventingOnlyEmpaths, { okText: FEED_TEXTS.ventingOpenProfile }).then((ok) => ok && handleNavigate('profile_edit'));
      return;
    }
    setSelectedGoal(goal);
  };

  const handleCreateEvent = async (eventData: EventPayload): Promise<AppEvent> => {
    const created = await api.createEvent({
      ...eventData,
      category: eventData.category as EventCategory
    });
    if (created) {
      const normalized: AppEvent = {
        ...created,
        id: String(created.id || (created as any)._id || Date.now()),
        coordinates: created.coordinates || [53.9045, 27.5615]
      };
      setEvents(prev => [normalized, ...prev]);
      serialJoyPending.current = true; // опубликовал сходку — повод показать новую серию
      return normalized;
    }
    throw new Error('Не удалось создать сходку');
  };

  const handleUpdateEvent = async (eventId: string, eventData: any): Promise<any> => {
    const updated = await api.updateEvent(eventId, eventData);
    if (updated) {
      setEvents(prev =>
        prev.map(ev =>
          ev.id === eventId || (ev as any)._id === eventId
            ? { ...ev, ...updated, id: String(updated.id || (updated as any)._id || eventId) }
            : ev
        )
      );
      return updated;
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    await api.deleteEvent(eventId);
    setEvents(prev => prev.filter(e => e.id !== eventId && (e as any)._id !== eventId));
  };

  // Записаться на сходку (options — с кем идёшь; повторно — поменять) или отказаться (options = null).
  // Возвращает обновлённую сходку или null, если не получилось (например, закончились места)
  const handleJoinEvent = async (event: AppEvent, options: JoinOptions | null, via: 'app' | 'bot' = 'app'): Promise<AppEvent | null> => {
    // Записался — пусть бот сможет прислать напоминание
    if (options) askBotAccess();
    try {
      const reservedPlace = event.isJoined && !(event.myPending && !event.byRequest);
      const mySeats = reservedPlace ? 1 + (event.myGuests || 0) : 0;
      let updated: AppEvent;
      if (options) {
        const res = await api.joinEvent(event.id, options);
        updated = {
          ...event,
          participantsCount: event.participantsCount - mySeats + 1 + options.guests,
          groupsCount: (event.groupsCount ?? event.participantsCount) + (event.isJoined ? 0 : 1),
          ...(res.event?.id ? res.event : {}),
          id: event.id,
          isJoined: true,
          myGuests: options.guests,
          myWithKids: options.withKids
        };
      } else {
        await api.leaveEvent(event.id, via);
        const myId = Number(telegramService.getUser()?.id);
        updated = {
          ...event,
          isJoined: false,
          myConfirmed: false,
          myPending: false,
          participants: (event.participants || []).filter((p) => Number(p.telegramId) !== myId),
          participantsCount: Math.max(0, event.participantsCount - mySeats),
          groupsCount: Math.max(0, (event.groupsCount ?? event.participantsCount) - (reservedPlace ? 1 : 0)),
          withKidsCount: Math.max(0, (event.withKidsCount || 0) - (reservedPlace && event.myWithKids ? 1 : 0)),
          myGuests: 0,
          myWithKids: false
        };
      }
      setEvents(prev => prev.map(e => (e.id === event.id ? updated : e)));
      telegramService.haptic('success');
      void syncBoardgameVisit(event.id, !!plus.preview);
      return updated;
    } catch (e: any) {
      telegramService.alert(e?.message || 'Не получилось изменить участие');
      return null;
    }
  };

  // «⚡ Свободен сейчас»
  // «🫂 Хочется поныть»
  const handleSetVent = async (hours: number) => {
    try {
      const res = await api.setVent(hours);
      setCurrentUser(prev => ({ ...prev, ventUntil: res.ventUntil || null }));
      telegramService.haptic('success');
    } catch (e: any) {
      telegramService.alert(e?.message || 'Не получилось изменить статус');
    }
  };

  const handleSetAvailable = async (hours: number) => {
    const res = await api.setAvailable(hours);
    setCurrentUser(prev => ({ ...prev, availableUntil: res.availableUntil || null }));
    telegramService.haptic('success');
  };

  // Удалить себя из приложения: сервер стирает анкету и всё связанное, тут — местные настройки
  const handleDeleteAccount = () => {
    if (!deleteAccountRequest.current) {
      deleteAccountRequest.current = api.deleteAccount().then(() => {
        setDeletedWhileBanned(currentScreen === 'banned');
        setBannedDeleteOpen(false);
        try {
          Object.keys(localStorage)
            .filter((k) => k.startsWith('yesminsk'))
            .forEach((k) => localStorage.removeItem(k));
        } catch {}
        setSelectedUser(null);
        setCurrentScreen('deleted');
      }).finally(() => { deleteAccountRequest.current = null; });
    }
    return deleteAccountRequest.current;
  };

  const handleAgreeRules = async (pickedCity: SelectedCityResult, choices: {terms:boolean; privacy:boolean}) => {
    const coords = pickedCity.coordinates || pickedCity.cityCoords;
    const res = await api.agreeToRules(LEGAL_VERSION, choices, {
      cityId: pickedCity.cityId,
      cityName: pickedCity.cityName,
      cityCoords: pickedCity.cityCoords,
      coordinates: coords,
      inviterId: launchTargetInitial.inviterId
    });
    if (res?.success !== true) throw new Error('Agreement was not saved');

    try {
      localStorage.setItem('yesminsk_city_id', pickedCity.cityId);
      localStorage.setItem('yesminsk_city_name', pickedCity.cityName);
      localStorage.setItem('yesminsk_user_coords', JSON.stringify(coords));
    } catch {}
    if (res.cityStatus) setCityStatus(res.cityStatus);
    setCurrentUser((prev) => ({
      ...prev,
      legalVersion: LEGAL_VERSION,
      hasAgreedToRules: true,
      cityId: pickedCity.cityId,
      cityName: pickedCity.cityName,
      area: pickedCity.cityId === 'minsk' ? prev.area : pickedCity.cityName,
      coordinates: coords
    }));
    // Первый вход: просим разрешить боту писать (иначе не дойдут ни напоминания, ни совпадения)
    askBotAccess();
    setCurrentScreen('profile_create');
  };

  const handleQuickSwitchCity = useCallback(async (picked: SelectedCityResult) => {
    const coords = picked.coordinates || picked.cityCoords;
    setIsGlobalCityPickerOpen(false);
    setIsBelarusMapView(false);
    isBelarusMapViewRef.current = false;
    try {
      localStorage.setItem('yesminsk_city_id', picked.cityId);
      localStorage.setItem('yesminsk_city_name', picked.cityName);
      localStorage.setItem('yesminsk_user_coords', JSON.stringify(coords));
    } catch {}
    setCurrentUser((prev) => ({
      ...prev,
      cityId: picked.cityId,
      cityName: picked.cityName,
      area: picked.cityId === 'minsk' ? (prev.cityId === 'minsk' ? prev.area : 'Немига / Центр') : picked.cityName,
      coordinates: coords,
      shownCoordinates: null
    }));
    currentUserCoordsRef.current = coords;
    try {
      const res = await api.updateProfile({
        cityId: picked.cityId,
        cityName: picked.cityName,
        cityCoords: picked.cityCoords,
        areaName: picked.cityId === 'minsk' ? 'Немига / Центр' : picked.cityName,
        coordinates: coords
      });
      if (res?.cityStatus) setCityStatus(res.cityStatus);
      if (res?.shownCoordinates) {
        setCurrentUser((prev) => ({ ...prev, shownCoordinates: res.shownCoordinates, locationManual: Boolean(res.locationManual) }));
      }
    } catch {
      if (import.meta.env.DEV) {
        const pickedKnown = findCityBySlug(picked.cityId);
        const goal = pickedKnown?.kind === 'town' || pickedKnown?.kind === 'village' ? 10 : 15;
        setCityStatus({
          cityId: picked.cityId,
          cityName: picked.cityName,
          center: picked.cityCoords,
          cityCount: picked.cityId === 'minsk' ? 5256 : 5,
          cityGoal: goal,
          ignited: picked.cityId === 'minsk',
          radiusKm: picked.cityId === 'minsk' ? 25 : 35,
          inCity: inCityPhrase(picked.cityId, picked.cityName)
        });
      }
    }
    void Promise.all([fetchNearbyUsers(), fetchEvents('city'), fetchPlaces(), fetchForYou()]);
  }, [fetchEvents, fetchForYou, fetchNearbyUsers]);

  const handleToggleBelarusView = useCallback(() => {
    const next = !isBelarusMapViewRef.current;
    isBelarusMapViewRef.current = next;
    setIsBelarusMapView(next);
    void Promise.all([fetchNearbyForSurface('map'), fetchEvents(next ? 'all' : 'city')]);
  }, [fetchEvents, fetchNearbyForSurface]);

  const handleUpdateLocation = useCallback((coords: [number, number]) => {
    try {
      localStorage.setItem('yesminsk_user_coords', JSON.stringify(coords));
    } catch (e) {}

    setCurrentUser(prev => ({
      ...prev,
      coordinates: coords
    }));

    api.updateProfile({ coordinates: coords }).then((r: any) => {
      if (r?.shownCoordinates) setCurrentUser(prev => ({ ...prev, shownCoordinates: r.shownCoordinates, locationManual: Boolean(r.locationManual) }));
    }).catch((err) => {
      console.warn('Location sync warning:', err);
    });
  }, []);

  // Игры — вкладка, пока открыто меню; в партии и на вложенных экранах нижнее меню прячем
  const isMainTab = ['main', 'feed', 'events'].includes(currentScreen) || (currentScreen === 'games' && gamesPhase === 'menu');
  const isTab = isMainTab || ['places', 'news', 'profile_edit'].includes(currentScreen);
  const stripOn = isMainTab && serialOn && serial.showStrip;

  // Места: сохранить и «Сходка сюда» — общие для карты и вкладки «Места»
  const toggleSavePlace = async (p: PlaceItem): Promise<PlaceItem> => {
    const { saved } = await api.toggleSavePlace(p.id);
    const updated = { ...p, isSaved: saved };
    setPlaces(prev => prev.map(x => (x.id === p.id ? updated : x)));
    return updated;
  };
  const createEventAtPlace = (p: PlaceItem) => {
    setPendingCreate({ place: placeForMeetup(p), source: 'place' });
    handleNavigate('events');
  };

  // Число на вкладке «Сходки»: новые чужие сходки с прошлого захода на вкладку (куда не записан, ещё не начались)
  const [eventsBadgeSeen, setEventsBadgeSeen] = useState<Set<string>>(loadBadgeSeenEvents);
  useEffect(() => {
    if (currentScreen !== 'events' || !events.length) return;
    setEventsBadgeSeen(markBadgeSeenEvents(events.map((e) => String(e.id))));
  }, [currentScreen, events]);
  const newEventsCount = useMemo(() => {
    const now = Date.now();
    return events.filter(
      (e) =>
        !e.isJoined &&
        Number(e.creator?.telegramId) !== Number(currentUser.telegramId) &&
        new Date(e.dateTime).getTime() > now - 30 * 60 * 1000 &&
        !eventsBadgeSeen.has(String(e.id))
    ).length;
  }, [events, currentUser.telegramId, eventsBadgeSeen]);
  const activityKeys = [
    ...forYouItems.filter((x) => !x.seen).map((x) => `foryou:${x.event.id}`),
    ...likedMe.map(u => `like:${u.telegramId}`),
    ...matches.map(u => `match:${u.telegramId}`),
    ...events.filter(e => !e.isJoined && Number(e.creator?.telegramId) !== Number(currentUser.telegramId) &&
      new Date(e.dateTime).getTime() > Date.now() - 30 * 60000 && !eventsBadgeSeen.has(String(e.id))).map(e => `event:${e.id}`),
    ...news.filter(n => new Date(n.createdAt).getTime() > newsSeenAt).map(n => `news:${n.id}`)
  ];
  const unseenActivity = activityKeys.filter(key => !activitySeen.has(key)).length;
  const activitySignature = activityKeys.join('|');
  useEffect(() => {
    if (!isActivityOpen) return;
    setActivitySeen(previous => activityKeys.some(key => !previous.has(key))
      ? markActivitySeen(currentUser.telegramId, previous, activityKeys) : previous);
  }, [isActivityOpen, activitySignature, currentUser.telegramId]);
  useEffect(() => {
    if (!isMeLoaded) return;
    api
      .getFollowingHosts()
      .then((r) => setFollowingCount(r.hosts?.length || 0))
      .catch(() => {});
  }, [isMeLoaded]);

  const openActivity = () => {
    setActivitySeen(previous => markActivitySeen(currentUser.telegramId, previous, activityKeys));
    setIsActivityOpen(true);
    refreshInbox();
    fetchInbox();
    fetchNews();
    fetchEvents();
    fetchForYou();
    api
      .getFollowingHosts()
      .then((r) => setFollowingCount(r.hosts?.length || 0))
      .catch(() => {});
  };

  const handleSaveLiveStatusGlobal = async (want: string, offer: string, hours: number, alsoWantNow = true) => {
    const { liveStatus, availableUntil, pendingReview } = await api.setLiveStatus(want, offer, hours, alsoWantNow);
    setCurrentUser((prev) => ({
      ...prev,
      liveStatus,
      ...(availableUntil !== undefined ? { availableUntil: availableUntil || null } : {})
    }));
    return { pendingReview };
  };

  const handleToggleProfileVisibility = async (nextVisible: boolean, resumeProfile = false) => {
    const mapHidden = resumeProfile || !nextVisible;
    const { user } = await api.updateProfile(resumeProfile ? { resumeOffMap: true } : { mapHidden });
    if (user?.mapHidden !== mapHidden || (resumeProfile && user.isProfileActive !== true)) {
      throw new Error('Видимость не сохранилась');
    }
    setCurrentUser(prev => ({ ...prev, mapHidden, isProfileActive: user.isProfileActive !== false }));
    if (resumeProfile) void plus.refresh().catch(() => undefined);
  };

  const forYouUnseenCount = forYouItems.filter((x) => !x.seen && !x.event.isJoined).length;
  const contact = useContact(
    hasContact && (currentScreen === 'banned' || ((isTab || currentScreen === 'games') &&
      isMeLoaded && currentUser.hasAgreedToRules === true && currentUser.legalVersion === LEGAL_VERSION)),
    currentScreen === 'banned'
  );
  const contactUnread=contact.summary?.fresh?1:0;
  const openOfficialChat = () => openContact(contact.summary?.root && !contact.summary.preview
    ? { desk: true, list: true }
    : { id: contact.summary?.fresh?.id });
  const unreadChatsCount = directChatsSummary?.totalUnread || 0;
  const unreadMeetupChatsCount = meetupChatsSummary?.totalUnread || 0;
  const meetupChatThreads = Object.values(meetupChatsSummary?.threads || {});
  const latestUnreadMeetupChat = meetupChatThreads
    .filter((t) => t.unreadCount > 0)
    .sort((a, b) => (new Date(b.lastMessageAt).getTime() || 0) - (new Date(a.lastMessageAt).getTime() || 0))[0];
  const latestUnreadDirectChat = Object.entries(directChatsSummary?.threads || {})
    .filter(([, t]) => t.unreadCount > 0)
    .sort(([, a], [, b]) => (new Date(b.lastMessageAt).getTime() || 0) - (new Date(a.lastMessageAt).getTime() || 0))[0];
  const latestDirectPeerName = latestUnreadDirectChat
    ? latestUnreadDirectChat[1].peerName ||
      matches.find((m) => m.telegramId === Number(latestUnreadDirectChat[0]))?.firstName ||
      'Собеседник'
    : '';
  const drawerBadgeCount = contactUnread + likedMe.length + unreadChatsCount + unreadMeetupChatsCount + unseenHostJoins.length + unreadNews;

  const myUpcomingEventsCount = useMemo(() => {
    const now = Date.now() - 30 * 60 * 1000;
    return events.filter(
      (e) =>
        new Date(e.dateTime).getTime() > now &&
        (e.isJoined || Number(e.creator?.telegramId) === Number(currentUser.telegramId))
    ).length;
  }, [events, currentUser.telegramId]);

  const myHostedPastCount = useMemo(() => {
    const now = Date.now();
    return events.filter(
      (e) =>
        Number(e.creator?.telegramId) === Number(currentUser.telegramId) &&
        new Date(e.dateTime).getTime() < now &&
        (e.participants?.length || 0) >= 2
    ).length;
  }, [events, currentUser.telegramId]);

  const avatarProps = {
    avatarUrl: currentUser.avatarUrl,
    name: currentUser.name,
    hasActiveStatus: Boolean(currentLiveStatus(currentUser.liveStatus)),
    isVisible: currentUser.isProfileActive !== false && !currentUser.mapHidden && !plus.hidden
  };
  const availableNearbyCount = useMemo(() => {
    const localCount = peopleUsers.filter((u) => u.telegramId !== currentUser.telegramId && isAvailableNow(u)).length;
    return serverAvailableCount !== null ? serverAvailableCount : localCount;
  }, [peopleUsers, currentUser.telegramId, serverAvailableCount]);
  const drawerButton = !isMeLoaded ? null : currentScreen === 'events' ? (
    <ProfileAvatarButton {...avatarProps} menuUnread={drawerBadgeCount + forYouUnseenCount} onClick={openActivity} />
  ) : (
    <NavDrawerButton unread={drawerBadgeCount} onClick={openActivity} />
  );
  const profileAvatarButton = isMeLoaded ? (
    <ProfileAvatarButton {...avatarProps} onClick={() => setIsAccountOpen(true)} />
  ) : null;

  // «Первые шаги» для новичков
  const firstSteps = [
    {
      id: 'photo',
      title: 'Добавь своё фото',
      done: isOwnPhoto(currentUser.avatarUrl),
      onClick: () => handleNavigate('profile_edit')
    },
    { id: 'bio', title: 'Напиши пару слов о себе', done: currentUser.bio.trim().length > 0, onClick: () => handleNavigate('profile_edit') },
    { id: 'hello', title: 'Нажми 👋 у того, с кем хочешь пообщаться', done: matches.length > 0 || peopleUsers.some(u => u.iLiked) || mapUsers.some(u => u.iLiked) },
    { id: 'event', title: 'Запишись на сходку или собери свою', done: events.some(e => e.isJoined), onClick: () => handleNavigate('events') }
  ];
  // Все советы доступны в «Я → Подсказки»; снизу только одно предложение по ситуации.
  const hasOwnPhoto = isOwnPhoto(currentUser.avatarUrl);
  const meetupCallouts = pickMeetupCallouts(events, currentUser.telegramId, matches.map((m) => m.telegramId));
  // Запись автора (/tiptop — первой, /tip — в конце): по нажатию открывает упомянутый раздел или «Новости проекта»
  const openTipTarget = () => {
    const t = tip?.text || '';
    if (/новост/i.test(t)) return handleNavigate('news');
    if (/подобрано|подборк/i.test(t)) {
      fetchForYou();
      setIsNewspaperMode(true);
      handleNavigate('events');
      return;
    }
    if (/☰|меню/i.test(t)) return openActivity();
    if (/игр/i.test(t)) return handleNavigate('games');
    if (/люд/i.test(t)) return handleNavigate('feed');
    if (/сходк/i.test(t)) return handleNavigate('events');
    handleNavigate('news');
  };
  const tipNotice: Notice | null = tip
    ? { id: `tip:${tip.id}`, kind: 'author', text: tip.text, action: '→', hideDays: 1, onClick: openTipTarget }
    : null;
  const notices: Notice[] = [
    // Опрос автора — первым, пока не проголосовал (после голоса строка с лидером остаётся в шапке карты)
    poll && !poll.myVote && {
      id: `poll:${poll.id}`,
      kind: 'poll',
      text: poll.pill ? POLL_TEXTS.noticePlain(poll.question) : POLL_TEXTS.notice(poll.question),
      action: POLL_TEXTS.noticeAction,
      hideDays: 2,
      onClick: () => setIsPollOpen(true)
    },
    tip?.first && tipNotice,
    // Сериал: плашку с новой серией закрыли крестиком, не посмотрев — напоминаем обычной подсказкой
    serialOn && serial.waiting && !serial.showStrip && {
      id: `serial:${serial.waiting.n}`,
      kind: 'serial',
      text: `📺 «Не Одна Дома»: серия ${serial.waiting.n} ждёт тебя. Новая — каждый день в 10:00`,
      action: 'Смотреть →',
      hideDays: 1,
      onClick: () => setSerialPlaying({ ep: serial.waiting!, source: 'notice' })
    },
    (!isBotOk || isBotBlocked) && {
      id: 'bot',
      kind: 'bot',
      text: isBotBlocked ? NOTICE_TEXTS.botBlocked : NOTICE_TEXTS.bot,
      hideDays: 3,
      onClick: async () => {
        // Остановили бота — в чате «Перезапустить»; иначе системное окно Telegram, не вышло — тоже чат
        if (isBotBlocked || !(await askBotAccess(true))) telegramService.openBotChat();
      }
    },
    // Сначала сходки из «На связи»; создание своей остаётся только в списке подсказок.
    ...(currentScreen === 'events'
      ? []
      : meetupCallouts.map((c) => ({
          id: `meetup:${c.key}`,
          kind: c.event ? 'meetup' : 'create',
          group: 'meetup',
          text: c.text,
          headline: c.headline,
          detail: c.detail,
          action: c.action,
          hideDays: c.event ? 1 : 3,
          onClick: (fromBottom?: boolean) => {
            if (c.event) {
              setNoticeEventId(fromBottom === true ? c.event.id : null);
              setSharedEvent(c.event);
            }
            else {
              setPendingCreate({ source: 'map' });
              handleNavigate('events');
            }
          }
        }))),
    // «Хочу сходить»: в моих желаниях — сколько ещё хотят того же (до двух), иначе самое популярное. Нажал — список людей
    ...(currentScreen === 'events' ? [] : wishNotices(wishSummary)).map((w) => ({
      id: `wish:${w.kind}:${w.sport || ''}:${w.timeWindow}:${w.placeId || ''}`,
      kind: 'wish',
      text: `🙋 ${wishCounter(w)}`,
      action: w.includesMe ? WISH_TEXTS.noticeWho : WISH_TEXTS.noticeMeToo,
      hideDays: 3,
      onClick: () =>
        setWishKind({
          kind: w.kind,
          sport: w.sport || undefined,
          exact: { window: w.timeWindow, placeId: w.placeId, counter: wishCounter(w), includesMe: w.includesMe }
        })
    })),
    // «👯 Пойдём вместе»: есть кто-то «На связи» — напоминаем, что на сходку можно позвать его.
    // В «Людях» не нужно: там кнопка прямо под анкетой
    matches.length > 0 && currentScreen !== 'feed' && { id: 'buddy', kind: 'buddy', text: buddyTip.card, hideDays: 7, onClick: () => setNoticeSheet('buddy') },
    (!hasOwnPhoto || currentUser.bio.trim().length < 10) && {
      id: 'profile',
      kind: 'profile',
      text: NOTICE_TEXTS.profile,
      hideDays: 7,
      onClick: () => handleNavigate('profile_edit')
    },
    isBotOk && !isBotBlocked && !isPinDone && { id: 'pin', kind: 'pin', text: NOTICE_TEXTS.pin, hideDays: 365, onClick: () => setNoticeSheet('pin'), onDismiss: markPinDone },
    isBotOk && !isBotBlocked && !isNearbySeen && currentUser.nearby.on && {
      id: 'nearby',
      kind: 'nearby',
      text: NEARBY_TEXTS.notice,
      action: NEARBY_TEXTS.noticeAction,
      hideDays: 365,
      onClick: () => {
        setFocusNearby(true);
        markNearbySeen();
        handleNavigate('profile_edit');
      },
      onDismiss: markNearbySeen
    },
    { id: 'safety', kind: 'safety', text: NOTICE_TEXTS.safety, hideDays: 30, onClick: () => setNoticeSheet('safety') },
    !tip?.first && tipNotice
  ].filter(Boolean) as Notice[];
  const hasContacts = matches.length > 0 || likedMe.length > 0 || events.some(e => e.isJoined);
  const bottomNotices = notices.filter(n =>
    (n.kind === 'bot' && hasContacts) ||
    n.kind === 'meetup' || n.kind === 'wish' || n.kind === 'poll' || (n.kind === 'author' && tip?.first)
  ).sort((a, b) => {
    const priority = { bot: 0, username: 1, poll: 2, author: 3, meetup: 4, wish: 5 };
    return priority[a.kind] - priority[b.kind];
  });

  const hideFirstSteps = () => {
    setIsFirstStepsHidden(true);
    try {
      localStorage.setItem('yesminsk_first_steps_hidden', '1');
    } catch {
      // не страшно
    }
  };

  // Из ленты «Сыграем?»: сразу в партию с ботом или в поиск соперника
  const openGames = (launch: GameLaunch) => {
    setSelectedUser(null);
    setGameLaunch(launch);
    setCurrentScreen('games');
    setGamesNudge(false);
  };

  const openProfilePreferences = () => {
    if (currentScreen === 'feed' || currentScreen === 'main') lastMainTabRef.current = currentScreen;
    setFocusQuestionnaire(false);
    setFocusNearby(false);
    setFocusProfileSection('preferences');
    handleNavigate('profile_edit');
  };

  const handleNavigate = (tab: TabId) => {
    setSelectedUser(null);
    if (serialJoyPending.current) {
      serialJoyPending.current = false;
      playSerialJoy();
    }
    if (['main', 'feed', 'events', 'games'].includes(tab)) {
      lastMainTabRef.current = tab;
    }
    setCurrentScreen(tab);
    if (tab === 'feed') fetchInbox();
    if (tab === 'games') {
      setGameLaunch({}); // из вкладки — в меню игр, а не в партию по старой ссылке
      setGamesNudge(false);
      try {
        localStorage.setItem('yesminsk_games_tab_seen', '1');
      } catch {
        /* не страшно */
      }
    }
    if (tab === 'news') {
      fetchNews();
      markNewsSeen();
    }
  };

  const openWishSheet = (target: NonNullable<typeof pendingWish> = {}) => {
    // «Сходки» остаются открыты после того, как экран использует запрос на шторку.
    setIsNewspaperMode(false);
    setPendingWish(target);
    handleNavigate('events');
  };

  const fiveBeacon = useFiveBeaconController({
    enabled: Boolean(isMeLoaded && gamesOpen && currentUser.hasAgreedToRules),
    inGamesScreen: currentScreen === 'games'
  });

  const [previewPost, setPreviewPost] = useState<AnnouncementPost>();
  const preview = contact.summary?.root && contact.enabled ? previewPost : undefined;
  useEffect(() => {
    if (previewPost && (!preview || currentScreen !== 'main' || contact.page)) setPreviewPost(undefined);
  }, [previewPost, preview, currentScreen, contact.page]);
  const update = useUpdate(news, isMeLoaded && currentUser.hasAgreedToRules && currentUser.legalVersion === LEGAL_VERSION
    ? currentUser.telegramId : undefined, contact.page ? 'contact' : currentScreen);
  const openUpdate = (target: UpdateTarget) => {
    if (target === 'contact') openOfficialChat();
    else handleNavigate(target);
  };
  const mapFree = currentScreen === 'main' && !plus.page && !contact.page && !contact.banner && !chatToast && !meetupChatToast &&
    !hostJoinToast && !directChatWith && !linkedMeetupChat && !isDirectChatsOpen && !isMeetupChatsOpen &&
    !selectedUser && !isActivityOpen && !isAccountOpen && !isPollOpen && !isHomeTipOpen && !isDonateOpen &&
    !isHostDonateOpen && !noticeSheet && !matchPopupUser && !sharedEvent && !invitePending && (!inviteDeepLink || !!preview) &&
    !profileInviteOpen && !serialSheetOpen && !isGlobalStatusEditorOpen && !isGlobalHelpOpen && !smartInvite &&
    (!contactUnread || !!preview) && currentUser.ageConfirmed && currentUser.profileCompleted;

  return (
    <PlusContext.Provider value={plus}>
    <OpenUserContext.Provider value={openUserById}>
    <OpenChatContext.Provider value={setDirectChatWith}>
    <FiveSearchContext.Provider value={fiveBeacon.ctx}>
    <GoTogetherContext.Provider value={goTogetherById}>
    <AdminContext.Provider value={isAdmin}>
    {!plus.page && storyPreview && isMeLoaded && currentUser.hasAgreedToRules && currentUser.legalVersion === LEGAL_VERSION && !['banned', 'deleted'].includes(currentScreen) && <React.Suspense fallback={<div className="fixed inset-0 z-[9999] bg-zine-paper animate-pulse" />}>
      <NewYearStory preview={storyPreview} onClose={closeStory} />
    </React.Suspense>}
    <YMaps
      query={{
        apikey: import.meta.env.VITE_YANDEX_MAPS_KEY || '',
        lang: 'ru_RU',
        // Только модули отрисовки карты на старте; geocode догружается по требованию при поиске адреса
        load: 'Map,Placemark,Clusterer,templateLayoutFactory'
      }}
    >
      <div className="flex justify-center bg-zine-paper font-sans text-zine-ink">
        <div className="w-full max-w-[420px] h-[var(--tg-viewport-stable-height,100dvh)] bg-zine-paper overflow-hidden flex flex-col relative">
          <Toaster position="top-center" />
          <HolidayMoodOverlay />
          <AppPinchZoom />
          <ServerWakingBanner />

          {apiError && currentScreen !== 'onboarding' && (
            <div className="absolute top-[208px] inset-x-3 z-50 p-3.5 rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-float flex items-center justify-between gap-3">
              <span className="text-sm2 text-zine-ink">{apiError}</span>
              <button
                onClick={() => {
                  fetchNearbyUsers();
                  fetchEvents();
                }}
                className="h-11 px-4 shrink-0 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer"
              >
                Повторить
              </button>
            </div>
          )}

          {pendingCitySwitch && currentScreen !== 'onboarding' && (
            <div className="shrink-0 mx-3 mt-2.5 p-3.5 rounded-zine bg-zine-cardElevated border border-zine-terracotta/35 shadow-zine-sm space-y-2.5 z-50">
              <p className="text-sm2 font-bold text-zine-ink leading-snug">
                📍 {pendingCitySwitch.inviterName ? `${pendingCitySwitch.inviterName} зовёт на карту ` : 'Открыта ссылка города '}
                <span className="text-zine-terracotta">{pendingCitySwitch.cityName}</span>. Переключить твой город?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetCity = pendingCitySwitch;
                    telegramService.haptic('success');
                    setPendingCitySwitch(null);
                    void handleQuickSwitchCity(targetCity);
                  }}
                  className="flex-1 min-h-[44px] px-3.5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer active:scale-[0.98] transition-transform"
                >
                  Да, в {pendingCitySwitch.cityName}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    setPendingCitySwitch(null);
                  }}
                  className="min-h-[44px] px-3.5 rounded-full bg-zine-card border border-zine-border text-zine-inkMuted text-sm2 font-semibold cursor-pointer active:scale-[0.98] transition-transform"
                >
                  Оставить {currentUser.cityName || 'Минск'}
                </button>
              </div>
            </div>
          )}

          <NavDrawerProvider value={drawerButton}>
          <SerialTvProvider value={profileAvatarButton}>
          <div className="flex-1 min-h-0 relative">
          <React.Suspense
            fallback={
              <div className="h-full w-full bg-zine-paper p-4 flex flex-col gap-3 motion-safe:animate-pulse" role="status">
                <div className="h-11 rounded-full bg-zine-card" />
                <div className="flex-1 rounded-zine bg-zine-card" />
                <div className="h-12 rounded-full bg-zine-card" />
              </div>
            }
          >
            {currentScreen === 'onboarding' && (
              <OnboardingScreen
                initialCitySlug={launchTargetInitial.citySlug}
                initialSuggestedCity={onboardingSuggestedCity}
                onAgree={handleAgreeRules}
              />
            )}

            {/* Аккаунт удалён по просьбе человека */}
            {currentScreen === 'deleted' && (
              <div className="h-full flex flex-col items-center justify-center text-center px-8 bg-zine-paper">
                <div className="text-[56px] mb-4">👋</div>
                <h1 className="font-serif font-bold text-display text-zine-ink">{ACCOUNT_TEXTS.doneTitle}</h1>
                <p className="mt-3 text-body text-zine-inkMuted">
                  {deletedWhileBanned ? ACCOUNT_TEXTS.bannedDoneText : ACCOUNT_TEXTS.doneText}
                </p>
                <button
                  onClick={() => telegramService.close()}
                  className="mt-6 h-12 px-8 rounded-full bg-zine-ink text-zine-paper text-body font-bold cursor-pointer"
                >
                  {ACCOUNT_TEXTS.close}
                </button>
              </div>
            )}

            {currentScreen === 'banned' && (
              <div className="h-full flex flex-col items-center justify-center text-center px-8 bg-zine-paper">
                <div className="text-[56px] mb-4">🚫</div>
                <h1 className="font-serif font-bold text-display text-zine-ink">Аккаунт заблокирован</h1>
                <p className="mt-3 text-body text-zine-inkMuted">
                  Мы заблокировали аккаунт за нарушение правил «ГУЛЯЙ!».
                </p>
                {contact.enabled&&<button className="mt-4 min-h-[48px] px-5 bg-zine-terracotta text-white font-bold rounded-zine-sm" onClick={()=>openContact()}>Обжаловать блокировку</button>}
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    setBannedDeleteOpen(true);
                  }}
                  className="mt-3 min-h-[44px] px-3 text-body font-semibold text-zine-terracotta underline underline-offset-2 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {ACCOUNT_TEXTS.deleteLink}
                </button>
                {bannedDeleteOpen && (
                  <DeleteAccountSheet banned onConfirm={handleDeleteAccount} onClose={() => setBannedDeleteOpen(false)} />
                )}
              </div>
            )}

            {currentScreen === 'profile_create' && (isMeLoaded ? <ProfileFormScreen isFirstTime={true} initialData={currentUser} onSave={handleSaveProfile} /> : <ProfileLoading failed={meFailed} />)}

            {currentScreen === 'profile_edit' &&
              (isMeLoaded ? (
                <ProfileFormScreen
                  isFirstTime={false}
                  focusQuestionnaire={focusQuestionnaire}
                  focusSection={focusProfileSection}
                  initialData={currentUser}
                  onSave={handleSaveProfile}
                  onToggleVisibility={handleToggleProfileVisibility}
                  onPlacesChanged={fetchPlaces}
                  onEventsChanged={fetchEvents}
                  focusNearby={focusNearby}
                  onNearbyChange={(nearby) => setCurrentUser(prev => ({ ...prev, nearby }))}
                  onSetVent={handleSetVent}
                  onDeleteAccount={handleDeleteAccount}
                  onAddToHome={() => setIsHomeTipOpen(true)}
                  cityStatus={cityStatus}
                  topPlasterSlot={anyaPlasterOpen ? (
                    <div className="mt-4 mb-2 rounded-zine bg-zine-cardElevated border border-zine-terracotta/30 p-3.5 space-y-2.5 shadow-zine-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img src="/anya-plaster/anya-avatar.webp" alt="Аня" className="w-9 h-9 rounded-full object-cover border border-zine-terracotta shrink-0" />
                          <div className="min-w-0">
                            <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
                              {myAnyaPlaster ? 'Твой пластырь от Ани' : 'Новое · Пластырь от Ани'}
                            </p>
                            <p className="font-serif font-bold italic text-sm2 text-zine-ink truncate">
                              {myAnyaPlaster
                                ? (myAnyaPlaster.hiddenByOwner ? 'Сейчас скрыт с фото' : myAnyaPlaster.plasterPhrase)
                                : 'Собери фразу, закладки и значок открытости'}
                            </p>
                          </div>
                        </div>
                        {myAnyaPlaster?.hasOpennessWing && <PhoenixWingIcon size={20} />}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {myAnyaPlaster ? (
                          <button
                            type="button"
                            onClick={() => {
                              telegramService.haptic('light');
                              setPlasterManageOpen(true);
                            }}
                            className="min-h-[42px] px-2.5 rounded-xl bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] cursor-pointer"
                          >
                            🩹 Мой пластырь
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              telegramService.haptic('light');
                              setAnyaInterviewOpen(true);
                            }}
                            className="col-span-2 min-h-[44px] px-3 rounded-xl bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] cursor-pointer"
                          >
                            Пройди 2-мин интервью с Аней{'\u00A0'}→
                          </button>
                        )}
                        {myAnyaPlaster && (
                          <button
                            type="button"
                            onClick={() => {
                              telegramService.haptic('light');
                              setAnyaInterviewOpen(true);
                            }}
                            className="min-h-[42px] px-2.5 rounded-xl bg-zine-card border border-zine-border text-zine-ink text-sm2 font-bold active:scale-[0.98] cursor-pointer"
                          >
                            ✨ Интервью
                          </button>
                        )}
                      </div>
                      {isAdmin && myAnyaPlaster && (
                        <button
                          type="button"
                          onClick={async () => {
                            telegramService.haptic('light');
                            await api.markPlasterWelcomeSeen(true).catch(() => {});
                            setPlasterWelcomeSeenAt(null);
                            setPlasterWelcomeDismissed(false);
                            handleNavigate('feed');
                          }}
                          className="w-full min-h-[36px] rounded-xl bg-zine-paper border border-dashed border-zine-border text-cap font-bold text-zine-inkMuted cursor-pointer"
                        >
                          🧪 Тест админа: показать Попап №1 снова
                        </button>
                      )}
                    </div>
                  ) : undefined}
                  onBack={() => {
                    setFocusQuestionnaire(false);
                    setFocusProfileSection(null);
                    setFocusNearby(false);
                    handleNavigate(lastMainTabRef.current || 'main');
                  }}
                />
              ) : (
                <ProfileLoading failed={meFailed} />
              ))}

            {currentScreen === 'games' && <GamesScreen initial={gameLaunch} onBack={() => setCurrentScreen('main')} onPhaseChange={setGamesPhase} />}

            {currentScreen === 'main' && (
              <MapScreen
                users={mapUsers}
                events={events}
                currentUser={currentUser}
                selectedUser={selectedUser}
                onSelectUser={(u) => setSelectedUser(u)}
                selectedGoal={selectedGoal}
                onSelectGoal={handleSelectGoal}
                onOpenProfile={() => handleNavigate('profile_edit')}
                onJoinEvent={handleJoinEvent}
                onUpdateLocation={handleUpdateLocation}
                myPrefs={{ preferredGender: currentUser.preferredGender, preferredAgeRange: currentUser.preferredAgeRange, openToSerious: currentUser.openToSerious }}
                peopleFilters={peopleFilters}
                onOpenProfilePreferences={openProfilePreferences}
                onChangePeopleFilters={setPeopleFilters}
                peopleTotal={mapTotal ?? peopleTotal}
                onSetShownLocation={async (c) => {
                  const r = await api.setShownLocation(c);
                  setCurrentUser(prev => ({ ...prev, shownCoordinates: r.shownCoordinates, locationManual: r.locationManual }));
                }}
                onSaveLiveStatus={handleSaveLiveStatusGlobal}
                updatePost={mapFree ? preview ?? ((update.post?.announcement.target !== 'contact' || contact.enabled) ? update.post : undefined) : undefined}
                onOpenUpdate={openUpdate}
                showLiveStatusAnnouncement={!plus.page && !preview && !contact.page && !contact.banner && isMeLoaded && currentUser.profileCompleted && currentUser.ageConfirmed &&
                  currentUser.legalVersion === LEGAL_VERSION && !invitePending && !inviteDeepLink &&
                  !sharedEvent && !matchPopupUser && !isActivityOpen && !isPollOpen && !isHomeTipOpen &&
                  !isDonateOpen && !isHostDonateOpen && !noticeSheet}
                onOpenNews={() => handleNavigate('news')}
                fewPeople={isMapUsersLoaded && !apiError && mapUsers.length < 3}
                places={places}
                mapMode={mapMode}
                onChangeMapMode={setMapMode}
                onOpenEvents={() => handleNavigate('events')}
                onOpenPeople={() => handleNavigate('feed')}
                onOpenGames={() => handleNavigate('games')}
                onOpenDirectChat={(peerId) => {
                  const numId = peerId ? Number(peerId) : 0;
                  const found = numId ? matches.find((m) => Number(m.telegramId || m.id) === numId) : undefined;
                  if (found) {
                    setDirectChatWith({ id: numId, name: found.firstName || 'Собеседник', avatarUrl: found.avatarUrl });
                  } else if (numId) {
                    setDirectChatWith({ id: numId, name: 'Чат' });
                  } else {
                    setCurrentScreen('feed');
                    setFeedOpenTab({ tab: 'matches', at: Date.now() });
                  }
                }}
                onOpenWaves={() => {
                  setCurrentScreen('feed');
                  setFeedOpenTab({ tab: 'likes', at: Date.now() });
                }}
                onOpenQuestionnaire={() => {
                  setFocusQuestionnaire(true);
                  handleNavigate('profile_edit');
                }}
                onOpenWishes={() => openWishSheet({ mine: true })}
                onOpenPlaces={() => handleNavigate('places')}
                onToggleSavePlace={toggleSavePlace}
                activityUnread={unseenActivity}
                onOpenActivity={openActivity}
                initialPlaceId={initialPlaceId}
                poll={poll}
                onOpenPoll={() => setIsPollOpen(true)}
                onCreateEventAtPlace={createEventAtPlace}
                cityStatus={cityStatus}
                belarusView={isBelarusMapView}
                onToggleBelarusView={handleToggleBelarusView}
                onOpenCityPicker={() => setIsGlobalCityPickerOpen(true)}
              />
            )}

            {currentScreen === 'feed' && (
              <FeedScreen
                photoOnly={currentUser.photoOnly}
                onPhotoOnlyChange={changePhotoOnly}
                photoOnlyBusy={savingPhotoOnly}
                photoOnlyReady={isMeLoaded}
                openTab={feedOpenTab}
                onPlayGame={gamesOpen ? openGames : undefined}
                users={peopleUsers}
                peopleLoading={!isPeopleUsersLoaded && !apiError}
                likedMe={likedMe}
                matches={matches}
                isTourist={currentUser.isTourist}
                myGoals={currentUser.goals}
                myPrefs={{ preferredGender: currentUser.preferredGender, preferredAgeRange: currentUser.preferredAgeRange, openToSerious: currentUser.openToSerious }}
                peopleScope={peopleScope}
                onScopeChange={next => {
                  if (JSON.stringify(next) === JSON.stringify(scopeRef.current)) {
                    if (next !== 'nearby') void fetchNearbyForSurface('people', { applyCities: true });
                    return;
                  }
                  scopeRef.current = next;
                  setPeopleScope(next);
                  try { localStorage.setItem(scopeKey, JSON.stringify(next)); } catch { /* только на сеанс */ }
                  setPeopleUsers([]);
                  setPeopleTotal(null);
                  setHasMorePeople(false);
                  setIsPeopleUsersLoaded(false);
                  void fetchNearbyForSurface('people', { applyCities: next !== 'nearby' });
                }}
                peopleFilters={peopleScope === 'nearby' ? peopleFilters : { ...peopleFilters, maxKm: 0 }}
                onOpenProfilePreferences={openProfilePreferences}
                onChangePeopleFilters={next => setPeopleFilters(peopleScope === 'nearby' ? next : { ...next, maxKm: peopleFilters.maxKm })}
                peopleTotal={peopleTotal}
                hasMorePeople={hasMorePeople}
                onLoadMorePeople={loadMorePeople}
                myUsername={currentUser.username}
                invitation={cityStatus ? {
                  status: cityStatus, userId: currentUser.telegramId, invited: currentUser.invitedCount || 0,
                  coffee: wishSummary.some(w => w.includesMe && w.kind === 'coffee'),
                  matched: matches.length > 0, empty: peopleTotal === 0,
                  complete: questionnaireComplete(currentUser.questionnaire),
                  onChangeCity: () => setIsGlobalCityPickerOpen(true)
                } : undefined}
                topSlot={!isFirstStepsHidden && firstSteps.some(s => !s.done)
                  ? <FirstStepsCard steps={firstSteps} onDismiss={hideFirstSteps} />
                  : undefined}
                selectedGoal={selectedGoal}
                onSelectGoal={handleSelectGoal}
                onSelectUser={setSelectedUser}
                anyaPlasterOpen={anyaPlasterOpen}
                myHasPlaster={Boolean(myAnyaPlaster && !myAnyaPlaster.hiddenByOwner)}
                onOpenPlaster={(u, tab) => {
                  if (u.anyaPlaster) setPlasterSheetTarget({ user: u, plaster: u.anyaPlaster, tab });
                }}
                onOpenWingInfo={() => setWingInfoOpen(true)}
                onStartPlasterInterview={() => setAnyaInterviewOpen(true)}
                onReact={handleReact}
                onUnmatch={handleUnmatch}
                onGoTogether={(u) => setGoTogetherWith(u)}
                onHello={(u) => setDirectChatWith({ id: u.telegramId, name: u.firstName, avatarUrl: u.avatarUrl })}
                onDuel={gamesOpen ? (u) => setDuelWith({ id: u.telegramId, name: u.firstName }) : undefined}
                directChats={directChatsSummary}
                onSkip={handleSkip}
                onDeclineWave={handleDeclineWave}
                onUnskip={handleUnskip}
                onOpenWishKind={(kind, sport) => setWishKind({ kind, sport })}
                wishSummary={wishSummary}
                viewer={currentUser}
                places={places}
                onCreateMeetup={(request) => {
                  setIsNewspaperMode(false);
                  setPendingCreate(request);
                  setCurrentScreen('events');
                }}
                onOpenWishPeople={(w) =>
                  setWishKind({
                    kind: w.kind,
                    sport: w.sport || undefined,
                    exact: { window: w.timeWindow, placeId: w.placeId, counter: wishCounter(w), includesMe: w.includesMe }
                  })
                }
                onOpenWish={(mine, wishId) => openWishSheet({ mine, wishId })}
                onWishesChanged={fetchWishes}
                personalMeetups={forYouItems}
                onOpenEvent={(ev) => setSharedEvent(ev)}
                onOpenMoreMeetups={() => {
                  fetchForYou();
                  setIsForYouOpen(true);
                }}
                wantNowSlot={
                  <WantNowButton
                    availableUntil={currentUser.availableUntil}
                    isVisible={currentUser.isProfileActive !== false && !plus.hidden}
                    onSet={handleSetAvailable}
                    onOpenProfile={() => handleNavigate('profile_edit')}
                    look="people"
                    availableNearbyCount={availableNearbyCount}
                    isFilteringAvailable={peopleFilters.availableOnly}
                    onToggleAvailableFilter={(next) => setPeopleFilters((prev) => ({ ...prev, availableOnly: next }))}
                  />
                }
              />
            )}

            {currentScreen === 'places' && (
              <PlacesScreen
                places={places}
                onToggleSave={toggleSavePlace}
                onCreateEvent={createEventAtPlace}
                events={events}
                onJoinEvent={handleJoinEvent}
                onBack={() => handleNavigate(lastMainTabRef.current || 'main')}
              />
            )}

            {currentScreen === 'news' && (
              <NewsScreen
                onOpenUpdate={openUpdate}
                contactEnabled={contact.enabled}
                news={news}
                isLoading={isNewsLoading}
                onOpenDonate={() => openSupport("news")}
                onBack={() => handleNavigate(lastMainTabRef.current || 'main')}
              />
            )}

            {currentScreen === 'events' && (
              isNewspaperMode && !pendingCreate && !pendingEdit && !pendingWish ? (
                <WarmNewspaperScreen
                  forYouItems={forYouItems}
                  allEvents={events}
                  currentUser={currentUser}
                  currentUserId={currentUser.telegramId}
                  totalWishes={totalWishes}
                  loading={forYouLoading}
                  error={forYouError}
                  questionnaire={currentUser.questionnaire}
                  onRetry={fetchForYou}
                  onOpenWish={(kind) => openWishSheet(kind ? { kind } : {})}
                  onSaveTaste={async (payload) => {
                    const saved = await api.saveSmartTaste(payload);
                    if (saved.questionnaire) {
                      setCurrentUser((prev) => ({ ...prev, questionnaire: saved.questionnaire }));
                    }
                    await fetchForYou();
                  }}
                  onOpenEvent={(ev) => {
                    setSharedEvent(ev);
                    setForYouItems((prev) => prev.map((x) => (String(x.event.id) === String(ev.id) ? { ...x, seen: true } : x)));
                  }}
                  onCreateFromDraft={(req) => {
                    setIsNewspaperMode(false);
                    setPendingCreate(req);
                  }}
                  onEventHidden={(id) => {
                    forYouActedRef.current.add(id);
                    setEvents((prev) => prev.filter((e) => String(e.id) !== id));
                  }}
                  onEventRestored={(id) => {
                    if (id) forYouActedRef.current.delete(id);
                    fetchEvents();
                  }}
                  myEventsCount={myUpcomingEventsCount}
                  meetupUnreadCount={meetupChatsSummary.totalUnread}
                  onOpenMyEvents={() => {
                    setIsNewspaperMode(false);
                    setOpenMineAt(Date.now());
                    setForYouItems((prev) => prev.map((x) => ({ ...x, seen: true })));
                  }}
                  onBrowseAll={() => {
                    setIsNewspaperMode(false);
                    setForYouItems((prev) => prev.map((x) => ({ ...x, seen: true })));
                  }}
                />
              ) : (
                <EventsScreen
                  onOpenWishMeetup={setSharedEvent}
                  events={events}
                  currentUser={currentUser}
                  currentUserId={currentUser.telegramId}
                  onCreateEvent={handleCreateEvent}
                  onUpdateEvent={handleUpdateEvent}
                  onDeleteEvent={handleDeleteEvent}
                  onJoin={handleJoinEvent}
                  onRefreshEvents={fetchEvents}
                  initialCreate={pendingCreate}
                  places={places}
                  myCoords={currentUser.coordinates}
                  myGender={currentUser.gender}
                  myHostedCount={currentUser.hostedCount}
                  initialWish={pendingWish}
                  onInitialWishUsed={() => setPendingWish(null)}
                  onInitialCreateUsed={() => setPendingCreate(null)}
                  initialEdit={pendingEdit}
                  onInitialEditUsed={() => setPendingEdit(null)}
                  openMineAt={openMineAt}
                  openLikedAt={openLikedAt}
                  belarusView={isBelarusMapView}
                  onOpenWishKind={(kind, iWant) => setWishKind({ kind, iWant })}
                  onOpenWishPeople={(w) =>
                    setWishKind({
                      kind: w.kind,
                      sport: w.sport || undefined,
                      exact: { window: w.timeWindow, placeId: w.placeId, counter: wishCounter(w), includesMe: w.includesMe }
                    })
                  }
                />
              )
            )}
          </React.Suspense>
          </div>
          </SerialTvProvider>
          </NavDrawerProvider>

          {/* На развороте «Тёплой газеты» скрываем и полосу подсказок, и нижний таббар (100% экрана под газету) */}
          {!(currentScreen === 'events' && isNewspaperMode && !pendingCreate && !pendingEdit && !pendingWish) && (
            <>
              {/* Над меню оставляем только полоску сериала (ежедневные подсказки NoticeBar убраны — теперь на Карте живёт Искра) */}
              {serialOn && isMainTab && serialResume && !serialResume.afterDonate ? (
                <SerialResumeStrip
                  ep={serialResume.ep}
                  onOpen={() => {
                    setSerialPlaying({ ep: serialResume.ep, source: serialResume.source, frame: serialResume.frame });
                    setSerialResume(null);
                  }}
                  onClose={() => setSerialResume(null)}
                />
              ) : stripOn ? (
                <SerialStrip serial={serial} onOpen={(ep) => setSerialPlaying({ ep, source: 'strip' })} />
              ) : null}

              {currentScreen !== 'games' && fiveBeacon.ctx.activeSearch && (
                <GlobalFiveSearchStrip
                  search={fiveBeacon.ctx.activeSearch}
                  startedAt={fiveBeacon.ctx.searchStartedAt}
                  onOpenGames={() => openGames({ fiveMenu: true })}
                  onCancel={() => fiveBeacon.ctx.cancelSearch()}
                />
              )}

              {isMainTab && (
                <TabBar
                  current={currentScreen as TabId}
                  onNavigate={handleNavigate}
                  badges={{
                    feed: likedMe.length + unreadChatsCount,
                    events: currentScreen === 'events' ? meetupChatsSummary.totalUnread + unseenHostJoins.length : newEventsCount + meetupChatsSummary.totalUnread + unseenHostJoins.length,
                    news: currentScreen === 'news' ? 0 : unreadNews,
                    games: currentScreen === 'games' ? 0 : fiveBeacon.waitingBadgeCount
                  }}
                  highlight={fiveBeacon.waitingBadgeCount > 0 ? 'games' : 'events'}
                  nudge={gamesNudge || fiveBeacon.waitingBadgeCount > 0 ? 'games' : undefined}
                  hidden={gamesOpen ? [] : ['games']}
                />
              )}
            </>
          )}

          <React.Suspense fallback={null}>
          {smartInvite && !sharedEvent && isTab && (
            <SmartInviteSheet
              items={smartInvite.items}
              status={smartInvite.status}
              onOpen={(event) => {
                telegramService.haptic('light');
                openSmartInviteEvent(event);
              }}
              onClose={closeSmartInvite}
              onRetry={() => void loadSmartInvite(smartInvite.id)}
              onBrowse={() => {
                closeSmartInvite();
                setIsNewspaperMode(false);
                handleNavigate('events');
              }}
            />
          )}

          {publishedEventFromBot && isTab && !matchPopupUser && (
            <GatherSuccess
              event={publishedEventFromBot}
              done={() => setPublishedEventFromBot(null)}
              open={() => {
                const ev = publishedEventFromBot;
                setPublishedEventFromBot(null);
                setSharedEvent(ev);
              }}
            />
          )}

          <MeetupDetailsSheet
            event={isTab && !matchPopupUser ? sharedEvent : null}
            onClose={() => {
              setSharedEvent(null);
              setSmartInviteEventId(null);
              setNoticeEventId(null);
              setSharedEventBuddy(false);
              setSharedEventAttendance(false);
              setSharedEventClaim(false);
            }}
            entryPoint={sharedEvent && noticeEventId === sharedEvent.id ? 'bottom_notice' : undefined}
            onJoinIntent={sharedEvent && smartInviteEventId === String(sharedEvent.id)
              ? () => api.markSmartInvite(String(sharedEvent.id), 'join_click')
              : undefined}
            openBuddy={sharedEventBuddy}
            openAttendance={sharedEventAttendance}
            openClaim={sharedEventClaim}
            onJoin={async (event, options) => {
              const updated = await handleJoinEvent(event, options ? {
                ...options,
                entryPoint: smartInviteEventId === String(event.id)
                  ? 'smart_gather_bot'
                  : noticeEventId === event.id ? 'bottom_notice' : undefined
              } : null);
              if (updated) setSharedEvent(updated);
            }}
          />

          {linkedMeetupChat && isTab && (
            <MeetupChatSheet
              eventId={linkedMeetupChat.eventId}
              kind={linkedMeetupChat.kind}
              askerId={linkedMeetupChat.askerId}
              onRead={markMeetupChatReadLocal}
              onClose={() => setLinkedMeetupChat(null)}
            />
          )}

          {isMeetupChatsOpen && isTab && (
            <MeetupChatsListSheet
              summary={meetupChatsSummary}
              onOpenChat={(eventId) => setLinkedMeetupChat({ eventId, kind: 'group' })}
              onOpenEvents={() => {
                setIsNewspaperMode(false);
                handleNavigate('events');
              }}
              onClose={() => setIsMeetupChatsOpen(false)}
            />
          )}

          {isDirectChatsOpen && isTab && (
            <DirectChatsListSheet
              contact={contact.enabled?{unread:!!contactUnread,open:openOfficialChat}:undefined}
              summary={directChatsSummary}
              matches={matches}
              onOpenChat={(peer) => setDirectChatWith(peer)}
              onOpenProfiles={() => {
                setFeedOpenTab({ tab: 'matches', at: Date.now() });
                handleNavigate('feed');
              }}
              onOpenFeed={() => {
                setFeedOpenTab({ tab: 'all', at: Date.now() });
                handleNavigate('feed');
              }}
              onClose={() => setIsDirectChatsOpen(false)}
            />
          )}

          {isHostJoinsOpen && isTab && (
            <HostJoinsSheet
              items={hostJoinItems}
              onOpenEvent={(eventId) => {
                const keys = unseenHostJoins.filter((x) => x.eventId === eventId).map((x) => x.key);
                if (keys.length) markHostJoinKeysSeen(keys);
                const found = events.find((e) => String(e.id) === eventId);
                if (found) setSharedEvent(found);
                else void api.getEventById(eventId).then((ev) => ev && setSharedEvent(ev)).catch(() => {});
              }}
              onOpenChat={(eventId) => {
                const keys = unseenHostJoins.filter((x) => x.eventId === eventId).map((x) => x.key);
                if (keys.length) markHostJoinKeysSeen(keys);
                setLinkedMeetupChat({ eventId, kind: 'group' });
              }}
              onClose={() => {
                markHostJoinKeysSeen(unseenHostJoins.map((x) => x.key));
                setIsHostJoinsOpen(false);
              }}
            />
          )}

          {goTogetherWith && (
            <GoTogetherSheet
              friend={goTogetherWith}
              source={goTogetherFromBot ? 'match' : 'people'}
              onClose={() => {
                setGoTogetherWith(null);
                setGoTogetherFromBot(false);
              }}
              onCreate={({ template, when, opt }) => {
                setPendingCreate({ ...(template ? { template } : {}), when, opt, source: 'buddy', buddy: { id: goTogetherWith.telegramId, name: goTogetherWith.firstName } });
                setGoTogetherWith(null);
                setGoTogetherFromBot(false);
                setCurrentScreen('events');
              }}
            />
          )}

          {directChatWith && (
            <DirectChatSheet
              key={directChatWith.id}
              peerId={directChatWith.id}
              peerName={directChatWith.name}
              peerAvatarUrl={directChatWith.avatarUrl}
              myAvatarUrl={currentUser.avatarUrl}
              onClose={() => setDirectChatWith(null)}
              onRead={(peerId) => {
                setDirectChatsSummary((prev) => {
                  const key = String(peerId);
                  const prevThread = prev.threads[key];
                  if (!prevThread || !prevThread.unreadCount) return prev;
                  return {
                    totalUnread: Math.max(0, prev.totalUnread - prevThread.unreadCount),
                    threads: {
                      ...prev.threads,
                      [key]: { ...prevThread, unreadCount: 0 }
                    }
                  };
                });
              }}
              onMessageSent={(peerId, text) => {
                setDirectChatsSummary((prev) => ({
                  ...prev,
                  threads: {
                    ...prev.threads,
                    [String(peerId)]: {
                      unreadCount: 0,
                      lastMessageAt: new Date().toISOString(),
                      lastMessagePreview: text.slice(0, 80),
                      lastMessageMine: true
                    }
                  }
                }));
              }}
              onGoTogether={(peerId) => {
                setDirectChatWith(null);
                goTogetherById(peerId);
              }}
              onDuel={
                gamesOpen
                  ? (peerId, name) => {
                      setDirectChatWith(null);
                      setDuelWith({ id: peerId, name });
                    }
                  : undefined
              }
              onBlockedOrReported={(peerId) => {
                setDirectChatWith(null);
                handleUserReported(peerId);
              }}
            />
          )}

          {/* Анкета рендерится после DirectChatSheet, чтобы открываться ПОВЕРХ чата и возвращать в него при закрытии */}
          {selectedUser && (isTab || currentScreen === 'games') && (
            <UserBottomSheet
              user={selectedUser}
              fromInbox={profileFromInbox}
              onOfficialMessage={contact.summary?.root && !contact.summary.preview ? async () => {
                try {
                  const to = await api.contact<ContactPerson>({action:'lookup', telegram:selectedUser.telegramId});
                  if (to.banned) return void contactToast.error('Аккаунт заблокирован');
                  openContact({desk:true, to});
                } catch {
                  contactToast.error('Не получилось открыть диалог. Попробуй ещё раз');
                }
              } : undefined}
              myGoals={currentUser.goals}
              onClose={() => setSelectedUser(null)}
              onOpenPlaster={anyaPlasterOpen ? (u, tab) => {
                if (u.anyaPlaster) setPlasterSheetTarget({ user: u, plaster: u.anyaPlaster, tab });
              } : undefined}
              onOpenWingInfo={anyaPlasterOpen ? () => setWingInfoOpen(true) : undefined}
              onReact={handleReact}
              onReported={handleUserReported}
              onGoTogether={(u) => {
                setSelectedUser(null);
                setDirectChatWith(null);
                setGoTogetherWith(u);
              }}
              onHello={(u) => {
                setSelectedUser(null);
                setDirectChatWith({ id: u.telegramId, name: u.firstName, avatarUrl: u.avatarUrl });
              }}
              onDuel={
                gamesOpen
                  ? (u) => {
                      setSelectedUser(null);
                      setDirectChatWith(null);
                      setDuelWith({ id: u.telegramId, name: u.firstName });
                    }
                  : undefined
              }
            />
          )}

          {contact.enabled && contact.page && (
            <React.Suspense fallback={null}>
              <ContactSheet
                previewAvatar={contact.summary?.preview && contact.summary.root ? currentUser.avatarUrl : undefined}
                previewPost={contact.summary?.root && !contact.summary.preview ? post => {
                  contact.close();
                  setIsActivityOpen(false);
                  setIsDirectChatsOpen(false);
                  setDirectChatWith(null);
                  setIsAccountOpen(false);
                  setMapModeState('all');
                  setIsBelarusMapView(false);
                  handleNavigate('main');
                  setPreviewPost({ ...post, finishPreview: () => setPreviewPost(undefined) });
                } : undefined}
                onSelfTest={() => {
                  contact.close();
                  setIsActivityOpen(false);
                  setIsDirectChatsOpen(false);
                  setDirectChatWith(null);
                  setIsAccountOpen(false);
                  handleNavigate('main');
                }}
                page={contact.page}
                summary={contact.summary}
                banned={currentScreen === 'banned'}
                show={contact.show}
                close={contact.close}
                refresh={contact.refresh}
              />
            </React.Suspense>
          )}
          {contact.banner&&<div role="status" className="fixed z-[99999] top-[calc(var(--tg-safe-area-inset-top,env(safe-area-inset-top))+var(--tg-content-safe-area-inset-top,0px)+12px)] left-1/2 -translate-x-1/2 w-[94%] max-w-[395px] rounded-2xl bg-zine-cardElevated border border-zine-terracotta/40 shadow-xl px-3 flex items-center">
            <button className="text-left flex-1 py-3 active:scale-[0.98] transition-transform" onClick={()=>openContact({id:contact.banner})}><b className="text-zine-terracotta">🧡 Чат с ГУЛЯЙ!</b><span className="block text-sm2">Новое личное сообщение · Открыть</span></button>
            <button className="w-11 h-11" aria-label="Скрыть уведомление" onClick={contact.dismiss}>✕</button></div>}
          <DirectChatToast
            toast={contact.banner?null:chatToast}
            onDismiss={() => setChatToast(null)}
            onOpen={(t) => {
              setChatToast(null);
              setDirectChatWith({ id: t.peerId, name: t.name, avatarUrl: t.avatarUrl });
            }}
          />

          <MeetupChatToast
            toast={contact.banner||chatToast ? null : meetupChatToast}
            onDismiss={() => setMeetupChatToast(null)}
            onOpen={(t) => {
              setMeetupChatToast(null);
              setLinkedMeetupChat({ eventId: t.eventId, kind: 'group' });
            }}
          />

          <HostJoinToast
            join={contact.banner || chatToast || meetupChatToast ? null : hostJoinToast}
            onDismiss={() => {
              if (hostJoinToast) markHostJoinKeysSeen([hostJoinToast.key]);
              setHostJoinToast(null);
            }}
            onOpen={(j) => {
              markHostJoinKeysSeen([j.key]);
              setHostJoinToast(null);
              const found = events.find((e) => String(e.id) === j.eventId);
              if (found) setSharedEvent(found);
              else void api.getEventById(j.eventId).then((ev) => ev && setSharedEvent(ev)).catch(() => {});
            }}
          />

          <FiveTopToasts
            foundMatch={currentScreen === 'games' ? null : fiveBeacon.ctx.foundMatch}
            beacon={currentScreen === 'games' ? null : fiveBeacon.beaconToast}
            suppressedByOtherToast={Boolean(chatToast || meetupChatToast || hostJoinToast)}
            onJoinFound={(matchId) => {
              fiveBeacon.ctx.reportFound(null);
              openGames({ id: matchId });
            }}
            onDismissFound={() => fiveBeacon.ctx.reportFound(null)}
            onPlayBeacon={() => {
              fiveBeacon.dismissBeaconToast();
              openGames({ search: true });
            }}
            onDismissBeacon={fiveBeacon.dismissBeaconToast}
          />

          {duelWith && (
            <DuelSheet
              friendId={duelWith.id}
              name={duelWith.name}
              onClose={() => setDuelWith(null)}
              onStarted={({ game, id }) => {
                setDuelWith(null);
                openGames(game === 'sea' ? { sea: { id } } : { id });
              }}
            />
          )}

          {/* Пока открыта анкета из списка — список спрятан, после закрытия анкеты вернётся */}
          {wishKind && !selectedUser && (
            <WishKindSheet
              kind={wishKind.kind}
              sport={wishKind.sport}
              exact={wishKind.exact}
              iWant={wishKind.iWant}
              // «Я тоже хочу» — только из пилюли в «Сходках»: там известно, есть ли у меня такое желание
              onWant={
                wishKind.iWant === undefined
                  ? undefined
                  : () => {
                      setWishKind(null);
                      openWishSheet({ kind: wishKind.kind });
                    }
              }
              onHello={(u) => handleReact(u, 'like')}
              onOpenAll={() => {
                setWishKind(null);
                openWishSheet();
              }}
              onClose={() => setWishKind(null)}
              onOpenUser={(u) => setSelectedUser(u)}
              onOpenEvent={(id) => {
                setWishKind(null);
                const ev = events.find((e) => String(e.id) === id);
                if (ev) setSharedEvent(ev);
                else void api.getEventById(id).then((loaded) => loaded && setSharedEvent(loaded)).catch(() => {});
              }}
              onBuild={(kind, groupId, invite) => {
                setWishKind(null);
                setPendingCreate({ template: kind, source: 'people', ...(groupId ? { wishGroupId: groupId } : {}), ...(invite.length ? { invite } : {}) });
                setCurrentScreen('events');
              }}
            />
          )}

          {wishMembersGroup && (
            <WishMembersSheet
              groupId={wishMembersGroup}
              onClose={() => setWishMembersGroup(null)}
              onOpenUser={(u) => {
                setWishMembersGroup(null);
                setCurrentScreen('feed');
                setSelectedUser(u);
              }}
              onOpenEvent={(id) => {
                setWishMembersGroup(null);
                const ev = events.find((e) => String(e.id) === id);
                if (ev) setSharedEvent(ev);
                else void api.getEventById(id).then((loaded) => loaded && setSharedEvent(loaded)).catch(() => {});
              }}
            />
          )}

          <AppSideDrawer
            open={isActivityOpen}
            onClose={() => setIsActivityOpen(false)}
            forYouUnseen={forYouUnseenCount}
            onOpenProfile={currentScreen === 'events' ? () => setIsAccountOpen(true) : undefined}
            likesCount={likedMe.length}
            directChatsCount={Object.keys(directChatsSummary.threads).length}
            unreadChatsCount={unreadChatsCount}
            latestDirectChatSubtitle={
              latestUnreadDirectChat
                ? `${latestDirectPeerName}: ${latestUnreadDirectChat[1].lastMessagePreview}`
                : undefined
            }
            unreadMeetupChatsCount={unreadMeetupChatsCount}
            meetupChatsCount={meetupChatThreads.length}
            latestMeetupChatSubtitle={
              latestUnreadMeetupChat
                ? `${latestUnreadMeetupChat.eventTitle} · ${latestUnreadMeetupChat.lastMessageSenderName}: ${latestUnreadMeetupChat.lastMessagePreview}`
                : undefined
            }
            hostJoinsUnseenCount={unseenHostJoins.length}
            latestHostJoinSubtitle={
              unseenHostJoins[0]
                ? `${unseenHostJoins[0].participantName}${unseenHostJoins[0].guests > 0 ? ` +${unseenHostJoins[0].guests}` : ''} · ${unseenHostJoins[0].eventTitle}`
                : undefined
            }
            unreadNewsCount={unreadNews}
            latestNews={news[0]?.text}
            myEventsCount={myUpcomingEventsCount}
            followingCount={followingCount}
            myWishesCount={wishSummary.filter((w) => w.includesMe).length}
            onOpenForYou={() => {
              fetchForYou();
              setIsNewspaperMode(true);
              handleNavigate('events');
            }}
            onOpenLikes={() => {
              setFeedOpenTab({ tab: 'likes', at: Date.now() });
              handleNavigate('feed');
            }}
            onOpenMatches={() => {
              setIsDirectChatsOpen(true);
            }}
            onOpenMeetupChats={() => setIsMeetupChatsOpen(true)}
            onOpenHostJoins={() => setIsHostJoinsOpen(true)}
            onOpenNews={() => handleNavigate('news')}
            onOpenMyEvents={() => {
              setIsNewspaperMode(false);
              setOpenMineAt(Date.now());
              handleNavigate('events');
            }}
            onOpenMyAuthors={() => setIsMyAuthorsOpen(true)}
            onOpenMyWishes={() => openWishSheet({ mine: true })}
            onOpenMonthHosts={() => setIsMonthHostsOpen(true)}
            discountsCount={PARTNERS.length}
            onOpenDiscounts={() => setIsDiscountsOpen(true)}
            onOpenPlaces={() => handleNavigate('places')}
            onOpenDonate={() => openSupport("menu")}
            cityName={currentUser.cityName}
            onOpenCityPicker={() => setIsGlobalCityPickerOpen(true)}
            contact={contact.enabled?{unread:!!contactUnread,isNew:update.contactNew,desk:!!contact.summary?.scopes.length,count:contact.summary?.count||0,open:openOfficialChat,queue:()=>openContact({desk:true,list:true})}:undefined}
            onOpenAdminEvents={isAdmin ? () => setIsAdminEventsOpen(true) : undefined}
          />

          {isAdmin && (
            <AdminAllEventsSheet
              open={isAdminEventsOpen}
              suspended={Boolean(sharedEvent)}
              onClose={() => setIsAdminEventsOpen(false)}
              onOpenEvent={(ev) => setSharedEvent(ev)}
            />
          )}

          {isGlobalCityPickerOpen && (
            <CityPickerSheet
              currentCityId={currentUser.cityId}
              currentCityName={currentUser.cityName}
              onSelect={handleQuickSwitchCity}
              onClose={() => setIsGlobalCityPickerOpen(false)}
            />
          )}

          {isAccountOpen && (
            <ProfileAccountSheet
              user={currentUser}
              hostedCount={myHostedPastCount}
              questionnaireDone={questionnaireComplete(currentUser.questionnaire)}
              cityStatus={cityStatus}
              anyaPlasterOpen={anyaPlasterOpen}
              myAnyaPlaster={myAnyaPlaster}
              onOpenPlasterManage={() => setPlasterManageOpen(true)}
              onOpenPlasterInterview={() => setAnyaInterviewOpen(true)}
              onClose={() => setIsAccountOpen(false)}
              onOpenCityPicker={() => setIsGlobalCityPickerOpen(true)}
              onOpenStatusEditor={() => setIsGlobalStatusEditorOpen(true)}
              onClearStatus={async () => { await handleSaveLiveStatusGlobal('', '', 0); }}
              onEditProfile={() => {
                setFocusQuestionnaire(false);
                setFocusProfileSection(null);
                setFocusNearby(false);
                handleNavigate('profile_edit');
              }}
              onEditQuestionnaire={() => {
                setFocusQuestionnaire(true);
                setFocusProfileSection('questionnaire');
                setFocusNearby(false);
                handleNavigate('profile_edit');
              }}
              onFillMissing={(section) => {
                setFocusQuestionnaire(section === 'questionnaire');
                setFocusProfileSection(section);
                setFocusNearby(false);
                handleNavigate('profile_edit');
              }}
              onOpenQuestionnaireVideo={() => setProfileInviteOpen(true)}
              onToggleVisibility={handleToggleProfileVisibility}
              onAddToHome={() => setIsHomeTipOpen(true)}
              onOpenHelp={() => setIsGlobalHelpOpen(true)}
              onDeleteAccount={handleDeleteAccount}
            />
          )}

          {isGlobalHelpOpen && (
            <HelpSheet
              cityStatus={cityStatus}
              onClose={() => setIsGlobalHelpOpen(false)}
            />
          )}

          {isGlobalStatusEditorOpen && (
            <LiveStatusEditor
              status={currentUser.liveStatus}
              visible={currentUser.isProfileActive !== false}
              mapHidden={currentUser.mapHidden}
              onClose={() => setIsGlobalStatusEditorOpen(false)}
              onSave={handleSaveLiveStatusGlobal}
              events={events}
              onOpenMeetup={setSharedEvent}
            />
          )}

          {isMyAuthorsOpen && (
            <FollowedHostsSheet
              events={events}
              onClose={() => setIsMyAuthorsOpen(false)}
              onOpenEvent={(ev) => setSharedEvent(ev)}
              onBrowseEvents={() => handleNavigate('events')}
              onChangedCount={setFollowingCount}
            />
          )}

          {isDiscountsOpen && (
            <PartnerDiscountsSheet
              onClose={() => setIsDiscountsOpen(false)}
            />
          )}

          {pollPartner && (
            <PartnerSheet
              partner={pollPartner}
              onClose={() => setPollPartner(null)}
            />
          )}

          {isMonthHostsOpen && (
            <HostsSheet
              nextEventOf={(hostId) =>
                events
                  .filter((e) => Number(e.creator?.telegramId) === Number(hostId) && new Date(e.dateTime).getTime() > Date.now())
                  .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())[0]
              }
              onOpenEvent={(ev) => setSharedEvent(ev)}
              onClose={() => setIsMonthHostsOpen(false)}
            />
          )}

          {isForYouOpen && (
            <ForYouSheet
              items={forYouItems}
              loading={forYouLoading}
              onItemsChange={setForYouItems}
              onClose={() => {
                setIsForYouOpen(false);
                setForYouItems((prev) => prev.map((x) => ({ ...x, seen: true })));
              }}
              onOpenEvent={(ev) => setSharedEvent(ev)}
              onOpenLikedEvents={() => {
                setOpenLikedAt(Date.now());
                handleNavigate('events');
              }}
              onEventHidden={(id) => {
                forYouActedRef.current.add(id);
                setEvents((prev) => prev.filter((e) => String(e.id) !== id));
              }}
              onEventRestored={(id) => {
                if (id) forYouActedRef.current.delete(id);
                fetchEvents();
              }}
              onBrowseAll={() => {
                setIsNewspaperMode(false);
                handleNavigate('events');
              }}
            />
          )}

          {noticeSheet === 'all' && (
            <BottomSheet title={NOTICE_TEXTS.helpTitle} onClose={() => setNoticeSheet(null)}>
              <NoticeHelpList notices={notices} onClose={() => setNoticeSheet(null)} />
            </BottomSheet>
          )}

          {noticeSheet === 'username' && (
            <BottomSheet title={NOTICE_TEXTS.usernameTitle} onClose={() => setNoticeSheet(null)}>
              <p className="text-body text-zine-ink">{NOTICE_TEXTS.usernameText}</p>
              <p className="mt-3 p-3 rounded-zine-sm bg-zine-card text-body text-zine-ink">{USERNAME_TEXTS.how}</p>
              <button onClick={() => setNoticeSheet(null)} className="mt-4 w-full h-12 rounded-zine-sm bg-zine-card text-body font-semibold text-zine-ink cursor-pointer">
                {NOTICE_TEXTS.usernameDone}
              </button>
            </BottomSheet>
          )}

          {noticeSheet === 'safety' && (
            <BottomSheet title={NOTICE_TEXTS.safetyTitle} onClose={() => setNoticeSheet(null)}>
              <p className="text-body text-zine-ink">{NOTICE_TEXTS.safetyText}</p>
              <button onClick={() => setNoticeSheet(null)} className="mt-4 w-full h-12 rounded-zine-sm bg-zine-card text-body font-semibold text-zine-ink cursor-pointer">
                {NOTICE_TEXTS.safetyDone}
              </button>
            </BottomSheet>
          )}

          {noticeSheet === 'buddy' && (
            <BottomSheet title={buddyTip.title} onClose={() => setNoticeSheet(null)}>
              <p className="text-body text-zine-ink">{buddyTip.text}</p>
              <button
                onClick={() => {
                  setNoticeSheet(null);
                  setSelectedUser(null);
                  setCurrentScreen('feed');
                  setFeedOpenTab({ tab: 'matches', at: Date.now() });
                }}
                className="mt-4 w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer active:scale-[0.99] transition-transform"
              >
                {NOTICE_TEXTS.buddyGo}
              </button>
            </BottomSheet>
          )}

          {noticeSheet === 'pin' && (
            <BottomSheet title={NOTICE_TEXTS.pinTitle} onClose={() => setNoticeSheet(null)}>
              <ul className="space-y-2">
                {NOTICE_TEXTS.pinSteps.map((step) => (
                  <li key={step} className="p-3 rounded-zine-sm bg-zine-card text-body text-zine-ink">
                    {step}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => {
                  telegramService.haptic('selection');
                  telegramService.openBotChat();
                }}
                className="mt-4 w-full h-14 rounded-zine-sm bg-zine-terracotta text-white text-lead font-bold cursor-pointer active:scale-[0.99] transition-transform"
              >
                {NOTICE_TEXTS.pinOpen}
              </button>
              <button
                onClick={() => {
                  setNoticeSheet(null);
                  markPinDone();
                }}
                className="mt-2 w-full h-12 rounded-zine-sm bg-zine-card text-body font-semibold text-zine-ink cursor-pointer"
              >
                {NOTICE_TEXTS.pinDone}
              </button>
            </BottomSheet>
          )}

          {/* Не поверх других окон: дождётся, пока их закроют */}
          {!plus.page && !contact.page && isHostDonateOpen && isTab && currentUser.ageConfirmed && currentUser.legalVersion === LEGAL_VERSION && !isHomeTipOpen && !isDonateOpen && !sharedEvent && !matchPopupUser && !selectedUser && (
            <HostDonateSheet onClose={() => setIsHostDonateOpen(false)} />
          )}

          {!plus.page && !contact.page && isHomeTipOpen && isTab && currentUser.ageConfirmed && !sharedEvent && !matchPopupUser && !selectedUser && <AddToHomeSheet onClose={closeHomeTip} />}

          {/* Зарегистрировались до документов (или редакция обновилась) — принять Соглашение и Политику */}
          {isMeLoaded && currentUser.hasAgreedToRules && currentUser.legalVersion !== LEGAL_VERSION && currentScreen !== 'onboarding' && currentScreen !== 'deleted' && currentScreen !== 'banned' && (
            <LegalUpdateOverlay
              onAccept={async (choices) => {
                await api.acceptLegal(LEGAL_VERSION, choices);
                setCurrentUser((prev) => ({ ...prev, legalVersion: LEGAL_VERSION }));
              }}
              onDecline={handleDeleteAccount}
            />
          )}

          {/* Перед первым 👋: пол (можно «не указывать») */}
          {waveGate?.step === 'gender' && (
            <GenderPrompt
              myAge={Number(currentUser.age) || 25}
              onSave={async (gender) => {
                await api.updateProfile({ gender, genderConfirmed: true });
              }}
              onSavePrefs={async () => {}}
              onChosen={(gender) => {
                api.waveGateEvent('gender_done');
                setCurrentUser((prev) => ({ ...prev, gender, genderConfirmed: true }));
                finishWaveGate();
              }}
              onClose={leaveWaveGate}
            />
          )}

          {/* Возраст остался по умолчанию: один раз спрашиваем */}
          {isMeLoaded && isTab && currentScreen !== 'profile_edit' && !currentUser.ageConfirmed && !isAgePromptDismissed && !sharedEvent && !matchPopupUser && !isPollOpen && (
            <AgePrompt
              onSave={async (age) => {
                await api.updateProfile({ age, ageConfirmed: true });
                setCurrentUser((prev) => ({ ...prev, age: String(age), ageConfirmed: true }));
              }}
              onClose={() => setIsAgePromptDismissed(true)}
            />
          )}

          {launchNotice && (
            <BottomSheet title={launchNotice.title} onClose={() => setLaunchNotice(null)}>
              <p className="text-body text-zine-inkMuted">{launchNotice.text}</p>
              <button
                onClick={() => {
                  const tab = launchNotice.tab;
                  setLaunchNotice(null);
                  handleNavigate(tab);
                }}
                className="mt-5 w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer"
              >
                {launchNotice.tab === 'feed' ? 'Посмотреть людей' : 'Посмотреть сходки'}
              </button>
            </BottomSheet>
          )}

          {isPollOpen && isTab && poll && (
            <PollSheet
              poll={poll}
              onClose={() => setIsPollOpen(false)}
              onVoted={setPoll}
              onOpenPartner={(partner) => {
                setIsPollOpen(false);
                setPollPartner(partner);
              }}
              onAction={(tab) => {
                setIsPollOpen(false);
                if (POLL_TABS.includes(tab as TabId)) handleNavigate(tab as TabId);
              }}
              onDonate={() => {
                setIsPollOpen(false);
                openSupport("poll");
              }}
            />
          )}

          {donationFeedbackSource && (
            <DonationFeedbackSheet source={donationFeedbackSource} onClose={() => setDonationFeedbackSource(undefined)} />
          )}

          {isDonateOpen && (
            <DonateSheet
              source={donationSource}
              already={alreadySupporting}
              onClose={() => {
                setIsDonateOpen(false);
                // Открыли донат из серии — досматриваем с того же места
                if (serialResume?.afterDonate) {
                  setSerialPlaying({ ep: serialResume.ep, source: serialResume.source, frame: serialResume.frame });
                  setSerialResume(null);
                }
              }}
              onOpenNews={() => {
                setSerialResume(null);
                setIsDonateOpen(false);
                handleNavigate('news');
              }}
            />
          )}

          {shareData && (
            <ShareSheet key={shareData.cityId || shareData.postId}
              data={shareData}
              cityStatus={cityStatus}
              userGoals={currentUser.goals}
              onClose={() => setShareData(null)}
            />
          )}

          {profileInviteOpen && (
            <ProfileInviteBanner onSeen={markProfileInviteSeen} onClose={() => { setInviteDismissed(true); setProfileInviteOpen(false); }} onContinue={() => { setInviteDismissed(true); setProfileInviteOpen(false); setFocusQuestionnaire(true); setCurrentScreen('profile_edit'); }} />
          )}

          {!plus.page && !contact.page && anyaPlasterOpen && myAnyaPlaster && !myAnyaPlaster.hiddenByOwner && !plasterWelcomeSeenAt && !plasterWelcomeDismissed && isTab && !inviteDeepLink && !selectedUser && !plasterManageOpen && !anyaInterviewOpen && !matchPopupUser && !directChatWith && (
            <PlasterWelcomeSheet
              avatarUrl={currentUser.avatarUrl}
              plaster={myAnyaPlaster}
              onInspectOwn={() => {
                setPlasterWelcomeDismissed(true);
                setPlasterWelcomeSeenAt(new Date().toISOString());
                void api.markPlasterWelcomeSeen(false).catch(() => {});
                setPlasterManageOpen(true);
              }}
              onLater={() => {
                setPlasterWelcomeDismissed(true);
                setPlasterWelcomeSeenAt(new Date().toISOString());
                void api.markPlasterWelcomeSeen(false).catch(() => {});
              }}
              onRemovePlaster={async () => {
                const res = await api.updateMyPlaster({ hiddenByOwner: true }).catch(() => null);
                if (res?.anyaPlaster) setMyAnyaPlaster(res.anyaPlaster);
                setPlasterWelcomeDismissed(true);
                setPlasterWelcomeSeenAt(new Date().toISOString());
                void api.markPlasterWelcomeSeen(false).catch(() => {});
              }}
            />
          )}

          {anyaPlasterOpen && plasterSheetTarget && (
            <AnyaPlasterSheet
              user={plasterSheetTarget.user}
              plaster={plasterSheetTarget.plaster}
              initialTab={plasterSheetTarget.tab}
              isOwnPreview={plasterSheetTarget.isOwn}
              onClose={() => setPlasterSheetTarget(null)}
              onWave={plasterSheetTarget.isOwn ? undefined : () => {
                const target = plasterSheetTarget.user;
                if (target.isMatch) {
                  setDirectChatWith({ id: target.telegramId, name: target.firstName, avatarUrl: target.avatarUrl });
                } else {
                  void handleReact(target, 'like');
                }
              }}
              onOpenWingInfo={() => setWingInfoOpen(true)}
            />
          )}

          {anyaPlasterOpen && wingInfoOpen && (
            <OpennessWingSheet
              hasOwnWing={Boolean(myAnyaPlaster?.hasOpennessWing)}
              onStartInterview={() => setAnyaInterviewOpen(true)}
              onClose={() => setWingInfoOpen(false)}
            />
          )}

          {anyaPlasterOpen && plasterManageOpen && myAnyaPlaster && (
            <PlasterManageSheet
              me={{
                id: String(currentUser.telegramId),
                telegramId: currentUser.telegramId,
                firstName: currentUser.name,
                avatarUrl: currentUser.avatarUrl,
                bio: currentUser.bio,
                goal: currentUser.goal,
                goals: currentUser.goals,
                age: Number(currentUser.age) || 25,
                gender: currentUser.gender,
                preferredGender: currentUser.preferredGender,
                preferredAgeRange: currentUser.preferredAgeRange,
                coordinates: currentUser.coordinates
              }}
              plaster={myAnyaPlaster}
              onUpdated={(next) => setMyAnyaPlaster(next)}
              onPreviewCard={(tab) => {
                setPlasterSheetTarget({
                  user: {
                    id: String(currentUser.telegramId),
                    telegramId: currentUser.telegramId,
                    firstName: currentUser.name,
                    avatarUrl: currentUser.avatarUrl,
                    bio: currentUser.bio,
                    goal: currentUser.goal,
                    goals: currentUser.goals,
                    age: Number(currentUser.age) || 25,
                    gender: currentUser.gender,
                    preferredGender: currentUser.preferredGender,
                    preferredAgeRange: currentUser.preferredAgeRange,
                    coordinates: currentUser.coordinates
                  },
                  plaster: myAnyaPlaster,
                  tab,
                  isOwn: true
                });
              }}
              onStartInterview={() => setAnyaInterviewOpen(true)}
              onClose={() => setPlasterManageOpen(false)}
            />
          )}

          {anyaPlasterOpen && anyaInterviewOpen && (
            <AnyaInterviewSheet
              gender={currentUser.gender}
              initialOpenToSerious={currentUser.openToSerious}
              initialOpenToCasual={currentUser.openToCasual}
              onCompleted={({ anyaPlaster, openToSerious, openToCasual }) => {
                setMyAnyaPlaster(anyaPlaster);
                setPlasterWelcomeSeenAt(new Date().toISOString());
                setCurrentUser((prev) => ({
                  ...prev,
                  ...(typeof openToSerious === 'boolean' ? { openToSerious } : {}),
                  ...(typeof openToCasual === 'boolean' ? { openToCasual } : {})
                }));
              }}
              onClose={() => setAnyaInterviewOpen(false)}
            />
          )}

          {matchPopupUser && (
            <MatchModal
              user={matchPopupUser}
              myAvatarUrl={currentUser.avatarUrl}
              onHello={() => setDirectChatWith({ id: matchPopupUser.telegramId, name: matchPopupUser.firstName, avatarUrl: matchPopupUser.avatarUrl })}
              coin={matchCoin}
              onClose={() => {
                setMatchPopupUser(null);
                playSerialJoy(); // взаимное «Пообщаться» — момент радости
              }}
            />
          )}

          {serialOn && <SerialDefs />}
          {serialOn && !introSeen && isTab && !serialPlaying && isReleased(EPISODES[0]) && (
            <SerialIntro
              onClose={closeIntro}
              onWatch={() => {
                closeIntro();
                setSerialPlaying({ ep: EPISODES[0], source: 'intro' });
              }}
            />
          )}
          {serialOn && serialSheetOpen && (
            <SerialSheet
              serial={serial}
              unreadNews={unreadNews}
              onOpen={(ep) => {
                setSerialSheetOpen(false);
                setSerialPlaying({ ep, source: 'shelf' });
              }}
              onOpenNews={() => {
                setSerialSheetOpen(false);
                handleNavigate('news');
              }}
              onClose={() => setSerialSheetOpen(false)}
            />
          )}

          {serialOn && serialPlaying && (
            <SerialPlayer
              ep={serialPlaying.ep}
              source={serialPlaying.source}
              startFrame={serialPlaying.frame}
              serial={serial}
              onClose={() => setSerialPlaying(null)}
              onOpen={(ep, source) => setSerialPlaying({ ep, source })}
              onTry={(to, nextFrame) => {
                setSerialResume({ ep: serialPlaying.ep, source: serialPlaying.source, frame: nextFrame, afterDonate: to === 'donate' });
                if (to === 'events') handleNavigate('events');
                else if (to === 'donate') setIsDonateOpen(true);
                else {
                  if (to === 'matches') setFeedOpenTab({ tab: 'matches', at: Date.now() });
                  handleNavigate('feed');
                }
              }}
            />
          )}
          </React.Suspense>
        </div>
      </div>
    </YMaps>
    </AdminContext.Provider>
    </GoTogetherContext.Provider>
    </FiveSearchContext.Provider>
    </OpenChatContext.Provider>
    </OpenUserContext.Provider>
    {plus.page && <React.Suspense fallback={<div className="fixed inset-0 z-[9999] p-5 bg-zine-paper">
      <div className="h-40 bg-zine-card rounded-zine animate-pulse" />
      <button className="min-h-12" onClick={plus.close}>Назад</button></div>}>
      <PlusHub
        user={{ ...currentUser, id: String(currentUser.telegramId), firstName: currentUser.name,
          age: Number(currentUser.age), anyaPlaster: myAnyaPlaster && !myAnyaPlaster.hiddenByOwner ? myAnyaPlaster : undefined }}
        viewingProfile={!!selectedUser || !!matchPopupUser || !!directChatWith || !!waveGate}
        onProfile={profile => { setSelectedUser(profile); fromPlus.current = plus.preview ? null : profile.telegramId; }}
        onWant={(kind, sport) => { plus.close(); openWishSheet({ kind, sport }); }}
        onQuestionnaire={() => { plus.close(); setFocusQuestionnaire(true); setCurrentScreen('profile_edit'); }}
        onMeetups={() => { plus.close(); setIsNewspaperMode(false); handleNavigate('events'); }}
      />
    </React.Suspense>}
    </PlusContext.Provider>
  );
};

export default App;

// Пока анкета грузится с сервера (он может просыпаться до минуты)
const ProfileLoading: React.FC<{ failed?: boolean }> = ({ failed }) =>
  failed ? (
    <div className="h-full flex flex-col items-center justify-center gap-3 px-8 text-center text-zine-inkMuted">
      <p className="text-lead font-bold text-zine-ink">Не получилось загрузить анкету</p>
      <p className="text-body">Сервер не ответил. Твои данные на месте, просто попробуй ещё раз.</p>
      <button onClick={() => window.location.reload()} className="mt-2 h-12 px-6 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer">
        Попробовать ещё раз
      </button>
    </div>
  ) : (
    <div className="h-full flex flex-col items-center justify-center gap-3 text-zine-inkMuted">
      <span className="w-8 h-8 rounded-full border-[3px] border-zine-border border-t-zine-terracotta animate-spin" />
      <p className="text-body">Загружаем анкету…</p>
    </div>
  );

import { UpdateCard, useMapCard } from '../announcements/Update';
import type { ComponentProps } from 'react';
import { CityRanking } from '../components/common/CityRanking';
import { MapFiltersBar, MapNotificationsButton, MapStatusButton } from '../components/map/MapControls';
import { NavDrawerSlot } from '../components/common/AppNavOverlays';
import { SerialTvSlot } from '../serial/SerialBits';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { thumb, NO_PHOTO } from '../utils/thumb';
import { api } from '../services/api';
import { Pencil, Eye, EyeOff, Loader2, X, MapPin, Map as MapIcon, List, Forward } from 'lucide-react';
import { ActivityGoal, CityStatus, UserProfile, LiveStatus, AppEvent, JoinOptions, placesForKids, EventWhen, EVENT_WHEN, matchesWhen, isAvailableNow, GoalFilter, matchesGoalFilter, PlaceItem, PlaceMood, PollData } from '../types';
import { CityIgniteCard } from '../components/common/CityIgniteCard';
import { MoodChips, MoodPicker, MoodFilter } from '../components/places/MoodPicker';
import { PlaceSheet } from '../components/places/PlaceSheet';
import { PlaceTypeFilter } from '../components/places/PlaceTypeFilter';
import { telegramService } from '../services/telegram';
import { useMapPhotos } from '../components/map/useMapPhotos';
import { usePlus } from '../plus/context';
import { ui } from '../i18n/translate';
import { MinskMap } from '../components/map/MinskMap';
import { LiveStatusAnnouncement } from '../components/map/LiveStatusAnnouncement';
import { BottomSheet } from '../components/ui/BottomSheet';
import { GoalChips } from '../components/ui/GoalChips';
import { PeopleFiltersSheet, PeopleFilters, MyPrefs, applyPeopleFilters, countActiveFilters } from '../components/people/PeopleFilters';
import { MeetupDetailsSheet } from '../components/common/MeetupDetailsSheet';
import { DonateSheet } from '../components/common/DonateSheet';
import { pollLeaderText } from '../components/common/PollSheet';
import { POLL_TEXTS } from '../texts/poll';
import { LiveStatusEditor, LiveStatusText, useLiveStatus, useLiveStatusExpiry } from '../components/common/LiveStatus';
import { MapEventsList } from '../components/map/MapEventsList';
import { IskraCompanion } from '../components/map/IskraCompanion';
import type { IskraAction } from '../services/api';
import { MAP_EVENTS_TEXTS } from '../texts/meetups';

export interface MapScreenProps {
  users: UserProfile[];
  events: AppEvent[];
  currentUser?: {
    telegramId?: number;
    name?: string;
    username?: string;
    avatarUrl?: string;
    photoOnly?: boolean;
    goal?: ActivityGoal;
    area?: string;
    cityId?: string;
    cityName?: string;
    coordinates?: [number, number];
    bio?: string;
    age?: string | number;
    isProfileActive?: boolean;
    mapHidden?: boolean;
    liveStatus?: LiveStatus | null;
    shownCoordinates?: [number, number] | null;
    locationManual?: boolean;
  } | null;
  selectedUser: UserProfile | null;
  onSelectUser: (user: UserProfile | null) => void;
  selectedGoal: GoalFilter;
  onSelectGoal: (goal: GoalFilter) => void;
  onOpenProfile: () => void;
  onJoinEvent: (event: AppEvent, options: JoinOptions | null) => Promise<AppEvent | null>;
  onUpdateLocation?: (coords: [number, number]) => void;
  onSetShownLocation?: (coords: [number, number] | null) => Promise<void>; // своя метка; null — случайное смещение
  myPrefs?: MyPrefs; // «С кем комфортно» и «Возраст компании» из анкеты
  peopleFilters: PeopleFilters; // общие с «Людьми», живут в App и уходят на сервер
  onOpenProfilePreferences: () => void;
  onChangePeopleFilters: (f: PeopleFilters) => void;
  peopleTotal?: number | null; // сколько подходит под фильтры на сервере
  onSaveLiveStatus: (want: string, offer: string, hours: number, alsoWantNow?: boolean) => Promise<{ pendingReview?: true }>;
  updatePost?: ComponentProps<typeof UpdateCard>['post'];
  onOpenUpdate: ComponentProps<typeof UpdateCard>['open'];
  showLiveStatusAnnouncement?: boolean;
  onOpenNews: () => void;
  activityUnread: number;
  onOpenActivity: () => void;
  fewPeople?: boolean; // рядом меньше 3 человек — предлагаем позвать друзей
  places: PlaceItem[];
  mapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  onOpenEvents: () => void;
  onOpenPeople: () => void;
  onOpenGames?: () => void;
  onOpenDirectChat?: (peerId?: string) => void;
  onOpenWaves?: () => void;
  onOpenQuestionnaire?: () => void;
  onOpenWishes?: () => void;
  onOpenPlaces?: () => void;
  onCreateEventAtPlace: (place: PlaceItem) => void;
  onToggleSavePlace: (place: PlaceItem) => Promise<PlaceItem>;
  initialPlaceId?: string | null;
  poll?: PollData | null;               // опрос автора: пока не проголосовал, подпись в шапке зовёт голосовать
  onOpenPoll?: () => void;
  cityStatus?: CityStatus | null;
  belarusView?: boolean;
  onToggleBelarusView?: () => void;
  onOpenCityPicker?: () => void;
}

export type MapMode = 'all' | 'people' | 'events' | 'places';

export const formatEventDate = (isoString: string) => {
  try {
    const d = new Date(isoString);
    const day = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
    const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    return `${day}, ${time}`;
  } catch {
    return isoString;
  }
};

// Пустые списки — одни и те же, чтобы карта не пересобирала метки
const NO_USERS: UserProfile[] = [];
const NO_EVENTS: AppEvent[] = [];
const NO_PLACES: PlaceItem[] = [];

export const MapScreen: React.FC<MapScreenProps> = ({
  users: rawUsers,
  onOpenPeople,
  events,
  currentUser,
  selectedUser,
  onSelectUser,
  selectedGoal,
  onSelectGoal,
  onOpenProfile,
  onJoinEvent,
  onUpdateLocation,
  onSetShownLocation,
  myPrefs = {},
  peopleFilters,
  onOpenProfilePreferences,
  onChangePeopleFilters: setPeopleFilters,
  peopleTotal,
  onSaveLiveStatus,
  updatePost, onOpenUpdate,
  showLiveStatusAnnouncement,
  onOpenNews,
  activityUnread,
  onOpenActivity,
  fewPeople = false,
  places,
  mapMode,
  onChangeMapMode,
  onCreateEventAtPlace,
  initialPlaceId,
  poll,
  onOpenPoll,
  onOpenEvents,
  onOpenGames,
  onOpenDirectChat,
  onOpenWaves,
  onOpenQuestionnaire,
  onOpenWishes,
  onOpenPlaces,
  onToggleSavePlace,
  cityStatus,
  belarusView = false,
  onToggleBelarusView,
  onOpenCityPicker,
}) => {
  // Сходки на карте: только предстоящие (как в ленте «Сходки» — начавшиеся больше получаса назад не показываем) и фильтр по времени
  const [rankingOpen, showRanking] = useState(false);
  const [eventWhen, setEventWhen] = useState<EventWhen>('all');
  const [onlyThreadsOnMap, setOnlyThreadsOnMap] = useState(false);
  // Списки — через useMemo: карта перерисовывает метки, только когда массив новый
  const upcomingEvents = useMemo(() => events.filter((e) => new Date(e.dateTime).getTime() > Date.now() - 30 * 60 * 1000), [events]);
  const hasThreadsOnMap = useMemo(() => upcomingEvents.some((e) => Boolean(e.external)), [upcomingEvents]);
  const filteredEvents = useMemo(
    () => upcomingEvents.filter((e) => matchesWhen(e.dateTime, eventWhen) && (!onlyThreadsOnMap || Boolean(e.external))),
    [upcomingEvents, eventWhen, onlyThreadsOnMap]
  );
  // Сходки кружками на карте или списком — что человек выбрал в прошлый раз
  const [eventsView, setEventsView] = useState<'map' | 'list'>(() => {
    try {
      return localStorage.getItem('yesminsk_map_events_view') === 'list' ? 'list' : 'map';
    } catch {
      return 'map';
    }
  });
  const changeEventsView = (view: 'map' | 'list') => {
    telegramService.haptic('light');
    setEventsView(view);
    try {
      localStorage.setItem('yesminsk_map_events_view', view);
    } catch {
      // не запомним — в следующий раз снова карта
    }
  };
  const isEventsList = mapMode === 'events' && eventsView === 'list';
  const noEventsCard = (
    <div className="p-4 rounded-zine bg-zine-cardElevated shadow-zine-float">
      <p className="text-body font-bold text-zine-ink">{upcomingEvents.length === 0 ? 'Сходок пока нет' : 'На это время сходок нет'}</p>
      <p className="mt-1 text-sm2 text-zine-inkMuted">Собери свою, это займёт минуту, а люди рядом увидят её на карте.</p>
      <button onClick={onOpenEvents} className="mt-3 w-full h-11 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer">
        Создать сходку
      </button>
    </div>
  );
  // Места по вайбу
  const [mood, setMood] = useState<MoodFilter>('all');
  const [placeType, setPlaceType] = useState<string | null>(null);
  const [isMoodPickerOpen, setIsMoodPickerOpen] = useState(true);
  const [selectedPlace, setSelectedPlace] = useState<PlaceItem | null>(null);
  const isPlaces = mapMode === 'places';
  // Подсказки и списки — под шапкой и строкой фильтров вкладки
  const overlayTop = 'top-[184px]';
  const filteredPlaces = useMemo(
    () =>
      (mood === 'all'
        ? places
        : mood === 'saved'
        ? places.filter((p) => p.isSaved)
        : mood === 'kids'
        ? placesForKids(places)
        : places.filter((p) => p.moods.includes(mood))
      ).filter((p) => !placeType || p.category === placeType),
    [places, mood, placeType]
  );
  const kidsCount = places.filter((p) => p.kidsLevel).length;
  const savedCount = places.filter((p) => p.isSaved).length;
  const moodCounts = places.reduce<Partial<Record<PlaceMood, number>>>((acc, p) => {
    p.moods.forEach((m) => (acc[m] = (acc[m] || 0) + 1));
    return acc;
  }, {});

  // Открыли приложение по ссылке на место
  useEffect(() => {
    if (!initialPlaceId) return;
    const found = places.find((p) => p.id === initialPlaceId);
    if (found) {
      setIsMoodPickerOpen(false);
      setSelectedPlace(found);
    }
  }, [initialPlaceId, places]);
  const [isFewHintClosed, setIsFewHintClosed] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<AppEvent | null>(null);
  const [isMySheetOpen, setIsMySheetOpen] = useState(false);
  const [isStatusEditorOpen, setIsStatusEditorOpen] = useState(false);
  const [statusOpened, setStatusOpened] = useState(false);
  const openStatusEditor = () => {
    setStatusOpened(true);
    setIsStatusEditorOpen(true);
  };
  const activeStatus = useLiveStatus(currentUser?.liveStatus);
  // «Сдвинуть метку»: человек сам выбирает, где его видят на карте
  const [isPicking, setIsPicking] = useState(false);
  const [pickBusy, setPickBusy] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const getMapCenter = useRef<() => [number, number] | null>(() => null);
  const savePick = async (reset = false) => {
    if (!onSetShownLocation || pickBusy) return;
    const c = reset ? null : getMapCenter.current();
    if (!reset && !c) return;
    setPickBusy(true);
    setPickError(null);
    try {
      await onSetShownLocation(c);
      telegramService.haptic('success');
      setIsPicking(false);
    } catch (err: any) {
      telegramService.haptic('error');
      setPickError(err?.message || 'Не получилось сохранить метку');
    } finally {
      setPickBusy(false);
    }
  };
  const [isDonateOpen, setIsDonateOpen] = useState(false);
  const [isLocationSheetOpen, setIsLocationSheetOpen] = useState(false);
  const isPollPending = Boolean(poll && !poll.myVote);
  const pollLeader = poll ? pollLeaderText(poll) : null;
  // Фильтры людей — общие с «Людьми» (App хранит их на устройстве и отбирает по ним на сервере)
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const activeFilters = countActiveFilters(peopleFilters, myPrefs);
  const photoOnly = Boolean(currentUser?.photoOnly);
  // Анкеты из ленты могут прийти без метки. Не подставляем им центр города.
  const withMarkers = useMemo(() => rawUsers.filter(u => u.coordinates?.length === 2), [rawUsers]);
  const { visible: users, reset: retryPhotos, unavailable } = useMapPhotos(withMarkers, photoOnly);
  const statusRevision = useLiveStatusExpiry(users, peopleFilters.liveStatusOnly);
  const prefsKey = JSON.stringify(myPrefs); // myPrefs приходит новым объектом на каждый рендер App
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const usersForMe = useMemo(() => applyPeopleFilters(users, peopleFilters, myPrefs), [users, peopleFilters, prefsKey, statusRevision]);
  const filteredUsers = useMemo(() => usersForMe.filter((u) => matchesGoalFilter(u, selectedGoal)), [usersForMe, selectedGoal]);
  // Сколько всего анкет: на карте только самые активные, а в шапке — все
  // В шапке — сколько всего людей в приложении (видно, что тут живое сообщество)
  const [totalPeople, setTotalPeople] = useState(0);
  useEffect(() => {
    api
      .getNearbyCount()
      .then((r) => setTotalPeople(r.all || r.total))
      .catch(() => {});
  }, [rawUsers.length]);
  const peopleCount = Math.max(totalPeople, rawUsers.length);

  // Для шапки: «⚡ могут сейчас» — первыми, лица с фото
  const freeNowCount = users.filter((u) => isAvailableNow(u)).length;
  const isNewYear = !poll && Date.now() < Date.parse('2027-01-02T00:00:00+03:00');
  const rotateCaption = Boolean(pollLeader) || (isNewYear && freeNowCount > 0);
  const [showNow, setShowNow] = useState(false);
  useEffect(() => {
    if (!rotateCaption) return;
    const timer = window.setInterval(() => setShowNow((value) => !value), 3000);
    return () => window.clearInterval(timer);
  }, [rotateCaption]);
  const nearbyFaces = [...users]
    .filter((u) => u.avatarUrl)
    .sort((a, b) => Number(isAvailableNow(b)) - Number(isAvailableNow(a)))
    .slice(0, 3); // четвёртое место в ряду — кнопка «Позвать друзей»
  const { hidden: incognito } = usePlus();
  const profileVisible = currentUser?.isProfileActive !== false && !incognito;
  const isVisible = profileVisible && !currentUser?.mapHidden;
  const promo = useMapCard(!selectedEvent && !selectedPlace && !initialPlaceId && !isStatusEditorOpen &&
    !isLocationSheetOpen && !isMySheetOpen && !isDonateOpen && !isFiltersOpen && !isPicking &&
    !isEventsList && !isPlaces && !belarusView ? updatePost : undefined);

  return (
    <div className="relative h-full w-full overflow-hidden bg-zine-paper">
      <MinskMap
        statusTopInset={mapMode === 'people' ? 176 : 124}
        users={mapMode === 'people' ? filteredUsers : mapMode === 'all' ? usersForMe : NO_USERS}
        events={mapMode === 'events' ? filteredEvents : mapMode === 'all' ? upcomingEvents : NO_EVENTS}
        places={isPlaces ? filteredPlaces : NO_PLACES}
        onSelectPlace={(p) => {
          setIsMoodPickerOpen(false);
          setSelectedPlace(p);
        }}
        onOpenDonate={() => setIsDonateOpen(true)}
        currentUser={currentUser}
        selectedUser={selectedUser}
        onSelectUser={(u) => {
          setSelectedEvent(null);
          setIsMySheetOpen(false);
          onSelectUser(u);
        }}
        onSelectCurrentUser={() => {
          setSelectedEvent(null);
          onSelectUser(null);
          setIsMySheetOpen(true);
        }}
        onSelectEvent={(ev) => {
          onSelectUser(null);
          setIsMySheetOpen(false);
          setSelectedEvent(ev);
        }}
        onUpdateLocation={onUpdateLocation}
        shownCoords={currentUser?.shownCoordinates}
        cityId={cityStatus?.cityId || currentUser?.cityId || 'minsk'}
        cityName={currentUser?.cityName || cityStatus?.cityName}
        cityCenter={cityStatus?.center}
        expandedRadius={Boolean(cityStatus && !cityStatus.ignited)}
        belarusView={belarusView}
        onToggleBelarusView={!isEventsList ? onToggleBelarusView : undefined}
        locationManual={Boolean(currentUser?.locationManual)}
        onStartPickLocation={
          onSetShownLocation
            ? () => {
                if (belarusView) onToggleBelarusView?.();
                setPickError(null);
                setIsPicking(true);
              }
            : undefined
        }
        onLocationSheetChange={setIsLocationSheetOpen}
        totalPeople={peopleCount}
        picking={isPicking}
        onPickCenter={(fn) => (getMapCenter.current = fn)}
        pickHint={
          <div className="absolute inset-x-4 bottom-4 z-30 p-4 rounded-zine bg-zine-cardElevated shadow-zine-float">
            <p className="text-body font-bold text-zine-ink">📍 Двигай карту</p>
            <p className="mt-1 text-sm2 text-zine-inkMuted">Поставь метку там, где тебе спокойно: другие увидят тебя в этой точке. Твой адрес никто не узнает.</p>
            {pickError && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{pickError}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => setIsPicking(false)} className="h-12 rounded-zine-sm bg-zine-card text-zine-ink text-body font-semibold cursor-pointer">
                Отмена
              </button>
              <button onClick={() => savePick()} disabled={pickBusy} className="h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center cursor-pointer">
                {pickBusy ? <Loader2 size={20} className="animate-spin" /> : 'Сохранить'}
              </button>
            </div>
            {currentUser?.locationManual && (
              <button onClick={() => savePick(true)} disabled={pickBusy} className="mt-2 w-full h-10 text-sm2 font-semibold text-zine-inkMuted cursor-pointer">
                Вернуть случайное смещение
              </button>
            )}
          </div>
        }
      />

      {/* Сообщество и статус сверху, фильтры поверх карты */}
      <div className="absolute top-0 inset-x-0 z-20 space-y-2 pointer-events-none">
        <div className="pointer-events-auto px-3 pt-2 pb-2 bg-zine-paper border-b border-zine-border">
          <div className="flex min-h-12 items-center gap-2">
            <NavDrawerSlot />
            {isVisible ? (
              users.length > 0 ? (
                // Кто с нами: лица и сколько их — сразу видно, что тут живые люди. Пока идёт опрос, вторая строка зовёт голосовать
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="flex shrink-0 items-center">
                    {nearbyFaces.length > 0 && (
                      <button
                        onClick={() => {
                          telegramService.haptic('selection');
                          onOpenPeople();
                        }}
                        aria-label="Люди"
                        className="flex shrink-0 rounded-full active:opacity-80 cursor-pointer"
                      >
                        {nearbyFaces.map((u) => (
                          <img key={u.id} data-required-photo={photoOnly ? 'map' : undefined} src={thumb(u.avatarUrl)} alt="" className="-ml-2.5 first:ml-0 w-7 h-7 rounded-full object-cover border-2 border-zine-paper bg-zine-card" />
                        ))}
                      </button>
                    )}
                    {/* Позвать друзей: последний кружок в ряду лиц, единственный цветной — читается как кнопка */}
                    <button
                      onClick={() => {
                        telegramService.haptic('selection');
                        telegramService.shareApp();
                      }}
                      aria-label="Позвать друзей"
                      className={`relative w-9 h-9 shrink-0 rounded-full bg-zine-terracotta text-white border-2 border-zine-paper flex items-center justify-center active:scale-90 transition-transform cursor-pointer before:absolute before:-inset-1 before:content-[''] ${nearbyFaces.length > 0 ? '-ml-2.5' : ''}`}
                    >
                      <Forward size={17} strokeWidth={2.4} />
                    </button>
                  </span>
                  <span className="flex-1 min-w-0 text-left leading-tight">
                    <button
                      onClick={() => {
                        telegramService.haptic('selection');
                        onOpenPeople();
                      }}
                      className="block max-w-full truncate whitespace-nowrap text-left text-sm2 font-bold text-zine-ink cursor-pointer leading-[20px]"
                    >
                      {peopleCount.toLocaleString('ru-RU')} с нами
                    </button>
                    <div className="mt-0.5 h-[18px] flex items-center min-w-0">
                      {isNewYear && (!rotateCaption || !showNow) ? (
                        <span key="greeting" className="fade-swap text-cap font-bold leading-[18px] text-zine-terracotta">С 🎄НГ!</span>
                      ) : isPollPending ? (
                        // Опрос: плашка-кнопка, чтобы заметили; спрашиваем по-человечески
                        <button
                          onClick={() => {
                            telegramService.haptic('selection');
                            onOpenPoll?.();
                          }}
                          className="max-w-full h-[18px] px-2 rounded-full bg-zine-terracotta text-white text-[11px] font-bold whitespace-nowrap truncate flex items-center cursor-pointer active:scale-95 transition-transform"
                        >
                          {poll?.pill || POLL_TEXTS.headerPill}
                        </button>
                      ) : pollLeader && !showNow ? (
                        // Проголосовал: куда пока идут донаты; нажал — итоги (строго в 1 строку, чтобы шапка не дёргалась)
                        <button
                          key="leader"
                          onClick={() => {
                            telegramService.haptic('selection');
                            onOpenPoll?.();
                          }}
                          className="fade-swap block max-w-full truncate whitespace-nowrap text-left text-cap leading-[18px] text-zine-inkMuted cursor-pointer"
                        >
                          {pollLeader}
                        </button>
                      ) : (
                        <span key="now" className={`${rotateCaption ? 'fade-swap ' : ''}block max-w-full text-cap leading-[18px] text-zine-inkMuted whitespace-nowrap truncate`}>
                          {freeNowCount > 0 ? `⚡ ${freeNowCount} хочет сейчас` : 'загляни к ним'}
                        </span>
                      )}
                    </div>
                  </span>
                </div>
              ) : (
                <button
                  onClick={() => telegramService.shareApp()}
                  className="flex-1 min-w-0 h-11 px-1 text-left font-hand font-semibold text-[18px] leading-none text-zine-inkMuted cursor-pointer"
                >
                  позови друзей →
                </button>
              )
            ) : (
              <button
                onClick={onOpenProfile}
                className="flex-1 min-w-0 min-h-11 px-3 rounded-full bg-zine-plum/10 text-zine-plum text-cap font-bold flex items-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
              >
                <EyeOff size={16} className="shrink-0" />
                <span className="truncate">{incognito ? 'Инкогнито' : profileVisible ? 'Метка скрыта' : 'Анкета скрыта'}</span>
              </button>
            )}

            <div className="flex shrink-0 items-center">
              <SerialTvSlot
                fallback={
                  <>
                    <MapStatusButton
                      avatarUrl={currentUser?.avatarUrl}
                      active={Boolean(activeStatus)}
                      pulse={!activeStatus && !statusOpened}
                      onOpen={openStatusEditor}
                    />
                    <MapNotificationsButton unread={activityUnread} onOpen={onOpenActivity} />
                  </>
                }
              />
            </div>
          </div>
        </div>

        <div className="pointer-events-auto px-3">
          <MapFiltersBar value={mapMode} activeFilters={activeFilters}
            onChange={mode => {
              onSelectUser(null);
              setSelectedEvent(null);
              onChangeMapMode(mode);
            }}
            onOpenFilters={() => setIsFiltersOpen(true)} />
        </div>

        {/* Фильтры выбранной вкладки */}
        <div className="pointer-events-auto">
          {mapMode === 'people' && <GoalChips value={selectedGoal} onChange={onSelectGoal} floating />}
          {mapMode === 'events' && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar px-4">
              {/* Как показать: кружками на карте или списком */}
              <div className="h-11 p-1 shrink-0 rounded-full bg-zine-cardElevated border border-zine-border shadow-zine flex" role="group" aria-label="Как показать сходки">
                {([
                  ['map', MapIcon, MAP_EVENTS_TEXTS.onMap],
                  ['list', List, MAP_EVENTS_TEXTS.asList]
                ] as const).map(([view, Icon, label]) => (
                  <button
                    key={view}
                    onClick={() => eventsView !== view && changeEventsView(view)}
                    aria-pressed={eventsView === view}
                    className={`h-full px-3 rounded-full text-sm2 font-semibold whitespace-nowrap flex items-center gap-1.5 transition-transform active:scale-[0.97] cursor-pointer ${
                      eventsView === view ? 'bg-zine-terracotta text-white' : 'text-zine-inkMuted'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              {(hasThreadsOnMap || onlyThreadsOnMap) && (
                <button
                  onClick={() => {
                    telegramService.haptic('light');
                    setOnlyThreadsOnMap((v) => !v);
                  }}
                  aria-pressed={onlyThreadsOnMap}
                  className={`h-11 px-3.5 shrink-0 rounded-full text-sm2 font-bold whitespace-nowrap border flex items-center gap-1.5 transition-transform active:scale-[0.97] cursor-pointer ${
                    onlyThreadsOnMap
                      ? 'bg-zine-mustard text-[#2B2623] border-zine-mustard shadow-zine'
                      : 'bg-zine-cardElevated text-zine-ink border-dashed border-zine-mustard/80 shadow-zine'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-zine-ink text-zine-paper text-[12px] font-extrabold leading-none flex items-center justify-center" aria-hidden>@</span>
                  <span>Из Threads</span>
                </button>
              )}
              {EVENT_WHEN.map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => {
                    telegramService.haptic('light');
                    setEventWhen(id);
                  }}
                  className={`h-11 px-4 shrink-0 rounded-full text-sm2 font-semibold whitespace-nowrap border transition-transform active:scale-[0.97] cursor-pointer ${
                    eventWhen === id ? 'bg-zine-ink text-zine-paper border-zine-ink' : 'bg-zine-cardElevated text-zine-ink border-zine-border shadow-zine'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {isPlaces && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4">
              <PlaceTypeFilter places={places} value={placeType} onChange={setPlaceType} variant="light" />
              <MoodChips
                savedCount={savedCount}
                kidsCount={kidsCount}
                value={mood}
                onChange={(m) => {
                  setMood(m);
                  setIsMoodPickerOpen(false);
                }}
              />
            </div>
          )}
        </div>
        {promo.visible && updatePost && <div className="px-3">
          <UpdateCard post={updatePost} open={onOpenUpdate} dismiss={promo.dismiss}/>
        </div>}
      </div>

      {/* Места: «С каким настроением ты сегодня?» или заглушка, пока мест нет */}
      {isPlaces && (places.length === 0 || isMoodPickerOpen) && (
        <div className={`absolute left-4 right-4 ${overlayTop} z-30`}>
          {places.length === 0 ? (
            <div className="p-4 rounded-zine bg-zine-cardElevated shadow-zine-float">
              <p className="font-serif font-bold text-title text-zine-ink">📍 Места по вайбу</p>
              <p className="mt-1 text-body text-zine-inkMuted">
                Скоро здесь появятся самые классные и вайбовые места города под любое настроение: разогнать тоску, сбежать от всех, накормить душу…
              </p>
            </div>
          ) : (
            <MoodPicker
              counts={moodCounts}
              onPick={(m) => {
                setMood(m);
                setIsMoodPickerOpen(false);
              }}
              onClose={() => setIsMoodPickerOpen(false)}
            />
          )}
        </div>
      )}

      {/* Сходок по выбранному времени нет */}
      {!promo.visible && mapMode === 'events' && filteredEvents.length === 0 && !isEventsList && (
        <div className={`absolute left-4 right-[72px] ${overlayTop} z-20`}>{noEventsCard}</div>
      )}

      {/* Сходки списком вместо кружочков */}
      {isEventsList && (
        <MapEventsList
          events={filteredEvents}
          topClass={overlayTop}
          onOpen={(ev) => setSelectedEvent(ev)}
          empty={noEventsCard}
          viewerCityId={currentUser?.cityId || cityStatus?.cityId}
          alwaysShowCity={belarusView}
        />
      )}

      {selectedPlace && (
        <PlaceSheet
          place={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onCreateEvent={(p) => {
            setSelectedPlace(null);
            onCreateEventAtPlace(p);
          }}
          onToggleSave={async (p) => setSelectedPlace(await onToggleSavePlace(p))}
          events={events}
          onJoinEvent={onJoinEvent}
        />
      )}

      {!belarusView && (mapMode === 'people' || mapMode === 'all') && unavailable ? (
        <button type="button" className={`absolute left-4 right-[72px] ${overlayTop} z-20 min-h-12 p-4 rounded-zine bg-zine-cardElevated shadow-zine-float text-zine-ink font-bold active:scale-[0.98] transition-transform`}
          onClick={() => { telegramService.haptic('light'); retryPhotos(); }}>
          {ui('Не получилось загрузить фото, попробуй ещё раз')}
        </button>
      ) : promo.visible ? null : (mapMode === 'people' || mapMode === 'all') && !belarusView && cityStatus && !cityStatus.ignited && cityStatus.cityId !== 'minsk' ? (
        <div className={`absolute inset-x-0 ${overlayTop} z-20 pointer-events-none`}>
          <CityIgniteCard status={cityStatus} compact onChangeCity={onOpenCityPicker} />
        </div>
      ) : (
        (mapMode === 'people' || mapMode === 'all') &&
        !belarusView &&
        fewPeople &&
        !isFewHintClosed && (
          <div className={`absolute left-4 right-[72px] ${overlayTop} z-20 p-3.5 rounded-zine bg-zine-cardElevated shadow-zine-float`}>
            <div className="flex items-start gap-2">
              <p className="flex-1 text-sm2 text-zine-ink">
                <b>Рядом пока мало людей.</b> Позови друзей, вместе веселее 💛
              </p>
              <button onClick={() => setIsFewHintClosed(true)} aria-label="Скрыть" className="w-8 h-8 -mt-1 -mr-1 rounded-full flex items-center justify-center text-zine-inkMuted cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <button
              onClick={() => {
                telegramService.haptic('selection');
                telegramService.shareApp({ cityId: currentUser?.cityId, cityName: currentUser?.cityName });
              }}
              className="mt-2 w-full h-11 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer"
            >
              💌 Позвать друзей
            </button>
          </div>
        )
      )}

      {/* Рейтинг городов в режиме обзора всей Беларуси */}
      {rankingOpen && <CityRanking ownName={cityStatus?.cityName} ownId={cityStatus?.cityId} onClose={() => showRanking(false)} />}
      {belarusView && !isPicking && !isEventsList && (
        <button type="button" className="absolute right-[74px] bottom-[84px] z-20 min-h-11 rounded-full px-3 bg-zine-mustard text-zine-ink dark:text-zine-paper shadow-zine font-bold text-sm2 active:scale-[0.98] cursor-pointer"
          onClick={() => { telegramService.haptic('selection'); showRanking(true); }}>
          🔥 Зажигаем Беларусь!
        </button>
      )}

      {/* Живая Искра (НЕ)Сводник: вылезает из-за кнопки Доната */}
      <IskraCompanion
        hidden={!!updatePost?.finishPreview || isPicking || isEventsList || Boolean(selectedUser) || Boolean(selectedEvent) || Boolean(selectedPlace) || isDonateOpen || isLocationSheetOpen || isStatusEditorOpen || isMySheetOpen || isFiltersOpen}
        quietStart={Boolean(isPlaces && (places.length === 0 || isMoodPickerOpen)) || Boolean((mapMode === 'people' || mapMode === 'all') && !belarusView && fewPeople && !isFewHintClosed)}
        onOpenDonate={() => setIsDonateOpen(true)}
        onAction={(action: IskraAction, targetId?: string) => {
          if (action === 'open_people') {
            onOpenPeople();
          } else if (action === 'open_events') {
            const match = targetId ? upcomingEvents.find((e) => String(e.id || (e as any)._id) === targetId) : undefined;
            if (match) setSelectedEvent(match);
            else onOpenEvents();
          } else if (action === 'open_filters') {
            setIsFiltersOpen(true);
          } else if (action === 'open_questionnaire') {
            (onOpenQuestionnaire || onOpenProfile)();
          } else if (action === 'open_profile') {
            onOpenProfile();
          } else if (action === 'open_chat') {
            if (onOpenDirectChat) onOpenDirectChat(targetId);
            else onOpenActivity();
          } else if (action === 'open_waves') {
            if (onOpenWaves) onOpenWaves();
            else onOpenActivity();
          } else if (action === 'open_games') {
            (onOpenGames || onOpenPeople)();
          } else if (action === 'open_wishes') {
            if (onOpenWishes) onOpenWishes();
            else onOpenEvents();
          } else if (action === 'open_places') {
            if (onOpenPlaces) onOpenPlaces();
            else onChangeMapMode('places');
          } else if (action === 'open_share') {
            telegramService.shareApp({
              cityId: cityStatus?.cityId || currentUser?.cityId,
              cityName: cityStatus?.cityName || currentUser?.cityName,
              cityCount: cityStatus?.cityCount,
              cityGoal: cityStatus?.cityGoal,
              ignited: cityStatus?.ignited
            });
          }
        }}
      />

      {isDonateOpen && (
        <DonateSheet
          source="map"
          onClose={() => setIsDonateOpen(false)}
          onOpenNews={() => {
            setIsDonateOpen(false);
            onOpenNews();
          }}
        />
      )}


      {showLiveStatusAnnouncement && isVisible && currentUser?.telegramId && !activeStatus && !statusOpened &&
        !initialPlaceId && !selectedUser && !selectedEvent && !isMySheetOpen && !isStatusEditorOpen && !isPicking &&
        <LiveStatusAnnouncement key={currentUser.telegramId} userId={currentUser.telegramId} onTry={openStatusEditor} />}

      {isStatusEditorOpen && (
        <LiveStatusEditor status={currentUser?.liveStatus} visible={profileVisible} mapHidden={currentUser?.mapHidden} onSave={onSaveLiveStatus}
          events={events} onOpenMeetup={setSelectedEvent}
          onClose={() => setIsStatusEditorOpen(false)}
          activityUnread={activityUnread}
          onOpenActivity={() => { setIsStatusEditorOpen(false); onOpenActivity(); }}
        />
      )}

      {/* Моя анкета на карте */}
      {isMySheetOpen && currentUser && (
        <BottomSheet title="Это ты" onClose={() => setIsMySheetOpen(false)}>
          <div className="flex items-center gap-4">
            <img
              src={thumb(currentUser.avatarUrl) || NO_PHOTO}
              alt={currentUser.name || 'Ты'}
              className="w-20 h-20 rounded-zine object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="font-serif font-bold text-title text-zine-ink truncate">{currentUser.name}</p>
              <p className="text-sm2 text-zine-inkMuted truncate">{currentUser.area}</p>
            </div>
          </div>

          {activeStatus && <div className="mt-3"><LiveStatusText status={activeStatus} /></div>}

          <div className={`mt-4 p-3.5 rounded-zine-sm flex items-center gap-3 text-sm2 ${isVisible ? 'bg-zine-sage/15 text-zine-ink' : 'bg-zine-plum/10 text-zine-ink'}`}>
            {isVisible ? <Eye size={22} className="text-zine-sage shrink-0" /> : <EyeOff size={22} className="text-zine-plum shrink-0" />}
            <span>
              {incognito ? 'Включено инкогнито. Тебя нет на карте и в «Людях».'
                : !profileVisible ? 'Твоя анкета скрыта и на карте, и в «Людях».'
                : !isVisible ? 'Свою метку видишь только ты. В «Людях» анкета видна.'
                : currentUser.locationManual
                ? 'Тебя видят на карте в выбранной тобой точке. Точный адрес скрыт.'
                : 'Тебя видят на карте. Метка смещена на 500-800 м.'}
            </span>
          </div>

          {isVisible && onSetShownLocation && (
            <button
              onClick={() => {
                setIsMySheetOpen(false);
                setPickError(null);
                setIsPicking(true);
              }}
              className="mt-2 w-full h-12 rounded-zine-sm bg-zine-card text-zine-ink text-body font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <MapPin size={20} className="text-zine-terracotta" />
              <span>Сдвинуть метку</span>
            </button>
          )}

          <button type="button" onClick={() => { setIsMySheetOpen(false); setIsStatusEditorOpen(true); }} className="mt-3 min-h-11 w-full rounded-zine-sm bg-zine-card font-semibold">Я сейчас</button>

          <button
            onClick={() => {
              setIsMySheetOpen(false);
              onOpenProfile();
            }}
            className="mt-4 w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Pencil size={20} />
            <span>Изменить анкету</span>
          </button>
        </BottomSheet>
      )}

      {isFiltersOpen && (
        <PeopleFiltersSheet
          onOpenProfilePreferences={onOpenProfilePreferences}
          value={peopleFilters}
          onChange={setPeopleFilters}
          myPrefs={myPrefs}
          // На сервере подходит больше, чем пришло на карту (там только 300 лучших); «Покажут город» и «Эмпаты» — только на месте
          resultCount={selectedGoal === 'guides' || selectedGoal === 'empaths' || selectedGoal === 'venting' || peopleTotal == null ? (mapMode === 'people' ? filteredUsers : usersForMe).length : peopleTotal}
          onClose={() => setIsFiltersOpen(false)}
        />
      )}

      {/* Сходка на карте */}
      <MeetupDetailsSheet
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onJoin={async (event, options) => {
          const updated = await onJoinEvent(event, options);
          if (updated) setSelectedEvent(updated);
        }}
      />
    </div>
  );
};

export default MapScreen;

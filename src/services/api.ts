import { ui } from '../i18n/translate';
import { rememberVillage } from '../config/belarusCities';
import { getLanguage, type Language } from '../i18n/language';
import type { ClientAnalyticsEvent } from '../analytics/contract';
import type { MeetupChatData, MeetupChatKind } from '../types';
import type { Questionnaire } from '../profile/questionnaire';
import { telegramService } from './telegram';
import type { GameView, GameLobby, GameSummary, GameTargetGender, GameBeaconResponse, TractorMatchResult, SeaView, SeaLobby } from '../games/types';
import type { DrawLobby, DrawTurn, DrawComic, DrawSubmitResult } from '../games/drawTypes';
import { UserProfile, CityStatus, LiveStatus, ActivityGoal, AppEvent, MonthHost, Gender, PreferredGender, PlaceItem, PlaceTipItem, EventPayload, EventTemplate, MeetupFormSource, WishItem, WishSummaryItem, WishWindow, PollData, MeetupStats, DemandPreviewData, ForYouItem } from '../types';
import type { BelarusSettlement } from '../config/belarusCities';

/**
 * Нормализация базового URL бэкенда.
 * Корректно работает как с https://site.onrender.com, так и с https://site.onrender.com/api
 */
const getApiBaseUrl = (): string => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (!envUrl) {
    return 'http://localhost:4000/api';
  }
  const clean = envUrl.trim().replace(/\/+$/, '');
  return clean.endsWith('/api') ? clean : `${clean}/api`;
};

const API_BASE_URL = getApiBaseUrl();

// Полный адрес файла на сервере (например, фото из новостей: /api/news/photo/…)
export const serverUrl = (path: string) => API_BASE_URL.replace(/\/api$/, '') + path;

// «👯 Пойдём на сходку вместе»
export interface BuddyPerson {
  telegramId: number;
  firstName: string;
  age?: number;
  areaName?: string;
  avatarUrl: string;
  invited?: string | null; // уже звали на эту сходку: pending, accepted, declined, expired, undelivered
}
export interface BuddyOptions {
  friend: BuddyPerson;
  events: (AppEvent & { bothLike?: boolean })[];
  wishes: { kind: string; sport: string | null; what: string; when: string; timeWindow: WishWindow }[];
  left: number;
  limit: number;
}
export interface EventBuddies {
  people: BuddyPerson[];
  left: number;
  limit: number;
  closed?: string | null; // почему звать сюда нельзя (сходка скоро, на двоих, мест не хватает)
}

export type UpdateTarget = 'contact' | 'events' | 'feed' | 'places' | 'news';
export function newsEdition(item: NewsItem): NewsItem {
  if (getLanguage() !== 'be' || !item.be?.text) return item;
  const { text, title, summary } = item.be;
  const announcement = item.announcement && title && summary
    ? { ...item.announcement, title, summary } : item.announcement;
  return { ...item, text, announcement };
}

export interface NewsItem {
  be?: { text: string; title?: string; summary?: string };
  announcement?: { target: UpdateTarget; title: string; summary: string; until: string };
  id: string;
  text: string;
  photos: string[];
  createdAt: string;
}

// Донаты: шкала (/fund), переводы приютам (/sent) и кофе организаторам (/coffee)
export interface Fund {
  total: number;
  community: number;
  sent?: number;
  coffee?: number;
  lastTransfer?: { amount: number; to: string; at: string } | null;
  month?: { name: string; raised: number; goal: number }; // цель месяца (/goal), собрано с 1-го числа
  people?: number; // сколько человек уже поддержали (/fund)
}

/**
 * Отслеживание «медленных» запросов. Бесплатный сервер на Render засыпает без нагрузки
 * и просыпается до минуты — в это время показываем пользователю доброе сообщение.
 */
const SLOW_REQUEST_MS = 2500;
let slowRequests = 0;
const slowListeners = new Set<(isSlow: boolean) => void>();
const notifySlow = () => slowListeners.forEach((fn) => fn(slowRequests > 0));

export const onServerWaking = (listener: (isWaking: boolean) => void) => {
  slowListeners.add(listener);
  return () => {
    slowListeners.delete(listener);
  };
};

export type AnyaWeeklyWhen = 'today' | 'tomorrow' | 'weekend' | 'dates' | 'unsure';
export type AnyaWeeklyTimeSlot = 'morning' | 'day' | 'evening' | 'night';
export type AnyaWeeklyMood = 'coffee' | 'walk' | 'games' | 'people' | 'anything';
export type AnyaWeeklyComfort = 'duo' | 'small' | 'big' | 'meet_at_door';

export interface AnyaWeeklyPlan {
  when: AnyaWeeklyWhen;
  customDates?: string[];
  timeSlots?: AnyaWeeklyTimeSlot[];
  mood: AnyaWeeklyMood | null;
  comfort: AnyaWeeklyComfort | null;
  wishId: string | null;
  notifyWhenFound?: boolean;
  notifiedAt?: string | null;
  updatedAt: string | null;
  nextAskAt: string | null;
}

export interface AnyaWeeklyPlanMatch {
  id: string;
  title: string;
  dateTime: string;
  locationName: string;
  price?: number;
  priceNote?: string;
  category?: string;
  participantsCount: number;
  maxParticipants?: number;
  welcomeNote?: string;
  reason: string;
  isNew?: boolean;
  score?: number;
}

export interface AnyaWeeklyPlanResponse {
  plan: AnyaWeeklyPlan | null;
  shouldShowCard: boolean;
  matchingEvents: AnyaWeeklyPlanMatch[];
  unseenCount?: number;
}

class ApiService {
  waitForChats(cursor: { direct: string; meetup: string } | undefined, signal: AbortSignal) {
    return this.request<{ direct: string; meetup: string }>('/chat-updates', {
      method: 'POST', body: JSON.stringify(cursor ?? {}), signal
    }, true);
  }

  plus<T>(body: object, signal?: AbortSignal) {
    return this.request<T>('/plus', { method: 'POST', body: JSON.stringify(body), signal }, true);
  }

  contact<T>(body:object,signal?:AbortSignal) {
    return this.request<T>('/contact',{method:'POST',body:JSON.stringify(body),signal},true);
  }
  /**
   * Универсальный метод отправки запросов с передачей Telegram initData в заголовках
   */
  // quiet — долгий запрос нормален (опрос игры ждёт хода соперника): не показываем «сервер просыпается»
  private async request<T>(endpoint: string, options: RequestInit = {}, quiet = false): Promise<T> {
    const initData = telegramService.getInitData();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-telegram-init-data': initData,
      ...(options.headers as Record<string, string>)
    };

    const url = `${API_BASE_URL}${endpoint}`;

    let markedSlow = false;
    const slowTimer = setTimeout(() => {
      if (quiet) return;
      markedSlow = true;
      slowRequests++;
      notifySlow();
    }, SLOW_REQUEST_MS);

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const err: any = new Error(ui(errorData.error || `Ошибка сервера (${response.status})`));
        err.status = response.status;
        err.data = errorData; // например, партия в ответ на «ход не засчитан»
        throw err;
      }

      if (response.status === 204) return undefined as T; // ответ без тела
      return await response.json();
    } catch (error: any) {
      if(endpoint!=='/contact' && endpoint!=='/chat-updates') console.warn(`[API] Ошибка запроса к ${url}:`, error.message);
      throw error;
    } finally {
      clearTimeout(slowTimer);
      if (markedSlow) {
        slowRequests--;
        notifySlow();
      }
    }
  }

  // ==========================================
  // ПОЛЬЗОВАТЕЛИ
  // ==========================================

  async sendAnalytics(events: ClientAnalyticsEvent[], keepalive = false): Promise<void> {
    return this.request('/analytics/events', { method: 'POST', body: JSON.stringify({ events }), keepalive }, true);
  }

  async acknowledgeProfileInvite(): Promise<{ version: number }> {
    return this.request('/users/profile-invite-seen', { method: 'POST', body: '{}' });
  }

  async searchCities(q: string): Promise<BelarusSettlement[]> {
    const r = await this.request<{ items?: BelarusSettlement[] }>(`/cities/search?q=${encodeURIComponent(q)}`, {}, true);
    if (!Array.isArray(r?.items)) return [];
    r.items.forEach(rememberVillage);
    return r.items;
  }

  getCityRanking() {
    return this.request<import('../utils/ranking').Ranking>('/cities/ranking', {}, true);
  }

  async getBelarusOverview(): Promise<{ cities: import('../types').BelarusCityCluster[]; totalUsers: number }> {
    const r = await this.request<{ cities?: import('../types').BelarusCityCluster[]; totalUsers?: number }>('/cities/overview', {}, true);
    return { cities: Array.isArray(r?.cities) ? r.cities : [], totalUsers: Number(r?.totalUsers) || 0 };
  }

  async setLanguage(language: Language) {
    return this.request<{ language: Language }>('/users/language', {
      method: 'PUT', body: JSON.stringify({ language })
    });
  }

  saveLetterProgress(progress: import('../newYear/progress').LetterProgress): Promise<void> {
    return this.request('/new-year/progress', {
      method: 'POST', body: JSON.stringify(progress), keepalive: true
    }, true);
  }

  getHolidayLetter(signal: AbortSignal) {
    return this.request<{newYearLetter?: import('../newYear/NewYearStory').StoryPreview | null}>(
      '/users/me?letter=ny2027', {signal}, true
    );
  }

  async getMe(inviterId?: number): Promise<any> {
    const qs = inviterId && inviterId > 0 ? `?inviter=${inviterId}` : '';
    return this.request<any>(`/users/me${qs}`);
  }

  async agreeToRules(
    legalVersion: string,
    choices: {terms:boolean; privacy:boolean},
    extra?: { cityId?: string; cityName?: string; cityCoords?: [number, number]; coordinates?: [number, number]; inviterId?: number }
  ): Promise<{ success: boolean; user?: any; cityStatus?: CityStatus }> {
    return this.request<{ success: boolean; user?: any; cityStatus?: CityStatus }>('/users/agree-rules', {
      method: 'POST',
      body: JSON.stringify({ legalVersion, language: getLanguage(), ...(extra || {}), termsAccepted: choices.terms, privacyAccepted: choices.privacy })
    });
  }

  // Принять новую редакцию Соглашения и Политики (для уже зарегистрированных)
  async acceptLegal(version: string, choices: {terms:boolean; privacy:boolean}): Promise<void> {
    await this.request('/users/accept-legal', { method: 'POST', body: JSON.stringify({ version, termsAccepted: choices.terms, privacyAccepted: choices.privacy }) });
  }

  async getNearbyUsers(params?: {
    goal?: string;
    surface?: 'people' | 'map';
    scope?: 'city' | 'all';
    lat?: number;
    lng?: number;
    radiusKm?: number;
    filters?: Record<string, string>;
    offset?: number;
    limit?: number;
  }): Promise<UserProfile[]> {
    const query = new URLSearchParams(params?.filters);
    if (params?.goal && params.goal !== 'all') query.set('goal', params.goal);
    if (params?.surface === 'people') query.set('surface', params.surface);
    if (params?.scope === 'all') query.set('scope', 'all');
    if (params?.offset) query.set('offset', String(params.offset));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.lat) query.set('lat', params.lat.toString());
    if (params?.lng) query.set('lng', params.lng.toString());
    if (params?.radiusKm) query.set('radiusKm', params.radiusKm.toString());

    const queryString = query.toString() ? `?${query.toString()}` : '';

    try {
      return await this.request<UserProfile[]>(`/users/nearby${queryString}`);
    } catch (err: any) {
      if (err.message?.includes('404')) {
        return await this.request<UserProfile[]>(`/users/map${queryString}`);
      }
      throw err;
    }
  }

  // Загрузка списка людей вместе с total и cityStatus за один запрос (со страховкой на случай старого ответа-массива)
  async getNearbyUsersWithMeta(params?: {
    goal?: string;
    surface?: 'people' | 'map';
    scope?: 'city' | 'all';
    lat?: number;
    lng?: number;
    radiusKm?: number;
    filters?: Record<string, string>;
    offset?: number;
    limit?: number;
  }): Promise<{ users: UserProfile[]; total: number | null; availableCount?: number | null; cityStatus?: CityStatus; hasMeta: boolean }> {
    const query = new URLSearchParams(params?.filters);
    if (params?.goal && params.goal !== 'all') query.set('goal', params.goal);
    if (params?.surface === 'people') query.set('surface', params.surface);
    if (params?.scope === 'all') query.set('scope', 'all');
    if (params?.offset) query.set('offset', String(params.offset));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.lat) query.set('lat', params.lat.toString());
    if (params?.lng) query.set('lng', params.lng.toString());
    if (params?.radiusKm) query.set('radiusKm', params.radiusKm.toString());
    query.set('withMeta', '1');

    const queryString = `?${query.toString()}`;
    const res = await this.request<UserProfile[] | { users: UserProfile[]; total?: number; availableCount?: number; cityStatus?: CityStatus }>(`/users/nearby${queryString}`);
    if (Array.isArray(res)) {
      return { users: res, total: null, availableCount: null, hasMeta: false };
    }
    return {
      users: Array.isArray(res?.users) ? res.users : [],
      total: typeof res?.total === 'number' ? res.total : 0,
      availableCount: typeof res?.availableCount === 'number' ? res.availableCount : null,
      cityStatus: res?.cityStatus,
      hasMeta: true
    };
  }

  // Сколько анкет видно всего (на карту приходят только самые активные)
  // С фильтрами — сколько людей под них подходит (для «Показать (N)» в шторке)
  async getNearbyCount(params?: { goal?: string; surface?: 'people' | 'map'; scope?: 'city' | 'all'; filters?: Record<string, string> }): Promise<{ total: number; all: number; cityStatus?: CityStatus }> {
    const query = new URLSearchParams(params?.filters);
    if (params?.goal && params.goal !== 'all') query.set('goal', params.goal);
    if (params?.surface === 'people') query.set('surface', params.surface);
    if (params?.scope === 'all') query.set('scope', 'all');
    const qs = query.toString();
    const r = await this.request<{ total: number; all?: number; cityStatus?: CityStatus }>(`/users/nearby-count${qs ? `?${qs}` : ''}`);
    return { total: Number(r?.total) || 0, all: Number(r?.all) || 0, cityStatus: r?.cityStatus };
  }

  async getMapUsers(params?: { goal?: string; lat?: number; lng?: number; radiusKm?: number }): Promise<UserProfile[]> {
    return this.getNearbyUsers(params);
  }

  // Своя метка на карте: точка, где тебя видят другие; null — вернуть случайное смещение 500-800 м
  async setShownLocation(coordinates: [number, number] | null): Promise<{ shownCoordinates: [number, number]; locationManual: boolean }> {
    return this.request('/users/shown-location', { method: 'POST', body: JSON.stringify(coordinates ? { coordinates } : { reset: true }) });
  }

  async updateProfile(data: {
    questionnaire?: Questionnaire;
    name?: string;
    firstName?: string;
    age?: number | string;
    gender?: Gender;
    preferredGender?: PreferredGender;
    preferredAgeRange?: { min: number; max: number };
    openToSerious?: boolean;
    openToCasual?: boolean;
    casualPace?: import('../types').CasualPace;
    photoOnly?: boolean;
    bio?: string;
    goal?: ActivityGoal;
    goals?: ActivityGoal[];
    customGoal?: string;
    goesWith?: string;
    digest?: string;
    isEmpath?: boolean;
    avatarUrl?: string;
    areaName?: string;
    frequentCityIds?: string[];
    cityId?: string;
    cityName?: string;
    cityCoords?: [number, number];
    isTourist?: boolean;
    coordinates?: [number, number];
    isProfileActive?: boolean;
    mapHidden?: boolean;
    resumeOffMap?: boolean;
    isGuide?: boolean;
    guideAbout?: string;
    photos?: string[];
    ageConfirmed?: boolean;
    genderConfirmed?: boolean;
  }): Promise<any> {
    try {
      return await this.request<any>('/users/profile', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    } catch (err: any) {
      if (err.message?.includes('404')) {
        return await this.request<any>('/users/profile', {
          method: 'PUT',
          body: JSON.stringify(data)
        });
      }
      throw err;
    }
  }

  async blockUser(targetTelegramId: number): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/users/block', {
      method: 'POST',
      body: JSON.stringify({ blockedTelegramId: targetTelegramId, targetTelegramId })
    });
  }

  // ==========================================
  // ЛАЙКИ / ДИЗЛАЙКИ / МЭТЧИ
  // ==========================================

  // «Пропустить» свайпом: вернётся через 3 дня; undo — вернуть сразу
  async skipUser(telegramId: number, undo = false): Promise<void> {
    await this.request(`/users/${telegramId}/skip`, { method: 'POST', body: JSON.stringify({ undo }) });
  }

  async declineWave(targetTelegramId: number): Promise<void> {
    await this.request('/reactions/decline', { method: 'POST', body: JSON.stringify({ targetTelegramId }) });
  }

  async reactToUser(
    targetTelegramId: number,
    type: 'like' | 'dislike'
  ): Promise<{ success: boolean; isMatch: boolean; user?: UserProfile; firstMove?: 'me' | 'them' | null }> {
    return this.request('/reactions', {
      method: 'POST',
      body: JSON.stringify({ targetTelegramId, type })
    });
  }

  // «Отменить» в «На связи»: снять свой 👋
  // «✍️ Что написать»: три готовые фразы для человека «На связи»
  async getHello(friendId: number): Promise<{ friend: { telegramId: number; firstName: string; username: string; avatarUrl?: string }; phrases: string[]; firstMove: 'me' | 'them' | null }> {
    return this.request(`/hello/${friendId}`);
  }
  pickHello(friendId: number) {
    return this.request(`/hello/${friendId}/pick`, { method: 'POST', keepalive: true }, true).catch(() => {});
  }

  // «Готово, проверь»: сервер спрашивает @username у Telegram (initData в открытом приложении старый)
  async checkUsername(): Promise<{ username: string | null }> {
    return this.request('/users/me/username-check', { method: 'POST' });
  }
  // Шторки перед первым 👋 — для статистики
  waveGateEvent(event: 'gender_shown' | 'gender_done' | 'username_shown' | 'username_done' | 'left') {
    this.request('/users/me/wave-gate', { method: 'POST', body: JSON.stringify({ event }) }, true).catch(() => {});
  }

  async unmatchUser(targetTelegramId: number): Promise<void> {
    await this.request('/reactions/unmatch', { method: 'POST', body: JSON.stringify({ targetTelegramId }) });
  }

  // Места по вайбу и советы людей к ним
  async getPlaces(scope?: 'city' | 'all'): Promise<PlaceItem[]> {
    return this.request(`/places${scope === 'all' ? '?scope=all' : ''}`);
  }

  // 🔖 Сохранить место / убрать из сохранённых
  async toggleSavePlace(placeId: string): Promise<{ saved: boolean }> {
    return this.request(`/places/${placeId}/save`, { method: 'POST' });
  }

  // Места, скрытые «Неинтересно» — для списка в анкете
  async getHiddenPlaces(): Promise<PlaceItem[]> {
    return this.request('/places/hidden');
  }

  // «Неинтересно»: скрыть место из ленты (hidden = false — вернуть)
  async hidePlace(placeId: string, hidden = true): Promise<{ hidden: boolean }> {
    return this.request(`/places/${placeId}/hide`, { method: 'POST', body: JSON.stringify({ hidden }) });
  }

  // Сходки, скрытые «Неинтересно» — для списка в анкете
  async getHiddenEvents(): Promise<AppEvent[]> {
    return this.request('/events/hidden');
  }

  // «Неинтересно»: скрыть сходку из ленты (hidden = false — вернуть)
  async hideEvent(eventId: string, hidden = true): Promise<{ hidden: boolean }> {
    return this.request(`/events/${eventId}/hide`, { method: 'POST', body: JSON.stringify({ hidden }) });
  }

  async getPlaceTips(placeId: string): Promise<PlaceTipItem[]> {
    return this.request(`/places/${placeId}/tips`);
  }

  async addPlaceTip(placeId: string, text: string): Promise<{ success: boolean; tip: PlaceTipItem }> {
    return this.request(`/places/${placeId}/tips`, { method: 'POST', body: JSON.stringify({ text }) });
  }

  async deletePlaceTip(tipId: string): Promise<{ success: boolean }> {
    return this.request(`/places/tips/${tipId}/delete`, { method: 'POST' });
  }

  // Жалоба на анкету или сходку — уходит модератору
  async report(targetType: 'user' | 'event', targetId: string | number, reason: string, comment: string) {
    return this.request<{ success:boolean; caseId?:string;duplicate?:boolean }>('/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, reason, comment })
    });
  }

  // Новости проекта (автор пишет их боту командой /news)
  // Шкала донатов: всего собрано и сколько из этого в котёл для пользователей (автор обновляет через /fund),
  // переводы приютам (/sent) и сколько кофе разыграли организаторам
  async getFund(): Promise<Fund> {
    return this.request('/fund');
  }

  // Экран «Спасибо» после перевода: значок в анкете и разрешение сказать спасибо по имени
  async markAlreadySupporting(): Promise<void> {
    await this.request("/support/already", { method: "POST" });
  }

  async sendSupportFeedback(answer: string): Promise<void> {
    await this.request("/support/feedback", { method: "POST", body: JSON.stringify({ answer }) });
  }

  async sendDonateThanks(badge: boolean, thanks: boolean): Promise<{ success: boolean }> {
    return this.request('/fund/thanks', { method: 'POST', body: JSON.stringify({ badge, thanks }) });
  }

  announcement(id:string, action:'state'|'claim'|'open') {
    return this.request<{show:boolean;opened:boolean}>('/announcements', {method:'POST', body:JSON.stringify({id,action})},true);
  }

  async getNews(): Promise<NewsItem[]> {
    return this.request('/news');
  }

  // Короткая запись автора для строки подсказок (/tip — в конце, /tiptop — первой) или null
  async getTip(): Promise<{ id: string; text: string; first?: boolean } | null> {
    return this.request('/tip');
  }

  // Опрос автора (или null) — итоги приходят только после своего голоса
  async getPoll(): Promise<PollData | null> {
    return this.request('/poll');
  }

  async votePoll(pollId: string, options: string[], custom?: string): Promise<PollData> {
    return this.request('/poll/vote', { method: 'POST', body: JSON.stringify({ pollId, options, custom }) });
  }

  async sendMeetupSurvey(submissionId: string, reasonKeys: string[], suggestion: string): Promise<void> {
    await this.request('/meetup-survey', {
      method: 'POST',
      body: JSON.stringify({ submissionId, reasonKeys, suggestion })
    });
  }

  // Сериал «Не Одна Дома»: что я посмотрел, сердечки по сериям
  async getSerial(): Promise<{
    seen: Record<number, { maxFrame: number; frames: number; liked: boolean; answer?: string; wished?: boolean }>;
    hearts: Record<number, number>;
    answers?: Record<number, Record<string, number>>;
  }> {
    return this.request('/serial', {}, true);
  }

  async serialView(ep: number, frame: number, frames: number, source: string): Promise<void> {
    await this.request(`/serial/${ep}/view`, { method: 'POST', body: JSON.stringify({ frame, frames, source }) }, true);
  }

  async serialLike(ep: number, liked: boolean): Promise<{ hearts: number }> {
    return this.request(`/serial/${ep}/like`, { method: 'POST', body: JSON.stringify({ liked }) }, true);
  }

  // Вопрос в конце серии: ответ (один раз) и как ответили все
  async serialAnswer(ep: number, option: string): Promise<{ answer: string; answers: Record<string, number> }> {
    return this.request(`/serial/${ep}/answer`, { method: 'POST', body: JSON.stringify({ option }) }, true);
  }

  async serialWished(ep: number): Promise<void> {
    await this.request(`/serial/${ep}/wished`, { method: 'POST' }, true);
  }

  async serialTry(ep: number): Promise<void> {
    await this.request(`/serial/${ep}/try`, { method: 'POST' }, true);
  }

  // Ссылка на оплату звёздами Telegram
  async createDonateInvoice(stars: number): Promise<{ url: string }> {
    return this.request('/donate/invoice', {
      method: 'POST',
      body: JSON.stringify({ stars })
    });
  }

  // «⚡ Хочу сейчас»: hours > 0 — включить на столько часов, 0 — выключить
  // «🫂 Хочется поныть» на несколько часов (0 — выключить)
  async setVent(hours: number): Promise<{ success: boolean; ventUntil: string | null }> {
    return this.request('/users/vent', { method: 'POST', body: JSON.stringify({ hours }) });
  }

  async setLiveStatus(
    want: string,
    offer: string,
    hours: number,
    alsoWantNow = true
  ): Promise<{ liveStatus: LiveStatus | null; availableUntil?: string | null; pendingReview?: true }> {
    return this.request('/users/live-status', { method: 'POST', body: JSON.stringify({ want, offer, hours, alsoWantNow }) });
  }

  async setAvailable(hours: number): Promise<{ success: boolean; availableUntil: string | null }> {
    return this.request('/users/available', {
      method: 'POST',
      body: JSON.stringify({ hours })
    });
  }

  async getInbox(): Promise<{ likedMe: UserProfile[]; matches: UserProfile[] }> {
    return this.request('/reactions/inbox');
  }

  async unblockUser(targetTelegramId: number): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/users/unblock', {
      method: 'POST',
      body: JSON.stringify({ targetTelegramId })
    });
  }

  // ==========================================
  // СОБЫТИЯ / СХОДКИ (EVENTS)
  // ==========================================

  // Фото сходки или анкеты: сжатое фото → id на сервере
  async uploadPhoto(dataUrl: string): Promise<{ id: string }> {
    const res = await this.request<{ id: string }>('/photos', { method: 'POST', body: JSON.stringify({ dataUrl }) });
    if (!res?.id) throw new Error('upload failed');
    return res;
  }

  // Воронка формы «Собрать сходку»: шаги без ожидания ответа
  trackInvitation(origin: import('../types').InvitationOrigin, step: 'seen' | 'clicked' | 'form_opened') {
    void this.request('/metrics/invitations', {
      method: 'POST', keepalive: true, body: JSON.stringify({ ...origin, step })
    }, true).catch(() => {});
  }

  trackMeetupForm(data: {
    sessionId: string;
    step: 'opened' | 'template' | 'published' | 'closed' | 'error';
    template?: string;
    source?: MeetupFormSource;
    closedAt?: 'pick' | 'form';
    missing?: string[];
    error?: string;
  }) {
    this.request('/metrics/meetup-form', { method: 'POST', body: JSON.stringify(data) }).catch(() => {});
  }

  async getMeetupChat(eventId: string, kind: MeetupChatKind, askerId?: number, before?: string, quiet = false, peek = false): Promise<MeetupChatData> {
    const params = new URLSearchParams({ kind });
    if (peek) params.set('peek', '1');
    if (askerId !== undefined) params.set('askerId', String(askerId));
    if (before) params.set('before', before);
    return this.request(`/events/${encodeURIComponent(eventId)}/chat?${params}`, {}, quiet);
  }

  async sendMeetupChatMessage(eventId: string, kind: MeetupChatKind, text: string, clientId: string, askerId?: number, replyToId?: string): Promise<{ message: import('../types').MeetupChatMessage } | undefined> {
    return this.request(`/events/${encodeURIComponent(eventId)}/chat`, {
      method: 'POST',
      body: JSON.stringify({ kind, text, clientId, askerId, ...(replyToId ? { replyToId } : {}) })
    });
  }

  async toggleMeetupChatReaction(eventId: string, messageId: string, kind: MeetupChatKind, emoji: string, askerId?: number): Promise<{ reactions: { emoji: string; count: number; mine: boolean }[] }> {
    return this.request(`/events/${encodeURIComponent(eventId)}/chat/messages/${encodeURIComponent(messageId)}/react`, {
      method: 'POST',
      body: JSON.stringify({ kind, emoji, askerId })
    });
  }

  async getMeetupChatsSummary(quiet = false): Promise<import('../types').MeetupChatsSummary> {
    return this.request('/meetup-chats/summary', {}, quiet);
  }

  // Личный чат 1 на 1 внутри ГУЛЯЙ!
  async getDirectChatsSummary(quiet = false): Promise<import('../types').DirectChatsSummary> {
    return this.request('/chats/summary', {}, quiet);
  }

  async getDirectChat(peerId: number, before?: string, quiet = false, peek = false): Promise<import('../types').DirectChatData> {
    const params = new URLSearchParams();
    if (before) params.set('before', before);
    if (quiet) params.set('quiet', '1');
    if (peek) params.set('peek', '1');
    const qs = params.toString();
    return this.request(`/chats/${peerId}${qs ? `?${qs}` : ''}`, {}, quiet);
  }

  async sendDirectChatMessage(peerId: number, text: string, clientId: string, replyToId?: string, confirmRepeatedOpening = false): Promise<{ message: import('../types').DirectChatMessage | null }> {
    return this.request(`/chats/${peerId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, clientId, replyToId, ...(confirmRepeatedOpening ? { confirmRepeatedOpening } : {}) })
    });
  }

  async toggleDirectChatReaction(peerId: number, messageId: string, emoji: string): Promise<{ reactions: { emoji: string; count: number; mine: boolean }[] }> {
    return this.request(`/chats/${peerId}/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji })
    });
  }

  async reportDirectChat(peerId: number, reason: string, comment: string,messageId?:string): Promise<{ success: boolean;caseId?:string;duplicate?:boolean }> {
    return this.request(`/chats/${peerId}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason, comment,messageId })
    });
  }

  async answerDirectChatAnyaNote(peerId: number, choice: 0 | 1): Promise<{ anyaNote: import('../types').AnyaChatNoteView }> {
    return this.request(`/chats/${peerId}/anya-answer`, {
      method: 'POST',
      body: JSON.stringify({ choice })
    });
  }

  async nextDirectChatAnyaNote(peerId: number): Promise<{ anyaNote: import('../types').AnyaChatNoteView }> {
    return this.request(`/chats/${peerId}/anya-next`, {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async answerDirectChatAnyaVibe(
    peerId: number,
    answer: import('../types').AnyaVibeChoice
  ): Promise<{ anyaNote: import('../types').AnyaChatNoteView }> {
    return this.request(`/chats/${peerId}/anya-vibe`, {
      method: 'POST',
      body: JSON.stringify({ answer })
    });
  }

  // «Написать участникам»: бот перешлёт сообщение организатора всем, кто записан
  async messageEventParticipants(eventId: string, text: string): Promise<{ sent: number; total: number }> {
    return this.request(`/events/${eventId}/message`, { method: 'POST', body: JSON.stringify({ text }) });
  }

  // «Предложи место»: ссылка из Яндекс Карт или название с адресом (в других городах сразу публикуется в «Места»)
  async suggestPlace(
    text: string,
    category?: string,
    context?: string,
    extra?: { description?: string; coords?: [number, number] | null }
  ): Promise<{ ok: boolean; name: string; published?: boolean; placeId?: string | null }> {
    const res = await this.request<{ ok: boolean; name: string; published?: boolean; placeId?: string | null }>('/places/suggest', {
      method: 'POST',
      body: JSON.stringify({
        text,
        category,
        context,
        ...(extra?.description ? { description: extra.description } : {}),
        ...(extra?.coords ? { coords: extra.coords } : {})
      })
    });
    if (res.published && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gulyai:places-changed'));
    }
    return res;
  }

  // Человек разрешил боту писать — бот пришлёт приветствие, чтобы появился диалог
  async reportBotAccess(allowed: boolean): Promise<void> {
    await this.request('/users/bot-access', { method: 'POST', body: JSON.stringify({ allowed }) });
  }

  // Удалить себя из приложения
  async deleteAccount(): Promise<void> {
    await this.request('/users/me', { method: 'DELETE' });
  }

  async plusSearch(filters: import('../plus/search').SearchFilters, countOnly: boolean, signal?: AbortSignal) {
    return this.request<import('../plus/search').SearchResponse>('/plus/search', {
      method: 'POST', body: JSON.stringify({ ...filters, countOnly }), signal
    }, true);
  }

  // Одна анкета по ссылке из сообщения бота
  async getPublicUser(telegramId: number | string, fromPlus = false): Promise<UserProfile> {
    return this.request<UserProfile>(`/users/${telegramId}/public${fromPlus ? '?from=plus' : ''}`);
  }
  // «Кто ещё хочет»: участники группы совпадения
  // Карточки, которые уже посмотрели в «Людях» — сервер опустит их ниже
  async markPeopleSeen(ids: number[]): Promise<void> {
    await this.request('/users/seen', { method: 'POST', body: JSON.stringify({ ids }) });
  }

  // «Тоже хотят»: все с таким же желанием и моя группа совпадения
  // window и placeId — из счётчика «76 человек хотят на кофе на неделе»: только это окно и место
  async getWishKindPeople(
    kind: string,
    sport?: string,
    exact?: { window?: string; placeId?: string | null }
  ): Promise<{ kind: string; name: string; emoji: string; people: UserProfile[]; wishGroupId: string | null; eventId: string | null }> {
    const q = new URLSearchParams();
    if (sport) q.set('sport', sport);
    if (exact?.window) q.set('window', exact.window);
    if (exact?.placeId) q.set('placeId', exact.placeId);
    const qs = q.toString();
    return this.request(`/wishes/kind/${encodeURIComponent(kind)}/people${qs ? `?${qs}` : ''}`);
  }

  async getWishGroupMembers(groupId: string): Promise<{ members: UserProfile[]; eventId: string | null; askingPlace?: boolean; placeName?: string | null }> {
    return this.request(`/wishes/groups/${groupId}/members`);
  }

  // Предложить место группе «Хочу сходить»: место подставится во встречу и попадёт в «Места»
  async suggestGroupPlace(
    groupId: string,
    text: string,
    extra?: { description?: string; coords?: [number, number] | null }
  ): Promise<{ ok: boolean; published?: boolean; message: string }> {
    const res = await this.request<{ ok: boolean; published?: boolean; message: string }>(`/wishes/groups/${groupId}/place`, {
      method: 'POST',
      body: JSON.stringify({
        text,
        ...(extra?.description ? { description: extra.description } : {}),
        ...(extra?.coords ? { coords: extra.coords } : {})
      })
    });
    if (res.published && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gulyai:places-changed'));
    }
    return res;
  }

  // «Хочу сходить»
  async boardgamePilot(input: { action: 'load' | 'sync'; statusOnly?: boolean } | { action: 'open'; eventId: string; statusOnly?: boolean } | { action: 'answer'; eventId: string; attended: boolean }) {
    return this.request<{
      draft?: { at: string; placeId?: string };
      eventIds?: string[];
      checkIn?: { id: string; at: string; title: string };
      outcomes?: Array<'wish_joined' | 'wish_cancelled' | 'wish_attended'>;
      first?: boolean;
      saved?: boolean;
    }>('/wishes/boardgames', { method: 'POST', body: JSON.stringify(input) }, true);
  }

  async getWishes(): Promise<{ mine: WishItem[]; summary: WishSummaryItem[]; windowCounts?: Pick<WishSummaryItem, 'kind' | 'sport' | 'timeWindow' | 'count'>[]; totalActive?: number; kindCounts?: Record<string, number>; maxActive: number; proposeAt?: number; stats?: MeetupStats }> {
    return this.request('/wishes');
  }
  async createWish(data: { kind: string; sport?: string | null; timeWindow: WishWindow; placeId?: string | null }): Promise<{ wish: WishItem; sameCount: number }> {
    return this.request('/wishes', { method: 'POST', body: JSON.stringify(data) });
  }
  async cancelWish(id: string): Promise<void> {
    await this.request(`/wishes/${id}`, { method: 'DELETE' });
  }

  // Еженедельная карточка Ани «Когда тебя можно позвать погулять?»
  async getAnyaWeeklyPlan(): Promise<AnyaWeeklyPlanResponse> {
    return this.request('/anya/weekly-plan');
  }
  async saveAnyaWeeklyPlan(data: {
    when: AnyaWeeklyWhen;
    customDates?: string[];
    timeSlots?: AnyaWeeklyTimeSlot[];
    mood?: AnyaWeeklyMood;
    comfort?: AnyaWeeklyComfort;
  }): Promise<AnyaWeeklyPlanResponse & { wishCreated?: boolean }> {
    return this.request('/anya/weekly-plan', { method: 'POST', body: JSON.stringify(data) });
  }
  async setAnyaWeeklyNotify(enabled: boolean): Promise<{ plan: AnyaWeeklyPlan }> {
    return this.request('/anya/weekly-plan/notify', { method: 'POST', body: JSON.stringify({ enabled }) });
  }
  async markAnyaWeeklyMatchesSeen(eventIds: string[]): Promise<void> {
    if (!eventIds.length) return;
    await this.request('/anya/weekly-plan/seen', { method: 'POST', body: JSON.stringify({ eventIds }) });
  }
  async trackAnyaWeeklyBotOpen(eventId: string): Promise<void> {
    if (!eventId) return;
    await this.request('/anya/weekly-plan/bot-open', { method: 'POST', body: JSON.stringify({ eventId }) });
  }

  // Шаблоны сходок: «Кофе и поболтать», «Кино»…
  async getEventTemplates(): Promise<EventTemplate[]> {
    return this.request<EventTemplate[]>('/event-templates');
  }

  async getEvents(params?: {
    category?: string;
    scope?: 'city' | 'all';
    moderation?: boolean;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  }): Promise<AppEvent[]> {
    const query = new URLSearchParams();
    if (params?.category && params.category !== 'all') query.set('category', params.category);
    if (params?.scope === 'all') query.set('scope', 'all');
    if (params?.moderation) query.set('moderation', '1');
    if (params?.lat) query.set('lat', params.lat.toString());
    if (params?.lng) query.set('lng', params.lng.toString());
    if (params?.radiusKm) query.set('radiusKm', params.radiusKm.toString());

    const queryString = query.toString() ? `?${query.toString()}` : '';
    return this.request<AppEvent[]>(`/events${queryString}`);
  }

  // Одна сходка по прямой ссылке из бота или от друга (в любом городе Беларуси)
  async getEventById(eventId: string): Promise<AppEvent | null> {
    try {
      return await this.request<AppEvent>(`/events/${encodeURIComponent(eventId)}`);
    } catch (err: any) {
      if (err?.status === 404 && !err?.data?.error) {
        // Запасной путь, если сервер ещё не обновился до GET /api/events/:id
        const all = await this.getEvents({ scope: 'all' }).catch(() => [] as AppEvent[]);
        return all.find((e) => String(e.id) === String(eventId)) || null;
      }
      if (err?.status === 404) return null;
      throw err;
    }
  }

  // «Прошедшие» в «⭐ Мои»: последние свои сходки за три месяца, новые сверху
  async getPastMine(): Promise<AppEvent[]> {
    return this.request<AppEvent[]>('/events/past-mine', {}, true);
  }

  async getLikedEvents(): Promise<AppEvent[]> {
    return this.request<AppEvent[]>('/events/liked', {}, true);
  }

  async meetupInterest(id:string, action:'off'|'remind'|'seat'|'view'|'open') {
    return this.request<{watch:AppEvent['watch'];at:number}>(`/events/${encodeURIComponent(id)}/interest`,
      {method:'POST',body:JSON.stringify({action})},true);
  }

  async setMeetupTimeRequest(
    id: string,
    payload: { slot: import('../types').TimeRequestSlot | null; note?: string; notify?: boolean }
  ) {
    return this.request<{ myTimeRequest: import('../types').MyTimeRequest | null; timeRequestsCount: number }>(
      `/events/${encodeURIComponent(id)}/time-request`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  }

  async setEventLike(eventId: string, liked: boolean): Promise<{ isLiked: boolean; likesCount: number }> {
    return this.request(`/events/${eventId}/like`, { method: 'POST', body: JSON.stringify({ liked }) }, true);
  }

  // «Организаторы месяца»: кто за последние 30 дней провёл больше всего сходок
  async getMonthHosts(): Promise<MonthHost[]> {
    const r = await this.request<{ hosts: MonthHost[] }>('/hosts/month', {}, true);
    return r.hosts || [];
  }

  async createEvent(data: EventPayload): Promise<AppEvent> {
    return this.request<AppEvent>('/events', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  /**
   * Обновить существующее событие (редактирование автором)
   */
  async updateEvent(eventId: string, data: Partial<EventPayload>): Promise<AppEvent> {
    try {
      return await this.request<AppEvent>(`/events/${eventId}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
    } catch (err: any) {
      // Резервный POST на случай блокировки PUT хостингом
      if (err.message?.includes('404')) {
        return await this.request<AppEvent>(`/events/${eventId}`, {
          method: 'POST',
          body: JSON.stringify(data)
        });
      }
      throw err;
    }
  }

  /**
   * Удалить событие (только автор)
   */
  async deleteEvent(eventId: string): Promise<{ success: boolean; message: string }> {
    try {
      return await this.request<{ success: boolean; message: string }>(`/events/${eventId}`, {
        method: 'DELETE'
      });
    } catch (err: any) {
      if (err.message?.includes('404')) {
        return await this.request<{ success: boolean; message: string }>(`/events/${eventId}/delete`, {
          method: 'POST'
        });
      }
      throw err;
    }
  }

  // Организатор не сможет пойти: сходка переходит первому записавшемуся, организатор выходит из списка
  async handoverEvent(eventId: string): Promise<{ success: boolean; newHost: string; event: AppEvent }> {
    return this.request(`/events/${eventId}/handover`, { method: 'POST' });
  }

  // Настоящий автор из Threads просит передать внешнюю карточку встречи в своё управление
  async claimExternalEvent(eventId: string, handle?: string): Promise<{ ok: boolean; event: AppEvent }> {
    return this.request(`/events/${encodeURIComponent(eventId)}/claim`, {
      method: 'POST',
      body: JSON.stringify({ ...(handle ? { handle } : {}) })
    });
  }

  // Подписка «🔔 Звать меня на новые встречи этого автора»
  async toggleHostFollow(hostId: number, on?: boolean): Promise<{ following: boolean; followers: number }> {
    return this.request(`/hosts/${encodeURIComponent(String(hostId))}/follow`, {
      method: 'POST',
      body: JSON.stringify(typeof on === 'boolean' ? { on } : {})
    });
  }

  async getFollowingHosts(): Promise<{ hosts: { telegramId: number; name: string; avatarUrl: string }[] }> {
    return this.request('/hosts/following', {}, true);
  }

  // Карта спроса: сколько активных минчан за 7/14 дней подходят под категорию и цену + удобные районы
  async getDemandPreview(params: { category: string; price?: string | number; isPaid?: boolean; donation?: boolean; dateTime?: string }): Promise<DemandPreviewData> {
    const q = new URLSearchParams();
    q.set('category', params.category || 'other');
    if (params.price !== undefined && params.price !== '') q.set('price', String(params.price));
    if (params.isPaid !== undefined) q.set('isPaid', String(params.isPaid));
    if (params.donation !== undefined) q.set('donation', String(params.donation));
    if (params.dateTime) q.set('dateTime', params.dateTime);
    return this.request(`/smart-gather/demand?${q.toString()}`, {}, true);
  }

  // Персональная полка «🎯 Подобрано под твои интересы» и выпуск «Тёплой газеты»
  async getForYouEvents(opts?: { more?: boolean; excludeIds?: string[]; limit?: number }): Promise<{ items: ForYouItem[]; unseenCount: number }> {
    const q = new URLSearchParams();
    if (opts?.more) q.set('more', '1');
    if (opts?.limit) q.set('limit', String(opts.limit));
    if (opts?.excludeIds?.length) q.set('exclude', opts.excludeIds.slice(0, 100).join(','));
    const qs = q.toString() ? `?${q.toString()}` : '';
    return this.request(`/smart-gather/for-you${qs}`, {}, true);
  }

  // Быстрое сохранение тем и бюджета прямо из «Тёплой газеты»
  async saveSmartTaste(payload: { activities?: string[]; budget?: string[] }): Promise<{ ok: boolean; saved?: boolean; questionnaire?: Questionnaire }> {
    return this.request('/smart-gather/taste', { method: 'POST', body: JSON.stringify(payload) });
  }

  async sendForYouFeedback(
    eventId: string,
    action: 'like' | 'hide' | 'undo_hide'
  ): Promise<{ ok: boolean; isLiked?: boolean; likesCount?: number; hidden?: boolean }> {
    return this.request(
      `/smart-gather/${encodeURIComponent(eventId)}/feedback`,
      { method: 'POST', body: JSON.stringify({ action }) },
      true
    );
  }

  markForYouSeen(): void {
    this.request('/smart-gather/seen', { method: 'POST' }, true).catch(() => {});
  }

  markForYouOpened(eventId: string): void {
    this.request(`/smart-gather/${encodeURIComponent(eventId)}/open`, { method: 'POST' }, true).catch(() => {});
  }

  getSmartInvite(id: string): Promise<{ single: boolean; items: Array<Pick<ForYouItem, 'event' | 'reason'>> }> {
    return this.request(`/smart-gather/invites/${encodeURIComponent(id)}`, { method: 'POST' }, true);
  }

  getWishMeetups(id: string): Promise<{ items: AppEvent[]; watching: boolean; sent: boolean; attempted: boolean }> {
    return this.request(`/smart-gather/wish/${encodeURIComponent(id)}`, {}, true);
  }

  setWishMeetupWatch(id: string, enabled: boolean): Promise<{ watching: boolean; sent: boolean; attempted: boolean }> {
    return this.request(`/smart-gather/wish/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ enabled }) }, true);
  }

  markWishMeetupOpened(id: string, eventId: string): void {
    this.request(`/smart-gather/wish/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ opened: eventId }) }, true).catch(() => {});
  }

  markSmartInvite(eventId: string, action: 'open' | 'legacy_open' | 'join_click'): void {
    this.request(
      `/smart-gather/${encodeURIComponent(eventId)}/invite-action`,
      { method: 'POST', body: JSON.stringify({ action }) },
      true
    ).catch(() => {});
  }

  // Включить или запросить «Умный сбор» для уже опубликованной коммерческой сходки
  async requestSmartGather(eventId: string): Promise<{ ok: boolean; activated?: boolean; event: AppEvent }> {
    return this.request(`/smart-gather/${encodeURIComponent(eventId)}/request`, { method: 'POST' });
  }

  // Админ принудительно запускает Умный сбор для сходки
  async adminRunSmartGather(eventId: string): Promise<{ ok: boolean; matchedCount: number; event: AppEvent }> {
    return this.request(`/smart-gather/${encodeURIComponent(eventId)}/admin-run`, { method: 'POST' });
  }

  // Модератор удаляет чужую сходку; reason — его текст организатору
  async adminDeleteEvent(eventId: string, reason: string): Promise<{ success: boolean }> {
    return this.request(`/events/${eventId}/delete`, { method: 'POST', body: JSON.stringify({ reason }) });
  }

  // «👯 Пойдём на сходку вместе»: куда позвать знакомого из «На связи»
  async getBuddyOptions(friendId: number): Promise<BuddyOptions> {
    return this.request(`/buddies/${friendId}/options`);
  }

  // «👯 Позвать с собой» в карточке сходки: кого из «На связи» можно позвать
  async getEventBuddies(eventId: string): Promise<EventBuddies> {
    return this.request(`/events/${eventId}/buddies`);
  }

  async sendBuddyInvite(eventId: string, toId: number, source: 'people' | 'event' | 'match'): Promise<{ delivered: boolean; warning?: string; event: AppEvent; left: number }> {
    return this.request('/buddies/invite', { method: 'POST', body: JSON.stringify({ eventId, toId, source }) });
  }

  // Записаться или поменять, с кем идёшь (повторный вызов обновляет запись)
  async joinEvent(eventId: string, options: { guests: number; withKids: boolean; entryPoint?: 'bottom_notice' | 'smart_gather_bot' } = { guests: 0, withKids: false }): Promise<{ success: boolean; event: AppEvent }> {
    return this.request<{ success: boolean; event: AppEvent }>(`/events/${eventId}/join`, {
      method: 'POST',
      body: JSON.stringify(options)
    });
  }

  // via: 'bot' — отменили по кнопке «Отменить» из сообщения бота (сервер запоминает, кто и откуда отменил)
  async leaveEvent(eventId: string, via: 'app' | 'bot' = 'app'): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(`/events/${eventId}/leave`, {
      method: 'POST',
      body: JSON.stringify({ via })
    });
  }

  // Организатор отказывает участнику; reason — по желанию, уйдёт человеку в бот
  async removeParticipant(eventId: string, telegramId: number, reason: string): Promise<AppEvent> {
    return this.request<AppEvent>(`/events/${eventId}/remove`, { method: 'POST', body: JSON.stringify({ telegramId, reason }) });
  }

  // «По записи»: организатор подтверждает запись и/или меняет, сколько человек
  async updateParticipant(eventId: string, telegramId: number, data: { approve?: boolean; people?: number }): Promise<AppEvent> {
    return this.request<AppEvent>(`/events/${eventId}/participant`, { method: 'POST', body: JSON.stringify({ telegramId, ...data }) });
  }

  // Организатор отмечает «Не пришёл(ла)» (или снимает отметку)
  async markNoShow(eventId: string, telegramId: number, noShow: boolean): Promise<AppEvent> {
    return this.request<AppEvent>(`/events/${eventId}/noshow`, { method: 'POST', body: JSON.stringify({ telegramId, noShow }) });
  }

  // «Кто пришёл» → «Готово»: организатор проверил список
  async confirmAttendance(eventId: string): Promise<AppEvent> {
    return this.request<AppEvent>(`/events/${eventId}/attendance`, { method: 'POST' });
  }

  // «Сходки рядом»: настройки из анкеты сохраняются сразу
  async saveNearbySettings(data: { on: boolean; perDay: number; radiusKm: number }): Promise<{ on: boolean; perDay: number; radiusKm: number; hasPoint: boolean }> {
    return this.request('/users/nearby-settings', { method: 'POST', body: JSON.stringify(data) });
  }

  // Открыли сходку по кнопке из приглашения «Сходки рядом» — для статистики
  async nearbyOpened(id: string): Promise<void> {
    await this.request('/nearby/opened', { method: 'POST', body: JSON.stringify({ id }) });
  }

  // «✅ Точно приду»
  async confirmEvent(eventId: string): Promise<AppEvent> {
    return this.request<AppEvent>(`/events/${eventId}/confirm`, { method: 'POST' });
  }

  async toggleJoinEvent(eventId: string, isCurrentlyJoined?: boolean): Promise<any> {
    if (isCurrentlyJoined) {
      return this.leaveEvent(eventId);
    } else {
      return this.joinEvent(eventId);
    }
  }

  // ==========================================
  // МИНИ-ИГРЫ
  // ==========================================

  // Встать в поиск случайного соперника (или вернуться в уже идущую партию)
  async gameSearch(incognito: boolean, targetGender: GameTargetGender = 'any'): Promise<GameView> {
    return this.request<GameView>('/games/search', {
      method: 'POST',
      body: JSON.stringify({ incognito, targetGender: incognito ? 'any' : targetGender })
    });
  }

  // toTelegramId — позвать человека из «На связи»: бот напишет ему сам (delivered — дошло ли)
  async gameInvite(incognito: boolean, toTelegramId?: number): Promise<GameView & { delivered?: boolean }> {
    return this.request('/games/invite', { method: 'POST', body: JSON.stringify({ incognito, toTelegramId }) });
  }

  // После партии из «На связи» нажали «Написать»
  gameWrote(id: string, game: 'five' | 'sea') {
    return this.request(`/${game === 'sea' ? 'sea' : 'games'}/${id}/wrote`, { method: 'POST', keepalive: true }, true).catch(() => {});
  }

  async gameJoin(code: string, incognito: boolean): Promise<GameView> {
    return this.request<GameView>(`/games/join/${encodeURIComponent(code)}`, { method: 'POST', body: JSON.stringify({ incognito }) });
  }

  async gameMine(): Promise<GameView[]> {
    return this.request<GameView[]>('/games/mine');
  }

  // wait — долгий опрос: сервер ответит, когда в партии что-то поменяется после версии since (или через 25 секунд)
  async gameGet(id: string, opts: { since?: number; wait?: boolean; signal?: AbortSignal } = {}): Promise<GameView> {
    const q = opts.wait ? `?wait=1&since=${opts.since ?? 0}` : '';
    return this.request<GameView>(`/games/${id}${q}`, { signal: opts.signal }, Boolean(opts.wait));
  }

  // Сыграли с ботом — для статистики автора и своих побед
  gameBotPlayed(won: boolean): void {
    this.request('/games/bot-played', { method: 'POST', body: JSON.stringify({ won }) }).catch(() => {});
  }

  // Мои победы и рекорды в играх, рейтинг дня по трактору
  async gameSummary(): Promise<GameSummary> {
    return this.request<GameSummary>('/games/summary', {}, true);
  }

  // «Трактор в Минске»: матч закончился. В ответ — свежая сводка с местом в рейтинге дня
  async tractorMatch(result: TractorMatchResult): Promise<GameSummary> {
    return this.request<GameSummary>('/games/tractor/match', { method: 'POST', body: JSON.stringify(result) });
  }

  async gameMove(id: string, cell: number): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/move`, { method: 'POST', body: JSON.stringify({ cell }) });
  }

  async gameSay(id: string, say: string): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/say`, { method: 'POST', body: JSON.stringify({ say }) });
  }

  // keepalive — запрос дойдёт, даже если приложение закрывают прямо сейчас
  async gameLeave(id: string, keepalive = false): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/leave`, { method: 'POST', keepalive }, keepalive);
  }

  // Меню игр: сколько людей ищут и играют, звать ли меня
  async gameLobby(): Promise<GameLobby> {
    return this.request<GameLobby>('/games/lobby', {}, true);
  }

  async gameBeacon(): Promise<GameBeaconResponse> {
    return this.request<GameBeaconResponse>('/games/beacon', {}, true);
  }

  async gameStandby(id: string, on: boolean): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/standby`, { method: 'POST', body: JSON.stringify({ on }) });
  }

  async gameNotify(on: boolean): Promise<{ notify: boolean }> {
    return this.request('/games/notify', { method: 'POST', body: JSON.stringify({ on }) });
  }

  // Свернул приложение: если не вернёшься за 15 секунд, партия закроется
  async gameAway(id: string): Promise<void> {
    await this.request(`/games/${id}/away`, { method: 'POST', keepalive: true }, true);
  }

  async gameRematch(id: string): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/rematch`, { method: 'POST' });
  }

  async gameBlock(id: string): Promise<void> {
    await this.request(`/games/${id}/block`, { method: 'POST' });
  }

  async gamePrizeAsk(id: string, body: { questionId?: string; text?: string }): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/prize/ask`, { method: 'POST', body: JSON.stringify(body) });
  }

  async gamePrizeReroll(id: string): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/prize/reroll`, { method: 'POST' });
  }

  async gamePrizePass(id: string): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/prize/pass`, { method: 'POST' });
  }

  async gamePrizeAnswer(id: string, text: string): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/prize/answer`, { method: 'POST', body: JSON.stringify({ text }) });
  }

  async gamePrizeConnect(id: string): Promise<GameView> {
    return this.request<GameView>(`/games/${id}/prize/connect`, { method: 'POST' });
  }

  // «Морской бой»: то же, что у «Крестиков-Ноликов», плюс расстановка и выстрел
  async seaSearch(incognito: boolean): Promise<SeaView> {
    return this.request<SeaView>('/sea/search', { method: 'POST', body: JSON.stringify({ incognito }) });
  }

  async seaInvite(incognito: boolean, toTelegramId?: number): Promise<SeaView & { delivered?: boolean }> {
    return this.request('/sea/invite', { method: 'POST', body: JSON.stringify({ incognito, toTelegramId }) });
  }

  async seaJoin(code: string, incognito: boolean): Promise<SeaView> {
    return this.request<SeaView>(`/sea/join/${encodeURIComponent(code)}`, { method: 'POST', body: JSON.stringify({ incognito }) });
  }

  async seaMine(): Promise<SeaView[]> {
    return this.request<SeaView[]>('/sea/mine', {}, true);
  }

  async seaLobby(): Promise<SeaLobby> {
    return this.request<SeaLobby>('/sea/lobby', {}, true);
  }

  async seaGet(id: string, opts: { since?: number; wait?: boolean; signal?: AbortSignal } = {}): Promise<SeaView> {
    const q = opts.wait ? `?wait=1&since=${opts.since ?? 0}` : '';
    return this.request<SeaView>(`/sea/${id}${q}`, { signal: opts.signal }, Boolean(opts.wait));
  }

  async seaFleet(id: string, fleet: string): Promise<SeaView> {
    return this.request<SeaView>(`/sea/${id}/fleet`, { method: 'POST', body: JSON.stringify({ fleet }) });
  }

  async seaShot(id: string, cell: number): Promise<SeaView> {
    return this.request<SeaView>(`/sea/${id}/shot`, { method: 'POST', body: JSON.stringify({ cell }) });
  }

  async seaSay(id: string, say: string): Promise<SeaView> {
    return this.request<SeaView>(`/sea/${id}/say`, { method: 'POST', body: JSON.stringify({ say }) });
  }

  async seaLeave(id: string, keepalive = false): Promise<SeaView> {
    return this.request<SeaView>(`/sea/${id}/leave`, { method: 'POST', keepalive }, keepalive);
  }

  async seaAway(id: string): Promise<void> {
    await this.request(`/sea/${id}/away`, { method: 'POST', keepalive: true }, true);
  }

  async seaRematch(id: string): Promise<SeaView> {
    return this.request<SeaView>(`/sea/${id}/rematch`, { method: 'POST' });
  }

  async seaBlock(id: string): Promise<void> {
    await this.request(`/sea/${id}/block`, { method: 'POST' });
  }

  seaBotPlayed(): void {
    this.request('/sea/bot-played', { method: 'POST' }, true).catch(() => {});
  }

  // «Нарисуй!»: сломанный телефон с рисунками
  async drawLobby(): Promise<DrawLobby> {
    return this.request<DrawLobby>('/draw/lobby', {}, true);
  }

  async drawTake(): Promise<DrawTurn> {
    return this.request<DrawTurn>('/draw/take', { method: 'POST' });
  }

  async drawReroll(id: string): Promise<{ prompt: string }> {
    return this.request<{ prompt: string }>(`/draw/${id}/reroll`, { method: 'POST' });
  }

  async drawRelease(id: string): Promise<void> {
    await this.request(`/draw/${id}/release`, { method: 'POST', keepalive: true }, true).catch(() => {});
  }

  async drawSubmit(id: string, payload: { image?: string; text?: string }): Promise<DrawSubmitResult> {
    return this.request<DrawSubmitResult>(`/draw/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async drawGet(id: string): Promise<DrawComic> {
    return this.request<DrawComic>(`/draw/${id}`);
  }

  async drawReact(id: string, stepIdx: number, emoji: string): Promise<DrawComic> {
    return this.request<DrawComic>(`/draw/${id}/react`, {
      method: 'POST',
      body: JSON.stringify({ stepIdx, emoji })
    });
  }

  async drawVote(id: string, stepIdx: number): Promise<DrawComic> {
    return this.request<DrawComic>(`/draw/${id}/vote`, {
      method: 'POST',
      body: JSON.stringify({ stepIdx })
    });
  }

  async drawReport(id: string, stepIdx: number): Promise<void> {
    await this.request(`/draw/${id}/report`, { method: 'POST', body: JSON.stringify({ stepIdx }) }, true);
  }

  async drawSendCard(id: string): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/draw/${id}/send-card`, { method: 'POST' });
  }

  // The label only distinguishes entry points for aggregate cost reporting.
  async getIskraTip(via: 'open' | 'auto' | 'more' | 'reopen'): Promise<IskraTipResponse> {
    const refresh = via === 'more' || via === 'reopen';
    return this.request<IskraTipResponse>('/iskra/tip?' + (refresh ? 'refresh=1&' : '') + 'via=' + via, {}, true);
  }

  // Предложить место в раздел «Скидки для своих» (уходит команде в Telegram-бот)
  async suggestPartner(text: string): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>('/partners/suggest', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
  }

  // Живой неповторяющийся пост для Threads (под город, интересы или конкретную Сходку)
  async generateThreadsPost(params: {
    mood?: ThreadsPostMood;
    eventTitle?: string;
    eventWhen?: string;
    eventLocation?: string;
    avoidTexts?: string[];
  }): Promise<ThreadsPostResponse> {
    return this.request<ThreadsPostResponse>(
      '/iskra/threads-post',
      { method: 'POST', body: JSON.stringify(params) },
      true
    );
  }

  // Прислать готовую PNG-открытку города или сходки прямо в чат с ботом Telegram
  async sendPostcardToBot(params: {
    imageDataUrl: string;
    cityName?: string;
    meetupTitle?: string;
  }): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(
      '/share/send-postcard',
      { method: 'POST', body: JSON.stringify(params) },
      true
    );
  }

  // Пластырь от Ани, цветные закладки и 2-мин интервью на значок открытости
  async markPlasterWelcomeSeen(reset = false): Promise<{ ok: boolean; plasterWelcomeSeenAt: string | null }> {
    return this.request('/anya-plaster/welcome-seen', {
      method: 'POST',
      body: JSON.stringify(reset ? { reset: true } : {})
    }, true);
  }

  async updateMyPlaster(patch: {
    plasterPhrase?: string;
    hiddenByOwner?: boolean;
    vibeVisible?: boolean;
    unmaskedVisible?: boolean;
    keyVisible?: boolean;
  }): Promise<{ ok: boolean; anyaPlaster?: import('../types').AnyaPlasterOwn }> {
    return this.request('/anya-plaster/me', {
      method: 'PATCH',
      body: JSON.stringify(patch)
    });
  }

  async submitAnyaInterview(payload: {
    openToSerious?: boolean;
    openToCasual?: boolean;
    boundariesAck?: boolean;
    friendAnswer: string;
    vibeAnswer: string;
    seriousAnswer?: string;
    casualAnswer?: string;
  }): Promise<{
    ok: boolean;
    anyaPlaster?: import('../types').AnyaPlasterOwn;
    openToSerious?: boolean;
    openToCasual?: boolean;
  }> {
    return this.request('/anya-plaster/interview', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async askAnyaAboutUser(targetTelegramId: number, question: string): Promise<{ ok: boolean; answer: string }> {
    return this.request('/anya-plaster/ask', {
      method: 'POST',
      body: JSON.stringify({ targetTelegramId, question })
    });
  }

  async getAnyaSynergy(targetTelegramId: number): Promise<{ ok: boolean; line: string; youGive: string; theyGive: string }> {
    return this.request(`/anya-plaster/synergy/${targetTelegramId}`, {}, true);
  }
}

export type ThreadsPostMood = 'interests' | 'humor' | 'ignite' | 'question';

export interface ThreadsPostResponse {
  post: string;
  firstComment: string;
  source: 'ai' | 'fallback';
  remaining: number;
}

export type IskraPose = 'wave' | 'explain' | 'wink' | 'idle';
export type IskraAction =
  | 'open_chat'
  | 'open_waves'
  | 'open_questionnaire'
  | 'open_filters'
  | 'open_events'
  | 'open_people'
  | 'open_games'
  | 'open_profile'
  | 'open_wishes'
  | 'open_places'
  | 'open_share';

export interface IskraTipResponse {
  pose: IskraPose;
  text: string;
  ctaLabel: string;
  action: IskraAction;
  targetId?: string;
  source: 'sonnet' | 'fallback';
  canRefresh: boolean;
}

export const api = new ApiService();

// Если человек открыл сходку по кнопке из уведомления Ани в боте (?event=<id>&ap=1) - фиксируем переход
if (typeof window !== 'undefined') {
  try {
    const params = new URLSearchParams(window.location.search);
    const apEventId = params.get('ap') === '1' ? params.get('event') : null;
    if (apEventId) {
      window.setTimeout(() => {
        api.trackAnyaWeeklyBotOpen(apEventId).catch(() => {});
      }, 1200);
    }
  } catch {
    // ignore URL parse issues
  }
}

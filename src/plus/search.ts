import type { UserProfile } from '../types';
import { CUSTOM_TEMPLATE } from '../types';
import { telegramService } from '../services/telegram';

export const activities = {
  auto: 'По анкете и «Хочу»', any: 'Любое занятие',
  boardgames: '🎲 Настолки', tabletennis: '🏓 Настольный теннис', squash: '🟡 Сквош', bar: '🍻 Бар',
  walk: '🚶 Прогулка', coffee: '☕ Кофе и разговоры', chat: '💬 Спокойный разговор',
  theatre: '🎭 Театр и выступления', cinema: '🎬 Кино', exhibition: '🖼 Выставки и музеи',
  concert: '🎸 Концерт', dance: '🪩 Вечеринки и танцы', bike: '🚲 Велосипед',
  sport: '🏋️ Спорт и тренировки', food: '🍽 Кафе и рестораны', hike: '🥾 Прогулка на природе', trip: '🚆 Поездка за город'
};
export const times = {
  any: 'В любое время', mornings: 'В будни утром', days: 'В будни днём', evenings: 'В будни вечером',
  weekendDay: 'В выходные днём', weekendEve: 'В выходные вечером', late: 'Поздним вечером и ночью'
};
export const groups = {
  any: 'Сколько угодно человек', duo: 'Вдвоём', small: 'Втроём или вчетвером', medium: 'От 5 до 8 человек', big: 'От 9 человек'
};

export interface SearchFilters {
  activity: keyof typeof activities;
  time: keyof typeof times;
  group: keyof typeof groups;
  seen: boolean;
  flexible: boolean;
}
export type SearchUser = Pick<UserProfile, 'telegramId' | 'firstName' | 'avatarUrl' | 'age'>;
export interface SearchCard {
  user: SearchUser;
  activity: Exclude<SearchFilters['activity'], 'auto' | 'any'>;
  hook: string;
  why: string;
  caveat: string;
  opener: string;
  fromWish: boolean;
  previous: boolean;
}
export interface SearchResponse {
  count: number;
  seenCount: number;
  flexCount: number;
  limited: boolean;
  cards: SearchCard[];
}
export const defaults: SearchFilters = { activity: 'auto', time: 'any', group: 'any', flexible: false, seen: false };

export function wishFor(key: SearchFilters['activity']): [string?, string?] {
  switch (key) {
    case 'tabletennis': case 'squash': return ['sport', key];
    case 'coffee': case 'sport': case 'cinema': case 'walk': case 'boardgames': return [key];
    case 'auto': case 'any': return [];
    case 'theatre': return [CUSTOM_TEMPLATE, 'театр'];
    case 'exhibition': return [CUSTOM_TEMPLATE, 'выставка'];
    default: return [CUSTOM_TEMPLATE, activities[key].split(' ').slice(1).join(' ').toLowerCase()];
  }
}

// На устройстве остаются только выбранные варианты, отдельно для каждого аккаунта. Без анкет и ответов.
function storageKey() {
  const id = telegramService.getUser()?.id;
  return id ? 'gulyai:anya-search:v1:' + id : null;
}

export function recentSearch(): SearchFilters | undefined {
  try {
    const key = storageKey();
    if (!key) return;
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    if (!value) return;
    const { until, activity, time, group, seen, flexible } = value;
    if (Number.isFinite(until) && until > Date.now() &&
        Object.keys(activities).includes(activity) && Object.keys(times).includes(time) && Object.keys(groups).includes(group) &&
        typeof flexible === 'boolean' && typeof seen === 'boolean') return { activity, time, group, seen, flexible };
    localStorage.removeItem(key);
  } catch { /* Хранилище может быть отключено. */ }
}

export function saveSearch(filters: SearchFilters) {
  try {
    const key = storageKey();
    if (!key) return;
    localStorage.setItem(key, JSON.stringify({ ...filters, until: Date.now() + 7 * 86400000 }));
  } catch { /* Поиск работает и без истории. */ }
}

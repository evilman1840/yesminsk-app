import { getLanguage } from './language';
import { ui } from './translate';

export const beShort = ['сту', 'лют', 'сак', 'кра', 'мая', 'чэр', 'ліп', 'жні', 'вер', 'кас', 'ліс', 'сне'];
export const beDays = ['Нд', 'Пн', 'Аў', 'Ср', 'Чц', 'Пт', 'Сб'];

export function coverTime(day: 0 | 1, time: string) {
  return `${ui(day === 0 ? 'Сегодня' : 'Завтра')}, ${time}`;
}

// The server joins the sport and the level. Free text can contain the same separator.
export function eventBadge(badge: string, extras?: Record<string, string>) {
  if (getLanguage() !== 'be' || /^(🎒|🎤|🌿)/u.test(badge)) return badge;
  const sep = badge.lastIndexOf(' · ');
  const custom = extras?.sport === 'other' || badge.startsWith('🏅');
  if (sep < 0 || !/^(для новичков|играем для себя|уверенный уровень|любой уровень)$/.test(badge.slice(sep + 3))) {
    return custom ? badge : ui(badge);
  }
  const sport = badge.slice(0, sep);
  if (custom && (!extras?.level || badge === '🏅 ' + extras.sportCustom)) return badge;
  return (custom ? sport : ui(sport)) + ' · ' + ui(badge.slice(sep + 3));
}

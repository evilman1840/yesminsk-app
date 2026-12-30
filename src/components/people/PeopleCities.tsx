import React, { useState } from 'react';
import { getSavedUserCity, displayCity, findCityBySlug, searchBelarusCities } from '../../config/belarusCities';
import { telegramService } from '../../services/telegram';
import { ui } from '../../i18n/translate';
import { BottomSheet } from '../ui/BottomSheet';
import type { UserProfile } from '../../types';

export type PeopleScope = 'nearby' | 'all' | string[];

export function readScope(key: string): PeopleScope {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved === 'all') return saved;
    if (Array.isArray(saved) && saved.length && saved.length <= 10 &&
        saved.every(id => typeof id === 'string' && findCityBySlug(id))) return saved;
  } catch { /* Хранилище недоступно */ }
  return 'nearby';
}

export function scopeParams(scope: PeopleScope, filters: Record<string, string>) {
  const params = { ...filters };
  if (scope !== 'nearby') delete params.maxKm;
  if (Array.isArray(scope)) params.peopleCities = scope.join(',');
  return { scope: scope === 'all' ? 'all' as const : 'city' as const, filters: params };
}

export const cityNames = (ids: string[]) => ids.map(id => displayCity(findCityBySlug(id)?.name || '')).filter(Boolean).join(', ');

export const cityWaveBadge = {
  text: '💌 Привет из другого города',
  cls: 'bg-zine-mustard text-zine-ink dark:text-zine-paper'
};

export const isCityWave = (user: UserProfile) =>
  user.likedMe && !user.isMatch && (user.cityId || 'minsk') !== getSavedUserCity().cityId;

export function PersonCities({ user, full = false }: { user: UserProfile; full?: boolean }) {
  const city = displayCity(user.cityName || 'Минск');
  const area = !user.isTourist && user.areaName && user.areaName !== (user.cityName || 'Минск') ? user.areaName : '';
  const km = user.distanceMeters && user.distanceMeters >= 1000 ? Math.round(user.distanceMeters / 1000) : 0;
  const home = getSavedUserCity().cityId;
  const oftenHere = home !== (user.cityId || 'minsk') && user.frequentCityIds?.includes(home);
  const visits = cityNames((user.frequentCityIds || []).filter(id => id !== user.cityId && id !== home));
  return <div className="mt-1 text-sm2 leading-snug">
    <div className={full ? 'font-bold break-words' : 'font-bold text-zine-ink break-words'}>
      📍 {city}{user.isTourist && ' · ' + ui('В гостях')}{area && ' · ' + area}
      {km > 0 && <span className={full ? 'font-medium' : 'font-medium text-zine-inkMuted'}> · ≈ {km} км</span>}
    </div>
    {oftenHere && <div className="mt-1 w-fit px-2 py-1 rounded-zine-sm bg-zine-mustard text-zine-ink dark:text-zine-paper text-cap font-bold">
      🧳 {ui('Часто бывает в твоём городе')}
    </div>}
    {visits && (full || !oftenHere) && <div className={full ? 'font-medium' : 'text-zine-inkMuted line-clamp-1'}>{oftenHere ? ui('Другие города') : ui('🧳 Часто бывает')} · {visits}</div>}
  </div>;
}

export function PeopleCitySheet({ value, homeId, onApply, onClose }: {
  value: PeopleScope; homeId?: string; onApply: (next: PeopleScope) => void; onClose: () => void;
}) {
  const profile = !!homeId;
  const limit = profile ? 5 : 10;
  const [ids, setIds] = useState(Array.isArray(value) ? value : []);
  const [mode, setMode] = useState(Array.isArray(value) ? 'cities' : value);
  const [query, setQuery] = useState('');
  const results = searchBelarusCities(query, 200).filter(c => c.slug !== homeId && !ids.includes(c.slug));
  const toggle = (id: string) => {
    telegramService.haptic('selection');
    setMode('cities');
    setIds(ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
    setQuery('');
  };
  const button = 'min-h-[46px] rounded-zine-sm font-bold active:scale-[0.98] transition-transform';
  return <BottomSheet title={ui(profile ? 'Где часто бываешь?' : 'Где знакомиться?')} onClose={onClose}
    footer={<button type="button" className={button + ' w-full bg-zine-terracotta text-zine-paper disabled:opacity-50'}
      disabled={!profile && mode === 'cities' && !ids.length}
      onClick={() => {
        telegramService.haptic('medium');
        onApply(mode === 'nearby' || mode === 'all' ? mode : ids);
        onClose();
      }}>{ui(profile ? 'Готово' : 'Показать людей')}</button>}>
    {!profile && <div className="flex gap-2 mb-3">
      {(['nearby','all'] as const).map(item => <button key={item} type="button" aria-pressed={mode === item}
        onClick={() => { telegramService.haptic('selection'); setMode(item); setIds([]); setQuery(''); }}
        className={button + ' flex-1 text-sm2 ' + (mode === item ? 'bg-zine-ink text-zine-paper' : 'bg-zine-paper text-zine-ink')}>
        {ui(item === 'nearby' ? 'Рядом' : 'Вся Беларусь')}
      </button>)}
    </div>}
    <p className="text-sm2 text-zine-inkMuted mb-2">{ui(profile
      ? 'Выбери до 5 городов. Их увидят в анкете, а ты появишься у местных в «Людях». Убрать города можно здесь.'
      : 'Или выбери до 10 городов. Увидишь тех, кто там живёт или часто бывает. Твой выбор виден только тебе.')}</p>
    {mode === 'cities' && ids.length > 0 && <div className="flex flex-wrap gap-1 mb-2">
      {ids.map(id => <button key={id} type="button" onClick={() => toggle(id)}
        className={button + ' px-3 text-sm2 bg-zine-mustard/20 text-zine-ink'}>{cityNames([id])} ×</button>)}
    </div>}
    <input type="search" value={query} placeholder={ui('Найти город')} aria-label={ui('Найти город')}
      onChange={e => setQuery(e.target.value)}
      className="w-full min-h-[48px] px-3 bg-zine-paper text-zine-ink rounded-zine-sm border border-zine-border" />
    {ids.length >= limit && mode === 'cities' ? <p className="py-4">{ui('Убери один город, чтобы добавить другой.')}</p>
      : results.length ? results.map(c => <button key={c.slug} type="button" onClick={() => toggle(c.slug)} className={button + ' w-full flex items-center justify-between text-zine-ink text-left px-1'}>
        <span>{displayCity(c.name)} {c.region !== c.name && <span className="text-cap font-medium text-zine-inkMuted">{c.region}</span>}</span>
        <span className="text-zine-terracotta text-title">+</span>
      </button>) : <button type="button" className={button + ' text-zine-terracotta'} onClick={() => setQuery('')}>{ui('Город не найден. Очистить поиск')}</button>}
  </BottomSheet>;
}

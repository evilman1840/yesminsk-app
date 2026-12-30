import { track } from '../../analytics/runtime';
import { useAnalyticsView } from '../../analytics/hooks';
import React from 'react';
import {
  UserProfile,
  PreferredGender,
  AgeRange,
  isAvailableNow,
  GoesWith,
  GOES_WITH,
  GoalFilter,
  PlasterTabKey
} from '../../types';
import { telegramService } from '../../services/telegram';
import { getSavedUserCity } from '../../config/belarusCities';
import { BottomSheet } from '../ui/BottomSheet';
import { GoalChips } from '../ui/GoalChips';
import { currentLiveStatus } from '../common/LiveStatus';

/**
 * Фильтры в «Людях»: цель встречи, пластырь и закладки, пол, возраст, расстояние,
 * «Могу сейчас», местные/туристы, «были недавно» и учёт моих предпочтений из анкеты.
 * Выбор запоминается на устройстве.
 */

export type AgeBucket = '18-25' | '26-35' | '36-50' | '50+';

const PLASTER_TABS_META: { id: PlasterTabKey; label: string; dot: string }[] = [
  { id: 'vibe', label: 'Мой вайб', dot: '#EF7E5A' },
  { id: 'unmasked', label: 'Я без маски', dot: '#8EB693' },
  { id: 'key', label: 'Ключ ко мне', dot: '#F9CE69' }
];

export interface PeopleFilters {
  gender: 'all' | 'male' | 'female';
  ages: AgeBucket[];          // пусто - любой возраст
  maxKm: 0 | 1 | 3 | 10;      // 0 - весь Минск
  availableOnly: boolean;
  liveStatusOnly: boolean;
  seriousOnly: boolean;
  who: 'all' | 'locals' | 'tourists';
  recentOnly: boolean;
  goesWith: GoesWith[];       // «Обычно ходит»; пусто - любые
  plasterOnly: boolean;       // «С пластырем»
  plasterTabs: PlasterTabKey[]; // отмеченные закладки (одна, несколько или все три)
  useMyPrefs: boolean;
}

export const DEFAULT_FILTERS: PeopleFilters = {
  gender: 'all',
  ages: [],
  maxKm: 0,
  availableOnly: false,
  liveStatusOnly: false,
  seriousOnly: false,
  who: 'all',
  recentOnly: false,
  goesWith: [],
  plasterOnly: false,
  plasterTabs: [],
  useMyPrefs: true
};

const STORAGE_KEY = 'yesminsk_people_filters';

export const loadFilters = (): PeopleFilters => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved) return DEFAULT_FILTERS;
    const rawTabs = Array.isArray(saved.plasterTabs)
      ? saved.plasterTabs.filter((t: string): t is PlasterTabKey =>
          t === 'vibe' || t === 'unmasked' || t === 'key'
        )
      : [];
    return {
      ...DEFAULT_FILTERS,
      ...saved,
      plasterOnly: Boolean(saved.plasterOnly),
      plasterTabs: rawTabs
    };
  } catch {
    return DEFAULT_FILTERS;
  }
};

// Фильтры для сервера: он отбирает из всех анкет, а не из уже присланных 300
export const filterQuery = (f: PeopleFilters): Record<string, string> => {
  const q: Record<string, string> = {};
  if (f.gender !== 'all') q.gender = f.gender;
  if (f.ages.length) q.ages = f.ages.join(',');
  if (f.maxKm) q.maxKm = String(f.maxKm);
  if (f.who !== 'all') q.who = f.who;
  if (f.availableOnly) q.available = '1';
  if (f.liveStatusOnly) q.liveStatus = '1';
  if (f.seriousOnly) q.serious = '1';
  if (f.recentOnly) q.recent = '1';
  if (f.goesWith.length) q.goesWith = f.goesWith.join(',');
  if (f.plasterOnly || (f.plasterTabs && f.plasterTabs.length > 0)) q.plaster = '1';
  if (f.plasterTabs && f.plasterTabs.length > 0) q.plasterTabs = f.plasterTabs.join(',');
  if (f.useMyPrefs) q.myPrefs = '1';
  return q;
};

export const saveFilters = (f: PeopleFilters) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(f));
  } catch {
    // без сохранения фильтры просто сбросятся при следующем запуске
  }
};

// Сколько фильтров отличается от «по умолчанию» - число на кнопке
export const countActiveFilters = (f: PeopleFilters) =>
  Number(f.gender !== 'all') +
  Number(f.ages.length > 0) +
  Number(f.maxKm !== 0) +
  Number(f.availableOnly) +
  Number(f.liveStatusOnly) +
  Number(f.seriousOnly) +
  Number(f.who !== 'all') +
  Number(f.recentOnly) +
  Number(f.goesWith.length > 0) +
  Number(Boolean(f.plasterOnly) || (f.plasterTabs?.length ?? 0) > 0) +
  Number(!f.useMyPrefs);

const AGE_BUCKETS: { id: AgeBucket; min: number; max: number }[] = [
  { id: '18-25', min: 0, max: 25 },
  { id: '26-35', min: 26, max: 35 },
  { id: '36-50', min: 36, max: 50 },
  { id: '50+', min: 51, max: 200 }
];

// «Возраст компании 18-45» раньше сохранялся сам - считаем, что человек его не задавал
const isLegacyAgeRange = (r?: AgeRange) => !r || (r.min === 18 && r.max === 45);

export interface MyPrefs {
  preferredGender?: PreferredGender;
  preferredAgeRange?: AgeRange;
  openToSerious?: boolean;
}

export const applyPeopleFilters = (users: UserProfile[], f: PeopleFilters, my: MyPrefs) =>
  users.filter((u) => {
    if (f.gender !== 'all' && u.gender !== f.gender) return false;
    if (f.ages.length > 0) {
      const age = Number(u.age) || 0;
      if (!AGE_BUCKETS.some((b) => f.ages.includes(b.id) && age >= b.min && age <= b.max)) return false;
    }
    if (f.maxKm && (u.distanceMeters ?? Infinity) > f.maxKm * 1000) return false;
    if (f.availableOnly && !isAvailableNow(u)) return false;
    if (f.liveStatusOnly && !currentLiveStatus(u.liveStatus)) return false;
    if (f.seriousOnly && my.openToSerious && !u.mutualSerious) return false;
    if (f.who === 'locals' && u.isTourist) return false;
    if (f.who === 'tourists' && !u.isTourist) return false;
    if (f.recentOnly && !u.activeRecently) return false;
    if (f.goesWith.length > 0 && (!u.goesWith || !f.goesWith.includes(u.goesWith))) return false;
    const pTabs = f.plasterTabs || [];
    if ((f.plasterOnly || pTabs.length > 0) && !(u as any)._mapLite) {
      if (!u.anyaPlaster?.plasterPhrase) return false;
      if (pTabs.includes('vibe') && (!u.anyaPlaster.vibe || u.anyaPlaster.vibe.visible === false)) return false;
      if (pTabs.includes('unmasked') && (!u.anyaPlaster.unmasked?.include || u.anyaPlaster.unmasked.visible === false)) return false;
      if (pTabs.includes('key') && (!u.anyaPlaster.key || u.anyaPlaster.key.visible === false)) return false;
    }
    if (f.useMyPrefs) {
      if (my.preferredGender && my.preferredGender !== 'all' && u.gender !== my.preferredGender) return false;
      const r = my.preferredAgeRange;
      if (r && !isLegacyAgeRange(r) && (Number(u.age) < r.min || Number(u.age) > r.max)) return false;
    }
    return true;
  });

/* ---------- Шторка ---------- */

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={() => {
      telegramService.haptic('selection');
      onClick();
    }}
    className={`h-11 px-4 rounded-full text-sm2 font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
      active ? 'bg-zine-ink text-zine-paper border-zine-ink' : 'bg-zine-cardElevated text-zine-ink border-zine-border'
    }`}
  >
    {children}
  </button>
);

const Toggle: React.FC<{ title: string; hint: string; value: boolean; onChange: (v: boolean) => void }> = ({ title, hint, value, onChange }) => (
  <button
    type="button"
    onClick={() => {
      telegramService.haptic('selection');
      onChange(!value);
    }}
    className="w-full py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
  >
    <span>
      <span className="block text-body font-bold text-zine-ink">{title}</span>
      <span className="block text-sm2 text-zine-inkMuted">{hint}</span>
    </span>
    <span className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${value ? 'bg-zine-sage' : 'bg-zine-border'}`}>
      <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${value ? 'translate-x-6' : 'translate-x-0'}`} />
    </span>
  </button>
);

const Section: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <div className="py-3">
    <p className="text-body font-bold text-zine-ink">{title}</p>
    {hint && <p className="mt-0.5 text-cap text-zine-inkMuted">{hint}</p>}
    <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
  </div>
);

export const PeopleFiltersSheet: React.FC<{
  peopleActions?: React.ReactNode;
  hideDistance?: boolean;
  value: PeopleFilters;
  onChange: (f: PeopleFilters) => void;
  goal?: GoalFilter;           // цель встречи хранится в App; на карте у неё свои чипы - там не передают
  onGoalChange?: (goal: GoalFilter) => void;
  openToSerious?: boolean;     // фильтр «Только серьёзные отношения» виден только тем, у кого это включено
  anyaPlasterOpen?: boolean;   // секция фильтрации по пластырю и закладкам
  resultCount: number;
  onClose: () => void;
}> = ({ peopleActions, hideDistance, value: f, onChange, goal, onGoalChange, openToSerious, anyaPlasterOpen = false, resultCount, onClose }) => {
  useAnalyticsView('gulyai_filters_opened', undefined);
  const pTabs = f.plasterTabs || [];
  const set = (patch: Partial<PeopleFilters>) => onChange({ ...f, ...patch });
  const toggleAge = (id: AgeBucket) => set({ ages: f.ages.includes(id) ? f.ages.filter((a) => a !== id) : [...f.ages, id] });

  const togglePlasterTab = (tabId: PlasterTabKey) => {
    const exists = pTabs.includes(tabId);
    const nextTabs = exists ? pTabs.filter((t) => t !== tabId) : [...pTabs, tabId];
    set({
      plasterTabs: nextTabs,
      plasterOnly: nextTabs.length > 0 ? true : false
    });
  };

  const allThreeSelected = pTabs.length === PLASTER_TABS_META.length;

  return (
    <BottomSheet title="Фильтры" onClose={onClose}>
      <div className="divide-y divide-zine-border">
        {peopleActions}
        {goal && onGoalChange && (
          <div className="py-3">
            <p className="mb-2.5 text-body font-bold text-zine-ink">Чем заняться</p>
            <GoalChips value={goal} onChange={onGoalChange} wrapperClassName="flex flex-wrap gap-2" />
          </div>
        )}

        {anyaPlasterOpen && (
          <Section
            title="Пластырь и закладки"
            hint="Можно выбрать всех с пластырем или отметить нужные закладки (каждую по отдельности или все сразу)"
          >
            <Chip
              active={!f.plasterOnly && pTabs.length === 0}
              onClick={() => set({ plasterOnly: false, plasterTabs: [] })}
            >
              Любые
            </Chip>
            <Chip
              active={f.plasterOnly && pTabs.length === 0}
              onClick={() =>
                set(
                  f.plasterOnly && pTabs.length === 0
                    ? { plasterOnly: false, plasterTabs: [] }
                    : { plasterOnly: true, plasterTabs: [] }
                )
              }
            >
              🩹 С пластырем
            </Chip>
            {PLASTER_TABS_META.map((tab) => {
              const isSelected = pTabs.includes(tab.id);
              return (
                <Chip
                  key={tab.id}
                  active={isSelected}
                  onClick={() => togglePlasterTab(tab.id)}
                >
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: tab.dot }}
                  />
                  <span>{tab.label}</span>
                </Chip>
              );
            })}
            <Chip
              active={allThreeSelected}
              onClick={() =>
                set(
                  allThreeSelected
                    ? { plasterOnly: false, plasterTabs: [] }
                    : { plasterOnly: true, plasterTabs: ['vibe', 'unmasked', 'key'] }
                )
              }
            >
              ✨ Все 3 закладки
            </Chip>
          </Section>
        )}

        <Section title="Пол">
          <Chip active={f.gender === 'all'} onClick={() => set({ gender: 'all' })}>Все</Chip>
          <Chip active={f.gender === 'male'} onClick={() => set({ gender: 'male' })}>Мужчины</Chip>
          <Chip active={f.gender === 'female'} onClick={() => set({ gender: 'female' })}>Женщины</Chip>
        </Section>

        <Section title="Возраст">
          <Chip active={f.ages.length === 0} onClick={() => set({ ages: [] })}>Любой</Chip>
          {AGE_BUCKETS.map((b) => (
            <Chip key={b.id} active={f.ages.includes(b.id)} onClick={() => toggleAge(b.id)}>
              {b.id}
            </Chip>
          ))}
        </Section>

        {!hideDistance && <Section title="Расстояние">
          {([1, 3, 10, 0] as const).map((km) => (
            <Chip key={km} active={f.maxKm === km} onClick={() => set({ maxKm: km })}>
              {km ? `До ${km} км` : getSavedUserCity().isMinsk ? 'Весь Минск' : 'Весь город'}
            </Chip>
          ))}
        </Section>}

        <Section title="Обычно ходит">
          <Chip active={f.goesWith.length === 0} onClick={() => set({ goesWith: [] })}>Любые</Chip>
          {(Object.keys(GOES_WITH) as GoesWith[]).map((g) => (
            <Chip
              key={g}
              active={f.goesWith.includes(g)}
              onClick={() => set({ goesWith: f.goesWith.includes(g) ? f.goesWith.filter((x) => x !== g) : [...f.goesWith, g] })}
            >
              {GOES_WITH[g].emoji} {GOES_WITH[g].label}
            </Chip>
          ))}
        </Section>

        <Section title="Кто">
          <Chip active={f.who === 'all'} onClick={() => set({ who: 'all' })}>Все</Chip>
          <Chip active={f.who === 'locals'} onClick={() => set({ who: 'locals' })}>Местные</Chip>
          <Chip active={f.who === 'tourists'} onClick={() => set({ who: 'tourists' })}>🧳 Туристы</Chip>
        </Section>

        <div className="py-1">
          {openToSerious && (
            <Toggle
              title="❤️ Только серьёзные отношения"
              hint="Показать тех, кто тоже ищет серьёзные отношения"
              value={f.seriousOnly}
              onChange={(v) => set({ seriousOnly: v })}
            />
          )}
          <Toggle title="Со статусом «Я сейчас»" hint="У кого сейчас есть «Хочу» или «Могу»" value={f.liveStatusOnly} onChange={v => set({ liveStatusOnly: v })} />
          <Toggle title="⚡ Только «Могу сейчас»" hint="Кому удобно встретиться в ближайшие часы" value={f.availableOnly} onChange={(v) => set({ availableOnly: v })} />
          <Toggle title="Были недавно" hint="Заходили в приложение за последние 3 дня" value={f.recentOnly} onChange={(v) => set({ recentOnly: v })} />
          <Toggle
            title="Учитывать мои предпочтения"
            hint="«С кем комфортно» и «Возраст компании» из твоей анкеты"
            value={f.useMyPrefs}
            onChange={(v) => set({ useMyPrefs: v })}
          />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
        <button
          onClick={() => {
            onChange({ ...DEFAULT_FILTERS });
            onGoalChange?.('all');
          }}
          className="h-12 px-5 rounded-zine-sm bg-zine-card text-zine-ink text-body font-semibold cursor-pointer"
        >
          Сбросить
        </button>
        <button onClick={()=>{track('gulyai_filters_applied',{filters_count:countActiveFilters(f)});onClose();}} className="h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer">
          {resultCount > 0 ? `Показать (${resultCount})` : 'Никого не нашлось'}
        </button>
      </div>
    </BottomSheet>
  );
};

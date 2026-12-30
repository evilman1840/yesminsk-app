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
import { ChevronDown, Camera, RotateCcw, Check } from 'lucide-react';
import { ui } from '../../i18n/translate';
import { GoalChips, goalFilterItems } from '../ui/GoalChips';
import { currentLiveStatus } from '../common/LiveStatus';

/**
 * Фильтры в «Людях»: цель встречи, пластырь и закладки, пол, возраст, расстояние,
 * «Могу сейчас», местные/туристы, «были недавно» и учёт моих предпочтений из анкеты.
 * Выбор запоминается на устройстве.
 */

export type AgeBucket = '18-25' | '26-35' | '36-49' | '50+';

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
  // «Все» и «Любой» могут быть явным выбором, даже когда в анкете есть ограничения.
  genderFromProfile: boolean;
  ageFromProfile: boolean;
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
  genderFromProfile: true,
  ageFromProfile: true
};

const STORAGE_KEY = 'yesminsk_people_filters';

export const loadFilters = (): PeopleFilters => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved) return DEFAULT_FILTERS;
    const { useMyPrefs = true, ...stored } = saved;
    const gender = saved.gender === 'male' || saved.gender === 'female' ? saved.gender : 'all';
    const savedAges = Array.isArray(saved.ages) ? saved.ages.map((id: string) => id === '36-50' ? '36-49' : id) : [];
    const ages = AGE_BUCKETS.filter(b => savedAges.includes(b.id)).map(b => b.id);
    const rawTabs = Array.isArray(saved.plasterTabs)
      ? saved.plasterTabs.filter((t: string): t is PlasterTabKey =>
          t === 'vibe' || t === 'unmasked' || t === 'key'
        )
      : [];
    return {
      ...DEFAULT_FILTERS,
      ...stored,
      gender, ages,
      // В старых настройках конкретный ручной выбор важнее общего переключателя.
      genderFromProfile: gender === 'all' && Boolean(saved.genderFromProfile ?? useMyPrefs),
      ageFromProfile: ages.length === 0 && Boolean(saved.ageFromProfile ?? useMyPrefs),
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
  if (f.genderFromProfile || f.ageFromProfile) q.myPrefs = '1';
  if (!f.genderFromProfile) q.gender = f.gender;
  if (!f.ageFromProfile) q.ages = f.ages.join(',') || 'all';
  if (f.maxKm) q.maxKm = String(f.maxKm);
  if (f.who !== 'all') q.who = f.who;
  if (f.availableOnly) q.available = '1';
  if (f.liveStatusOnly) q.liveStatus = '1';
  if (f.seriousOnly) q.serious = '1';
  if (f.recentOnly) q.recent = '1';
  if (f.goesWith.length) q.goesWith = f.goesWith.join(',');
  if (f.plasterOnly || (f.plasterTabs && f.plasterTabs.length > 0)) q.plaster = '1';
  if (f.plasterTabs && f.plasterTabs.length > 0) q.plasterTabs = f.plasterTabs.join(',');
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
export const countActiveFilters = (f: PeopleFilters, my: MyPrefs = {}) =>
  Number(!f.genderFromProfile && (f.gender !== 'all' || !!profileGender(my))) +
  Number(!f.ageFromProfile && (f.ages.length > 0 || !!profileAge(my))) +
  Number(f.maxKm !== 0) +
  Number(f.availableOnly) +
  Number(f.liveStatusOnly) +
  Number(f.seriousOnly) +
  Number(f.who !== 'all') +
  Number(f.recentOnly) +
  Number(f.goesWith.length > 0) +
  Number(Boolean(f.plasterOnly) || (f.plasterTabs?.length ?? 0) > 0);

const AGE_BUCKETS: { id: AgeBucket; min: number; max: number }[] = [
  { id: '18-25', min: 18, max: 25 },
  { id: '26-35', min: 26, max: 35 },
  { id: '36-49', min: 36, max: 49 },
  { id: '50+', min: 50, max: 99 }
];

const profileAge = ({ preferredAgeRange: r }: MyPrefs) =>
  r && !(r.min === 18 && r.max === 99) ? r : undefined;
const profileGender = ({ preferredGender: g }: MyPrefs) => g === 'male' || g === 'female' ? g : undefined;

export interface MyPrefs {
  preferredGender?: PreferredGender;
  preferredAgeRange?: AgeRange;
  openToSerious?: boolean;
}

export const applyPeopleFilters = (users: UserProfile[], f: PeopleFilters, my: MyPrefs) => {
  const gender = f.genderFromProfile ? profileGender(my) : f.gender;
  const range = f.ageFromProfile ? profileAge(my) : undefined;
  return users.filter((u) => {
    if (gender && gender !== 'all' && u.gender !== gender) return false;
    const age = Number(u.age);
    if (!Number.isInteger(age) || age < 18 || age > 99) return false;
    if (range && !(age >= range.min && age <= range.max)) return false;
    if (!f.ageFromProfile && f.ages.length > 0) {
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
    return true;
  });
};

/* ---------- Шторка ---------- */

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={() => {
      telegramService.haptic('selection');
      onClick();
    }}
    aria-pressed={active}
    className={`min-h-11 px-4 active:scale-[0.98] rounded-full text-sm2 font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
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
    role="switch" aria-checked={value}
    className="w-full py-3 active:scale-[0.98] transition-transform flex items-center justify-between gap-3 text-left cursor-pointer"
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

const ProfileChoice: React.FC<{ active: boolean; label: string; restore: () => void }> = ({ active, label, restore }) =>
  active ? (
    <span className="inline-flex items-center gap-1 font-semibold text-zine-inkMuted">
      <Check size={16} aria-hidden />{ui('Из анкеты')} · {label}
    </span>
  ) : (
    <button type="button" className="-my-3 min-h-[44px] inline-flex items-center gap-1 font-bold text-zine-terracotta active:scale-[0.98] transition-transform"
      onClick={() => { telegramService.haptic('selection'); restore(); }}>
      <RotateCcw size={15} aria-hidden />{ui('Вернуть')} · {label}
    </button>
  );

const Section: React.FC<{ title: string; hint?: string; columns?: string; context?: React.ReactNode; children: React.ReactNode }> = ({ title, hint, columns, context, children }) => (
  <div className="py-3">
    <div className="flex items-baseline justify-between gap-2">
      <p className="text-body font-bold text-zine-ink">{title}</p>
      {context && <span className="text-sm2 text-right text-zine-inkMuted">{context}</span>}
    </div>
    {hint && <p className="mt-0.5 text-cap text-zine-inkMuted">{hint}</p>}
    <div className={`mt-2.5 ${columns ? 'grid gap-1.5 [&>button]:px-0 [&>button]:justify-center ' + columns : 'flex flex-wrap gap-2'}`}>{children}</div>
  </div>
);

const Fold: React.FC<{ title: string; summary: string; active: boolean; children: React.ReactNode }> = ({ title, summary, active, children }) => {
  const [open, setOpen] = React.useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => {
        telegramService.haptic('selection');
        setOpen(v => !v);
      }} className="w-full min-h-[58px] py-3 flex items-center gap-2 text-left active:scale-[0.98] transition-transform">
        <span className="text-body font-bold text-zine-ink">{title}</span>
        <span className={`ml-auto max-w-[48%] text-right text-sm2 break-words ${active ? 'font-bold text-zine-terracotta' : 'text-zine-inkMuted'}`}>{summary}</span>
        <ChevronDown aria-hidden size={18} className={`shrink-0 text-zine-inkMuted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-4 flex flex-wrap gap-2">{children}</div>}
    </div>
  );
};

export const PeopleFiltersSheet: React.FC<{
  onOpenProfilePreferences: () => void;
  peopleActions?: React.ReactNode;
  scopeTitle?: string;
  photoOnly?: boolean;
  onPhotoOnlyChange?: (next: boolean) => void;
  photoOnlyBusy?: boolean;
  photoOnlyReady?: boolean;
  loading?: boolean;
  hideDistance?: boolean;
  value: PeopleFilters;
  onChange: (f: PeopleFilters) => void;
  goal?: GoalFilter;           // цель встречи хранится в App; на карте у неё свои чипы - там не передают
  onGoalChange?: (goal: GoalFilter) => void;
  myPrefs: MyPrefs;
  anyaPlasterOpen?: boolean;   // секция фильтрации по пластырю и закладкам
  resultCount: number;
  onClose: () => void;
}> = ({ onOpenProfilePreferences, peopleActions, scopeTitle, photoOnly, onPhotoOnlyChange, photoOnlyBusy, photoOnlyReady = true, loading, hideDistance, value: f, onChange, goal, onGoalChange, myPrefs, anyaPlasterOpen = false, resultCount, onClose }) => {
  useAnalyticsView('gulyai_filters_opened', undefined);
  const pTabs = f.plasterTabs || [];
  const set = (patch: Partial<PeopleFilters>) => onChange({ ...f, ...patch });
  const savedGender = profileGender(myPrefs);
  const savedAge = profileAge(myPrefs);
  const gender = f.genderFromProfile ? savedGender || 'all' : f.gender;
  const chooseGender = (value: PreferredGender) => {
    const fromProfile = value === (savedGender || 'all');
    set({ gender: fromProfile ? 'all' : value, genderFromProfile: fromProfile });
  };
  const chooseAges = (ages: AgeBucket[]) => set({ ages, ageFromProfile: !ages.length && !savedAge });
  const toggleAge = (id: AgeBucket) => chooseAges(f.ages.includes(id) ? f.ages.filter((a) => a !== id) : [...f.ages, id]);

  const togglePlasterTab = (tabId: PlasterTabKey) => {
    const exists = pTabs.includes(tabId);
    const nextTabs = exists ? pTabs.filter((t) => t !== tabId) : [...pTabs, tabId];
    set({
      plasterTabs: nextTabs,
      plasterOnly: nextTabs.length > 0 ? true : false
    });
  };

  const allThreeSelected = pTabs.length === PLASTER_TABS_META.length;

  const selected = goalFilterItems().find(item => item.id === goal);
  const plasterOptions = (
    <>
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
    </>
  );
  const companyOptions = (
    <>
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
    </>
  );
  const showLabel = photoOnlyBusy ? ui('Сохраняем…')
    : loading || (photoOnly && resultCount > 0) ? ui('Показать людей')
    : resultCount > 0 ? `Показать (${resultCount})` : 'Никого не нашлось';
  const footer = (
    <div className="grid grid-cols-[auto_1fr] gap-2">
      <button
        onClick={() => {
          telegramService.haptic('light');
          onChange({ ...DEFAULT_FILTERS });
          onGoalChange?.('all');
        }}
        className="h-12 px-4 rounded-zine-sm active:scale-[0.98] transition-transform bg-zine-card text-zine-ink text-body font-semibold cursor-pointer"
      >
        Сбросить
      </button>
      <button disabled={photoOnlyBusy} onClick={() => {
        telegramService.haptic('light');
        track('gulyai_filters_applied', { filters_count: countActiveFilters(f, myPrefs) });
        onClose();
      }} className="min-h-12 active:scale-[0.98] transition-transform rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer">
        {showLabel}
      </button>
    </div>
  );
  return (
    <BottomSheet title="Фильтры" onClose={onClose} footer={scopeTitle ? footer : undefined}>
      <div className="divide-y divide-zine-border">
        {onPhotoOnlyChange && (
          <div className="pb-3">
            {!photoOnlyReady ? <div className="h-24 rounded-zine bg-zine-card motion-safe:animate-pulse" role="status" aria-label={ui('Только с фото')} /> :
            <button type="button" role="switch" aria-checked={!!photoOnly} aria-busy={photoOnlyBusy}
              disabled={photoOnlyBusy} onClick={() => {
                telegramService.haptic('selection');
                onPhotoOnlyChange(!photoOnly);
              }}
              className="w-full flex items-center justify-between gap-3 p-4 rounded-zine bg-zine-card text-left active:scale-[0.98] transition-transform">
              <span>
                <span className="flex items-center gap-2 text-body font-bold text-zine-ink">
                  <Camera size={19} aria-hidden className="text-zine-terracotta" />{ui('Только с фото')}
                </span>
                <span className="block mt-1 text-sm2 text-zine-inkMuted">{ui('Люди без фото тоже не увидят тебя в ленте и на карте.')}</span>
              </span>
              <span className={`w-14 h-8 rounded-full p-1 shrink-0 transition-colors ${photoOnly ? 'bg-zine-sage' : 'bg-zine-border'} ${photoOnlyBusy ? 'animate-pulse' : ''}`}>
                <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${photoOnly ? 'translate-x-6' : ''}`} />
              </span>
            </button>}
          </div>
        )}
        {!scopeTitle && anyaPlasterOpen && (
          <Section title="Пластырь и закладки" hint="Можно выбрать всех с пластырем или отметить нужные закладки (каждую по отдельности или все сразу)">
            {plasterOptions}
          </Section>
        )}
        <Section title="Пол" context={savedGender && (
          <ProfileChoice active={f.genderFromProfile} label={ui(savedGender === 'male' ? 'Мужчины' : 'Женщины')}
            restore={() => set({ gender: 'all', genderFromProfile: true })} />
        )} columns={scopeTitle && 'grid-cols-[0.7fr_1fr_1fr]'}>
          <Chip active={gender === 'all'} onClick={() => chooseGender('all')}>Все</Chip>
          <Chip active={gender === 'male'} onClick={() => chooseGender('male')}>Мужчины</Chip>
          <Chip active={gender === 'female'} onClick={() => chooseGender('female')}>Женщины</Chip>
        </Section>

        <Section title="Возраст" context={savedAge && (
          <ProfileChoice active={f.ageFromProfile} label={`${savedAge.min}–${savedAge.max}`}
            restore={() => set({ ages: [], ageFromProfile: true })} />
        )} columns={scopeTitle && 'grid-cols-[1.14fr_1fr_1fr_1fr_0.8fr]'}>
          <Chip active={!f.ages.length && !(f.ageFromProfile && savedAge)} onClick={() => chooseAges([])}>Любой</Chip>
          {AGE_BUCKETS.map((b) => (
            <Chip key={b.id} active={f.ages.includes(b.id)} onClick={() => toggleAge(b.id)}>
              {b.id}
            </Chip>
          ))}
        </Section>

        <button
          type="button"
          disabled={photoOnlyBusy}
          onClick={() => {
            telegramService.haptic('light');
            onClose();
            onOpenProfilePreferences();
          }}
          className="block w-full min-h-[44px] py-3 text-left text-sm2 leading-snug text-zine-inkMuted cursor-pointer active:scale-[0.98] transition-transform"
        >
          {ui('Пол и возраст здесь только для поиска.')}<br />
          <span className="font-semibold text-zine-ink underline underline-offset-2">{ui('Настроить в анкете, кто тебя видит')}</span>
        </button>

        {scopeTitle && hideDistance && (
          <p className="py-4 flex justify-between gap-3 text-sm2 text-zine-inkMuted">
            <span>{ui('Где знакомиться?')}</span><b className="text-right text-zine-ink">{scopeTitle}</b>
          </p>
        )}
        {!hideDistance && <Section title="Расстояние" columns={scopeTitle && 'grid-cols-4'} context={scopeTitle}>
          {([1, 3, 10, 0] as const).map((km) => (
            <Chip key={km} active={f.maxKm === km} onClick={() => set({ maxKm: km })}>
              {km ? `До ${km} км` : scopeTitle ? ui('Любое') : getSavedUserCity().isMinsk ? 'Весь Минск' : 'Весь город'}
            </Chip>
          ))}
        </Section>}

        {goal && onGoalChange && (
          <Fold title="Чем заняться" active={goal !== 'all'} summary={goal === 'all' ? ui('Неважно') : [selected?.emoji, selected?.label].join(' ')}>
            <GoalChips value={goal} onChange={onGoalChange} wrapperClassName="flex flex-wrap gap-2" />
          </Fold>
        )}
        {!scopeTitle && <Section title="Обычно ходит">{companyOptions}</Section>}
        <Section title={scopeTitle ? ui('Местные и гости') : 'Кто'} columns={scopeTitle && 'grid-cols-[0.7fr_1fr_1.2fr]'}>
          <Chip active={f.who === 'all'} onClick={() => set({ who: 'all' })}>Все</Chip>
          <Chip active={f.who === 'locals'} onClick={() => set({ who: 'locals' })}>Местные</Chip>
          <Chip active={f.who === 'tourists'} onClick={() => set({ who: 'tourists' })}>🧳 Туристы</Chip>
        </Section>

        <div className="py-1">
          {myPrefs.openToSerious && (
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
        </div>
        {scopeTitle && anyaPlasterOpen && (
          <Fold title="Пластырь и закладки" active={!!f.plasterOnly || !!pTabs.length}
            summary={pTabs.length ? pTabs.length + ' / 3' : f.plasterOnly ? ui('🩹 С пластырем') : ui('Неважно')}>
            {plasterOptions}
          </Fold>
        )}
        {scopeTitle && (
          <Fold title="Обычно ходит" active={!!f.goesWith.length}
            summary={f.goesWith.length ? f.goesWith.map(g => ui(GOES_WITH[g].label)).join(', ') : ui('Неважно')}>
            {companyOptions}
          </Fold>
        )}
        {peopleActions && (
          <div className="pt-4">
            <p className="mb-2 text-sm2 font-bold text-zine-inkMuted">{ui('Мой статус')}</p>
            {peopleActions}
          </div>
        )}
      </div>
      {!scopeTitle && <div className="mt-3">{footer}</div>}
    </BottomSheet>
  );
};

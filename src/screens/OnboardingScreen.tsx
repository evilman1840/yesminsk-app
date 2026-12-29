import { useLanguageAccess } from '../i18n/language';
import { displayCity } from '../config/belarusCities';
import { LanguageSwitch } from '../components/ui/LanguageSwitch';
import React, { useEffect, useRef, useState } from 'react';
import { LegalCheckboxes, LegalSheet, LegalKind } from '../components/common/Legal';
import { LEGAL_UI } from '../texts/legal';
import { HeartHandshake, ShieldCheck, Cake, MapPin } from 'lucide-react';
import { telegramService } from '../services/telegram';
import { Logo } from '../components/ui/Logo';
import { useMainButton } from '../hooks/useTelegram';
import { CityPickerSheet, SelectedCityResult } from '../components/common/CityPickerSheet';
import { BelarusSettlement, QUICK_CITY_SLUGS, findCityBySlug } from '../config/belarusCities';
import { BELARUS_TEXTS as BT } from '../texts/belarus';

interface OnboardingScreenProps {
  initialCitySlug?: string;
  initialSuggestedCity?: (SelectedCityResult & { inviterName?: string }) | null;
  onAgree: (city: SelectedCityResult, choices: {terms:boolean; privacy:boolean}) => Promise<void>;
}

// Что внутри — главные акценты: люди и живые встречи
const FEATURES = [
  {
    emoji: '👋',
    color: 'bg-zine-mustard/15',
    title: 'Люди рядом',
    text: 'Найди человека по душе для тёплого общения по взаимной симпатии'
  },
  {
    emoji: '🗓',
    color: 'bg-zine-terracotta/10',
    title: 'Сходки',
    text: 'Кофе, прогулки, настолки: прийти в одиночку и оказаться среди единомышленников'
  }
];

// Правила — коротко, но обязательно
const RULES = [
  { Icon: Cake, text: 'Только 18+. Заметили кого-то младше? Пожалуйтесь на анкету' },
  { Icon: HeartHandshake, text: 'Дружеское общение по умолчанию, а большее только по взаимному согласию' },
  { Icon: ShieldCheck, text: 'Метка GPS смещена. Если ставишь точку вручную, выбери место в стороне от дома' }
];

/**
 * Первый экран для новичка: о чём приложение и два правила
 */
export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ initialCitySlug, initialSuggestedCity, onAgree }) => {
  const initialKnown = findCityBySlug(initialCitySlug) || findCityBySlug('minsk')!;
  const [selectedCity, setSelectedCity] = useState<SelectedCityResult>(() =>
    initialSuggestedCity || {
      cityId: initialKnown.slug,
      cityName: initialKnown.name,
      cityCoords: initialKnown.coords
    }
  );
  useEffect(() => {
    if (initialSuggestedCity && initialSuggestedCity.cityId !== selectedCity.cityId) {
      setSelectedCity(initialSuggestedCity);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSuggestedCity?.cityId]);
  const quickCities = QUICK_CITY_SLUGS.map((slug) => findCityBySlug(slug)).filter(Boolean) as BelarusSettlement[];
  const [isCityPickerOpen, setIsCityPickerOpen] = useState(false);
  const [choices, setChoices] = useState({ terms: false, privacy: false });
  const [highlight, setHighlight] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [doc, setDoc] = useState<LegalKind | null>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const checked = choices.terms && choices.privacy;
  const tryAgree = async () => {
    if (busy) return;
    if (!checked) {
      setHighlight(true);
      choicesRef.current?.scrollIntoView({ block: 'nearest' });
      telegramService.haptic('error');
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await onAgree(selectedCity, choices);
    } catch {
      setFailed(true);
      telegramService.haptic('error');
    } finally {
      setBusy(false);
    }
  };
  const canChooseLanguage = useLanguageAccess();
  const hasNativeAgree = useMainButton({
    text: 'Выходим гулять!',
    onClick: tryAgree,
    enabled: !busy,
    loading: busy,
    active: !doc && !isCityPickerOpen
  });
  return (
  <div className="flex flex-col h-full w-full bg-zine-paper overflow-y-auto px-6 pt-7">
    <div className={canChooseLanguage ? "flex flex-wrap gap-2 justify-between items-center" : "contents"}>
    <Logo
      size="lg"
      withTagline
      cityName={selectedCity.cityName}
      onClickTagline={() => {
        telegramService.haptic('light');
        setIsCityPickerOpen(true);
      }}
    />

    {canChooseLanguage && <LanguageSwitch draft disabled={busy} />}
    </div>

    {/* Выбор любого города или села Беларуси прямо на входе */}
    <div className="mt-4 p-3.5 rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-sm space-y-2.5">
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('selection');
          setIsCityPickerOpen(true);
        }}
        className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.98] transition-transform"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <MapPin size={20} className="shrink-0 text-zine-terracotta" />
          <span className="min-w-0">
            <span className="block text-cap text-zine-inkMuted">{BT.onboardingCityLabel}</span>
            <span className="block text-body font-bold text-zine-ink truncate">{displayCity(selectedCity.cityName)}</span>
          </span>
        </span>
        <span className="shrink-0 px-3 py-1.5 rounded-full bg-zine-terracotta/12 text-zine-terracotta text-sm2 font-bold">
          Другой ▾
        </span>
      </button>

      {/* Быстрые кнопки областных центров в 1 тап, чтобы жители регионов сразу замечали переключение */}
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {quickCities.map((c) => {
          const active = selectedCity.cityId === c.slug;
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setSelectedCity({ cityId: c.slug, cityName: c.name, cityCoords: c.coords });
              }}
              className={`min-h-[36px] px-3 rounded-full text-xs font-bold cursor-pointer active:scale-95 transition-transform ${
                active
                  ? 'bg-zine-terracotta text-white shadow-zine-sm'
                  : 'bg-zine-card border border-zine-border text-zine-ink'
              }`}
            >
              {displayCity(c.name)}
            </button>
          );
        })}
        {!QUICK_CITY_SLUGS.includes(selectedCity.cityId as any) && (
          <span className="min-h-[36px] px-3 rounded-full bg-zine-terracotta text-white text-xs font-bold inline-flex items-center">
            {displayCity(selectedCity.cityName)}
          </span>
        )}
      </div>
    </div>

    <h1 className="mt-5 font-serif font-bold text-display text-zine-ink">
      {BT.onboardingTitle(selectedCity.cityId, selectedCity.cityName)}
    </h1>
    <p className="mt-2 text-lead text-zine-inkMuted">Знакомься для дружбы или приходи на&nbsp;живые встречи в&nbsp;любом уголке Беларуси.</p>

    <div className="mt-5 space-y-3">
      {FEATURES.map(({ emoji, color, title, text }) => (
        <div key={title} className="flex gap-4 items-center">
          <div className={`w-12 h-12 rounded-zine-sm flex items-center justify-center shrink-0 text-[24px] leading-none ${color}`}>{emoji}</div>
          <div className="min-w-0">
            <h3 className="text-lead font-bold text-zine-ink">{title}</h3>
            <p className="text-body text-zine-inkMuted">{text}</p>
          </div>
        </div>
      ))}
    </div>

    <p className="mt-3.5 flex gap-2 items-start text-sm2 text-zine-inkMuted">
      <span className="shrink-0 leading-5" aria-hidden="true">📍</span>
      <span>Плюс подборка мест по настроению, чтобы не гадать, куда пойти</span>
    </p>

    <div className="mt-5 p-4 rounded-zine bg-zine-card space-y-2.5">
      {RULES.map(({ Icon, text }) => (
        <p key={text} className="flex gap-3 items-start text-sm2 text-zine-ink">
          <Icon size={20} className="shrink-0 mt-0.5 text-zine-terracotta" />
          <span>{text}</span>
        </p>
      ))}
    </div>

    <div ref={choicesRef} className="mt-auto pt-5 pb-4">
      <LegalCheckboxes
        choices={choices}
        onChange={(kind, checked) => setChoices((previous) => ({ ...previous, [kind]: checked }))}
        onOpen={setDoc}
        highlight={highlight}
        disabled={busy}
      />
      {highlight && !checked && <p role="alert" className="mt-1.5 text-sm2 font-semibold text-zine-danger">{LEGAL_UI.needConsent}</p>}
      {failed && <p role="alert" className="mt-1.5 text-sm2 font-semibold text-zine-danger">{LEGAL_UI.failed}</p>}
    </div>
    <div className="pb-6">
      {!hasNativeAgree && (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          telegramService.haptic('medium');
          tryAgree();
        }}
        className="w-full h-14 rounded-zine-sm bg-zine-terracotta active:bg-zine-terracottaHover text-white text-lead font-bold shadow-zine active:scale-[0.98] transition-transform cursor-pointer"
      >
        {busy ? 'Сохраняем…' : 'Выходим гулять!'}
      </button>
      )}
    </div>
    {doc && <LegalSheet kind={doc} onClose={() => setDoc(null)} />}
    {isCityPickerOpen && (
      <CityPickerSheet
        currentCityId={selectedCity.cityId}
        currentCityName={displayCity(selectedCity.cityName)}
        onSelect={(next) => {
          setSelectedCity(next);
          setIsCityPickerOpen(false);
        }}
        onClose={() => setIsCityPickerOpen(false)}
      />
    )}
  </div>
);
};

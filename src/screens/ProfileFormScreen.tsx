import { PeopleCitySheet, cityNames } from '../components/people/PeopleCities';
import { BottomSheet } from '../components/ui/BottomSheet';
import { QuestionnaireSummary } from '../profile/QuestionnaireSummary';
import { QuestionnaireEditor } from '../profile/QuestionnaireEditor';
import { Questionnaire, questionnaireCount, questionnaireComplete, legacyActivities, MissingProfileSection } from '../profile/questionnaire';
import { SerialTvSlot } from '../serial/SerialBits';
import React, { useState, useRef, useEffect } from 'react';
import { Camera, Check, ArrowLeft, Upload, Link as LinkIcon, Loader2, Navigation, Eye, EyeOff } from 'lucide-react';
import { AREA_GROUPS, RENAMED_AREAS } from '../config/areas';
import { LegalSheet, LegalKind } from '../components/common/Legal';
import { LEGAL_UI, PRIVACY } from '../texts/legal';
import { GOALS_CONFIG, ActivityGoal, Gender, PreferredGender, CasualPace, CASUAL_PACE_INFO, GoesWith, GOES_WITH, DigestFrequency, DIGEST_OPTIONS, TOURIST_AREA, isTouristArea, EMPATH, formatTime, CityStatus } from '../types';
import { HelpLine } from '../components/common/HelpLine';
import { telegramService, ThemePreference } from '../services/telegram';
import { compressImage, dataUrlBytes } from '../utils/compressImage';
import { PhotoPicker, PickedPhoto, photoFromUrl } from '../components/common/PhotoPicker';
import { PHOTO_TEXTS } from '../texts/photos';
import { GENDER_TEXTS, AGE_TEXTS, FACE_TEXTS } from '../texts/profile';
import { ACCOUNT_TEXTS } from '../texts/account';
import { HOME_TEXTS } from '../texts/home';
import { BotAccessBanner } from '../components/common/BotAccessBanner';
import { DeleteAccountSheet } from '../components/common/DeleteAccountSheet';
import { HelpSheet } from '../components/common/HelpSheet';
import { DonateSheet } from '../components/common/DonateSheet';
import { HiddenPlaces } from '../components/places/HiddenPlaces';
import { useBackButton, useClosingConfirmation, useMainButton } from '../hooks/useTelegram';
import { NO_PHOTO_URL } from '../utils/thumb';
import { NearbySettingsBlock } from '../components/common/NearbySettingsBlock';
import { NearbySettings } from '../texts/nearby';
import { CityPickerSheet } from '../components/common/CityPickerSheet';
import { MapPicker } from '../components/common/MapPicker';
import { findCityBySlug } from '../config/belarusCities';

interface ProfileFormScreenProps {
  initialData?: {
    questionnaire?: Questionnaire;
    name?: string;
    age?: string | number;
    ageConfirmed?: boolean;
    profileCompleted?: boolean;
    gender?: Gender;
    genderConfirmed?: boolean;
    preferredGender?: PreferredGender;
    preferredAgeRange?: { min: number; max: number };
    openToSerious?: boolean;
    openToCasual?: boolean;
    casualPace?: CasualPace;
    photoOnly?: boolean;
    bio?: string;
    username?: string;
    goals?: ActivityGoal[];
    goal?: ActivityGoal;
    customGoal?: string;
    goesWith?: GoesWith;
    digest?: DigestFrequency;
    isEmpath?: boolean;
    ventUntil?: string | null;
    avatarUrl?: string;
    area?: string;
    frequentCityIds?: string[];
    cityId?: string;
    cityName?: string;
    isTourist?: boolean;
    isProfileActive?: boolean;
    isGuide?: boolean;
    guideAbout?: string;
    coordinates?: [number, number];
    photos?: string[];
    locationManual?: boolean;
    nearby?: NearbySettings; // блок «Сходки рядом»
  };
  onSave: (data: {
    questionnaire?: Questionnaire;
    name: string;
    age: string;
    ageConfirmed?: boolean;
    gender: Gender;
    genderConfirmed?: boolean;
    preferredGender: PreferredGender;
    preferredAgeRange: { min: number; max: number };
    openToSerious: boolean;
    openToCasual: boolean;
    casualPace: CasualPace;
    photoOnly: boolean;
    bio: string;
    goals: ActivityGoal[];
    goal: ActivityGoal;
    customGoal: string;
    goesWith?: GoesWith;
    digest: DigestFrequency;
    isEmpath: boolean;
    avatarUrl?: string;
    photos: string[]; // id ещё до 5 фото
    area: string;
    frequentCityIds?: string[];
    cityId?: string;
    cityName?: string;
    cityCoords?: [number, number];
    isTourist: boolean;
    isProfileActive: boolean;
    isGuide: boolean;
    guideAbout: string;
    coordinates?: [number, number];
  }) => Promise<void> | void;
  onBack?: () => void;
  cityStatus?: CityStatus | null;
  onSetVent?: (hours: number) => Promise<void>;
  onDeleteAccount?: () => Promise<void>; // «Удалить аккаунт» внизу анкеты
  onAddToHome?: () => void;              // совет «добавь на экран телефона» // «🫂 Хочется поныть» — включается сразу, без «Сохранить»
  isFirstTime?: boolean;
  onPlacesChanged?: () => void; // вернули скрытое место — обновить список мест
  onEventsChanged?: () => void; // вернули скрытую сходку — обновить список сходок
  focusQuestionnaire?: boolean;
  focusSection?: MissingProfileSection | 'preferences' | null;
  focusNearby?: boolean; // открыли по «Настроить или выключить» из бота — сразу к блоку «Сходки рядом»
  onNearbyChange?: (next: NearbySettings) => void;
  topPlasterSlot?: React.ReactNode;
}


const DEFAULT_AVATAR = NO_PHOTO_URL; // нейтральный силуэт, пока нет своего фото

export const ProfileFormScreen: React.FC<ProfileFormScreenProps> = ({
  initialData,
  onSave,
  onBack,
  isFirstTime = false,
  onPlacesChanged,
  onEventsChanged,
  focusQuestionnaire,
  focusSection,
  focusNearby,
  onNearbyChange,
  onSetVent,
  onDeleteAccount,
  onAddToHome,
  cityStatus,
  topPlasterSlot
}) => {
  const preferencesRef = useRef<HTMLSpanElement>(null);
  const photoSectionRef = useRef<HTMLDivElement>(null);
  const bioSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusSection === 'preferences') {
      const frame = requestAnimationFrame(() => preferencesRef.current?.scrollIntoView({ block: 'start' }));
      return () => cancelAnimationFrame(frame);
    }
    if (focusSection === 'photo' && photoSectionRef.current) {
      requestAnimationFrame(() => photoSectionRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    } else if (focusSection === 'bio' && bioSectionRef.current) {
      requestAnimationFrame(() => {
        bioSectionRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        const textarea = bioSectionRef.current?.querySelector('textarea');
        textarea?.focus();
      });
    }
  }, [focusSection]);

  const [questionnaire, setQuestionnaire] = useState<Questionnaire>(initialData?.questionnaire || { version: 1 });
  const [savedQuestionnaire, setSavedQuestionnaire] = useState(JSON.stringify(initialData?.questionnaire || { version: 1 }));
  const [publicPreview, setPublicPreview] = useState(false);
  const [cityId, setCityId] = useState<string>(initialData?.cityId || 'minsk');
  const [cityName, setCityName] = useState<string>(initialData?.cityName || 'Минск');
  const [visitsOpen, setVisitsOpen] = useState(false);
  const [frequentCityIds, setFrequentCityIds] = useState<string[]>((initialData?.frequentCityIds || []).filter(id => id !== cityId));
  const [cityCoords, setCityCoords] = useState<[number, number] | undefined>(undefined);
  const [isCityPickerOpen, setIsCityPickerOpen] = useState(false);
  const [isCityPinOpen, setIsCityPinOpen] = useState(false);
  const tgUser = telegramService.getUser();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalKind | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false); // «Как это работает» — раньше был «?» на карте
  const [isDonateOpen, setIsDonateOpen] = useState(false);

  const [name, setName] = useState<string>(
    initialData?.name || tgUser?.first_name || ''
  );
  // Возраст по умолчанию (25) не подставляем: человек должен указать сам
  const [age, setAge] = useState<string>(initialData?.ageConfirmed && initialData?.age ? String(initialData.age) : '');
  // Пол не выбран сам (по умолчанию «Не скажу») — пусто, человек выбирает
  const [gender, setGender] = useState<Gender | ''>(
    initialData?.genderConfirmed || (initialData?.gender && initialData.gender !== 'not_specified') ? initialData!.gender! : ''
  );
  const [preferredGender, setPreferredGender] = useState<PreferredGender>(
    initialData?.preferredGender || 'all'
  );
  const [openToSerious, setOpenToSerious] = useState<boolean>(Boolean(initialData?.openToSerious));
  const [openToCasual, setOpenToCasual] = useState<boolean>(Boolean(initialData?.openToCasual));
  const [casualPace, setCasualPace] = useState<CasualPace>(initialData?.casualPace || 'chat_first');
  // Строкой: поле можно очистить и вписать «25»; в 18–99 приводим, когда уходим с поля и при сохранении
  const [minAge, setMinAge] = useState<string>(String(initialData?.preferredAgeRange?.min || 18));
  const [maxAge, setMaxAge] = useState<string>(String(initialData?.preferredAgeRange?.max || 99));
  const clampAge = (v: string, fallback: number) => Math.min(99, Math.max(18, Number(v) || fallback));
  const fixAgeRange = () => {
    const lo = clampAge(minAge, 18);
    const hi = clampAge(maxAge, 99);
    setMinAge(String(Math.min(lo, hi)));
    setMaxAge(String(Math.max(lo, hi)));
  };

  const [bio, setBio] = useState<string>(
    initialData?.bio || ''
  );
  // Новичку интересы не выбираем заранее: пусть отметит сам
  const [selectedGoals, setSelectedGoals] = useState<ActivityGoal[]>(
    initialData?.goals && initialData.goals.length > 0
      ? initialData.goals
      : initialData?.profileCompleted && initialData?.goal
      ? [initialData.goal]
      : []
  );
  const [customGoal, setCustomGoal] = useState<string>(initialData?.customGoal || '');
  const [goesWith, setGoesWith] = useState<GoesWith | undefined>(initialData?.goesWith);
  const [digest, setDigest] = useState<DigestFrequency>(initialData?.digest || 'weekend');
  const [isEmpath, setIsEmpath] = useState<boolean>(Boolean(initialData?.isEmpath));
  const [isVentBusy, setIsVentBusy] = useState(false);
  const isVenting = Boolean(initialData?.ventUntil && new Date(initialData.ventUntil).getTime() > Date.now());
  const [avatarUrl, setAvatarUrl] = useState<string>(
    initialData?.avatarUrl || tgUser?.photo_url || DEFAULT_AVATAR
  );
  // Старое тяжёлое фото (загружено до сжатия) пережимаем — иначе анкета не сохранится
  useEffect(() => {
    if (!avatarUrl.startsWith('data:') || dataUrlBytes(avatarUrl) <= 400 * 1024) return;
    compressImage(avatarUrl).then(setAvatarUrl).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [area, setArea] = useState<string>(
    isTouristArea(initialData?.area) ? TOURIST_AREA : RENAMED_AREAS[initialData?.area || ''] || initialData?.area || 'Немига / Центр'
  );
  const [coordinates, setCoordinates] = useState<[number, number] | undefined>(
    initialData?.coordinates
  );

  const [isProfileActive, setIsProfileActive] = useState<boolean>(
    initialData?.isProfileActive !== false
  );

  const [isGuide, setIsGuide] = useState<boolean>(Boolean(initialData?.isGuide));
  const [guideAbout, setGuideAbout] = useState<string>(initialData?.guideAbout || '');
  const [justSaved, setJustSaved] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>(() => telegramService.getThemePreference());
  const [photoOnly, setPhotoOnly] = useState<boolean>(Boolean(initialData?.photoOnly));

  const [isLocating, setIsLocating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Несохранённый текст — Telegram переспросит перед закрытием
  const isDirty =
    JSON.stringify(questionnaire) !== savedQuestionnaire ||
    name !== (initialData?.name || tgUser?.first_name || '') ||
    bio !== (initialData?.bio || '') ||
    customGoal !== (initialData?.customGoal || '') ||
    guideAbout !== (initialData?.guideAbout || '');
  useClosingConfirmation(isFirstTime || isDirty);

  useBackButton(!isFirstTime && onBack ? onBack : null);
  const hasNativeSave = useMainButton({
    analyticsElement: 'profile_save',
    text: justSaved ? 'Сохранено ✓' : isFirstTime ? 'Готово, на карту!' : 'Сохранить',
    onClick: () => handleSave(),
    loading: isSaving,
    enabled: !isPhotoUploading && !isUploading,
    active: !publicPreview
  });

  // Определение геолокации по GPS
  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      telegramService.alert('Геолокация не поддерживается вашим браузером');
      return;
    }

    telegramService.haptic('selection');
    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const userLat = Number(pos.coords.latitude.toFixed(6));
        const userLng = Number(pos.coords.longitude.toFixed(6));
        setCoordinates([userLat, userLng]);
        telegramService.haptic('success');
      },
      (err) => {
        setIsLocating(false);
        console.warn('GPS error:', err);
        telegramService.alert('Не удалось получить точные координаты. Проверьте разрешение геолокации.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleGoal = (goal: ActivityGoal) => {
    telegramService.haptic('selection');
    if (selectedGoals.includes(goal)) {
      if (selectedGoals.length > 1) {
        setSelectedGoals(selectedGoals.filter((g) => g !== goal));
      }
    } else {
      setSelectedGoals([...selectedGoals, goal]);
    }
  };

  // Переключатели и выбор района сохраняются сразу — как «Хочется поныть» и тема. Текст — по кнопке
  // Ещё до 5 фото: сохраняются сами, как и настройки ниже
  const [photos, setPhotos] = useState<PickedPhoto[]>((initialData?.photos || []).map(photoFromUrl));

  const photoIds = photos.map((p) => p.id).filter(Boolean);

  const settingsSnapshot = JSON.stringify([isEmpath, photoOnly, goesWith, area, cityId, cityName, frequentCityIds, digest, isGuide, isProfileActive, isPhotoUploading ? null : photoIds]);
  const lastSavedSettings = useRef(settingsSnapshot);
  useEffect(() => {
    if (isFirstTime || settingsSnapshot === lastSavedSettings.current) return;
    const timer = setTimeout(() => {
      lastSavedSettings.current = settingsSnapshot;
      handleSave(true);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsSnapshot]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // чтобы можно было выбрать то же фото ещё раз
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorText('Выбери файл с фотографией (JPG или PNG)');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setErrorText('Фото слишком большое, выбери другое (до 25 МБ)');
      return;
    }

    setIsUploading(true);
    setErrorText(null);
    try {
      // Сжимаем фото, чтобы анкета быстро грузилась и не переполняла базу
      const compressed = await compressImage(file);
      setAvatarUrl(compressed);
      telegramService.haptic('success');
    } catch {
      setErrorText('Не получилось обработать фото. Попробуй другое');
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyCustomUrl = () => {
    if (!customUrl.trim()) return;
    try {
      new URL(customUrl.trim());
      setAvatarUrl(customUrl.trim());
      setShowUrlInput(false);
      setCustomUrl('');
      telegramService.haptic('success');
    } catch {
      setErrorText('Укажи корректную ссылку на изображение (с http:// или https://)');
    }
  };

  // silent — автосохранение переключателей: без вибрации «успеха», но ошибки показываем
  const handleSave = async (silent = false) => {
    if (isSaving || isPhotoUploading || isUploading) return;
    setErrorText(null);
    if (isPhotoUploading && !silent) {
      setErrorText(PHOTO_TEXTS.wait);
      return;
    }

    if (!name.trim()) {
      setErrorText('Пожалуйста, укажи имя');
      telegramService.haptic('warning');
      return;
    }

    if (selectedGoals.length === 0) {
      setErrorText(AGE_TEXTS.goalsRequired);
      telegramService.haptic('warning');
      return;
    }

    if (!age.trim()) {
      setErrorText(AGE_TEXTS.required);
      telegramService.haptic('warning');
      return;
    }

    if (Number(age) < 18) {
      setErrorText(AGE_TEXTS.under18);
      telegramService.haptic('warning');
      return;
    }

    if (!Number.isInteger(Number(age)) || Number(age) > 99) {
      setErrorText(AGE_TEXTS.invalid);
      telegramService.haptic('warning');
      return;
    }

    if (!gender) {
      setErrorText(GENDER_TEXTS.required);
      telegramService.haptic('warning');
      return;
    }

    if (selectedGoals.includes('other') && !customGoal.trim()) {
      setErrorText('Напиши свою идею, например «Караоке»');
      telegramService.haptic('warning');
      return;
    }

    setIsSaving(true);

    try {
      const isTourist = isTouristArea(area);

      await onSave({
        questionnaire,
        name: name.trim(),
        age: age.trim(),
        ageConfirmed: true,
        gender: gender as Gender,
        genderConfirmed: true,
        preferredGender,
        openToSerious,
        openToCasual,
        casualPace,
        photoOnly,
        preferredAgeRange: {
          min: Math.min(clampAge(minAge, 18), clampAge(maxAge, 99)),
          max: Math.max(clampAge(minAge, 18), clampAge(maxAge, 99))
        },
        bio: bio.trim(),
        goals: selectedGoals,
        goal: selectedGoals[0],
        customGoal: selectedGoals.includes('other') ? customGoal.trim() : '',
        goesWith,
        digest,
        isEmpath,
        // Фото отправляем, только если оно новое — иначе каждое переключение настроек гоняло бы его на сервер
        avatarUrl: avatarUrl !== initialData?.avatarUrl ? avatarUrl : undefined,
        photos: photoIds,
        area: cityId === 'minsk' ? area : cityName,
        cityId,
        cityName,
        frequentCityIds,
        cityCoords,
        isTourist,
        isProfileActive,
        isGuide: isGuide && !isTourist,
        guideAbout: guideAbout.trim(),
        coordinates
      });
      setSavedQuestionnaire(JSON.stringify(questionnaire));
      telegramService.haptic(silent ? 'light' : 'success');
      if (!isFirstTime) {
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 2500);
      }
    } catch (err: any) {
      setErrorText(err.message || 'Ошибка сохранения профиля на сервере');
      telegramService.haptic('error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-zine-paper overflow-hidden">
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-6">
        <div className="flex items-center gap-2">
          {!isFirstTime && onBack && (
            <button
              onClick={() => {
                telegramService.haptic('light');
                onBack();
              }}
              aria-label="Назад"
              className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-zine-ink cursor-pointer"
            >
              <ArrowLeft size={24} />
            </button>
          )}
          <h1 className="font-serif font-bold text-display text-zine-ink">
            {isFirstTime ? 'Расскажи о себе' : 'Моя анкета'}
          </h1>
        </div>
        {!isFirstTime && topPlasterSlot}
        {isFirstTime && (
          <p className="mt-2 text-body text-zine-inkMuted">Пара минут, и тебя увидят люди рядом.</p>
        )}

          {/* С кем комфортно: пол, возраст компании, только с фото — сразу после «О себе», всегда раскрыто */}
          <Section>
            <span ref={preferencesRef} className="block scroll-mt-20 text-body font-bold text-zine-ink">{GENDER_TEXTS.prefsTitle}</span>
            <span className="block text-sm2 text-zine-inkMuted">{GENDER_TEXTS.prefsHint}</span>
            <div className="mt-4 space-y-4">
              <p className="p-3 rounded-zine-sm bg-zine-card text-sm2 text-zine-ink">
                🛡 Тебя увидят только те, кто подходит под эти настройки. Остальным твоя анкета не покажется.
              </p>
              <Label text="С кем комфортно встречаться">
                <Segmented
                  value={preferredGender}
                  onChange={(v) => setPreferredGender(v as PreferredGender)}
                  options={[
                    { id: 'all', label: 'Со всеми' },
                    { id: 'female', label: 'С женщинами' },
                    { id: 'male', label: 'С мужчинами' }
                  ]}
                />
              </Label>
              <Label text="Возраст компании" hint={`от ${minAge} до ${maxAge}`}>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="18"
                    max="99"
                    value={minAge}
                    onChange={(e) => setMinAge(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    onBlur={fixAgeRange}
                    className="field text-center"
                  />
                  <span className="text-body text-zine-inkMuted">-</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="18"
                    max="99"
                    value={maxAge}
                    onChange={(e) => setMaxAge(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    onBlur={fixAgeRange}
                    className="field text-center"
                  />
                </div>
              </Label>
              {/* Только с фото: в обе стороны, сохраняется сразу */}
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  setPhotoOnly((v) => !v);
                }}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span>
                  <span className="block text-body font-bold text-zine-ink">{FACE_TEXTS.toggleTitle}</span>
                  <span className="block text-sm2 text-zine-inkMuted">{FACE_TEXTS.toggleHint}</span>
                </span>
                <span className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${photoOnly ? 'bg-zine-terracotta' : 'bg-zine-border'}`}>
                  <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${photoOnly ? 'translate-x-6' : 'translate-x-0'}`} />
                </span>
              </button>

              {/* Приватные форматы общения и границы: видны только тем, кто выбрал то же самое */}
              <div className="pt-4 border-t border-zine-border/70 space-y-3">
                <div>
                  <span className="block text-body font-bold text-zine-ink">Формат общения и границы</span>
                  <p className="mt-1 p-3 rounded-zine-sm bg-zine-card text-sm2 text-zine-ink leading-snug">
                    🔒 Эти отметки приватные: их видят только те, кто выбрал то же самое. Если человек ищет только дружбу, он не увидит твои пометки про отношения или близость.
                  </p>
                </div>

                {/* Дружба включена у всех по умолчанию */}
                <div className="p-3.5 rounded-zine-sm border border-zine-border bg-zine-card/60 flex items-start justify-between gap-3">
                  <div>
                    <span className="block text-body font-bold text-zine-ink">🤝 Дружба и компании</span>
                    <span className="block text-sm2 text-zine-inkMuted">Прогулки, кофе, сходки и живое общение без романтики</span>
                  </div>
                  <span className="shrink-0 rounded-full bg-zine-sage/20 px-2.5 py-1 text-cap font-bold text-zine-sage">
                    Всегда
                  </span>
                </div>

                {/* Серьёзные отношения: свои видят своих в ленте, на карте и в чате */}
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    setOpenToSerious((v) => !v);
                  }}
                  className={`w-full p-3.5 rounded-zine-sm border-2 flex items-start justify-between gap-3 text-left transition-colors active:scale-[0.99] cursor-pointer ${
                    openToSerious ? 'border-[#C77D86] bg-[#C77D86]/10' : 'border-zine-border bg-zine-cardElevated'
                  }`}
                >
                  <div>
                    <span className="block text-body font-bold text-zine-ink">❤️ Серьёзные отношения</span>
                    <span className="block text-sm2 text-zine-inkMuted leading-snug">
                      Ищу своего человека для серьёзных отношений. Такие анкеты выделятся в ленте и на карте - это увидят только те, кто тоже выбрал этот пункт.
                    </span>
                  </div>
                  <span className={`mt-0.5 w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${openToSerious ? 'bg-[#C77D86]' : 'bg-zine-border'}`}>
                    <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${openToSerious ? 'translate-x-6' : 'translate-x-0'}`} />
                  </span>
                </button>

                {/* Близость без обязательств: 100% скрыто в ленте и на карте, раскрывается только в чате при совпадении */}
                <div
                  className={`p-3.5 rounded-zine-sm border-2 transition-colors ${
                    openToCasual ? 'border-zine-terracotta/60 bg-zine-terracotta/5' : 'border-zine-border bg-zine-cardElevated'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('selection');
                      setOpenToCasual((v) => !v);
                    }}
                    className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                  >
                    <div>
                      <span className="block text-body font-bold text-zine-ink">🔥 Без обязательств</span>
                      <span className="block text-sm2 text-zine-inkMuted leading-snug">
                        Лёгкий формат 18+ без давления и коммерции. Темп выбираешь ты: сначала пообщаться, кофе в людном месте или без долгих переписок. В ленте и на карте скрыто - откроется только в чате после взаимного 👋, если совпало у обоих.
                      </span>
                    </div>
                    <span className={`mt-0.5 w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${openToCasual ? 'bg-zine-terracotta' : 'bg-zine-border'}`}>
                      <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${openToCasual ? 'translate-x-6' : 'translate-x-0'}`} />
                    </span>
                  </button>

                  {openToCasual && (
                    <div className="mt-3 pt-3 border-t border-zine-border/70 space-y-2">
                      <p className="text-cap font-bold text-zine-ink">Какой темп тебе комфортен?</p>
                      {(['chat_first', 'coffee_first', 'direct'] as CasualPace[]).map((pace) => {
                        const info = CASUAL_PACE_INFO[pace];
                        const active = casualPace === pace;
                        return (
                          <button
                            key={pace}
                            type="button"
                            onClick={() => {
                              telegramService.haptic('selection');
                              setCasualPace(pace);
                            }}
                            className={`w-full min-h-[48px] px-3 py-2.5 rounded-zine-sm border text-left transition-transform active:scale-[0.99] cursor-pointer ${
                              active
                                ? 'border-zine-terracotta bg-zine-terracotta/15 text-zine-ink'
                                : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                            }`}
                          >
                            <span className="block text-sm2 font-bold">
                              {info.emoji} {info.label}
                            </span>
                            <span className="block text-cap text-zine-inkMuted leading-snug">{info.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Section>


        {/* «Как это работает» — сразу наверху */}
        {!isFirstTime && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              setIsHelpOpen(true);
            }}
            data-analytics="profile_help"
            className="mt-4 w-full p-4 rounded-zine bg-zine-terracotta/10 border border-zine-terracotta/25 flex items-center gap-3 text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="text-[28px] leading-none">{cityStatus && !cityStatus.ignited && cityStatus.cityId !== 'minsk' ? '🔥' : '❓'}</span>
            <span>
              <span className="block text-body font-bold text-zine-ink">Как это работает</span>
              <span className="block text-sm2 text-zine-inkMuted">
                {cityStatus && !cityStatus.ignited && cityStatus.cityId !== 'minsk'
                  ? `Как зажигаем ${cityStatus.cityName} и собираем первые встречи`
                  : 'Карта, Аня, «Хочу сходить», сходки и чаты за минуту'}
              </span>
            </span>
          </button>
        )}
        {isHelpOpen && <HelpSheet cityStatus={cityStatus} onClose={() => setIsHelpOpen(false)} />}

        {/* Донат — сразу под «Как это работает»: сюда приходят те, кто уже решил поддержать */}
        {!isFirstTime && (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              setIsDonateOpen(true);
            }}
            data-analytics="profile_donate"
            className="mt-2 w-full p-4 rounded-zine bg-zine-cardElevated border border-zine-border flex items-center gap-3 text-left cursor-pointer"
          >
            <span className="heartbeat block text-[28px] leading-none">❤️</span>
            <span>
              <span className="block text-body font-bold text-zine-ink">Поддержать «ГУЛЯЙ!»</span>
              <span className="block text-sm2 text-zine-inkMuted">Чтобы приложение оставалось бесплатным</span>
            </span>
          </button>
        )}
        {isDonateOpen && <DonateSheet source="profile" onClose={() => setIsDonateOpen(false)} />}


        <div className="mt-5 space-y-4">
          {/* Бот не может писать — просим разрешить (иначе не дойдут напоминания и совпадения) */}
          {!isFirstTime && <BotAccessBanner />}

          {!isFirstTime && <div className="rounded-zine bg-zine-card px-4 py-3">
            <p className="text-body font-bold">{name}{age ? `, ${age}` : ''}</p>
            <p className="text-sm2 text-zine-inkMuted">{area}</p>
            <button type="button" onClick={() => setPublicPreview(true)} className="mt-2 w-full min-h-11 rounded-zine-sm border border-zine-border text-sm2 font-semibold">Посмотреть глазами других</button>
          </div>}
          <QuestionnaireEditor cityId={cityId} value={questionnaire} onChange={next => {
            if (next.activities?.length && JSON.stringify(next.activities) !== JSON.stringify(questionnaire.activities)) {
              const legacy = legacyActivities(next.activities);
              setSelectedGoals(legacy.goals); setCustomGoal(legacy.customGoal);
            }
            setQuestionnaire(next);
          }} focus={focusQuestionnaire || focusSection === 'questionnaire'} />
          <ProfileGroup title="Фото и о себе" summary="Имя, возраст, фото и пара слов о тебе" open={isFirstTime || focusSection === 'photo' || focusSection === 'bio'}>
          {/* Фото */}
          <div ref={photoSectionRef}>
          <Section>
            <div className="flex flex-col items-center text-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative cursor-pointer"
                aria-label="Сменить фото"
              >
                <img src={avatarUrl} alt={name} className="w-28 h-28 rounded-full object-cover border-4 border-zine-cardElevated shadow-zine" />
                <span className="absolute bottom-0 right-0 w-10 h-10 rounded-full bg-zine-terracotta text-white flex items-center justify-center border-4 border-zine-cardElevated">
                  {isUploading ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
                </span>
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              <p className="mt-3 text-sm2 text-zine-inkMuted text-balance">
                Некоторым спокойнее и проще общаться, когда видно лицо собеседника. Показывать своё лицо необязательно.
              </p>

              <div className="grid grid-cols-2 gap-2 w-full mt-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-12 rounded-zine-sm bg-zine-card text-zine-ink text-sm2 font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload size={18} />
                  <span>Загрузить фото</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUrlInput(!showUrlInput)}
                  className="h-12 rounded-zine-sm bg-zine-card text-zine-ink text-sm2 font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LinkIcon size={18} />
                  <span>По ссылке</span>
                </button>
              </div>


              {showUrlInput && (
                <div className="w-full mt-2 flex gap-2">
                  <input
                    type="url"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://… ссылка на фото"
                    className="field flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCustomUrl}
                    className="h-12 px-5 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold cursor-pointer"
                  >
                    ОК
                  </button>
                </div>
              )}
            </div>
          </Section>
          </div>

          {/* Ещё до 5 фото */}
          <Section title={PHOTO_TEXTS.profileTitle} subtitle={PHOTO_TEXTS.profileHint}>
            <PhotoPicker value={photos} onChange={setPhotos} onBusyChange={setIsPhotoUploading} showCover={false} />
          </Section>

          {/* Имя, возраст, о себе */}
          <Section>
            <div className="grid grid-cols-[1fr_96px] gap-3">
              <Label text="Имя">
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Как тебя зовут?" className="field" />
              </Label>
              <Label text="Возраст">
                <input
                  type="number"
                  inputMode="numeric"
                  min="18"
                  max="99"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder={AGE_TEXTS.placeholder}
                  className={`field text-center ${age.trim() ? '' : 'ring-2 ring-zine-terracotta/60'}`}
                />
              </Label>
            </div>
            {!age.trim() && <p className="mt-2 text-cap font-semibold text-zine-terracotta">{AGE_TEXTS.required}</p>}

            {/* Пол — рядом с возрастом: по нему подбираются люди, кому так комфортнее */}
            <div className="mt-4">
              <Label text={GENDER_TEXTS.label}>
                <div className={gender ? '' : 'rounded-zine-sm ring-2 ring-zine-terracotta/60'}>
                  <Segmented
                    value={gender}
                    onChange={(v) => setGender(v as Gender)}
                    options={[
                      { id: 'female', label: GENDER_TEXTS.female },
                      { id: 'male', label: GENDER_TEXTS.male },
                      { id: 'not_specified', label: GENDER_TEXTS.unset }
                    ]}
                  />
                </div>
              </Label>
              {!gender && <p className="mt-2 text-cap font-semibold text-zine-terracotta">{GENDER_TEXTS.required}</p>}
            </div>

            <div ref={bioSectionRef} className="mt-4">
              <Label text="О себе" hint={`${bio.length}/200`}>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Люблю спешелти кофе на Киселёва и неспешные прогулки вдоль Свислочи"
                  className="field"
                />
              </Label>
            </div>
          </Section>


          </ProfileGroup>
          <ProfileGroup title="Занятия и моя точка на карте" summary="Текущие интересы для фильтров, как ты ходишь, район" open={isFirstTime}>
          {/* Цели */}
          {!questionnaire.activities?.length && <Section title="Что тебе интересно?" subtitle="Можно выбрать несколько">
            {selectedGoals.length === 0 && <p className="-mt-1 mb-3 text-cap font-semibold text-zine-terracotta">{AGE_TEXTS.goalsRequired}</p>}
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(GOALS_CONFIG) as ActivityGoal[]).filter((key) => key !== 'other').map((key) => {
                const item = GOALS_CONFIG[key];
                const isSelected = selectedGoals.includes(key);
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => toggleGoal(key)}
                    className={`relative min-h-[76px] p-3 rounded-zine-sm border-2 text-left flex flex-col justify-between gap-1 transition-colors cursor-pointer ${
                      isSelected ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-cardElevated'
                    }`}
                  >
                    <span className="text-[24px] leading-none">{item.emoji}</span>
                    <span className="text-sm2 font-semibold text-zine-ink leading-tight">{item.label}</span>
                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-zine-terracotta text-white flex items-center justify-center">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {/* Своя идея: человек сам пишет, что ему интересно */}
            <button
              type="button"
              onClick={() => toggleGoal('other')}
              className={`relative mt-2 w-full h-14 px-3 rounded-zine-sm border-2 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                selectedGoals.includes('other') ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-dashed border-zine-border bg-zine-cardElevated'
              }`}
            >
              <span className="text-[24px] leading-none">✨</span>
              <span className="text-sm2 font-semibold text-zine-ink">Своя идея: впиши свою</span>
              {selectedGoals.includes('other') && (
                <span className="absolute top-1/2 -translate-y-1/2 right-3 w-6 h-6 rounded-full bg-zine-terracotta text-white flex items-center justify-center">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
            </button>
            {selectedGoals.includes('other') && (
              <input
                type="text"
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value.slice(0, 30))}
                placeholder="Караоке, йога, квизы…"
                className="field mt-2"
              />
            )}
          </Section>

          }
          {questionnaire.activities?.length > 0 && <p className="text-sm2 text-zine-inkMuted">Занятия для поиска обновляются по ответу «На что тебя можно позвать?» выше.</p>}
          {/* Обычно хожу: без компании, парой, компанией, с детьми */}
          <Section title="Обычно хожу" subtitle="Так проще найти тех, кто ходит так же">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(GOES_WITH) as GoesWith[]).map((g) => {
                const isSelected = goesWith === g;
                return (
                  <button
                    type="button"
                    key={g}
                    onClick={() => {
                      telegramService.haptic('selection');
                      setGoesWith(isSelected ? undefined : g);
                    }}
                    className={`min-h-[56px] px-3 rounded-zine-sm border-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                      isSelected ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-cardElevated'
                    }`}
                  >
                    <span className="text-[22px] leading-none">{GOES_WITH[g].emoji}</span>
                    <span className="text-sm2 font-semibold text-zine-ink leading-tight">{GOES_WITH[g].label}</span>
                  </button>
                );
              })}
            </div>
          </Section>

          {/* Город или село Беларуси + район (для Минска) или точка (для других городов) */}
          <Section
            title="Где ты в Беларуси?"
            subtitle="Метка GPS смещается. Если ставишь точку вручную, другие увидят её там, где ты выберешь"
          >
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIsCityPickerOpen(true);
              }}
              className="w-full min-h-[50px] px-4 py-2.5 rounded-zine-sm bg-zine-card border border-zine-border flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
            >
              <span className="min-w-0">
                <span className="block text-cap text-zine-inkMuted">Город, посёлок или село</span>
                <span className="block text-body font-bold text-zine-ink truncate">{cityName}</span>
              </span>
              <span className="shrink-0 px-3 py-1 rounded-full bg-zine-terracotta/12 text-zine-terracotta text-sm2 font-bold">
                Сменить
              </span>
            </button>

            {cityId === 'minsk' ? (
              <div className="mt-3">
                <span className="block mb-1.5 text-sm2 font-semibold text-zine-ink">Район Минска</span>
                <select
                  value={area}
                  onChange={(e) => {
                    setArea(e.target.value);
                    setCoordinates(undefined);
                    telegramService.haptic('selection');
                  }}
                  className="field"
                >
                  <option value={TOURIST_AREA}>🧳 {TOURIST_AREA}</option>
                  {AREA_GROUPS.map((g) => (
                    <optgroup key={g.title} label={g.title}>
                      {Object.keys(g.areas).map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            ) : findCityBySlug(cityId)?.kind === 'regional' ? (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setIsCityPinOpen(true);
                }}
                className="mt-2.5 w-full min-h-[48px] rounded-zine-sm bg-zine-card border border-zine-border text-zine-ink text-sm2 font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
              >
                <span>📍 Указать свою часть города на карте</span>
              </button>
            ) : (
              <p className="mt-2.5 p-3 rounded-zine-sm bg-zine-card text-sm2 text-zine-inkMuted">
                Твоя метка ставится у центра населённого пункта со случайным смещением 500-800 м. В ленте ты также увидишь соседей в радиусе 35 км.
              </p>
            )}

            {(cityId === 'minsk' || findCityBySlug(cityId)?.kind === 'regional') && (
              <button
                type="button"
                onClick={handleGetGPS}
                disabled={isLocating}
                className="mt-2 w-full h-12 rounded-zine-sm bg-zine-card text-zine-ink text-sm2 font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isLocating ? <Loader2 size={18} className="animate-spin text-zine-terracotta" /> : <Navigation size={18} className="text-zine-terracotta" />}
                <span>{isLocating ? 'Определяем…' : coordinates ? 'Место определено ✓ Обновить' : 'Определить по GPS'}</span>
              </button>
            )}
          </Section>

          <Section title="🧳 Часто бываю в других городах" subtitle="По желанию. Эти города видны в анкете. Там тебя тоже смогут найти в «Людях».">
            <button type="button" onClick={() => { telegramService.haptic('light'); setVisitsOpen(true); }}
              className="w-full min-h-[48px] px-4 py-3 rounded-zine-sm bg-zine-card border border-zine-border text-left font-bold text-zine-ink active:scale-[0.98] transition-transform">
              {cityNames(frequentCityIds) || 'Выбрать города'} <span className="text-zine-terracotta">›</span>
            </button>
          </Section>
          {visitsOpen && <PeopleCitySheet homeId={cityId} value={frequentCityIds} onClose={() => setVisitsOpen(false)}
            onApply={ids => { if (Array.isArray(ids)) setFrequentCityIds(ids); }} />}

          {isCityPickerOpen && (
            <CityPickerSheet
              currentCityId={cityId}
              currentCityName={cityName}
              onSelect={(picked) => {
                setFrequentCityIds(ids => ids.filter(id => id !== picked.cityId));
                setCityId(picked.cityId);
                setCityName(picked.cityName);
                setCityCoords(picked.cityCoords);
                setCoordinates(picked.coordinates || picked.cityCoords);
                if (picked.cityId !== 'minsk') setArea(picked.cityName);
                setIsCityPickerOpen(false);
              }}
              onClose={() => setIsCityPickerOpen(false)}
            />
          )}
          {isCityPinOpen && (
            <MapPicker
              initial={coordinates || cityCoords || findCityBySlug(cityId)?.coords}
              onClose={() => setIsCityPinOpen(false)}
              onPick={(coords) => {
                setCoordinates(coords);
                setIsCityPinOpen(false);
              }}
            />
          )}


          </ProfileGroup>
          <ProfileGroup title="Мои возможности" summary="Эмпат, поддержка и «Покажу город»" open={isFirstTime}>
          {/* «🫶 Эмпат» — отмечает сам человек; бейдж видно на карточке */}
          <Section>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIsEmpath((v) => !v);
              }}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span>
                <span className="block text-body font-bold text-zine-ink">
                  {EMPATH.emoji} Я {EMPATH.label.toLowerCase()}
                </span>
                <span className="block text-sm2 text-zine-inkMuted">Умею слушать и поддерживать. Это увидят на твоей карточке</span>
              </span>
              <span className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${isEmpath ? 'bg-zine-terracotta' : 'bg-zine-border'}`}>
                <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${isEmpath ? 'translate-x-6' : 'translate-x-0'}`} />
              </span>
            </button>
          </Section>

          {/* «🫂 Хочется поныть» — статус на 3 часа, видят только эмпаты */}
          {!isFirstTime && onSetVent && (
            <Section>
              <p className="text-body font-bold text-zine-ink">🫂 Хочется поныть</p>
              <p className="mt-0.5 text-sm2 text-zine-inkMuted">
                {isVenting
                  ? `Включено до ${formatTime(initialData?.ventUntil)}. Эмпаты рядом видят это и могут передать тебе 👋`
                  : 'Эмпаты рядом увидят и смогут передать тебе 👋. Статус выключится сам через 3 часа'}
              </p>
              <button
                type="button"
                disabled={isVentBusy}
                onClick={async () => {
                  telegramService.haptic('medium');
                  setIsVentBusy(true);
                  try {
                    await onSetVent(isVenting ? 0 : 3);
                  } finally {
                    setIsVentBusy(false);
                  }
                }}
                className={`mt-3 w-full h-12 rounded-zine-sm text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform ${
                  isVenting ? 'bg-zine-card text-zine-ink' : 'bg-zine-blush/25 text-zine-ink'
                }`}
              >
                {isVentBusy ? <Loader2 size={20} className="animate-spin" /> : isVenting ? 'Выключить' : '🫂 Включить на 3 часа'}
              </button>
              <HelpLine className="mt-3 !text-cap !text-zine-inkMuted" />
            </Section>
          )}

          {/* «🧭 Покажу город» — только для местных */}
          {!isTouristArea(area) && (
            <Section>
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  setIsGuide((v) => !v);
                }}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span>
                  <span className="block text-body font-bold text-zine-ink">🧭 Покажу город</span>
                  <span className="block text-sm2 text-zine-inkMuted">Гости города увидят, что ты можешь показать им {cityName || 'свой город'}</span>
                </span>
                <span className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${isGuide ? 'bg-zine-sky' : 'bg-zine-border'}`}>
                  <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${isGuide ? 'translate-x-6' : 'translate-x-0'}`} />
                </span>
              </button>

              {isGuide && (
                <div className="mt-4">
                  <p className="mb-3 p-3 rounded-zine-sm bg-zine-sky/10 text-sm2 text-zine-ink">
                    Это бесплатно, по желанию. Обо всех условиях прогулки договаривайтесь лично.
                  </p>
                  <Label text="Что можешь показать?" hint={`${guideAbout.length}/140`}>
                    <textarea
                      rows={2}
                      maxLength={140}
                      value={guideAbout}
                      onChange={(e) => setGuideAbout(e.target.value)}
                      placeholder="Верхний город, кофейни на Октябрьской, граффити на Зыбицкой"
                      className="field"
                    />
                  </Label>
                </div>
              )}
            </Section>
          )}


          </ProfileGroup>
          <ProfileGroup title="Настройки приложения" summary="Видимость, подборки, сходки рядом, оформление и аккаунт" open={isFirstTime}>
          {/* Видимость анкеты (режим невидимки) */}
          {!isFirstTime && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setIsProfileActive((v) => !v);
              }}
              className={`w-full p-4 rounded-zine border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                isProfileActive ? 'bg-zine-cardElevated border-zine-border' : 'bg-zine-plum/10 border-zine-plum/30'
              }`}
            >
              <div className="flex items-center gap-3">
                {isProfileActive ? <Eye size={26} className="text-zine-sage shrink-0" /> : <EyeOff size={26} className="text-zine-plum shrink-0" />}
                <div>
                  <p className="text-body font-bold text-zine-ink">{isProfileActive ? 'Меня видно на карте' : 'Режим невидимки'}</p>
                  <p className="text-sm2 text-zine-inkMuted">
                    {isProfileActive ? 'Другие видят твою анкету' : 'Тебя не видно, но ты видишь других и можешь передавать привет'}
                  </p>
                </div>
              </div>
              <div className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${isProfileActive ? 'bg-zine-sage' : 'bg-zine-border'}`}>
                <div className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${isProfileActive ? 'translate-x-6' : 'translate-x-0'}`} />
              </div>
            </button>
          )}

          {/* Подборки от бота */}
          {!isFirstTime && (
            <Section title="Подборки" subtitle="Бот пришлёт сходки и места. Как часто?">
              <div className="space-y-2">
                {(Object.keys(DIGEST_OPTIONS) as DigestFrequency[]).map((d) => {
                  const isSelected = digest === d;
                  return (
                    <button
                      type="button"
                      key={d}
                      onClick={() => {
                        telegramService.haptic('selection');
                        setDigest(d);
                      }}
                      className={`w-full min-h-[52px] px-3.5 rounded-zine-sm border-2 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        isSelected ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-cardElevated'
                      }`}
                    >
                      <span className="text-[22px] leading-none">{DIGEST_OPTIONS[d].emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="text-body font-semibold text-zine-ink">{DIGEST_OPTIONS[d].label}</span>
                        <span className="text-sm2 text-zine-inkMuted"> · {DIGEST_OPTIONS[d].hint}</span>
                      </span>
                      <span
                        className={`w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center ${
                          isSelected ? 'border-zine-terracotta bg-zine-terracotta' : 'border-zine-border'
                        }`}
                      >
                        {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          {/* «Сходки рядом»: бот зовёт, когда недалеко создали сходку */}
          {!isFirstTime && (
            <NearbySettingsBlock value={initialData?.nearby} area={area} locationManual={initialData?.locationManual} focus={focusNearby} onChange={onNearbyChange} />
          )}

          {/* Скрытые места и сходки — можно вернуть в ленту */}
          {!isFirstTime && <HiddenPlaces onRestored={() => onPlacesChanged?.()} onEventsRestored={() => onEventsChanged?.()} />}

          {/* Безопасность: 18+ и куда обращаться */}
          {!isFirstTime && (
            <Section title="🔞 Только 18+">
              <p className="text-sm2 text-zine-ink">Если замечаешь человека младше 18, пожалуйся на анкету, администрация проверит.</p>
              <HelpLine className="mt-2" />
            </Section>
          )}

          {/* Тема оформления — применяется сразу */}
          {!isFirstTime && (
            <Section title="Тема оформления" subtitle="«Авто»: как в Telegram">
              <Segmented
                value={themePref}
                onChange={(v) => {
                  setThemePref(v as ThemePreference);
                  telegramService.setThemePreference(v as ThemePreference);
                }}
                options={[
                  { id: 'auto', label: '📱 Авто' },
                  { id: 'light', label: '☀️ Светлая' },
                  { id: 'dark', label: '🌙 Тёмная' }
                ]}
              />
            </Section>
          )}

          {!isFirstTime && onAddToHome && (
            <button
              type="button"
              onClick={onAddToHome}
              className="w-full p-4 rounded-zine bg-zine-cardElevated border border-zine-border text-left text-body font-semibold text-zine-ink cursor-pointer"
            >
              {HOME_TEXTS.profileRow}
            </button>
          )}

          {/* Документы: Соглашение и Политика */}
          {!isFirstTime && (
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm2">
              <button type="button" onClick={() => setLegalDoc('terms')} className="h-10 font-semibold text-zine-inkMuted underline underline-offset-2 cursor-pointer">
                {LEGAL_UI.terms}
              </button>
              <button type="button" onClick={() => setLegalDoc('privacy')} className="h-10 font-semibold text-zine-inkMuted underline underline-offset-2 cursor-pointer">
                {PRIVACY.title}
              </button>
            </div>
          )}
          {legalDoc && <LegalSheet kind={legalDoc} onClose={() => setLegalDoc(null)} />}

          {/* В самом низу: удалить себя из приложения */}
          {!isFirstTime && onDeleteAccount && (
            <button
              type="button"
              onClick={() => setIsDeleteOpen(true)}
              className="w-full h-12 text-sm2 font-semibold text-zine-danger cursor-pointer"
            >
              {ACCOUNT_TEXTS.deleteLink}
            </button>
          )}

          </ProfileGroup>
          {isDeleteOpen && onDeleteAccount && <DeleteAccountSheet onConfirm={onDeleteAccount} onClose={() => setIsDeleteOpen(false)} />}
        </div>
      </div>

      {publicPreview && <BottomSheet title="Так тебя видят другие" onClose={() => setPublicPreview(false)}>
        <img src={avatarUrl} alt={name} className="w-full max-h-[50vh] object-contain rounded-zine bg-zine-card" />
        <h3 className="font-serif text-title font-bold mt-4">{name}, {age}</h3><p className="text-sm2 text-zine-inkMuted">{area}</p>
        {bio && <p className="mt-3 text-body whitespace-pre-line">{bio}</p>}
        <QuestionnaireSummary value={questionnaire} fallbackActivities={selectedGoals.map(g => ({ ...GOALS_CONFIG[g], label: g === 'other' && customGoal ? customGoal : GOALS_CONFIG[g].label }))} />
        <p className="mt-4 text-sm2 text-zine-inkMuted">Предпросмотр твоих текущих ответов. Изменения появятся у других после сохранения.</p>
      </BottomSheet>}
      {/* Кнопка «Сохранить» всегда под рукой: в Telegram — нативная MainButton, в браузере — своя */}
      {(errorText || !hasNativeSave) && (
      <div className="shrink-0 px-5 pt-3 pb-3 bg-zine-paper border-t border-zine-border">
        {/* Ошибка — прямо у кнопки, чтобы её было видно */}
        {errorText && <p className="mb-2 p-3 rounded-zine-sm bg-zine-danger/10 text-zine-danger text-sm2 font-semibold">⚠️ {errorText}</p>}
        {!hasNativeSave && (
        <button
          data-analytics="profile_save"
          onClick={() => handleSave()}
          disabled={isSaving || isPhotoUploading || isUploading}
          className={`w-full h-14 rounded-zine-sm text-lead font-bold flex items-center justify-center gap-2 shadow-zine-sm active:scale-[0.99] transition-all cursor-pointer ${
            justSaved ? 'bg-zine-sage text-white' : 'bg-zine-terracotta active:bg-zine-terracottaHover text-white'
          }`}
        >
          {isSaving ? (
            <Loader2 size={22} className="animate-spin" />
          ) : justSaved ? (
            <>
              <Check size={22} strokeWidth={3} />
              <span>Сохранено</span>
            </>
          ) : (
            <span>{isFirstTime ? 'Готово, на карту!' : 'Сохранить'}</span>
          )}
        </button>
        )}
      </div>
      )}
    </div>
  );
};

const Section: React.FC<{ title?: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <section className="p-4 rounded-zine bg-zine-cardElevated border border-zine-border">
    {title && <h2 className="text-body font-bold text-zine-ink">{title}</h2>}
    {subtitle && <p className="text-sm2 text-zine-inkMuted mt-0.5">{subtitle}</p>}
    <div className={title ? 'mt-3' : ''}>{children}</div>
  </section>
);

const Label: React.FC<{ text: string; hint?: string; children: React.ReactNode }> = ({ text, hint, children }) => (
  <label className="block">
    <span className="flex items-baseline justify-between mb-2">
      <span className="text-sm2 font-bold text-zine-ink">{text}</span>
      {hint && <span className="text-cap text-zine-inkMuted">{hint}</span>}
    </span>
    {children}
  </label>
);

const Segmented: React.FC<{ value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }> = ({ value, onChange, options }) => (
  <div className="grid grid-cols-3 gap-1 p-1 rounded-zine-sm bg-zine-card">
    {options.map((o) => (
      <button
        type="button"
        key={o.id}
        onClick={() => {
          telegramService.haptic('selection');
          onChange(o.id);
        }}
        className={`h-11 rounded-[11px] text-sm2 font-semibold transition-all cursor-pointer ${
          value === o.id ? 'bg-zine-cardElevated text-zine-ink shadow-zine-sm' : 'text-zine-inkMuted'
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export default ProfileFormScreen;

function ProfileGroup({ title, summary, open, children }: { title: string; summary: string; open?: boolean; children: React.ReactNode }) {
  return <details open={open || undefined} className="rounded-zine border border-zine-border px-4 bg-zine-cardElevated">
    <summary className="min-h-16 py-4 cursor-pointer text-body font-bold">{title}<span className="block mt-1 text-sm2 text-zine-inkMuted font-normal">{summary}</span></summary>
    <div className="space-y-4 pb-4">{children}</div>
  </details>;
}

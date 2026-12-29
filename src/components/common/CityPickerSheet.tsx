import { ui } from '../../i18n/translate';
import { displayCity } from '../../config/belarusCities';
import React, { useEffect, useMemo, useState } from 'react';
import { Check, MapPin, Search, X } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import {
  BELARUS_CITIES,
  BelarusSettlement,
  QUICK_CITY_SLUGS,
  findCityBySlug,
  searchBelarusCities
} from '../../config/belarusCities';
import { BELARUS_TEXTS as BT } from '../../texts/belarus';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { MapPicker } from './MapPicker';

export interface SelectedCityResult {
  cityId: string;
  cityName: string;
  cityCoords: [number, number]; // [lat, lng] центра города/села
  coordinates?: [number, number]; // [lat, lng] выбранной части города (для крупных городов)
}

interface CityPickerSheetProps {
  currentCityId?: string;
  currentCityName?: string;
  inviteOnly?: boolean;
  askAreaPinForRegional?: boolean;
  onSelect: (result: SelectedCityResult) => void;
  onClose: () => void;
}

export const CityPickerSheet: React.FC<CityPickerSheetProps> = ({
  currentCityId = 'minsk',
  currentCityName = 'Минск',
  inviteOnly = false,
  askAreaPinForRegional = true,
  onSelect,
  onClose
}) => {
  const [query, setQuery] = useState('');
  const [remoteItems, setRemoteItems] = useState<BelarusSettlement[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  // Для крупных городов (Гродно, Брест, Бобруйск…): предложить сдвинуть булавку к своей части города или оставить центр
  const [pendingRegional, setPendingRegional] = useState<BelarusSettlement | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);

  const quickCities = useMemo(
    () => QUICK_CITY_SLUGS.map((slug) => findCityBySlug(slug)).filter(Boolean) as BelarusSettlement[],
    []
  );

  const localResults = useMemo(() => searchBelarusCities(query, 24), [query]);

  // Живой добор малых деревень и агрогородков Беларуси через сервер
  useEffect(() => {
    const q = query.trim();
    setSearchError(false);
    if (q.length < 2 || localResults.length >= 8) {
      setRemoteItems([]);
      setIsSearching(false);
      return;
    }
    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await api.searchCities(q);
        if (!cancelled) {
          setRemoteItems(found);
          setIsSearching(false);
        }
      } catch {
        if (!cancelled) {
          setSearchError(true);
          setIsSearching(false);
        }
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, localResults.length, retryTick]);

  const combinedResults = useMemo(() => {
    if (!query.trim()) return BELARUS_CITIES.slice(0, 30);
    const map = new Map<string, BelarusSettlement>();
    for (const item of [...localResults, ...remoteItems]) {
      if (!map.has(item.slug)) map.set(item.slug, item);
    }
    return [...map.values()];
  }, [query, localResults, remoteItems]);

  const handleChoose = (city: BelarusSettlement) => {
    telegramService.haptic('selection');
    if (askAreaPinForRegional && city.kind === 'regional') {
      setPendingRegional(city);
      return;
    }
    telegramService.haptic('success');
    onSelect({
      cityId: city.slug,
      cityName: city.name,
      cityCoords: city.coords
    });
  };

  if (isMapOpen && pendingRegional) {
    return (
      <MapPicker
        initial={pendingRegional.coords}
        onClose={() => setIsMapOpen(false)}
        onPick={(coords) => {
          setIsMapOpen(false);
          onSelect({
            cityId: pendingRegional.slug,
            cityName: pendingRegional.name,
            cityCoords: pendingRegional.coords,
            coordinates: coords
          });
        }}
      />
    );
  }

  return (
    <BottomSheet title={pendingRegional ? BT.pinStepTitle(pendingRegional.name) : inviteOnly ? 'Куда позовём друзей?' : BT.pickerTitle} onClose={onClose}>
      {pendingRegional ? (
        <div className="space-y-4 pb-2">
          <p className="text-body text-zine-inkMuted">{BT.pinStepHint}</p>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('success');
                onSelect({
                  cityId: pendingRegional.slug,
                  cityName: pendingRegional.name,
                  cityCoords: pendingRegional.coords,
                  coordinates: pendingRegional.coords
                });
              }}
              className="w-full min-h-[50px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <Check size={20} strokeWidth={2.6} />
              <span>{BT.pinKeepCenter}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                setIsMapOpen(true);
              }}
              className="w-full min-h-[50px] px-4 rounded-zine-sm bg-zine-card border border-zine-border text-zine-ink text-body font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <MapPin size={19} className="text-zine-terracotta" />
              <span>{BT.pinPickOnMap}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              setPendingRegional(null);
            }}
            className="w-full min-h-[44px] text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
          >
            Выбрать другой город
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm2 text-zine-inkMuted">{inviteOnly ? 'Город в профиле и на твоей карте останется прежним.' : BT.pickerSubtitle}</p>

          {/* Поле поиска */}
          <div className="relative">
            <Search size={19} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zine-inkMuted pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={BT.searchPlaceholder}
              style={{ paddingLeft: '2.65rem', paddingRight: '2.5rem' }}
              className="field"
              autoFocus
            />
            {query && (
              <button
                type="button"
                aria-label="Очистить поиск"
                onClick={() => {
                  telegramService.haptic('light');
                  setQuery('');
                }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full grid place-items-center text-zine-inkMuted cursor-pointer"
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Быстрые чипы областных центров */}
          {!query.trim() && (
            <div>
              <p className="mb-2 text-cap font-bold uppercase tracking-wider text-zine-inkMuted">{BT.quickTitle}</p>
              <div className="flex flex-wrap gap-2">
                {quickCities.map((c) => {
                  const active = c.slug === currentCityId;
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => handleChoose(c)}
                      className={`min-h-[44px] px-3.5 rounded-full text-sm2 font-bold flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-transform ${
                        active
                          ? 'bg-zine-terracotta text-white shadow-zine-sm'
                          : 'bg-zine-card border border-zine-border text-zine-ink'
                      }`}
                    >
                      <span>{displayCity(c.name)}</span>
                      {active && <Check size={15} strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Список городов, райцентров и сёл */}
          <div>
            <p className="mb-2 text-cap font-bold uppercase tracking-wider text-zine-inkMuted">
              {query.trim() ? 'Найденные места' : BT.allListTitle}
            </p>

            {/* Состояние ошибки догрузки с кнопкой повтора */}
            {searchError && (
              <div className="mb-2.5 p-3 rounded-zine-sm bg-zine-card border border-zine-border flex items-center justify-between gap-3">
                <span className="text-sm2 text-zine-inkMuted">{BT.searchError}</span>
                <button
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    setRetryTick((t) => t + 1);
                  }}
                  className="shrink-0 min-h-[40px] px-3 rounded-full bg-zine-terracotta/15 text-zine-terracotta text-xs font-bold cursor-pointer active:scale-95 transition-transform"
                >
                  {BT.retryBtn}
                </button>
              </div>
            )}

            <div className="max-h-[42vh] overflow-y-auto divide-y divide-zine-border rounded-zine bg-zine-card border border-zine-border">
              {combinedResults.map((c) => {
                const isSelected = c.slug === currentCityId || (!currentCityId && c.name === currentCityName);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => handleChoose(c)}
                    className="w-full min-h-[50px] px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer active:bg-zine-paper/70 transition-colors"
                  >
                    <span className="min-w-0">
                      <span className="block text-body font-bold text-zine-ink truncate">{displayCity(c.name)}</span>
                      <span className="block text-cap text-zine-inkMuted truncate">{ui(c.region)}</span>
                    </span>
                    {isSelected ? (
                      <span className="w-7 h-7 shrink-0 rounded-full bg-zine-terracotta text-white grid place-items-center">
                        <Check size={16} strokeWidth={3} />
                      </span>
                    ) : (
                      <MapPin size={18} className="shrink-0 text-zine-inkMuted" />
                    )}
                  </button>
                );
              })}

              {/* Тёплые скелетоны загрузки во время поиска мелких деревень */}
              {isSearching && (
                <div className="p-4 space-y-2.5" aria-label={BT.searchingVillages}>
                  <div className="h-4 w-2/5 rounded-full bg-zine-border/70 animate-pulse" />
                  <div className="h-3 w-3/5 rounded-full bg-zine-border/50 animate-pulse" />
                </div>
              )}

              {/* Пустое состояние */}
              {!isSearching && combinedResults.length === 0 && (
                <div className="p-6 text-center space-y-3">
                  <p className="text-body text-zine-inkMuted">{BT.nothingFound}</p>
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      setQuery('');
                    }}
                    className="min-h-[44px] px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    Показать все города
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </BottomSheet>
  );
};

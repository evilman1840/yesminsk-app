import React, { useState } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { MapPicker } from './MapPicker';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { SUGGEST_TEXTS as T } from '../../texts/suggest';
import { PLACE_TYPES } from '../../types';
import { getSavedCityCenterCoords, getSavedUserCity } from '../../config/belarusCities';

// Сначала то, что чаще предлагают, потом остальное
const POPULAR = ['Кофейня', 'Кафе', 'Антикафе', 'Парк', 'Сквер', 'Спорт', 'Кинотеатр', 'Музей', 'Галерея', 'Театр'];
const TYPES = [...POPULAR.filter((t) => PLACE_TYPES[t]), ...Object.keys(PLACE_TYPES).filter((t) => !POPULAR.includes(t))];

/**
 * «Предложи место» (в Минске — на проверку автору, в других городах — сразу в «Места» города с модерацией).
 */
export const SuggestPlaceSheet: React.FC<{
  category?: string;
  context?: string;
  onDone: (name: string, published?: boolean) => void;
  onClose: () => void;
}> = ({ category, context, onDone, onClose }) => {
  const userCity = getSavedUserCity();
  const cityCenterCoords = getSavedCityCenterCoords();

  const [text, setText] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<string>(category && PLACE_TYPES[category] ? category : '');
  const [allTypes, setAllTypes] = useState(Boolean(type && !POPULAR.includes(type)));
  const [pickedCoords, setPickedCoords] = useState<[number, number] | null>(null);
  const [pickedAddr, setPickedAddr] = useState<string | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const cleanText = text.trim();
    if (!cleanText || busy) return;
    const hasUrl = /https?:\/\/\S+/.test(cleanText);
    if (pickedCoords && !hasUrl && cleanText.replace(/[^a-zа-яё0-9]/gi, '').length < 2) {
      return setError(T.mapNeedName);
    }
    if (!type) return setError(T.typeNeeded);
    setBusy(true);
    setError(null);
    try {
      const payloadText = pickedCoords && pickedAddr && !cleanText.includes(',') && !cleanText.includes('\n') && !hasUrl ? `${cleanText}\n${pickedAddr}` : cleanText;
      const res = await api.suggestPlace(payloadText, type, context, {
        description: description.trim() || undefined,
        coords: pickedCoords
      });
      telegramService.haptic('success');
      onDone(res.name, Boolean(res.published));
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || T.failed);
    } finally {
      setBusy(false);
    }
  };

  if (isMapOpen) {
    return (
      <MapPicker
        initial={pickedCoords || cityCenterCoords}
        cityName={userCity.cityName}
        onClose={() => setIsMapOpen(false)}
        onPick={(coords, addr) => {
          setPickedCoords(coords);
          setPickedAddr(addr);
          setError(null);
          setIsMapOpen(false);
        }}
      />
    );
  }

  const sheetTitle = userCity.isMinsk ? T.title : T.titleRegional;
  const placeholder = pickedCoords
    ? T.placeholderWithMapPoint
    : userCity.isMinsk
      ? T.placeholder
      : T.placeholderRegional(userCity.cityName);

  return (
    <BottomSheet title={sheetTitle} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{userCity.isMinsk ? T.hint : T.hintRegional(userCity.inCity)}</p>

      {/* Заметная подсказка, почему ссылка из Яндекс Карт — самый классный вариант */}
      <div className="mt-3.5 p-3.5 rounded-zine-sm bg-zine-mustard/15 border border-zine-mustard/30">
        <p className="text-sm2 font-bold text-zine-ink">{T.yandexTipTitle}</p>
        <p className="mt-1 text-cap text-zine-ink leading-relaxed">{T.yandexTipText}</p>
      </div>

      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value.slice(0, 500));
          setError(null);
        }}
        rows={3}
        placeholder={placeholder}
        className="field mt-3.5"
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {pickedCoords ? (
          <div className="min-h-[44px] pl-3.5 pr-2 py-1.5 rounded-full bg-zine-sage/15 border border-zine-sage/30 text-sm2 font-semibold text-zine-ink flex items-center gap-2">
            <span className="truncate max-w-[230px]">{T.pickedOnMap(pickedAddr)}</span>
            <button
              type="button"
              aria-label={T.clearMapPoint}
              onClick={() => {
                telegramService.haptic('light');
                setPickedCoords(null);
                setPickedAddr(null);
              }}
              className="w-8 h-8 rounded-full bg-zine-card flex items-center justify-center text-zine-inkMuted cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              setIsMapOpen(true);
            }}
            className="min-h-[44px] px-3.5 rounded-full bg-zine-card border border-zine-border text-sm2 font-semibold text-zine-ink inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <MapPin size={16} className="text-zine-terracotta shrink-0" />
            <span>{T.pickOnMap.replace(/^🗺\s*/, '')}</span>
          </button>
        )}
      </div>

      <div className="mt-4">
        <label className="block text-sm2 font-bold text-zine-ink">{T.descLabel}</label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, 200))}
          placeholder={T.descPlaceholder}
          className="field mt-1.5"
        />
      </div>

      <p className="mt-4 text-body font-bold text-zine-ink">{T.typeTitle}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(allTypes ? TYPES : TYPES.filter((t) => POPULAR.includes(t))).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setType(t);
              setError(null);
              telegramService.haptic('selection');
            }}
            className={`min-h-[44px] px-3.5 rounded-full text-sm2 font-semibold cursor-pointer active:scale-[0.98] transition-transform ${
              type === t ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-ink'
            }`}
          >
            {PLACE_TYPES[t]} {t}
          </button>
        ))}
        {!allTypes && (
          <button
            type="button"
            onClick={() => setAllTypes(true)}
            className="min-h-[44px] px-3.5 rounded-full text-sm2 font-semibold text-zine-terracotta bg-zine-card cursor-pointer active:scale-[0.98] transition-transform"
          >
            {T.typeMore}
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm2 font-semibold text-zine-danger">{error}</p>}
      <button
        onClick={send}
        disabled={!text.trim() || busy}
        className={`mt-4 w-full h-14 rounded-zine-sm text-lead font-bold flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer ${
          text.trim() && type ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-inkMuted cursor-default'
        }`}
      >
        {busy ? <Loader2 size={22} className="animate-spin" /> : userCity.isMinsk ? T.send : T.sendRegional}
      </button>
    </BottomSheet>
  );
};

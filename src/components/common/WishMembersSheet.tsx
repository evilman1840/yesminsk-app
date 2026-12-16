import React, { useEffect, useState } from 'react';
import { thumb } from '../../utils/thumb';
import { formatUserAreaLabel, getSavedCityCenterCoords, getSavedUserCity } from '../../config/belarusCities';
import { Loader2, ChevronRight, MapPin, X } from 'lucide-react';
import { UserProfile } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { BottomSheet } from '../ui/BottomSheet';
import { MapPicker } from './MapPicker';
import { WISH_TEXTS as T } from '../../texts/wishes';

/**
 * «Кто ещё хочет» — участники группы совпадения (из сообщения бота). Нажать — анкета
 */
export const WishMembersSheet: React.FC<{
  groupId: string;
  onOpenUser: (user: UserProfile) => void;
  onOpenEvent?: (eventId: string) => void;
  onClose: () => void;
}> = ({ groupId, onOpenUser, onOpenEvent, onClose }) => {
  const userCity = getSavedUserCity();
  const cityCenterCoords = getSavedCityCenterCoords();

  const [members, setMembers] = useState<UserProfile[] | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [askingPlace, setAskingPlace] = useState(false);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [placeText, setPlaceText] = useState('');
  const [pickedCoords, setPickedCoords] = useState<[number, number] | null>(null);
  const [pickedAddr, setPickedAddr] = useState<string | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [placeDone, setPlaceDone] = useState<string | null>(null);

  useEffect(() => {
    api
      .getWishGroupMembers(groupId)
      .then((r) => {
        setMembers(r.members || []);
        setEventId(r.eventId || null);
        setAskingPlace(Boolean(r.askingPlace));
        setPlaceName(r.placeName || null);
      })
      .catch(() => setError(true));
  }, [groupId]);

  const sendPlace = async () => {
    const cleanText = placeText.trim();
    if (!cleanText || busy) return;
    const hasUrl = /https?:\/\/\S+/.test(cleanText);
    setBusy(true);
    setPlaceError(null);
    try {
      const payloadText = pickedCoords && pickedAddr && !cleanText.includes(',') && !cleanText.includes('\n') && !hasUrl ? `${cleanText}\n${pickedAddr}` : cleanText;
      const res = await api.suggestGroupPlace(groupId, payloadText, { coords: pickedCoords });
      telegramService.haptic('success');
      setPlaceDone(res.message);
      setAskingPlace(false);
    } catch (err: any) {
      telegramService.haptic('error');
      setPlaceError(err?.message || T.placeFailed);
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
          setPlaceError(null);
          setIsMapOpen(false);
        }}
      />
    );
  }

  return (
    <BottomSheet title={T.membersTitle} onClose={onClose}>
      <p className="text-body text-zine-inkMuted">{T.membersHint}</p>
      {eventId && onOpenEvent && (
        <button onClick={() => onOpenEvent(eventId)} className="mt-4 w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer">
          {T.membersEvent}
        </button>
      )}
      {askingPlace && (
        <div className="mt-4 p-4 rounded-zine-sm bg-zine-card">
          <p className="text-lead font-bold text-zine-ink">{T.placeTitle}</p>
          <p className="mt-1 text-sm2 text-zine-inkMuted">{T.placeHint}</p>
          <div className="mt-2.5 p-3 rounded-zine-sm bg-zine-mustard/15 border border-zine-mustard/30 text-cap text-zine-ink leading-relaxed">
            {T.placeYandexTip}
          </div>
          <textarea
            value={placeText}
            onChange={(e) => {
              setPlaceText(e.target.value.slice(0, 500));
              setPlaceError(null);
            }}
            rows={3}
            placeholder={pickedCoords ? T.placePlaceholderWithMap : T.placePlaceholder}
            className="field mt-3"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {pickedCoords ? (
              <div className="min-h-[44px] pl-3.5 pr-2 py-1.5 rounded-full bg-zine-sage/15 border border-zine-sage/30 text-sm2 font-semibold text-zine-ink flex items-center gap-2">
                <span className="truncate max-w-[220px]">{T.placePickedOnMap(pickedAddr)}</span>
                <button
                  type="button"
                  aria-label="Сбросить точку"
                  onClick={() => {
                    telegramService.haptic('light');
                    setPickedCoords(null);
                    setPickedAddr(null);
                  }}
                  className="w-8 h-8 rounded-full bg-zine-cardElevated flex items-center justify-center text-zine-inkMuted cursor-pointer"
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
                className="min-h-[44px] px-3.5 rounded-full bg-zine-cardElevated border border-zine-border text-sm2 font-semibold text-zine-ink inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
              >
                <MapPin size={16} className="text-zine-terracotta shrink-0" />
                <span>{T.placePickOnMap.replace(/^🗺\s*/, '')}</span>
              </button>
            )}
          </div>
          <p className="mt-2 text-cap text-zine-inkMuted">{T.placeHowTo}</p>
          {placeError && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{placeError}</p>}
          <button
            onClick={sendPlace}
            disabled={!placeText.trim() || busy}
            className={`mt-3 w-full h-12 rounded-zine-sm text-body font-bold flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer ${
              placeText.trim() ? 'bg-zine-terracotta text-white' : 'bg-zine-cardElevated text-zine-inkMuted cursor-default'
            }`}
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : T.placeSend}
          </button>
        </div>
      )}
      {placeDone && <p className="mt-4 p-3.5 rounded-zine-sm bg-zine-sage/15 text-body font-semibold text-zine-ink">{placeDone}</p>}
      {!askingPlace && !placeDone && placeName && <p className="mt-4 text-body font-semibold text-zine-ink">{T.placeChosen(placeName)}</p>}
      <div className="mt-4 space-y-2.5">
        {error ? (
          <p className="text-sm2 text-zine-inkMuted">{T.membersGone}</p>
        ) : !members ? (
          <div className="space-y-2.5" aria-busy="true">
            {[0, 1].map((idx) => (
              <div key={idx} className="w-full p-3 rounded-zine-sm bg-zine-card flex items-center gap-3 animate-pulse">
                <div className="w-14 h-14 rounded-full bg-zine-cardElevated shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-28 rounded bg-zine-cardElevated" />
                  <div className="h-3 w-20 rounded bg-zine-cardElevated" />
                </div>
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm2 text-zine-inkMuted">{T.membersGone}</p>
        ) : (
          members.map((u) => (
            <button key={u.telegramId} onClick={() => onOpenUser(u)} className="w-full p-3 rounded-zine-sm bg-zine-card flex items-center gap-3 text-left cursor-pointer active:scale-[0.98] transition-transform">
              <img src={thumb(u.avatarUrl)} alt={u.firstName} className="w-14 h-14 rounded-full object-cover bg-zine-cardElevated shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-bold text-zine-ink truncate">
                  {u.firstName}
                  {u.age ? `, ${u.age}` : ''}
                </span>
                <span className="block text-sm2 text-zine-inkMuted truncate">{formatUserAreaLabel(u)}</span>
                {u.bio && <span className="block text-sm2 text-zine-ink line-clamp-1">{u.bio}</span>}
              </span>
              <ChevronRight size={20} className="shrink-0 text-zine-inkMuted" />
            </button>
          ))
        )}
      </div>
    </BottomSheet>
  );
};

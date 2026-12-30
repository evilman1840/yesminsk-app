import { useLanguage } from '../../i18n/language';
import { ui } from '../../i18n/translate';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { thumb, NO_PHOTO } from '../../utils/thumb';
import { Map, Clusterer, Placemark, useYMaps } from '@pbe/react-yandex-maps';
import type { IProjection, MapEvent, Map as YandexMap } from 'yandex-maps';
import { MapQuickControls } from './MapControls';
import { MAP_LOCATION_TEXTS as LT } from '../../texts/nearby';
import { UserProfile, AppEvent, LiveStatus, EVENT_CATEGORIES_CONFIG, eventCategoryOf, isAvailableNow, PlaceItem, PLACE_MOODS, BelarusCityCluster } from '../../types';
import { api, serverUrl } from '../../services/api';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService } from '../../services/telegram';
import { currentLiveStatus, useLiveStatus, useLiveStatusExpiry } from '../common/LiveStatus';
import { shortOffer, upperFirst } from '../../texts/liveStatus';
import { STATUS_NOTE_REACH, STATUS_NOTE_WIDTH, visibleStatusPins, type StatusSide } from './visibleStatusPins';
import { track } from '../../analytics/runtime';
import { PARTNERS, type Partner } from '../partners/partners';
import { PARTNER_PIN_CSS, partnerPinMarkup } from '../partners/partnerPin';
import { PartnerSheet } from '../partners/PartnerSheet';
import { BELARUS_BOUNDS, BELARUS_CENTER, BELARUS_CITIES, defaultZoomForCity, findCityBySlug, inBelarusBounds } from '../../config/belarusCities';

const INVITE_STYLES: Array<{ bg: string; emoji: string }> = [
  { bg: '#E07A38', emoji: '✨' },
  { bg: '#4F8A65', emoji: '🌿' },
  { bg: '#4A7FA8', emoji: '🌊' },
  { bg: '#C96A7B', emoji: '🌸' },
  { bg: '#E29B2E', emoji: '☀️' },
  { bg: '#8C63A8', emoji: '🎉' },
  { bg: '#C86D4A', emoji: '☕' }
];

const FEATURED_COUNTRY_SLUGS = new Set([
  'minsk', 'gomel', 'grodno', 'brest', 'vitebsk', 'mogilev',
  'bobruisk', 'baranovichi', 'borisov', 'pinsk', 'orsha', 'mozyr',
  'soligorsk', 'lida', 'polotsk', 'molodechno', 'zhlobin', 'kobrin',
  'slutsk', 'nesvizh', 'mir', 'naroch', 'braslav', 'turov',
  'slonim', 'volkovysk', 'smorgon', 'rogachev', 'luninets',
  'vileika', 'gorki', 'krichev', 'glubokoe', 'postavy', 'lepiel'
]);

const inviteStyleFor = (slug: string): { bg: string; emoji: string } => {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return INVITE_STYLES[h % INVITE_STYLES.length];
};

const formatCompactCityCount = (n: number, slug = ''): string => {
  if (n <= 0) return inviteStyleFor(slug).emoji;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return n.toLocaleString('ru-RU');
};

const NO_FEATURED_PINS: ReadonlyMap<string, StatusSide> = new globalThis.Map();
// Размер иконки партнёра: карта приближена / весь город
const PARTNER_BIG = 112;
const PARTNER_SMALL = 72;

// Разводит близких партнёров по экрану на отдалённом масштабе, чтобы иконки и таблички не залезали друг на друга.
// При приближении карты реальное расстояние в пикселях растёт и смещение само сходит к нулю.
function partnerPixelOffsets(partners: Partner[], zoom: number, pinSize: number): Record<string, [number, number]> {
  const scale = 256 * Math.pow(2, zoom);
  const pxPerLng = scale / 360;
  const pxPerLat = scale / (360 * Math.cos((53.9 * Math.PI) / 180));
  const minGap = pinSize * 1.12;
  const pts = partners.map((p) => ({
    id: p.id,
    x: p.coordinates[1] * pxPerLng,
    y: -p.coordinates[0] * pxPerLat,
    dx: 0,
    dy: 0,
  }));
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j];
        const vx = (b.x + b.dx) - (a.x + a.dx);
        const vy = (b.y + b.dy) - (a.y + a.dy);
        const dist = Math.hypot(vx, vy);
        if (dist >= minGap) continue;
        const push = (minGap - dist) / 2 + 2;
        const ux = dist > 0.5 ? vx / dist : 0.7;
        const uy = dist > 0.5 ? vy / dist : 0.7;
        a.dx -= ux * push;
        a.dy -= uy * push;
        b.dx += ux * push;
        b.dy += uy * push;
      }
    }
  }
  const out: Record<string, [number, number]> = {};
  for (const p of pts) out[p.id] = [Math.round(p.dx), Math.round(p.dy)];
  return out;
}
const mapUserId = (user: UserProfile) => String(user.id || user.telegramId || (user as any)._id || '');

export interface MinskMapProps {
  users: UserProfile[];
  events?: AppEvent[];
  currentUser?: {
    telegramId?: number;
    name?: string;
    firstName?: string;
    username?: string;
    avatarUrl?: string;
    photoOnly?: boolean;
    liveStatus?: LiveStatus | null;
    area?: string;
    coordinates?: [number, number];
    bio?: string;
    age?: string | number;
  } | null;
  selectedUser: UserProfile | null;
  onSelectUser: (user: UserProfile) => void;
  onSelectCurrentUser?: () => void;
  onOpenDonate?: () => void;
  onSelectEvent?: (event: AppEvent) => void;
  onToggleJoinEvent?: (event: AppEvent) => void;
  places?: PlaceItem[];
  onSelectPlace?: (place: PlaceItem) => void;
  onUpdateLocation?: (coords: [number, number]) => void;
  onUpdateUserCoordinates?: (coords: [number, number]) => void;
  userLocation?: [number, number];
  apiKey?: string;
  applyFuzzyOffset?: boolean;
  shownCoords?: [number, number] | null; // где тебя видят другие: «Ты» стоит там же
  statusTopInset?: number;
  picking?: boolean;                     // режим «Сдвинуть метку»: булавка в центре карты
  pickHint?: React.ReactNode;            // панель снизу в этом режиме, получает центр карты
  onPickCenter?: (getCenter: () => [number, number] | null) => void;
  cityId?: string;
  cityName?: string;
  cityCenter?: [number, number];
  expandedRadius?: boolean;
  belarusView?: boolean;
  onToggleBelarusView?: () => void;
  locationManual?: boolean;
  onStartPickLocation?: () => void;
  onLocationSheetChange?: (open: boolean) => void;
  totalPeople?: number;
}

const LOCATION_EXPLAINED_KEY = 'yesminsk_location_explained_v1';
const locationToastStyle = {
  background: 'rgb(var(--c-card-elevated))',
  color: 'rgb(var(--c-ink))',
  borderColor: 'rgb(var(--c-border))',
};

const MINSK_CENTER: [number, number] = [53.9045, 27.5615];
// Минск в пределах МКАД — так карта открывается по умолчанию
const MINSK_BOUNDS: [[number, number], [number, number]] = [[53.835, 27.405], [53.975, 27.705]];

/**
 * Безопасное приведение координат к формату [lat, lng]
 */
export function ensureLatLng(coords: any): [number, number] {
  if (!coords) return MINSK_CENTER;
  let lat = 0;
  let lng = 0;

  if (Array.isArray(coords) && coords.length >= 2) {
    const c0 = Number(coords[0]);
    const c1 = Number(coords[1]);
    if (c0 > 40 && c1 < 40) {
      lat = c0;
      lng = c1;
    } else if (c1 > 40 && c0 < 40) {
      lat = c1;
      lng = c0;
    } else {
      lat = c0;
      lng = c1;
    }
  }

  if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) {
    return MINSK_CENTER;
  }

  return [lat, lng];
}

/**
 * Разведение накладывающихся меток сходок и людей (анти-коллизия).
 */
function separateCoordinates(
  eventCoords: [number, number],
  existingPoints: [number, number][],
  indexOffset: number
): [number, number] {
  let [lat, lng] = eventCoords;
  for (const pt of existingPoints) {
    const dLat = Math.abs(lat - pt[0]);
    const dLng = Math.abs(lng - pt[1]);
    if (dLat < 0.0018 && dLng < 0.0018) {
      const angle = ((indexOffset * 75 + 30) * Math.PI) / 180;
      lat += 0.0024 * Math.cos(angle);
      lng += 0.0024 * Math.sin(angle);
    }
  }
  return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
}

export function obfuscateCoordinates(
  lat: number,
  lng: number,
  minMeters: number = 500,
  maxMeters: number = 800
): [number, number] {
  const EARTH_RADIUS = 6378137;
  const radius = minMeters + Math.random() * (maxMeters - minMeters);
  const angle = Math.random() * 2 * Math.PI;

  const deltaLat = (radius * Math.cos(angle)) / EARTH_RADIUS;
  const deltaLng = (radius * Math.sin(angle)) / (EARTH_RADIUS * Math.cos((lat * Math.PI) / 180));

  const fuzzyLat = Number((lat + (deltaLat * 180) / Math.PI).toFixed(6));
  const fuzzyLng = Number((lng + (deltaLng * 180) / Math.PI).toFixed(6));

  return [fuzzyLat, fuzzyLng];
}

// Короткая дата для метки сходки: «сегодня · 18:00», «завтра · 12:00» или «сб, 25 окт · 18:00»
const formatMarkerDate = (iso: string) => {
  try {
    const d = new Date(iso);
    const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const today = new Date();
    const dayDiff = Math.round(
      (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
        new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000
    );
    if (dayDiff === 0) return `${ui('сегодня')} · ${time}`;
    if (dayDiff === 1) return `${ui('завтра')} · ${time}`;
    const day = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
    return `${day} · ${time}`;
  } catch {
    return '';
  }
};

// Заглушка для места без фото: бежевый квадрат с эмодзи
const placePlaceholder = (emoji: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#F4EFEA"/><text x="32" y="44" font-size="30" text-anchor="middle">${emoji}</text></svg>`
  )}`;

const statusBadgeMarkup = `<span data-live-status data-side="right" class="group/status pointer-events-none absolute hidden w-max max-w-[132px] rounded-2xl border border-zine-border bg-zine-cardElevated px-2.5 py-1.5 text-zine-ink shadow-zine-sm">
  <span aria-hidden="true" class="absolute top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 bg-zine-cardElevated group-data-[side=right]/status:-left-1 group-data-[side=right]/status:border-b group-data-[side=right]/status:border-l group-data-[side=left]/status:-right-1 group-data-[side=left]/status:border-r group-data-[side=left]/status:border-t border-zine-border"></span>
  <span data-want class="relative hidden truncate text-xs font-semibold leading-tight"></span>
  <span data-offer class="relative hidden truncate text-[11px] font-normal leading-tight text-zine-inkMuted"></span>
</span>`;

function fillStatusBadge(root: HTMLElement | null, want: string, offer: string) {
  const badge = root?.querySelector<HTMLElement>('[data-live-status]');
  if (!badge || (!want && !offer)) return null;
  badge.style.display = 'block';
  // User phrases are text, including when the map template is rebuilt.
  for (const [key, phrase] of [['want', want], ['offer', offer]] as const) {
    const row = badge.querySelector<HTMLElement>(`[data-${key}]`)!;
    row.style.display = phrase ? 'block' : 'none';
    row.textContent = phrase;
  }
  return badge;
}

// Что лежит в группе меток, которые стоят почти в одной точке
type ClusterItem = { kind: 'user'; user: UserProfile } | { kind: 'event'; event: AppEvent } | { kind: 'place'; place: PlaceItem };

const MinskMapContent: React.FC<{
  users: (UserProfile & { displayCoords: [number, number] })[];
  events: AppEvent[];
  currentUser?: MinskMapProps['currentUser'];
  selectedUser: UserProfile | null;
  onSelectUser: (user: UserProfile) => void;
  onSelectCurrentUser?: () => void;
  onSelectEvent?: (event: AppEvent) => void;
  mapInstance: YandexMap | null;
  picking: boolean;
  statusTopInset: number;
  currentUserCoords: [number, number] | null;
  isZoomedIn: boolean;
  mapZoom: number;
  showBelarusCityClusters: boolean;
  cityClusters: BelarusCityCluster[];
  onSelectEmptyCity?: (city: BelarusCityCluster) => void;
  onClusterItems?: (items: ClusterItem[]) => void;
  places: PlaceItem[];
  onSelectPlace?: (place: PlaceItem) => void;
  onSelectPartner: (partner: Partner) => void;
}> = ({
  users,
  events,
  places,
  onSelectPlace,
  onSelectPartner,
  isZoomedIn,
  mapZoom,
  showBelarusCityClusters,
  cityClusters,
  onSelectEmptyCity,
  onClusterItems,
  currentUser,
  selectedUser,
  onSelectUser,
  onSelectCurrentUser,
  onSelectEvent,
  mapInstance,
  picking,
  statusTopInset,
  currentUserCoords
}) => {
  const ymapsHook = useYMaps(['templateLayoutFactory']);
  const ymaps = ymapsHook || (typeof window !== 'undefined' ? (window as any).ymaps : null);
  const statusBubbles = useRef(new globalThis.Map<string, HTMLElement>());

  // 1. Макет круглой аватарки других людей
  const photoOnly = Boolean(currentUser?.photoOnly);
  const avatarLayout = useMemo(() => {
    if (!ymaps) return null;
    const layout = (ymaps as any).templateLayoutFactory.createClass(
      `<div style="position: relative;"><div class="ymaps-avatar-marker" style="position: absolute; left: -23px; top: -52px; width: 46px; height: 52px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; contain: layout style; backface-visibility: hidden; -webkit-backface-visibility: hidden;">
        <div data-avatar-face class="rounded-full" style="width: 46px; height: 46px; border-radius: 50%; padding: 2px; background-color: #FAF7F2; border: 2.5px solid $[properties.borderColor]; box-shadow: 0 2px 7px rgba(43, 38, 35, 0.2); position: relative; box-sizing: border-box;">
          <img src="$[properties.avatarUrl]" alt="$[properties.name]" decoding="async" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; pointer-events: none;" ${photoOnly ? 'data-required-photo="map"' : "onerror=\"this.src='/no-photo.svg'\""} />
          <span data-avatar-status aria-hidden="true" class="pointer-events-none absolute -bottom-0.5 -right-0.5 hidden h-2.5 w-2.5 rounded-full bg-zine-sage ring-1 ring-zine-paper"></span>
          <span data-avatar-serious aria-hidden="true" class="pointer-events-none absolute -top-1 -right-1 hidden h-4 w-4 items-center justify-center rounded-full bg-[#C77D86] text-[10px] leading-none text-white ring-1 ring-zine-paper">♥</span>
        </div>
        ${statusBadgeMarkup}
        <div style="width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 6px solid $[properties.borderColor]; margin: -1px auto 0 auto; pointer-events: none;"></div>
      </div></div>`,
      {
        build: function () {
          layout.superclass.build.call(this);
          const properties = this.getData().properties;
          const parent = this.getParentElement();
          if (properties.get('hasLiveStatus')) {
            parent?.querySelector('[data-avatar-face]')?.classList.add('ring-2', 'ring-zine-sage', 'ring-offset-1', 'ring-offset-zine-paper');
            parent?.querySelector('[data-avatar-status]')?.classList.remove('hidden');
          }
          if (properties.get('mutualSerious')) {
            const heart = parent?.querySelector('[data-avatar-serious]');
            if (heart) {
              heart.classList.remove('hidden');
              heart.classList.add('flex');
            }
          }
          const badge = fillStatusBadge(parent, properties.get('liveWant'), properties.get('liveOffer'));
          if (badge) {
            const side = properties.get('statusSide');
            badge.dataset.side = side;
            badge.style.top = '1px';
            badge.style.maxWidth = `${STATUS_NOTE_WIDTH}px`;
            badge.style[side === 'left' ? 'right' : 'left'] = '50px';
            badge.classList.add('border-zine-sage/60');
            const userId = properties.get('userId');
            statusBubbles.current.set(userId, badge);
            this.statusBubble = badge;
            this.statusUserId = userId;
          }
        },
        clear: function () {
          if (statusBubbles.current.get(this.statusUserId) === this.statusBubble) {
            statusBubbles.current.delete(this.statusUserId);
          }
          layout.superclass.clear.call(this);
        },
      }
    );
    return layout;
  }, [ymaps, photoOnly]);

  // «Ты» остаётся подписанным и на общем виде карты.
  const currentUserLayout = useMemo(() => {
    if (!ymaps) return null;
    const layout = (ymaps as any).templateLayoutFactory.createClass(
      `<div class="ymaps-current-user-marker relative h-[76px] w-[54px] cursor-pointer select-none font-sans">
        <span class="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 rounded-full border-2 border-zine-cardElevated bg-zine-terracotta px-2 text-cap font-bold text-white shadow-zine-sm">Ты</span>
        <div class="pointer-events-none absolute top-4 h-[52px] w-[52px] rounded-full border-[3px] border-zine-terracotta bg-zine-cardElevated p-0.5 shadow-zine">
          <img src="$[properties.avatarUrl]" alt="$[properties.name]" class="h-full w-full rounded-full object-cover" onerror="this.src='/no-photo.svg'" />
        </div>
        <span class="pointer-events-none absolute left-5 top-[67px] border-x-[6px] border-x-transparent border-t-[7px] border-t-zine-terracotta"></span>
        ${statusBadgeMarkup}
      </div>`,
      {
        build: function () {
          layout.superclass.build.call(this);
          const marker = this.getParentElement()?.querySelector('.ymaps-current-user-marker') as HTMLElement | null;
          const properties = this.getData().properties;
          const badge = fillStatusBadge(marker, properties.get('liveWant'), properties.get('liveOffer'));
          if (!marker || !badge) return;
          badge.style.top = '22px';
          const reposition = () => {
            const frame = marker.closest('[data-gulyai-map]')?.getBoundingClientRect();
            const pin = marker.getBoundingClientRect();
            if (!frame || !pin.width) return;
            const rightSpace = frame.right - pin.right;
            const leftSpace = pin.left - frame.left;
            const showOnRight = rightSpace >= 168 || rightSpace > leftSpace;
            const space = showOnRight ? rightSpace : leftSpace;
            badge.dataset.side = showOnRight ? 'right' : 'left';
            badge.style.maxWidth = `${Math.max(0, Math.min(160, space - 8))}px`;
            badge.style.left = showOnRight ? 'calc(100% + 5px)' : 'auto';
            badge.style.right = showOnRight ? 'auto' : 'calc(100% + 5px)';
          };
          this.rafQueued = false;
          const scheduleReposition = () => {
            if (this.rafQueued) return;
            this.rafQueued = true;
            this.statusFrame = requestAnimationFrame(() => {
              this.rafQueued = false;
              reposition();
            });
          };
          this.repositionStatus = scheduleReposition;
          reposition();
          scheduleReposition();
          mapInstance?.events.add('actionend', scheduleReposition);
          mapInstance?.events.add('sizechange', scheduleReposition);
        },
        clear: function () {
          if (this.repositionStatus) {
            cancelAnimationFrame(this.statusFrame);
            this.rafQueued = false;
            mapInstance?.events.remove('actionend', this.repositionStatus);
            mapInstance?.events.remove('sizechange', this.repositionStatus);
            this.repositionStatus = undefined;
          }
          layout.superclass.clear.call(this);
        },
      }
    );
    return layout;
  }, [ymaps, mapInstance]);

  // 3. Макет маркера СХОДКИ: крупное название и время, «хвостик» указывает на место встречи
  const eventLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div class="ymaps-event-marker" style="position: relative; display: inline-flex; flex-direction: column; align-items: flex-start; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        <div style="display: inline-flex; align-items: center; gap: 8px; height: 56px; padding: 6px 12px 6px 6px; border-radius: 28px; background: #FFFDF9; border: 2.5px solid $[properties.accent]; box-shadow: 0 6px 18px rgba(43, 38, 35, 0.3); box-sizing: border-box; white-space: nowrap;">
          <div style="width: 40px; height: 40px; border-radius: 50%; background: $[properties.accent]; display: flex; align-items: center; justify-content: center; font-size: 20px; line-height: 1; flex-shrink: 0; pointer-events: none;">
            $[properties.eventEmoji]
          </div>
          <div style="display: flex; flex-direction: column; min-width: 0; pointer-events: none;">
            <span style="font-size: 15px; font-weight: 800; line-height: 19px; color: #2B2623; max-width: 170px; overflow: hidden; text-overflow: ellipsis;">$[properties.displayTitle]</span>
            <span style="font-size: 13px; font-weight: 600; line-height: 17px; color: #B5462A;">$[properties.displayWhen] · 👥 $[properties.participantsCount]</span>
          </div>
        </div>
        <div style="width: 0; height: 0; border-left: 8px solid transparent; border-right: 8px solid transparent; border-top: 10px solid $[properties.accent]; margin: -1px 0 0 20px; pointer-events: none;"></div>
      </div>`
    );
  }, [ymaps]);

  // 3а. Компактная сходка (карта отдалена): кружок с эмодзи и числом участников
  const eventCompactLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div style="position: relative; width: 52px; height: 60px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent;">
        <div style="width: 52px; height: 52px; border-radius: 50%; background: #FFFDF9; border: 3px solid $[properties.accent]; box-shadow: 0 6px 16px rgba(43, 38, 35, 0.3); display: flex; align-items: center; justify-content: center; font-size: 24px; box-sizing: border-box;">$[properties.eventEmoji]</div>
        <span style="position: absolute; top: -4px; right: -6px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px; background: $[properties.accent]; color: #FFFFFF; font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; border: 2px solid #FFFDF9; box-sizing: border-box; font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;">$[properties.participantsCount]</span>
        <div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-top: 8px solid $[properties.accent]; margin: -1px auto 0 auto;"></div>
      </div>`
    );
  }, [ymaps]);

  // 3б. Макет МЕСТА: фото в скруглённом квадрате и эмодзи настроения
  const placeLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div style="position: relative; width: 58px; height: 66px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent;">
        <div style="width: 58px; height: 58px; border-radius: 16px; padding: 3px; background: #FFFDF9; box-shadow: 0 6px 16px rgba(43, 38, 35, 0.3); box-sizing: border-box; border: 2.5px solid #5B7B68;">
          <img src="$[properties.photo]" alt="" style="width: 100%; height: 100%; border-radius: 11px; object-fit: cover; display: block; pointer-events: none; background: #E8DFD5;" />
          <span style="position: absolute; top: -6px; right: -6px; width: 26px; height: 26px; border-radius: 50%; background: #FFFDF9; border: 2px solid #5B7B68; display: flex; align-items: center; justify-content: center; font-size: 14px; pointer-events: none;">$[properties.emoji]</span>
        </div>
        <div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-top: 8px solid #5B7B68; margin: -1px auto 0 auto; pointer-events: none;"></div>
      </div>`
    );
  }, [ymaps]);

  // 3в. Партнёры (скидка для своих): у каждого своя 3D-иконка, анимация и контрастная тема
  const partnerLayouts = useMemo(() => {
    if (!ymaps) return null;
    const f = (ymaps as any).templateLayoutFactory;
    const map: Record<string, { big: any; small: any }> = {};
    for (const p of PARTNERS) {
      const fx = p.effect ?? 'steam';
      const side = p.discountSide ?? 'left';
      const theme = p.pinTheme ?? 'emerald';
      const plaqueY = p.plaqueY ?? 0.204;
      const plaqueX = p.plaqueX ?? 0.645;
      map[p.id] = {
        big: f.createClass(partnerPinMarkup(PARTNER_BIG, true, fx, side, theme, plaqueY, plaqueX, p.shortLabel.length, Boolean(p.plaqueBox))),
        small: f.createClass(partnerPinMarkup(PARTNER_SMALL, false, fx, side, theme, plaqueY, plaqueX, p.shortLabel.length, Boolean(p.plaqueBox))),
      };
    }
    return map;
  }, [ymaps]);

  // 4. Макет кластера людей (несколько человек рядом): заметный размер, при этом чуть компактнее на отдалённой карте ради партнёров
  const clusterLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div style="width: 48px; height: 48px; border-radius: 50%; background-color: #D95C3C; border: 2.5px solid #FFFDF9; color: #FFFFFF; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(217, 92, 60, 0.44); font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; cursor: pointer; user-select: none; box-sizing: border-box;">
        <span style="font-size: 16px; font-weight: 800; line-height: 1; pointer-events: none;">$[properties.geoObjects.length]</span>
      </div>`
    );
  }, [ymaps]);

  const clusterCompactLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div style="width: 42px; height: 42px; border-radius: 50%; background-color: #D95C3C; border: 2.5px solid #FFFDF9; color: #FFFFFF; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(217, 92, 60, 0.42); font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; cursor: pointer; user-select: none; box-sizing: border-box;">
        <span style="font-size: 15px; font-weight: 800; line-height: 1; pointer-events: none;">$[properties.geoObjects.length]</span>
      </div>`
    );
  }, [ymaps]);

  // 4а. Честные кружки городов и сёл для обзорной карты «🇧🇾 Вся Беларусь»
  const belarusCityLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div style="display: flex; flex-direction: column; align-items: center; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        <div style="min-width: 42px; height: 42px; padding: 0 9px; border-radius: 21px; background-color: $[properties.bg]; border: 2.5px solid #FFFDF9; color: #FFFFFF; display: flex; align-items: center; justify-content: center; box-shadow: 0 5px 14px rgba(43, 38, 35, 0.34); box-sizing: border-box;">
          <span style="font-size: 15px; font-weight: 800; line-height: 1; pointer-events: none;">$[properties.countLabel]</span>
        </div>
        <span style="margin-top: 2px; padding: 1px 6px; border-radius: 8px; background: rgba(255, 253, 249, 0.94); border: 1px solid rgba(43, 38, 35, 0.14); color: #2B2623; font-size: 11px; font-weight: 700; line-height: 14px; white-space: nowrap; max-width: 112px; overflow: hidden; text-overflow: ellipsis; pointer-events: none; box-shadow: 0 2px 6px rgba(43, 38, 35, 0.12);">$[properties.cityName]</span>
      </div>`
    );
  }, [ymaps]);

  // 4б. Компактные яркие кружки-приглашения для райцентров и сёл
  const belarusSmallCityLayout = useMemo(() => {
    if (!ymaps) return null;
    return (ymaps as any).templateLayoutFactory.createClass(
      `<div style="display: flex; flex-direction: column; align-items: center; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        <div style="width: 30px; height: 30px; border-radius: 15px; background-color: $[properties.bg]; border: 2px solid #FFFDF9; color: #FFFFFF; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(43, 38, 35, 0.28); box-sizing: border-box;">
          <span style="font-size: 13px; line-height: 1; pointer-events: none;">$[properties.countLabel]</span>
        </div>
        <span style="margin-top: 1px; padding: 0 5px; border-radius: 7px; background: rgba(255, 253, 249, 0.92); border: 1px solid rgba(43, 38, 35, 0.12); color: #2B2623; font-size: 10px; font-weight: 700; line-height: 13px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; pointer-events: none;">$[properties.cityName]</span>
      </div>`
    );
  }, [ymaps]);

  // Исключаем самого запускающего из общего пула, чтобы не было дубля его аватара
  const otherUsers = useMemo(() => {
    const myTgId = Number(currentUser?.telegramId || 0);
    return users.filter((u: UserProfile) => {
      if (!myTgId) return true;
      const uTgId = Number((u as any).telegramId || 0);
      return uTgId !== myTgId;
    });
  }, [users, currentUser]);

  // Разведение координат сходок от людей
  const eventsWithSeparatedCoords = useMemo(() => {
    const existingPoints: [number, number][] = [];
    if (currentUserCoords) existingPoints.push(currentUserCoords);
    otherUsers.forEach((u: UserProfile & { displayCoords: [number, number] }) => existingPoints.push(u.displayCoords));

    return events.map((ev: AppEvent, idx: number) => {
      const rawCoords = ensureLatLng(ev.coordinates);
      const safeCoords = separateCoordinates(rawCoords, existingPoints, idx + 1);
      existingPoints.push(safeCoords);
      return { ...ev, separatedCoords: safeCoords };
    });
  }, [events, otherUsers, currentUserCoords]);


  // Свежие данные и обработчики — через ref. Метки собираются заново, только когда меняются сами данные:
  // библиотека перерисовывает метку на каждый новый объект properties/options, и раньше любой рендер экрана
  // (открыли карточку, тапнули аватарку) перерисовывал все аватарки разом — зум и анимация подтормаживали
  const latest = useRef({ users, events, places, onSelectUser, onSelectCurrentUser, onSelectEvent, onSelectPlace, onClusterItems, mapInstance });
  latest.current = { users, events, places, onSelectUser, onSelectCurrentUser, onSelectEvent, onSelectPlace, onClusterItems, mapInstance };
  // Без flying: «перелёт» отдаляет и снова приближает карту, и детальные тайлы не успевают прогрузиться
  const panTo = (coords: [number, number]) => latest.current.mapInstance?.panTo(coords, { duration: 300 });

  const ownLiveStatus = useLiveStatus(currentUser?.liveStatus);
  const currentMark = useMemo(
    () => (
      <>
        {currentUser && currentUserCoords && (
          <Placemark
            key={`current-user-${currentUserCoords[0]}-${currentUserCoords[1]}-${ownLiveStatus?.expiresAt || ''}`}
            geometry={currentUserCoords}
            properties={{
              avatarUrl: thumb(currentUser.avatarUrl) || NO_PHOTO,
              name: currentUser.name || currentUser.firstName || 'Ты',
              liveWant: upperFirst(ownLiveStatus?.want || ''),
              liveOffer: shortOffer(ownLiveStatus?.offer || '')
            }}
            options={{
              iconLayout: currentUserLayout,
              iconOffset: [-27, -76],
              iconShape: { type: 'Rectangle', coordinates: [[0, 0], [54, 76]] } as any,
              interactivityModel: 'default#geoObject', // жесты с метки уходят карте: щипок по аватарке тоже приближает
              cursor: 'pointer',
              zIndex: 1000,
              hasBalloon: false
            } as any}
            onClick={() => {
              telegramService.haptic('selection');
              latest.current.onSelectCurrentUser?.();
              panTo(currentUserCoords);
            }}
          />
        )}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUserLayout, currentUser?.avatarUrl, currentUser?.name, currentUser?.firstName, ownLiveStatus, currentUserCoords?.[0], currentUserCoords?.[1]]
  );

  const statusRevision = useLiveStatusExpiry(otherUsers);
  const statusCandidates = useMemo(() => otherUsers.flatMap(user => {
    const status = currentLiveStatus(user.liveStatus);
    return status && (status.want || status.offer) ? [{ id: mapUserId(user), coords: user.displayCoords }] : [];
  }), [otherUsers, statusRevision]);

  const [featuredPins, setFeaturedPins] = useState(NO_FEATURED_PINS);
  const hasOwnNote = Boolean(ownLiveStatus?.want || ownLiveStatus?.offer);
  useEffect(() => {
    if (!mapInstance || picking || !statusCandidates.length) {
      setFeaturedPins(NO_FEATURED_PINS);
      return;
    }
    const map = mapInstance;
    let timer: number | undefined;
    const refresh = () => {
      const [width, height] = map.container.getSize();
      const [centerX, centerY] = map.getGlobalPixelCenter();
      const zoom = map.getZoom();
      const projection = map.options.get('projection', null) as IProjection | null;
      if (!projection || !width || !height) return;
      const toScreen = (coords: [number, number]): [number, number] => {
        const [x, y] = projection.toGlobalPixels(ensureLatLng(coords), zoom);
        return [x - centerX + width / 2, y - centerY + height / 2];
      };
      const candidates = statusCandidates.map(({ id, coords }) => ({ id, point: toScreen(coords) }));
      const next = visibleStatusPins(candidates, width, height, statusTopInset,
        currentUserCoords ? toScreen(currentUserCoords) : null, hasOwnNote);
      setFeaturedPins(previous => previous.size === next.size &&
        Array.from(next).every(([id, side]) => previous.get(id) === side) ? previous : next);
    };
    // Keep the same faces during a map gesture and choose new ones strictly once the gesture settles.
    let gesturing = false;
    const onActionBegin = () => {
      gesturing = true;
      window.clearTimeout(timer);
    };
    const schedule = () => {
      if (gesturing) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 110);
    };
    const onActionEnd = () => {
      gesturing = false;
      schedule();
    };
    refresh();
    map.events.add('actionbegin', onActionBegin);
    map.events.add('actionend', onActionEnd);
    map.events.add(['boundschange', 'sizechange'], schedule);
    return () => {
      window.clearTimeout(timer);
      map.events.remove('actionbegin', onActionBegin);
      map.events.remove('actionend', onActionEnd);
      map.events.remove(['boundschange', 'sizechange'], schedule);
    };
  }, [mapInstance, statusCandidates, currentUserCoords, hasOwnNote, picking, statusTopInset]);

  const selectedUserId = selectedUser?.id;
  const { userMarks, featuredMarks } = useMemo(() => {
    const userMarks: React.ReactElement[] = [];
    const featuredMarks: React.ReactElement[] = [];
    otherUsers.forEach((user, idx) => {
      const isSelected = selectedUserId === user.id;
      const available = isAvailableNow(user);
      const activeStatus = currentLiveStatus(user.liveStatus);
      const coords = ensureLatLng(user.displayCoords);
      const userIdStr = mapUserId(user);
      const side = !picking && activeStatus ? featuredPins.get(userIdStr) : undefined;
      const live = side ? activeStatus : null;
      const p = user.anyaPlaster;
      const isFullPlaster = Boolean(p?.plasterPhrase && p.vibe && p.unmasked?.include && p.key);
      const hasAnyPlaster = Boolean(p?.plasterPhrase);
      const pinZIndex = side ? 950 : isSelected ? 300 : activeStatus ? 200 : isFullPlaster ? 150 : hasAnyPlaster ? 125 : 100;

      const mark = (
        <Placemark
          key={`user-${userIdStr || `idx-${idx}`}-${coords[0]}-${coords[1]}-${activeStatus?.expiresAt || ''}-${side || ''}`}
          geometry={coords}
          properties={{
            userId: userIdStr,
            avatarUrl: thumb(user.avatarUrl),
            name: user.firstName,
            liveWant: live ? upperFirst(live.want) : '',
            liveOffer: live ? shortOffer(live.offer) : '',
            statusSide: side,
            hasLiveStatus: Boolean(activeStatus),
            mutualSerious: Boolean(user.mutualSerious),
            borderColor: isSelected ? 'rgb(var(--c-terracotta))' : user.mutualSerious ? '#C77D86' : activeStatus || available ? 'rgb(var(--c-sage))' : 'rgb(var(--c-paper))'
          }}
          options={{
            iconLayout: avatarLayout,
            iconShape: { type: 'Rectangle', coordinates: [
              [side === 'left' ? -STATUS_NOTE_REACH : -23, -52],
              [side === 'right' ? STATUS_NOTE_REACH : 23, 0]
            ] },
            interactivityModel: 'default#geoObject', // жесты с метки уходят карте: щипок по аватарке тоже приближает
            cursor: 'pointer',
            zIndex: pinZIndex,
            hasBalloon: false
          } as any}
          onClick={(event: MapEvent) => {
            const point = side && event.get('clientPixels');
            const bubble = statusBubbles.current.get(userIdStr);
            if (point && bubble?.isConnected) {
              const [x, y] = point;
              const rect = bubble.getBoundingClientRect();
              // The clickable area around the pin is wider than the rendered bubble.
              if (rect.width > 0 && rect.height > 0 && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
                track('gulyai_map_live_status_clicked', { screen: 'map' });
              }
            }
            telegramService.haptic('selection');
            latest.current.onSelectUser(user);
            panTo(coords);
          }}
        />
      );
      (side ? featuredMarks : userMarks).push(mark);
    });
    return { userMarks, featuredMarks };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarLayout, otherUsers, selectedUserId, featuredPins, statusRevision, picking]);

  // Места и сходки — в той же группировке: близкие метки сливаются в кружок с числом
  const placeMarks = useMemo(
    () => (
      <>
        {/* Места и сходки — в той же группировке: близкие метки сливаются в кружок с числом */}
        {/* Места по вайбу */}
        {placeLayout &&
          places.map((place) => (
            <Placemark
              key={`place-${place.id}`}
              geometry={place.coordinates}
              properties={{
                placeId: place.id,
                photo: place.photos[0] ? thumb(serverUrl(place.photos[0])) : placePlaceholder(PLACE_MOODS[place.moods[0]]?.emoji || '📍'),
                emoji: PLACE_MOODS[place.moods[0]]?.emoji || '📍'
              }}
              options={{
                iconLayout: placeLayout,
                iconOffset: [-29, -66],
                iconShape: { type: 'Rectangle', coordinates: [[0, 0], [58, 66]] } as any,
                interactivityModel: 'default#geoObject', // жесты с метки уходят карте: щипок по аватарке тоже приближает
                cursor: 'pointer',
                zIndex: 900,
                hasBalloon: false
              } as any}
              onClick={() => {
                telegramService.haptic('selection');
                latest.current.onSelectPlace?.(place);
                panTo(place.coordinates);
              }}
            />
          ))}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placeLayout, places]
  );

  const language = useLanguage();
  const eventMarks = useMemo(
    () => (
      <>
        {/* 3. Маркеры событий (Сходок) */}
        {eventsWithSeparatedCoords.map((ev: AppEvent & { separatedCoords: [number, number] }) => {
          const catConfig = eventCategoryOf(ev);
          const rawTitle = ev.title || 'Сходка';
          const displayTitle = rawTitle.length > 20 ? rawTitle.slice(0, 19).trim() + '…' : rawTitle;
          const displayWhen = formatMarkerDate(ev.dateTime);
          const coords = ev.separatedCoords;
          const eventIdStr = String(ev.id || (ev as any)._id || '');

          return (
            <Placemark
              key={`event-${eventIdStr}-${coords[0]}-${coords[1]}-${isZoomedIn ? 'big' : 'small'}`}
              geometry={coords}
              properties={{
                eventId: eventIdStr,
                eventEmoji: catConfig.emoji || '⭐️',
                // Официальные сходки ГУЛЯЙ! — терракотовые, остальные — горчичные
                accent: ev.isOfficial ? '#D95C3C' : '#E2A03F',
                displayTitle,
                displayWhen,
                participantsCount: ev.participantsCount || 1
              }}
              options={{
                // Подпись с названием — только когда карту приблизили, иначе компактный кружок
                iconLayout: isZoomedIn ? eventLayout : eventCompactLayout,
                iconOffset: isZoomedIn ? [-28, -66] : [-26, -60],
                iconShape: { type: 'Rectangle', coordinates: isZoomedIn ? [[0, 0], [240, 66]] : [[0, 0], [52, 60]] } as any,
                interactivityModel: 'default#geoObject', // жесты с метки уходят карте: щипок по аватарке тоже приближает
                cursor: 'pointer',
                zIndex: 1100,
                hasBalloon: false
              } as any}
              onClick={() => {
                telegramService.haptic('medium');
                latest.current.onSelectEvent?.(ev);
                panTo(coords);
              }}
            />
          );
        })}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eventLayout, eventCompactLayout, eventsWithSeparatedCoords, isZoomedIn, language]
  );

  // Партнёры — вне группировки и поверх всего: метку видно на любом масштабе
  const partnerMarks = useMemo(() => {
    if (picking || !partnerLayouts) return null;
    const s = isZoomedIn ? PARTNER_BIG : PARTNER_SMALL;
    const offsets = partnerPixelOffsets(PARTNERS, mapZoom, s);
    return PARTNERS.map((partner) => {
      const pair = partnerLayouts[partner.id];
      const layout = isZoomedIn ? pair?.big : pair?.small;
      const [dx, dy] = offsets[partner.id] ?? [0, 0];
      return (
        <Placemark
          key={`partner-${partner.id}-${isZoomedIn ? 'big' : 'small'}`}
          geometry={partner.coordinates}
          properties={{
            partnerId: partner.id,
            cup: partner.cup,
            name: partner.name,
            plaqueTop: partner.plaqueTop ?? partner.kind.toLowerCase(),
            plaqueBottom: partner.plaqueBottom ?? partner.name,
            shortLabel: partner.shortLabel,
            discount: partner.discount.value
          }}
          options={{
            iconLayout: layout,
            iconOffset: [-Math.round(s / 2) + dx, -Math.round(s * 0.93) + dy],
            iconShape: { type: 'Rectangle', coordinates: [[Math.round(s * 0.08), 0], [Math.round(s * 0.92), Math.round(s * 0.95)]] } as any,
            interactivityModel: 'default#geoObject',
            cursor: 'pointer',
            zIndex: 1300,
            hasBalloon: false
          } as any}
          onClick={() => {
            telegramService.haptic('medium');
            track('gulyai_partner_opened', { screen: 'map', partner_id: partner.id });
            onSelectPartner(partner);
            panTo(partner.coordinates);
          }}
        />
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerLayouts, isZoomedIn, mapZoom, picking]);

  const clusterOptions = useMemo(
    () =>
      ({
        clusterIconLayout: isZoomedIn ? clusterLayout : clusterCompactLayout,
        clusterIconOffset: isZoomedIn ? [-24, -24] : [-21, -21],
        clusterIconShape: isZoomedIn
          ? ({ type: 'Circle', coordinates: [24, 24], radius: 26 } as any)
          : ({ type: 'Circle', coordinates: [21, 21], radius: 24 } as any),
        gridSize: 64,
        groupByCoordinates: false,
        clusterDisableClickZoom: true, // приближаем сами — аккуратнее
        clusterOpenBalloonOnClick: false,
        clusterHideIconOnBalloonOpen: false,
        hasBalloon: false
      }) as any,
    [clusterLayout, clusterCompactLayout, isZoomedIn]
  );

  const handleClusterClick = useCallback((e: any) => {
    const map = latest.current.mapInstance;
    const target = e.get('target');
    if (!target) return;

    const clustered = typeof target.getGeoObjects === 'function' ? target.getGeoObjects() : null;

    // Обработка клика по самому кластеру (группе)
    if (clustered && Array.isArray(clustered)) {
      if (clustered.length > 1) {
        telegramService.haptic('selection');
        const bounds = typeof target.getBounds === 'function' ? target.getBounds() : null;
        const span = bounds ? Math.max(Math.abs(bounds[1][0] - bounds[0][0]), Math.abs(bounds[1][1] - bounds[0][1])) : 0;
        // Метки почти в одной точке (< ~60 м) — приближать бесполезно, показываем список
        if (!bounds || span < 0.0006 || (map && map.getZoom() >= 17)) {
          const items: ClusterItem[] = clustered
            .map((obj: any): ClusterItem | null => {
              const p = obj.properties;
              const ev = p.get('eventId') ? latest.current.events.find((x) => String(x.id) === String(p.get('eventId'))) : null;
              if (ev) return { kind: 'event', event: ev };
              const pl = p.get('placeId') ? latest.current.places.find((x) => x.id === p.get('placeId')) : null;
              if (pl) return { kind: 'place', place: pl };
              const u = latest.current.users.find((x) => String(x.id || (x as any).telegramId) === String(p.get('userId')));
              return u ? { kind: 'user', user: u } : null;
            })
            .filter(Boolean) as ClusterItem[];
          latest.current.onClusterItems?.(items);
          return;
        }
        if (map) {
          map.setBounds(bounds, { checkZoomRange: true, zoomMargin: [90, 90, 90, 90], duration: 300 }).then(() => {
            if (map.getZoom() > 17) map.setZoom(17, { duration: 200 });
          });
        }
        return;
      } else if (clustered.length === 1) {
        const props = clustered[0]?.properties;
        const evId = props?.get('eventId');
        const plId = props?.get('placeId');
        if (evId) {
          const ev = latest.current.events.find((x) => String(x.id) === String(evId));
          if (ev) latest.current.onSelectEvent?.(ev);
          return;
        }
        if (plId) {
          const pl = latest.current.places.find((x) => x.id === plId);
          if (pl) latest.current.onSelectPlace?.(pl);
          return;
        }
        const userId = props?.get('userId');
        const found = latest.current.users.find((u: UserProfile) => String(u.id || (u as any).telegramId || (u as any)._id) === String(userId));
        if (found) {
          telegramService.haptic('selection');
          latest.current.onSelectUser(found);
          if (found.displayCoords) panTo(found.displayCoords);
        }
        return;
      }
    }

    // Обработка клика по одиночному маркеру
    const userId = target.properties?.get('userId');
    if (userId) {
      const found = latest.current.users.find((u: UserProfile) => String(u.id || (u as any).telegramId || (u as any)._id) === String(userId));
      if (found) {
        telegramService.haptic('selection');
        latest.current.onSelectUser(found);
        if (found.displayCoords) panTo(found.displayCoords);
      }
    }
  }, []);

  const belarusCityMarks = useMemo(() => {
    if (!showBelarusCityClusters || picking || !belarusCityLayout || cityClusters.length === 0) return null;
    return cityClusters.map((c) => {
      const isEmpty = c.count <= 0;
      const isMajor = !isEmpty || c.cityId === 'minsk' || c.cityId === 'gomel' || c.cityId === 'grodno' || c.cityId === 'brest' || c.cityId === 'vitebsk' || c.cityId === 'mogilev';
      const style = inviteStyleFor(c.cityId);
      return (
        <Placemark
          key={`by-city-${c.cityId}-${c.count}`}
          geometry={c.coords}
          properties={{
            countLabel: formatCompactCityCount(c.count, c.cityId),
            cityName: c.cityName,
            bg: isEmpty ? style.bg : c.ignited ? '#D95C3C' : '#C98A2E'
          }}
          options={{
            iconLayout: isMajor || !belarusSmallCityLayout ? belarusCityLayout : belarusSmallCityLayout,
            iconOffset: isMajor ? [-28, -24] : [-20, -18],
            iconShape: isMajor
              ? ({ type: 'Rectangle', coordinates: [[-20, 0], [76, 62]] } as any)
              : ({ type: 'Rectangle', coordinates: [[-16, 0], [56, 46]] } as any),
            interactivityModel: 'default#geoObject',
            cursor: 'pointer',
            zIndex: isEmpty ? (isMajor ? 1230 : 1200) : 1260 + Math.min(200, c.count),
            hasBalloon: false
          } as any}
          onClick={() => {
            telegramService.haptic('selection');
            if (isEmpty) {
              onSelectEmptyCity?.(c);
              return;
            }
            const map = latest.current.mapInstance;
            if (map) {
              map.setCenter(c.coords, defaultZoomForCity(c.cityId, !c.ignited), { duration: 350 });
            }
          }}
        />
      );
    });
  }, [showBelarusCityClusters, picking, belarusCityLayout, belarusSmallCityLayout, cityClusters, onSelectEmptyCity]);

  if (!ymaps || !avatarLayout || !clusterLayout || !eventLayout || !currentUserLayout) {
    return null;
  }

  return (
    <>
      {/* 1. Маркер запускающего приложение ("⭐️ ТЫ") — скрываем на общем обзоре всей страны, чтобы не перекрывал кружки городов */}
      {showBelarusCityClusters ? null : currentMark}

      {/* 1а. На общем масштабе «🇧🇾 Вся Беларусь» показываем честные кружки всех городов и сёл */}
      {belarusCityMarks}

      {/* 2. Кластеризация: аватарки остальных (когда приблизили к городу), места и сходки */}
      <Clusterer options={clusterOptions} onClick={handleClusterClick}>
        {showBelarusCityClusters ? null : userMarks}
        {showBelarusCityClusters ? null : placeMarks}
        {showBelarusCityClusters ? null : eventMarks}
      </Clusterer>
      {showBelarusCityClusters ? null : featuredMarks}
      {showBelarusCityClusters ? null : partnerMarks}
    </>
  );
};

export const MinskMap: React.FC<MinskMapProps> = ({
  users,
  events = [],
  currentUser,
  selectedUser,
  onSelectUser,
  onSelectCurrentUser,
  onOpenDonate,
  onSelectEvent,
  onToggleJoinEvent,
  onUpdateLocation,
  onUpdateUserCoordinates,
  userLocation,
  applyFuzzyOffset = false,
  places = [],
  onSelectPlace,
  shownCoords,
  statusTopInset = 124,
  picking = false,
  pickHint,
  onPickCenter,
  cityId = 'minsk',
  cityName,
  cityCenter,
  expandedRadius = false,
  belarusView = false,
  onToggleBelarusView,
  locationManual = false,
  onStartPickLocation,
  onLocationSheetChange,
  totalPeople = 0
}) => {
  const mapRef = useRef<any>(null);
  const pendingFocusCoordsRef = useRef<[number, number] | null>(null);
  // Приближена ли карта — от этого зависит размер меток сходок
  const [isZoomedIn, setIsZoomedIn] = useState(false);
  // Общий масштаб страны (zoom <= 9.5): показываем кружки городов и сёл Беларуси
  const [mapZoom, setMapZoom] = useState(belarusView ? 5.55 : defaultZoomForCity(cityId, expandedRadius));
  const isCountryZoom = mapZoom <= 9.5;
  const [cityClusters, setCityClusters] = useState<BelarusCityCluster[]>([]);
  // Экземпляр карты в состоянии — чтобы метки получили его после загрузки и могли приближать карту
  const [mapInstance, setMapInstance] = useState<YandexMap | null>(null);
  // Список «Здесь несколько» для меток в одной точке
  const [openCluster, setClusterItems] = useState<ClusterItem[] | null>(null);
  // Список мог открыться до того, как пришла ошибка загрузки фотографии.
  const clusterItems = useMemo(() => {
    if (!openCluster || !currentUser?.photoOnly) return openCluster;
    const visible = new Set(users.map(u => u.telegramId));
    return openCluster.filter(item => item.kind !== 'user' || visible.has(item.user.telegramId));
  }, [openCluster, users, currentUser?.photoOnly]);
  useEffect(() => {
    if (clusterItems?.length === 0) setClusterItems(null);
  }, [clusterItems]);
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [locationExplained, setLocationExplained] = useState(() => {
    try {
      return localStorage.getItem(LOCATION_EXPLAINED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [locationSheet, setLocationSheet] = useState<'intro' | 'denied' | 'outside' | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [emptyCitySheet, setEmptyCitySheet] = useState<BelarusCityCluster | null>(null);

  useEffect(() => {
    onLocationSheetChange?.(Boolean(locationSheet));
  }, [locationSheet, onLocationSheetChange]);

  useEffect(() => {
    if (!belarusView) return;
    setMapZoom(5.55);
    let cancelled = false;
    api
      .getBelarusOverview()
      .then((res) => {
        if (!cancelled && res.cities.length > 0) setCityClusters(res.cities);
      })
      .catch(() => {
        if (!cancelled && import.meta.env.DEV) {
          const fallbackSlugs: Array<[string, number]> = [
            ['minsk', 5256],
            ['grodno', 18],
            ['brest', 16],
            ['gomel', 12],
            ['vitebsk', 9],
            ['mogilev', 8],
            ['lida', 6],
            ['nesvizh', 4]
          ];
          setCityClusters(
            fallbackSlugs
              .map(([slug, count]) => {
                const c = findCityBySlug(slug);
                return c
                  ? {
                      cityId: c.slug,
                      cityName: c.name,
                      coords: c.coords,
                      count,
                      goal: c.kind === 'town' || c.kind === 'village' ? 10 : 15,
                      ignited: slug === 'minsk' || count >= (c.kind === 'town' ? 10 : 15)
                    }
                  : null;
              })
              .filter(Boolean) as BelarusCityCluster[]
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [belarusView]);
  const handleUpdate = onUpdateLocation || onUpdateUserCoordinates;

  // Восстановление сохраненных координат из localStorage
  const [currentCoords, setCurrentCoords] = useState<[number, number]>(() => {
    try {
      const saved = localStorage.getItem('yesminsk_user_coords');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 2) {
          return ensureLatLng(parsed);
        }
      }
    } catch (e) {}

    if (currentUser?.coordinates) return ensureLatLng(currentUser.coordinates);
    if (userLocation) return ensureLatLng(userLocation);
    return MINSK_CENTER;
  });

  // Обновление локальных координат при внешнем изменении
  useEffect(() => {
    if (currentUser?.coordinates) {
      const fresh = ensureLatLng(currentUser.coordinates);
      setCurrentCoords((prev: [number, number]) => {
        if (Math.abs(prev[0] - fresh[0]) < 0.0001 && Math.abs(prev[1] - fresh[1]) < 0.0001) return prev;
        return fresh;
      });
    }
  }, [currentUser?.coordinates]);

  const usersWithSafeCoords = useMemo(() => {
    return users.map((user: UserProfile) => {
      const coords = ensureLatLng(user.coordinates);
      const displayCoords: [number, number] = applyFuzzyOffset
        ? obfuscateCoordinates(coords[0], coords[1])
        : coords;

      return { ...user, displayCoords };
    });
  }, [users, applyFuzzyOffset]);

  // Режим «Сдвинуть метку»: приближаем к текущей метке и отдаём наружу, как узнать центр карты
  useEffect(() => {
    if (!picking) return;
    const start = shownCoords ? ensureLatLng(shownCoords) : currentCoords;
    mapRef.current?.setCenter(start, 15, { duration: 300 });
    onPickCenter?.(() => {
      const c = mapRef.current?.getCenter();
      return c ? [Number(c[0].toFixed(6)), Number(c[1].toFixed(6))] : null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking]);

  // Где показываем мою метку — тем же массивом, пока точка не сдвинулась (иначе метки пересобираются на каждый рендер)
  const shownLat = shownCoords ? ensureLatLng(shownCoords)[0] : null;
  const shownLng = shownCoords ? ensureLatLng(shownCoords)[1] : null;
  const myCoords = useMemo<[number, number] | null>(
    () => (picking ? null : shownLat !== null && shownLng !== null ? [shownLat, shownLng] : currentCoords),
    [picking, shownLat, shownLng, currentCoords]
  );

  const handleEventClick = (ev: AppEvent) => {
    onSelectEvent?.(ev);
  };

  const markLocationExplained = () => {
    setLocationExplained(true);
    try {
      localStorage.setItem(LOCATION_EXPLAINED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const runLocateGPS = () => {
    markLocationExplained();

    if (!navigator.geolocation) {
      track('gulyai_map_locate_gps_denied', { screen: 'map' });
      setLocationSheet('denied');
      return;
    }

    setIsGpsLoading(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsGpsLoading(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        const isInBelarus = inBelarusBounds(lat, lng);

        if (!isInBelarus) {
          telegramService.haptic('warning');
          track('gulyai_map_locate_gps_denied', { screen: 'map' });
          setLocationSheet('outside');
          return;
        }

        telegramService.haptic('success');
        track('gulyai_map_locate_gps_ok', { screen: 'map' });
        const newCoords: [number, number] = [Number(lat.toFixed(6)), Number(lng.toFixed(6))];

        try { localStorage.setItem('yesminsk_user_coords', JSON.stringify(newCoords)); } catch (e) {}
        setCurrentCoords(newCoords);

        if (belarusView && onToggleBelarusView) {
          pendingFocusCoordsRef.current = newCoords;
          onToggleBelarusView();
        } else if (mapRef.current) {
          const z = typeof mapRef.current.getZoom === 'function' ? mapRef.current.getZoom() : 12;
          if (z < 13.5 && typeof mapRef.current.setCenter === 'function') {
            mapRef.current.setCenter(newCoords, 14, { duration: 400 });
          } else {
            mapRef.current.panTo(newCoords, { duration: 400 });
          }
        }
        if (handleUpdate) handleUpdate(newCoords);
        toast.success(LT.successToast, { style: locationToastStyle });
      },
      (err) => {
        setIsGpsLoading(false);
        console.warn('GPS error in map:', err);
        telegramService.haptic('warning');
        track('gulyai_map_locate_gps_denied', { screen: 'map' });
        setLocationSheet('denied');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleLocateClick = () => {
    telegramService.haptic('light');
    if (!locationExplained && !locationManual) {
      setLocationSheet('intro');
      return;
    }
    runLocateGPS();
  };

  // Плавное переключение масштаба: «Вся Беларусь» или выбранный город/село
  useEffect(() => {
    const ref = mapRef.current;
    if (!ref || picking) return;
    if (belarusView) {
      ref.setCenter(BELARUS_CENTER, 5.55, { duration: 350 });
      return;
    }
    if (pendingFocusCoordsRef.current) {
      const focusCoords = pendingFocusCoordsRef.current;
      pendingFocusCoordsRef.current = null;
      ref.setCenter(focusCoords, 14, { duration: 400 });
      return;
    }
    if (!cityId || cityId === 'minsk') {
      ref.setBounds(MINSK_BOUNDS, { checkZoomRange: true, preciseZoom: true, zoomMargin: [140, 0, 110, 0], duration: 350 }).catch?.(() => {});
      return;
    }
    const target = cityCenter ? ensureLatLng(cityCenter) : currentCoords;
    const zoom = defaultZoomForCity(cityId, expandedRadius);
    ref.setCenter(target, zoom, { duration: 350 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belarusView, cityId, cityCenter?.[0], cityCenter?.[1], expandedRadius]);

  const effectiveCityClusters = useMemo<BelarusCityCluster[]>(() => {
    const byCity: Record<string, BelarusCityCluster> = {};
    if (cityClusters.length > 0) {
      for (const c of cityClusters) {
        byCity[c.cityId] = { ...c };
      }
    } else {
      // Мгновенный запасной вариант, пока /api/cities/overview ещё грузится
      for (const u of users) {
        const slug = (u.cityId || 'minsk').trim().toLowerCase() || 'minsk';
        const existing = byCity[slug];
        if (existing) {
          existing.count += 1;
        } else {
          const coords = ensureLatLng(u.coordinates || (slug === cityId && cityCenter ? cityCenter : MINSK_CENTER));
          byCity[slug] = {
            cityId: slug,
            cityName: u.cityName || (slug === 'minsk' ? 'Минск' : slug),
            coords,
            count: 1,
            goal: slug === 'minsk' ? 1 : 10,
            ignited: slug === 'minsk'
          };
        }
      }
      // В Минске показываем реальное общее число людей, а не урезанный лимит карты (300)
      if (byCity.minsk && totalPeople > byCity.minsk.count) {
        byCity.minsk.count = totalPeople;
      }
    }

    // Главные города, райцентры и сёла Беларуси (141 точка):
    // На дальнем обзоре показываем ~35 ключевых городов по всей стране (чтобы не слипались),
    // а при лёгком приближении (zoom >= 6.4) раскрываются все 141 город и село!
    const showAllSettlements = mapZoom >= 6.4;
    for (const meta of BELARUS_CITIES) {
      if (byCity[meta.slug]) continue;
      if (!showAllSettlements && !FEATURED_COUNTRY_SLUGS.has(meta.slug)) continue;
      byCity[meta.slug] = {
        cityId: meta.slug,
        cityName: meta.name,
        coords: meta.coords,
        count: meta.slug === 'minsk' && totalPeople > 0 ? totalPeople : 0,
        goal: meta.kind === 'regional' ? 15 : 10,
        ignited: meta.slug === 'minsk'
      };
    }

    return Object.values(byCity);
  }, [cityClusters, users, cityId, cityCenter, totalPeople, mapZoom]);

  return (
    <div data-gulyai-map className="w-full h-full relative overflow-hidden bg-zine-paper">
      <style>{`
        .ymaps-2-1-79-ground-pane,
        [class*="ground-pane"] {
          filter: sepia(20%) brightness(99%) contrast(94%) hue-rotate(-8deg) !important;
          will-change: transform;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        [class*="places-pane"] {
          will-change: transform;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .ymaps-2-1-79-inner-panes { background-color: #F4EFE7 !important; }
        html.dark [class*="ground-pane"] { filter: invert(92%) hue-rotate(180deg) brightness(95%) contrast(88%) sepia(12%) !important; }
        html.dark .ymaps-2-1-79-inner-panes { background-color: #1C1917 !important; }
        /* Промо Яндекса: «Как добраться» (suppressMapOpenBlock в 2.1.79 его уже не прячет) и «Создать свою карту» / «API».
           Логотип и «Условия» не трогаем — их требуют правила API */
        [class*="gotoymaps"], [class*="gototech"] { display: none !important; }
        ${PARTNER_PIN_CSS}
      `}</style>

      {/* Тёплая подложка «Тёплого зина» на долю секунды, пока загружается движок и первые тайлы Яндекс.Карт */}
      {!mapInstance && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-center bg-zine-paper overflow-hidden"
        >
          <svg className="absolute inset-0 w-full h-full opacity-35 text-zine-border" viewBox="0 0 400 720" fill="none" preserveAspectRatio="xMidYMid slice">
            <path d="M-20 150 L420 110 M-20 310 L420 350 M-20 510 L420 470 M95 -20 L135 740 M275 -20 L240 740" stroke="currentColor" strokeWidth="1.5" />
            <path d="M-20 220 C110 190, 175 295, 255 340 S355 430, 420 415" stroke="currentColor" strokeWidth="10" strokeLinecap="round" opacity="0.55" />
            <circle cx="200" cy="340" r="96" stroke="currentColor" strokeWidth="1.2" strokeDasharray="5 6" />
            <circle cx="200" cy="340" r="172" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" opacity="0.7" />
          </svg>
          <div className="relative px-4 py-2 rounded-full bg-zine-cardElevated/90 border border-zine-border shadow-zine-sm flex items-center gap-2 motion-safe:animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-zine-terracotta" />
            <span className="font-serif font-bold text-sm2 text-zine-ink">
              {belarusView ? 'Открываем карту Беларуси…' : `Открываем карту · ${ui(cityName || 'Минск')}…`}
            </span>
          </div>
        </div>
      )}

      <Map
        defaultState={{ center: cityCenter || MINSK_CENTER, zoom: defaultZoomForCity(cityId, expandedRadius), controls: [] }}
        // autoFitToViewport: карта сама растягивается, когда меняется высота экрана (например, закрыли строку подсказок)
        options={{ suppressMapOpenBlock: true, autoFitToViewport: 'always', avoidFractionalZoom: false }}
        className="w-full h-full"
        instanceRef={(ref: any) => {
          if (ref && mapRef.current !== ref) {
            mapRef.current = ref;
            if (belarusView) {
              ref.setCenter(BELARUS_CENTER, 5.55);
            } else if (!cityId || cityId === 'minsk') {
              ref.setBounds(MINSK_BOUNDS, { checkZoomRange: true, preciseZoom: true, zoomMargin: [140, 0, 110, 0] }).catch?.(() => {});
            } else {
              ref.setCenter(cityCenter ? ensureLatLng(cityCenter) : currentCoords, defaultZoomForCity(cityId, expandedRadius));
            }
            setMapInstance(ref);
            const z = ref.getZoom();
            const initQuantized = Math.round(z * 2) / 2;
            setIsZoomedIn(z >= 15);
            setMapZoom(initQuantized);

            // Во время щипка двумя пальцами (actionbegin -> actionend) НЕ дёргаем React-состояние на каждом дробном кадре зума:
            // Яндекс плавно масштабирует слои на GPU, а перестройка размеров меток и кластеров срабатывает один раз после жеста
            let interacting = false;
            let zoomSettleTimer: number | undefined;
            const commitZoom = (rawZoom: number) => {
              if (!Number.isFinite(rawZoom)) return;
              const nextZoomedIn = rawZoom >= 15;
              const quantized = Math.round(rawZoom * 2) / 2;
              setIsZoomedIn((prev) => (prev === nextZoomedIn ? prev : nextZoomedIn));
              setMapZoom((prev) => (Math.abs(prev - quantized) < 0.01 ? prev : quantized));
            };
            ref.events.add('actionbegin', () => {
              interacting = true;
              window.clearTimeout(zoomSettleTimer);
            });
            ref.events.add('actionend', () => {
              interacting = false;
              window.clearTimeout(zoomSettleTimer);
              commitZoom(ref.getZoom());
            });
            ref.events.add('boundschange', (e: any) => {
              if (interacting) return;
              const nz = e.get('newZoom');
              const oz = e.get('oldZoom');
              if (nz === oz) return;
              window.clearTimeout(zoomSettleTimer);
              zoomSettleTimer = window.setTimeout(() => commitZoom(nz), 90);
            });
          }
        }}
      >
        <MinskMapContent
          users={usersWithSafeCoords}
          events={events}
          currentUser={currentUser}
          currentUserCoords={myCoords}
          selectedUser={selectedUser}
          onSelectUser={onSelectUser}
          onSelectCurrentUser={onSelectCurrentUser}
          onSelectEvent={handleEventClick}
          mapInstance={mapInstance}
          picking={picking}
          statusTopInset={statusTopInset}
          places={places}
          onSelectPlace={onSelectPlace}
          isZoomedIn={isZoomedIn}
          mapZoom={Math.round(mapZoom * 2) / 2}
          showBelarusCityClusters={Boolean(belarusView && isCountryZoom)}
          cityClusters={effectiveCityClusters}
          onSelectEmptyCity={setEmptyCitySheet}
          onClusterItems={setClusterItems}
          onSelectPartner={setSelectedPartner}
        />
      </Map>

      {selectedPartner && <PartnerSheet partner={selectedPartner} onClose={() => setSelectedPartner(null)} />}

      {emptyCitySheet && (
        <BottomSheet title={`✨ ${emptyCitySheet.cityName} ждёт первых`} onClose={() => setEmptyCitySheet(null)}>
          <div className="space-y-4">
            <p className="text-body text-zine-ink leading-relaxed">
              Здесь пока никого нет, будь первым! Поддержи проект и расскажи друзьям и землякам, что теперь в ГУЛЯЙ! может быть каждый белорус из любого города и села.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const target = emptyCitySheet;
                  telegramService.haptic('medium');
                  setEmptyCitySheet(null);
                  telegramService.shareApp({
                    cityId: target.cityId,
                    cityName: target.cityName,
                    cityCount: 0,
                    cityGoal: target.goal,
                    ignited: false
                  });
                }}
                className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <span>Рассказать землякам</span>
              </button>
              <button
                type="button"
                onClick={() => setEmptyCitySheet(null)}
                className="w-full min-h-[46px] rounded-zine-sm bg-zine-card border border-zine-border text-zine-ink text-body font-bold cursor-pointer active:scale-[0.98] transition-transform"
              >
                Понятно
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      {!!clusterItems?.length && (
        <BottomSheet title={`Здесь ${clusterItems.length}`} onClose={() => setClusterItems(null)}>
          <div className="space-y-2">
            {clusterItems.map((item, i) => {
              const pick = () => {
                setClusterItems(null);
                telegramService.haptic('selection');
                if (item.kind === 'user') onSelectUser(item.user);
                if (item.kind === 'event') onSelectEvent?.(item.event);
                if (item.kind === 'place') onSelectPlace?.(item.place);
              };
              const [img, emoji, title, subtitle] =
                item.kind === 'user'
                  ? [thumb(item.user.avatarUrl), '', item.user.firstName, 'Человек рядом']
                  : item.kind === 'event'
                  ? ['', EVENT_CATEGORIES_CONFIG[item.event.category]?.emoji || '📍', item.event.title, 'Сходка']
                  : [item.place.photos[0] ? thumb(serverUrl(item.place.photos[0])) : '', PLACE_MOODS[item.place.moods[0]]?.emoji || '📍', item.place.name, 'Место'];
              return (
                <button key={i} onClick={pick} className="w-full p-3 rounded-zine-sm bg-zine-card flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform">
                  {img ? (
                    <img data-required-photo={item.kind === 'user' && currentUser?.photoOnly ? 'map' : undefined} src={img} alt="" className={`w-12 h-12 object-cover shrink-0 ${item.kind === 'user' ? 'rounded-full' : 'rounded-zine-sm'}`} />
                  ) : (
                    <span className="w-12 h-12 shrink-0 rounded-zine-sm bg-zine-cardElevated flex items-center justify-center text-[24px]">{emoji}</span>
                  )}
                  <span className="min-w-0">
                    <span className="block text-body font-bold text-zine-ink truncate">{title}</span>
                    <span className="block text-sm2 text-zine-inkMuted">{subtitle}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </BottomSheet>
      )}

      {/* «Сдвинуть метку»: двигаешь карту, булавка в центре — там тебя и увидят */}
      {picking && (
        <>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full z-30 pointer-events-none flex flex-col items-center">
            <div className="px-3 py-1 rounded-full bg-zine-terracotta text-white text-sm2 font-bold shadow-zine-float whitespace-nowrap">Тебя увидят здесь</div>
            <div className="mt-1 w-12 h-12 rounded-full border-[3px] border-zine-terracotta bg-zine-cardElevated overflow-hidden shadow-zine-float">
              {currentUser?.avatarUrl && <img src={thumb(currentUser.avatarUrl)} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="w-0 h-0 border-x-[7px] border-x-transparent border-t-[9px] border-t-zine-terracotta" />
          </div>
          {pickHint}
        </>
      )}

      {locationSheet === 'intro' && (
        <BottomSheet title={LT.sheetTitle} onClose={() => setLocationSheet(null)}>
          <div className="space-y-3.5">
            {LT.steps.map((item) => (
              <div key={item.title} className="flex gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-zine-sm bg-zine-card text-[24px]">
                  {item.emoji}
                </span>
                <div className="min-w-0">
                  <p className="text-body font-bold text-zine-ink">{item.title}</p>
                  <p className="mt-0.5 text-sm2 text-zine-inkMuted">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setLocationSheet(null);
                runLocateGPS();
              }}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-zine-sm bg-zine-terracotta px-4 text-body font-bold text-white transition-transform active:scale-[0.98] cursor-pointer"
            >
              <LocateFixed size={20} />
              <span>{LT.detectGps}</span>
            </button>
            {onStartPickLocation && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  track('gulyai_map_locate_manual', { screen: 'map' });
                  markLocationExplained();
                  setLocationSheet(null);
                  onStartPickLocation();
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-zine-sm border border-zine-border bg-zine-card px-4 text-body font-semibold text-zine-ink transition-transform active:scale-[0.98] cursor-pointer"
              >
                <MapPin size={19} className="text-zine-terracotta" />
                <span>{LT.pickManual}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLocationSheet(null)}
              className="min-h-[44px] w-full rounded-zine-sm text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
            >
              {LT.notNow}
            </button>
          </div>
        </BottomSheet>
      )}

      {(locationSheet === 'denied' || locationSheet === 'outside') && (
        <BottomSheet
          title={locationSheet === 'outside' ? LT.outsideTitle : LT.deniedTitle}
          onClose={() => setLocationSheet(null)}
        >
          <p className="text-body leading-relaxed text-zine-inkMuted">
            {locationSheet === 'outside' ? LT.outsideText : LT.deniedText}
          </p>
          <div className="mt-5 space-y-2.5">
            {onStartPickLocation && (
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  track('gulyai_map_locate_manual', { screen: 'map' });
                  setLocationSheet(null);
                  onStartPickLocation();
                }}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-zine-sm bg-zine-terracotta px-4 text-body font-bold text-white transition-transform active:scale-[0.98] cursor-pointer"
              >
                <MapPin size={20} />
                <span>{LT.pickManual}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLocationSheet(null)}
              className="min-h-[46px] w-full rounded-zine-sm border border-zine-border bg-zine-card text-body font-semibold text-zine-ink transition-transform active:scale-[0.98] cursor-pointer"
            >
              {LT.close}
            </button>
          </div>
        </BottomSheet>
      )}

      {!picking && (
        <MapQuickControls
          onDonate={onOpenDonate}
          onLocate={handleLocateClick}
          locating={isGpsLoading}
          showLocateDot={!locationExplained && !locationManual}
          belarusView={belarusView}
          onToggleBelarusView={onToggleBelarusView}
          cityName={cityName}
        />
      )}
    </div>
  );
};

export default MinskMap;

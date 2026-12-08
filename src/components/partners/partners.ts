// Друзья ГУЛЯЙ!: заведения и места, которые дают скидку своим.
// Пока партнёров немного, данные живут здесь. Когда их станет больше, переедут на сервер.
import type { AnalyticsPartnerId } from '../../analytics/contract';
import type { AppEvent } from '../../types';
import { calculateDistance } from '../../utils/geo';

export interface PartnerHours {
  days: string;       // «Пн–Пт»
  open: string;       // «07:30»
  close: string;      // «20:30»
  dayIndexes: number[]; // дни недели по Date.getDay (0 = вс .. 6 = сб)
}

export interface Partner {
  id: AnalyticsPartnerId;
  name: string;
  aliases?: string[];
  kind: string;            // «Кофейня», «Парк активного отдыха»
  plaqueTop?: string;      // верхняя строка на деревянной табличке (по умолчанию kind)
  plaqueBottom?: string;   // нижняя строка на деревянной табличке (по умолчанию name)
  shortLabel: string;      // короткая подпись на маленькой метке: «КОФЕ», «ПАРК»
  tagline: string;         // подпись рукописным шрифтом
  sharePrompt: string;
  placeTypes: string[];    // для каких шаблонов сходок показывать в быстром выборе мест
  coordinates: [number, number]; // [lat, lng]
  address: string;
  addressHint?: string;
  mapUrl: string;
  instagram?: string;
  threads?: string;
  logo: string;
  cup: string;             // 3D-картинка для метки на карте
  effect?: 'steam' | 'sparks'; // анимация над меткой: пар для кофе, искры для активного отдыха
  pinTheme?: 'emerald' | 'violet' | 'sky'; // контрастная тема метки (не оранжевая, чтобы не сливалась с людьми)
  discountSide?: 'left' | 'right'; // с какой стороны крепить бирку скидки, чтобы не закрывать детали
  highlights?: string[];   // короткий список, чем заняться (если есть)
  discount: { value: string; what: string; note: string };
  // По дням недели, 0 = воскресенье (как в Date.getDay)
  week: { open: string; close: string }[];
  hoursShort: PartnerHours[];
}

const BALKON_WDAY = { open: '07:30', close: '20:30' };
const BALKON_WEND = { open: '08:30', close: '21:00' };

const PARK_WDAY = { open: '10:00', close: '21:00' };
const PARK_WEND = { open: '10:00', close: '22:00' };

const REMARKA_DAY = { open: '09:00', close: '21:00' };

const TORI_WDAY = { open: '08:00', close: '23:00' };
const TORI_WEND = { open: '10:00', close: '23:00' };

export const PARTNERS: Partner[] = [
  {
    id: 'balkon',
    name: 'Балкон',
    kind: 'Кофейня',
    plaqueTop: 'кофейня',
    plaqueBottom: 'Балкон',
    shortLabel: 'КОФЕ',
    tagline: 'кофе • рассветы',
    sharePrompt: 'Кто на кофе в «Балконе»?',
    placeTypes: ['Кофейня', 'Кафе'],
    coordinates: [53.907488, 27.438223],
    address: 'ул. Притыцкого, 144',
    addressHint: 'у метро Каменная Горка',
    mapUrl: 'https://yandex.by/maps/-/CXDMjCMa',
    instagram: 'https://www.instagram.com/coffee_balkon.kamenka/',
    threads: 'https://www.threads.com/@coffee_balkon.kamenka',
    logo: '/partners/balkon-logo.png',
    cup: '/partners/balkon-cup.png',
    effect: 'steam',
    highlights: [
      '☕ Кофе или любой другой напиток',
      '🥐 Плюс десерт или завтрак со скидкой 10%',
    ],
    discount: { value: '−10%', what: 'на напиток + десерт или завтрак', note: 'Покажи купон на кассе до оплаты' },
    week: [BALKON_WEND, BALKON_WDAY, BALKON_WDAY, BALKON_WDAY, BALKON_WDAY, BALKON_WDAY, BALKON_WEND],
    hoursShort: [
      { days: 'Пн–Пт', ...BALKON_WDAY, dayIndexes: [1, 2, 3, 4, 5] },
      { days: 'Сб–Вс', ...BALKON_WEND, dayIndexes: [0, 6] },
    ],
  },
  {
    id: 'park067',
    name: 'Парк 0,67',
    kind: 'Парк активного отдыха',
    plaqueTop: 'парк',
    plaqueBottom: '0,67',
    shortLabel: 'ПАРК',
    tagline: 'отдыхай активно!',
    sharePrompt: 'Кто со мной в Парк 0,67?',
    placeTypes: ['Спорт', 'Парк'],
    coordinates: [53.789416, 27.505395],
    address: 'Сеницкий сельсовет',
    addressHint: '4 км от МКАД, Слуцкое направление',
    mapUrl: 'https://yandex.by/maps/-/CXDUy21l',
    instagram: 'https://www.instagram.com/park067/',
    threads: 'https://www.threads.com/@park067',
    logo: '/partners/park067-logo.png',
    cup: '/partners/park067-icon.png',
    effect: 'sparks',
    discountSide: 'right',
    highlights: [
      '💥 Командные игры (пейнтбол, лазертаг и др.)',
      '🗝 Спортивные квесты',
      '⛱ Беседки и питание',
      '✨ Верёвочный городок, троллей, скалодром, квадроцикл',
    ],
    discount: { value: '−10%', what: 'на все услуги', note: 'Покажи купон на кассе до оплаты' },
    week: [PARK_WEND, PARK_WDAY, PARK_WDAY, PARK_WDAY, PARK_WDAY, PARK_WEND, PARK_WEND],
    hoursShort: [
      { days: 'Пн–Чт', ...PARK_WDAY, dayIndexes: [1, 2, 3, 4] },
      { days: 'Пт–Вс', ...PARK_WEND, dayIndexes: [5, 6, 0] },
    ],
  },
  {
    id: 'remarka',
    name: 'Remarka',
    aliases: ['Ремарка'],
    kind: 'Кофейня',
    plaqueTop: 'кофейня',
    plaqueBottom: 'Remarka',
    shortLabel: 'КОФЕ',
    tagline: 'кофе на Хоружей',
    sharePrompt: 'Кто на кофе в Remarka?',
    placeTypes: ['Кофейня', 'Кафе'],
    coordinates: [53.917676, 27.578216],
    address: 'ул. Веры Хоружей, 5',
    addressHint: 'у метро пл. Якуба Коласа',
    mapUrl: 'https://yandex.by/maps/-/CXDG4U0A',
    instagram: 'https://www.instagram.com/remarka_na_horuzhej/',
    threads: 'https://www.threads.com/@remarka_na_horuzhej',
    logo: '/partners/remarka-logo.jpg',
    cup: '/partners/remarka-cup.png',
    effect: 'steam',
    pinTheme: 'violet',
    highlights: [
      '💜 Скидка 10% действует на весь чек',
    ],
    discount: { value: '−10%', what: 'на весь чек', note: 'Покажи купон на кассе до оплаты' },
    week: [REMARKA_DAY, REMARKA_DAY, REMARKA_DAY, REMARKA_DAY, REMARKA_DAY, REMARKA_DAY, REMARKA_DAY],
    hoursShort: [
      { days: 'Ежедневно', ...REMARKA_DAY, dayIndexes: [0, 1, 2, 3, 4, 5, 6] },
    ],
  },
  {
    id: 'tori',
    name: 'ТОРИ',
    aliases: ['Tori', 'Тори', 'Фалафель бар Тори'],
    kind: 'Фалафель бар & арт-бистро',
    plaqueTop: 'бистро',
    plaqueBottom: 'ТОРИ',
    shortLabel: 'ЕДА',
    tagline: 'фалафель • кофе • арт',
    sharePrompt: 'Кто в ТОРИ на фалафель и кофе?',
    placeTypes: ['Кафе', 'Кофейня', 'Антикафе'],
    coordinates: [53.905345, 27.570347],
    address: 'пр. Независимости, 32а/2',
    addressHint: 'вход со стороны набережной',
    mapUrl: 'https://yandex.by/maps/-/CXDXfGZR',
    instagram: 'https://www.instagram.com/tori.minsk/',
    threads: 'https://www.threads.com/@tori.minsk',
    logo: '/partners/tori-logo.png',
    cup: '/partners/tori-icon.svg',
    effect: 'steam',
    pinTheme: 'sky',
    highlights: [
      '🥙 Вегетарианская кухня и фалафель (скидка 7% на еду)',
      '☕ Спешелти кофе и чай (скидка 10% на напитки)',
      '🎨 Арт-бистро у набережной Свислочи',
    ],
    discount: { value: '−10%', what: 'на напитки и 7% на еду', note: 'Покажи купон на кассе до оплаты' },
    week: [TORI_WEND, TORI_WDAY, TORI_WDAY, TORI_WDAY, TORI_WDAY, TORI_WDAY, TORI_WEND],
    hoursShort: [
      { days: 'Пн–Пт', ...TORI_WDAY, dayIndexes: [1, 2, 3, 4, 5] },
      { days: 'Сб–Вс', ...TORI_WEND, dayIndexes: [0, 6] },
    ],
  },
];

const normalizePlaceName = (name: string) =>
  name.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function partnerByQuery(query: string) {
  const q = normalizePlaceName(query);
  if (!q) return;
  return PARTNERS.find((partner) =>
    [partner.name, ...(partner.aliases ?? [])].some((name) => ` ${q} `.includes(` ${normalizePlaceName(name)} `))
  );
}

export function partnerForMeetup({ locationName, coordinates }: Pick<AppEvent, 'locationName' | 'coordinates'>) {
  if (!locationName || !coordinates?.every(Number.isFinite)) return;
  const location = normalizePlaceName(locationName);
  return PARTNERS.find((partner) => {
    const distance = calculateDistance(...coordinates, ...partner.coordinates);
    if (distance === 0 && location === normalizePlaceName(partner.address)) return true;
    // Название и близкая точка отличают заведение от соседей и филиалов.
    return distance <= 150 && [partner.name, ...(partner.aliases ?? [])].some((name) =>
      ` ${location} `.includes(` ${normalizePlaceName(name)} `)
    );
  });
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Сейчас по Минску: день недели и минуты от полуночи */
export function minskNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Minsk',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day: day < 0 ? date.getDay() : day, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** «Открыто до 20:30» / «Закрыто, откроется в 07:30» */
export function partnerOpenState(p: Partner, date = new Date()): { open: boolean; label: string } {
  const { day, minutes } = minskNow(date);
  const today = p.week[day];
  if (minutes >= toMin(today.open) && minutes < toMin(today.close)) {
    return { open: true, label: `Открыто до ${today.close}` };
  }
  if (minutes < toMin(today.open)) return { open: false, label: `Закрыто, откроется в ${today.open}` };
  const tomorrow = p.week[(day + 1) % 7];
  return { open: false, label: `Закрыто, откроется завтра в ${tomorrow.open}` };
}

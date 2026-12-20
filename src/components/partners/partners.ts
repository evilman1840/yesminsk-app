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
  plaqueY?: number;        // вертикальный центр таблички (доля высоты, по умолчанию 0.204)
  plaqueX?: number;        // горизонтальный центр таблички (доля ширины, по умолчанию 0.645)
  plaqueBox?: boolean;     // дорисовывать деревянную подложку под текстом, чтобы длинные слова всегда влезали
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
  website?: { url: string; label: string; hint?: string };
  logo: string;
  cup: string;             // 3D-картинка для метки на карте
  effect?: 'steam' | 'sparks' | 'drip'; // анимация метки: пар, искры или капающий пуровер (пар + капли в колбе)
  pinTheme?: 'emerald' | 'violet' | 'sky' | 'berry' | 'noir' | 'teal'; // контрастная тема метки (не оранжевая, чтобы не сливалась с людьми)
  discountSide?: 'left' | 'right' | 'bottom'; // где крепить бирку скидки, чтобы не закрывать детали
  highlights?: string[];   // короткий список, чем заняться (если есть)
  discount: { value: string; what: string; note: string; importantNote?: string; buttonLabel?: string };
  // По дням недели, 0 = воскресенье (как в Date.getDay)
  week: { open: string; close: string }[];
  hoursShort: PartnerHours[];
}

const BALKON_WDAY = { open: '07:30', close: '20:30' };
const BALKON_WEND = { open: '08:30', close: '21:00' };

const PARK_WDAY = { open: '10:00', close: '21:00' };
const PARK_WEND = { open: '10:00', close: '22:00' };

const REMARKA_DAY = { open: '09:00', close: '21:00' };

const EMBASSY_DAY = { open: '09:00', close: '22:00' };

const STARBALL_WDAY = { open: '11:00', close: '02:00' };
const STARBALL_WEND = { open: '11:00', close: '04:00' };

const HAPPY_WDAY = { open: '08:00', close: '21:00' };
const HAPPY_WEND = { open: '10:00', close: '21:00' };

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
    id: 'embassy',
    name: 'Coffee Embassy',
    aliases: ['Кофе Эмбасси', 'Эмбасси', 'Embassy', 'Coffee Embassy Захарова'],
    kind: 'Кофейня',
    plaqueTop: 'кофейня',
    plaqueBottom: 'Embassy',
    plaqueX: 0.74,
    plaqueY: 0.23,
    plaqueBox: true,
    shortLabel: 'КОФЕ',
    tagline: 'альтернатива • завтраки',
    sharePrompt: 'Кто на кофе и завтрак в Coffee Embassy на Захарова?',
    placeTypes: ['Кофейня', 'Кафе'],
    coordinates: [53.907880, 27.576752],
    address: 'ул. Захарова, 19',
    addressHint: 'у метро пл. Победы, вход со стороны ул. Румянцева',
    mapUrl: 'https://yandex.by/maps/-/CXD-664w',
    instagram: 'https://www.instagram.com/coffee.embassy.zaharova/',
    threads: 'https://www.threads.com/@coffee.embassy.zaharova',
    logo: '/partners/embassy-logo.jpg',
    cup: '/partners/embassy-v60.png',
    effect: 'drip',
    pinTheme: 'berry',
    discountSide: 'bottom',
    highlights: [
      '☕ Кофе (классика и альтернатива V60), чай и какао',
      '🥐 Завтраки (скидка 10% на напитки и завтраки)',
    ],
    discount: { value: '−10%', what: 'на напитки и завтраки', note: 'Покажи купон на кассе до оплаты' },
    week: [EMBASSY_DAY, EMBASSY_DAY, EMBASSY_DAY, EMBASSY_DAY, EMBASSY_DAY, EMBASSY_DAY, EMBASSY_DAY],
    hoursShort: [
      { days: 'Ежедневно', ...EMBASSY_DAY, dayIndexes: [0, 1, 2, 3, 4, 5, 6] },
    ],
  },
  {
    id: 'starball',
    name: 'Star Ball',
    aliases: ['Стар Болл', 'Старбол', 'Starball', 'Бильярд Star Ball', 'Тивали бильярд'],
    kind: 'Бильярд-бар',
    plaqueTop: 'бильярд',
    plaqueBottom: 'Star Ball',
    plaqueX: 0.73,
    plaqueY: 0.23,
    plaqueBox: true,
    shortLabel: 'БИЛЬЯРД',
    tagline: 'бильярд • бар • компания',
    sharePrompt: 'Кто сыграть в бильярд в Star Ball?',
    placeTypes: ['Антикафе', 'Кафе', 'Спорт'],
    coordinates: [53.907228, 27.483893],
    address: 'ул. Дунина-Марцинкевича, 3',
    addressHint: 'ТРЦ «Тивали», 1 этаж, у метро Спортивная',
    mapUrl: 'https://yandex.by/maps/-/CXD3eZ2o',
    instagram: 'https://www.instagram.com/billiardstarball/',
    threads: 'https://www.threads.com/@billiardstarball',
    website: { url: 'https://starball.by', label: 'Забронировать стол', hint: 'starball.by' },
    logo: '/partners/starball-logo.jpg',
    cup: '/partners/starball-icon.png',
    effect: 'sparks',
    pinTheme: 'noir',
    discountSide: 'right',
    highlights: [
      '🎱 Бильярдный клуб и бар в ТРЦ «Тивали»',
      '⚡ Скидка 50% в будние дни с 11:00 до 18:00',
    ],
    discount: {
      value: '−50%',
      what: 'в будни с 11:00 до 18:00',
      note: 'Покажи купон администратору заранее, до начала игры. После старта игры система не сможет применить скидку.',
      importantNote: 'Важно: покажи купон администратору заранее, до начала игры. После старта игры система не сможет применить скидку.',
      buttonLabel: 'Показать администратору',
    },
    week: [STARBALL_WDAY, STARBALL_WDAY, STARBALL_WDAY, STARBALL_WDAY, STARBALL_WDAY, STARBALL_WEND, STARBALL_WEND],
    hoursShort: [
      { days: 'Вс–Чт', ...STARBALL_WDAY, dayIndexes: [0, 1, 2, 3, 4] },
      { days: 'Пт–Сб', ...STARBALL_WEND, dayIndexes: [5, 6] },
    ],
  },
  {
    id: 'happy',
    name: 'Happy Coffee',
    aliases: ['Хэппи кофе', 'Хеппи кофе', 'Happy coffee', 'Happy'],
    kind: 'Кофейня',
    plaqueTop: 'кофейня',
    plaqueBottom: 'Happy Coffee',
    plaqueX: 0.72,
    plaqueY: 0.245,
    plaqueBox: true,
    shortLabel: 'КОФЕ',
    tagline: 'кофе с улыбкой',
    sharePrompt: 'Кто на кофе в Happy Coffee?',
    placeTypes: ['Кофейня', 'Кафе'],
    coordinates: [53.91455, 27.57025],
    address: 'пр. Машерова, 12',
    addressHint: 'у метро пл. Победы',
    mapUrl: 'https://yandex.by/maps/-/CXdDVIy7',
    instagram: 'https://www.instagram.com/happy.coffee.minsk/',
    threads: 'https://www.threads.com/@happy.coffee.minsk',
    logo: '/partners/happy-logo.png',
    cup: '/partners/happy-cup.png',
    effect: 'steam',
    pinTheme: 'teal',
    discountSide: 'bottom',
    highlights: [
      '☕ Классический кофе: эспрессо, американо, капучино, латте',
      '🫖 Обычный листовой чай и какао (скидка 10% на классику)',
    ],
    discount: { value: '−10%', what: 'на классические напитки', note: 'Покажи купон на кассе до оплаты' },
    week: [HAPPY_WEND, HAPPY_WDAY, HAPPY_WDAY, HAPPY_WDAY, HAPPY_WDAY, HAPPY_WDAY, HAPPY_WEND],
    hoursShort: [
      { days: 'Пн–Пт', ...HAPPY_WDAY, dayIndexes: [1, 2, 3, 4, 5] },
      { days: 'Сб–Вс', ...HAPPY_WEND, dayIndexes: [0, 6] },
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

/** «Открыто до 20:30» / «Закрыто, откроется в 07:30» (поддерживает и ночной график после полуночи) */
export function partnerOpenState(p: Partner, date = new Date()): { open: boolean; label: string } {
  const { day, minutes } = minskNow(date);
  const yesterday = p.week[(day + 6) % 7];
  if (toMin(yesterday.close) <= toMin(yesterday.open) && minutes < toMin(yesterday.close)) {
    return { open: true, label: `Открыто до ${yesterday.close}` };
  }
  const today = p.week[day];
  const overnight = toMin(today.close) <= toMin(today.open);
  if (minutes >= toMin(today.open) && (overnight || minutes < toMin(today.close))) {
    return { open: true, label: `Открыто до ${today.close}` };
  }
  if (minutes < toMin(today.open)) return { open: false, label: `Закрыто, откроется в ${today.open}` };
  const tomorrow = p.week[(day + 1) % 7];
  return { open: false, label: `Закрыто, откроется завтра в ${tomorrow.open}` };
}

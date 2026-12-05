// Друзья ГУЛЯЙ!: заведения, которые дают скидку своим.
// Пока партнёр один, данные живут здесь. Когда их станет больше, переедут на сервер.

export interface PartnerHours {
  days: string;   // «Пн–Пт»
  open: string;   // «07:30»
  close: string;  // «20:30»
}

export interface Partner {
  id: string;
  name: string;
  kind: string;            // «Кофейня»
  shortLabel: string;      // короткая подпись на маленькой метке: «КОФЕ»
  tagline: string;         // подпись рукописным шрифтом
  coordinates: [number, number]; // [lat, lng]
  address: string;
  addressHint?: string;
  mapUrl: string;
  instagram?: string;
  threads?: string;
  logo: string;
  cup: string;             // 3D-картинка для метки на карте
  discount: { value: string; what: string; note: string };
  // По дням недели, 0 = воскресенье (как в Date.getDay)
  week: { open: string; close: string }[];
  hoursShort: PartnerHours[];
}

const WEEKDAY = { open: '07:30', close: '20:30' };
const WEEKEND = { open: '08:30', close: '21:00' };

export const PARTNERS: Partner[] = [
  {
    id: 'balkon',
    name: 'Балкон',
    kind: 'Кофейня',
    shortLabel: 'КОФЕ',
    tagline: 'кофе • рассветы',
    coordinates: [53.907488, 27.438223],
    address: 'ул. Притыцкого, 144',
    addressHint: 'у метро Каменная Горка',
    mapUrl: 'https://yandex.by/maps/-/CXDMjCMa',
    instagram: 'https://www.instagram.com/coffee_balkon.kamenka/',
    threads: 'https://www.threads.com/@coffee_balkon.kamenka',
    logo: '/partners/balkon-logo.png',
    cup: '/partners/balkon-cup.png',
    discount: { value: '−10%', what: 'на кофе', note: 'Покажи купон на кассе до оплаты' },
    week: [WEEKEND, WEEKDAY, WEEKDAY, WEEKDAY, WEEKDAY, WEEKDAY, WEEKEND],
    hoursShort: [
      { days: 'Пн–Пт', ...WEEKDAY },
      { days: 'Сб–Вс', ...WEEKEND },
    ],
  },
];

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

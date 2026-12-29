import { getLanguage } from './language';
import { catalog } from './catalog';
import { cities } from './cities';

// Only match complete UI messages. Slots are copied verbatim, never translated recursively.
type Pattern = { chunks: string[]; result: string };
const patterns = new Map<string, Pattern[]>();
for (const [source, result] of Object.entries(catalog)) {
  if (!source.includes('{1}')) continue;
  const slots = source.match(/\{\d+\}/g) || [];
  if (slots.some((slot, index) => slot !== '{' + (index + 1) + '}')) continue;
  const chunks = source.split(/\{\d+\}/);
  if (chunks.join('').length < 5 || chunks.slice(1, -1).some(chunk => !chunk)) continue;
  const key = chunks[0].slice(0, 1);
  if (!patterns.has(key)) patterns.set(key, []);
  patterns.get(key)!.push({ chunks, result });
}
for (const group of patterns.values()) group.sort((a, b) => b.chunks.join('').length - a.chunks.join('').length);

function interpolate(text: string, { chunks, result }: Pattern) {
  if (!text.startsWith(chunks[0]) || !text.endsWith(chunks[chunks.length - 1])) return;
  let start = chunks[0].length;
  const slots = [''];
  for (let i = 1; i < chunks.length; i++) {
    const end = i === chunks.length - 1 ? text.length - chunks[i].length : text.indexOf(chunks[i], start);
    if (end < start) return;
    slots.push(text.slice(start, end));
    start = end + chunks[i].length;
  }
  return result.replace(/\{(\d+)\}/g, (_, n) => slots[Number(n)] ?? _);
}

export function translate(source: string): string {
  const text = source.trim();
  if (!/[а-яё]/i.test(text)) return source;
  const exact = Object.prototype.hasOwnProperty.call(catalog, text) ? catalog[text] : cities[text];
  const pad = (s: string) => source.slice(0, source.indexOf(text)) + s + source.slice(source.indexOf(text) + text.length);
  if (exact) return pad(exact);
  for (const key of [text[0], '']) {
    for (const pattern of patterns.get(key) || []) {
      const match = interpolate(text, pattern);
      if (match) return pad(match);
    }
  }
  return source;
}

export function ui<T>(message: T): T {
  return typeof message === 'string' && getLanguage() === 'be' ? translate(message) as T : message;
}
export function dateLocale() {
  return getLanguage() === 'be' ? 'be-BY' : 'ru-RU';
}

// Some Telegram WebViews fall back to English when the Belarusian locale is absent.
const supportsBe = Intl.DateTimeFormat.supportedLocalesOf('be-BY').length > 0;
const weekdays = ['нядзеля','панядзелак','аўторак','серада','чацвер','пятніца','субота'];
const months = ['студзеня','лютага','сакавіка','красавіка','мая','чэрвеня','ліпеня','жніўня','верасня','кастрычніка','лістапада','снежня'];
export function displayDate(value: Date, method: 'toLocaleDateString' | 'toLocaleTimeString' | 'toLocaleString', options?: Intl.DateTimeFormatOptions) {
  if (getLanguage() !== 'be' || supportsBe || !(value instanceof Date) || !Number.isFinite(value.getTime())) {
    return value[method](dateLocale(), options);
  }
  const opts = options || {};
  const timeZone = opts.timeZone;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year:'numeric', month:'numeric', day:'numeric' }).formatToParts(value);
  const number = (type:string) => Number(parts.find(p=>p.type===type)?.value);
  const month = number('month')-1;
  const weekday = new Date(Date.UTC(number('year'),month,number('day'))).getUTCDay();
  const digits = (n:number, style?:string) => String(n).padStart(style==='2-digit'?2:1,'0');
  if (method === 'toLocaleTimeString') return value.toLocaleTimeString('en-GB',{...opts,hour12:false});
  if (!opts.day && !opts.month && !opts.weekday && !opts.year) {
    return value[method]('en-GB',{...opts,...(method==='toLocaleString'?{hour12:false}:{})});
  }
  const day = opts.weekday === 'long' ? weekdays[weekday] : opts.weekday ? ['нд','пн','аў','ср','чц','пт','сб'][weekday] : '';
  const numeric = opts.month === 'numeric' || opts.month === '2-digit';
  const date = [opts.day && digits(number('day'),opts.day),
    opts.month && (numeric ? digits(month+1,opts.month) : opts.month==='short' ? ['студз.','лют.','сак.','крас.','мая','чэрв.','ліп.','жн.','вер.','кастр.','ліст.','снеж.'][month] : months[month]),
    opts.year && String(number('year')).slice(opts.year === '2-digit' ? -2 : 0)].filter(Boolean).join(numeric?'.':' ');
  const time = opts.hour && value.toLocaleTimeString('en-GB',{timeZone,hour:opts.hour,minute:opts.minute,hour12:false});
  return [day,date,time].filter(Boolean).join(', ');
}

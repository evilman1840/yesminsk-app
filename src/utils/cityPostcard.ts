import { cityProgress, type CardTheme } from './cityCampaign';
import { BELARUS_BOUNDS, BELARUS_CENTER, cityTaglineOf, findCityBySlug } from '../config/belarusCities';

export interface CityPostcardOptions {
  cityId?: string;
  cityName: string;
  theme?: CardTheme;
  board?: import('./ranking').BoardCard;
  ambassadorName?: string;
  count?: number;
  goal?: number;
  ignited?: boolean;
  goals?: string[];
  meetup?: {
    title: string;
    when?: string;
    location?: string;
  };
}

// Упрощённый узнаваемый контур Беларуси [lat, lng] по часовой стрелке
const BELARUS_OUTLINE: Array<[number, number]> = [
  [55.92, 27.65],
  [56.15, 28.18],
  [55.95, 29.05],
  [55.55, 30.85],
  [54.92, 31.15],
  [54.25, 31.95],
  [53.45, 32.72],
  [52.85, 31.55],
  [52.12, 31.78],
  [51.28, 30.58],
  [51.55, 29.15],
  [51.62, 27.55],
  [51.85, 25.45],
  [51.52, 23.62],
  [52.12, 23.45],
  [52.78, 23.85],
  [53.62, 23.52],
  [53.95, 24.18],
  [54.28, 25.55],
  [54.78, 26.25],
  [55.38, 26.62],
  [55.82, 26.95],
];

// Опорные точки крупных городов для живой карты
const LANDMARK_CITIES: Array<{ name: string; coords: [number, number] }> = [
  { name: 'Минск', coords: [53.9045, 27.5615] },
  { name: 'Гродно', coords: [53.6784, 23.8298] },
  { name: 'Брест', coords: [52.0976, 23.7341] },
  { name: 'Витебск', coords: [55.1904, 30.2049] },
  { name: 'Могилёв', coords: [53.9007, 30.3313] },
  { name: 'Гомель', coords: [52.4345, 30.9754] },
];

function resolveCityCoords(cityId?: string, cityName?: string): [number, number] {
  if (cityId && cityId.startsWith('geo:')) {
    const parts = cityId.slice(4).split('_');
    const lat = Number(parts[0]);
    const lng = Number(parts[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  const bySlug = findCityBySlug(cityId);
  if (bySlug) return bySlug.coords;
  if (cityName) {
    const lower = cityName.trim().toLowerCase();
    const match = LANDMARK_CITIES.find((c) => c.name.toLowerCase() === lower);
    if (match) return match.coords;
  }
  return BELARUS_CENTER;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? trimmed : `${trimmed.trim()}...`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

// Личная открытка без карты, возраста, никнейма и точного счётчика.
function drawAmbassador(ctx: CanvasRenderingContext2D, name: string) {
  const line = (text: string, y: number, font: string, color: string) => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, 540, y, 888);
  };
  line('Зажигаю дружбу', 260, '700 86px Caveat, cursive', '#D95C3C');
  ctx.save();
  ctx.translate(540, 532);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = '#D95C3C';
    ctx.beginPath();
    ctx.moveTo(0, 112);
    ctx.lineTo(126, 90);
    ctx.lineTo(204, 302);
    ctx.lineTo(122, 274);
    ctx.lineTo(76, 344);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#E2A03F';
  for (let i = 0; i < 24; i++) {
    ctx.rotate(Math.PI / 12);
    ctx.beginPath();
    ctx.arc(0, -163, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 175, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FAF7F2';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 105);
  ctx.bezierCurveTo(-234, -60, -65, -156, 0, -58);
  ctx.bezierCurveTo(65, -156, 234, -60, 0, 105);
  ctx.fillStyle = '#FAF7F2';
  ctx.fill();
  ctx.restore();
  const letters = Array.from(name.replace(/\s+/g, ' ').trim());
  const display = letters.length > 28 ? letters.slice(0, 27).join('') + '…' : letters.join('');
  line(display, 948, '700 68px Lora, Georgia, serif', '#2B231E');
  line('Амбассадор дружбы', display ? 1048 : 990, '700 76px Lora, Georgia, serif', '#D95C3C');
  line('ГУЛЯЙ! в Telegram · @gulyai.app в Threads', 1204, '600 29px "Plus Jakarta Sans", sans-serif', '#6E5F53');
  line('gulyai.app', 1254, '800 30px "Plus Jakarta Sans", sans-serif', '#D95C3C');
}

/**
 * Рисует тёплую открытку города 1080x1350 (формат 4:5 для Threads, сторис и Telegram)
 * в фирменном стиле «Тёплый зин».
 */
export function renderCityPostcardCanvas(opts: CityPostcardOptions): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cityName = (opts.cityName || 'Минск').trim() || 'Минск';
  const tagline = cityTaglineOf(cityName);
  const coords = resolveCityCoords(opts.cityId, cityName);

  // 1. Бумажный фон «Тёплый зин»
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, W, H);

  // Лёгкая тёплая точечная сетка
  ctx.fillStyle = 'rgba(138, 121, 104, 0.14)';
  for (let gx = 48; gx < W - 32; gx += 44) {
    for (let gy = 48; gy < H - 32; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Декоративные тёплые пятна по углам
  const topGlow = ctx.createRadialGradient(W - 140, 140, 20, W - 140, 140, 340);
  topGlow.addColorStop(0, 'rgba(217, 92, 60, 0.16)');
  topGlow.addColorStop(1, 'rgba(217, 92, 60, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const botGlow = ctx.createRadialGradient(160, H - 180, 20, 160, H - 180, 360);
  botGlow.addColorStop(0, 'rgba(226, 160, 63, 0.16)');
  botGlow.addColorStop(1, 'rgba(226, 160, 63, 0)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 0, W, H);

  // Внешняя рамка открытки
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 42);
  ctx.strokeStyle = '#E5DACB';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 2. Шапка: плашка ГУЛЯЙ! + подпись города ДА! <ГОРОД>
  drawRoundedRect(ctx, 92, 92, 224, 62, 31);
  ctx.fillStyle = '#D95C3C';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ГУЛЯЙ!', 92 + 112, 92 + 32);

  // Бейдж справа: 🇧🇾 Беларусь
  drawRoundedRect(ctx, W - 344, 96, 252, 54, 27);
  ctx.fillStyle = '#F3ECE1';
  ctx.fill();
  ctx.strokeStyle = '#E2D6C5';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#6D5E52';
  ctx.font = '700 24px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('18+ · Беларусь', W - 344 + 126, 96 + 28);

  if (opts.board) {
    const card = opts.board;
    ctx.fillStyle = '#2B231E';
    ctx.font = '700 72px Lora, Georgia, serif';
    ctx.fillText(card.title, 540, 275, 900);
    ctx.font = '600 31px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(card.subtitle, 540, 356, 886);
    const gap = 580 / card.lines.length;
    card.lines.forEach((line, i) => {
      const y = 425 + i * gap;
      drawRoundedRect(ctx, 94, y, 892, gap - 20, 26);
      ctx.fillStyle = i ? '#F3ECE1' : '#E2A03F';
      ctx.fill();
      ctx.fillStyle = '#2B231E';
      ctx.font = '700 52px Lora, Georgia, serif';
      ctx.fillText(line, 540, y + gap / 2 - 10, 810);
    });
    ctx.fillStyle = '#D95C3C';
    ctx.font = '700 68px Caveat, cursive';
    ctx.fillText(card.question, 540, 1080, 888);
    ctx.fillStyle = '#6E5F53';
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ГУЛЯЙ! в Telegram · @gulyai.app в Threads', 540, 1220);
    return canvas;
  }
  if (opts.ambassadorName !== undefined) {
    drawAmbassador(ctx, opts.ambassadorName);
    return canvas;
  }

  // Главный заголовок города
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#2B231E';
  let titleSize = 76;
  ctx.font = `700 ${titleSize}px "Lora", Georgia, serif`;
  while (titleSize > 46 && ctx.measureText(tagline).width > W - 184) {
    titleSize -= 4;
    ctx.font = `700 ${titleSize}px "Lora", Georgia, serif`;
  }
  ctx.fillText(tagline, 92, 248, W - 184);

  // Подзаголовок
  ctx.fillStyle = '#6E5F53';
  ctx.font = '600 30px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const subtitle = opts.meetup
    ? 'Собираю компанию на встречу'
    : 'Дружба в Беларуси начинается с тебя';
  ctx.fillText(subtitle, 92, 300);

  // 3. Карточка со стилизованной картой Беларуси и пином города
  const mapX = 92;
  const mapY = 342;
  const mapW = W - 184;
  const mapH = 490;
  drawRoundedRect(ctx, mapX, mapY, mapW, mapH, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E6DBD0';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Проекция координат внутри блока карты
  const [[minLat, minLng], [maxLat, maxLng]] = BELARUS_BOUNDS;
  const padX = 76;
  const padY = 54;
  const project = ([lat, lng]: [number, number]): [number, number] => {
    const nx = (lng - minLng) / (maxLng - minLng);
    const ny = 1 - (lat - minLat) / (maxLat - minLat);
    return [
      mapX + padX + Math.max(0, Math.min(1, nx)) * (mapW - padX * 2),
      mapY + padY + Math.max(0, Math.min(1, ny)) * (mapH - padY * 2),
    ];
  };

  // Контур Беларуси
  ctx.beginPath();
  BELARUS_OUTLINE.forEach((pt, idx) => {
    const [px, py] = project(pt);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = '#F5EDE1';
  ctx.fill();
  ctx.strokeStyle = '#D5C3AE';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Точки крупных городов (ненавязчивые)
  for (const lm of LANDMARK_CITIES) {
    const [lx, ly] = project(lm.coords);
    ctx.beginPath();
    ctx.arc(lx, ly, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#C9B5A0';
    ctx.fill();
  }

  // Светящийся пин города пользователя
  const [ux, uy] = project(coords);
  const pinGlow = ctx.createRadialGradient(ux, uy, 8, ux, uy, 74);
  pinGlow.addColorStop(0, 'rgba(217, 92, 60, 0.45)');
  pinGlow.addColorStop(1, 'rgba(217, 92, 60, 0)');
  ctx.fillStyle = pinGlow;
  ctx.beginPath();
  ctx.arc(ux, uy, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(ux, uy, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#D95C3C';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // Подпись пина (таблетка рядом с точкой)
  ctx.font = '800 28px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const pinLabel = `🔥 ${cityName}`;
  const labelW = Math.min(340, ctx.measureText(pinLabel).width + 44);
  const labelH = 54;
  let labelX = ux - labelW / 2;
  labelX = Math.max(mapX + 24, Math.min(mapX + mapW - labelW - 24, labelX));
  let labelY = uy - 84;
  if (labelY < mapY + 24) labelY = uy + 34;

  drawRoundedRect(ctx, labelX, labelY, labelW, labelH, 27);
  ctx.fillStyle = '#2B231E';
  ctx.fill();
  ctx.fillStyle = '#FAF7F2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pinLabel, labelX + labelW / 2, labelY + labelH / 2 + 1);

  // 4. Нижняя карточка: либо прогресс «Зажигаем город», либо детали встречи
  const cardX = 92;
  const cardY = 868;
  const cardW = W - 184;
  const cardH = 266;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#F4ECE1';
  ctx.fill();
  ctx.strokeStyle = '#E4D7C5';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  if (opts.meetup) {
    ctx.fillStyle = '#D95C3C';
    ctx.font = '800 24px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('ПОШЛИ ВМЕСТЕ', cardX + 40, cardY + 56);

    ctx.fillStyle = '#2B231E';
    ctx.font = '700 40px "Lora", Georgia, serif';
    const titleLines = wrapLines(ctx, opts.meetup.title, cardW - 80, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, cardX + 40, cardY + 114 + i * 50);
    });

    const meta = [opts.meetup.when, opts.meetup.location].filter(Boolean).join(' · ');
    if (meta) {
      ctx.fillStyle = '#6E5F53';
      ctx.font = '600 26px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
      const metaLines = wrapLines(ctx, meta, cardW - 80, 1);
      ctx.fillText(metaLines[0] || '', cardX + 40, cardY + 226);
    }
  } else {
    const count = opts.count || 0;
    const { next } = cityProgress(count, opts.goal || 15);
    const variants = {
      city: ['ДАВАЙ ДРУЖИТЬ', 'Кто у нас за прогулку, кофе или настолки?', 'Соберём компанию в ГУЛЯЙ!'],
      neighbors: ['ПРИВЕТ, СОСЕДИ!', 'А вдруг мы живём рядом и ещё не знакомы?', 'Кто за прогулку после работы?'],
      company: ['НУЖНА КОМПАНИЯ', 'Хочется куда-то сходить, а позвать некого?', 'Давайте вместе в выходные!'],
      progress: ['СОБИРАЕМСЯ ВМЕСТЕ', 'В ГУЛЯЙ! нас уже ' + count + '!', next ? 'Давайте соберём ' + next + '?' : 'Кто ещё с нами на кофе?']
    };
    const [label, title, note] = variants[opts.theme === 'progress' && !count ? 'city' : opts.theme || 'city'];
    ctx.fillStyle = '#D95C3C';
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, cardX + 40, cardY + 52);
    ctx.fillStyle = '#2B231E';
    ctx.font = '700 42px "Lora", Georgia, serif';
    wrapLines(ctx, title, cardW - 80, 2).forEach((line, i) =>
      ctx.fillText(line, cardX + 40, cardY + 108 + i * 50, cardW - 80));
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(note, cardX + 40, cardY + 222, cardW - 80);
  }

  // 5. Подвал
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6E5F53';
  ctx.font = '600 25px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('ГУЛЯЙ! в Telegram · @gulyai.app в Threads', W / 2, 1204);

  ctx.fillStyle = '#D95C3C';
  ctx.font = '800 30px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const knownCity = findCityBySlug(opts.cityId);
  ctx.fillText(knownCity ? `gulyai.app/${knownCity.slug}` : 'gulyai.app', W / 2, 1254);

  return canvas;
}

export function renderCityPostcardDataUrl(opts: CityPostcardOptions): string {
  try {
    return renderCityPostcardCanvas(opts).toDataURL('image/png');
  } catch {
    return '';
  }
}

export async function saveOrShareCityPostcard(
  opts: CityPostcardOptions
): Promise<'shared' | 'downloaded' | 'failed'> {
  try {
    const canvas = renderCityPostcardCanvas(opts);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return 'failed';

    const safeSlug = (opts.cityId || 'belarus').replace(/[^a-z0-9_-]/gi, '_');
    const filename = `gulyai_${safeSlug}.png`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
      const file = new File([blob], filename, { type: 'image/png' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        try {
          await navigator.share({
            files: [file],
            title: `ГУЛЯЙ! ${opts.cityName}`,
          });
          return 'shared';
        } catch (err: any) {
          // Если пользователь закрыл системный диалог share — не скачиваем принудительно
          if (err?.name === 'AbortError') return 'shared';
        }
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

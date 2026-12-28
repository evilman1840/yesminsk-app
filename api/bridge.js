/**
 * «Умный мостик» для домена gulyai.app (Vercel Serverless Function).
 * Отдаёт красивое OG-превью в стиле «Тёплый зин» для Threads / Telegram / Instagram,
 * поддерживает короткие ссылки всех городов Беларуси (gulyai.app/grodno, gulyai.app/brest и т.д.),
 * инвайты (gulyai.app/i/12345_grodno) и мгновенно открывает ГУЛЯЙ! в Telegram.
 */

import { randomUUID } from "crypto";

const BOT_USERNAME = "yesminsk_app_bot";
const APP_SHORT_NAME = "start";
const BOT_UA_RE = /bot|crawler|spider|slurp|facebookexternalhit|facebookcatalog|Facebot|Meta-External|meta-externalfetcher|TelegramBot|Twitterbot|WhatsApp|Slackbot|Discordbot|vkShare|Viber|Snapchat|Pinterest|LinkedInBot|Applebot|bingbot|Googlebot|YandexBot|DuckDuckBot|Baiduspider|Bytespider|PetalBot|Semrush|Ahrefs|MJ12bot|ClaudeBot|GPTBot|OAI-SearchBot|ChatGPT|HeadlessChrome|Headless|Playwright|Puppeteer|Selenium|PhantomJS|Lighthouse|curl|wget|python|Go-http-client|axios|node-fetch|undici|okhttp|libwww|Scrapy|Vercel|Uptime|Pingdom|StatusCake|Checkly|Zabbix|Postman|Insomnia|LinkPreview|Embedly|SkypeUriPreview|redditbot|ia_archiver/i;
const TECH_PATH_RE = /(^|\/)(favicon\.ico|robots\.txt|sitemap\.xml|manifest\.json|ads\.txt|security\.txt|humans\.txt|apple-touch-icon[^/]*|browserconfig\.xml|\.well-known(\/|$)|wp-admin(\/|$)|wp-login|wp-content(\/|$)|wp-includes(\/|$)|xmlrpc\.php|\.env|\.git)|\.[a-z0-9]{2,5}$/i;

const CITIES = [{"s":"minsk","n":"Минск","i":"в Минске","a":["мінск","minsk"]},{"s":"gomel","n":"Гомель","i":"в Гомеле","a":["гомель","homel","gomel"]},{"s":"grodno","n":"Гродно","i":"в Гродно","a":["гародня","гродна","hrodna","grodno"]},{"s":"brest","n":"Брест","i":"в Бресте","a":["брэст","берасце","brest"]},{"s":"vitebsk","n":"Витебск","i":"в Витебске","a":["віцебск","vitebsk"]},{"s":"mogilev","n":"Могилёв","i":"в Могилёве","a":["магілёў","могилев","mogilev"]},{"s":"bobruisk","n":"Бобруйск","i":"в Бобруйске","a":["бабруйск"]},{"s":"baranovichi","n":"Барановичи","i":"в Барановичах","a":["баранавічы"]},{"s":"borisov","n":"Борисов","i":"в Борисове","a":["барысаў"]},{"s":"pinsk","n":"Пинск","i":"в Пинске","a":["пінск"]},{"s":"orsha","n":"Орша","i":"в Орше","a":["ворша"]},{"s":"mozyr","n":"Мозырь","i":"в Мозыре","a":["мазыр"]},{"s":"soligorsk","n":"Солигорск","i":"в Солигорске","a":["салігорск"]},{"s":"lida","n":"Лида","i":"в Лиде","a":["ліда"]},{"s":"novopolotsk","n":"Новополоцк","i":"в Новополоцке","a":["наваполацк"]},{"s":"molodechno","n":"Молодечно","i":"в Молодечно","a":["маладзечна"]},{"s":"polotsk","n":"Полоцк","i":"в Полоцке","a":["полацк"]},{"s":"zhlobin","n":"Жлобин","i":"в Жлобине","a":["жлобін"]},{"s":"svetlogorsk","n":"Светлогорск","i":"в Светлогорске","a":["светлагорск"]},{"s":"rechitsa","n":"Речица","i":"в Речице","a":["рэчыца"]},{"s":"zhodino","n":"Жодино","i":"в Жодино","a":["жодзіна"]},{"s":"slutsk","n":"Слуцк","i":"в Слуцке","a":["слуцк"]},{"s":"kobrin","n":"Кобрин","i":"в Кобрине","a":["кобрын"]},{"s":"dzerzhinsk","n":"Дзержинск","a":["дзяржынск","койданава"]},{"s":"vileika","n":"Вилейка","a":["вілейка"]},{"s":"smolevichi","n":"Смолевичи","a":["смалявічы"]},{"s":"marina_gorka","n":"Марьина Горка","a":["мар’іна горка"]},{"s":"stolbtsy","n":"Столбцы","a":["стаўбцы"]},{"s":"nesvizh","n":"Несвиж","i":"в Несвиже","a":["нясвіж"]},{"s":"zaslavl","n":"Заславль","a":["заслаўе"]},{"s":"fanipol","n":"Фаниполь","a":["фаніпаль"]},{"s":"logoisk","n":"Логойск","a":["лагойск"]},{"s":"berezino","n":"Березино","a":["беразано","беразіно"]},{"s":"kleck","n":"Клецк","a":["клецк"]},{"s":"kopyl","n":"Копыль","a":["капыль"]},{"s":"krupki","n":"Крупки","a":["крупкі"]},{"s":"lyuban","n":"Любань","a":["любань"]},{"s":"myadel","n":"Мядель","a":["мядзел"]},{"s":"naroch","n":"Нарочь","i":"на Нарочи","a":["нарач"]},{"s":"starye_dorogi","n":"Старые Дороги","a":["старыя дарогі"]},{"s":"uzda","n":"Узда","a":["узда"]},{"s":"cherven","n":"Червень","a":["чэрвень"]},{"s":"volozhin","n":"Воложин","a":["валожын"]},{"s":"borovlyany","n":"Боровляны","a":["бараўляны"]},{"s":"kolodishchi","n":"Колодищи","a":["калодзішчы"]},{"s":"machulishchi","n":"Мачулищи","a":["мачулішчы"]},{"s":"rudensk","n":"Руденск","a":["рудзенск"]},{"s":"ivenets","n":"Ивенец","a":["івянец"]},{"s":"bereza","n":"Берёза","a":["бяроза","береза"]},{"s":"luninets","n":"Лунинец","a":["лунінец"]},{"s":"ivatsevichi","n":"Ивацевичи","a":["івацэвічы"]},{"s":"pruzhany","n":"Пружаны","a":["пружаны"]},{"s":"ivanovo","n":"Иваново","a":["іванава","янов"]},{"s":"drogichin","n":"Дрогичин","a":["драгічын"]},{"s":"gantsevichi","n":"Ганцевичи","a":["ганцавічы"]},{"s":"zhabinka","n":"Жабинка","a":["жабінка"]},{"s":"stolin","n":"Столин","a":["столін"]},{"s":"mikachevichi","n":"Микашевичи","a":["мікашэвічы"]},{"s":"beloozersk","n":"Белоозёрск","a":["белаазёрск","белоозерск"]},{"s":"malorita","n":"Малорита","a":["маларыта"]},{"s":"lyakhovichi","n":"Ляховичи","a":["ляхавічы"]},{"s":"kamenets","n":"Каменец","a":["камянец"]},{"s":"david_gorodok","n":"Давид-Городок","a":["давыд-гарадок"]},{"s":"vysokoe","n":"Высокое","a":["высокае"]},{"s":"telekhany","n":"Телеханы","a":["целяханы"]},{"s":"ruzhany","n":"Ружаны","a":["ружаны"]},{"s":"slonim","n":"Слоним","a":["слонім"]},{"s":"volkovysk","n":"Волковыск","a":["ваўкавыск"]},{"s":"smorgon","n":"Сморгонь","a":["смаргонь"]},{"s":"novogrudok","n":"Новогрудок","a":["навагрудак"]},{"s":"oshmyany","n":"Ошмяны","a":["ашмяны"]},{"s":"shchuchin","n":"Щучин","a":["шчучын"]},{"s":"mosty","n":"Мосты","a":["масты"]},{"s":"ostrovets","n":"Островец","a":["астравец"]},{"s":"skidel","n":"Скидель","a":["скідзель"]},{"s":"berezovka","n":"Берёзовка","a":["бярозаўка","березовка"]},{"s":"ivye","n":"Ивье","a":["іўе"]},{"s":"dyatlovo","n":"Дятлово","a":["дзятлава"]},{"s":"svisloch","n":"Свислочь","a":["свіслач"]},{"s":"korelichi","n":"Кореличи","a":["карэлічы"]},{"s":"voronovo","n":"Вороново","a":["воранава"]},{"s":"zelva","n":"Зельва","a":["зэльва"]},{"s":"mir","n":"Мир","a":["мір"]},{"s":"kalinkovichi","n":"Калинковичи","a":["калінкавічы"]},{"s":"rogachev","n":"Рогачёв","a":["рагачоў","рогачев"]},{"s":"dobrush","n":"Добруш","a":["добруш"]},{"s":"zhitkovichi","n":"Житковичи","a":["жыткавічы"]},{"s":"khoiniki","n":"Хойники","a":["хойнікі"]},{"s":"petrikov","n":"Петриков","a":["петрыкаў"]},{"s":"elsk","n":"Ельск","a":["ельск"]},{"s":"buda_koshelevo","n":"Буда-Кошелёво","a":["буда-кашалёва","буда-кошелево"]},{"s":"narovlya","n":"Наровля","a":["нароўля"]},{"s":"vetka","n":"Ветка","a":["ветка"]},{"s":"chechersk","n":"Чечерск","a":["чачэрск"]},{"s":"vasilevichi","n":"Василевичи","a":["васілевічы"]},{"s":"turov","n":"Туров","a":["тураў"]},{"s":"lelchitsy","n":"Лельчицы","a":["лельчыцы"]},{"s":"oktyabrskiy","n":"Октябрьский","a":["акцябрскі"]},{"s":"korma","n":"Корма","a":["карма"]},{"s":"loev","n":"Лоев","a":["лоеў"]},{"s":"bragin","n":"Брагин","a":["брагін"]},{"s":"postavy","n":"Поставы","a":["паставы"]},{"s":"glubokoe","n":"Глубокое","i":"в Глубоком","a":["глыбокае"]},{"s":"lepel","n":"Лепель","a":["лепель"]},{"s":"novolukoml","n":"Новолукомль","a":["навалукомль"]},{"s":"gorodok","n":"Городок","a":["гарадок"]},{"s":"baran","n":"Барань","a":["барань"]},{"s":"tolochin","n":"Толочин","a":["талачын"]},{"s":"braslav","n":"Браслав","a":["браслаў"]},{"s":"chashniki","n":"Чашники","a":["чашнікі"]},{"s":"miory","n":"Миоры","a":["міёры"]},{"s":"dubrovno","n":"Дубровно","a":["дуброўна"]},{"s":"senno","n":"Сенно","a":["сянно"]},{"s":"verkhnedvinsk","n":"Верхнедвинск","a":["верхнядзвінск"]},{"s":"dokshitsy","n":"Докшицы","a":["докшыцы"]},{"s":"ushachi","n":"Ушачи","a":["ушачы"]},{"s":"sharkovshchina","n":"Шарковщина","a":["шаркаўшчына"]},{"s":"shumilino","n":"Шумилино","a":["шуміліна"]},{"s":"beshenkovichi","n":"Бешенковичи","a":["бешанковічы"]},{"s":"liozno","n":"Лиозно","a":["лёзна"]},{"s":"rossony","n":"Россоны","a":["расоны"]},{"s":"osipovichi","n":"Осиповичи","a":["асіповічы"]},{"s":"gorki","n":"Горки","a":["горкі"]},{"s":"krichev","n":"Кричев","a":["крычаў"]},{"s":"bykhov","n":"Быхов","a":["быхаў"]},{"s":"kostyukovichi","n":"Костюковичи","a":["касцюковічы"]},{"s":"klimovichi","n":"Климовичи","a":["клімавічы"]},{"s":"shklov","n":"Шклов","a":["шклоў"]},{"s":"mstislavl","n":"Мстиславль","a":["мсціслаў"]},{"s":"chausy","n":"Чаусы","a":["чавусы"]},{"s":"cherikov","n":"Чериков","a":["чэрыкаў"]},{"s":"slavgorod","n":"Славгород","a":["слаўгарад"]},{"s":"kirovsk","n":"Кировск","a":["кіраўск"]},{"s":"klichev","n":"Кличев","a":["клічаў"]},{"s":"belynichi","n":"Белыничи","a":["бялынічы"]},{"s":"krugloe","n":"Круглое","a":["круглае"]},{"s":"krasnopolye","n":"Краснополье","a":["краснаполле"]},{"s":"dribin","n":"Дрибин","a":["дрыбін"]},{"s":"khotimsk","n":"Хотимск","a":["хацімск"]},{"s":"glusk","n":"Глуск","a":["глуск"]}];

const norm = (s) =>
  String(s || "")
    .trim()
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/-/g, "_");

const BY_SLUG = new Map();
const BY_ALIAS = new Map();
for (const c of CITIES) {
  BY_SLUG.set(c.s, c);
  BY_ALIAS.set(norm(c.n), c);
  if (Array.isArray(c.a)) {
    for (const alias of c.a) BY_ALIAS.set(norm(alias), c);
  }
}

function findCity(raw) {
  if (!raw) return null;
  let q = norm(raw);
  if (q.startsWith("city_")) q = q.slice(5);
  return BY_SLUG.get(q) || BY_ALIAS.get(q) || null;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeStartApp(param) {
  const clean = String(param || "").trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(clean) ? clean : "";
}

export function resolveBridgeTarget(rawPath, query = {}) {
  const segments = String(rawPath || "")
    .split("?")[0]
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean)
    .map((seg) => {
      try {
        return decodeURIComponent(seg);
      } catch {
        return seg;
      }
    });

  let startApp = sanitizeStartApp(query.startapp || "");
  let city = query.city ? findCity(query.city) : null;

  const first = segments[0] || "";
  const second = segments[1] || "";

  if (first && first.toLowerCase() !== "go" && first.toLowerCase() !== "api") {
    const low = first.toLowerCase();
    if ((low === "i" || low === "inv") && second) {
      const m = second.match(/^(\d+)(?:_([a-z0-9_-]+))?$/i);
      if (m) {
        const found = m[2] ? findCity(m[2]) : null;
        if (found) city = found;
        const slugPart = found ? `_${found.s}` : m[2] ? `_${norm(m[2])}` : "";
        startApp = sanitizeStartApp(`inv_${m[1]}${slugPart}`);
      }
    } else if ((low === "e" || low === "event") && second) {
      startApp = sanitizeStartApp(`event_${second}`);
    } else if ((low === "c" || low === "claim") && second) {
      startApp = sanitizeStartApp(`claim_${second}`);
    } else if (low === "create" || low === "new") {
      const matchedCity = second ? findCity(second) : null;
      if (matchedCity) {
        city = matchedCity;
        startApp = sanitizeStartApp(`create_city_${matchedCity.s}`);
      } else {
        startApp = "create";
      }
    } else if (low === "poll" || low === "note") {
      startApp = "poll";
    } else if (low === "s" && second) {
      startApp = sanitizeStartApp(second);
    } else if (low.startsWith("inv_")) {
      const rest = first.slice(4);
      const m = rest.match(/^(\d+)(?:_([a-z0-9_-]+))?$/i);
      if (m) {
        const found = m[2] ? findCity(m[2]) : null;
        if (found) city = found;
        const slugPart = found ? `_${found.s}` : m[2] ? `_${norm(m[2])}` : "";
        startApp = sanitizeStartApp(`inv_${m[1]}${slugPart}`);
      }
    } else if (low.startsWith("event_") || low.startsWith("partner_") || low.startsWith("serial") || low.startsWith("draw") || low.startsWith("game_") || low.startsWith("sea_") || low.startsWith("sg_") || low.startsWith("create_")) {
      startApp = sanitizeStartApp(first);
    } else {
      const matchedCity = findCity(first);
      if (matchedCity) {
        city = matchedCity;
        const secLow = second.toLowerCase();
        if (secLow === "create" || secLow === "new") {
          startApp = sanitizeStartApp(`create_city_${matchedCity.s}`);
        } else if (!startApp) {
          startApp = sanitizeStartApp(`city_${matchedCity.s}`);
        }
      }
    }
  }

  if (!city && startApp.startsWith("city_")) {
    city = findCity(startApp.slice(5));
  } else if (!city && startApp.startsWith("create_city_")) {
    city = findCity(startApp.slice(12));
  } else if (!city && startApp.startsWith("inv_")) {
    const m = startApp.slice(4).match(/^(\d+)_([a-z0-9_]+)$/i);
    if (m && m[2]) city = findCity(m[2]);
  }

  if (city && !startApp) {
    startApp = sanitizeStartApp(`city_${city.s}`);
  }

  const firstLow = first.toLowerCase();
  const postParam = String(query.post || query.utm_content || "").trim().toLowerCase();
  const isKindNote = postParam === "kind_note_2026" || firstLow === "note";
  const isPoll =
    isKindNote ||
    firstLow === "poll" ||
    String(query.poll || "").trim() === "1" ||
    String(query.open || "").trim().toLowerCase() === "poll" ||
    startApp === "poll" ||
    startApp.endsWith("__poll");

  if (isPoll && startApp !== "poll" && !startApp.endsWith("__poll")) {
    startApp = startApp ? (sanitizeStartApp(`${startApp}__poll`) || startApp) : "poll";
  }

  const tmeUrl = startApp
    ? `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}?startapp=${encodeURIComponent(startApp)}`
    : `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}`;

  const tgDeepUrl = startApp
    ? `tg://resolve?domain=${BOT_USERNAME}&appname=${APP_SHORT_NAME}&startapp=${encodeURIComponent(startApp)}`
    : `tg://resolve?domain=${BOT_USERNAME}&appname=${APP_SHORT_NAME}`;

  const isCreate = startApp === "create" || startApp.startsWith("create_");
  const isEvent = startApp.startsWith("event_") || startApp.startsWith("claim_");
  const isGame = startApp.startsWith("game_") || startApp.startsWith("sea_") || startApp.startsWith("draw");

  const badge = isKindNote
    ? "ПОЧТА ДОБРА · 31 ДЕКАБРЯ"
    : isPoll
      ? "ОПРОС В ГУЛЯЙ!"
      : city
        ? `ДА! ${city.n.toUpperCase()}`
        : isCreate || isEvent
          ? "СХОДКА В ГУЛЯЙ!"
          : isGame
            ? "ИГРА В ГУЛЯЙ!"
            : "ДА! БЕЛАРУСЬ";
  const heading = isKindNote
    ? "Оставь добрую записку к 31 декабря 💌"
    : isPoll
      ? "Опрос в ГУЛЯЙ!"
      : isCreate
        ? city
          ? city.i
            ? `Создать сходку ${city.i}`
            : `Создать сходку · ${city.n}`
          : "Создать сходку в ГУЛЯЙ!"
        : city
          ? city.i
            ? `ГУЛЯЙ! ${city.i}`
            : `ГУЛЯЙ! · ${city.n}`
          : isEvent
            ? "Тебя зовут на сходку!"
            : isGame
              ? "Тебя зовут сыграть!"
              : "ГУЛЯЙ! Беларусь";

  const ogTitle = isKindNote
    ? "Оставь добрую записку к 31 декабря · ГУЛЯЙ! 💌"
    : isPoll
      ? "Опрос в ГУЛЯЙ! Беларусь 🇧🇾"
      : isCreate
        ? `${heading} · ГУЛЯЙ! 🇧🇾`
        : city
          ? `${heading} · Друзья и живые сходки 🇧🇾`
          : isEvent
            ? "Тебя зовут на сходку · ГУЛЯЙ! 🇧🇾"
            : isGame
              ? "Тебя зовут сыграть · ГУЛЯЙ! 🇧🇾"
              : "ГУЛЯЙ! Беларусь · Друзья и живые сходки 🇧🇾";

  const subtitle = isKindNote
    ? "Выбери тёплые слова или напиши своё короткое пожелание незнакомому человеку, а 31 декабря бот случайно раздаст все письма живым людям (и тебе тоже придёт!)."
    : isPoll
      ? "Открой опрос прямо в Telegram и посмотри, что выбирают люди рядом."
      : isCreate
        ? "Опубликуй встречу, практику или прогулку на карте города. Люди рядом увидят карточку и смогут записаться в один клик!"
        : isEvent
          ? "Открой карточку встречи в Telegram, посмотри подробности и присоединяйся. Новичкам тут рады!"
          : isGame
            ? "Заходи в партию прямо в Telegram без установки и лишних регистраций."
            : city
              ? "Найти друзей, живые сходки и компанию на кофе, прогулку или игры рядом. Новичкам тут рады!"
              : "Живые сходки, кнопка «Хочу сходить», анкеты людей рядом по вайбу и игры в каждом городе Беларуси.";

  const shortDisplayPath = isKindNote
    ? "gulyai.app/note"
    : isPoll
      ? "gulyai.app/poll"
      : isCreate
        ? city
          ? `gulyai.app/${city.s}/create`
          : "gulyai.app/create"
        : city
          ? `gulyai.app/${city.s}`
          : startApp.startsWith("event_")
            ? `gulyai.app/e/${startApp.slice(6)}`
            : startApp.startsWith("claim_")
              ? `gulyai.app/c/${startApp.slice(6)}`
              : startApp
                ? `gulyai.app/s/${startApp}`
                : "gulyai.app";
  const canonicalUrl = `https://${shortDisplayPath}`;

  return {
    city,
    startApp,
    isKindNote,
    isPoll,
    tmeUrl,
    tgDeepUrl,
    badge,
    heading,
    ogTitle,
    subtitle,
    shortDisplayPath,
    canonicalUrl
  };
}

export function renderBridgeHtml(target, origin = "https://gulyai.app", disableAutoJump = false) {
  const ogImage = target.isKindNote ? `${origin}/kind-note-2026.jpg` : `${origin}/gulyai-og.png`;
  const ogWidth = target.isKindNote ? "960" : "1200";
  const ogHeight = target.isKindNote ? "720" : "630";
  const heroArt = target.isKindNote
    ? `<div class="art-wrap" style="padding:0"><img src="/kind-note-2026.jpg" alt="Почта добра ГУЛЯЙ! · ТЕБЕ.." style="max-width:none;width:100%;aspect-ratio:4/3;object-fit:cover" /></div>`
    : `<div class="art-wrap"><img src="/meetup-trails.png" alt="ГУЛЯЙ! Беларусь" width="620" height="214" /></div>`;
  const ctaText = target.isKindNote
    ? "Оставить записку в Telegram"
    : target.isPoll
      ? "Открыть опрос в Telegram"
      : "Открыть ГУЛЯЙ! в Telegram";
  const autoJumpJson = JSON.stringify(!disableAutoJump);
  const tgDeepJson = JSON.stringify(target.tgDeepUrl);
  const tmeJson = JSON.stringify(target.tmeUrl);
  const copyUrlJson = JSON.stringify(target.canonicalUrl);

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${escapeHtml(target.ogTitle)}</title>
  <meta name="description" content="${escapeHtml(target.subtitle)}" />
  <link rel="canonical" href="${escapeHtml(target.canonicalUrl)}" />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="ГУЛЯЙ!" />
  <meta property="og:url" content="${escapeHtml(target.canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(target.ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(target.subtitle)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:width" content="${ogWidth}" />
  <meta property="og:image:height" content="${ogHeight}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(target.ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(target.subtitle)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />

  <link rel="stylesheet" href="/fonts/local.css" />

  <style>
    :root {
      color-scheme: light dark;
      --paper: #FAF7F2;
      --card: #FFFDF9;
      --surface: #F4EFEA;
      --border: #E8DFD5;
      --ink: #2B2623;
      --muted: #6B635C;
      --terracotta: #D95C3C;
      --terracotta-hover: #C64F30;
      --mustard-ink: #9A6412;
      --sage: #5B7B68;
      --shadow: 0 12px 32px -8px rgba(43, 38, 35, 0.14), 0 2px 8px -2px rgba(43, 38, 35, 0.06);
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --paper: #1C1917;
        --card: #2E2A26;
        --surface: #26221F;
        --border: #423C36;
        --ink: #F3EEE8;
        --muted: #B2A9A0;
        --terracotta: #E8714F;
        --terracotta-hover: #F08262;
        --mustard-ink: #E8B05A;
        --sage: #7FA88F;
        --shadow: 0 14px 34px -8px rgba(0, 0, 0, 0.45);
      }
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: var(--paper);
      color: var(--ink);
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
    }
    body {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      min-height: 100dvh;
      padding: calc(18px + env(safe-area-inset-top, 0px)) 16px calc(22px + env(safe-area-inset-bottom, 0px));
    }
    .shell {
      width: 100%;
      max-width: 392px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .card {
      background: var(--card);
      border: 1.5px solid var(--border);
      border-radius: 26px;
      padding: 22px 20px 20px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .city-badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 13px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-family: "Caveat", cursive;
      font-size: 21px;
      font-weight: 700;
      line-height: 1.1;
      color: var(--terracotta);
      letter-spacing: 0.02em;
    }
    .age-pill {
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
    }
    .art-wrap {
      background: #FAF7F2;
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 10px 12px 6px;
      text-align: center;
      overflow: hidden;
    }
    .art-wrap img {
      width: 100%;
      max-width: 310px;
      height: auto;
      display: block;
      margin: 0 auto;
    }
    h1 {
      margin: 2px 0 0;
      font-family: "Lora", Georgia, serif;
      font-size: 27px;
      line-height: 1.2;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .subtitle {
      margin: 0;
      font-size: 15.5px;
      line-height: 1.45;
      color: var(--muted);
    }
    .features {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
    }
    .chip {
      font-size: 13px;
      font-weight: 600;
      padding: 6px 11px;
      border-radius: 12px;
      background: var(--surface);
      color: var(--ink);
    }
    .status-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 13px;
      border-radius: 14px;
      background: var(--surface);
      font-size: 13.5px;
      line-height: 1.35;
      color: var(--muted);
    }
    .pulse-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
      background: var(--sage);
      animation: pulse 1.4s ease-in-out infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 0.4; transform: scale(0.9); }
      50% { opacity: 1; transform: scale(1.15); }
    }
    .cta {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      min-height: 54px;
      padding: 14px 18px;
      border-radius: 18px;
      background: var(--terracotta);
      color: #FFFDF9;
      text-decoration: none;
      font-size: 16.5px;
      font-weight: 700;
      text-align: center;
      box-shadow: 0 8px 20px -4px rgba(217, 92, 60, 0.38);
      transition: transform 0.14s ease, background-color 0.14s ease;
      cursor: pointer;
      border: none;
    }
    .cta:hover { background: var(--terracotta-hover); }
    .cta:active { transform: scale(0.98); }
    .footer-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 6px;
      gap: 10px;
    }
    .domain-label {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--mustard-ink);
    }
    .copy-btn {
      min-height: 44px;
      padding: 8px 12px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--ink);
      font-family: inherit;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.14s ease;
    }
    .copy-btn:active { transform: scale(0.98); }
    .legal-footer {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 6px;
      padding: 2px 6px 0;
      font-size: 12.5px;
      line-height: 1.4;
      color: var(--muted);
      text-align: center;
    }
    .legal-footer a {
      display: inline-flex;
      align-items: center;
      min-height: 36px;
      padding: 4px 2px;
      color: var(--muted);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .legal-footer a:hover { color: var(--ink); }
    .toast {
      position: fixed;
      left: 50%;
      bottom: calc(20px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) translateY(16px);
      background: var(--ink);
      color: var(--paper);
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 600;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .toast.show {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  </style>
</head>
<body>
  <main class="shell">
    <section class="card">
      <div class="top-row">
        <span class="city-badge">${escapeHtml(target.badge)}</span>
        <span class="age-pill">18+ · Свои люди</span>
      </div>

      ${heroArt}

      <div>
        <h1>${escapeHtml(target.heading)}</h1>
      </div>

      <p class="subtitle">${escapeHtml(target.subtitle)}</p>

      <div class="features">
        <span class="chip">☕ Живые сходки</span>
        <span class="chip">👋 Анкеты по вайбу</span>
        <span class="chip">🎲 Игры и свой чат</span>
      </div>

      <div class="status-bar" id="status-box">
        <span class="pulse-dot"></span>
        <span id="status-text">Открываем приложение в Telegram...</span>
      </div>

      <a class="cta" id="open-btn" href="${escapeHtml(target.tmeUrl)}" target="_top" rel="noopener noreferrer">
        <span>${escapeHtml(ctaText)}</span>
      </a>
    </section>

    <div class="footer-actions">
      <span class="domain-label">${escapeHtml(target.shortDisplayPath)}</span>
      <button type="button" class="copy-btn" id="copy-btn">Скопировать ссылку</button>
    </div>

    <footer class="legal-footer">
      <span>Без рекламных cookies</span>
      <span aria-hidden="true">·</span>
      <a href="/privacy">Политика конфиденциальности</a>
    </footer>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite">Ссылка скопирована!</div>

  <script>
    (function () {
      var autoJump = ${autoJumpJson};
      var tmeUrl = ${tmeJson};
      var copyUrl = ${copyUrlJson};
      var statusEl = document.getElementById("status-text");
      var copyBtn = document.getElementById("copy-btn");
      var toast = document.getElementById("toast");

      var ua = navigator.userAgent || "";
      var isBot = /bot|crawler|spider|facebookexternalhit|Facebot|TelegramBot|Twitterbot|WhatsApp|Slackbot|Discordbot|vkShare/i.test(ua);

      if (autoJump && !isBot) {
        setTimeout(function () {
          window.location.replace(tmeUrl);
        }, 220);
        setTimeout(function () {
          if (statusEl && document.visibilityState === "visible") {
            statusEl.textContent = "Если Telegram не открылся сам, нажми кнопку ниже 👇";
          }
        }, 1250);
      } else if (statusEl) {
        statusEl.textContent = "Работает внутри Telegram без установки и рекламы";
      }

      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(copyUrl).then(showToast).catch(fallbackCopy);
          } else {
            fallbackCopy();
          }
        });
      }

      function fallbackCopy() {
        var ta = document.createElement("textarea");
        ta.value = copyUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); showToast(); } catch (err) {}
        document.body.removeChild(ta);
      }

      function showToast() {
        if (!toast) return;
        toast.classList.add("show");
        setTimeout(function () { toast.classList.remove("show"); }, 1800);
      }
    })();
  </script>
</body>
</html>`;
}

export function renderPrivacyHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>Политика конфиденциальности и cookies · ГУЛЯЙ!</title>
  <meta name="description" content="Конфиденциальность и статистика переходов на сайте gulyai.app и в приложении ГУЛЯЙ!" />
  <link rel="stylesheet" href="/fonts/local.css" />
  <style>
    :root {
      color-scheme: light dark;
      --paper: #FAF7F2;
      --card: #FFFDF9;
      --surface: #F4EFEA;
      --border: #E8DFD5;
      --ink: #2B2623;
      --muted: #6B635C;
      --terracotta: #D95C3C;
      --terracotta-hover: #C64F30;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --paper: #1C1917;
        --card: #2E2A26;
        --surface: #26221F;
        --border: #423C36;
        --ink: #F3EEE8;
        --muted: #B2A9A0;
        --terracotta: #E8714F;
        --terracotta-hover: #F08262;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      padding: calc(18px + env(safe-area-inset-top, 0px)) 16px calc(32px + env(safe-area-inset-bottom, 0px));
    }
    .wrap {
      max-width: 640px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .back {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      width: fit-content;
      padding: 8px 14px;
      border-radius: 14px;
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--ink);
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
    }
    .doc {
      background: var(--card);
      border: 1.5px solid var(--border);
      border-radius: 24px;
      padding: 22px 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .badge {
      display: inline-block;
      width: fit-content;
      padding: 3px 12px;
      border-radius: 999px;
      background: var(--surface);
      font-family: "Caveat", cursive;
      font-size: 20px;
      font-weight: 700;
      color: var(--terracotta);
    }
    h1 {
      margin: 0;
      font-family: "Lora", Georgia, serif;
      font-size: 24px;
      line-height: 1.25;
    }
    h2 {
      margin: 4px 0 6px;
      font-family: "Lora", Georgia, serif;
      font-size: 18px;
      line-height: 1.3;
    }
    p {
      margin: 0 0 8px;
      font-size: 15px;
      line-height: 1.55;
      color: var(--muted);
    }
    p:last-child { margin-bottom: 0; }
    strong { color: var(--ink); }
    .highlight {
      background: var(--surface);
      border-radius: 16px;
      padding: 14px 16px;
      border: 1px solid var(--border);
    }
    .cta {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 50px;
      padding: 12px 18px;
      border-radius: 16px;
      background: var(--terracotta);
      color: #FFFDF9;
      text-decoration: none;
      font-weight: 700;
      font-size: 15.5px;
    }
    .cta:hover { background: var(--terracotta-hover); }
  </style>
</head>
<body>
  <main class="wrap">
    <a class="back" href="/go">← Назад к ГУЛЯЙ!</a>
    <article class="doc">
      <span class="badge">ГУЛЯЙ! · Документы</span>
      <h1>Политика конфиденциальности и cookies</h1>
      <p>Редакция от 28 декабря 2026 г. Оператор: <strong>Позднев Михаил</strong>, физическое лицо. Telegram <strong>@evilman1840</strong>.</p>
      <section class="highlight">
        <h2>1. Сайт и cookies</h2>
        <p>Сайт gulyai.app открывает нужный раздел ГУЛЯЙ!. Для выдачи страницы Vercel получает сетевой запрос, включая IP, адрес страницы, параметры приглашения, сведения о браузере и источник перехода. В приглашении может быть номер участника Telegram.</p>
        <p>Код страницы перехода не устанавливает рекламные cookies. Шрифты загружаются с нашего сайта. После перехода в Telegram действуют также условия Telegram.</p>
      </section>
      <section>
        <h2>2. Статистика переходов</h2>
        <p>Чтобы сравнивать источники посещений, до регистрации можем передать в PostHog EU время, случайный номер посещения, город ссылки, тип устройства, группу источника и вид перехода. Не отправляем в этом событии исходную ссылку, коды приглашения и произвольные рекламные метки. Определение географии по IP в событии отключено.</p>
        <p>PostHog EU хранит данные в Германии. Срок зависит от настроек проекта. Vercel использует распределённую инфраструктуру. Обработка возможна за пределами Беларуси, где условия защиты и удаления могут отличаться.</p>
      </section>
      <section>
        <h2>3. Приложение в Telegram</h2>
        <p>В чате с ГУЛЯЙ! обращения читает автор и помощники с доступом к выбранным темам. Жалобы и обжалования видит автор. История удаляется через 30 дней после закрытия или при удалении аккаунта. Журнал действий команды хранится до 180 дней. Новости в чате включаются отдельно.</p>
        <p>В приложении обрабатываются сведения Telegram, анкеты, фотографии, геолокация, встречи, переписка, жалобы, действия и настройки. В браузере могут сохраняться координаты, город и отметки о просмотрах. Их можно очистить в настройках устройства или браузера.</p>
        <p>Для работы используем Telegram, Render, MongoDB Atlas, Vercel, Яндекс Карты, OpenStreetMap Nominatim и PostHog. Для отдельных текстовых функций используем Google Gemini и Anthropic. Автоматическую проверку лица отключили. Данные не продаём.</p>
      </section>
      <section>
        <h2>4. Как управлять данными</h2>
        <p>Политику обработки персональных данных и соглашение можно открыть при первом входе и в разделе «Я». Там же можно исправить анкету или выбрать «Удалить аккаунт». Удаление не стирает автоматически все внешние копии. По вопросам доступа, исправления, удаления, передачи и отзыва согласия напиши @evilman1840.</p>
      </section>

      <a class="cta" href="https://t.me/yesminsk_app_bot/start" target="_top" rel="noopener noreferrer">Открыть ГУЛЯЙ! в Telegram</a>
    </article>
  </main>
</body>
</html>`;
}

function cleanTag(value, maxLen = 64) {
  const s = String(value || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return s ? s.slice(0, maxLen) : undefined;
}

export function detectBridgeSource(req, query = {}) {
  const utmSource = cleanTag(query.utm_source || query.ref || query.src || query.from, 48);
  const utmMedium = cleanTag(query.utm_medium, 48);
  const utmCampaign = cleanTag(query.utm_campaign, 64);
  const utmContent = cleanTag(query.utm_content, 64);
  const postId = cleanTag(query.post || query.utm_content || query.utm_campaign, 64);
  const referer = String(req?.headers?.referer || req?.headers?.referrer || "").trim();
  const ua = String(req?.headers?.["user-agent"] || "");

  let sourceHost = "direct";
  if (referer) {
    try {
      sourceHost = new URL(referer).hostname.replace(/^www\./i, "").toLowerCase() || "direct";
    } catch {
      sourceHost = "direct";
    }
  }

  let sourceChannel = utmSource || "";
  if (!sourceChannel) {
    if (/(^|\.)threads\.(net|com)$/i.test(sourceHost) || /Barcelona/i.test(ua)) sourceChannel = "threads";
    else if (/(^|\.)instagram\.com$/i.test(sourceHost) || /Instagram/i.test(ua)) sourceChannel = "instagram";
    else if (/(^|\.)t\.me$|telegram/i.test(sourceHost) || /Telegram/i.test(ua)) sourceChannel = "telegram";
    else if (/(^|\.)tiktok\.com$/i.test(sourceHost) || /TikTok|BytedanceWebview/i.test(ua)) sourceChannel = "tiktok";
    else if (/(^|\.)(youtube\.com|youtu\.be)$/i.test(sourceHost)) sourceChannel = "youtube";
    else if (/(^|\.)vk\.com$/i.test(sourceHost)) sourceChannel = "vk";
    else if (/(^|\.)google\./i.test(sourceHost)) sourceChannel = "google";
    else if (/(^|\.)yandex\./i.test(sourceHost) || /(^|\.)ya\.ru$/i.test(sourceHost)) sourceChannel = "yandex";
    else if (/(^|\.)facebook\.com$|^l\.facebook\.com$/i.test(sourceHost) || /FBAN|FBAV/i.test(ua)) sourceChannel = "facebook";
    else if (sourceHost !== "direct") sourceChannel = sourceHost;
    else sourceChannel = "direct";
  }

  const deviceType = /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "desktop";

  return {
    source_channel: sourceChannel,
    source_host: sourceHost,
    post_id: postId,
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_content: utmContent,
    device_type: deviceType
  };
}

export function shouldTrackBridgeRequest(req, cleanSegment, src) {
  const method = String(req?.method || "GET").toUpperCase();
  if (method !== "GET") return false;
  if (cleanSegment && TECH_PATH_RE.test(cleanSegment)) return false;

  const headers = req?.headers || {};
  const ua = String(headers["user-agent"] || "");
  if (!ua || BOT_UA_RE.test(ua)) return false;

  const purpose = String(headers["sec-purpose"] || headers.purpose || headers["x-moz"] || "");
  if (/prefetch|prerender|preview/i.test(purpose)) return false;

  const fetchDest = String(headers["sec-fetch-dest"] || "").toLowerCase();
  if (fetchDest && fetchDest !== "document" && fetchDest !== "iframe") return false;

  const accept = String(headers.accept || "").toLowerCase();
  if (accept && !accept.includes("text/html") && !accept.includes("*/*")) return false;

  if (src?.source_host === "gulyai.app" && !src?.post_id && !src?.utm_source) return false;
  return true;
}

async function trackBridgeVisit(req, target, query, cleanSegment) {
  const token = (process.env.POSTHOG_PROJECT_TOKEN || "").trim();
  const host = (process.env.POSTHOG_HOST || "https://eu.i.posthog.com").trim().replace(/\/+$/, "");
  if (host !== "https://eu.i.posthog.com" || !token || !/^phc_[a-zA-Z0-9_-]+$/.test(token)) return;

  const src = detectBridgeSource(req, query);
  if (!shouldTrackBridgeRequest(req, cleanSegment, src)) return;
  const startAppType = !target.startApp
    ? "root"
    : target.startApp === "create" || target.startApp.startsWith("create_")
      ? "create"
      : target.startApp.startsWith("city_")
        ? "city"
        : target.startApp.startsWith("inv_")
          ? "invite"
          : target.startApp.startsWith("event_")
            ? "event"
            : "other";

  const properties = {
    $process_person_profile: false,
    $geoip_disable: true,
    $ip: null,
    app: "gulyai",
    origin: "bridge",
    // Не отправлять путь, коды приглашения, ID, домены и произвольные метки.
    bridge_path: startAppType,
    city_slug: target.city ? target.city.s : "all",
    city_name: target.city ? target.city.n : "Вся Беларусь",
    start_app_type: startAppType,
    device_type: src.device_type,
    source_channel: ['threads','instagram','telegram','tiktok','youtube','vk','google','yandex','facebook','direct']
      .includes(src.source_channel) ? src.source_channel : 'other'
  };
  for (const k of Object.keys(properties)) {
    if (properties[k] === undefined) delete properties[k];
  }

  try {
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: token,
        event: "gulyai_bridge_visit",
        distinct_id: randomUUID(),
        timestamp: new Date().toISOString(),
        properties
      }),
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(700) : undefined
    });
  } catch {
    // Аналитика никогда не должна ломать или задерживать переход в Telegram
  }
}

export default async function handler(req, res) {
  const urlObj = new URL(req.url || "/", "https://gulyai.app");
  const rawPath = urlObj.searchParams.get("p") || urlObj.pathname || "/";
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const cleanSegment = String(rawPath).split("?")[0].replace(/^\/+|\/+$/g, "").toLowerCase();

  if (cleanSegment === "robots.txt") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.end("User-agent: *\nAllow: /\n");
    return;
  }

  if (cleanSegment === "favicon.ico") {
    res.statusCode = 204;
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.end();
    return;
  }

  if (cleanSegment && TECH_PATH_RE.test(cleanSegment)) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Not found");
    return;
  }

  if (cleanSegment === "privacy" || cleanSegment === "cookies") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600");
    res.end(renderPrivacyHtml());
    return;
  }

  const disableAutoJump = query.nojump === "1";

  const proto = req.headers?.["x-forwarded-proto"] || "https";
  const host = req.headers?.["x-forwarded-host"] || req.headers?.host || "gulyai.app";
  const origin = `${proto}://${host}`;

  const target = resolveBridgeTarget(rawPath, query);
  await trackBridgeVisit(req, target, query, cleanSegment);

  const html = renderBridgeHtml(target, origin, disableAutoJump);

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-cache, no-store, must-revalidate");
  res.end(html);
}

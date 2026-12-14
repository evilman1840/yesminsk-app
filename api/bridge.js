/**
 * «Умный мостик» для домена gulyai.app (Vercel Serverless Function).
 * Отдаёт красивое OG-превью в стиле «Тёплый зин» для Threads / Telegram / Instagram,
 * поддерживает короткие ссылки всех городов Беларуси (gulyai.app/grodno, gulyai.app/brest и т.д.),
 * инвайты (gulyai.app/i/12345_grodno) и мгновенно открывает ГУЛЯЙ! в Telegram.
 */

const BOT_USERNAME = "yesminsk_app_bot";
const APP_SHORT_NAME = "start";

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
    } else if (low.startsWith("event_") || low.startsWith("partner_") || low.startsWith("serial") || low.startsWith("draw") || low.startsWith("game_") || low.startsWith("sea_") || low.startsWith("sg_")) {
      startApp = sanitizeStartApp(first);
    } else {
      const matchedCity = findCity(first);
      if (matchedCity) {
        city = matchedCity;
        if (!startApp) startApp = sanitizeStartApp(`city_${matchedCity.s}`);
      }
    }
  }

  if (!city && startApp.startsWith("city_")) {
    city = findCity(startApp.slice(5));
  } else if (!city && startApp.startsWith("inv_")) {
    const m = startApp.slice(4).match(/^(\d+)_([a-z0-9_]+)$/i);
    if (m && m[2]) city = findCity(m[2]);
  }

  if (city && !startApp) {
    startApp = sanitizeStartApp(`city_${city.s}`);
  }

  const tmeUrl = startApp
    ? `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}?startapp=${encodeURIComponent(startApp)}`
    : `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}`;

  const tgDeepUrl = startApp
    ? `tg://resolve?domain=${BOT_USERNAME}&appname=${APP_SHORT_NAME}&startapp=${encodeURIComponent(startApp)}`
    : `tg://resolve?domain=${BOT_USERNAME}&appname=${APP_SHORT_NAME}`;

  const badge = city ? `ДА! ${city.n.toUpperCase()}` : "ДА! БЕЛАРУСЬ";
  const heading = city
    ? city.i
      ? `ГУЛЯЙ! ${city.i}`
      : `ГУЛЯЙ! · ${city.n}`
    : "ГУЛЯЙ! Беларусь";

  const ogTitle = city
    ? `${heading} · Друзья и живые сходки 🇧🇾`
    : "ГУЛЯЙ! Беларусь · Друзья и живые сходки 🇧🇾";

  const subtitle = city
    ? "Найти друзей, живые сходки и компанию на кофе, прогулку или игры рядом. Новичкам тут рады!"
    : "Живые сходки, кнопка «Хочу сходить», анкеты людей рядом по вайбу и игры в каждом городе Беларуси.";

  const shortDisplayPath = city ? `gulyai.app/${city.s}` : "gulyai.app";
  const canonicalUrl = city ? `https://gulyai.app/${city.s}` : "https://gulyai.app";

  return {
    city,
    startApp,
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
  const ogImage = `${origin}/gulyai-og.png`;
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
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(target.ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(target.subtitle)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Lora:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />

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
        <span class="age-pill">18+ · Бесплатно</span>
      </div>

      <div class="art-wrap">
        <img src="/meetup-trails.png" alt="ГУЛЯЙ! Беларусь" width="620" height="214" />
      </div>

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

      <a class="cta" id="open-btn" href="${escapeHtml(target.tmeUrl)}" rel="noopener noreferrer">
        <span>Открыть ГУЛЯЙ! в Telegram</span>
      </a>
    </section>

    <div class="footer-actions">
      <span class="domain-label">${escapeHtml(target.shortDisplayPath)}</span>
      <button type="button" class="copy-btn" id="copy-btn">Скопировать ссылку</button>
    </div>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite">Ссылка скопирована!</div>

  <script>
    (function () {
      var autoJump = ${autoJumpJson};
      var tgDeep = ${tgDeepJson};
      var tmeUrl = ${tmeJson};
      var copyUrl = ${copyUrlJson};
      var statusEl = document.getElementById("status-text");
      var openBtn = document.getElementById("open-btn");
      var copyBtn = document.getElementById("copy-btn");
      var toast = document.getElementById("toast");

      var ua = navigator.userAgent || "";
      var isBot = /bot|crawler|spider|facebookexternalhit|Facebot|TelegramBot|Twitterbot|WhatsApp|Slackbot|Discordbot|vkShare/i.test(ua);

      function tryOpenTelegram(withWebFallback) {
        var jumpedAt = Date.now();
        window.location.href = tgDeep;
        if (withWebFallback) {
          setTimeout(function () {
            if (document.visibilityState === "visible" && Date.now() - jumpedAt < 1800) {
              window.location.href = tmeUrl;
            }
          }, 480);
        }
      }

      if (openBtn) {
        openBtn.addEventListener("click", function (e) {
          e.preventDefault();
          tryOpenTelegram(true);
        });
      }

      if (autoJump && !isBot) {
        setTimeout(function () {
          tryOpenTelegram(false);
        }, 70);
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

export default function handler(req, res) {
  const urlObj = new URL(req.url || "/", "https://gulyai.app");
  const rawPath = urlObj.searchParams.get("p") || urlObj.pathname || "/";
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const disableAutoJump = query.nojump === "1";

  const proto = req.headers?.["x-forwarded-proto"] || "https";
  const host = req.headers?.["x-forwarded-host"] || req.headers?.host || "gulyai.app";
  const origin = `${proto}://${host}`;

  const target = resolveBridgeTarget(rawPath, query);
  const html = renderBridgeHtml(target, origin, disableAutoJump);

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600");
  res.end(html);
}

import { ui } from '../i18n/translate';
import { BELARUS_TEXTS } from '../texts/belarus';
import type { Partner } from '../components/partners/partners';

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
}

const tg = () => {
  return typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
};

const BOT = import.meta.env.VITE_BOT_USERNAME || 'yesminsk_app_bot';

// Что показать в окне «Поделиться» (его рисует App, слушая это событие)
export interface ShareData {
  title: string;
  text: string;
  link: string;
  postId?: string;
  threadsVariants?: string[];
  board?: import('../utils/ranking').BoardCard;
  ambassadorName?: string;
  cityId?: string;
  cityName?: string;
  cityCount?: number;
  cityGoal?: number;
  ignited?: boolean;
  meetup?: {
    title: string;
    when: string;
    location?: string;
  };
}

/** Добавляет короткие UTM-метки (?src=...&post=...) к ссылкам gulyai.app для PostHog */
export function withBridgeUtm(link: string, params: { src?: string; post?: string }): string {
  if (!link || !/^https?:\/\/gulyai\.app(\/|$|\?)/i.test(link)) return link;
  try {
    const u = new URL(link);
    if (params.src && !u.searchParams.has('src') && !u.searchParams.has('utm_source')) {
      u.searchParams.set('src', params.src);
    }
    if (params.post && !u.searchParams.has('post') && !u.searchParams.has('utm_content')) {
      u.searchParams.set('post', params.post);
    }
    return u.toString();
  } catch {
    return link;
  }
}
export const SHARE_EVENT = 'yesminsk:share';
const openShare = (data: ShareData) => window.dispatchEvent(new CustomEvent<ShareData>(SHARE_EVENT, { detail: data }));

// Цвета приложения для светлой и тёмной темы (совпадают с --c-* в index.css)
const PAPER = { light: '#FAF7F2', dark: '#1C1917' };
const BAR = { light: '#FFFDF9', dark: '#2E2A26' };          // --c-card-elevated: фон под MainButton
const TERRACOTTA = { light: '#D95C3C', dark: '#E8714F' };   // --c-terracotta: цвет MainButton

// Внутри Telegram? Скрипт грузится и в обычном браузере, но initData есть только в Telegram
const insideTelegram = () => Boolean(tg()?.initData);
const isDarkNow = () => document.documentElement.classList.contains('dark');

// ── Ссылка «собрать сходку» ───────────────────────────────────────────────
export interface CreateMeetupLink {
  template?: string; // ключ шаблона: coffee, sport…
  when?: string;     // today / tomorrow / saturday / sunday / weekend
  placeId?: string;
  wishGroupId?: string; // «Соберу я» из «Хочу сходить»
  opt?: string;         // вид спорта
}
const WHEN_PARAMS = ['today', 'tomorrow', 'saturday', 'sunday', 'weekend'];

// create_coffee_weekend_<id места>: части по порядку, любую можно пропустить
export const parseCreateParam = (param: string): CreateMeetupLink => {
  const link: CreateMeetupLink = {};
  param.split('_').slice(1).forEach((part) => {
    if (/^[a-f0-9]{24}$/i.test(part)) link.placeId = part;
    else if (WHEN_PARAMS.includes(part)) link.when = part;
    else if (/^[a-z0-9]+$/i.test(part) && !link.template) link.template = part.toLowerCase();
  });
  return link;
};

// ── MainButton ─────────────────────────────────────────────────────────────
export interface MainButtonState {
  text: string;
  visible?: boolean;
  enabled?: boolean;
  loading?: boolean;
}
// Стек: шторка поверх экрана перехватывает кнопку, после закрытия возвращается кнопка экрана
interface MainButtonBinding {
  state: MainButtonState;
  onClick: () => void;
}
const mainStack: MainButtonBinding[] = [];
let mainListenerBound = false;
const topMain = () => mainStack[mainStack.length - 1];

const onTelegramMain = () => {
  const top = topMain();
  if (!top || top.state.loading || top.state.enabled === false) return;
  telegramService.haptic('medium');
  top.onClick();
};

const paintMainButton = () => {
  const webapp = tg();
  if (!webapp || !insideTelegram()) return;
  const b = webapp.MainButton;
  if (!mainListenerBound) {
    b.onClick(onTelegramMain);
    mainListenerBound = true;
  }
  const s = topMain()?.state;
  if (!s || s.visible === false) {
    b.hideProgress();
    b.hide();
    return;
  }
  const enabled = s.enabled !== false && !s.loading;
  const dark = isDarkNow();
  b.setParams({
    text: s.text,
    color: TERRACOTTA[dark ? 'dark' : 'light'],
    text_color: '#FFFFFF',
    is_active: enabled,
    is_visible: true
  });
  if (s.loading) b.showProgress(false);
  else b.hideProgress();
};

// ── BackButton: стек обработчиков. Верхний (последний открытый экран/шторка) получает «Назад» ──
const backStack: Array<() => void> = [];
let backListenerBound = false;

const onTelegramBack = () => {
  const top = backStack[backStack.length - 1];
  if (!top) return;
  telegramService.haptic('light');
  top();
};

const syncBackButton = () => {
  const webapp = tg();
  if (!webapp || !insideTelegram()) return;
  if (!backListenerBound) {
    webapp.BackButton.onClick(onTelegramBack);
    backListenerBound = true;
  }
  if (backStack.length) webapp.BackButton.show();
  else webapp.BackButton.hide();
};

// ── Подтверждение закрытия: включено, пока открыт хоть один экран с несохранёнными данными ──
let closingGuards = 0;
const syncClosingConfirmation = () => {
  const webapp = tg();
  if (!webapp || !insideTelegram()) return;
  if (closingGuards > 0) webapp.enableClosingConfirmation();
  else webapp.disableClosingConfirmation();
};

// Тема, которую человек выбрал сам кнопкой ☀️/🌙 (иначе — как в Telegram)
// Тема: как в Telegram (по умолчанию) или выбранная вручную в профиле
const THEME_KEY = 'yesminsk_theme_pref';
type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'auto' | ThemeMode;

const getSavedTheme = (): ThemeMode | null => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
};

/**
 * Светлая или тёмная тема: выбор человека → тема Telegram → настройки системы (в обычном браузере)
 */
const applyTheme = () => {
  const webapp = tg();
  // Скрипт Telegram загружен и в обычном браузере, но реальная тема есть только внутри Telegram
  const inTelegram = insideTelegram();
  const saved = getSavedTheme();
  const isDark = saved
    ? saved === 'dark'
    : inTelegram
    ? webapp!.colorScheme === 'dark'
    : window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  document.documentElement.classList.toggle('dark', Boolean(isDark));

  if (webapp && inTelegram) {
    const mode = isDark ? 'dark' : 'light';
    if (webapp.isVersionAtLeast('6.1')) {
      webapp.setHeaderColor(PAPER[mode]);
      webapp.setBackgroundColor(PAPER[mode]);
    }
    if (webapp.isVersionAtLeast('7.10')) webapp.setBottomBarColor(BAR[mode]);
    paintMainButton(); // цвет кнопки — под новую тему
  }
};

export const telegramService = {
  isAvailable(): boolean {
    return Boolean(tg());
  },

  init() {
    applyTheme();
    const webapp = tg();
    if (!webapp?.initData) {
      window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
      return;
    }

    try {
      webapp.ready();
      webapp.expand(); // Раскрыть окно на всю высоту
      // Карта, шторки и карусель тянутся по вертикали — свайп вниз не должен сворачивать приложение
      if (webapp.isVersionAtLeast('7.7')) webapp.disableVerticalSwipes();

      // Переключаем тему вместе с Telegram
      webapp.onEvent('themeChanged', applyTheme);
      // Синхронизируем состояние BackButton на старте (на главном экране должен быть крестик)
      syncBackButton();
    } catch (e) {
      console.warn('Telegram WebApp init warning:', e);
    }
  },

  /** Внутри Telegram (а не в обычном браузере) — тогда есть MainButton, BackButton и попапы */
  isInsideTelegram(): boolean {
    return insideTelegram();
  },

  /**
   * Нативная MainButton: кладёт кнопку на верх стека.
   * update — поменять текст/загрузку, dispose — убрать (вернётся кнопка экрана ниже или скроется)
   */
  hasSecondaryButton(): boolean {
    const app = tg();
    return Boolean(insideTelegram() && app?.isVersionAtLeast('7.10') && (app as any).SecondaryButton);
  },

  bindSecondaryButton(text: string, onClick: () => void): () => void {
    if (!telegramService.hasSecondaryButton()) return () => {};
    const button = (tg() as any).SecondaryButton;
    button.setParams({ text: ui(text), position: 'top', is_visible: true, is_active: true });
    button.onClick(onClick);
    return () => { button.offClick(onClick); button.hide(); };
  },

  bindMainButton(state: MainButtonState, onClick: () => void): { update: (s: MainButtonState) => void; dispose: () => void } {
    const binding: MainButtonBinding = { state, onClick };
    mainStack.push(binding);
    paintMainButton();
    return {
      update(next) {
        binding.state = next;
        if (topMain() === binding) paintMainButton();
      },
      dispose() {
        const i = mainStack.lastIndexOf(binding);
        if (i !== -1) mainStack.splice(i, 1);
        paintMainButton();
      }
    };
  },

  /** Нативная «Назад»: обработчик кладётся на верх стека. Возвращает функцию, снимающую его */
  pushBackHandler(handler: () => void): () => void {
    backStack.push(handler);
    syncBackButton();
    return () => {
      const i = backStack.lastIndexOf(handler);
      if (i !== -1) backStack.splice(i, 1);
      syncBackButton();
    };
  },

  /** «Точно закрыть?» при свайпе/крестике, пока есть несохранённые данные */
  guardClosing(): () => void {
    closingGuards += 1;
    syncClosingConfirmation();
    return () => {
      closingGuards = Math.max(0, closingGuards - 1);
      syncClosingConfirmation();
    };
  },

  /** Сообщение в окне Telegram (в браузере — обычный alert) */
  alert(message: string, kind: 'error' | 'info' = 'error'): Promise<void> {
    if (kind === 'error') telegramService.haptic('error');
    const webapp = tg();
    const text = ui(message).slice(0, 256);
    if (!webapp || !insideTelegram() || !webapp.isVersionAtLeast('6.2')) {
      window.alert(text);
      return Promise.resolve();
    }
    return new Promise((resolve) => webapp.showAlert(text, () => resolve()));
  },

  /** Подтверждение в окне Telegram. destructive — красная кнопка для удаления */
  confirm(message: string, opts: { okText?: string; destructive?: boolean } = {}): Promise<boolean> {
    if (opts.destructive) telegramService.haptic('warning');
    const webapp = tg();
    const text = ui(message).slice(0, 256);
    if (!webapp || !insideTelegram() || !webapp.isVersionAtLeast('6.2')) {
      return Promise.resolve(window.confirm(text));
    }
    return new Promise((resolve) =>
      webapp.showPopup(
        {
          message: text,
          buttons: [
            { id: 'cancel', type: 'cancel' },
            opts.destructive
              ? { id: 'ok', type: 'destructive', text: ui(opts.okText || 'Удалить') }
              : { id: 'ok', type: 'default', text: ui(opts.okText || 'OK') }
          ]
        },
        (id) => resolve(id === 'ok')
      )
    );
  },

  /** Выбор из 2–3 вариантов в окне Telegram. Возвращает id нажатой кнопки или null (закрыли) */
  choose(message: string, buttons: { id: string; text: string; destructive?: boolean }[]): Promise<string | null> {
    const webapp = tg();
    const text = ui(message).slice(0, 256);
    if (!webapp || !insideTelegram() || !webapp.isVersionAtLeast('6.2')) {
      // В обычном браузере (разработка) — по очереди через confirm
      for (const b of buttons) if (window.confirm(`${text}\n\n${b.text}?`)) return Promise.resolve(b.id);
      return Promise.resolve(null);
    }
    return new Promise((resolve) =>
      webapp.showPopup(
        {
          message: text,
          buttons: [
            ...buttons.slice(0, 2).map((b) => ({ id: b.id, type: b.destructive ? ('destructive' as const) : ('default' as const), text: ui(b.text).slice(0, 64) })),
            { id: 'cancel', type: 'cancel' as const }
          ]
        },
        (id) => resolve(id && id !== 'cancel' ? id : null)
      )
    );
  },

  getUser(): TelegramUser | null {
    const webapp = tg();
    if (webapp?.initDataUnsafe?.user) {
      return webapp.initDataUnsafe.user as TelegramUser;
    }
    // Фолбэк только для разработки в обычном браузере на ПК
    if (!import.meta.env.DEV) return null;
    return {
      id: 999001,
      first_name: 'Алексей',
      last_name: 'Минчанин',
      username: 'minsk_stroller',
      photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
    };
  },

  // Применить тему сразу при запуске, до отрисовки экранов
  applyTheme() {
    applyTheme();
  },

  isDarkTheme(): boolean {
    return document.documentElement.classList.contains('dark');
  },

  // Переключение темы кнопкой ☀️/🌙 — выбор запоминается
  getThemePreference(): ThemePreference {
    return getSavedTheme() || 'auto';
  },

  // Выбор темы в профиле: 'auto' — как в Telegram
  setThemePreference(pref: ThemePreference) {
    try {
      if (pref === 'auto') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, pref);
    } catch {
      // без сохранения тема просто вернётся к телеграмной при следующем запуске
    }
    applyTheme();
  },

  getInitData(): string {
    return tg()?.initData || '';
  },

  haptic(type: 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error') {
    const webapp = tg();
    if (!webapp?.HapticFeedback) return;

    try {
      if (type === 'selection') {
        webapp.HapticFeedback.selectionChanged();
      } else if (['light', 'medium', 'heavy'].includes(type)) {
        webapp.HapticFeedback.impactOccurred(type as 'light' | 'medium' | 'heavy');
      } else {
        webapp.HapticFeedback.notificationOccurred(type as 'success' | 'warning' | 'error');
      }
    } catch {
      // Игнорируем на устройствах без поддержки виброотклика
    }
  },

  /**
   * «Позвать на сходку»: открывает окно «Поделиться» со ссылкой-приглашением.
   * Ссылка ведёт в бота, он присылает карточку сходки с кнопкой «Открыть сходку»
   */
  shareEvent(event: { id: string; title: string; dateTime: string; locationName?: string }) {
    const when = new Date(event.dateTime).toLocaleString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    openShare({
      title: 'Позвать на сходку',
      text: `Пойдём вместе? «${event.title}», ${when} 👋`,
      link: `https://gulyai.app/e/${event.id}`,
      postId: 'event_share',
      meetup: {
        title: event.title,
        when,
        location: event.locationName
      }
    });
  },

  /**
   * «Позвать друзей»: прямая ссылка запуска мини-аппа с выбранным городом и ID пригласившего.
   * Друг из Threads или Telegram попадает сразу внутрь ГУЛЯЙ! на карту своего города, а пригласившему засчитывается +1 к значку.
   */
  shareRanking(board: import('../utils/ranking').BoardCard, city?: string) {
    const id = this.getUser()?.id;
    const slug = city && /^[a-z0-9_]+$/i.test(city) ? '_' + city : '';
    openShare({
      title: 'Зажигаем Беларусь!', text: board.text, board,
      postId: city ? 'board_local' : 'board_week',
      link: id ? `https://gulyai.app/i/${id}${slug}` : 'https://gulyai.app'
    });
  },

  shareAmbassador(name: string) {
    const id = this.getUser()?.id;
    openShare({
      title: BELARUS_TEXTS.badgeAmbassador,
      ambassadorName: name.trim(),
      postId: 'ambassador',
      text: 'Я теперь амбассадор дружбы в ГУЛЯЙ! 🏅 А всё началось с приглашения)) Кто ещё хочет найти друзей и компанию для прогулок?',
      link: id ? `https://gulyai.app/i/${id}` : 'https://gulyai.app'
    });
  },

  shareApp(opts?: { cityId?: string; cityName?: string; cityCount?: number; cityGoal?: number; ignited?: boolean }) {
    const me = this.getUser();
    const savedCityId = opts?.cityId || (typeof localStorage !== 'undefined' ? localStorage.getItem('yesminsk_city_id') || 'minsk' : 'minsk');
    const savedCityName = opts?.cityName || (typeof localStorage !== 'undefined' ? localStorage.getItem('yesminsk_city_name') || 'Минск' : 'Минск');
    const cleanSlug = /^[a-z0-9_]+$/i.test(savedCityId) ? savedCityId.toLowerCase() : '';
    const link = me?.id
      ? `https://gulyai.app/i/${me.id}${cleanSlug ? `_${cleanSlug}` : ''}`
      : cleanSlug
        ? `https://gulyai.app/${cleanSlug}`
        : 'https://gulyai.app';
    openShare({
      title: savedCityId && savedCityId !== 'minsk' ? `Позвать земляков (${savedCityName})` : 'Позвать друзей',
      text: BELARUS_TEXTS.shareTextForCity(savedCityId, savedCityName),
      link,
      postId: 'city_share',
      threadsVariants: BELARUS_TEXTS.threadsVariants(savedCityId, savedCityName),
      cityId: savedCityId,
      cityName: savedCityName,
      cityCount: opts?.cityCount,
      cityGoal: opts?.cityGoal,
      ignited: opts?.ignited
    });
  },

  // «Позвать знакомого» в игру: ссылка сразу открывает партию в приложении
  shareGameInvite(code: string) {
    openShare({
      title: 'Позвать сыграть',
      text: 'Сыграем в «Крестики-Нолики» на вопрос? Поле 10×10, пять в ряд: кто проиграл, тот отвечает 🎲',
      link: `https://gulyai.app/s/game_${code}`,
      postId: 'game_ttt'
    });
  },

  // «Морской бой»: позвать знакомого
  shareSeaInvite(code: string) {
    openShare({
      title: 'Позвать сыграть',
      text: 'Сыграем в «Морской бой»? Один на один, расставляй корабли 🚢',
      link: `https://gulyai.app/s/sea_${code}`,
      postId: 'game_sea'
    });
  },

  partnerLink(id: Partner['id']) {
    return `https://gulyai.app/s/partner_${id}`;
  },

  async sharePartner(partner: Partner) {
    const postId = `partner_${partner.id}`;
    const data: ShareData = {
      title: 'Поделиться местом',
      text: `${partner.sharePrompt} Ищу компанию хороших людей! И у ГУЛЯК здесь скидка ${partner.discount.value.replace(/^[−-]/, '')} ${partner.discount.what}`,
      link: this.partnerLink(partner.id),
      postId
    };
    const message = { title: partner.name, text: data.text, url: withBridgeUtm(data.link, { src: 'share', post: postId }) };
    try {
      if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(message))) {
        await navigator.share(message);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    openShare(data);
  },

  // Отправить ссылку в чат Telegram (выбор чата)
  shareToTelegram(link: string, text: string) {
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
    const webapp = tg();
    if (webapp?.initData && webapp.openTelegramLink) webapp.openTelegramLink(shareUrl);
    else window.open(shareUrl, '_blank');
  },

  /**
   * Что открыть при запуске: сходку по ссылке (?event=<id>) или вкладку (?tab=events)
   */
  getLaunchTarget(): { citySlug?: string; inviterId?: number; poll?: boolean; eventId?: string; repeatEventId?: string; claim?: boolean; threads?: boolean; forYou?: boolean; smartInviteId?: string; legacySmartInvite?: boolean; meetupChat?: { kind: 'group' | 'question'; askerId?: number }; meetupQuestion?: { askerId?: number }; nearPing?: string; settings?: string; rsvp?: 'yes' | 'no'; buddy?: boolean; attendance?: boolean; tab?: string; placeId?: string; create?: CreateMeetupLink; want?: { placeId?: string }; userId?: string; together?: boolean; chat?: boolean; hello?: boolean; duel?: boolean; wishGroupId?: string; serial?: number; game?: { id?: string; code?: string; tractor?: boolean; sea?: { id?: string; code?: string }; draw?: { id?: string } } } {
    const params = new URLSearchParams(window.location.search);
    const rawStartParam = tg()?.initDataUnsafe?.start_param || params.get('startapp') || '';
    const poll =
      rawStartParam === 'poll' ||
      rawStartParam === 'note' ||
      rawStartParam.endsWith('__poll') ||
      params.get('poll') === '1' ||
      params.get('post') === 'kind_note_2026' ||
      undefined;
    const startParam = rawStartParam.endsWith('__poll')
      ? rawStartParam.slice(0, -6)
      : rawStartParam === 'poll' || rawStartParam === 'note'
        ? ''
        : rawStartParam;
    // Прямые ссылки на город и инвайты: startapp=city_grodno или startapp=inv_12345_grodno (а также ?city=grodno&inv=12345)
    let citySlug = params.get('city')?.trim().toLowerCase() || undefined;
    let inviterId = Number(params.get('inv')) || undefined;
    if (startParam.startsWith('city_')) {
      citySlug = startParam.slice(5).trim().toLowerCase() || citySlug;
    } else if (startParam.startsWith('create_city_')) {
      citySlug = startParam.slice('create_city_'.length).trim().toLowerCase() || citySlug;
    } else if (startParam.startsWith('inv_')) {
      const rest = startParam.slice(4);
      const m = rest.match(/^(\d+)(?:_([a-z0-9_]+))?$/i);
      if (m) {
        const parsedInv = Number(m[1]);
        if (Number.isSafeInteger(parsedInv) && parsedInv > 0) inviterId = parsedInv;
        if (m[2]) citySlug = m[2].toLowerCase();
      }
    }
    const claimFromStart = startParam.startsWith('claim_') ? startParam.slice(6) : '';
    const eventId = params.get('event') || claimFromStart || (startParam.startsWith('event_') ? startParam.slice(6) : '') || undefined;
    const repeatEventId = params.get('repeat') || (startParam.startsWith('repeat_') ? startParam.slice(7) : '') || undefined;
    const claim = Boolean(claimFromStart || params.get('claim') === '1');
    const forYou = Boolean(params.get('forYou') === '1' || startParam === 'foryou');
    // Собрать сходку: ?create=coffee&when=weekend&place=<id> (кнопки бота) или startapp=create_coffee_weekend_<id> (ссылки в постах)
    const create = params.has('create')
      ? {
          template: params.get('create') || undefined,
          when: params.get('when') || undefined,
          placeId: params.get('place') || undefined,
          wishGroupId: params.get('wish') || undefined,
          opt: params.get('opt') || undefined
        }
      : startParam.startsWith('create_city_')
        ? {}
        : startParam.startsWith('create') ? parseCreateParam(startParam) : undefined;
    // «Хочу сходить» из сообщения бота: ?want=1&place=<id>
    const want = params.get('want') === '1' ? { placeId: params.get('place') || undefined } : undefined;
    // Кнопки «Точно приду» / «Отменить» в напоминаниях: ?event=<id>&rsvp=yes|no
    const rsvp = params.get('rsvp');
    const asker = Number(params.get('asker'));
    return {
      citySlug,
      inviterId,
      poll,
      eventId,
      repeatEventId,
      claim,
      threads: params.get('threads') === '1',
      forYou,
      smartInviteId: params.get('sgBatch') || (/^sg_[a-f\d]{24}$/i.test(startParam) ? startParam.slice(3) : undefined),
      legacySmartInvite: Boolean(eventId && params.get('sg') === '1'),
      meetupChat:
        params.get('meetupChat') === 'group'
          ? { kind: 'group' as const }
          : params.get('meetupChat') === 'question'
            ? { kind: 'question' as const, askerId: Number.isSafeInteger(asker) && asker > 0 ? asker : undefined }
            : undefined,
      meetupQuestion: params.get('meetupChat') === 'question' ? { askerId: Number.isSafeInteger(asker) && asker > 0 ? asker : undefined } : undefined,
      rsvp: rsvp === 'yes' || rsvp === 'no' ? rsvp : undefined,
      buddy: params.get('buddy') === '1', // «Позвать ещё» от бота: сразу шторка «👯 Позвать с собой»
      attendance: params.get('attendance') === '1', // «Нет, отмечу» от бота: сразу к списку «Кто пришёл»
      nearPing: params.get('near') || undefined, // «Открыть сходку» из приглашения «Сходки рядом»
      settings: params.get('settings') || undefined, // «⚙️ Настроить или выключить»: анкета сразу на блоке «Сходки рядом»
      tab: params.get('tab') || undefined,
      placeId: create || want ? undefined : params.get('place') || undefined,
      create,
      want,
      userId: params.get('user') || undefined, // «Посмотреть анкету» из «хочет пообщаться»
      together: params.get('together') === '1', // «👯 Пойдём вместе» из «Вы на связи!»: сразу шторка выбора сходки
      chat: params.get('chat') === '1', // личный чат 1 на 1 внутри ГУЛЯЙ!
      hello: params.get('hello') === '1', // старая ссылка «Что написать»: тоже открывает личный чат
      duel: params.get('duel') === '1', // «🎲 Сыграть» из «Вы на связи!»: выбор игры
      wishGroupId: params.get('wishGroup') || undefined, // «Кто ещё хочет» из «Хочу сходить»
      // Сериал из Инстаграма и постов: startapp=serial_2 (?serial=2) — эта серия, startapp=serial (?serial=0) — свежая вышедшая
      serial: startParam === 'serial' ? 0 : /^serial_\d+$/.test(startParam) ? Number(startParam.slice(7)) : params.has('serial') ? Number(params.get('serial')) || 0 : undefined,
      // Игры: «Твой ход» от бота (?game=<id>), приглашение знакомого (startapp=game_<код>), просто раздел (?tab=games, startapp=games)
      // «Трактор в Минске»: ссылка startapp=tractor (?play=tractor) открывает его первый экран
      // «Морской бой»: «Заходи» от бота (?sea=<id>), приглашение знакомого (startapp=sea_<код>), просто игра (startapp=sea)
      // «🎲 Играть» от бота, когда позвали из «На связи»: ?gameCode=<код> / ?seaCode=<код>
      game: params.get('draw')
        ? { draw: { id: params.get('draw') || undefined } }
        : startParam.startsWith('draw_')
        ? { draw: { id: startParam.slice(5) } }
        : startParam === 'draw' || params.get('play') === 'draw'
        ? { draw: {} }
        : params.get('seaCode')
        ? { sea: { code: params.get('seaCode') || undefined } }
        : params.get('gameCode')
        ? { code: params.get('gameCode') || undefined }
        : params.get('sea')
        ? { sea: { id: params.get('sea') || undefined } }
        : startParam.startsWith('sea_')
        ? { sea: { code: startParam.slice(4) } }
        : startParam === 'sea' || params.get('play') === 'sea'
        ? { sea: {} }
        : startParam === 'tractor' || params.get('play') === 'tractor'
        ? { tractor: true }
        : params.get('game')
        ? { id: params.get('game') || undefined }
        : startParam.startsWith('game_')
          ? { code: startParam.slice(5) }
          : params.get('tab') === 'games' || startParam === 'games'
            ? {}
            : undefined
    };
  },

  /**
   * Открыть оплату звёздами. Возвращает 'paid', 'cancelled', 'failed' или 'pending'
   */
  openInvoice(url: string): Promise<string> {
    const webapp = tg();
    return new Promise((resolve) => {
      if (webapp?.initData && webapp.isVersionAtLeast('6.1')) {
        webapp.openInvoice(url, (status) => resolve(status));
      } else {
        window.open(url, '_blank');
        resolve('pending');
      }
    });
  },

  // Может ли бот писать человеку (Telegram сообщает при запуске мини-приложения)
  allowsWriteToPm(): boolean {
    const webapp: any = tg();
    return Boolean(webapp?.initDataUnsafe?.user?.allows_write_to_pm);
  },
  // Системное окно «Разрешить боту писать вам?» (Telegram 6.9+). true — разрешили
  requestWriteAccess(): Promise<boolean> {
    const webapp: any = tg();
    return new Promise((resolve) => {
      if (!webapp?.initData || !webapp.isVersionAtLeast?.('6.9') || typeof webapp.requestWriteAccess !== 'function') return resolve(false);
      try {
        webapp.requestWriteAccess((allowed: boolean) => resolve(Boolean(allowed)));
      } catch {
        resolve(false);
      }
    });
  },
  canRequestWriteAccess(): boolean {
    const webapp: any = tg();
    return Boolean(webapp?.initData && webapp.isVersionAtLeast?.('6.9') && typeof webapp.requestWriteAccess === 'function');
  },

  // Ярлык на экране телефона (Telegram 8.0+): можно ли добавить и добавлен ли уже
  platform(): string {
    return tg()?.platform || 'unknown';
  },
  canAddToHomeScreen(): boolean {
    const webapp: any = tg();
    return Boolean(webapp?.initData && webapp.isVersionAtLeast?.('8.0') && typeof webapp.addToHomeScreen === 'function');
  },
  addToHomeScreen() {
    const webapp: any = tg();
    if (this.canAddToHomeScreen()) webapp.addToHomeScreen();
  },
  // 'added' | 'missed' | 'unknown' | 'unsupported'
  homeScreenStatus(): Promise<string> {
    const webapp: any = tg();
    return new Promise((resolve) => {
      if (!this.canAddToHomeScreen() || typeof webapp.checkHomeScreenStatus !== 'function') return resolve('unsupported');
      try {
        webapp.checkHomeScreenStatus((status: string) => resolve(status));
      } catch {
        resolve('unknown');
      }
    });
  },

  // Закрыть мини-приложение (в браузере — ничего не делаем)
  close() {
    const webapp = tg();
    if (webapp?.initData && webapp.close) webapp.close();
  },

  openLink(url: string) {
    const webapp = tg();
    if (webapp?.initData && webapp.openLink) webapp.openLink(url);
    else window.open(url, '_blank');
  },

  // Чат с нашим ботом
  openBotChat() {
    this.openChat(BOT);
  },

  // text — уже набранное сообщение (t.me/{username}?text=…)
  openChat(username?: string, text?: string) {
    if (!username) return;
    const cleanUsername = username.replace(/^@/, '');
    const url = `https://t.me/${cleanUsername}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    
    const webapp = tg();
    if (webapp?.initData && webapp.openTelegramLink) {
      webapp.openTelegramLink(url);
    } else {
      window.open(url, '_blank');
    }
  }
};

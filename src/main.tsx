import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
// Оба маленьких файла стилей вкладок включаем в основной CSS одним запросом.
import './components/common/invitationReel.css';
import './components/people/MeetupPostcard.css';
import { telegramService } from './services/telegram';
import { api } from './services/api';

// Светлая/тёмная тема — до первого кадра, чтобы экран не мигал
telegramService.applyTheme();

// Фото не загрузилось (например, человек сменил фото в Telegram и старая ссылка умерла) —
// вместо значка «сломанная картинка» тёплая заглушка с первой буквой имени (alt)
const fallbackImage = (name: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#E9DFD3"/><text x="200" y="250" font-size="170" font-family="Georgia, serif" font-weight="700" text-anchor="middle" fill="#B5462A">${(name.trim()[0] || '🙂').toUpperCase().replace(/[<&>]/g, '')}</text></svg>`
  )}`;
document.addEventListener(
  'error',
  (e) => {
    const img = e.target as HTMLImageElement;
    // Не трогаем саму заглушку; новое битое фото в той же картинке (листание) — снова заглушка
    if (!(img instanceof HTMLImageElement) || img.hasAttribute('data-required-photo') || img.src.startsWith('data:image/svg+xml')) return;
    img.dataset.fallback = '1';
    img.src = fallbackImage(img.alt || '');
  },
  true
);
// Та же картинка получила новый адрес и он загрузился — заглушка снова доступна для следующей ошибки
document.addEventListener(
  'load',
  (e) => {
    const img = e.target as HTMLImageElement;
    if (!(img instanceof HTMLImageElement) || img.hasAttribute('data-required-photo') || img.src.startsWith('data:image/svg+xml')) return;
    // Telegram на умершую ссылку отдаёт пустую картинку 1×1 — тоже заглушка
    if (img.naturalWidth <= 2 && img.naturalHeight <= 2) {
      img.dataset.fallback = '1';
      img.src = fallbackImage(img.alt || '');
      return;
    }
    if (img.dataset.fallback) delete img.dataset.fallback;
  },
  true
);

const root = ReactDOM.createRoot(document.getElementById('root')!);
// Только при разработке: ?preview=connect — новые экраны «На связи» на выдуманных данных
if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'event-likes') {
  import('./dev/EventLikesPreview').then(({ EventLikesPreview }) => root.render(<EventLikesPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'notices') {
  import('./dev/NoticePreview').then(({ NoticePreview }) => root.render(<NoticePreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'connect') {
  import('./dev/ConnectPreview').then(({ ConnectPreview }) => root.render(<ConnectPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'map-status') {
  import('./dev/MapStatusPreview').then(({ MapStatusPreview }) => root.render(<MapStatusPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'hosts') {
  // ?preview=hosts — значки организаторов, «Организаторы месяца» и «Повторить» на выдуманных данных
  import('./dev/HostsPreview').then(({ HostsPreview }) => root.render(<HostsPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'meetup-chat') {
  // ?preview=meetup-chat — чаты сходки на тестовых данных
  import('./dev/MeetupChatPreview').then(({ MeetupChatPreview }) => root.render(<MeetupChatPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'direct-chat') {
  // ?preview=direct-chat — личный чат 1 на 1 на тестовых данных
  import('./dev/DirectChatPreview').then(({ DirectChatPreview }) => root.render(<DirectChatPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'threads') {
  // ?preview=threads — карточки внешних встреч из Threads и «Забрать встречу себе»
  import('./dev/ThreadsEventPreview').then(({ ThreadsEventPreview }) => root.render(<ThreadsEventPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'create-meetup') {
  // ?preview=create-meetup — обновлённый UI/UX создания Сходки (Шаг 1, Своя идея, По шаблону)
  import('./dev/CreateMeetupPreview').then(({ CreateMeetupPreview }) => root.render(<CreateMeetupPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'anya-weekly') {
  // ?preview=anya-weekly — еженедельная карточка Ани вверху «Сходок»
  import('./dev/AnyaWeeklyPreview').then(({ AnyaWeeklyPreview }) => root.render(<AnyaWeeklyPreview />));
} else if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'five-prize') {
  // ?preview=five-prize — приз-вопрос победителя в «Крестиках-Ноликах»
  import('./dev/FivePrizePreview').then(({ FivePrizePreview }) => root.render(<FivePrizePreview />));
} else if (new URLSearchParams(telegramService.getInitData()).get('start_param') === 'ny2027') {
  // Avoid starting the map, chat polling and feeds while the visitor reads a letter.
  // Authentication, eligibility and letter selection are checked on the server.
  telegramService.init();
  const openApp = () => root.render(<App />);
  const openLetter = async () => {
    root.render(<div className="fixed inset-0 bg-zine-paper flex items-center justify-center">
      <div className="w-64 h-40 rounded-2xl bg-zine-card animate-pulse" aria-label="Открываю письмо" />
    </div>);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const [{newYearLetter}, {default: Letter}] = await Promise.all([
        api.getHolidayLetter(controller.signal), import('./newYear/NewYearStory')
      ]);
      if (!newYearLetter) return openApp();
      root.render(<Letter preview={newYearLetter} onClose={() => telegramService.close()} />);
    } catch {
      root.render(<div className="fixed inset-0 bg-zine-paper text-zine-ink flex flex-col gap-5 items-center justify-center p-5">
        <p>Письмо пока не открылось. Попробуем ещё раз?</p>
        <button className="min-h-12 rounded-full bg-zine-ink text-zine-paper px-6 active:scale-[0.98] transition-transform" onClick={openLetter}>Открыть письмо</button>
        <button className="min-h-12 active:scale-[0.98] transition-transform" onClick={openApp}>Перейти в ГУЛЯЙ!</button>
      </div>);
    } finally {
      clearTimeout(timeout);
    }
  };
  void openLetter();
} else {
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

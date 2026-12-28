import { Letter, UpdateButton, actionLabels } from '../announcements/Update';
import type { UpdateTarget } from '../services/api';
import { friendshipTitle } from '../texts/friendshipNews';
import React, { useState } from 'react';
import { useFund } from '../components/common/FundBar';
import { Pechka, moodFor } from '../components/ui/Pechka';
import { ArrowLeft } from 'lucide-react';
import { useBackButton } from '../hooks/useTelegram';
import { NewsItem, serverUrl } from '../services/api';
import { telegramService } from '../services/telegram';
import { PhotoLightbox } from '../components/common/PhotoLightbox';
import { SHELTERS_URL } from '../config/donate';

/**
 * «Новости проекта»: посты автора (пишет боту командой /news), в том числе отчёты о донатах
 */
export const NewsScreen: React.FC<{ news: NewsItem[]; onOpenUpdate: (target:UpdateTarget)=>void; contactEnabled:boolean; isLoading: boolean; onOpenDonate: () => void; onBack: () => void }> = ({
  news, onOpenUpdate, contactEnabled,
  isLoading,
  onOpenDonate,
  onBack
}) => {
  const month = useFund()?.month;
  const filled = month ? Math.min(100, Math.round(100 * month.raised / Math.max(1, month.goal))) : null;
  const [openedPhoto, setOpenedPhoto] = useState<{ photos: string[]; index: number } | null>(null);
  useBackButton(onBack); // в Telegram — нативная «Назад», своя стрелка только в браузере

  const featured = news.find(n => n.announcement && Date.parse(n.announcement.until) > Date.now());
  const ordered = featured ? [featured,...news.filter(n=>n.id!==featured.id)] : news;
  const actionFor = (item: NewsItem) => item.announcement && Object.hasOwnProperty.call(actionLabels,item.announcement.target) && item.announcement.target !== 'news' &&
                  (item.announcement.target !== 'contact' || contactEnabled) &&
                  <div className="my-3"><UpdateButton target={item.announcement.target} open={onOpenUpdate}/></div>;
  const resources = <>
        <section className="p-4 rounded-zine bg-zine-cardElevated border border-zine-border">
          <div className="flex items-center gap-3">
            <Pechka mood={moodFor(filled)} size={64} className="shrink-0" />
            <div>
              <h2 className="font-serif font-bold text-zine-ink">ГУЛЯЙ-Печка</h2>
              <p className="text-sm2 text-zine-inkMuted">Ты помогаешь развитию дружбы, знакомств и сходок.</p>
              {filled !== null && <p className="mt-1 text-sm2 font-semibold text-zine-terracotta">Цель месяца собрана на {filled}%</p>}
            </div>
          </div>
          <button onClick={onOpenDonate} className="mt-3 min-h-11 w-full rounded-zine-sm bg-zine-terracotta text-white font-bold active:scale-[0.98] transition-transform">
            Поддержать ГУЛЯЙ! 🍩
          </button>
        </section>

        {/* Переводы приютам: список, который составили вместе (раньше был в окне доната) */}
        <button
          onClick={() => telegramService.openLink(SHELTERS_URL)}
          className="w-full p-4 rounded-zine bg-zine-card flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="text-[28px] leading-none">🐾</span>
          <span className="flex-1">
            <span className="block text-body font-bold text-zine-ink">Список приютов и волонтёров</span>
            <span className="block text-sm2 text-zine-inkMuted">Составили вместе. Переводы идут им, помогать можно и напрямую</span>
          </span>
        </button>

  </>;
  return (
    <div className="flex flex-col h-full w-full bg-zine-paper overflow-hidden">
      <header className="shrink-0 px-5 pt-5 pb-3">
        <div className="flex items-center gap-1">
          <button onClick={onBack} aria-label="Назад" className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-zine-ink cursor-pointer">
            <ArrowLeft size={24} />
          </button>
          <h1 className="font-serif font-bold text-display text-zine-ink">Новости проекта</h1>
        </div>
        <p className="mt-1 text-body text-zine-inkMuted">Что нового в «ГУЛЯЙ!»</p>
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-6 space-y-4">
        {!featured && resources}
        {news.length === 0 ? (
          <div className="mt-2 p-8 rounded-zine bg-zine-card text-center">
            <div className="text-[44px] mb-3">📰</div>
            <h3 className="font-serif font-bold text-title text-zine-ink mb-2">{isLoading ? 'Загружаем…' : 'Новостей пока нет'}</h3>
            {!isLoading && <p className="text-body text-zine-inkMuted">Скоро здесь появятся новости проекта и отчёты о донатах.</p>}
          </div>
        ) : (
          ordered.map((item) => (
            <React.Fragment key={item.id}>
            <article className="rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-sm overflow-hidden">
              {item.photos.length > 0 && (
                <div className={`grid gap-0.5 ${item.photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {item.photos.map((photo, i) => (
                    <button
                      key={photo}
                      type="button"
                      onClick={() => {
                        telegramService.haptic('light');
                        setOpenedPhoto({ photos: item.photos.map(serverUrl), index: i });
                      }}
                      onTouchStart={(e) => {
                        if (e.touches.length >= 2) {
                          e.stopPropagation();
                          telegramService.haptic('light');
                          setOpenedPhoto({ photos: item.photos.map(serverUrl), index: i });
                        }
                      }}
                      className="cursor-zoom-in"
                    >
                      <img
                        src={serverUrl(photo)}
                        alt={`Фото ${i + 1}`}
                        loading="lazy"
                        className={`w-full object-cover bg-zine-card ${item.photos.length > 1 ? 'aspect-square' : 'max-h-[420px]'}`}
                      />
                    </button>
                  ))}
                </div>
              )}
              <div className="p-4">
                <p className="text-cap font-semibold text-zine-inkMuted">{formatNewsDate(item.createdAt)}</p>
                {item.announcement && item.text.startsWith('💌 ') && item.text.indexOf('\n') === item.text.indexOf('\n\n') ? <>
                  <div className="mt-2 flex gap-2 items-center">
                    <Letter/><h2 className="font-serif font-bold text-[21px] leading-tight">{item.text.split('\n')[0].replace('💌 ', '')}</h2>
                  </div>
                  <p className="mt-3 text-body text-zine-ink whitespace-pre-line break-words">{linkify(item.text.split('\n\n')[1] || '')}</p>
                  {actionFor(item)}
                  <p className="text-body text-zine-ink whitespace-pre-line break-words">{linkify(item.text.split('\n\n').slice(2).join('\n\n'))}</p>
                </> : <>{item.text && <p className="mt-2 text-body text-zine-ink whitespace-pre-line break-words">{linkify(item.text)}</p>}{actionFor(item)}</>}
                {item.text?.trimStart().startsWith(friendshipTitle) && (
                  <button type="button" className="mt-3 min-h-12 px-3 w-full rounded-zine-sm bg-zine-terracotta text-white font-bold active:scale-[0.98]"
                    onClick={() => { telegramService.haptic('medium'); telegramService.shareApp(); }}>
                    Помочь Мише и своему городу
                  </button>
                )}
              </div>
            </article>
            {item===featured && resources}
            </React.Fragment>
          ))
        )}
      </main>

      {/* Фото крупно */}
      {openedPhoto && (
        <PhotoLightbox
          photos={openedPhoto.photos}
          index={openedPhoto.index}
          alt="Фото"
          onClose={() => setOpenedPhoto(null)}
        />
      )}
    </div>
  );
};

const formatNewsDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

// Ссылки в тексте новости делаем нажимаемыми
const linkify = (text: string) =>
  text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={i}
        href={part}
        onClick={(e) => {
          e.preventDefault();
          telegramService.openLink(part);
        }}
        className="text-zine-terracotta underline"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );

export default NewsScreen;

import { LiveStatusText, useLiveStatus } from './LiveStatus';
import { useAnalyticsView } from '../../analytics/hooks';
import { QuestionnaireSummary } from '../../profile/QuestionnaireSummary';
import { SharedPeopleAnswers } from '../people/SharedPeopleAnswers';
import { MeetupExperience } from './MeetupExperience';
import React, { useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { UserProfile, ActivityGoal, goalsOf, commonGoalIds, GOES_WITH, EMPATH, isVentingNow, isAvailableNow, formatTime } from '../../types';
import { ReactionButtons, ChatButton, ReactionType } from './Reactions';
import { BottomSheet } from '../ui/BottomSheet';
import { PhotoLightbox } from './PhotoLightbox';
import { PhoenixWingButton } from '../plaster/AnyaPlasterOverlay';
import type { PlasterTabKey } from '../../types';
import { ReportSheet, SafetyTipsSheet } from './ReportSheet';
import { photoSrc } from './PhotoPicker';
import { telegramService } from '../../services/telegram';
import { BUDDY_TEXTS } from '../../texts/buddies';
import { HELLO_TEXTS, DUEL_TEXTS } from '../../texts/hello';

interface UserBottomSheetProps {
  user: UserProfile;
  myGoals?: ActivityGoal[]; // чтобы подсветить общие интересы
  onClose: () => void;
  onReact: (user: UserProfile, type: ReactionType) => Promise<unknown> | void;
  onReported: (user: UserProfile) => void;
  // «На связи»: те же поводы заговорить, что и на карточке в «Людях». Шторку закрываем, открывается следующая
  onGoTogether?: (user: UserProfile) => void;
  onHello?: (user: UserProfile) => void;
  onDuel?: (user: UserProfile) => void;
  onOpenPlaster?: (user: UserProfile, tab: PlasterTabKey) => void;
  onOpenWingInfo?: () => void;
}

export const formatDistance = (meters?: number) => {
  if (!meters) return null;
  return meters < 1000 ? `${Math.round(meters / 50) * 50 || 50} м` : `${(meters / 1000).toFixed(1).replace('.', ',')} км`;
};

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h4 className="mb-2 text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{children}</h4>
);

/**
 * Анкета человека во всплывающей шторке (с карты и из ленты):
 * фото с именем, статусы, общее со мной, о себе, интересы; кнопки 👋 / «Написать» закреплены внизу
 */
export const UserBottomSheet: React.FC<UserBottomSheetProps> = ({ user, myGoals, onClose, onReact, onReported, onGoTogether, onHello, onDuel, onOpenPlaster, onOpenWingInfo }) => {
  useAnalyticsView('gulyai_person_opened', user.telegramId);
  const liveStatus = useLiveStatus(user.liveStatus);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isTipsOpen, setIsTipsOpen] = useState(false);

  const common = new Set(commonGoalIds(user, myGoals));
  // Общие интересы — первыми
  const goals = goalsOf(user).sort((a, b) => Number(common.has(b.id)) - Number(common.has(a.id)));
  const commonGoals = goals.filter((g) => common.has(g.id));
  const distance = formatDistance(user.distanceMeters);
  const gallery = [user.avatarUrl, ...(user.photos || []).map(photoSrc)];
  const [photoIndex, setPhotoIndex] = useState(0);
  const galleryRef = useRef<HTMLDivElement>(null);
  // Тап по краю фото (25%) листает, по центру или при одном фото открывает на весь экран
  const onGalleryTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = galleryRef.current;
    if (!el) return;
    if (gallery.length < 2) {
      telegramService.haptic('light');
      setPhotoOpen(true);
      return;
    }
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const step = x < 0.25 ? -1 : x > 0.75 ? 1 : 0;
    if (!step) {
      telegramService.haptic('light');
      setPhotoOpen(true);
      return;
    }
    telegramService.haptic('selection');
    const next = (photoIndex + step + gallery.length) % gallery.length;
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  };
  const goesWith = user.goesWith && GOES_WITH[user.goesWith];

  const then = (action?: (u: UserProfile) => void) =>
    action &&
    (() => {
      telegramService.haptic('selection');
      onClose();
      action(user);
    });
  const goTogether = then(onGoTogether);
  const hello = then(onHello);
  const duel = then(onDuel);
  // Как на карточке «На связи»: главная кнопка «Написать» в чат (+ игра, если включена)
  const matchButtons = (
    <div className="flex items-center gap-2">
      <ChatButton user={user} onOpenChat={hello} className="flex-1" />
      {duel && (
        <button
          type="button"
          onClick={duel}
          className="h-12 px-4 shrink-0 rounded-zine-sm bg-zine-mustard/20 text-zine-ink text-sm2 font-bold flex items-center justify-center cursor-pointer active:scale-[0.98] transition-transform"
        >
          {DUEL_TEXTS.btn}
        </button>
      )}
    </div>
  );

  return (
    <BottomSheet
      onClose={onClose}
      footer={user.isMatch ? matchButtons : <ReactionButtons user={user} onReact={onReact} />}
    >
      {photoOpen && (
        <PhotoLightbox
          photos={gallery.filter(Boolean)}
          index={photoIndex}
          alt={user.firstName}
          onIndexChange={(nextIdx) => {
            setPhotoIndex(nextIdx);
            const el = galleryRef.current;
            if (el) el.scrollTo({ left: nextIdx * el.clientWidth, behavior: 'auto' });
          }}
          onClose={() => setPhotoOpen(false)}
        />
      )}
      {/* Фото с именем поверх */}
      <div className="relative -mt-1 rounded-zine overflow-hidden bg-zine-card">
        {/* Главное фото и ещё до 5: листаются пальцем и тапом по краям */}
        <div
          ref={galleryRef}
          onClick={onGalleryTap}
          onTouchStart={(e) => {
            if (e.touches.length >= 2) {
              e.stopPropagation();
              telegramService.haptic('light');
              setPhotoOpen(true);
            }
          }}
          className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar cursor-zoom-in"
          onScroll={(e) => setPhotoIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {/* Без loading="lazy": в горизонтальной ленте «ленивые» фото начинают грузиться, только когда до них долистали */}
          {gallery.map((src) => (
            <img key={src} src={src} alt={user.firstName} className="w-full shrink-0 snap-center aspect-[4/5] max-h-[52vh] object-cover object-[center_35%]" />
          ))}
        </div>
        {gallery.length > 1 && (
          <div className="absolute top-2 inset-x-3 flex gap-1 pointer-events-none" aria-hidden>
            {gallery.map((src, i) => (
              <span key={src} className={`h-1 flex-1 rounded-full ${i === photoIndex ? 'bg-white' : 'bg-white/45'}`} />
            ))}
          </div>
        )}
        <div className="absolute top-4 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
          <div>{isAvailableNow(user) ? <span className="inline-block px-3 py-1 rounded-full bg-zine-sage text-white text-sm2 font-bold">⚡ Могу сейчас</span> : user.isMatch ? <span className="inline-block px-3 py-1 rounded-full bg-zine-sage text-white text-sm2 font-bold">🤝 На связи</span> : user.likedMe ? <span className="inline-block px-3 py-1 rounded-full bg-zine-ink text-zine-paper text-sm2 font-bold">👋 Хочет пообщаться</span> : null}</div>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-4 pt-16 pb-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white pointer-events-none">
          {liveStatus && <div className="mb-2.5"><LiveStatusText status={liveStatus} onPhoto /></div>}
          <h3 className="font-serif font-bold text-display leading-tight flex items-center gap-1.5">
            <span>
              {user.firstName}
              {user.age ? <span className="font-sans font-medium text-white/85">, {user.age}</span> : null}
            </span>
            {user.anyaPlaster?.hasOpennessWing && onOpenWingInfo && (
              <span className="pointer-events-auto">
                <PhoenixWingButton onClick={() => onOpenWingInfo()} size={22} />
              </span>
            )}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm2 text-white/85">
            <MapPin size={16} className="shrink-0" />
            <span className="truncate">
              {user.isTourist
                ? user.cityId && user.cityId !== 'minsk'
                  ? `В гостях (${user.cityName || 'Беларусь'})`
                  : 'В Минске проездом'
                : user.areaName || user.cityName || 'Минск'}
              {distance && ` · ${distance}`}
            </span>
          </p>
          <MeetupExperience user={user} className="mt-2" />
        </div>
      </div>

      {/* Статусы «прямо сейчас» */}
      {isAvailableNow(user) && (
        <p className="mt-3 p-3 rounded-zine-sm bg-[#2FA36B]/15 text-body text-zine-ink">
          <b>⚡ Могу сейчас</b> · до {formatTime(user.availableUntil)}. Можно встретиться прямо сегодня.
        </p>
      )}
      {isVentingNow(user) && (
        <p className="mt-3 p-3 rounded-zine-sm bg-zine-blush/20 text-body text-zine-ink">
          <b>🫂 Хочется поныть</b> · до {formatTime(user.ventUntil)}. Передай 👋, можно поддержать без советов и оценок.
        </p>
      )}

      {(user.isBuddy || user.isGuide || user.isEmpath || user.activeRecently) && <div className="mt-3 flex flex-wrap items-center gap-2">
        {user.isBuddy && <span className="text-sm2 font-bold rounded-full bg-zine-mustard/20 border border-zine-mustard/40 text-zine-ink px-3 py-2">🌟 Бадди ГУЛЯЙ!</span>}
        {user.isGuide && <span className="text-sm2 rounded-full bg-zine-card px-3 py-2">🧭 Покажу город</span>}
        {user.isEmpath && <span className="text-sm2 rounded-full bg-zine-card px-3 py-2">🫶 Эмпат</span>}
        {user.activeRecently && <span className="w-full text-cap text-zine-inkMuted">Недавно в приложении</span>}
      </div>}

      {user.mutualSerious && (
        <div className="mt-3 p-3 rounded-zine-sm bg-[#C77D86]/15 border border-[#C77D86]/35 text-body text-zine-ink space-y-1">
          <p>
            <b>❤️ Вы оба открыты к серьёзным отношениям</b> - это видите только вы вдвоём.
          </p>
          {user.anyaPlaster?.seriousFacet && (
            <p className="text-sm2 text-zine-ink/90">{user.anyaPlaster.seriousFacet}</p>
          )}
        </div>
      )}

      {user.anyaPlaster && onOpenPlaster && (
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('light');
            onOpenPlaster(user, 'vibe');
          }}
          className="mt-3 w-full text-left p-3.5 rounded-zine bg-zine-cardElevated border border-zine-terracotta/30 shadow-zine-sm flex items-center gap-3 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <span className="w-10 h-10 rounded-xl bg-zine-terracotta/12 flex items-center justify-center text-xl shrink-0">🩹</span>
          <span className="flex-1 min-w-0">
            <span className="block text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
              Узнай мои ценности и границы
            </span>
            <span className="block font-serif font-bold italic text-[15.5px] text-zine-ink truncate mt-0.5">
              {user.anyaPlaster.plasterPhrase}
            </span>
            <span className="mt-1 flex items-center gap-1.5 text-cap text-zine-inkMuted">
              <span className="inline-block w-2 h-2 rounded-full bg-[#DF6440]" /> Мой вайб
              {user.anyaPlaster.unmasked?.include && (
                <>
                  <span className="inline-block w-2 h-2 rounded-full bg-[#6E9475] ml-1" /> Я без маски
                </>
              )}
              <span className="inline-block w-2 h-2 rounded-full bg-[#E2A83E] ml-1" /> Ключ ко мне
            </span>
          </span>
          <span className="text-zine-terracotta font-extrabold text-lg shrink-0">→</span>
        </button>
      )}

      {commonGoals.length > 0 && (
        <p className="mt-3 p-3 rounded-zine-sm bg-zine-mustard/15 text-body text-zine-ink">
          <b>✨ У вас общее:</b> {commonGoals.map((g) => `${g.emoji} ${g.label.toLowerCase()}`).join(', ')}
        </p>
      )}
      <SharedPeopleAnswers answers={user.sharedAnswers} />

      {user.bio && (
        <section className="mt-5">
          <SectionTitle>О себе</SectionTitle>
          <p className="text-body text-zine-ink whitespace-pre-line">{user.bio}</p>
        </section>
      )}

      {goesWith && <p className="mt-4 text-body">{goesWith.emoji} Обычно хожу: <b>{goesWith.label.toLowerCase()}</b></p>}
      <QuestionnaireSummary value={user.questionnaire} fallbackActivities={goals} />

      {user.isGuide && (
        <section className="mt-5 p-4 rounded-zine-sm bg-zine-sky/10 border border-zine-sky/25">
          <p className="text-body font-bold text-zine-ink">🧭 Покажу город</p>
          <p className="mt-1 text-body text-zine-ink">{user.guideAbout || `С радостью покажу ${user.cityName || 'свой город'} гостям.`}</p>
          <p className="mt-2 text-sm2 text-zine-inkMuted">Бесплатно. Обо всех условиях договаривайтесь лично.</p>
        </section>
      )}

      {!user.isMatch && (
        <p className="mt-5 text-sm2 text-zine-inkMuted">
          Нажми 👋. Если человек ответит тем же, вы окажетесь «На связи» и сможете написать друг другу.
        </p>
      )}

      {/* Безопасность */}
      <div className="mt-4 pt-3 border-t border-zine-border flex items-center justify-between gap-2">
        <button onClick={() => setIsTipsOpen(true)} className="h-11 px-1 text-sm2 font-semibold text-zine-inkMuted cursor-pointer">
          🛡 Советы для встречи
        </button>
        <button onClick={() => setIsReportOpen(true)} className="h-11 px-1 text-sm2 font-semibold text-zine-danger cursor-pointer">
          ⚠️ Пожаловаться
        </button>
      </div>

      {isTipsOpen && <SafetyTipsSheet onClose={() => setIsTipsOpen(false)} />}
      {isReportOpen && (
        <ReportSheet
          targetType="user"
          targetId={user.telegramId}
          targetName={user.firstName}
          onClose={() => setIsReportOpen(false)}
          onReported={() => onReported(user)}
        />
      )}
    </BottomSheet>
  );
};

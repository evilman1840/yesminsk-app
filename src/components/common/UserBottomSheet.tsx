import { ui } from '../../i18n/translate';
import { LiveStatusText, useLiveStatus } from './LiveStatus';
import { useAnalyticsView } from '../../analytics/hooks';
import { QuestionnaireSummary } from '../../profile/QuestionnaireSummary';
import { SharedPeopleAnswers } from '../people/SharedPeopleAnswers';
import { MeetupExperience } from './MeetupExperience';
import { attendanceBadge, attendedLabel } from '../../texts/meetupExperience';
import { invitationBadge } from '../../texts/belarus';
import React, { useRef, useState } from 'react';
import { PersonCities, isCityWave, cityWaveBadge } from '../people/PeopleCities';
import {
  UserProfile,
  ActivityGoal,
  goalsOf,
  commonGoalIds,
  GOES_WITH,
  isVentingNow,
  isAvailableNow,
  formatTime
} from '../../types';
import { ReactionButtons, ChatButton, ReactionType } from './Reactions';
import { BottomSheet } from '../ui/BottomSheet';
import { PhotoLightbox } from './PhotoLightbox';
import { PhoenixWingButton } from '../plaster/AnyaPlasterOverlay';
import { LookBadge, LookPatch, useDisplayedLook } from '../../plus/Look';
import type { PlasterTabKey } from '../../types';
import { ReportSheet, SafetyTipsSheet } from './ReportSheet';
import { photoSrc } from './PhotoPicker';
import { telegramService } from '../../services/telegram';
import { DUEL_TEXTS } from '../../texts/hello';

interface UserBottomSheetProps {
  onOfficialMessage?: () => void;
  user: UserProfile;
  fromInbox?: boolean;
  myGoals?: ActivityGoal[];
  onClose: () => void;
  onReact: (user: UserProfile, type: ReactionType) => Promise<unknown> | void;
  onReported: (user: UserProfile) => void;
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

/** The fitting room renders the same first photo, labels and name without gallery gestures. */
export function ProfileCover({ user, gallery, galleryRef, photoIndex = 0, onGalleryTap, setPhotoOpen,
  setPhotoIndex, onOpenWingInfo, plasterUiActive = true }: {
  user: UserProfile;
  gallery: string[];
  galleryRef?: React.RefObject<HTMLDivElement>;
  photoIndex?: number;
  onGalleryTap?: React.MouseEventHandler<HTMLDivElement>;
  setPhotoOpen?: (open: boolean) => void;
  setPhotoIndex?: (index: number) => void;
  onOpenWingInfo?: () => void;
  plasterUiActive?: boolean;
}) {
  const look = useDisplayedLook(user);
  const liveStatus = useLiveStatus(user.liveStatus);
  return (
    <div className="profile-cover relative -mt-1 rounded-zine overflow-hidden bg-zine-card">
      <div
        ref={galleryRef}
        onClick={onGalleryTap}
        onTouchStart={(e) => {
          if (setPhotoOpen && e.touches.length >= 2) {
            e.stopPropagation();
            telegramService.haptic('light');
            setPhotoOpen(true);
          }
        }}
        className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar cursor-zoom-in"
        onScroll={(e) => setPhotoIndex?.(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {(galleryRef ? gallery : gallery.slice(0, 1)).map((src) => (
          <img
            key={src}
            src={src}
            alt={user.firstName}
            className="w-full shrink-0 snap-center aspect-[4/5] max-h-[52vh] object-cover object-[center_35%]"
          />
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
        <div>
          {isCityWave(user) ? (
            <span className={`inline-block px-3 py-1 rounded-full text-sm2 font-bold ${cityWaveBadge.cls}`}>{ui(cityWaveBadge.text)}</span>
          ) : isAvailableNow(user) ? (
            <span className="inline-block px-3 py-1 rounded-full bg-zine-sage text-white text-sm2 font-bold">
              ⚡ Могу сейчас
            </span>
          ) : user.isMatch ? (
            <span className="inline-block px-3 py-1 rounded-full bg-zine-sage text-white text-sm2 font-bold">
              🤝 На связи
            </span>
          ) : user.likedMe ? (
            <span className="inline-block px-3 py-1 rounded-full bg-zine-ink text-zine-paper text-sm2 font-bold">
              👋 Хочет пообщаться
            </span>
          ) : null}
        </div>
        {photoIndex === 0 && look && <LookBadge look={look} />}
      </div>
      <div className="absolute inset-x-0 bottom-0 px-4 pt-16 pb-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white pointer-events-none">
        {photoIndex === 0 && look && <LookPatch look={look} user={user} />}
        {liveStatus && (
          <div className="mb-2.5">
            <LiveStatusText status={liveStatus} onPhoto />
          </div>
        )}
        <h3 className="font-serif font-bold text-display leading-tight flex items-center gap-1.5">
          <span>
            {user.firstName}
            {user.age ? <span className="font-sans font-medium text-white/85">, {user.age}</span> : null}
          </span>
          {user.anyaPlaster?.hasOpennessWing && onOpenWingInfo && (
            <span className="pointer-events-auto">
              <PhoenixWingButton onClick={() => onOpenWingInfo()} size={24} />
            </span>
          )}
        </h3>
        <PersonCities user={user} full />
        {!plasterUiActive && <MeetupExperience user={user} className="mt-2" />}
      </div>
    </div>
  );
}

/**
 * Подробная анкета человека во всплывающей шторке (с карты и из ленты).
 * При активном режиме пластыря показывает:
 * - Компактные эмодзи-значки сходок и ролей с расшифровкой по клику
 * - Обновлённый блок «Узнай мои ценности и границы» с однострочными вкладками
 * - Единый компактный блок «У вас общее» (объединяет общие интересы и совпавшие ответы анкеты)
 */
export const UserBottomSheet: React.FC<UserBottomSheetProps> = ({
  user,
  fromInbox,
  myGoals,
  onClose,
  onReact,
  onOfficialMessage,
  onReported,
  onGoTogether: _onGoTogether,
  onHello,
  onDuel,
  onOpenPlaster,
  onOpenWingInfo
}) => {
  useAnalyticsView('gulyai_person_opened', user.telegramId);
  useAnalyticsView(fromInbox ? 'gulyai_inbox_profile_opened' : null, user.telegramId, { screen: 'people' });
  const [photoOpen, setPhotoOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isTipsOpen, setIsTipsOpen] = useState(false);
  const [activeEmojiBadgeKey, setActiveEmojiBadgeKey] = useState<string | null>(null);

  const plasterUiActive = Boolean(onOpenPlaster || onOpenWingInfo || user.anyaPlaster);

  const common = new Set(commonGoalIds(user, myGoals));
  const goals = goalsOf(user).sort((a, b) => Number(common.has(b.id)) - Number(common.has(a.id)));
  const commonGoals = goals.filter((g) => common.has(g.id));

  const gallery = [user.avatarUrl, ...(user.photos || []).map(photoSrc)];
  const [photoIndex, setPhotoIndex] = useState(0);
  const galleryRef = useRef<HTMLDivElement>(null);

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
  const hello = then(onHello);
  const duel = then(onDuel);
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

  // Полочка органичных эмодзи-значков (сходки, организатор, поддержка ГУЛЯЙ!, награды, бадди, эмпат, гид)
  const attended = user.attendedCount || 0;
  const hosted = user.hostedCount || 0;
  const invited = user.invitedCount || 0;
  const invAward = invitationBadge(invited);
  const attStep = attended > 0 ? attendanceBadge(attended) : null;

  const emojiBadges: { key: string; short: string; note: string }[] = [];
  if (attStep && attended > 0) {
    emojiBadges.push({
      key: 'attended',
      short: `${attStep.emoji} ${attended}`,
      note: `${attStep.emoji} ${attStep.label} · ${attendedLabel(attended)}`
    });
  }
  if (hosted > 0) {
    const hEmoji = user.hostActive ? '🔥' : '🌱';
    emojiBadges.push({
      key: 'hosted',
      short: `${hEmoji} ${hosted}`,
      note: `${hEmoji} ${user.hostActive ? 'Майстар Сходак' : 'Организатор сходок'} · проведено встреч: ${hosted}`
    });
  }
  if (user.isSupporter) {
    emojiBadges.push({
      key: 'supporter',
      short: '🍩',
      note: '🍩 Кормлю ГУЛЯЙ-Печку - поддерживает проект донатом'
    });
  }
  if (invAward) {
    const medalEmoji = Array.from(invAward.label)[0] || '🤗';
    emojiBadges.push({
      key: 'invited',
      short: medalEmoji,
      note: `${invAward.label} - ${invAward.text}`
    });
  }
  if (user.isBuddy) {
    emojiBadges.push({
      key: 'buddy',
      short: '🌟',
      note: '🌟 Бадди ГУЛЯЙ! - помогает новичкам освоиться на встречах'
    });
  }
  if (user.isEmpath) {
    emojiBadges.push({
      key: 'empath',
      short: '🫶',
      note: '🫶 Эмпат - умеет бережно выслушать и поддержать без оценок'
    });
  }
  if (user.isGuide) {
    emojiBadges.push({
      key: 'guide',
      short: '🧭',
      note: '🧭 Покажу город · бесплатно покажет любимые места'
    });
  }
  const activeEmojiBadge = emojiBadges.find((b) => b.key === activeEmojiBadgeKey) || null;

  // Единый компактный список совпадений («У вас общее» + «Совпало в анкетах» вместе)
  const unifiedMatches: { key: string; text: string; highlight: boolean }[] = [
    ...commonGoals.map((g) => ({
      key: `goal-${g.id}`,
      text: `${g.emoji} ${g.label}`,
      highlight: true
    })),
    ...(user.sharedAnswers?.topics || []).map((t) => ({
      key: `topic-${t}`,
      text: `💬 ${t}`,
      highlight: false
    })),
    ...(user.sharedAnswers?.companySizes || []).map((c) => ({
      key: `comp-${c}`,
      text: `👥 ${c}`,
      highlight: false
    })),
    ...(user.sharedAnswers?.budget || []).map((b) => ({
      key: `budget-${b}`,
      text: `🎟️ ${b}`,
      highlight: false
    }))
  ];

  const plasterChapters: {
    key: PlasterTabKey;
    label: string;
    dot: string;
    glyph: string;
    activeBg: string;
    activeText: string;
  }[] = [];
  if (user.anyaPlaster?.vibe && user.anyaPlaster.vibe.visible !== false) {
    plasterChapters.push({
      key: 'vibe',
      label: 'Мой вайб',
      dot: '#EF7E5A',
      glyph: '✦',
      activeBg: 'linear-gradient(160deg, #EC7754 0%, #CC4B2A 100%)',
      activeText: '#FFFDF9'
    });
  }
  if (user.anyaPlaster?.unmasked?.include && user.anyaPlaster.unmasked.visible !== false) {
    plasterChapters.push({
      key: 'unmasked',
      label: 'Я без маски',
      dot: '#8EB693',
      glyph: '🩹',
      activeBg: 'linear-gradient(160deg, #84AD89 0%, #58815E 100%)',
      activeText: '#FFFDF9'
    });
  }
  if (user.anyaPlaster?.key && user.anyaPlaster.key.visible !== false) {
    plasterChapters.push({
      key: 'key',
      label: 'Ключ ко мне',
      dot: '#F9CE69',
      glyph: '🗝',
      activeBg: 'linear-gradient(160deg, #F8CB64 0%, #DD9E27 100%)',
      activeText: '#24170B'
    });
  }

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

      <ProfileCover user={user} gallery={gallery} galleryRef={galleryRef} photoIndex={photoIndex}
        onGalleryTap={onGalleryTap} setPhotoOpen={setPhotoOpen} setPhotoIndex={setPhotoIndex}
        onOpenWingInfo={onOpenWingInfo} plasterUiActive={plasterUiActive} />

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

      {/* В новом дизайне: компактная полочка эмодзи-значков с пояснением по нажатию */}
      {plasterUiActive ? (
        (emojiBadges.length > 0 || user.activeRecently) && (
          <div className="mt-3 space-y-2">
            {emojiBadges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {emojiBadges.map((b) => {
                  const expanded = activeEmojiBadgeKey === b.key;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      aria-expanded={expanded}
                      aria-label={b.note}
                      onClick={() => {
                        telegramService.haptic('light');
                        setActiveEmojiBadgeKey((prev) => (prev === b.key ? null : b.key));
                      }}
                      className={`min-h-[36px] px-3 rounded-full border text-[13.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-all ${
                        expanded
                          ? 'bg-zine-mustard/22 border-zine-terracotta/55 text-zine-ink'
                          : 'bg-zine-cardElevated border-zine-border text-zine-ink shadow-zine-sm'
                      }`}
                    >
                      {b.short}
                    </button>
                  );
                })}
                {user.activeRecently && (
                  <span className="ml-1 text-cap font-semibold text-zine-inkMuted">Недавно онлайн</span>
                )}
              </div>
            )}
            {!emojiBadges.length && user.activeRecently && (
              <p className="text-cap font-semibold text-zine-inkMuted">Недавно в приложении</p>
            )}
            {activeEmojiBadge && (
              <div className="rounded-2xl bg-zine-mustard/14 border border-zine-mustard/45 px-3 py-2 text-sm2 font-semibold text-zine-ink flex items-center justify-between gap-2">
                <span>{activeEmojiBadge.note}</span>
                <button
                  type="button"
                  onClick={() => setActiveEmojiBadgeKey(null)}
                  aria-label="Скрыть подсказку"
                  className="text-zine-inkMuted text-cap font-bold px-1.5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        )
      ) : (
        (user.isBuddy || user.isGuide || user.isEmpath || user.activeRecently) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {user.isBuddy && (
              <span className="text-sm2 font-bold rounded-full bg-zine-mustard/20 border border-zine-mustard/40 text-zine-ink px-3 py-2">
                🌟 Бадди ГУЛЯЙ!
              </span>
            )}
            {user.isGuide && <span className="text-sm2 rounded-full bg-zine-card px-3 py-2">🧭 Покажу город</span>}
            {user.isEmpath && <span className="text-sm2 rounded-full bg-zine-card px-3 py-2">🫶 Эмпат</span>}
            {user.activeRecently && <span className="w-full text-cap text-zine-inkMuted">Недавно в приложении</span>}
          </div>
        )
      )}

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

      {/* Вариант А2: 3 равноправные кнопки со стрелкой «›» без авто-заливки, чтобы сразу читалась кликабельность */}
      {user.anyaPlaster && onOpenPlaster && (
        <section className="mt-3 rounded-zine bg-zine-cardElevated border border-zine-terracotta/35 p-3.5 space-y-2.5 shadow-zine-sm">
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onOpenPlaster(user, plasterChapters[0]?.key || 'vibe');
            }}
            className="w-full text-left flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-transform"
          >
            <div className="min-w-0">
              <span className="block text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
                🩹 Узнай мои ценности и границы
              </span>
              <span className="block font-serif font-bold italic text-[16px] leading-snug text-zine-ink mt-0.5">
                {user.anyaPlaster.plasterPhrase}
              </span>
            </div>
          </button>

          {plasterChapters.length > 0 && (
            <div className="flex items-center gap-1.5">
              {plasterChapters.map((ch) => {
                const compactLabel =
                  plasterChapters.length >= 3 && ch.key === 'unmasked'
                    ? 'Без маски'
                    : plasterChapters.length >= 3 && ch.key === 'key'
                    ? 'Ключ'
                    : ch.label;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onOpenPlaster(user, ch.key);
                    }}
                    className="flex-[1_1_auto] min-w-0 h-9 px-2 rounded-xl bg-zine-card border border-zine-border hover:border-zine-terracotta/45 text-[11.8px] font-extrabold tracking-[-0.015em] text-zine-ink whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97] transition-all"
                  >
                    <span
                      aria-hidden="true"
                      className="w-[6.5px] h-[6.5px] rounded-full shrink-0"
                      style={{ background: ch.dot }}
                    />
                    <span>{compactLabel}</span>
                    <span aria-hidden="true" className="text-zine-terracotta font-black text-[13px] leading-none">
                      ›
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Единый современный блок «У вас общее» вместо двух разрозненных блоков */}
      {plasterUiActive ? (
        unifiedMatches.length > 0 && (
          <section className="mt-3 rounded-zine border border-zine-mustard/45 bg-zine-mustard/12 py-2.5 space-y-2">
            <div className="px-3.5 flex items-center justify-between gap-2">
              <h4 className="text-sm2 font-extrabold text-zine-ink">✨ У вас общее</h4>
              <span className="px-2 py-0.5 rounded-full bg-zine-mustard/25 text-cap font-extrabold text-zine-ink">
                {unifiedMatches.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-0.5 fade-right">
              {unifiedMatches.map((m) => (
                <span
                  key={m.key}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm2 font-bold border ${
                    m.highlight
                      ? 'bg-zine-cardElevated border-zine-mustard/65 text-zine-ink'
                      : 'bg-zine-cardElevated border-zine-border text-zine-ink'
                  }`}
                >
                  {m.text}
                </span>
              ))}
            </div>
          </section>
        )
      ) : (
        <>
          {commonGoals.length > 0 && (
            <p className="mt-3 p-3 rounded-zine-sm bg-zine-mustard/15 text-body text-zine-ink">
              <b>✨ У вас общее:</b> {commonGoals.map((g) => `${g.emoji} ${g.label.toLowerCase()}`).join(', ')}
            </p>
          )}
          <SharedPeopleAnswers answers={user.sharedAnswers} />
        </>
      )}

      {user.bio &&
        (plasterUiActive ? (
          <section className="mt-4">
            <h4 className="font-serif font-bold text-[16px] text-zine-ink mb-1.5">Немного о себе</h4>
            <div className="rounded-2xl bg-zine-cardElevated border border-zine-border border-l-[3.5px] border-l-zine-terracotta px-3.5 py-3 text-body text-zine-ink whitespace-pre-line">
              {user.bio}
            </div>
          </section>
        ) : (
          <section className="mt-5">
            <SectionTitle>О себе</SectionTitle>
            <p className="text-body text-zine-ink whitespace-pre-line">{user.bio}</p>
          </section>
        ))}

      {goesWith && (
        <p className="mt-4 text-body">
          {goesWith.emoji} Обычно хожу: <b>{goesWith.label.toLowerCase()}</b>
        </p>
      )}
      <QuestionnaireSummary value={user.questionnaire} fallbackActivities={goals} />

      {user.isGuide && (
        <section className="mt-5 p-4 rounded-zine-sm bg-zine-sky/10 border border-zine-sky/25">
          <p className="text-body font-bold text-zine-ink">🧭 Покажу город</p>
          <p className="mt-1 text-body text-zine-ink">
            {user.guideAbout || `С радостью покажу ${user.cityName || 'свой город'} гостям.`}
          </p>
          <p className="mt-2 text-sm2 text-zine-inkMuted">Бесплатно. Обо всех условиях договаривайтесь лично.</p>
        </section>
      )}

      {!user.isMatch && (
        <p className="mt-5 text-sm2 text-zine-inkMuted">
          Нажми 👋. Если человек ответит тем же, вы окажетесь «На связи» и сможете написать друг другу.
        </p>
      )}

      {onOfficialMessage && (
        <button type="button" className="mt-4 w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta/10 font-bold text-zine-terracotta active:scale-[0.98] transition-transform" onClick={onOfficialMessage}>
          Написать от ГУЛЯЙ!
        </button>
      )}

      {/* Безопасность */}
      <div className="mt-4 pt-3 border-t border-zine-border flex items-center justify-between gap-2">
        <button
          onClick={() => setIsTipsOpen(true)}
          className="h-11 px-1 text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
        >
          🛡 Советы для встречи
        </button>
        <button
          onClick={() => setIsReportOpen(true)}
          className="h-11 px-1 text-sm2 font-semibold text-zine-danger cursor-pointer"
        >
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

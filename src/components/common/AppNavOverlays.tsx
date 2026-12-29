import { useLanguageAccess } from '../../i18n/language';
import { ui } from '../../i18n/translate';
import { displayCity } from '../../config/belarusCities';
import { LanguageSwitch } from '../ui/LanguageSwitch';
import { AMBASSADOR_GOAL, invitationBadge } from '../../texts/belarus';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, EyeOff, Heart, MapPin, Menu, Pencil, Play, X } from 'lucide-react';
import { toast } from 'sonner';
import { BottomSheet } from '../ui/BottomSheet';
import { LiveStatusText, useLiveStatus } from './LiveStatus';
import { DeleteAccountSheet } from './DeleteAccountSheet';
import { DonateSheet } from './DonateSheet';
import { attendanceBadge, attendedLabel, EXPERIENCE_TEXTS } from '../../texts/meetupExperience';
import { MEETUP_TEXTS } from '../../texts/meetups';
import { telegramService } from '../../services/telegram';
import { HolidayMoodToggle } from './HolidayMoodOverlay';
import { api } from '../../services/api';
import { isOwnPhoto, thumb, NO_PHOTO } from '../../utils/thumb';
import { useBackButton } from '../../hooks/useTelegram';
import { useOpenUser } from '../../context/openUser';
import { useIsAdmin } from '../../context/admin';
import type { NavigationElement } from '../../analytics/contract';
import type { AnyaPlasterOwn, AppEvent, CityStatus, LiveStatus, PreferredGender } from '../../types';
import { PhoenixWingIcon } from '../plaster/AnyaPlasterOverlay';
import { cityTaglineOf } from '../../config/belarusCities';
import { profileCompleteness, type MissingProfileSection, type Questionnaire } from '../../profile/questionnaire';

// Контекст для левой кнопки ☰ в шапках экранов (как SerialTvProvider для правой кнопки)
const NavDrawerContext = createContext<React.ReactNode>(null);
export const NavDrawerProvider = NavDrawerContext.Provider;
export const useNavDrawer = () => useContext(NavDrawerContext);
export const NavDrawerSlot: React.FC = () => {
  const node = useContext(NavDrawerContext);
  return node ? <>{node}</> : null;
};

/**
 * Левая кнопка шапки: ☰ + заметная капсула с числом новых событий
 */
export const NavDrawerButton: React.FC<{
  unread: number;
  onClick: () => void;
}> = ({ unread, onClick }) => (
  <button
    data-analytics="nav_menu"
    data-analytics-badge={unread > 0}
    type="button"
    onClick={() => {
      telegramService.haptic('light');
      onClick();
    }}
    aria-label={unread > 0 ? `Меню и уведомления: новых ${unread}` : 'Меню и уведомления'}
    className={`shrink-0 h-11 rounded-full border border-zine-border bg-zine-cardElevated text-zine-ink shadow-zine-sm flex items-center justify-center gap-1.5 transition-transform active:scale-[0.97] motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta ${
      unread > 0 ? 'pl-3 pr-2.5' : 'w-11'
    }`}
  >
    <Menu size={20} strokeWidth={2.2} aria-hidden />
    {unread > 0 && (
      <span
        aria-hidden
        className="min-w-[20px] px-1.5 py-0.5 rounded-full bg-zine-terracotta text-white text-xs font-extrabold leading-tight text-center tabular-nums"
      >
        {unread > 99 ? '99+' : unread}
      </span>
    )}
  </button>
);

/**
 * В «Сходках» аватар объединён с меню, на остальных экранах открывает профиль.
 */
export const ProfileAvatarButton: React.FC<{
  avatarUrl?: string;
  name?: string;
  menuUnread?: number;
  hasActiveStatus: boolean;
  isVisible: boolean;
  onClick: () => void;
}> = ({ avatarUrl, name, hasActiveStatus, isVisible, menuUnread, onClick }) => (
  <button
    data-analytics={menuUnread === undefined ? 'nav_avatar' : 'nav_menu'}
    data-analytics-badge={menuUnread === undefined ? undefined : menuUnread > 0}
    type="button"
    onClick={() => {
      telegramService.haptic('light');
      onClick();
    }}
    aria-label={menuUnread === undefined ? 'Мой профиль, статус и настройки' : menuUnread ? `Меню и профиль: новых ${menuUnread}` : 'Меню и профиль'}
    className={`relative shrink-0 w-11 h-11 rounded-full p-0.5 border-2 bg-zine-cardElevated grid place-items-center transition-transform active:scale-[0.97] motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-zine-terracotta ${
      !isVisible ? 'border-zine-plum/60' : hasActiveStatus ? 'border-zine-sage' : 'border-zine-border'
    }`}
  >
    {isOwnPhoto(avatarUrl) ? (
      <img src={thumb(avatarUrl)} alt="" className="w-full h-full rounded-full object-cover bg-zine-card" />
    ) : (
      <span aria-hidden className="w-full h-full rounded-full bg-zine-card grid place-items-center font-serif text-body font-bold text-zine-ink">
        {name?.trim().slice(0, 1) || 'Я'}
      </span>
    )}
    {menuUnread !== undefined ? (
      <>
        <span aria-hidden className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-zine-ink text-zine-paper grid place-items-center ring-2 ring-zine-paper">
          <Menu size={14} />
        </span>
        {menuUnread > 0 && (
          <span aria-hidden className="absolute -top-1 -left-1 min-w-[18px] px-1 rounded-full bg-zine-terracotta text-white text-[12px] leading-[18px] font-bold ring-2 ring-zine-paper">
            {menuUnread > 99 ? '99+' : menuUnread}
          </span>
        )}
      </>
    ) : !isVisible ? (
      <span aria-hidden className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-zine-plum text-white grid place-items-center ring-2 ring-zine-paper">
        <EyeOff size={10} />
      </span>
    ) : hasActiveStatus ? (
      <span aria-hidden className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-zine-sage text-white text-[10px] font-bold grid place-items-center ring-2 ring-zine-paper">
        ✓
      </span>
    ) : (
      <span aria-hidden className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-zine-cardElevated border border-zine-border text-zine-inkMuted grid place-items-center ring-1 ring-zine-paper">
        <Pencil size={9} />
      </span>
    )}
  </button>
);

/**
 * Левое боковое меню на 85% ширины экрана (по образцу Gmail в палитре «Тёплый зин»)
 */
export const AppSideDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  forYouUnseen: number;
  onOpenProfile?: () => void;
  likesCount: number;
  directChatsCount: number;
  unreadChatsCount: number;
  latestDirectChatSubtitle?: string;
  unreadMeetupChatsCount?: number;
  meetupChatsCount?: number;
  latestMeetupChatSubtitle?: string;
  hostJoinsUnseenCount?: number;
  latestHostJoinSubtitle?: string;
  unreadNewsCount: number;
  latestNews?: string;
  myEventsCount: number;
  followingCount: number;
  myWishesCount: number;
  discountsCount?: number;
  onOpenForYou: () => void;
  onOpenLikes: () => void;
  onOpenMatches: () => void;
  onOpenMeetupChats?: () => void;
  onOpenHostJoins?: () => void;
  onOpenNews: () => void;
  onOpenMyEvents: () => void;
  onOpenMyAuthors: () => void;
  onOpenMyWishes: () => void;
  onOpenMonthHosts: () => void;
  onOpenDiscounts?: () => void;
  onOpenPlaces: () => void;
  onOpenDonate: () => void;
  cityName?: string;
  onOpenCityPicker?: () => void;
  contact?:{unread:boolean;isNew:boolean;desk:boolean;count:number;open:()=>void;queue:()=>void};
  onOpenAdminEvents?: () => void;
}> = ({
  open,
  onClose,
  forYouUnseen,
  onOpenProfile,
  likesCount,
  directChatsCount,
  unreadChatsCount,
  latestDirectChatSubtitle,
  unreadMeetupChatsCount = 0,
  meetupChatsCount = 0,
  latestMeetupChatSubtitle,
  hostJoinsUnseenCount = 0,
  latestHostJoinSubtitle,
  unreadNewsCount,
  myEventsCount,
  followingCount,
  myWishesCount,
  discountsCount,
  onOpenForYou,
  onOpenLikes,
  onOpenMatches,
  onOpenMeetupChats,
  onOpenHostJoins,
  onOpenNews,
  onOpenMyEvents,
  onOpenMyAuthors,
  onOpenMyWishes,
  onOpenMonthHosts,
  onOpenDiscounts,
  onOpenPlaces,
  onOpenDonate,
  cityName,
  onOpenCityPicker,
  contact,onOpenAdminEvents
}) => {
  const isAdmin = useIsAdmin();
  const reducedMotion = useReducedMotion();
  useBackButton(open ? onClose : null);

  const pick = (fn: () => void) => {
    telegramService.haptic('selection');
    onClose();
    fn();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-50 flex overflow-hidden">
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55"
            aria-hidden
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Меню и уведомления ГУЛЯЙ!"
            initial={reducedMotion ? { x: 0 } : { x: '-100%' }}
            animate={{ x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { x: '-100%' }}
            transition={reducedMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 360, damping: 34 }}
            drag="x"
            dragConstraints={{ left: -340, right: 0 }}
            dragElastic={{ left: 0.12, right: 0 }}
            onDragEnd={(_e, info) => {
              if (info.offset.x < -60 || info.velocity.x < -350) onClose();
            }}
            className="relative z-10 w-[85%] max-w-[348px] h-full bg-zine-paper border-r border-zine-border shadow-zine-float flex flex-col overflow-hidden"
          >
            {/* Шапка меню */}
            <div className="shrink-0 px-4 pt-[max(14px,env(safe-area-inset-top))] pb-2.5 border-b border-zine-border flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-serif font-extrabold text-[22px] leading-none text-zine-ink tracking-tight">ГУЛЯЙ!</span>
                {onOpenCityPicker ? (
                  <button
                    type="button"
                    onClick={() => pick(onOpenCityPicker)}
                    className="min-h-[36px] px-2 rounded-full bg-zine-card text-cap font-bold text-zine-terracotta truncate cursor-pointer active:scale-95 transition-transform"
                  >
                    {cityTaglineOf(cityName)} ▾
                  </button>
                ) : (
                  <span className="text-cap font-bold text-zine-inkMuted truncate">{cityTaglineOf(cityName)}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  onClose();
                }}
                aria-label="Закрыть меню"
                className="w-11 h-11 -mr-1.5 rounded-full grid place-items-center text-zine-inkMuted active:bg-zine-card cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Прокручиваемый список разделов */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-4 pb-[max(20px,env(safe-area-inset-bottom))]">
              {onOpenProfile && (
                <DrawerSimpleRow emoji="👤" element="nav_avatar" title="Мой профиль" onClick={() => pick(onOpenProfile)} />
              )}
              {contact?.desk&&<button className="w-full text-left px-3 min-h-[48px] rounded-zine-sm bg-zine-terracotta/10 font-bold active:scale-[0.98] transition-transform" onClick={()=>pick(contact.queue)}>📬 Обращения · {contact.count} ждут ответа</button>}
              {isAdmin && onOpenAdminEvents && (
                <section className="space-y-1.5">
                  <h2 className="px-2 text-xs font-bold uppercase tracking-wider text-zine-inkMuted">Модератор</h2>
                  <button
                    type="button"
                    onClick={() => pick(onOpenAdminEvents)}
                    className="w-full min-h-[54px] px-3 py-2.5 rounded-zine-sm border border-zine-terracotta/35 bg-zine-terracotta/10 flex items-center gap-2.5 text-left transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    <span className="text-[22px] leading-none shrink-0" aria-hidden>🛡</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm2 font-bold text-zine-ink leading-snug">Все сходки по Беларуси</span>
                      <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">Все города и регионы в одном списке</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-zine-terracotta" aria-hidden />
                  </button>
                </section>
              )}

              {/* Блок 1: Входящие и уведомления */}
              <section className="space-y-1.5">
                <h2 className="px-2 text-xs font-bold uppercase tracking-wider text-zine-inkMuted">Входящие</h2>

                <DrawerInboxRow
                  emoji="🗞"
                  element="menu_for_you"
                  title="Для тебя"
                  subtitle="Тёплая газета и подборка сходок"
                  pill={forYouUnseen > 0 ? `${forYouUnseen} нов.` : undefined}
                  pillTone="terracotta"
                  onClick={() => pick(onOpenForYou)}
                />

                <DrawerInboxRow
                  emoji="👋"
                  element="menu_likes"
                  title="Передали привет"
                  subtitle={likesCount > 0 ? 'Ждут твоего ответа' : 'Кто хочет общаться'}
                  pill={likesCount > 0 ? `${likesCount} нов.` : undefined}
                  pillTone="terracotta"
                  onClick={() => pick(onOpenLikes)}
                />

                <DrawerInboxRow
                  emoji="🤝"
                  element="menu_matches"
                  title="Личные чаты"
                  subtitle={
                    unreadChatsCount > 0
                      ? latestDirectChatSubtitle || 'Новые личные сообщения'
                      : 'Переписки один на один'
                  }
                  pill={unreadChatsCount > 0 ? `${unreadChatsCount} нов.` : undefined}
                  pillTone="sage"
                  mutedCount={unreadChatsCount === 0 && directChatsCount > 0 ? directChatsCount : undefined}
                  onClick={() => pick(onOpenMatches)}
                />

                {contact&&<button className="flex items-center px-3 gap-3 text-left w-full min-h-[48px] font-bold text-zine-ink active:scale-[0.98] transition-transform" onClick={()=>pick(contact.open)}>🧡 Чат с ГУЛЯЙ! {contact.unread ? <span className="ml-auto h-2.5 w-2.5 rounded-full bg-zine-terracotta" aria-label="Непрочитанное сообщение"/> : contact.isNew && <span className="ml-auto -rotate-3 rounded-full bg-zine-mustard/35 px-2.5 py-0.5 font-hand text-[20px] leading-tight text-zine-ink">Новое</span>}</button>}
                {onOpenMeetupChats && (
                  <DrawerInboxRow
                    emoji="💬"
                    element="menu_matches"
                    title="Чаты сходок"
                    subtitle={
                      unreadMeetupChatsCount > 0
                        ? latestMeetupChatSubtitle || 'Новые сообщения в чате сходки'
                        : 'Общие чаты твоих встреч'
                    }
                    pill={unreadMeetupChatsCount > 0 ? `${unreadMeetupChatsCount} нов.` : undefined}
                    pillTone="terracotta"
                    mutedCount={unreadMeetupChatsCount === 0 && meetupChatsCount > 0 ? meetupChatsCount : undefined}
                    onClick={() => pick(onOpenMeetupChats)}
                  />
                )}

                {onOpenHostJoins && hostJoinsUnseenCount > 0 && (
                  <DrawerInboxRow
                    emoji="🙌"
                    element="menu_my_events"
                    title="Записались на сходку"
                    subtitle={latestHostJoinSubtitle || 'Новые участники на твоей встрече'}
                    pill={`${hostJoinsUnseenCount} нов.`}
                    pillTone="terracotta"
                    onClick={() => pick(onOpenHostJoins)}
                  />
                )}

                <DrawerInboxRow
                  emoji="📰"
                  element="menu_news"
                  title="Новости от Миши"
                  subtitle="Что нового в ГУЛЯЙ!"
                  pill={unreadNewsCount > 0 ? `${unreadNewsCount} нов.` : undefined}
                  pillTone="plum"
                  onClick={() => pick(onOpenNews)}
                />
              </section>

              {/* Блок 2: Моё в городе */}
              <section className="pt-3 border-t border-zine-border space-y-1">
                <h2 className="px-2 pb-0.5 text-xs font-bold uppercase tracking-wider text-zine-inkMuted">Моё в городе</h2>

                <DrawerSimpleRow
                  emoji="⭐"
                  element="menu_my_events"
                  title="Мои сходки"
                  count={myEventsCount}
                  onClick={() => pick(onOpenMyEvents)}
                />
                <DrawerSimpleRow
                  emoji="🔔"
                  element="menu_authors"
                  title="Мои авторы"
                  count={followingCount}
                  onClick={() => pick(onOpenMyAuthors)}
                />
                <DrawerSimpleRow
                  emoji="🙋"
                  element="menu_wishes"
                  title="Мои желания «Хочу»"
                  count={myWishesCount}
                  onClick={() => pick(onOpenMyWishes)}
                />
              </section>

              {/* Блок 3: Сообщество */}
              <section className="pt-3 border-t border-zine-border space-y-1">
                <h2 className="px-2 pb-0.5 text-xs font-bold uppercase tracking-wider text-zine-inkMuted">Сообщество</h2>

                <DrawerSimpleRow emoji="🏆" element="menu_hosts" title="Организаторы месяца" onClick={() => pick(onOpenMonthHosts)} />
                {onOpenDiscounts && (
                  <DrawerSimpleRow emoji="🎁" element="menu_discounts" title="Скидки для своих" count={discountsCount} onClick={() => pick(onOpenDiscounts)} />
                )}
                <DrawerSimpleRow emoji="📍" element="menu_places" title="Места по настроению" muted onClick={() => pick(onOpenPlaces)} />
                <button
                  type="button"
                  data-analytics="menu_donate"
                  onClick={() => pick(onOpenDonate)}
                  className="w-full min-h-[46px] px-3 py-2 rounded-zine-sm bg-zine-terracotta/10 border border-zine-terracotta/25 flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.98] cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="text-[20px] leading-none shrink-0" aria-hidden>💛</span>
                    <span className="min-w-0">
                      <span className="block text-sm2 font-bold text-zine-terracotta leading-snug">Поддержать проект</span>
                      <span className="block text-xs text-zine-inkMuted leading-snug">На развитие дружбы</span>
                    </span>
                  </span>
                  <ChevronRight size={17} className="shrink-0 text-zine-terracotta" aria-hidden />
                </button>
              </section>

              {/* Блок 4: Настроение */}
              <section className="pt-3 border-t border-zine-border space-y-1.5">
                <h2 className="px-2 pb-0.5 text-xs font-bold uppercase tracking-wider text-zine-inkMuted">Оформление</h2>
                <HolidayMoodToggle />
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

const PILL_STYLES = {
  mustard: 'bg-zine-mustard text-[#2B2623]',
  terracotta: 'bg-zine-terracotta text-white',
  sage: 'bg-zine-sage text-white',
  plum: 'bg-zine-plum text-white'
} as const;

const DrawerInboxRow: React.FC<{
  element: NavigationElement;
  emoji: string;
  title: string;
  subtitle: string;
  pill?: string;
  pillTone: keyof typeof PILL_STYLES;
  mutedCount?: number;
  highlighted?: boolean;
  onClick: () => void;
}> = ({ element, emoji, title, subtitle, pill, pillTone, mutedCount, highlighted, onClick }) => (
  <button
    data-analytics={element}
    data-analytics-badge={Boolean(pill)}
    type="button"
    onClick={onClick}
    className={`w-full min-h-[54px] px-3 py-2.5 rounded-zine-sm border flex items-center gap-2.5 text-left transition-transform active:scale-[0.98] cursor-pointer ${
      highlighted ? 'bg-zine-mustard/12 border-zine-mustard/45' : 'bg-zine-card border-zine-border/70'
    }`}
  >
    <span className="text-[22px] leading-none shrink-0" aria-hidden>{emoji}</span>
    <span className="flex-1 min-w-0">
      <span className="block text-sm2 font-bold text-zine-ink leading-snug">{title}</span>
      <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">{subtitle}</span>
    </span>
    {pill ? (
      <span className={`shrink-0 px-2 py-1 rounded-full text-xs font-extrabold leading-none tabular-nums ${PILL_STYLES[pillTone]}`}>
        {pill}
      </span>
    ) : mutedCount && mutedCount > 0 ? (
      <span className="shrink-0 text-sm2 font-bold text-zine-inkMuted tabular-nums">{mutedCount}</span>
    ) : (
      <ChevronRight size={16} className="shrink-0 text-zine-inkMuted" aria-hidden />
    )}
  </button>
);

const DrawerSimpleRow: React.FC<{
  element: NavigationElement;
  emoji: string;
  title: string;
  count?: number;
  muted?: boolean;
  onClick: () => void;
}> = ({ element, emoji, title, count, muted, onClick }) => (
  <button
    data-analytics={element}
    type="button"
    onClick={onClick}
    className="w-full min-h-[44px] px-3 py-2 rounded-zine-sm flex items-center justify-between gap-3 text-left active:bg-zine-card transition-colors cursor-pointer"
  >
    <span className="flex items-center gap-3 min-w-0">
      <span className="text-[19px] leading-none shrink-0" aria-hidden>{emoji}</span>
      <span className={`text-sm2 font-semibold truncate ${muted ? 'text-zine-inkMuted' : 'text-zine-ink'}`}>{title}</span>
    </span>
    {count && count > 0 ? (
      <span className="shrink-0 px-2 py-0.5 rounded-full bg-zine-card text-xs font-bold text-zine-inkMuted tabular-nums">{count}</span>
    ) : (
      <ChevronRight size={16} className="shrink-0 text-zine-inkMuted/70" aria-hidden />
    )}
  </button>
);

/**
 * Карточка профиля и живого статуса по нажатию на правую верхнюю аватарку (как карточка аккаунта в Gmail)
 */
export const ProfileAccountSheet: React.FC<{
  user: {
    name?: string;
    age?: string | number;
    area?: string;
    cityId?: string;
    cityName?: string;
    avatarUrl?: string;
    photos?: string[];
    bio?: string;
    questionnaire?: Questionnaire;
    isProfileActive?: boolean;
    preferredGender?: PreferredGender;
    preferredAgeRange?: { min: number; max: number };
    liveStatus?: LiveStatus | null;
    isSupporter?: boolean;
    invitedCount?: number;
    hostedCount?: number;
    hostActive?: boolean;
    attendedCount?: number;
  };
  hostedCount: number;
  questionnaireDone?: boolean;
  cityStatus?: CityStatus | null;
  onClose: () => void;
  onOpenCityPicker?: () => void;
  onOpenStatusEditor: () => void;
  onClearStatus: () => Promise<void>;
  onEditProfile: () => void;
  onEditQuestionnaire: () => void;
  onFillMissing?: (section: MissingProfileSection) => void;
  onOpenQuestionnaireVideo?: () => void;
  onToggleVisibility: (nextVisible: boolean) => Promise<void>;
  onAddToHome: () => void;
  onOpenHelp: () => void;
  onDeleteAccount: () => Promise<void>;
  anyaPlasterOpen?: boolean;
  myAnyaPlaster?: AnyaPlasterOwn | null;
  onOpenPlasterManage?: () => void;
  onOpenPlasterInterview?: () => void;
}> = ({
  user,
  hostedCount,
  questionnaireDone = true,
  cityStatus,
  onClose,
  onOpenCityPicker,
  onOpenStatusEditor,
  onClearStatus,
  onEditProfile,
  onEditQuestionnaire,
  onFillMissing,
  onOpenQuestionnaireVideo,
  onToggleVisibility,
  onAddToHome,
  onOpenHelp,
  onDeleteAccount,
  anyaPlasterOpen = false,
  myAnyaPlaster = null,
  onOpenPlasterManage,
  onOpenPlasterInterview
}) => {
  const activeStatus = useLiveStatus(user.liveStatus);
  const isVisible = user.isProfileActive !== false;
  const canChooseLanguage = useLanguageAccess();
  const [togglingVis, setTogglingVis] = useState(false);
  const [clearingStatus, setClearingStatus] = useState(false);
  const [badgesInfoOpen, setBadgesInfoOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const invited = user.invitedCount || 0;
  const award = invitationBadge(invited);
  const ambassador = invited >= AMBASSADOR_GOAL;
  const totalHosted = user.hostedCount || hostedCount || 0;
  const totalAttended = user.attendedCount || 0;
  const hasAnyBadge = totalHosted > 0 || totalAttended > 0 || Boolean(user.isSupporter);
  const attBadge = attendanceBadge(totalAttended);
  const completeness = profileCompleteness(user);
  const ringRadius = 33;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - completeness.percent / 100);

  const handleFillMissingClick = () => {
    telegramService.haptic('selection');
    onClose();
    if (completeness.firstMissing && onFillMissing) {
      onFillMissing(completeness.firstMissing);
    } else if (completeness.firstMissing === 'questionnaire') {
      onEditQuestionnaire();
    } else {
      onEditProfile();
    }
  };

  const remainLabel = activeStatus
    ? (() => {
        const mins = Math.max(1, Math.round((Date.parse(activeStatus.expiresAt) - Date.now()) / 60000));
        return mins >= 60 ? `ещё ${Math.round(mins / 60)} ч` : `ещё ${mins} мин`;
      })()
    : '';

  const comfortSummary = (() => {
    const g =
      user.preferredGender === 'female'
        ? 'Девушки'
        : user.preferredGender === 'male'
        ? 'Мужчины'
        : 'Все';
    const min = user.preferredAgeRange?.min ?? 18;
    const max = user.preferredAgeRange?.max ?? 99;
    return `${ui(g)} · ${min}-${max}`;
  })();

  const handleVisClick = async () => {
    if (togglingVis) return;
    telegramService.haptic('selection');
    setTogglingVis(true);
    try {
      await onToggleVisibility(!isVisible);
    } catch {
      toast('Не получилось переключить видимость. Попробуй ещё раз');
    } finally {
      setTogglingVis(false);
    }
  };

  const handleClearStatus = async () => {
    if (clearingStatus) return;
    telegramService.haptic('light');
    setClearingStatus(true);
    try {
      await onClearStatus();
      toast('Статус снят с карты');
    } catch {
      toast('Не получилось снять статус');
    } finally {
      setClearingStatus(false);
    }
  };

  return (
    <>
      <BottomSheet title="Мой профиль" headerAction={canChooseLanguage ? <LanguageSwitch /> : undefined} onClose={onClose}>
        <div className="space-y-3.5">
          {/* Шапка карточки аккаунта + кольцо заполненности + живые бейджики */}
          <div className="p-3 rounded-zine bg-zine-card border border-zine-border space-y-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={completeness.percent < 100 ? handleFillMissingClick : () => {
                  telegramService.haptic('light');
                  onClose();
                  onEditProfile();
                }}
                data-analytics="account_edit"
                aria-label={completeness.percent < 100 ? `Анкета заполнена на ${completeness.percent}%. Дополнить` : 'Изменить фото и анкету'}
                className="relative w-[72px] h-[72px] shrink-0 grid place-items-center cursor-pointer active:scale-95 transition-transform"
              >
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 72 72" aria-hidden>
                  <circle
                    cx="36"
                    cy="36"
                    r={ringRadius}
                    fill="none"
                    stroke="rgb(var(--c-border))"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={ringRadius}
                    fill="none"
                    stroke={completeness.percent >= 100 ? 'rgb(var(--c-sage))' : 'rgb(var(--c-terracotta))'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-500"
                  />
                </svg>
                <img
                  src={isOwnPhoto(user.avatarUrl) ? thumb(user.avatarUrl) : NO_PHOTO}
                  alt=""
                  className="w-[58px] h-[58px] rounded-full object-cover bg-zine-cardElevated"
                />
                {ambassador && <span aria-hidden className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-zine-cardElevated grid place-items-center shadow-zine-sm">🏅</span>}
                {completeness.percent < 100 ? (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-zine-terracotta text-white text-[10px] font-extrabold leading-none tabular-nums shadow-zine-sm ring-2 ring-zine-card">
                    {completeness.percent}%
                  </span>
                ) : (
                  <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-zine-cardElevated border border-zine-border grid place-items-center text-zine-ink shadow-zine-sm">
                    <Pencil size={12} />
                  </span>
                )}
              </button>

              <div className="flex-1 min-w-0">
                <p className="font-serif font-bold text-title text-zine-ink leading-tight truncate">
                  {user.name || 'Моя анкета'}
                  {user.age ? `, ${user.age}` : ''}
                </p>
                {onOpenCityPicker ? (
                  <button
                    type="button"
                    data-analytics="account_city"
                    onClick={() => {
                      telegramService.haptic('selection');
                      onClose();
                      onOpenCityPicker();
                    }}
                    aria-label={`Город: ${displayCity(user.cityName || 'Минск')}. Нажми, чтобы сменить`}
                    className="mt-1.5 inline-flex items-center gap-1 max-w-full min-h-[34px] px-2.5 py-1 rounded-full bg-zine-cardElevated border border-zine-border text-sm2 font-semibold text-zine-terracotta active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    <MapPin size={14} className="shrink-0" aria-hidden />
                    <span className="truncate">{displayCity(user.cityName || 'Минск')}</span>
                    <span className="shrink-0 text-xs leading-none" aria-hidden>▾</span>
                  </button>
                ) : (
                  <p className="mt-1 text-sm2 text-zine-inkMuted leading-snug truncate">{displayCity(user.cityName || user.area || 'Минск')}</p>
                )}
                {(!user.cityId || user.cityId === 'minsk') && user.area && user.area !== 'Минск' && (
                  <p className="mt-1 text-xs text-zine-inkMuted leading-snug truncate">{user.area}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  onClose();
                  onEditProfile();
                }}
                aria-label="Редактировать анкету"
                className="w-11 h-11 -mr-1.5 shrink-0 rounded-full bg-zine-cardElevated border border-zine-border grid place-items-center text-zine-inkMuted active:scale-95 transition-transform cursor-pointer"
              >
                <Pencil size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                onClose();
                telegramService.shareApp();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-zine-mustard text-zine-ink dark:text-zine-paper shadow-zine-sm text-left active:scale-[0.98] transition-transform cursor-pointer"
            >
              <span aria-hidden className="relative grid place-items-center shrink-0 w-7 h-7 rounded-full bg-zine-cardElevated text-zine-terracotta -rotate-12">
                <Heart size={15} fill="currentColor" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif font-bold text-[14px] leading-[1.18]">
                  Дружба начинается с&nbsp;тебя
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[11.5px] font-semibold leading-tight opacity-90">
                  <span>Позвать друзей</span>
                  {award && !ambassador && (
                    <span className="font-bold">· 🏅 {invited}/{AMBASSADOR_GOAL}</span>
                  )}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 opacity-80" aria-hidden />
            </button>

            {completeness.percent < 100 && (
              <button
                type="button"
                data-analytics="account_interests"
                onClick={handleFillMissingClick}
                className="w-full min-h-[46px] px-3 py-2 rounded-zine-sm bg-zine-terracotta/10 border border-zine-terracotta/30 flex items-center justify-between gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm2 font-bold text-zine-ink leading-snug">
                    <span>Дополни анкету</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-zine-terracotta/15 text-[11px] font-extrabold text-zine-terracotta tabular-nums">
                      {completeness.percent}%
                    </span>
                  </span>
                  <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">
                    100% - повысит твои шансы найти своих в 3 раза.
                  </span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-zine-terracotta" aria-hidden />
              </button>
            )}

            {(Boolean(award && ambassador) || hasAnyBadge) && (
              <div className="space-y-1.5 pt-0.5">
                {award && ambassador && (
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('selection');
                      onClose();
                      telegramService.shareAmbassador(user.name || '');
                    }}
                    className="w-full h-7 px-2.5 rounded-full bg-zine-mustard/18 border border-zine-mustard/40 text-[11.5px] font-bold text-zine-ink flex items-center justify-between gap-1 whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <span className="truncate">{award.label} · Моя открытка</span>
                    <ChevronRight size={13} className="shrink-0 opacity-75" aria-hidden />
                  </button>
                )}
                {hasAnyBadge && (
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('selection');
                      setBadgesInfoOpen(true);
                    }}
                    className="w-full flex items-center justify-between gap-2 pt-0.5 text-left cursor-pointer active:opacity-80"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      {totalHosted > 0 && (
                        <span className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-zine-cardElevated border border-zine-border text-xs font-bold text-zine-ink whitespace-nowrap">
                          <span aria-hidden>{user.hostActive ? '🔥' : '🌱'}</span>
                          <span>{totalHosted}</span>
                        </span>
                      )}
                      {user.isSupporter && (
                        <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-full bg-zine-terracotta/12 border border-zine-terracotta/30 text-xs font-bold text-zine-terracotta whitespace-nowrap">
                          <span aria-hidden>🍩</span>
                        </span>
                      )}
                      {totalAttended > 0 && (
                        <span className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-zine-cardElevated border border-zine-border text-xs font-bold text-zine-ink whitespace-nowrap">
                          <span aria-hidden>{attBadge.emoji}</span>
                          <span>{totalAttended}</span>
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 inline-flex items-center gap-0.5 text-xs font-semibold text-zine-inkMuted whitespace-nowrap">
                      <span>Мои значки</span>
                      <ChevronRight size={14} aria-hidden />
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Пластырь от Ани и 2-мин интервью - сразу в «Мой профиль» по клику на аватарку в 1 нажатие */}
          {anyaPlasterOpen && (onOpenPlasterManage || onOpenPlasterInterview) && (
            <div className="rounded-zine bg-zine-cardElevated border border-zine-terracotta/35 p-3.5 space-y-2.5 shadow-zine-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/anya-plaster/anya-avatar.webp"
                    alt="Аня"
                    className="w-9 h-9 rounded-full object-cover border border-zine-terracotta shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-cap font-extrabold uppercase tracking-wide text-zine-terracotta">
                      {myAnyaPlaster ? 'Твой пластырь от Ани' : 'Новое · Пластырь от Ани'}
                    </p>
                    <p className="font-serif font-bold italic text-[14px] leading-snug text-zine-ink">
                      {myAnyaPlaster
                        ? myAnyaPlaster.hiddenByOwner
                          ? 'Сейчас скрыт с твоего фото'
                          : myAnyaPlaster.plasterPhrase
                        : 'Собери фразу, закладки и значок открытости'}
                    </p>
                  </div>
                </div>
                {myAnyaPlaster?.hasOpennessWing && <PhoenixWingIcon size={22} className="shrink-0 mt-0.5" />}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {myAnyaPlaster && onOpenPlasterManage ? (
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onClose();
                      onOpenPlasterManage();
                    }}
                    className="min-h-[44px] px-2 rounded-xl bg-zine-terracotta text-white text-[13px] font-bold whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    🩹 Мой пластырь
                  </button>
                ) : onOpenPlasterInterview ? (
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onClose();
                      onOpenPlasterInterview();
                    }}
                    className="col-span-2 min-h-[44px] px-3 rounded-xl bg-zine-terracotta text-white text-sm2 font-bold whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    Пройди 2-мин интервью с Аней{'\u00A0'}→
                  </button>
                ) : null}

                {myAnyaPlaster && onOpenPlasterInterview && (
                  <button
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onClose();
                      onOpenPlasterInterview();
                    }}
                    className="min-h-[44px] px-2 rounded-xl bg-zine-card border border-zine-border text-zine-ink text-[13px] font-bold whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    ✨ Интервью
                  </button>
                )}
              </div>
            </div>
          )}

          {/* «Как это работает» — сразу наверху правого меню (с особым акцентом для незажжённых городов) */}
          {(() => {
            const isUnignitedCity = Boolean(cityStatus && !cityStatus.ignited && cityStatus.cityId !== 'minsk');
            return (
              <button
                type="button"
                data-analytics="profile_help"
                onClick={() => {
                  telegramService.haptic('selection');
                  onClose();
                  onOpenHelp();
                }}
                className="w-full min-h-[56px] p-3.5 rounded-zine bg-zine-terracotta/10 border border-zine-terracotta/30 flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.98] cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-[22px] leading-none shrink-0" aria-hidden>{isUnignitedCity ? '🔥' : '❓'}</span>
                  <span className="min-w-0">
                    <span className="block text-sm2 font-bold text-zine-ink leading-snug">
                      {isUnignitedCity && cityStatus
                        ? `Как это работает · ${displayCity(cityStatus.cityName)} (${cityStatus.cityCount}/${cityStatus.cityGoal})`
                        : 'Как это работает'}
                    </span>
                    <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">
                      {isUnignitedCity
                        ? 'Как искать соседей и собрать первую встречу уже сейчас'
                        : 'Карта, Аня, «Хочу сходить», сходки и чаты за минуту'}
                    </span>
                  </span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-zine-terracotta" aria-hidden />
              </button>
            );
          })()}

          {/* Главный блок: Планы на сегодня (статус на карте) */}
          <div className="p-4 rounded-zine bg-zine-cardElevated border border-zine-border space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm2 font-bold text-zine-ink">💬 Планы на сегодня</span>
              {activeStatus && <span className="text-xs font-bold text-zine-sage">{remainLabel}</span>}
            </div>

            {activeStatus ? (
              <>
                <LiveStatusText status={user.liveStatus} />
                <div className="pt-0.5 flex items-center gap-2">
                  <button
                    data-analytics="account_status"
                    type="button"
                    onClick={() => {
                      telegramService.haptic('light');
                      onClose();
                      onOpenStatusEditor();
                    }}
                    className="flex-1 h-11 px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    Изменить
                  </button>
                  <button
                    type="button"
                    disabled={clearingStatus}
                    onClick={handleClearStatus}
                    className="h-11 px-4 rounded-full border border-zine-border bg-zine-card text-sm2 font-semibold text-zine-inkMuted transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60"
                  >
                    Снять
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-zine-inkMuted leading-relaxed">
                  Короткая фраза облачком у твоей метки на карте - куда зовёшь или чего хочется прямо сейчас.
                </p>
                <button
                  data-analytics="account_status"
                  type="button"
                  onClick={() => {
                    telegramService.haptic('light');
                    onClose();
                    onOpenStatusEditor();
                  }}
                  className="w-full h-11 px-4 rounded-full bg-zine-terracotta text-white text-sm2 font-bold transition-transform active:scale-[0.98] cursor-pointer"
                >
                  Написать, куда зову
                </button>
              </>
            )}
          </div>

          {/* Быстрые разделы управления собой (без обрезки заголовков) */}
          <div className="space-y-2">
            <AccountActionRow
              emoji="📝"
              element="account_edit"
              title="Моя анкета и фото"
              subtitle={!user.cityId || user.cityId === 'minsk' ? 'Имя, район и пара слов о себе' : 'Имя, фото и пара слов о себе'}
              onClick={() => {
                telegramService.haptic('selection');
                onClose();
                onEditProfile();
              }}
            />

            {!questionnaireDone ? (
              <div className="p-3.5 rounded-zine-sm bg-zine-mustard/12 border border-zine-mustard/40 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Посмотреть видео от Миши"
                  onClick={() => {
                    telegramService.haptic('light');
                    onClose();
                    if (onOpenQuestionnaireVideo) {
                      onOpenQuestionnaireVideo();
                    } else {
                      onEditQuestionnaire();
                    }
                  }}
                  className="relative w-12 h-12 shrink-0 rounded-full border-2 border-zine-terracotta overflow-hidden cursor-pointer active:scale-95 transition-transform"
                >
                  <img src="/misha-questionnaire-v1.jpg" alt="" className="w-full h-full object-cover" />
                  <span className="absolute inset-0 bg-black/25 flex items-center justify-center text-white">
                    <Play size={16} fill="currentColor" />
                  </span>
                </button>
                <button
                  data-analytics="account_interests"
                  type="button"
                  onClick={() => {
                    telegramService.haptic('selection');
                    onClose();
                    onEditQuestionnaire();
                  }}
                  className="flex-1 min-w-0 min-h-[48px] flex items-center justify-between gap-2 text-left cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <span className="min-w-0">
                    <span className="block text-sm2 font-bold text-zine-ink leading-snug">
                      Дополни анкету за минуту
                    </span>
                    <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">
                      Кружок от Миши и выбор интересов
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-zine-terracotta" />
                </button>
              </div>
            ) : (
              <AccountActionRow
                emoji="✨"
                element="account_interests"
                title="Интересы и бюджет"
                subtitle="Для точного подбора сходок"
                onClick={() => {
                  telegramService.haptic('selection');
                  onClose();
                  onEditQuestionnaire();
                }}
              />
            )}

            <AccountActionRow
              emoji="🛡"
              element="account_comfort"
              title="С кем комфортно"
              subtitle="Пол и возраст компании"
              rightBadge={comfortSummary}
              onClick={() => {
                telegramService.haptic('selection');
                onClose();
                onEditProfile();
              }}
            />

            <button
              type="button"
              disabled={togglingVis}
              onClick={handleVisClick}
              className="w-full min-h-[54px] p-3.5 rounded-zine-sm bg-zine-card border border-zine-border flex items-center justify-between gap-2.5 text-left transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="text-[20px] leading-none shrink-0" aria-hidden>{isVisible ? '👁' : '🙈'}</span>
                <span className="min-w-0">
                  <span className="block text-sm2 font-bold text-zine-ink leading-snug">Видимость на карте</span>
                  <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">
                    {isVisible ? 'Тебя видят люди рядом' : 'Сейчас режим невидимки'}
                  </span>
                </span>
              </span>
              <span
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-extrabold ${
                  isVisible ? 'bg-zine-sage text-white' : 'bg-zine-cardElevated border border-zine-border text-zine-inkMuted'
                }`}
              >
                {isVisible ? 'Вкл' : 'Выкл'}
              </span>
            </button>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('selection');
                  onClose();
                  onAddToHome();
                }}
                className="w-full min-h-[48px] px-3.5 py-2 rounded-zine-sm bg-zine-card border border-zine-border text-sm2 font-bold text-zine-ink flex items-center justify-center gap-2 text-center transition-transform active:scale-[0.98] cursor-pointer"
              >
                <span aria-hidden>📲</span>
                <span>Добавить на экран телефона</span>
              </button>
            </div>

            <div className="pt-1.5 text-center">
              <button
                type="button"
                onClick={() => {
                  telegramService.haptic('light');
                  setConfirmDeleteOpen(true);
                }}
                className="py-1.5 px-3 text-xs text-zine-inkMuted/75 underline underline-offset-2 active:text-zine-danger cursor-pointer"
              >
                Удалить аккаунт
              </button>
            </div>
          </div>
        </div>
      </BottomSheet>

      {badgesInfoOpen && (
        <BottomSheet title={EXPERIENCE_TEXTS.title} onClose={() => setBadgesInfoOpen(false)}>
          <div className="space-y-3">
            {totalHosted > 0 && (
              <div className="p-3.5 rounded-zine-sm bg-zine-card">
                <p className="text-sm2 font-bold text-zine-ink">{user.hostActive ? MEETUP_TEXTS.badgeActive : MEETUP_TEXTS.badgeStarter}</p>
                <p className="mt-1 text-xs text-zine-inkMuted">{MEETUP_TEXTS.hostedCount(totalHosted)}</p>
              </div>
            )}
            {user.isSupporter && (
              <div className="p-3.5 rounded-zine-sm bg-zine-card">
                <p className="text-sm2 font-bold text-zine-ink">{MEETUP_TEXTS.badgeSupporter}</p>
                <p className="mt-1 text-xs text-zine-inkMuted">{MEETUP_TEXTS.badgeSupporterText}</p>
              </div>
            )}
            {totalAttended > 0 && (
              <div className="p-3.5 rounded-zine-sm bg-zine-card">
                <p className="text-sm2 font-bold text-zine-ink">
                  {attBadge.emoji} {attBadge.label} · {attendedLabel(totalAttended)}
                </p>
                <p className="mt-1 text-xs text-zine-inkMuted">{EXPERIENCE_TEXTS.explanation}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('selection');
                setBadgesInfoOpen(false);
                setDonateOpen(true);
              }}
              className="w-full h-11 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer active:scale-[0.98] transition-transform"
            >
              🍩 {MEETUP_TEXTS.badgeDonate}
            </button>
          </div>
        </BottomSheet>
      )}

      {donateOpen && <DonateSheet onClose={() => setDonateOpen(false)} />}

      {confirmDeleteOpen && (
        <DeleteAccountSheet
          onConfirm={async () => {
            await onDeleteAccount();
            setConfirmDeleteOpen(false);
            onClose();
          }}
          onClose={() => setConfirmDeleteOpen(false)}
        />
      )}
    </>
  );
};

const AccountActionRow: React.FC<{
  element: NavigationElement;
  emoji: string;
  title: string;
  subtitle: string;
  rightBadge?: string;
  onClick: () => void;
}> = ({ element, emoji, title, subtitle, rightBadge, onClick }) => (
  <button
    data-analytics={element}
    type="button"
    onClick={onClick}
    className="w-full min-h-[54px] p-3.5 rounded-zine-sm bg-zine-card border border-zine-border flex items-center gap-2.5 text-left transition-transform active:scale-[0.98] cursor-pointer"
  >
    <span className="text-[20px] leading-none shrink-0" aria-hidden>{emoji}</span>
    <span className="flex-1 min-w-0">
      <span className="block text-sm2 font-bold text-zine-ink leading-snug">{title}</span>
      <span className="block mt-0.5 text-xs text-zine-inkMuted leading-snug">{subtitle}</span>
    </span>
    {rightBadge && (
      <span className="shrink-0 px-2 py-0.5 rounded-full bg-zine-cardElevated border border-zine-border text-xs font-semibold text-zine-inkMuted whitespace-nowrap">
        {rightBadge}
      </span>
    )}
    <ChevronRight size={17} className="shrink-0 text-zine-inkMuted" aria-hidden />
  </button>
);

/**
 * Шторка «🔔 Мои авторы»: список ведущих, на чьи будущие встречи ты подписан
 */
export const FollowedHostsSheet: React.FC<{
  events: AppEvent[];
  onClose: () => void;
  onOpenEvent: (ev: AppEvent) => void;
  onBrowseEvents: () => void;
  onChangedCount?: (count: number) => void;
}> = ({ events, onClose, onOpenEvent, onBrowseEvents, onChangedCount }) => {
  const openUser = useOpenUser();
  const [hosts, setHosts] = useState<{ telegramId: number; name: string; avatarUrl: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    setError(false);
    api
      .getFollowingHosts()
      .then((r) => {
        const list = r.hosts || [];
        setHosts(list);
        onChangedCount?.(list.length);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const unfollow = async (hostId: number) => {
    if (busyId) return;
    telegramService.haptic('light');
    setBusyId(hostId);
    try {
      await api.toggleHostFollow(hostId, false);
      const next = hosts.filter((h) => h.telegramId !== hostId);
      setHosts(next);
      onChangedCount?.(next.length);
      toast('Подписка отключена');
    } catch {
      toast('Не удалось отписаться, попробуй ещё раз');
    } finally {
      setBusyId(null);
    }
  };

  const now = Date.now();
  const nextEventOf = (hostId: number) =>
    events
      .filter((e) => Number(e.creator?.telegramId) === Number(hostId) && new Date(e.dateTime).getTime() > now)
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())[0];

  return (
    <BottomSheet title="🔔 Мои авторы" onClose={onClose}>
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-zine-sm bg-zine-card animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-zine bg-zine-card text-center space-y-3">
          <p className="text-body font-bold text-zine-ink">Не получилось загрузить список авторов</p>
          <p className="text-sm2 text-zine-inkMuted">Проверь интернет и попробуй ещё раз.</p>
          <button
            type="button"
            onClick={load}
            className="h-11 px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer"
          >
            Попробовать ещё раз
          </button>
        </div>
      ) : hosts.length === 0 ? (
        <div className="p-6 rounded-zine bg-zine-card text-center space-y-3">
          <div className="text-[40px] leading-none" aria-hidden>🔔</div>
          <p className="font-serif font-bold text-title text-zine-ink">Пока нет любимых авторов</p>
          <p className="text-sm2 text-zine-inkMuted">
            Нажми «🔔 Звать меня на новые встречи автора» внутри любой понравившейся сходки, и бот тихо позовёт тебя, когда этот человек соберёт новую компанию.
          </p>
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('selection');
              onClose();
              onBrowseEvents();
            }}
            className="h-11 px-6 rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer"
          >
            Посмотреть сходки
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-sm2 text-zine-inkMuted">
            Бот напишет тебе, когда кто-то из этих авторов соберёт новую встречу.
          </p>
          {hosts.map((h) => {
            const nextEv = nextEventOf(h.telegramId);
            return (
              <div key={h.telegramId} className="p-3 rounded-zine-sm bg-zine-card border border-zine-border space-y-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openUser(h.telegramId);
                    }}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <img
                      src={isOwnPhoto(h.avatarUrl) ? thumb(h.avatarUrl) : NO_PHOTO}
                      alt=""
                      className="w-11 h-11 shrink-0 rounded-full object-cover bg-zine-cardElevated border border-zine-border"
                    />
                    <span className="font-bold text-body text-zine-ink truncate">{h.name || 'Организатор'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === h.telegramId}
                    onClick={() => unfollow(h.telegramId)}
                    className="h-9 px-3 shrink-0 rounded-full border border-zine-border bg-zine-cardElevated text-xs font-semibold text-zine-inkMuted cursor-pointer disabled:opacity-50"
                  >
                    Отписаться
                  </button>
                </div>
                {nextEv && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEvent(nextEv);
                    }}
                    className="w-full px-3 py-2 rounded-zine-sm bg-zine-cardElevated border border-zine-border flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-zine-ink truncate">🗓 Ближайшая: {nextEv.title}</span>
                    <span className="text-xs font-bold text-zine-terracotta shrink-0">Открыть →</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </BottomSheet>
  );
};

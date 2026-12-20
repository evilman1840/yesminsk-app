import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ChevronDown, Clock, Globe, MapPin, Instagram, AtSign, Plus, Share2, Ticket, X } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService } from '../../services/telegram';
import { useBackButton } from '../../hooks/useTelegram';
import { track } from '../../analytics/runtime';
import type { AnalyticsPartnerLinkKind } from '../../analytics/contract';
import { Partner, partnerOpenState, minskNow } from './partners';

const openLink = (partner: Partner, kind: AnalyticsPartnerLinkKind, url: string) => {
  telegramService.haptic('light');
  track('gulyai_partner_link_clicked', { screen: 'map', partner_id: partner.id, partner_link_kind: kind });
  telegramService.openLink(url);
};

/** Компактная карточка партнёра: купон сверху, часы и адрес раскрываются по тапу */
export const PartnerSheet: React.FC<{
  partner: Partner;
  onClose: () => void;
  onCreateMeetup?: () => void;
}> = ({ partner, onClose, onCreateMeetup }) => {
  const [hoursOpen, setHoursOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const state = partnerOpenState(partner);
  const today = minskNow().day;
  const plaqueTop = partner.plaqueTop ?? partner.kind.toLowerCase();
  const plaqueBottom = partner.plaqueBottom ?? partner.name;

  return (
    <>
      <BottomSheet
        onClose={onClose}
        headerAction={
          <button
            onClick={() => {
              telegramService.haptic('light');
              void telegramService.sharePartner(partner);
            }}
            aria-label="Поделиться"
            className="w-11 h-11 rounded-full bg-zine-card text-zine-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <Share2 size={20} />
          </button>
        }
      >
        {/* Шапка: лого, имя, подпись и соцсети */}
        <div className="flex items-center gap-3 pt-1">
          <img
            src={partner.logo}
            alt=""
            className="w-14 h-14 shrink-0 rounded-full object-cover bg-white border-2 border-zine-border"
          />
          <div className="min-w-0 flex-1">
            <p className="text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{partner.kind}</p>
            <h3 className="font-serif font-bold text-title text-zine-ink leading-tight break-words">{partner.name}</h3>
            <p className="font-hand text-lead text-zine-terracotta leading-none">{partner.tagline}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            {partner.instagram && (
              <button
                onClick={() => openLink(partner, 'instagram', partner.instagram!)}
                aria-label="Instagram"
                className="w-11 h-11 rounded-full bg-zine-card text-zine-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                <Instagram size={20} />
              </button>
            )}
            {partner.threads && (
              <button
                onClick={() => openLink(partner, 'threads', partner.threads!)}
                aria-label="Threads"
                className="w-11 h-11 rounded-full bg-zine-card text-zine-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                <AtSign size={20} />
              </button>
            )}
          </div>
        </div>

        {/* Купон-билетик */}
        <div className="relative mt-4 rounded-zine bg-zine-terracotta/10 border-2 border-dashed border-zine-terracotta/50 p-4">
          <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-zine-cardElevated" />
          <span className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-zine-cardElevated" />
          <div className="flex items-center gap-3">
            <span className="font-serif font-bold text-[40px] leading-none text-zine-terracotta">{partner.discount.value}</span>
            <div className="min-w-0">
              <p className="text-body font-bold text-zine-ink leading-tight">{partner.discount.what}</p>
              <p className="text-sm2 text-zine-inkMuted leading-tight">для своих из ГУЛЯЙ!</p>
            </div>
          </div>
          {partner.discount.importantNote && (
            <div className="mt-3 rounded-zine-sm bg-zine-cardElevated/90 border border-zine-terracotta/40 px-3 py-2.5 flex items-start gap-2 text-left">
              <AlertCircle size={17} className="text-zine-terracotta shrink-0 mt-0.5" />
              <p className="text-sm2 font-semibold text-zine-ink leading-snug">{partner.discount.importantNote}</p>
            </div>
          )}
          <button
            onClick={() => {
              telegramService.haptic('medium');
              track('gulyai_partner_coupon_opened', { screen: 'map', partner_id: partner.id });
              setCouponOpen(true);
            }}
            className="mt-3 w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Ticket size={20} />
            {partner.discount.buttonLabel ?? 'Показать на кассе'}
          </button>
        </div>

        {onCreateMeetup && (
          <button
            onClick={onCreateMeetup}
            className="mt-3 w-full min-h-[48px] rounded-zine-sm border border-zine-border bg-zine-card text-zine-ink font-bold text-body flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Plus size={20} className="text-zine-terracotta" />
            Собрать здесь сходку
          </button>
        )}

        {/* Чем заняться (если у партнёра есть список активностей) */}
        {partner.highlights && partner.highlights.length > 0 && (
          <div className="mt-3 rounded-zine-sm bg-zine-card p-3.5 space-y-1.5">
            {partner.highlights.map((item) => (
              <p key={item} className="text-sm2 text-zine-ink leading-snug">{item}</p>
            ))}
          </div>
        )}

        {/* Часы: свёрнуты в одну строку */}
        <button
          onClick={() => {
            telegramService.haptic('selection');
            setHoursOpen((v) => !v);
          }}
          className="mt-3 w-full min-h-[48px] flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          aria-expanded={hoursOpen}
        >
          <Clock size={20} className={state.open ? 'text-zine-sage' : 'text-zine-inkMuted'} />
          <span className={`flex-1 text-body font-semibold ${state.open ? 'text-zine-sage' : 'text-zine-ink'}`}>{state.label}</span>
          <ChevronDown size={20} className={`text-zine-inkMuted transition-transform ${hoursOpen ? 'rotate-180' : ''}`} />
        </button>
        <div className={`grid transition-all duration-200 ${hoursOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
          <div className="overflow-hidden">
            <div className="ml-8 mb-2 space-y-1">
              {partner.hoursShort.map((h) => {
                const isToday = h.dayIndexes.includes(today);
                return (
                  <div key={h.days} className={`flex justify-between text-sm2 ${isToday ? 'font-bold text-zine-ink' : 'text-zine-inkMuted'}`}>
                    <span>{h.days}</span>
                    <span>{h.open}–{h.close}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Адрес: тап открывает Яндекс Карты */}
        <button
          onClick={() => openLink(partner, 'map', partner.mapUrl)}
          className="w-full min-h-[48px] flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
        >
          <MapPin size={20} className="text-zine-terracotta shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-body font-semibold text-zine-ink break-words">{partner.address}</span>
            {partner.addressHint && <span className="block text-sm2 text-zine-inkMuted">{partner.addressHint}</span>}
          </span>
          <span className="text-sm2 font-bold text-zine-terracotta shrink-0">Маршрут</span>
        </button>

        {/* Сайт / бронь (если есть) */}
        {partner.website && (
          <button
            onClick={() => openLink(partner, 'website', partner.website!.url)}
            className="w-full min-h-[48px] flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <Globe size={20} className="text-zine-terracotta shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-body font-semibold text-zine-ink break-words">{partner.website.label}</span>
              {partner.website.hint && <span className="block text-sm2 text-zine-inkMuted">{partner.website.hint}</span>}
            </span>
            <span className="text-sm2 font-bold text-zine-terracotta shrink-0">Открыть</span>
          </button>
        )}
      </BottomSheet>

      {couponOpen && <PartnerCoupon partner={partner} onClose={() => setCouponOpen(false)} />}
    </>
  );
};

/** Купон на весь экран: живые часы и анимация, чтобы на кассе видели, что это не скриншот */
export const PartnerCoupon: React.FC<{ partner: Partner; onClose: () => void }> = ({ partner, onClose }) => {
  const plaqueTop = partner.plaqueTop ?? partner.kind.toLowerCase();
  const plaqueBottom = partner.plaqueBottom ?? partner.name;
  const [now, setNow] = useState(() => new Date());
  useBackButton(onClose);
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const user = telegramService.getUser();
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || 'Гость ГУЛЯЙ!';
  const time = now.toLocaleTimeString('ru-RU', { timeZone: 'Europe/Minsk', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const date = now.toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk', day: 'numeric', month: 'long', weekday: 'long' });

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-zine-paper flex flex-col items-center px-5 pb-safe overflow-y-auto animate-in fade-in duration-200"
      style={{ paddingTop: 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top, 0px)) + var(--tg-content-safe-area-inset-top, 0px))' }}
    >
      <button
        onClick={onClose}
        aria-label="Закрыть"
        className="self-end mt-3 w-11 h-11 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <X size={22} />
      </button>

      <div className="flex-1 w-full max-w-[380px] flex flex-col items-center justify-center text-center">
        <div className="gulyai-partner-pin relative w-40 h-40">
          {partner.effect === 'sparks' ? (
            <svg className="gp-sparks absolute left-[18%] -top-[8%] w-[34%] h-[34%] overflow-visible" viewBox="0 0 44 44" style={{ filter: 'drop-shadow(0 0 2px rgba(217,92,60,.6))' }}>
              <path d="M12 18 L14 12 L16 18 L22 20 L16 22 L14 28 L12 22 L6 20 Z" fill="#FFD166" />
              <path d="M30 14 L31.5 9 L33 14 L38 15.5 L33 17 L31.5 22 L30 17 L25 15.5 Z" fill="#FFFDF9" />
              <path d="M22 30 L23 26 L24 30 L28 31 L24 32 L23 36 L22 32 L18 31 Z" fill="#F29F3D" />
            </svg>
          ) : (
            <svg className="gp-steam absolute left-[26%] -top-[14%] w-[30%] h-[50%] overflow-visible" viewBox="0 0 40 50" style={{ filter: 'drop-shadow(0 0 1.5px rgba(110,70,40,.45))' }}>
              {[10, 21, 32].map((x) => (
                <path key={x} d={`M${x} 48 C ${x - 8} 38, ${x + 6} 32, ${x - 1} 22 S ${x + 2} 6, ${x - 2} 0`} fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="4" strokeLinecap="round" />
              ))}
            </svg>
          )}
          <img src={partner.cup} alt="" className="relative w-full h-full" />
          {partner.effect === 'drip' && (
            <svg viewBox="0 0 24 30" className="pointer-events-none absolute left-[46%] top-[56%] w-[16%] h-[20%] -translate-x-1/2 overflow-visible">
              <path d="M4 0 L20 0 L15 8 C14 9.5 10 9.5 9 8 Z" fill="#A61855" />
              <path d="M7 0 L13 0 L11.5 7 L9.5 7 Z" fill="#D93B7A" opacity="0.55" />
              <path className="gp-drip-drop" d="M12 7 C12 7 15 11.5 15 13.5 A3 3 0 1 1 9 13.5 C9 11.5 12 7 12 7 Z" fill="#2A1208" stroke="#6B3A22" strokeWidth="0.8" />
              <path className="gp-drip-drop d2" d="M12 7 C12 7 15 11.5 15 13.5 A3 3 0 1 1 9 13.5 C9 11.5 12 7 12 7 Z" fill="#2A1208" stroke="#6B3A22" strokeWidth="0.8" />
            </svg>
          )}
          <div
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rotate-[14.5deg] text-center leading-none ${partner.plaqueBox ? 'rounded-[7px] border border-[#A86B32] px-2 py-1' : 'w-[37%]'}`}
            style={{
              left: `${(partner.plaqueX ?? 0.645) * 100}%`,
              top: `${(partner.plaqueY ?? 0.204) * 100}%`,
              ...(partner.plaqueBox ? { background: 'linear-gradient(180deg,#EBC38D 0%,#CF9354 100%)', boxShadow: '0 2px 0 #8A5220' } : {}),
              color: partner.pinTheme === 'violet' ? '#3B0764' : partner.pinTheme === 'sky' ? '#0C4A6E' : partner.pinTheme === 'berry' ? '#500724' : partner.pinTheme === 'noir' ? '#27272A' : partner.pinTheme === 'teal' ? '#064E3B' : '#4A2E1C',
              textShadow: '0 1px 0 rgba(255,255,255,.6)'
            }}
          >
            <div className="font-hand font-bold text-[13px] leading-[0.95] whitespace-nowrap">{plaqueTop}</div>
            <div className="font-serif font-extrabold text-[13px] tracking-tight leading-[1.05] whitespace-nowrap">{plaqueBottom}</div>
          </div>
        </div>

        <p className="mt-4 text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{partner.kind === 'Кофейня' ? `${partner.kind} ${partner.name}` : partner.name}</p>
        <p className="font-serif font-bold text-[64px] leading-none text-zine-terracotta mt-1">{partner.discount.value}</p>
        <p className="text-lead font-bold text-zine-ink mt-1">{partner.discount.what}</p>

        <div className="mt-6 w-full rounded-zine bg-zine-cardElevated border-2 border-dashed border-zine-terracotta/50 p-5">
          <p className="font-hand text-[26px] leading-none text-zine-terracotta">свой человек из ГУЛЯЙ!</p>
          <p className="mt-2 font-serif font-bold text-title text-zine-ink break-words">{name}</p>
          <p className="mt-3 font-sans font-extrabold text-[34px] leading-none tabular-nums text-zine-ink">{time}</p>
          <p className="mt-1 text-sm2 text-zine-inkMuted">{date}</p>
        </div>

        {partner.discount.importantNote ? (
          <div className="mt-5 w-full rounded-zine-sm bg-zine-terracotta/10 border border-zine-terracotta/40 px-3.5 py-2.5 flex items-start gap-2 text-left">
            <AlertCircle size={18} className="text-zine-terracotta shrink-0 mt-0.5" />
            <p className="text-sm2 font-semibold text-zine-ink leading-snug">{partner.discount.importantNote}</p>
          </div>
        ) : (
          <p className="mt-5 text-sm2 text-zine-inkMuted">{partner.discount.note}</p>
        )}
      </div>
    </div>,
    document.body
  );
};

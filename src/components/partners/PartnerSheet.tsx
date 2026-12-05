import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Clock, MapPin, Instagram, AtSign, Ticket, X } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService } from '../../services/telegram';
import { useBackButton } from '../../hooks/useTelegram';
import { Partner, partnerOpenState, minskNow } from './partners';

const open = (url: string) => {
  telegramService.haptic('light');
  telegramService.openLink(url);
};

/** Компактная карточка партнёра: купон сверху, часы и адрес раскрываются по тапу */
export const PartnerSheet: React.FC<{ partner: Partner; onClose: () => void }> = ({ partner, onClose }) => {
  const [hoursOpen, setHoursOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const state = partnerOpenState(partner);
  const today = minskNow().day;
  const todayIsWeekend = today === 0 || today === 6;

  return (
    <>
      <BottomSheet onClose={onClose}>
        {/* Шапка: лого, имя, подпись и соцсети */}
        <div className="flex items-center gap-3 pt-1">
          <img
            src={partner.logo}
            alt=""
            className="w-14 h-14 shrink-0 rounded-full object-cover bg-white border-2 border-zine-border"
          />
          <div className="min-w-0 flex-1">
            <p className="text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{partner.kind}</p>
            <h3 className="font-serif font-bold text-title text-zine-ink leading-tight truncate">{partner.name}</h3>
            <p className="font-hand text-lead text-zine-terracotta leading-none">{partner.tagline}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            {partner.instagram && (
              <button
                onClick={() => open(partner.instagram!)}
                aria-label="Instagram"
                className="w-11 h-11 rounded-full bg-zine-card text-zine-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                <Instagram size={20} />
              </button>
            )}
            {partner.threads && (
              <button
                onClick={() => open(partner.threads!)}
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
          <button
            onClick={() => {
              telegramService.haptic('medium');
              setCouponOpen(true);
            }}
            className="mt-3 w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Ticket size={20} />
            Показать на кассе
          </button>
        </div>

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
                const isToday = h.days.startsWith('Сб') === todayIsWeekend;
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
          onClick={() => open(partner.mapUrl)}
          className="w-full min-h-[48px] flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
        >
          <MapPin size={20} className="text-zine-terracotta shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-body font-semibold text-zine-ink truncate">{partner.address}</span>
            {partner.addressHint && <span className="block text-sm2 text-zine-inkMuted">{partner.addressHint}</span>}
          </span>
          <span className="text-sm2 font-bold text-zine-terracotta shrink-0">Маршрут</span>
        </button>
      </BottomSheet>

      {couponOpen && <PartnerCoupon partner={partner} onClose={() => setCouponOpen(false)} />}
    </>
  );
};

/** Купон на весь экран: живые часы и пар, чтобы бариста видел, что это не скриншот */
const PartnerCoupon: React.FC<{ partner: Partner; onClose: () => void }> = ({ partner, onClose }) => {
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
          <svg className="gp-steam absolute left-[26%] -top-[14%] w-[30%] h-[50%] overflow-visible" viewBox="0 0 40 50" style={{ filter: 'drop-shadow(0 0 1.5px rgba(110,70,40,.45))' }}>
            {[10, 21, 32].map((x) => (
              <path key={x} d={`M${x} 48 C ${x - 8} 38, ${x + 6} 32, ${x - 1} 22 S ${x + 2} 6, ${x - 2} 0`} fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="4" strokeLinecap="round" />
            ))}
          </svg>
          <img src={partner.cup} alt="" className="relative w-full h-full" />
          <div
            className="pointer-events-none absolute left-[64.5%] top-[19%] w-[35%] -translate-x-1/2 -translate-y-1/2 rotate-[13deg] text-center leading-none text-[#4A2E1C]"
            style={{ textShadow: '0 1px 0 rgba(255,240,215,.55)' }}
          >
            <div className="font-hand font-bold text-[14px] leading-[0.92] whitespace-nowrap">{partner.kind.toLowerCase()}</div>
            <div className="font-serif font-extrabold text-[15px] leading-[1.05] whitespace-nowrap">{partner.name}</div>
          </div>
        </div>

        <p className="mt-4 text-cap font-bold uppercase tracking-wide text-zine-inkMuted">{partner.kind} {partner.name}</p>
        <p className="font-serif font-bold text-[64px] leading-none text-zine-terracotta mt-1">{partner.discount.value}</p>
        <p className="text-lead font-bold text-zine-ink mt-1">{partner.discount.what}</p>

        <div className="mt-6 w-full rounded-zine bg-zine-cardElevated border-2 border-dashed border-zine-terracotta/50 p-5">
          <p className="font-hand text-[26px] leading-none text-zine-terracotta">свой человек из ГУЛЯЙ!</p>
          <p className="mt-2 font-serif font-bold text-title text-zine-ink break-words">{name}</p>
          <p className="mt-3 font-sans font-extrabold text-[34px] leading-none tabular-nums text-zine-ink">{time}</p>
          <p className="mt-1 text-sm2 text-zine-inkMuted">{date}</p>
        </div>

        <p className="mt-5 text-sm2 text-zine-inkMuted">{partner.discount.note}</p>
      </div>
    </div>,
    document.body
  );
};

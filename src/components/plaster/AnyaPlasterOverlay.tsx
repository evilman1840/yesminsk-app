import React, { useState } from 'react';
import type { AnyaPlasterPublic, PlasterTabKey } from '../../types';
import { telegramService } from '../../services/telegram';

export const PhoenixWingIcon: React.FC<{ size?: number; className?: string }> = ({ size = 18, className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    className={`inline-block shrink-0 align-[-3px] ${className}`}
    aria-hidden="true"
  >
    <path
      d="M3 16C3 9.8 8.2 4.6 15.6 3.8C14.6 6.3 15.2 8.1 18 8.4C15.9 10.4 16.2 12 18.9 12.6C16.3 15.3 12.9 17.3 8.7 17.9L3 16Z"
      fill="#D95C3C"
    />
    <circle cx="15.8" cy="15.8" r="5.6" fill="#D95C3C" stroke="#FFFDF9" strokeWidth="1.5" />
    <path
      d="M13.4 15.8L15 17.4L18.2 14.1"
      stroke="#FFFDF9"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const PhoenixWingButton: React.FC<{
  onClick: (e: React.MouseEvent) => void;
  size?: number;
  label?: string;
}> = ({ onClick, size = 20, label = 'Значок открытости с крылом - нажми, чтобы узнать подробнее' }) => (
  <button
    type="button"
    aria-label={label}
    onClick={(e) => {
      e.stopPropagation();
      telegramService.haptic('light');
      onClick(e);
    }}
    className="inline-flex items-center justify-center w-8 h-8 -my-1 rounded-full hover:bg-zine-terracotta/10 active:scale-95 transition-transform cursor-pointer shrink-0"
  >
    <PhoenixWingIcon size={size} />
  </button>
);

interface AnyaPlasterOverlayProps {
  plaster: AnyaPlasterPublic;
  onOpenTab: (tab: PlasterTabKey) => void;
  showCoachHint?: boolean;
  onDismissCoach?: () => void;
  compact?: boolean;
}

/**
 * 3D-пластырь с живой фразой и спрятанными под его верхним швом прошитыми цветными закладками:
 * - В покое видны только анимированные цветные кончики без повторяющихся слов.
 * - 1-й клик плавно выдвигает закладку с подписью («Мой вайб ›», «Я без маски ›», «Ключ ко мне ›»).
 * - 2-й клик (или клик по самому пластырю) открывает подробную шторку сразу на нужной вкладке.
 */
export const AnyaPlasterOverlay: React.FC<AnyaPlasterOverlayProps> = ({
  plaster,
  onOpenTab,
  showCoachHint = false,
  onDismissCoach,
  compact = false
}) => {
  const [peekingTab, setPeekingTab] = useState<PlasterTabKey | null>(null);

  const tabs: { key: PlasterTabKey; label: string; bg: string; text: string; delay: string; tilt: string }[] = [];
  if (plaster.vibe && plaster.vibe.visible !== false) {
    tabs.push({
      key: 'vibe',
      label: 'Мой вайб ›',
      bg: 'linear-gradient(160deg, #EF7E5A, #C84A29)',
      text: '#FFFDF9',
      delay: '0s',
      tilt: '-1.8deg'
    });
  }
  if (plaster.unmasked?.include && plaster.unmasked.visible !== false) {
    tabs.push({
      key: 'unmasked',
      label: 'Я без маски ›',
      bg: 'linear-gradient(160deg, #8EB693, #557E5B)',
      text: '#FFFDF9',
      delay: '0.55s',
      tilt: '0.7deg'
    });
  }
  if (plaster.key && plaster.key.visible !== false) {
    tabs.push({
      key: 'key',
      label: 'Ключ ко мне ›',
      bg: 'linear-gradient(160deg, #F9CE69, #DA9922)',
      text: '#24170B',
      delay: '1.1s',
      tilt: '1.6deg'
    });
  }

  const handleBookmarkClick = (e: React.MouseEvent, tabKey: PlasterTabKey) => {
    e.stopPropagation();
    telegramService.haptic('light');
    if (showCoachHint && onDismissCoach) onDismissCoach();
    if (peekingTab === tabKey) {
      setPeekingTab(null);
      onOpenTab(tabKey);
    } else {
      setPeekingTab(tabKey);
    }
  };

  const handlePlasterClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    telegramService.haptic('light');
    if (showCoachHint && onDismissCoach) onDismissCoach();
    onOpenTab(peekingTab || tabs[0]?.key || 'vibe');
  };

  return (
    <div
      data-no-swipe
      className={`absolute inset-x-3 z-20 pointer-events-none flex flex-col items-center ${compact ? 'bottom-2' : 'bottom-3'}`}
    >
      <style>{`
        @keyframes gulyaiBmBreath {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
      `}</style>

      {showCoachHint && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onDismissCoach) onDismissCoach();
            onOpenTab(tabs[0]?.key || 'vibe');
          }}
          className="pointer-events-auto mb-7 w-full max-w-[322px] rounded-2xl border border-zine-terracotta/80 bg-[#FFFDF9]/95 px-3 py-2 shadow-lg flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
        >
          <img
            src="/anya-plaster/anya-avatar.webp"
            alt="Аня"
            className="w-8 h-8 rounded-full object-cover border border-zine-terracotta shrink-0"
          />
          <span className="font-hand text-[19px] leading-[1.08] text-[#B54326]">
            Новое! Нажми на цветной кончик или пластырь - узнаешь человека без маски 👇
          </span>
        </button>
      )}

      <div
        className="relative w-full max-w-[326px] pointer-events-auto select-none"
        style={{
          aspectRatio: '1208 / 342',
          transform: 'rotate(-1.5deg)'
        }}
      >
        {/* Спрятанные за верхним швом прошитые цветные закладки */}
        {tabs.length > 0 && (
          <div
            className="absolute flex items-end justify-center gap-1.5"
            style={{
              left: '10%',
              right: '17%',
              top: '6%',
              marginTop: '-30px',
              height: '30px',
              zIndex: 2
            }}
          >
            {tabs.map((t) => {
              const isOpen = peekingTab === t.key;
              return (
                <div
                  key={t.key}
                  style={{
                    transform: `rotate(${t.tilt})`,
                    animation: isOpen ? 'none' : `gulyaiBmBreath 3s ease-in-out ${t.delay} infinite`
                  }}
                >
                  <button
                    type="button"
                    aria-label={t.label}
                    aria-expanded={isOpen}
                    onClick={(e) => handleBookmarkClick(e, t.key)}
                    className="flex items-center justify-center cursor-pointer overflow-hidden whitespace-nowrap"
                    style={{
                      background: t.bg,
                      color: t.text,
                      height: isOpen ? '28px' : '15px',
                      minWidth: isOpen ? '84px' : '44px',
                      padding: isOpen ? '0 10px' : '0 6px',
                      borderRadius: '8px 8px 2px 2px',
                      border: '1px dashed rgba(255,248,236,0.75)',
                      borderBottom: 'none',
                      fontSize: '11px',
                      fontWeight: 800,
                      boxShadow: '0 -2px 7px rgba(18,10,4,0.24)',
                      transform: isOpen ? 'translateY(-3px)' : 'translateY(0)',
                      transition: 'height 0.24s cubic-bezier(0.19, 1.15, 0.3, 1), min-width 0.24s cubic-bezier(0.19, 1.15, 0.3, 1), transform 0.24s cubic-bezier(0.19, 1.15, 0.3, 1)'
                    }}
                  >
                    <span
                      style={{
                        opacity: isOpen ? 1 : 0,
                        transition: 'opacity 0.16s ease'
                      }}
                    >
                      {t.label}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Сам 3D-пластырь */}
        <button
          type="button"
          onClick={handlePlasterClick}
          aria-label={`Пластырь: ${plaster.plasterPhrase}. Нажми, чтобы раскрыть закладки`}
          className="relative w-full h-full block cursor-pointer active:scale-[0.985] transition-transform"
          style={{ zIndex: 3 }}
        >
          <img
            src="/anya-plaster/plaster-3d.webp"
            alt=""
            draggable={false}
            className="w-full h-full object-contain block pointer-events-none"
            style={{ filter: 'drop-shadow(0 5px 11px rgba(16,10,5,0.34))' }}
          />
          <span
            className="absolute flex items-center justify-center text-center font-serif font-bold italic pointer-events-none"
            style={{
              top: '10%',
              bottom: '23%',
              left: '16.5%',
              right: '22.5%',
              padding: '2px 4px',
              fontSize: compact ? '12.6px' : '13.6px',
              lineHeight: 1.12,
              color: '#1E130C',
              textShadow: '0 0.7px 0 rgba(255,250,240,0.82)'
            }}
          >
            {plaster.plasterPhrase}
          </span>
        </button>
      </div>
    </div>
  );
};

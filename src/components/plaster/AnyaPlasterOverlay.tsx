import { ui } from '../../i18n/translate';
import React, { useId, useState } from 'react';
import type { AnyaPlasterPublic, PlasterTabKey } from '../../types';
import { telegramService } from '../../services/telegram';
import { PlusPlaster, type Material } from './PlusFittingRoom';
import { PLUS_ART } from '../../plus/Look';

/**
 * Объёмный 3D-значок открытости «Крыло феникса с галочкой» (из 3 взлетающих перьев):
 * эмалевый нижний скос, тёплый пламенный градиент, золотистые блики перьев и светлый контур
 * для отличной читаемости и в тёмной, и в светлой теме.
 */
export const PhoenixWingIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 22,
  className = ''
}) => {
  const rawId = useId().replace(/:/g, '');
  const gBevel = `wgbv-${rawId}`;
  const gBody = `wgbd-${rawId}`;
  const gSheen = `wgsh-${rawId}`;
  const gRim = `wgrm-${rawId}`;

  return (
    <svg
      viewBox="0 0 30 30"
      width={size}
      height={size}
      fill="none"
      className={`inline-block shrink-0 align-[-4px] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gBevel} x1="4" y1="26" x2="25" y2="5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6E1E0A" />
          <stop offset="60%" stopColor="#9E3116" />
          <stop offset="100%" stopColor="#C8631E" />
        </linearGradient>
        <linearGradient id={gBody} x1="3.5" y1="24" x2="26.5" y2="3" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B83A1B" />
          <stop offset="42%" stopColor="#E25F3B" />
          <stop offset="78%" stopColor="#F39A3B" />
          <stop offset="100%" stopColor="#FCE08B" />
        </linearGradient>
        <linearGradient id={gSheen} x1="6" y1="18" x2="24" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C9" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFDF7" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={gRim} x1="3" y1="24" x2="26" y2="3" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD8B8" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#FFF9E6" stopOpacity="0.96" />
        </linearGradient>
      </defs>
      {/* Нижний 3D-скос эмали */}
      <path
        d="M3.6 18.0 C3.6 10.9 9.9 5.5 19.3 3.9 C22.7 3.4 25.7 3.7 26.7 4.4 C25.5 6.9 23.2 8.7 20.5 9.6 C23.1 9.4 25.2 9.8 26.1 10.6 C24.7 13.1 22.2 14.7 19.5 15.5 C21.7 15.6 23.5 16.1 24.2 16.9 C22.3 20.3 18.3 23.9 13.2 25.5 C7.8 27.1 3.6 23.5 3.6 18.0 Z"
        fill={`url(#${gBevel})`}
      />
      {/* Скульптурное крыло феникса из 3 перьев */}
      <path
        d="M3.4 16.7 C3.4 9.6 9.8 4.2 19.2 2.7 C22.6 2.2 25.6 2.5 26.6 3.2 C25.4 5.7 23.1 7.5 20.4 8.4 C23.0 8.2 25.1 8.6 26.0 9.4 C24.6 11.9 22.1 13.5 19.4 14.3 C21.6 14.4 23.4 14.9 24.1 15.7 C22.2 19.1 18.2 22.7 13.1 24.3 C7.7 25.9 3.4 22.3 3.4 16.7 Z"
        fill={`url(#${gBody})`}
        stroke={`url(#${gRim})`}
        strokeWidth="0.85"
      />
      {/* Глянцевые 3D-блики по гребням перьев */}
      <path
        d="M6.5 11.8 C9.8 7.5 15.7 4.8 23.4 3.8"
        stroke={`url(#${gSheen})`}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M15.2 9.9 C18.2 9.2 21.1 9.0 23.8 9.4"
        stroke="#FFF6DC"
        strokeOpacity="0.52"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      {/* Тень + белоснежная 3D-галочка прямо в сердце крыла */}
      <path
        d="M8.8 16.7 L12.2 20.1 L19.5 12.2"
        stroke="#7A220C"
        strokeOpacity="0.48"
        strokeWidth="3.0"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 15.9 L12.2 19.3 L19.5 11.4"
        stroke="#FFFDF9"
        strokeWidth="2.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const PhoenixWingButton: React.FC<{
  onClick: (e: React.MouseEvent) => void;
  size?: number;
  label?: string;
}> = ({
  onClick,
  size = 24,
  label = 'Значок открытости с крылом - нажми, чтобы узнать подробнее'
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={(e) => {
      e.stopPropagation();
      telegramService.haptic('light');
      onClick(e);
    }}
    className="relative inline-flex items-center justify-center w-8 h-8 -my-1 rounded-full active:scale-95 hover:scale-105 transition-transform cursor-pointer shrink-0 before:content-[''] before:absolute before:-inset-1.5"
    style={{
      background:
        'radial-gradient(circle at 38% 30%, rgba(245,174,61,0.22), rgba(217,92,60,0.08) 68%, transparent 100%)',
      filter:
        'drop-shadow(0 2px 4px rgba(18,8,3,0.40)) drop-shadow(0 0 6px rgba(245,166,61,0.22))'
    }}
  >
    <PhoenixWingIcon size={size} className="align-middle" />
  </button>
);

interface AnyaPlasterOverlayProps {
  material?: Material;
  plaster: AnyaPlasterPublic;
  onOpenTab: (tab: PlasterTabKey) => void;
  showCoachHint?: boolean;
  onDismissCoach?: () => void;
  compact?: boolean;
}

/**
 * Компактный 3D-пластырь у самой нижней кромки ВНУТРИ фото (bottom-[2px]):
 * - 100% полупрозрачного пластыря лежит поверх фото (без тёмного свеса за край снимка).
 * - Объёмные 3D-корешки с тиснёным микро-символом (✦, 🩹, 🗝 + ⌃) без повторяющихся слов:
 *   имеют скрытый 14px стебель под верхним клеящим швом с контактной тенью, никогда не
 *   отрываются от пластыря и открывают свою карточку сразу в 1 касание.
 */
export const AnyaPlasterOverlay: React.FC<AnyaPlasterOverlayProps> = ({
  material,
  plaster,
  onOpenTab,
  showCoachHint = false,
  onDismissCoach,
  compact = false
}) => {
  const [pullingKey, setPullingKey] = useState<PlasterTabKey | null>(null);

  const tabs: {
    key: PlasterTabKey;
    ariaLabel: string;
    glyph: string;
    bg: string;
    text: string;
    borderColor: string;
    stitchColor: string;
    delay: string;
    tilt: string;
  }[] = [];

  if (plaster.vibe && plaster.vibe.visible !== false) {
    tabs.push({
      key: 'vibe',
      ariaLabel: 'Открыть закладку Мой вайб',
      glyph: '✦',
      bg: 'radial-gradient(120% 90% at 50% 0%, rgba(255,236,218,0.28) 0%, transparent 62%), linear-gradient(162deg, #F2825E 0%, #DF613E 54%, #C44625 100%)',
      text: '#FFFDF9',
      borderColor: 'rgba(255,246,234,0.68)',
      stitchColor: 'rgba(255,252,245,0.34)',
      delay: '0s',
      tilt: '-1.4deg'
    });
  }
  if (plaster.unmasked?.include && plaster.unmasked.visible !== false) {
    tabs.push({
      key: 'unmasked',
      ariaLabel: 'Открыть закладку Я без маски',
      glyph: '🩹',
      bg: 'radial-gradient(120% 90% at 50% 0%, rgba(242,255,244,0.26) 0%, transparent 62%), linear-gradient(162deg, #92BA97 0%, #6D9972 54%, #517957 100%)',
      text: '#FFFDF9',
      borderColor: 'rgba(240,255,242,0.66)',
      stitchColor: 'rgba(255,252,245,0.34)',
      delay: '0.55s',
      tilt: '0.4deg'
    });
  }
  if (plaster.key && plaster.key.visible !== false) {
    tabs.push({
      key: 'key',
      ariaLabel: 'Открыть закладку Ключ ко мне',
      glyph: '🗝',
      bg: 'radial-gradient(120% 90% at 50% 0%, rgba(255,252,232,0.42) 0%, transparent 62%), linear-gradient(162deg, #FBD371 0%, #ECB240 56%, #D5941F 100%)',
      text: '#24170B',
      borderColor: 'rgba(255,251,228,0.85)',
      stitchColor: 'rgba(44,28,12,0.24)',
      delay: '1.1s',
      tilt: '1.5deg'
    });
  }

  const handleBookmarkClick = (e: React.MouseEvent, tabKey: PlasterTabKey) => {
    e.stopPropagation();
    telegramService.haptic('light');
    if (showCoachHint && onDismissCoach) onDismissCoach();
    setPullingKey(tabKey);
    window.setTimeout(() => {
      setPullingKey(null);
      onOpenTab(tabKey);
    }, 85);
  };

  const handlePlasterClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    telegramService.haptic('light');
    if (showCoachHint && onDismissCoach) onDismissCoach();
    onOpenTab(tabs[0]?.key || 'vibe');
  };

  return (
    <div
      data-no-swipe
      className="absolute inset-x-2 bottom-[2px] z-20 pointer-events-none flex flex-col items-center"
    >
      <style>{`
        @keyframes gulyaiBmSeamWave {
          0%, 66%, 100% {
            transform: translate3d(0, 14px, 0) rotate(var(--bm-tilt, 0deg));
          }
          26% {
            transform: translate3d(0, 11.2px, 0) rotate(var(--bm-tilt, 0deg));
          }
          44% {
            transform: translate3d(0, 12.8px, 0) rotate(var(--bm-tilt, 0deg));
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .gulyai-bm-tab {
            animation: none !important;
          }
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
          className="pointer-events-auto mb-6 w-full max-w-[316px] rounded-2xl border border-zine-terracotta/75 bg-zine-cardElevated/95 backdrop-blur-md px-3 py-2 shadow-lg flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
        >
          <img
            src="/anya-plaster/anya-avatar.webp"
            alt="Аня"
            className="w-8 h-8 rounded-full object-cover border border-zine-terracotta shrink-0"
          />
          <span className="font-hand text-[19px] leading-[1.08] text-zine-terracotta">
            Новое! Нажми на цветную закладку или пластырь - узнаешь человека без маски 👇
          </span>
        </button>
      )}

      <div
        className="relative w-[88%] max-w-[308px] select-none pointer-events-none"
        style={{
          height: material && material !== 'cotton' ? 'auto' : compact ? '48px' : '55px',
          transform: 'rotate(-1.2deg)'
        }}
      >
        {/* Слот 3D-корешков по верхнему клеящему краю пластыря:
            нижние 14px стебля каждого язычка спрятаны под швом (clip-path), поэтому при волне
            язычок естественно выдвигается из-под пластыря без пустой щели и не просвечивает сквозь марлю */}
        {tabs.length > 0 && (
          <div
            className="absolute flex items-end justify-center gap-2 pointer-events-none"
            style={{
              left: '11%',
              right: '17%',
              top: '3px',
              marginTop: '-36px',
              height: '36px',
              zIndex: 2,
              clipPath: 'inset(-22px -20px 0 -20px)'
            }}
          >
            {tabs.map((t) => {
              const isPulling = pullingKey === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-label={ui(t.ariaLabel)}
                  onClick={(e) => handleBookmarkClick(e, t.key)}
                  className="gulyai-bm-tab relative pointer-events-auto cursor-pointer select-none inline-flex items-start justify-center gap-[3px] before:content-[''] before:absolute before:-top-4 before:-inset-x-1 before:bottom-0"
                  style={
                    {
                      '--bm-tilt': t.tilt,
                      width: compact ? '46px' : '52px',
                      height: '36px',
                      padding: '4px 0 13px',
                      borderRadius: '10px 10px 0 0',
                      border: `1px solid ${t.borderColor}`,
                      borderBottom: 'none',
                      background: t.bg,
                      color: t.text,
                      boxShadow:
                        'inset 0 1.2px 0 rgba(255,252,245,0.58), 0 -3px 9px rgba(12,7,3,0.26)',
                      transform: isPulling
                        ? 'translate3d(0, 7px, 0) rotate(0deg)'
                        : `translate3d(0, 14px, 0) rotate(${t.tilt})`,
                      animation: isPulling
                        ? 'none'
                        : `gulyaiBmSeamWave 4.2s cubic-bezier(0.4, 0, 0.2, 1) ${t.delay} infinite`,
                      transition: 'transform 0.16s cubic-bezier(0.2, 1.1, 0.3, 1)'
                    } as React.CSSProperties
                  }
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute"
                    style={{
                      inset: '2.5px 3px 0 3px',
                      borderRadius: '7.5px 7.5px 0 0',
                      border: `1px dashed ${t.stitchColor}`,
                      borderBottom: 'none'
                    }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: compact ? '10.5px' : '11.5px',
                      lineHeight: 1,
                      marginTop: '1px',
                      filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.20))'
                    }}
                  >
                    {t.glyph}
                  </span>
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: '9.5px',
                      lineHeight: 1,
                      fontWeight: 900,
                      opacity: 0.84,
                      marginTop: '2px'
                    }}
                  >
                    ⌃
                  </span>
                </button>
              );
            })}
            {/* Мягкая контактная тень от кромки пластыря на основании корешков */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute"
              style={{
                left: '4%',
                right: '4%',
                bottom: 0,
                height: '6px',
                zIndex: 8,
                background:
                  'linear-gradient(0deg, rgba(18,10,4,0.34) 0%, rgba(18,10,4,0.08) 55%, rgba(18,10,4,0) 100%)'
              }}
            />
          </div>
        )}

        {/* Сам 3D-пластырь: боковые перфорированные края прозрачные, а под центральной марлей тёплый хлопковый слой под текстурой ткани для чёткого чтения текста на любом фото */}
        <button
          type="button"
          onClick={handlePlasterClick}
          aria-label={ui(`Пластырь: ${plaster.plasterPhrase}. Нажми, чтобы открыть ценности и границы`)}
          className="relative w-full h-full block pointer-events-auto cursor-pointer active:scale-[0.986] transition-transform"
          style={{ zIndex: 4 }}
        >
          {material && material !== 'cotton' ? (
            <PlusPlaster kind={material} art={PLUS_ART} phrase={plaster.plasterPhrase} />
          ) : <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{
              zIndex: 1,
              top: '14%',
              bottom: '22%',
              left: '15.5%',
              right: '20.5%',
              borderRadius: '8px',
              background:
                'linear-gradient(180deg, rgba(247,234,212,0.96) 0%, rgba(235,217,188,0.95) 100%)',
              filter: 'blur(2.5px)'
            }}
          />
          <img
            src="/anya-plaster/plaster-3d.webp"
            alt=""
            draggable={false}
            className="relative w-full h-full object-fill block pointer-events-none"
            style={{
              zIndex: 2,
              opacity: 0.90,
              filter: 'drop-shadow(0 4px 10px rgba(10,6,3,0.36))'
            }}
          />
          <span
            className="absolute flex items-center justify-center text-center font-serif font-bold italic pointer-events-none"
            style={{
              zIndex: 3,
              top: '8%',
              bottom: '16%',
              left: '15%',
              right: '20%',
              padding: '1px 5px',
              fontSize: compact ? '12.6px' : '13.8px',
              lineHeight: 1.12,
              letterSpacing: '-0.01em',
              color: '#150C06',
              textShadow: '0 0.8px 0 rgba(255,250,240,0.94)'
            }}
          >
            {plaster.plasterPhrase}
          </span>
          </>}
        </button>
      </div>
    </div>
  );
};

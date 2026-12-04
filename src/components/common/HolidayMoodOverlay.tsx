import React from 'react';
import { telegramService } from '../../services/telegram';
import { useHolidayMood } from '../../utils/holidayMood';
import './holidayMood.css';

/**
 * Деликатное новогоднее настроение в палитре «Тёплого зина»:
 * мягкие тёплые огоньки по периметру экрана и редкий неспешный снежок сверху.
 * Полностью прозрачно для нажатий (pointer-events-none) и отключается пользователем в меню.
 */

const BULB_COLORS = [
  { fill: '#E2A03F', glow: 'rgba(226, 160, 63, 0.65)' },  // горчичный тёплый
  { fill: '#D95C3C', glow: 'rgba(217, 92, 60, 0.6)' },    // терракота
  { fill: '#6EA4CE', glow: 'rgba(110, 164, 206, 0.58)' }, // зимний небесный
  { fill: '#5B7B68', glow: 'rgba(91, 123, 104, 0.58)' },  // хвойный шалфей
  { fill: '#E88B74', glow: 'rgba(232, 139, 116, 0.6)' }   // тёплый румянец
];

// Верхняя гирлянда (11 огоньков с мягкой дугой)
const TOP_BULBS = [
  { x: 4, y: 2 },
  { x: 13, y: 6 },
  { x: 22, y: 8 },
  { x: 31, y: 5 },
  { x: 40, y: 2 },
  { x: 50, y: 6 },
  { x: 60, y: 8 },
  { x: 69, y: 5 },
  { x: 78, y: 2 },
  { x: 87, y: 6 },
  { x: 96, y: 3 }
];

// Боковые огоньки вдоль левого и правого краёв (5 на сторону)
const SIDE_Y = [18, 34, 51, 68, 84];

// Нижние огоньки по краю экрана (7 штук)
const BOTTOM_X = [8, 22, 36, 50, 64, 78, 92];

// 14 редких неспешных снежинок: разные размеры, скорости и фазы, чтобы не рябило в глазах
const SNOWFLAKES = [
  { left: 6, size: 4, dur: 14.5, delay: -2.0, drift: 14, opacity: 0.42 },
  { left: 15, size: 5, dur: 17.0, delay: -9.5, drift: -16, opacity: 0.36 },
  { left: 23, size: 3.5, dur: 12.5, delay: -5.2, drift: 12, opacity: 0.45 },
  { left: 31, size: 5.5, dur: 18.5, delay: -13.1, drift: -18, opacity: 0.32 },
  { left: 39, size: 4, dur: 15.2, delay: -3.8, drift: 15, opacity: 0.4 },
  { left: 47, size: 3.5, dur: 13.4, delay: -8.0, drift: -12, opacity: 0.38 },
  { left: 54, size: 5, dur: 16.6, delay: -11.4, drift: 17, opacity: 0.34 },
  { left: 62, size: 4, dur: 14.0, delay: -1.3, drift: -15, opacity: 0.44 },
  { left: 70, size: 5.5, dur: 19.0, delay: -6.7, drift: 14, opacity: 0.3 },
  { left: 77, size: 3.5, dur: 12.8, delay: -10.2, drift: -13, opacity: 0.42 },
  { left: 84, size: 4.5, dur: 15.8, delay: -4.6, drift: 16, opacity: 0.38 },
  { left: 91, size: 4, dur: 14.2, delay: -12.5, drift: -14, opacity: 0.4 },
  { left: 27, size: 4, dur: 16.0, delay: -14.8, drift: 11, opacity: 0.35 },
  { left: 66, size: 4.5, dur: 17.5, delay: -7.4, drift: -12, opacity: 0.36 }
];

const Bulb: React.FC<{
  index: number;
  style: React.CSSProperties;
  size?: number;
}> = ({ index, style, size = 6 }) => {
  const c = BULB_COLORS[index % BULB_COLORS.length];
  const dur = 3.2 + (index % 5) * 0.55;
  const delay = -((index * 0.73) % 4.5);

  return (
    <span
      className="holiday-bulb absolute rounded-full"
      style={
        {
          ...style,
          width: size,
          height: size,
          backgroundColor: c.fill,
          boxShadow: `0 0 ${size + 3}px 1px ${c.glow}`,
          '--twinkle-dur': `${dur.toFixed(2)}s`,
          '--twinkle-delay': `${delay.toFixed(2)}s`
        } as React.CSSProperties
      }
    />
  );
};

export const HolidayMoodOverlay: React.FC = () => {
  const [enabled] = useHolidayMood();
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[60] overflow-hidden select-none"
    >
      {/* Верхняя гирлянда с тонкой нитью */}
      <div
        className="absolute inset-x-0"
        style={{ top: 'var(--tg-safe-area-inset-top, env(safe-area-inset-top, 0px))' }}
      >
        <svg
          viewBox="0 0 100 11"
          preserveAspectRatio="none"
          className="w-full h-[11px] opacity-35"
        >
          <path
            d="M0 1 Q 18 11, 40 2 Q 58 11, 78 2 Q 90 9, 100 2"
            fill="none"
            stroke="rgb(var(--c-ink-muted))"
            strokeWidth="0.45"
          />
        </svg>
        {TOP_BULBS.map((b, i) => (
          <Bulb
            key={`t-${i}`}
            index={i}
            size={6}
            style={{ left: `${b.x}%`, top: `${b.y}px`, marginLeft: -3 }}
          />
        ))}
      </div>

      {/* Левый край */}
      {SIDE_Y.map((y, i) => (
        <Bulb
          key={`l-${i}`}
          index={i + 2}
          size={5}
          style={{ left: '2px', top: `${y}%` }}
        />
      ))}

      {/* Правый край */}
      {SIDE_Y.map((y, i) => (
        <Bulb
          key={`r-${i}`}
          index={i + 4}
          size={5}
          style={{ right: '2px', top: `${y}%` }}
        />
      ))}

      {/* Нижний край */}
      <div
        className="absolute inset-x-0"
        style={{ bottom: 'max(2px, var(--tg-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))' }}
      >
        {BOTTOM_X.map((x, i) => (
          <Bulb
            key={`b-${i}`}
            index={i + 1}
            size={5}
            style={{ left: `${x}%`, bottom: 0, marginLeft: -2.5 }}
          />
        ))}
      </div>

      {/* Редкий неспешный снежок сверху */}
      {SNOWFLAKES.map((f, i) => (
        <span
          key={`s-${i}`}
          className="holiday-flake holiday-flake-dot absolute top-0 rounded-full"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              '--snow-dur': `${f.dur}s`,
              '--snow-delay': `${f.delay}s`,
              '--snow-drift': `${f.drift}px`,
              '--snow-opacity': String(f.opacity)
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

export const HolidayMoodToggle: React.FC = () => {
  const [enabled, setEnabled] = useHolidayMood();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => {
        telegramService.haptic('selection');
        setEnabled(!enabled);
      }}
      className="w-full min-h-[48px] px-3 py-2 rounded-zine-sm bg-zine-card border border-zine-border/70 flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.98] cursor-pointer"
    >
      <span className="flex items-center gap-3 min-w-0">
        <span className="text-[20px] leading-none shrink-0" aria-hidden>🎄</span>
        <span className="min-w-0">
          <span className="block text-sm2 font-semibold text-zine-ink leading-snug">Новогоднее настроение</span>
          <span className="block text-xs text-zine-inkMuted leading-snug">Огоньки по краям и лёгкий снежок</span>
        </span>
      </span>
      <span
        aria-hidden
        className={`relative shrink-0 w-11 h-6 rounded-full transition-colors ${
          enabled ? 'bg-zine-sage' : 'bg-zine-border'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
            enabled ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
};

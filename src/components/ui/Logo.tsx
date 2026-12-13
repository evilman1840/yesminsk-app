import React from 'react';
import { cityTaglineOf } from '../../config/belarusCities';

// Название и город: «ГУЛЯЙ!», а под ним рукописно — выбранный город или село Беларуси
export const BRAND = 'ГУЛЯЙ!';
export const CITY_TAGLINE = 'ДА! МИНСК';
// Старое имя константы: подпись под логотипом
export const TAGLINE = CITY_TAGLINE;

/**
 * Текстовый логотип «ГУЛЯЙ!», по желанию — с живой рукописной подписью города («ДА! МИНСК», «ДА! ГРОДНО») под ним
 */
export const Logo: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  withTagline?: boolean;
  cityName?: string;
  onClickTagline?: () => void;
  className?: string;
}> = ({
  size = 'md',
  withTagline = false,
  cityName,
  onClickTagline,
  className = ''
}) => {
  const tagline = cityName ? cityTaglineOf(cityName) : CITY_TAGLINE;
  return (
    <span className={`inline-flex flex-col shrink-0 whitespace-nowrap ${className}`}>
      <span
        className={`font-serif font-bold tracking-tight leading-none text-zine-ink ${
          size === 'lg' ? 'text-[34px]' : size === 'sm' ? 'text-[19px]' : 'text-[24px]'
        }`}
      >
        ГУЛЯЙ<span className="text-zine-terracotta">!</span>
      </span>
      {withTagline && (
        onClickTagline ? (
          <button
            type="button"
            onClick={onClickTagline}
            className={`text-left font-hand font-semibold leading-none text-zine-terracotta -rotate-2 origin-left cursor-pointer active:scale-95 transition-transform ${
              size === 'lg' ? 'mt-1 text-[26px]' : size === 'sm' ? 'mt-0.5 text-[16px]' : 'mt-1 text-[20px]'
            }`}
          >
            {tagline} ▾
          </button>
        ) : (
          <span
            className={`font-hand font-semibold leading-none text-zine-terracotta -rotate-2 origin-left ${
              size === 'lg' ? 'mt-1 text-[26px]' : size === 'sm' ? 'mt-0.5 text-[16px]' : 'mt-1 text-[20px]'
            }`}
          >
            {tagline}
          </span>
        )
      )}
    </span>
  );
};

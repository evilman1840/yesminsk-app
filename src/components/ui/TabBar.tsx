import React from 'react';
import { Map, Users, CalendarDays, Dices } from 'lucide-react';
import { telegramService } from '../../services/telegram';

export type TabId = 'main' | 'feed' | 'events' | 'places' | 'news' | 'games' | 'profile_edit';

const TABS: { id: TabId; label: string; Icon: React.FC<any> }[] = [
  { id: 'main', label: 'Карта', Icon: Map },
  { id: 'feed', label: 'Люди', Icon: Users },
  { id: 'events', label: 'Сходки', Icon: CalendarDays },
  { id: 'games', label: 'Игры', Icon: Dices }
];

/**
 * Нижнее меню: крупные значки и подписи, в которые легко попасть пальцем
 */
export const TabBar: React.FC<{
  current: TabId;
  onNavigate: (tab: TabId) => void;
  badges?: Partial<Record<TabId, number>>;
  highlight?: TabId; // вкладка-приглашение: при новых (число на ней) вокруг значка рисуется контур, иначе значок изредка покачивается
  nudge?: TabId; // новая вкладка: значок изредка покачивается
  hidden?: TabId[]; // вкладки, которых пока нет (игры до открытия)
}> = ({ current, onNavigate, badges = {}, highlight, nudge, hidden = [] }) => (
  <nav className="shrink-0 bg-zine-cardElevated border-t border-zine-border flex items-stretch justify-around px-1 pt-1 pb-safe z-40">
    {TABS.filter((t) => !hidden.includes(t.id)).map(({ id, label, Icon }) => {
      const isActive = current === id;
      const badge = badges[id] || 0;
      const isHighlighted = (highlight === id || nudge === id) && !isActive;
      return (
        <button
          key={id}
          data-analytics={({ main:"nav_map", feed:"nav_people", events:"nav_meetups", places:"nav_places", news:"nav_news", games:"nav_games", profile_edit:"nav_profile" } as const)[id]}
          onClick={() => {
            if (isActive) return;
            telegramService.haptic('selection');
            onNavigate(id);
          }}
          className={`relative flex-1 min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-zine-sm transition-colors cursor-pointer ${
            isActive ? 'text-zine-terracotta' : 'text-zine-inkMuted active:bg-zine-card'
          }`}
          aria-current={isActive ? 'page' : undefined}
        >
          <span
            className={`relative flex items-center justify-center w-full max-w-[52px] h-7 rounded-full transition-colors ${isActive ? 'bg-zine-terracotta/10' : ''}`}
          >
            {/* Новые сходки — контур прорисовывается вокруг значка и тает */}
            {isHighlighted && badge > 0 && (
              <svg aria-hidden className="absolute -inset-0.5 w-[56px] h-8 text-zine-terracotta pointer-events-none" viewBox="0 0 60 36">
                <rect x="1" y="1" width="58" height="34" rx="17" fill="none" stroke="currentColor" strokeWidth="2" className="tab-draw" />
              </svg>
            )}
            {/* Иначе — значок изредка вздрагивает, как будильник */}
            <span className={isHighlighted && !badge ? 'tab-wiggle inline-flex' : 'inline-flex'}>
              <Icon size={22} strokeWidth={isActive ? 2.3 : 1.9} />
            </span>
          </span>
          <span className={`text-[11px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>{label}</span>
          {badge > 0 && (
            <span className="absolute top-0 left-1/2 ml-2 min-w-[20px] h-[20px] px-1 rounded-full bg-zine-terracotta text-white text-[11px] font-bold flex items-center justify-center border-2 border-zine-cardElevated">
              {badge}
            </span>
          )}
        </button>
      );
    })}
  </nav>
);

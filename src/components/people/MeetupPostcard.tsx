import React, { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { AppEvent, ForYouItem } from '../../types';
import { BottomSheet } from '../ui/BottomSheet';
import { MeetupSuggestionRows } from '../common/MeetupSuggestionRows';
import { telegramService } from '../../services/telegram';
import './MeetupPostcard.css';

export function MeetupPostcard({ items, onOpen, onHide, onWishAction, hasMatchingWish = false }: {
  items: ForYouItem[];
  onOpen: (item: { event: AppEvent; wishId?: string }) => void;
  onHide: () => void;
  onWishAction?: () => void;
  hasMatchingWish?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  return (
    <div className="meetup-postcard h-full overflow-y-auto px-3 py-2">
      <img src="/meetup-trails.png" width="660" height="220" alt="" className="meetup-postcard__trails" />
      <div className="meetup-postcard__paper w-full rounded-zine border border-zine-border px-4 pt-2">
        <MeetupSuggestionRows items={items} onOpen={onOpen} compact />
        {items.length > 2 && (
          <button type="button" onClick={() => { telegramService.haptic('light'); setShowAll(true); }}
            className="meetup-postcard__more min-h-[44px] w-full border-t border-zine-border text-left text-sm2 font-bold text-zine-terracotta">
            Ещё 1 сходка ›
          </button>
        )}
        <div className="meetup-postcard__footer grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-center gap-2 pt-2">
          <p className="meetup-postcard__bubble relative rounded-[18px] px-3 py-2 text-sm2 leading-snug">
            <strong className="block">Подобрано по твоим интересам.</strong>
            <span className="block">Кликни и узнай подробности.</span>
          </p>
          <img src="/meetup-postcard.png" width="360" height="240" alt="" className="meetup-postcard__art w-full" />
        </div>
        <div className="flex min-h-[44px] items-center justify-end">
          {onWishAction && (
            <button type="button" onClick={() => { telegramService.haptic('light'); onWishAction(); }}
              className="flex min-h-[44px] items-center gap-1.5 text-cap font-semibold text-zine-sage">
              {hasMatchingWish && <Bell size={16} aria-hidden="true" />}
              {hasMatchingWish ? 'Звать на такие сходки' : 'Отметить, куда хочется'}
            </button>
          )}
          <button type="button" onClick={onHide} aria-label="Скрыть подборку" className="grid size-[44px] place-items-center text-zine-inkMuted">
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      {showAll && (
        <BottomSheet title="Сходки по твоим интересам" onClose={() => setShowAll(false)}>
          <MeetupSuggestionRows items={items} onOpen={(item) => { setShowAll(false); onOpen(item); }} />
        </BottomSheet>
      )}
    </div>
  );
}

import React from 'react';
import { AppEvent, ForYouItem } from '../../types';
import { priceLabel } from '../../texts/meetups';
import { BottomSheet } from '../ui/BottomSheet';

const dateLabel = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Minsk', weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
});

type Props = {
  items: Array<Pick<ForYouItem, 'event' | 'reason'>>;
  status: 'loading' | 'error' | 'ready';
  onOpen: (event: AppEvent) => void;
  onClose: () => void;
  onRetry: () => void;
  onBrowse: () => void;
};

const actionClass = 'w-full min-h-[44px] rounded-zine-sm bg-zine-terracotta px-4 py-2 text-body font-bold text-white active:scale-[0.98] transition-transform';

export const SmartInviteSheet = ({ items, status, onOpen, onClose, onRetry, onBrowse }: Props) => (
  <BottomSheet title="Сходки из приглашения" onClose={onClose}>
    {status === 'loading' ? (
      <div aria-label="Ищем сходки из приглашения" className="space-y-3" role="status">
        <div className="h-24 animate-pulse rounded-zine bg-zine-card" />
        <div className="h-24 animate-pulse rounded-zine bg-zine-card" />
      </div>
    ) : status === 'error' ? (
      <div className="space-y-3">
        <p className="text-body text-zine-inkMuted">Не получилось загрузить приглашение.</p>
        <button type="button" className={actionClass} onClick={onRetry}>Попробовать ещё раз</button>
      </div>
    ) : items.length === 0 ? (
      <div className="space-y-3">
        <p className="text-body text-zine-inkMuted">Эти сходки уже недоступны. Загляни в ленту, там есть другие встречи.</p>
        <button type="button" className={actionClass} onClick={onBrowse}>Посмотреть сходки</button>
      </div>
    ) : (
      <div className="space-y-3">
        {items.map(({ event, reason }) => (
          <button
            type="button"
            key={event.id}
            onClick={() => onOpen(event)}
            className="w-full space-y-1 rounded-zine border border-zine-border bg-zine-card p-4 text-left active:scale-[0.98] transition-transform"
          >
            <span className="block font-serif text-lead font-bold text-zine-ink">{event.title}</span>
            <span className="block text-sm2 text-zine-inkMuted">
              {dateLabel.format(new Date(event.dateTime))} · {event.locationName} · {priceLabel(event)}
            </span>
            <span className="block text-sm2 font-semibold text-zine-sage">{reason}</span>
          </button>
        ))}
      </div>
    )}
  </BottomSheet>
);

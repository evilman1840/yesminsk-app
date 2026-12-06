import React from 'react';
import { AppEvent } from '../../types';
import { priceLabel } from '../../texts/meetups';
import { telegramService } from '../../services/telegram';

const date = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Minsk', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
});

export function MeetupSuggestionRows({ items, onOpen }: {
  items: Array<{ event: AppEvent; reason?: string; wishId?: string }>;
  onOpen: (item: { event: AppEvent; wishId?: string }) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map(item => (
        <button key={item.event.id} type="button" onClick={() => { telegramService.haptic('light'); onOpen(item); }}
          className="w-full min-h-[48px] rounded-zine-sm border border-zine-border bg-zine-card px-4 py-3 text-left active:scale-[0.98] transition-transform">
          <span className="block font-serif text-body font-bold text-zine-ink">{item.event.title}</span>
          <span className="mt-1 block text-sm2 text-zine-inkMuted">{date.format(new Date(item.event.dateTime))} · {item.event.locationName} · {priceLabel(item.event)}</span>
          {item.reason && <span className="mt-1 block text-sm2 font-semibold text-zine-sage">{item.reason}</span>}
        </button>
      ))}
    </div>
  );
}

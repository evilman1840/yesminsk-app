import React from 'react';
import { ChevronRight } from 'lucide-react';
import { AppEvent } from '../../types';
import { priceLabel, priceShort } from '../../texts/meetups';
import { telegramService } from '../../services/telegram';

const date = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Minsk', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
});
const shortDate = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Minsk', weekday: 'short', hour: '2-digit', minute: '2-digit'
});

function normTitle(raw?: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function MeetupSuggestionRows({ items, onOpen, compact = false }: {
  items: Array<{ event: AppEvent; reason?: string; wishId?: string }>;
  onOpen: (item: { event: AppEvent; wishId?: string }) => void;
  compact?: boolean;
}) {
  const uniqueItems = React.useMemo(() => {
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    return items.filter((item) => {
      const id = String(item.event?.id || '');
      const title = normTitle(item.event?.title);
      if ((id && seenIds.has(id)) || (title.length >= 4 && seenTitles.has(title))) return false;
      if (id) seenIds.add(id);
      if (title.length >= 4) seenTitles.add(title);
      return true;
    });
  }, [items]);

  return (
    <div className={compact ? 'meetup-postcard__rows divide-y divide-zine-border' : 'space-y-2'}>
      {uniqueItems.map(item => (
        <button key={item.event.id} type="button" onClick={() => { telegramService.haptic('light'); onOpen(item); }}
          className={compact
            ? 'meetup-postcard__row flex w-full min-h-[48px] items-center gap-3 py-2 text-left active:opacity-75 transition-opacity'
            : 'w-full min-h-[48px] rounded-zine-sm border border-zine-border bg-zine-card px-4 py-3 text-left active:scale-[0.98] transition-transform'}>
          <span className="min-w-0 flex-1">
            <span className={compact ? 'meetup-postcard__title line-clamp-2 break-words font-serif text-body font-bold leading-tight text-zine-ink' : 'block font-serif text-body font-bold text-zine-ink'}>{item.event.title}</span>
            <span className="mt-1 block text-sm2 text-zine-inkMuted">
              {compact ? `${shortDate.format(new Date(item.event.dateTime))} · ${priceShort(item.event)}`
                : `${date.format(new Date(item.event.dateTime))} · ${item.event.locationName} · ${priceLabel(item.event)}`}
            </span>
            {!compact && item.reason && <span className="mt-1 block text-sm2 font-semibold text-zine-sage">{item.reason}</span>}
          </span>
          {compact && <ChevronRight size={19} className="shrink-0 text-zine-terracotta" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

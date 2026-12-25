import React, { useState } from 'react';
import { AnyaWeeklyCard } from '../components/events/AnyaWeeklyCard';
import type {
  AnyaWeeklyComfort,
  AnyaWeeklyMood,
  AnyaWeeklyPlan,
  AnyaWeeklyPlanMatch,
  AnyaWeeklyTimeSlot,
  AnyaWeeklyWhen
} from '../services/api';

const MOCK_MATCHES: AnyaWeeklyPlanMatch[] = [
  {
    id: 'demo-1',
    title: 'Настолки и тёплый чай в центре (для новичков)',
    dateTime: new Date(Date.now() + 26 * 3600 * 1000).toISOString(),
    locationName: 'Кофейня на Осмоловке',
    price: 0,
    participantsCount: 3,
    maxParticipants: 6,
    reason: 'Небольшая компания (до 6 чел.)'
  },
  {
    id: 'demo-2',
    title: 'Вечерняя прогулка вдоль Свислочи и кофе с собой',
    dateTime: new Date(Date.now() + 50 * 3600 * 1000).toISOString(),
    locationName: 'Немига, у входа в парк',
    price: 0,
    participantsCount: 2,
    maxParticipants: 8,
    reason: 'Встречу у входа'
  }
];

export const AnyaWeeklyPreview: React.FC = () => {
  const [variant, setVariant] = useState<'banner' | 'reel'>('banner');
  const [plan, setPlan] = useState<AnyaWeeklyPlan | null>(null);
  const [shouldShowCard, setShouldShowCard] = useState(true);
  const [matches, setMatches] = useState<AnyaWeeklyPlanMatch[]>([]);
  const [lastOpened, setLastOpened] = useState('');

  const handleSave = async (payload: {
    when: AnyaWeeklyWhen;
    customDates?: string[];
    timeSlots?: AnyaWeeklyTimeSlot[];
    mood?: AnyaWeeklyMood;
    comfort?: AnyaWeeklyComfort;
  }) => {
    await new Promise((r) => setTimeout(r, 250));
    const now = new Date().toISOString();
    setPlan({
      when: payload.when,
      customDates: payload.customDates || [],
      timeSlots: payload.timeSlots || [],
      mood: payload.mood || null,
      comfort: payload.comfort || null,
      wishId: 'demo-wish',
      updatedAt: now,
      nextAskAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
    });
    setShouldShowCard(false);
    setMatches(payload.when === 'unsure' ? [] : MOCK_MATCHES);
  };

  return (
    <div className="min-h-screen bg-zine-paper text-zine-ink max-w-[400px] mx-auto flex flex-col">
      <div className="p-3 border-b border-zine-border flex items-center justify-between gap-2 bg-zine-paper">
        <span className="font-serif font-bold text-body">Сходки (превью Ани)</span>
        <div className="flex items-center gap-1 rounded-full bg-zine-card border border-zine-border p-0.5">
          <button
            type="button"
            onClick={() => setVariant('banner')}
            className={`min-h-[36px] px-3 rounded-full text-cap font-bold ${
              variant === 'banner' ? 'bg-zine-cardElevated text-zine-ink shadow-sm' : 'text-zine-inkMuted'
            }`}
          >
            По дням
          </button>
          <button
            type="button"
            onClick={() => setVariant('reel')}
            className={`min-h-[36px] px-3 rounded-full text-cap font-bold ${
              variant === 'reel' ? 'bg-zine-cardElevated text-zine-ink shadow-sm' : 'text-zine-inkMuted'
            }`}
          >
            Карточки
          </button>
        </div>
      </div>

      {lastOpened && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-zine-sm bg-zine-sage/15 text-cap font-semibold">
          Открыта сходка: {lastOpened}
        </div>
      )}

      <div className={variant === 'reel' ? 'flex-1 h-[calc(100vh-64px)]' : 'p-3 space-y-4'}>
        <AnyaWeeklyCard
          key={variant}
          variant={variant}
          plan={plan}
          shouldShowCard={shouldShowCard}
          matchingEvents={matches}
          onSave={handleSave}
          onOpenEvent={(id) => setLastOpened(id)}
          onScrollToMeetups={() => setLastOpened('Прокрутка к сходкам')}
        />

        {variant === 'banner' && (
          <div className="space-y-2 opacity-75">
            <h3 className="font-serif font-bold text-lead">Завтра · 2 сходки</h3>
            <div className="rounded-zine border border-zine-border bg-zine-card p-4">
              <div className="font-serif font-bold text-body">Настолки и тёплый чай в центре</div>
              <div className="text-cap text-zine-inkMuted mt-1">19:00 · Кофейня на Осмоловке · бесплатно</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import type { PlaceItem, WishSummaryItem, WishWindow } from '../types';

const WINDOW_BOOST: Record<WishWindow, number> = { today: 3, tomorrow: 2, weekend: 1.5, week: 1 };

export const reelSlotAfter = (index: number): number | null =>
  (index + 1) % 5 === 0 ? (index + 1) / 5 - 1 : null;

// Не выдаём своё единственное желание за интерес других людей.
// Каждую группу используем один раз, с её сроком и местом.
export function pickReelWishes(summary: WishSummaryItem[], places: PlaceItem[] = []) {
  const available = summary.filter(w => w.count > Number(w.includesMe)
    && (w.kind === 'coffee' || w.kind === 'cinema')
    && (!w.placeId || places.some(p => p.id === w.placeId)))
    .sort((a,b) => b.count * WINDOW_BOOST[b.timeWindow] - a.count * WINDOW_BOOST[a.timeWindow]);
  return {
    coffee: available.filter(w => w.kind === 'coffee'),
    cinema: available.filter(w => w.kind === 'cinema')
  };
}

export function invitationAt(slot: number, wishes: ReturnType<typeof pickReelWishes>) {
  const cycle = Math.floor(slot / 4);
  const position = slot % 4;
  const wish = position === 1 ? wishes.coffee[cycle] : position === 3 ? wishes.cinema[cycle] : undefined;
  // Если желаний нет, на их месте тоже доски. Для каждой нужна своя подборка.
  const earlierCoffee = Math.min(wishes.coffee.length, cycle + Number(position >= 2));
  const earlierCinema = Math.min(wishes.cinema.length, cycle);
  return { wish, turn: slot - earlierCoffee - earlierCinema };
}

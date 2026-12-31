import type { PlusState } from './context';

const hour = 60 * 60 * 1000;
const week = 7 * 24 * hour;

// Only the hub sees this state. The map and other surfaces keep the server's visibility.
export function newGiftPreview(now: number): PlusState {
  return {
    enabled: true, owner: false, level: 'plus', expiresAt: new Date(now + week).toISOString(),
    look: { material: 'cotton', badge: false }, hidden: false, paused: false,
    requested: false, interest: false, boostTried: false, boostViews: 0, boostNext: null, boostUntil: null
  };
}

export type GiftAction =
  | { op: 'look'; look: PlusState['look'] }
  | { op: 'notify'; tier: 'plus' | 'club'; value: boolean }
  | { op: 'hide'; value: boolean }
  | { op: 'boost' }
  | { op: 'refresh' };

export function updateGiftPreview(gift: PlusState, action: GiftAction, now: number): PlusState | null {
  const end = Date.parse(gift.expiresAt || '');
  if (!(end > now)) return null;
  // No real impressions in a preview, so the attempt returns when this placement ends.
  const current = gift.boostUntil && Date.parse(gift.boostUntil) <= now
    ? { ...gift, boostUntil: null, boostNext: null } : gift;
  switch (action.op) {
    case 'look':
      return action.look.material === 'kraft' ? current : { ...current, look: action.look };
    case 'notify':
      return action.tier === 'club' ? { ...current, requested: action.value } : { ...current, interest: action.value };
    case 'hide':
      return { ...current, hidden: action.value, ...(action.value && { boostUntil: null, boostNext: null }) };
    case 'boost':
      if (current.hidden || current.boostNext) return current;
      return { ...current, boostTried: true, boostNext: new Date(now + week).toISOString(),
        boostUntil: new Date(Math.min(now + 2 * hour, end)).toISOString() };
    case 'refresh':
      return current;
  }
}

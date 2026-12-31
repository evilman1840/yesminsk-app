import { api } from '../services/api';

// Server checks test membership, the event allowlist and personal analytics settings.
export function trackPlus(action: string) {
  void api.plus({ op: 'track', action }).catch(() => undefined);
}

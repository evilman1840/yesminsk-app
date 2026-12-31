import type { UserProfile } from '../types';
import { isOwnPhoto } from '../utils/thumb';
import { PlusPlaster } from '../components/plaster/PlusFittingRoom';
import { usePlus } from './context';

export const PLUS_ART = {
  linen: '/plus/linen.webp',
  tram: '/plus/tram.webp',
  kraft: '/plus/kraft.webp',
  seal: '/plus/seal.webp',
};

type Look = NonNullable<UserProfile['plusLook']>;

// A cached profile can outlive the viewer's access. Check both on each render.
export function useDisplayedLook(user: UserProfile): Look | undefined {
  const { enabled } = usePlus();
  const look = user.plusLook;
  if (!enabled || !look || !isOwnPhoto(user.avatarUrl)) return;
  if (look.material === 'tram' || look.material === 'linen' || look.material === 'kraft') return look;
}

export function visiblePlaster(user: UserProfile) {
  const plaster = user.anyaPlaster;
  if (plaster && !('hiddenByOwner' in plaster && plaster.hiddenByOwner)) return plaster;
}

export function LookBadge({look}: {look: Look}) {
  return look.badge ? <span className="fit-mark">{look.material === 'kraft' ? 'У Печки' : 'ГУЛЯЙ+'}</span> : null;
}

// Without a public phrase the label carries just the name. No private tabs or made-up quotes.
export function LookPatch({look, user}: {look: Look; user: UserProfile}) {
  return <span className="fit-patch" aria-hidden="true">
    <PlusPlaster kind={look.material} art={PLUS_ART} phrase={visiblePlaster(user)?.plasterPhrase || user.firstName} />
  </span>;
}

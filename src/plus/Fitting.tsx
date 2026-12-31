import { useEffect, useRef } from 'react';
import { PlusFittingRoom } from '../components/plaster/PlusFittingRoom';
import type { UserProfile } from '../types';
import { isOwnPhoto } from '../utils/thumb';
import { usePlus } from './context';
import { trackPlus } from './tracking';
import { PLUS_ART, visiblePlaster } from './Look';
import { useCardShine } from './Stories';

export { PlusStories } from './Stories';

export function Fitting({ user, onBack, previewSeal }: { user: UserProfile; onBack: () => void; previewSeal?: boolean }) {
  const { enabled, level, look, requested, requestClub, applyLook } = usePlus();
  const root = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useCardShine(root, enabled);
  useEffect(() => {
    if (enabled && !opened.current) trackPlus('fit_open');
    opened.current = enabled;
  }, [enabled]);
  if (!enabled) return null;

  const p = visiblePlaster(user);
  const caption = [user.age, user.cityName].filter(Boolean).join(' · ');
  return <div ref={root}>
    <PlusFittingRoom
      key={user.id}
      name={user.firstName}
      photo={isOwnPhoto(user.avatarUrl) ? user.avatarUrl : undefined}
      phrase={p?.plasterPhrase}
      tabs={[
        p?.vibe?.visible !== false ? p?.vibe?.title : undefined,
        p?.unmasked?.include && p.unmasked.visible !== false ? p.unmasked.title : undefined,
        p?.key?.visible !== false ? p?.key?.title : undefined,
      ]}
      caption={caption}
      art={PLUS_ART}
      initial={look}
      previewSeal={previewSeal}
      requested={requested}
      canWearSeal={level === 'club'}
      onApply={async choice => {
        await applyLook(choice);
        trackPlus('fit_apply');
      }}
      onRequestSeal={async () => {
        await requestClub();
        trackPlus('club_interest');
      }}
      onTrack={trackPlus}
      onBack={onBack}
    />
  </div>;
}

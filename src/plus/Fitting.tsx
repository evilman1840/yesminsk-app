import { useEffect, useRef } from 'react';
import { FeedCardPreview } from '../screens/FeedScreen';
import { ProfileCover } from '../components/common/UserBottomSheet';
import { photoSrc } from '../components/common/PhotoPicker';
import { PlusFittingRoom } from '../components/plaster/PlusFittingRoom';
import type { UserProfile } from '../types';
import { isOwnPhoto } from '../utils/thumb';
import { usePlus, usePlusTracking } from './context';
import { PLUS_ART, visiblePlaster } from './Look';
import { useCardShine } from './Stories';

export { PlusStories } from './Stories';

export function Fitting({ user, onBack, previewSeal }: { user: UserProfile; onBack: () => void; previewSeal?: boolean }) {
  const { enabled, level, look, requested, requestClub, applyLook, preview } = usePlus();
  const trackPlus = usePlusTracking();
  const root = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useCardShine(root, enabled);
  useEffect(() => {
    if (enabled && !opened.current) trackPlus('fit_open');
    opened.current = enabled;
  }, [enabled, trackPlus]);
  if (!enabled) return null;

  // Match the public tabs, even if the owner's response contains an empty draft.
  const plaster = visiblePlaster(user);
  const p = plaster?.plasterPhrase ? {
    plasterPhrase: plaster.plasterPhrase,
    hasOpennessWing: plaster.hasOpennessWing,
    vibe: plaster.vibe?.visible !== false && (plaster.vibe?.title || plaster.vibe?.body) ? plaster.vibe : undefined,
    key: plaster.key?.visible !== false && (plaster.key?.title || plaster.key?.body) ? plaster.key : undefined,
    unmasked: plaster.unmasked?.include && plaster.unmasked.visible !== false && plaster.unmasked.title
      ? plaster.unmasked : undefined
  } : undefined;
  return <div ref={root}>
    <PlusFittingRoom
      key={user.id}
      name={user.firstName}
      photo={isOwnPhoto(user.avatarUrl) ? user.avatarUrl : undefined}
      renderPreview={(view, choice) => {
        const profile = { ...user, anyaPlaster: p, plusLook: choice };
        if (view === 'profile') return (
          <div className="fit-profile-cover" {...{ inert: '' }}>
            <ProfileCover user={profile} gallery={[user.avatarUrl, ...(user.photos || []).map(photoSrc)]}
              onOpenWingInfo={() => {}} />
          </div>
        );
        return <FeedCardPreview user={profile} liked={view === 'inbox'} />;
      }}
      art={PLUS_ART}
      initial={look}
      previewOnly={!!preview}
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

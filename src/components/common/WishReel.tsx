import React, { useState } from 'react';
import { placeForMeetup, type PlaceItem, type WishSummaryItem } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { askBotAccess } from '../../services/botAccess';
import { WISH_TEXTS as T } from '../../texts/wishes';
import { IdeaBoard, type InvitationProps } from './PersonalDraftNoteCard';
import { useInvitationMetrics } from '../../hooks/useInvitationMetrics';
import { WishArt } from './WishArt';

import { invitationAt, type pickReelWishes } from '../../utils/invitationSlots';

type Props = Omit<InvitationProps, 'turn'> & {
  slot: number;
  seed: number;
  wishes: ReturnType<typeof pickReelWishes>;
  places?: PlaceItem[];
  onWho?: (wish: WishSummaryItem) => void;
  onChanged?: () => void;
  onOpenMine?: () => void;
};

export function InvitationReel(props: Props) {
  const {slot, seed, wishes, viewer, onCreate} = props;
  const {wish, turn} = invitationAt(slot, wishes);
  if (!wish) return <IdeaBoard screen={props.screen} viewer={viewer} turn={seed + turn} onCreate={onCreate}/>;
  return <WishScene key={[wish.kind,wish.timeWindow,wish.placeId].join(':')} {...props} wish={wish}/>;
}

function WishScene({ wish, screen, places, onWho, onChanged, onOpenMine, onCreate }: Props & {wish: WishSummaryItem}) {
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(false);
  const [added, setAdded] = useState(false);
  const cinema = wish.kind === 'cinema';
  const card = cinema ? 'cinema' : 'coffee';
  const {ref, click} = useInvitationMetrics(screen, card);
  const place = places?.find(p => p.id === wish.placeId);
  const joined = added || wish.includesMe;
  const count = wish.count + Number(added && !wish.includesMe);
  const join = async () => {
    if (busy || joined) return;
    telegramService.haptic('light');
    askBotAccess();
    setBusy(true);
    try {
      await api.createWish({kind: wish.kind, sport: wish.sport, timeWindow: wish.timeWindow, placeId: wish.placeId});
      telegramService.haptic('success');
      setAdded(true);
      onChanged?.();
    } catch (err: any) {
      telegramService.haptic('error');
      if (err?.status === 409 && onOpenMine) setLimit(true);
      telegramService.alert(err?.message || T.failed);
    } finally {
      setBusy(false);
    }
  };
  return <section ref={ref} className="invitation-reel">
    <div className={cinema ? 'wish-scene cinema' : 'wish-scene'}>
      <p className="text-sm font-bold line-clamp-2">{place && place.name + ' · '}{wish.when}</p>
      <h2>{joined ? `Вас уже ${count}! Идём ${wish.what}?` : T.barCounter(count, wish.what, '').trim()}</h2>
      <WishArt cinema={cinema} count={count} joined={joined}/>
      <p className="text-sm">{cinema ? 'После фильма можно вместе обсудить финал.' : 'За одним столом проще познакомиться. Где соберёмся?'}</p>
      <button type="button" className="invitation-primary" onClick={() => onCreate({
        invitation: click(card), source: 'people', template: wish.kind, when: wish.timeWindow,
        place: place ? placeForMeetup(place) : undefined
      })}>{joined ? 'Предложить время и место' : 'Предложить встречу'}</button>
      <div className="invitation-actions">
        {onWho && <button type="button" onClick={() => onWho({...wish, count, includesMe: joined})}>{T.reelWho}</button>}
        {joined || limit
          ? <button type="button" onClick={onOpenMine}>{T.reelOpenMine}</button>
          : <button type="button" disabled={busy} onClick={join}>{busy ? 'Сохраняю…' : 'Я тоже хочу'}</button>}
      </div>
    </div>
  </section>;
}

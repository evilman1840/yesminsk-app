import React, { useState } from 'react';
import { UserProfile } from '../../types';
import { attendanceBadge, attendedLabel, EXPERIENCE_TEXTS as T } from '../../texts/meetupExperience';
import { MEETUP_TEXTS as M } from '../../texts/meetups';
import { BELARUS_TEXTS as BT } from '../../texts/belarus';
import { telegramService } from '../../services/telegram';
import { BottomSheet } from '../ui/BottomSheet';

type Experience = Pick<UserProfile, 'attendedCount' | 'hostedCount' | 'hostActive' | 'isSupporter' | 'isBuddy' | 'invitedCount'>;
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** Одна область нажатия от 44 px; цифры и подписи читаются на любом фото и в обеих темах. */
export const MeetupExperience: React.FC<{ user: Experience; className?: string; onPhoto?: boolean }> = ({ user, className = '', onPhoto = false }) => {
  const [open, setOpen] = useState(false);
  const attended = user.attendedCount || 0;
  const hosted = user.hostedCount || 0;
  const invited = user.invitedCount || 0;
  const isSoul = invited >= 3;
  const isFriend = invited >= 1 && !isSoul;
  if (!attended && !hosted && !user.isSupporter && !user.isBuddy && !invited) return null;
  const badge = attendanceBadge(attended);
  const hostEmoji = user.hostActive ? '🔥' : '🌱';
  const inviteBadgeLabel = isSoul ? BT.badgeSoul : isFriend ? BT.badgeFriend : '';
  const label = [
    user.isBuddy ? BT.badgeBuddy : '',
    attended ? `${badge.emoji} ${attendedLabel(attended)}` : '',
    hosted ? `${hostEmoji} ${T.hosted(hosted)}` : '',
    inviteBadgeLabel,
    user.isSupporter ? M.badgeSupporter : ''
  ].filter(Boolean).join('. ');
  return <>
    <button
      type="button"
      data-no-swipe
      aria-label={`${label}. Подробнее о Сходках и значках`}
      onClick={(e) => { stop(e); telegramService.haptic('selection'); setOpen(true); }}
      className={`pointer-events-auto flex min-h-11 max-w-full text-left text-zine-ink cursor-pointer active:scale-[0.98] transition-transform ${onPhoto ? 'items-end rounded-full' : 'items-center rounded-2xl border border-zine-border/60 bg-zine-cardElevated/80 px-3 py-2 shadow-sm backdrop-blur-sm'} ${className}`}
    >
      <span className={`flex flex-wrap items-center gap-y-1 leading-snug ${onPhoto ? 'gap-x-2 rounded-full border border-white/70 bg-white/80 px-2 py-0.5 text-[12px] font-semibold shadow-sm backdrop-blur-md dark:border-zine-border dark:bg-zine-cardElevated/85' : 'gap-x-3 text-cap font-bold'}`}>
        {user.isBuddy && <span className="whitespace-nowrap"><span aria-hidden>{BT.badgeBuddyEmoji} </span>{BT.badgeBuddyShort}</span>}
        {attended > 0 && <span className="whitespace-nowrap"><span aria-hidden>{badge.emoji} </span>{attendedLabel(attended)}</span>}
        {hosted > 0 && <span className="whitespace-nowrap"><span aria-hidden>{hostEmoji} </span>{T.hosted(hosted)}</span>}
        {isSoul && <span className="whitespace-nowrap"><span aria-hidden>{BT.badgeSoulEmoji} </span>{BT.badgeSoulShort}</span>}
        {isFriend && <span className="whitespace-nowrap"><span aria-hidden>{BT.badgeFriendEmoji} </span>{BT.badgeFriendShort}</span>}
        {user.isSupporter && <span aria-hidden>🍩</span>}
      </span>
    </button>
    {open && <div onClick={stop} onPointerDown={stop} onPointerMove={stop} onPointerUp={stop}>
      <BottomSheet title={T.title} onClose={() => setOpen(false)}>
        {user.isBuddy && (
          <div className="mb-3 p-3 rounded-zine-sm bg-zine-mustard/15 border border-zine-mustard/35 space-y-1">
            <p className="text-sm2 font-bold text-zine-ink">{BT.badgeBuddy}</p>
            <p className="text-sm2 text-zine-ink">{BT.badgeBuddyText}</p>
          </div>
        )}
        {attended > 0 && <p className="text-body font-bold">{badge.emoji} {badge.label} · {attendedLabel(attended)}</p>}
        {hosted > 0 && <p className="mt-2 text-body"><b>{user.hostActive ? M.badgeActive : M.badgeStarter}</b><br />{M.hostedCount(hosted)}</p>}
        <p className="mt-4 text-sm2 text-zine-inkMuted">{T.explanation}</p>
        <p className="mt-2 text-sm2 text-zine-inkMuted">{T.includesOwn}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[1, 3, 6, 10].map((n) => { const step = attendanceBadge(n); return <div key={n} className={`rounded-zine-sm bg-zine-card p-3 ${attended >= n ? '' : 'text-zine-inkMuted'}`}>
            <p className="text-sm2 font-bold">{step.emoji} {step.label}</p><p className="mt-1 text-cap">{step.range}</p>
          </div>; })}
        </div>
        {hosted > 0 && <p className="mt-4 text-sm2 text-zine-inkMuted">{user.hostActive ? M.badgeActiveText : M.badgeStarterText}</p>}
        {invited >= 1 && (
          <div className="mt-4 p-3 rounded-zine-sm bg-zine-card space-y-1">
            <p className="text-sm2 font-bold text-zine-ink">{isSoul ? BT.badgeSoul : BT.badgeFriend}</p>
            <p className="text-sm2 text-zine-inkMuted">{isSoul ? BT.badgeSoulText : BT.badgeFriendText}</p>
          </div>
        )}
        {user.isSupporter && <p className="mt-4 text-sm2"><b>{M.badgeSupporter}</b><br />{M.badgeSupporterText}</p>}
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('selection');
            setOpen(false);
            telegramService.shareApp();
          }}
          className="mt-4 w-full min-h-[46px] rounded-full bg-zine-terracotta text-white text-sm2 font-bold cursor-pointer active:scale-[0.98] transition-transform"
        >
          {BT.badgeSoulEmoji} {BT.badgeInviteBtn}
        </button>
        <p className="mt-3 text-cap text-zine-inkMuted">{T.refreshed}</p>
      </BottomSheet>
    </div>}
  </>;
};

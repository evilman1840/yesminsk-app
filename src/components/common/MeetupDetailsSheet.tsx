import { useEffect, useId, useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { telegramService } from '../../services/telegram';
import { isUnclaimedExternal, type AppEvent, type JoinOptions } from '../../types';
import { BottomSheet } from '../ui/BottomSheet';
import { useIsAdmin } from '../../context/admin';
import { EventDetails } from './EventDetails';
import { MeetupSurveySheet } from './MeetupSurveySheet';

const STORAGE_KEY = 'gulyai:meetup-survey:v1';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
let localSurveyStatus = '';

function readSurveyStatus() {
  try {
    return localStorage.getItem(STORAGE_KEY) || localSurveyStatus;
  } catch {
    return localSurveyStatus;
  }
}

function saveSurveyStatus(value: string) {
  localSurveyStatus = value;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Если Telegram запретил хранилище, пауза действует до перезагрузки приложения.
  }
}

type Props = Omit<ComponentProps<typeof EventDetails>, 'event' | 'onJoin' | 'onReported'> & {
  event: AppEvent | null;
  onClose: () => void;
  onJoin: (event: AppEvent, options: JoinOptions | null) => Promise<unknown> | void;
};

export function MeetupDetailsSheet({ event, onClose, onJoin, ...details }: Props) {
  const isAdmin = useIsAdmin();
  const [surveyOpen, setSurveyOpen] = useState(false);
  const toastId = useId();
  const eventId = event?.id;
  useEffect(() => () => { toast.dismiss(toastId); }, [toastId]);
  useEffect(() => {
    if (eventId) toast.dismiss(toastId);
  }, [eventId, toastId]);

  function closeDetails() {
    onClose();
    const viewerId = telegramService.getUser()?.id;
    if (isAdmin || !event || !viewerId || event.isJoined || event.myPending || event.notForMe ||
        viewerId === event.creator.telegramId || isUnclaimedExternal(event) ||
        !(Date.parse(event.dateTime) > Date.now()) ||
        (event.maxParticipants > 0 && event.participantsCount >= event.maxParticipants)) return;

    const status = readSurveyStatus();
    if (status === 'sent' || Date.now() - Number(status) < WEEK_MS) return;
    saveSurveyStatus(String(Date.now()));
    toast.custom((id) => (
      <div className="flex w-full items-center gap-3 rounded-zine border border-zine-border bg-zine-cardElevated px-3 py-2 text-sm2 text-zine-ink shadow-zine-float">
        <span className="min-w-0 flex-1 font-semibold">Помоги улучшить сходки</span>
        <button type="button" className="min-h-11 shrink-0 rounded-zine-sm bg-zine-card px-3 font-bold text-zine-terracotta active:scale-[0.98] transition-transform"
          onClick={() => {
            toast.dismiss(id);
            telegramService.haptic('light');
            setSurveyOpen(true);
          }}>
          Анонимно
        </button>
      </div>
    ), { id: toastId, duration: 9000, position: 'bottom-center' });
  }

  return (
    <>
      {event && (
        <BottomSheet title={event.title} onClose={closeDetails}>
          <EventDetails {...details} event={event} onReported={onClose} onJoin={(options) => onJoin(event, options)} />
        </BottomSheet>
      )}
      {surveyOpen && !event && (
        <MeetupSurveySheet onClose={() => setSurveyOpen(false)} onSent={() => saveSurveyStatus('sent')} />
      )}
    </>
  );
}

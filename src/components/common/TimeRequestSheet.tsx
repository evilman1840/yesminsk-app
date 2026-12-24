import React, { useState } from 'react';
import { Check, Clock, Edit2, Loader2, Repeat2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppEvent, MyTimeRequest, TimeRequestSlot } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { EVENT_EDIT, EVENT_UPDATED, repeatEvent } from '../../context/eventUpdates';
import { BottomSheet } from '../ui/BottomSheet';

const NOTE_MAX = 120;

export const TIME_REQUEST_OPTIONS: ReadonlyArray<{
  slot: TimeRequestSlot;
  emoji: string;
  label: string;
  short: string;
}> = [
  {
    slot: 'late',
    emoji: '🏃',
    label: 'Опоздаю на 30-60 мин, если подождёте',
    short: 'Могут чуть позже'
  },
  {
    slot: 'later_same_day',
    emoji: '🌆',
    label: 'Позже в этот же день',
    short: 'Позже в этот день'
  },
  {
    slot: 'weekday_evening',
    emoji: '🌙',
    label: 'В будни вечером',
    short: 'В будни вечером'
  },
  {
    slot: 'weekend',
    emoji: '☀️',
    label: 'На выходных',
    short: 'На выходных'
  }
];

export function timeRequestShort(slot: TimeRequestSlot): string {
  return TIME_REQUEST_OPTIONS.find((o) => o.slot === slot)?.short || 'Другое время';
}

const pluralPeople = (n: number) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} человек`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} человека`;
  return `${n} человек`;
};

export const TimeRequestSheet: React.FC<{
  event: AppEvent;
  onClose: () => void;
  onSaved: (myTimeRequest: MyTimeRequest | null) => void;
}> = ({ event, onClose, onSaved }) => {
  const existing = event.myTimeRequest || null;
  const [slot, setSlot] = useState<TimeRequestSlot | null>(existing?.slot || null);
  const [note, setNote] = useState(existing?.note || '');
  const [notify, setNotify] = useState(existing ? existing.notify !== false : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (busy) return;
    if (!slot) {
      setError('Выбери один из вариантов времени');
      telegramService.haptic('error');
      return;
    }
    setBusy(true);
    setError(null);
    telegramService.haptic('medium');
    try {
      const res = await api.setMeetupTimeRequest(event.id, {
        slot,
        note: note.trim(),
        notify
      });
      telegramService.haptic('success');
      window.dispatchEvent(new CustomEvent(EVENT_UPDATED, { detail: { id: event.id, myTimeRequest: res.myTimeRequest } }));
      onSaved(res.myTimeRequest);
      toast.success(notify ? 'Сохранили! Если время поменяется или будет повтор, бот напишет' : 'Пожелание сохранено для организатора');
      onClose();
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || 'Не получилось сохранить пожелание. Попробуй ещё раз');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    telegramService.haptic('light');
    try {
      await api.setMeetupTimeRequest(event.id, { slot: null });
      telegramService.haptic('success');
      window.dispatchEvent(new CustomEvent(EVENT_UPDATED, { detail: { id: event.id, myTimeRequest: null } }));
      onSaved(null);
      toast.success('Отметка убрана');
      onClose();
    } catch (err: any) {
      telegramService.haptic('error');
      setError(err?.message || 'Не получилось убрать отметку. Попробуй ещё раз');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      title="Когда тебе удобнее?"
      onClose={onClose}
      footer={
        <div className="space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className={`w-full min-h-[48px] rounded-zine-sm text-body font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60 ${
              slot ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-inkMuted'
            }`}
          >
            {busy && <Loader2 size={18} className="animate-spin" />}
            <span>{existing ? 'Обновить пожелание' : 'Отправить пожелание'}</span>
          </button>
          {existing && (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="w-full min-h-[44px] rounded-zine-sm bg-zine-card text-zine-inkMuted text-sm2 font-semibold cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              Убрать отметку
            </button>
          )}
        </div>
      }
    >
      <p className="text-sm2 text-zine-inkMuted leading-relaxed">
        Организатор увидит, сколько людей хотят пойти в другое время, и при возможности изменит время или соберёт повтор. Имя не показываем.
      </p>

      <div className="mt-3.5 space-y-2">
        {TIME_REQUEST_OPTIONS.map((opt) => {
          const active = slot === opt.slot;
          return (
            <button
              key={opt.slot}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                telegramService.haptic('selection');
                setSlot(opt.slot);
                setError(null);
              }}
              className={`w-full min-h-[48px] p-3 rounded-zine-sm border-2 flex items-center gap-3 text-left transition-colors cursor-pointer active:scale-[0.99] ${
                active ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-cardElevated'
              }`}
            >
              <span className="shrink-0 w-9 h-9 rounded-[10px] bg-zine-card flex items-center justify-center text-[19px] leading-none">
                {opt.emoji}
              </span>
              <span className="flex-1 min-w-0 text-body font-semibold text-zine-ink">{opt.label}</span>
              <span
                aria-hidden
                className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                  active ? 'bg-zine-terracotta border-zine-terracotta text-white' : 'border-zine-border bg-zine-cardElevated'
                }`}
              >
                {active && <Check size={14} strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <label className="block text-cap font-bold text-zine-inkMuted mb-1.5" htmlFor="time-req-note">
          Уточнить время (необязательно)
        </label>
        <input
          id="time-req-note"
          type="text"
          value={note}
          maxLength={NOTE_MAX}
          onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
          placeholder="Например: после 19:30 или в субботу днём"
          className="field"
        />
        {note.length > 0 && (
          <p className="mt-1 text-right text-cap text-zine-inkMuted tabular-nums">
            {note.length}/{NOTE_MAX}
          </p>
        )}
      </div>

      <label className="mt-3 min-h-[44px] flex items-center gap-3 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={notify}
          onChange={(e) => {
            telegramService.haptic('selection');
            setNotify(e.target.checked);
          }}
          className="w-5 h-5 accent-[#D95C3C] rounded shrink-0 cursor-pointer"
        />
        <span className="text-sm2 text-zine-ink leading-snug">
          Позвать меня в боте, если время изменится или встречу повторят
        </span>
      </label>

      {error && (
        <p role="alert" className="mt-3 text-sm2 text-zine-danger">
          {error}
        </p>
      )}
    </BottomSheet>
  );
};

export const HostTimeRequestsCard: React.FC<{
  event: AppEvent;
  joinedCount: number;
  isStarted: boolean;
}> = ({ event, joinedCount, isStarted }) => {
  const summary = event.timeRequests;
  if (!summary || summary.total <= 0) return null;

  const canRescheduleSafely = joinedCount === 0 && !isStarted;

  return (
    <div className="mt-3 p-4 rounded-zine border border-zine-terracotta/30 bg-zine-terracotta/5 space-y-3">
      <div className="flex items-start gap-2.5">
        <Clock size={18} className="shrink-0 mt-0.5 text-zine-terracotta" />
        <div className="min-w-0 flex-1">
          <p className="text-body font-bold text-zine-ink leading-snug">
            Другое время просят {pluralPeople(summary.total)}
          </p>
          <p className="mt-1 text-sm2 text-zine-inkMuted leading-snug">
            {canRescheduleSafely
              ? 'Пока никто не записался: при возможности можешь изменить время этой сходки, и бот сразу позовёт желающих.'
              : isStarted
                ? 'Сделай повтор на удобное время, и бот сразу позовёт тех, кто хотел прийти.'
                : 'На эту встречу уже записались люди, лучше не менять время. Сделай повтор на удобное время, и бот сразу позовёт желающих!'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {summary.slots.map(({ slot, count }) => {
          const opt = TIME_REQUEST_OPTIONS.find((o) => o.slot === slot);
          return (
            <span
              key={slot}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zine-card border border-zine-border text-cap font-bold text-zine-ink"
            >
              {opt?.emoji && <span>{opt.emoji}</span>}
              <span>{opt?.short || slot}</span>
              <span className="text-zine-terracotta tabular-nums">· {count}</span>
            </span>
          );
        })}
      </div>

      {summary.notes.length > 0 && (
        <div className="space-y-1">
          {summary.notes.map((text, idx) => (
            <p key={idx} className="text-cap text-zine-inkMuted italic">
              «{text}»
            </p>
          ))}
        </div>
      )}

      {canRescheduleSafely ? (
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('medium');
            window.dispatchEvent(new CustomEvent<AppEvent>(EVENT_EDIT, { detail: event }));
          }}
          className="w-full min-h-[46px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <Edit2 size={16} className="shrink-0" />
          <span>Изменить время сходки</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('medium');
            repeatEvent(event);
          }}
          className="w-full min-h-[46px] px-4 rounded-zine-sm bg-zine-ink text-zine-paper text-sm2 font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <Repeat2 size={17} className="shrink-0" />
          <span>Повторить на другое время</span>
        </button>
      )}
    </div>
  );
};

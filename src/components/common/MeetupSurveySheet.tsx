import { useState } from 'react';
import { Check } from 'lucide-react';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { BottomSheet } from '../ui/BottomSheet';

const reasons = [
  ['format', 'Хочется другого занятия или формата'],
  ['time', 'Не подходит день или время'],
  ['distance', 'Далеко или неудобно добираться'],
  ['price', 'Дорого для меня'],
  ['unclear_price', 'Неясно, сколько всего придётся потратить'],
  ['solo', 'Неловко идти без знакомых'],
  ['unclear_meeting', 'Неясно, кто придёт или как всё будет'],
  ['browsing', 'Пока присматриваюсь'],
  ['other', 'Другая причина']
] as const;

const footerClass = 'h-12 w-full rounded-zine-sm bg-zine-terracotta text-white font-bold text-body active:scale-[0.98] transition-transform disabled:opacity-50';

export function MeetupSurveySheet({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [submissionId] = useState(() => crypto.randomUUID());
  const [picked, setPicked] = useState<string[]>([]);
  const [suggestion, setSuggestion] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  async function send() {
    if (!picked.length || status !== 'idle') return;
    setError('');
    setStatus('sending');
    try {
      await api.sendMeetupSurvey(submissionId, picked, suggestion.trim());
      onSent();
      telegramService.haptic('success');
      setStatus('sent');
    } catch (err) {
      setStatus('idle');
      setError(err instanceof Error && err.message && !err.message.startsWith('Ошибка сервера')
        ? err.message
        : 'Ответ пока не сохранился. Попробуй ещё раз.');
    }
  }

  if (status === 'sent') {
    return (
      <BottomSheet title="Спасибо за совет!" onClose={onClose} footer={
        <button type="button" className={footerClass} onClick={onClose}>Готово</button>
      }>
        <p role="status" className="text-body text-zine-ink">Ответ сохранился. Он поможет мне понять, какие сходки тебе нужны.</p>
      </BottomSheet>
    );
  }

  const sending = status === 'sending';
  return (
    <BottomSheet title="Помоги улучшить сходки" onClose={onClose} footer={
      <button type="button" onClick={send} disabled={sending || !picked.length} className={footerClass}>
        {sending ? 'Отправляю…' : error ? 'Повторить отправку' : 'Отправить ответ'}
      </button>
    }>
      <p className="text-sm2 text-zine-inkMuted">Я увижу только ответы, без имени и ссылки на твою анкету.</p>
      <fieldset className="mt-4 min-w-0 space-y-2" disabled={sending}>
        <legend className="mb-1 text-body font-bold text-zine-ink">Что повлияло на твоё решение по этой сходке?</legend>
        <p className="pb-1 text-sm2 text-zine-inkMuted">Выбери до двух причин.</p>
        {reasons.map(([key, label]) => {
          const selected = picked.includes(key);
          return (
            <button key={key} type="button" role="checkbox" aria-checked={selected}
              disabled={picked.length === 2 && !selected}
              onClick={() => {
                telegramService.haptic('selection');
                setError('');
                setPicked(selected ? picked.filter((reason) => reason !== key) : [...picked, key]);
              }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-zine-sm border px-3 py-2 text-left text-sm2 font-semibold text-zine-ink transition-transform active:scale-[0.98] disabled:opacity-50 ${selected ? 'border-zine-terracotta bg-zine-terracotta/10' : 'border-zine-border bg-zine-card'}`}
            >
              <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${selected ? 'border-zine-terracotta bg-zine-terracotta text-white' : 'border-zine-border bg-zine-cardElevated'}`}>
                {selected && <Check size={14} strokeWidth={3} />}
              </span>
              {label}
            </button>
          );
        })}
      </fieldset>
      <label className="mt-5 block text-body font-bold text-zine-ink">
        Что помогло бы тебе записаться?
        <span className="mt-1 block text-sm2 font-normal text-zine-inkMuted">Можно пропустить. Если пишешь, обойдись без имён и контактов.</span>
        <textarea
          className="field mt-2 resize-none text-body"
          rows={3}
          maxLength={300}
          disabled={sending}
          value={suggestion}
          onChange={(event) => { setSuggestion(event.target.value); setError(''); }}
          placeholder="Например, бесплатные прогулки по выходным"
        />
      </label>
      {error && <p role="alert" className="mt-3 text-sm2 text-zine-danger">{error}</p>}
    </BottomSheet>
  );
}

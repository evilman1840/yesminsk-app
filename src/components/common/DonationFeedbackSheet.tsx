import React, { useState } from 'react';
import type { DonationSource } from '../../analytics/contract';
import { useAnalyticsView } from '../../analytics/hooks';
import { track } from '../../analytics/runtime';
import { api } from '../../services/api';
import { BottomSheet } from '../ui/BottomSheet';

const FEEDBACK_REASONS = ['Сейчас нет возможности', 'Неудобно переводить', 'Хочу понять, куда идут деньги', 'Просьба появилась не вовремя'];

export const DonationFeedbackSheet: React.FC<{ source: DonationSource; onClose: () => void }> = ({ source, onClose }) => {
  useAnalyticsView('gulyai_donation_feedback_opened', undefined, { donation_source: source });
  const [answer, setAnswer] = useState('');
  const [feedbackState, setFeedbackState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const submitFeedback = async () => {
    if (!answer.trim() || feedbackState === 'sending') return;
    setFeedbackState('sending');
    try {
      await api.sendSupportFeedback(answer);
      track('gulyai_donation_feedback_sent', { donation_source: source });
      setFeedbackState('sent');
    } catch {
      setFeedbackState('error');
    }
  };

  return (
    <BottomSheet title="Что мешает поддержать?" onClose={onClose}>
      {feedbackState === 'sent' ? (
        <p className="p-3 text-zine-ink">Спасибо за ответ 💛 Я прочту его и подумаю, что улучшить. 🤗 Миша</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm2 text-zine-ink">Мне придёт только твой ответ, без имени. 🤗 Миша</p>
          {FEEDBACK_REASONS.map(reason => (
            <button key={reason} type="button" aria-pressed={answer === reason} onClick={() => setAnswer(reason)} className="block w-full min-h-11 px-3 text-left rounded-zine-sm border border-zine-border aria-pressed:border-zine-terracotta">
              {reason}
            </button>
          ))}
          <textarea aria-label="Твой ответ" placeholder="Или напиши своими словами" value={answer} onChange={event => setAnswer(event.target.value)} maxLength={500} className="w-full p-3 rounded-zine-sm border border-zine-border bg-zine-card" />
          {feedbackState === 'error' && <p role="alert" className="text-sm2 text-zine-danger">Ответ не отправился. Попробуй ещё раз.</p>}
          <button onClick={submitFeedback} disabled={!answer.trim() || feedbackState === 'sending'} className="w-full min-h-11 rounded-zine-sm bg-zine-terracotta text-white font-bold disabled:opacity-50">
            {feedbackState === 'sending' ? 'Отправляю…' : 'Отправить анонимно'}
          </button>
          <button onClick={onClose} className="w-full min-h-11 text-sm2 text-zine-inkMuted">Пропустить</button>
        </div>
      )}
    </BottomSheet>
  );
};

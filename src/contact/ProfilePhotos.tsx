import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { telegramService } from '../services/telegram';
import { call } from './useContact';

type Photo = { count: number; source?: 'telegram' | 'main' | 'extra'; image?: string };
type Props = { id: string; side: 'member' | 'target'; hidden?: boolean; initialCount?: number };
const button = 'min-h-[44px] min-w-[44px] rounded-2xl bg-zine-cardElevated flex items-center justify-center transition-transform active:scale-[0.98] disabled:opacity-40';

export function ProfilePhotos({ id, side, hidden, initialCount }: Props) {
  const [index, select] = useState(0);
  const [count, setCount] = useState(initialCount);
  const [photo, setPhoto] = useState<Photo>();
  const [failed, fail] = useState(false);
  const [revision, retry] = useState(0);
  useEffect(() => {
    if (hidden) return;
    const controller = new AbortController();
    const { signal } = controller;
    call<Photo>('profilePhoto', { id, side, index }, signal).then(result => {
      if (signal.aborted) return;
      setCount(result.count);
      setPhoto(result);
      fail(result.count > 0 && !result.image);
    }).catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [id, side, index, hidden, revision]);
  function load(next: number) {
    telegramService.haptic('light');
    setPhoto(undefined);
    fail(false);
    if (index === next) retry(n => n + 1);
    else select(next);
  }
  if (hidden) return <p>Фото скрыты</p>;
  if (photo?.count === 0) return <p>В анкете нет фото</p>;
  return (
    <div className="space-y-2">
      {failed ? (
        <div role="alert" className="rounded-2xl bg-zine-card p-4 text-center">
          <p>Фото не загрузилось</p>
          <button className={button + ' px-4 mx-auto mt-2'} onClick={() => load(index)}>Повторить</button>
        </div>
      ) : photo?.image ? (
        <img src={photo.image} alt="Фото в анкете" onError={() => fail(true)}
          className="rounded-2xl w-full max-h-[45vh] object-contain bg-zine-card" />
      ) : (
        <div aria-label="Загрузка" className="h-52 rounded-2xl motion-safe:animate-pulse bg-zine-card" />
      )}
      <div className="flex items-center justify-between gap-2 text-sm2">
        {count && count > 1 ? (
          <button className={button} aria-label="Предыдущее фото" disabled={!index} onClick={() => load(index - 1)}>
            <ChevronLeft size={20} />
          </button>
        ) : null}
        <p className="flex-1 text-center text-zine-inkMuted" aria-live="polite">
          {photo?.source === 'telegram' ? 'Фото из Telegram' : photo?.source === 'main' ? 'Главное фото'
            : photo?.source === 'extra' ? 'Дополнительное фото' : 'Фото в анкете'}
          {count ? ' · ' + (index + 1) + '/' + count : ''}
        </p>
        {count && count > 1 ? (
          <button className={button} aria-label="Следующее фото" disabled={index >= count - 1} onClick={() => load(index + 1)}>
            <ChevronRight size={20} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

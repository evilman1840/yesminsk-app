import { useLayoutEffect, useMemo, useState } from 'react';
import type { UserProfile } from '../../types';
import { isOwnPhoto, thumb } from '../../utils/thumb';

// Метки создаёт Яндекс, а шапку и список группы рисует React.
// Слушаем только реально показанные миниатюры, без загрузки всей карты заранее.
export function useMapPhotos(users: UserProfile[], enabled: boolean) {
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const reset = () => setFailed(new Set());

  useLayoutEffect(() => {
    if (!enabled) return reset();
    const retries = new Map<HTMLImageElement, number>();
    const check = (event: Event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.requiredPhoto !== 'map') return;
      const src = img.getAttribute('src');
      if (!src) return;
      window.clearTimeout(retries.get(img));
      retries.delete(img);
      if (event.type === 'load' && (img.naturalWidth > 2 || img.naturalHeight > 2)) {
        img.style.visibility = '';
        delete img.dataset.retrySrc;
        return;
      }
      img.style.visibility = 'hidden';
      if (img.dataset.retrySrc === src) {
        setFailed(prev => prev.has(src) ? prev : new Set(prev).add(src));
        return;
      }
      retries.set(img, window.setTimeout(() => {
        retries.delete(img);
        if (!img.isConnected || img.getAttribute('src') !== src) return;
        img.dataset.retrySrc = src;
        img.src = src;
      }, 800));
    };
    document.addEventListener('error', check, true);
    document.addEventListener('load', check, true);
    window.addEventListener('online', reset);
    return () => {
      document.removeEventListener('error', check, true);
      document.removeEventListener('load', check, true);
      window.removeEventListener('online', reset);
      retries.forEach(timer => window.clearTimeout(timer));
    };
  }, [enabled]);

  const visible = useMemo(() => enabled
    ? users.filter(u => isOwnPhoto(u.avatarUrl) && !failed.has(thumb(u.avatarUrl)))
    : users, [users, enabled, failed]);
  return { visible, reset, unavailable: enabled && !visible.length && users.some(u => failed.has(thumb(u.avatarUrl))) };
}

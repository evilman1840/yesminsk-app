import { useEffect, useRef } from 'react';
import { randomId } from '../analytics/core';
import { api } from '../services/api';
import type { InvitationOrigin } from '../types';

// Один показ за появление карточки в ленте. Смонтированные за экраном карточки не считаем.
export function useInvitationMetrics(screen: InvitationOrigin['screen'], card: 'note' | 'coffee' | 'cinema') {
  const ref = useRef<HTMLElement>(null);
  const seen = useRef(false);
  const markSeen = () => {
    if (seen.current || document.hidden) return;
    seen.current = true;
    const flow = randomId();
    api.trackInvitation({ screen, card, flow }, 'seen');
    // Кнопка своей идеи видна на той же доске.
    if (card === 'note') api.trackInvitation({ screen, card: 'own', flow }, 'seen');
  };
  useEffect(() => {
    const node = ref.current;
    if (!node || !window.IntersectionObserver) return;
    let visible = false;
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      if (visible && !document.hidden && !seen.current) timer = window.setTimeout(markSeen, 600);
    };
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].intersectionRatio >= 0.6;
      check();
    }, { threshold: 0.6 });
    observer.observe(node);
    document.addEventListener('visibilitychange', check);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [screen, card]);
  function click(kind: InvitationOrigin['card']): InvitationOrigin {
    markSeen(); // быстрый тап до истечения 600 мс
    const origin = {screen, card: kind, flow: randomId()};
    api.trackInvitation(origin, 'clicked');
    return origin;
  }
  return {ref, click};
}

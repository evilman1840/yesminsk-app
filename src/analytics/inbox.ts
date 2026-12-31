import type { AnalyticsProperties, ClientEventName } from './contract';

type RecordEvent = (event: ClientEventName, properties: AnalyticsProperties) => boolean;

// IntersectionObserver учитывает прокрутку, но не закрывающие ленту шторки.
function uncovered(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height || element.closest('[aria-hidden="true"]')) return false;
  const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return !!top && element.contains(top);
}

/** Одна сессия просмотра «Хотят». Ключи карточек живут только в памяти этой вкладки. */
export class InboxVisit {
  private viewed = false;
  private seen = new Set<number>();
  private cards = new Map<HTMLElement, number>();
  private visible = new Set<HTMLElement>();
  private timers = new Map<HTMLElement, number>();
  private observer?: IntersectionObserver;

  constructor(private record: RecordEvent) {}

  register(card: HTMLElement, key: number) {
    this.cards.set(card, key);
    this.observer?.observe(card);
    return () => {
      this.observer?.unobserve(card);
      this.cancel(card);
      this.visible.delete(card);
      this.cards.delete(card);
    };
  }

  private cancel(card: HTMLElement) {
    window.clearTimeout(this.timers.get(card));
    this.timers.delete(card);
  }

  start(root: HTMLElement) {
    let stopped = false;
    const active = () => document.visibilityState === 'visible' && uncovered(root);
    const scan = () => {
      if (stopped || (this.viewed && !this.visible.size)) return;
      const foreground = active();
      if (foreground && !this.viewed) this.viewed = this.record('gulyai_inbox_viewed', { screen: 'people' });
      for (const card of this.visible) {
        const key = this.cards.get(card);
        if (key === undefined || this.seen.has(key)) continue;
        if (!foreground || !this.viewed || !uncovered(card)) {
          this.cancel(card);
        } else if (!this.timers.has(card)) {
          this.timers.set(card, window.setTimeout(() => {
            this.timers.delete(card);
            if (this.visible.has(card) && active() && uncovered(card) && !this.seen.has(key) &&
                this.record('gulyai_inbox_card_seen', { screen: 'people' })) {
              this.seen.add(key);
              this.visible.delete(card);
              this.observer?.unobserve(card);
            }
          }, 500));
        }
      }
    };

    this.observer = new IntersectionObserver(entries => {
      if (stopped) return;
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6 && this.cards.has(card)) {
          this.visible.add(card);
        } else {
          this.visible.delete(card);
          this.cancel(card);
        }
      }
      scan();
    }, { root, threshold: 0.6 });
    for (const card of this.cards.keys()) this.observer.observe(card);
    const overlays = new MutationObserver(scan);
    overlays.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden'] });
    document.addEventListener('visibilitychange', scan);
    const frame = window.requestAnimationFrame(scan);
    return () => {
      stopped = true;
      window.cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', scan);
      overlays.disconnect();
      this.observer?.disconnect();
      this.observer = undefined;
      this.visible.clear();
      for (const card of this.timers.keys()) this.cancel(card);
    };
  }
}

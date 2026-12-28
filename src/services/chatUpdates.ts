import { api } from './api';

export type ChatChannel = 'direct' | 'meetup';
type Cursor = Record<ChatChannel, string>;
const updates = new EventTarget();
export const refreshInbox = (channel?: ChatChannel) =>
  updates.dispatchEvent(new CustomEvent('inbox', { detail: channel }));
export const openGroups = new Set<string>();

export function subscribeChat(channel: ChatChannel, refresh: () => void) {
  updates.addEventListener(channel, refresh);
  return () => updates.removeEventListener(channel, refresh);
}

// One authenticated wait for both inboxes and any open sheet. No message content is cached here.
export function watchChats(refresh: (channel?: ChatChannel) => void) {
  let credits = 5;
  let lastSignal = 0;
  let lastFull = 0;
  let cursor: Cursor | undefined;
  let controller: AbortController | undefined;
  let timer: number | undefined;
  const notify = (channel?: ChatChannel) => {
    refresh(channel);
    if (!channel || channel === 'direct') updates.dispatchEvent(new Event('direct'));
    if (!channel || channel === 'meetup') updates.dispatchEvent(new Event('meetup'));
  };
  async function wait() {
    if (document.hidden) return;
    const active = new AbortController();
    controller = active;
    const timeout = window.setTimeout(() => active.abort(), 18000);
    try {
      const next = await api.waitForChats(cursor, active.signal);
      if (controller !== active) return;
      if (typeof next?.direct !== 'string' || typeof next?.meetup !== 'string') throw Error();
      const direct = cursor?.direct !== next.direct;
      const meetup = cursor?.meetup !== next.meetup;
      const initial = !cursor;
      cursor = next;
      // Periodic full refresh also covers expiry, permission changes and server restarts.
      const now = Date.now();
      if (direct === meetup || now - lastFull > 12000) {
        lastFull = now;
        notify();
      } else {
        notify(direct ? 'direct' : 'meetup');
      }
      // Allow fast exchanges, then batch bursts below the shared chat read limits.
      credits = Math.min(5, credits + Math.max(0, now - lastSignal) / 3000);
      if (!initial) credits = Math.max(0, credits - 1);
      lastSignal = now;
      const delay = Math.max(150, (1 - credits) * 3000);
      timer = window.setTimeout(wait, initial ? 0 : delay);
    } catch {
      if (controller !== active) return;
      notify();
      timer = window.setTimeout(wait, 9000);
    } finally {
      clearTimeout(timeout);
    }
  }
  function stop() {
    clearTimeout(timer);
    const old = controller;
    controller = undefined;
    old?.abort();
  }
  function resume() {
    stop();
    cursor = undefined;
    void wait();
  }
  const inbox = (event: Event) => refresh((event as CustomEvent<ChatChannel>).detail || undefined);
  updates.addEventListener('inbox', inbox);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('online', resume);
  void wait();
  return () => {
    stop();
    updates.removeEventListener('inbox', inbox);
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('online', resume);
  };
}

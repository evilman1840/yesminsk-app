import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { telegramService } from '../services/telegram';
export const labels = {
  question: 'Вопрос',
  idea: 'Идея',
  bug: 'Ошибка',
  complaint: 'Жалоба',
  appeal: 'Обжалование',
  news: 'Новость'
};
export type Topic = keyof typeof labels;
export type Person = { account: string; name: string; banned?: boolean };
export type Settings = { notify: boolean; news: boolean; pushNews: boolean };
export type Summary = {
  preview?: boolean;
  root: boolean;
  reply: boolean;
  scopes: Topic[];
  count: number;
  fresh?: { id: string; n: number };
  prefs: Settings;
};
export type Page = { desk?: boolean; id?: string; to?: Person; topic?: Topic; list?: boolean; team?: boolean };
export const call = <T>(action: string, data: object = {}, signal?: AbortSignal) =>
  api.contact<T>({ action, ...data }, signal);
export const openContact = (page: Page = {}) =>
  window.dispatchEvent(new CustomEvent('gulyai-contact', { detail: page }));
export function useContact(enabled: boolean, banned: boolean) {
  const [summary, set] = useState<Summary>();
  const [page, show] = useState<Page>();
  const [banner, pop] = useState<string>();
  const seen = useRef(''),
    started = useRef(false);
  const [revision, reload] = useState(0);
  useEffect(() => {
    if (!enabled) {
      set(undefined);
      show(undefined);
      pop(undefined);
      return;
    }
    const listener = (e: Event) => {
      show((e as CustomEvent<Page>).detail);
      pop(undefined);
    };
    window.addEventListener('gulyai-contact', listener);
    const control = new AbortController();
    let timer: number;
    async function refresh(wait = false) {
      if (control.signal.aborted) return;
      let delay = 0;
      try {
        if (document.hidden) delay = 2000;
        else {
          const s = await call<Summary>('summary', { wait }, control.signal);
          if (control.signal.aborted) return;
          set(s);
          if (!started.current) {
            started.current = true;
            const start =
              window.Telegram?.WebApp?.initDataUnsafe?.start_param ||
              new URLSearchParams(location.search).get('tgWebAppStartParam') ||
              '';
            if (!banned && start === 'contactnews') show({ list: true });
            if (start === (banned ? 'appeal' : 'contact')) {
              show(s.root && !s.preview ? { desk: true, list: true } : { id: s.fresh?.id });
            }
            if (/^contact_[a-f0-9]{24}$/.test(start)) show({ id: start.slice(8) });
            if (/^desk_[a-f0-9]{24}$/.test(start) && s.scopes.length) show({ desk: true, id: start.slice(5) });
          }
          if (s.fresh) {
            const key = s.fresh.id + ':' + s.fresh.n;
            if (key !== seen.current) {
              seen.current = key;
              pop(s.fresh.id);
              telegramService.haptic('light');
            }
          } else pop(undefined);
        }
      } catch {
        delay = 6000;
      }
      if (!control.signal.aborted) timer = window.setTimeout(() => refresh(delay === 0), delay || 100);
    }
    void refresh();
    const visible = () => {
      if (!document.hidden) reload((n) => n + 1);
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      control.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('gulyai-contact', listener);
    };
  }, [enabled, revision, banned]);
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => pop(undefined), 8500);
    return () => clearTimeout(t);
  }, [banner]);
  return {
    enabled,
    page,
    summary,
    banner: page && !(summary?.preview && page.desk && page.id === banner) ? undefined : banner,
    dismiss: () => pop(undefined),
    show,
    close: () => {
      show(undefined);
      pop(undefined);
      reload((n) => n + 1);
    },
    refresh: () => reload((n) => n + 1)
  };
}

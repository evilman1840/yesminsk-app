import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { UserProfile } from '../types';
import { trackPlus } from './tracking';
import { newGiftPreview, updateGiftPreview, type GiftAction } from './giftPreview';

export type PlusPage = 'home' | 'fit' | 'anya' | 'search' | 'visibility' | 'boost' | 'club' | 'manage' | 'company' | 'stories';
type Look = NonNullable<UserProfile['plusLook']>;
export type PlusState = {
  enabled: boolean; level: 'plus' | 'club' | null; owner: boolean; expiresAt: string | null;
  look: Look; hidden: boolean; paused: boolean; requested: boolean; interest: boolean;
  boostNext: string | null; boostUntil: string | null; boostViews: number; boostTried: boolean;
};
const empty: PlusState = {
  enabled: false, level: null, owner: false, expiresAt: null, look: { material: 'cotton', badge: false },
  hidden: false, paused: false, requested: false, interest: false, boostNext: null, boostUntil: null, boostViews: 0, boostTried: false
};

export function usePlusController(userId: number) {
  const [data, setData] = useState({ id: 0, state: empty });
  const [page, setPage] = useState<PlusPage | null>(null);
  const [gift, setGift] = useState<PlusState | null>(null);
  const seq = useRef(0);
  const started = useRef(false);
  const mutating = useRef(false);
  const state = data.id === userId ? data.state : empty;
  const accessible = state.enabled || state.hidden || state.interest || state.requested;
  const load = useCallback(async (body: object = { op: 'state' }, write = false) => {
    if (!userId) return;
    if (mutating.current) {
      if (write) throw new Error('Подожди, сохраняю предыдущий выбор');
      return;
    }
    const version = ++seq.current;
    mutating.current = write;
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 15000);
    try {
      const result = await api.plus<Partial<PlusState>>(body, timeout.signal);
      if (version !== seq.current) return;
      const next = { ...empty, ...result };
      setData({ id: userId, state: next });
      if (!next.enabled || !next.owner) setGift(null);
      if (!next.enabled) setPage(p => p && (next.hidden || next.requested || next.interest) ? 'home' : null);
      if (next.enabled && !started.current) {
        started.current = true;
        // A launch link can replay stories only after the server confirms access.
        const params = new URLSearchParams(window.location.search);
        const start = window.Telegram?.WebApp?.initDataUnsafe?.start_param ||
          params.get('tgWebAppStartParam') || params.get('startapp');
        let showStories = start === 'plus_stories';
        if (next.owner && start === 'plus_gift') {
          setGift(newGiftPreview(Date.now()));
          showStories = true;
        }
        if (!next.owner && next.expiresAt) {
          const key = 'plus-welcome-' + userId + '-' + next.expiresAt;
          try {
            if (!localStorage.getItem(key)) {
              localStorage.setItem(key, '1');
              showStories = true;
            }
          } catch { /* Stories remain available on demand. */ }
        }
        if (showStories) setPage('stories');
      }
    } catch (e) {
      if (version === seq.current && (!write || [401,403].includes((e as {status?:number}).status || 0))) {
        setData({ id: 0, state: empty });
        setGift(null);
        setPage(null);
      }
      if (write) throw e;
    } finally {
      clearTimeout(timer);
      if (version === seq.current) mutating.current = false;
    }
  }, [userId]);
  useEffect(() => {
    started.current = false;
    mutating.current = false;
    setGift(null);
    setPage(null);
    const refresh = () => { if (!document.hidden) void load(); };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { seq.current++; document.removeEventListener('visibilitychange', refresh); };
  }, [load]);
  useEffect(() => {
    if (!state.enabled) return;
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 60000);
    const end = state.expiresAt && setTimeout(() => {
      setData({ id: 0, state: empty });
      setPage(null);
      void load();
    }, Math.max(0, Date.parse(state.expiresAt) - Date.now() + 100));
    return () => { clearInterval(timer); if (end) clearTimeout(end); };
  }, [load, state.enabled, state.expiresAt]);
  const canPreview = state.enabled && state.owner;
  const activeGift = canPreview ? gift : null;
  const exitGift = () => {
    if (!activeGift) return;
    setGift(null);
    setPage('home');
  };
  useEffect(() => {
    if (!activeGift?.expiresAt) return;
    const end = Date.parse(activeGift.expiresAt);
    const next = activeGift.boostUntil ? Math.min(end, Date.parse(activeGift.boostUntil)) : end;
    const refresh = () => {
      const now = Date.now();
      if (now >= end) {
        setGift(null);
        setPage(p => p ? 'home' : null);
      } else {
        setGift(g => g && updateGiftPreview(g, { op: 'refresh' }, now));
      }
    };
    const timer = window.setTimeout(refresh, Math.max(0, next - Date.now() + 100));
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [activeGift?.expiresAt, activeGift?.boostUntil]);
  const simulate = async (action: GiftAction) => {
    const now = Date.now();
    setGift(g => g && updateGiftPreview(g, action, now));
  };
  const preview = activeGift && {
    ...activeGift,
    applyLook: (look: Look) => simulate({ op: 'look', look }),
    requestClub: () => simulate({ op: 'notify', tier: 'club', value: true }),
    notify: (tier: 'plus' | 'club', value: boolean) => simulate({ op: 'notify', tier, value }),
    setHidden: (value: boolean) => simulate({ op: 'hide', value }),
    boost: () => simulate({ op: 'boost' })
  };
  const open = (next: PlusPage = 'home') => {
    if (!accessible) return;
    if (!page && state.enabled && !preview) trackPlus('hub_open');
    setPage(state.enabled ? next : 'home');
  };
  return { ...state, accessible, page: accessible ? page : null, open, close: () => setPage(null),
    preview, exitGift, startGift: () => {
      if (!canPreview || gift || mutating.current) return;
      setGift(newGiftPreview(Date.now()));
      setPage('stories');
    },
    applyLook: (look: Look) => load({ op: 'look', ...look }, true),
    requestClub: () => load({ op: 'notify', tier: 'club', value: true }, true),
    notify: (tier: 'plus' | 'club', value: boolean) => load({ op: 'notify', tier, value }, true),
    setHidden: (value: boolean) => load({ op: 'hide', value }, true),
    boost: () => load({ op: 'boost' }, true),
    refresh: () => load()
  };
}

export const PlusContext = createContext<ReturnType<typeof usePlusController> | null>(null);
export const usePlus = () => {
  const ctx = useContext(PlusContext);
  const noop = () => undefined;
  const skip = async () => undefined;
  return ctx || { ...empty, accessible: false, page: null, open: noop, close: noop, preview: null, startGift: noop, exitGift: noop, applyLook: skip, requestClub: skip,
    notify: skip, setHidden: skip, boost: skip, refresh: skip };
};

const skipTracking = (_action: string) => {};
export function usePlusTracking() {
  return usePlus().preview ? skipTracking : trackPlus;
}

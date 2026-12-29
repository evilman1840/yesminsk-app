import { useSyncExternalStore } from 'react';

export type Language = 'ru' | 'be';
let current: Language = 'ru';
const listeners = new Set<() => void>();
export const getLanguage = () => current;
export const setLanguage = (language: Language) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  if (current === language) return;
  current = language;
  listeners.forEach(notify => notify());
};
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};
export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage, getLanguage);

// Until the signed /users/me request completes, keep the rollout closed.
let available = false;
export const languageAvailable = () => available;
export const useLanguageAccess = () => useSyncExternalStore(subscribe, languageAvailable, languageAvailable);
export function applyLanguageSettings(me: { languageAvailable?: boolean; language?: Language; isAdmin?: boolean }) {
  const prior = available;
  available = me.languageAvailable === true && me.isAdmin === true;
  setLanguage(available && me.language === 'be' ? 'be' : 'ru');
  if (prior !== available) listeners.forEach(notify => notify());
}

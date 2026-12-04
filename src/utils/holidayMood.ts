import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'yesminsk_holiday_mood';
const EVENT_NAME = 'yesminsk:holiday-mood-changed';

export function getHolidayMood(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setHolidayMood(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Без localStorage просто переключим на текущую сессию
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: enabled }));
}

export function useHolidayMood(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(getHolidayMood);

  useEffect(() => {
    const onChange = (e: Event) => {
      const custom = e as CustomEvent<boolean>;
      if (typeof custom.detail === 'boolean') {
        setEnabled(custom.detail);
      } else {
        setEnabled(getHolidayMood());
      }
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, []);

  const update = useCallback((next: boolean) => {
    setEnabled(next);
    setHolidayMood(next);
  }, []);

  return [enabled, update];
}

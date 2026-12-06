const DAY = 24 * 60 * 60 * 1000;
const HIDES_KEY = 'yesminsk_people_meetup_hides';
const PAUSE_KEY = 'yesminsk_people_meetup_pause';

const readNum = (key: string) => {
  try {
    return Number(localStorage.getItem(key) || 0);
  } catch {
    return 0;
  }
};
const writeNum = (key: string, n: number) => {
  try {
    localStorage.setItem(key, String(n));
  } catch {
    // не страшно: правило сработает до перезапуска
  }
};

export const peopleMeetupsAllowed = () => readNum(PAUSE_KEY) < Date.now();

// «Неинтересно» на сходке в ленте: второе подряд — сходки в «Людях» уходят на 3 дня
export const notePeopleMeetupHidden = () => {
  const hides = readNum(HIDES_KEY) + 1;
  if (hides >= 2) {
    writeNum(PAUSE_KEY, Date.now() + 3 * DAY);
    writeNum(HIDES_KEY, 0);
  } else writeNum(HIDES_KEY, hides);
};

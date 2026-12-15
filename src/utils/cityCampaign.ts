export type CardTheme = 'city' | 'company' | 'neighbors' | 'progress';

export const cardThemes: Record<CardTheme, string> = {
  city: 'Мой город',
  company: 'Нужна компания',
  neighbors: 'Соседи',
  progress: 'Наши успехи'
};

// Эти рубежи только для открыток. География поиска зависит от первой цели сервера.
export function cityProgress(count: number, firstGoal: number) {
  const milestones = firstGoal <= 10
    ? [firstGoal, 20, 30, 50, 100, 300, 1000]
    : [firstGoal, 50, 100, 300, 1000];
  return {
    next: milestones.find(value => value > count),
    reached: milestones.filter(value => value <= count).pop()
  };
}

export function invitationText(theme: CardTheme, city: string, count?: number, firstGoal = 15) {
  const intro = city === 'Минск'
    ? 'Минск, кто тоже хочет найти друзей в своём районе?'
    : city + ', а давайте дружить?)) В Минске уже собираются на кофе и настолки через ГУЛЯЙ! А кто у нас за прогулку?';
  switch (theme) {
    case 'city': return city === 'Минск' ? intro + ' Давайте в ГУЛЯЙ! соберёмся на кофе. Какой у вас район?' : intro;
    case 'company': return city + ', у кого тоже бывает, что хочется куда-нибудь сходить, а позвать некого? Давайте соберём компанию в ГУЛЯЙ! Куда бы вы пошли в выходные?';
    case 'neighbors': return city + ', а вдруг мы живём в соседних домах и до сих пор не знакомы?)) Кто за прогулку после работы? Давайте найдём друг друга в ГУЛЯЙ!';
    case 'progress': {
      if (!count) return intro;
      const { next } = cityProgress(count, firstGoal);
      return city + ', нас в ГУЛЯЙ! уже ' + count + '! ' + (next ? 'Давайте соберём ' + next + '? ' : '') + 'Кто бы пошёл на кофе в выходные?';
    }
  }
}

const week = 7 * 24 * 60 * 60 * 1000;
const memory = new Map<string, string>();
function read(key: string) {
  try { return memory.get(key) ?? localStorage.getItem(key); }
  catch { return memory.get(key); }
}
function write(key: string, value: string) {
  memory.set(key, value);
  try { localStorage.setItem(key, value); } catch { /* Только на эту сессию. */ }
}

export function invitationSettings(userId: number) {
  const key = 'gulyai_invite_hint_' + userId;
  return {
    disabled: read(key) === 'off',
    due: Boolean(userId) && read(key) !== 'off' && Date.now() - Number(read(key) || 0) >= week,
    seen() { if (userId && read(key) !== 'off') write(key, String(Date.now())); },
    toggle(disabled: boolean) { write(key, disabled ? 'off' : '0'); },
    lastCount(city: string) {
      const value = read(key + '_' + city);
      return value == null ? undefined : Number(value);
    },
    remember(city: string, count: number) { write(key + '_' + city, String(count)); }
  };
}

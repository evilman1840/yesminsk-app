import { cityProgress } from './cityCampaign';

export type Town = {
  id: string; name: string; count: number; goal: number; joined: number; previous: number; score: number | null;
};
export type Ranking = { asOf: string; towns: Town[] };
export type BoardCard = { title: string; subtitle: string; lines: string[]; question: string; text: string };
export const tabs = ['Зажигают сейчас', 'Самые дружные', 'Помоги зажечь'] as const;

export function ordered(towns: Town[], tab: number) {
  return towns.filter(t => t.id !== 'minsk' &&
    (tab === 0 ? t.joined > 0 : tab === 1 ? t.score !== null : t.count < t.goal))
    .sort((a, b) => (tab === 0 ? b.joined - a.joined : tab === 1 ? Number(b.score) - Number(a.score)
      : b.count / b.goal - a.count / a.goal) || a.name.localeCompare(b.name, 'ru'));
}

export function position(rows: Town[], i: number, tab: number) {
  return 1 + rows.findIndex(t => tab === 0 ? t.joined === rows[i].joined : t.score === rows[i].score);
}

export function weeklyCard(data: Ranking): BoardCard {
  const top = ordered(data.towns, 0).slice(0, 5);
  const lines = top.map((t, i) => position(top, i, 0) + '. ' + t.name + '   +' + t.joined);
  const date = new Date(data.asOf).toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk' });
  return {
    title: 'Зажигаем Беларусь!', subtitle: 'Новые участники за 7 дней · без Минска · ' + date,
    lines, question: 'А где твои земляки?',
    text: 'Кто за неделю пришёл искать друзей в ГУЛЯЙ! за пределами Минска? Вот несколько мест на ' + date + '))\n\n' +
      lines.join('\n') + '\n\nА где ваши земляки? Куда бы вы вместе сходили?'
  };
}

export function localCards(t: Town, towns: Town[], own: boolean): BoardCard[] {
  const next = cityProgress(t.count, t.goal).next;
  const left = next ? next - t.count : 0;
  const title = t.name + ', давайте дружить!';
  const subtitle = 'ГУЛЯЙ! · друзья и компания рядом';
  const question = 'Кто за прогулку в выходные?';
  const lines = [t.count ? 'В ГУЛЯЙ! уже ' + t.count + ' чел.' : 'Соберём первую компанию?', 'Кофе, прогулки, настолки'];
  const cards = [{ title, subtitle, lines, question, text: title + ' ' + lines[0] + ' Кто хочет познакомиться и вместе выбраться на кофе? Соберёмся через ГУЛЯЙ!))' }];
  const leader = towns.filter(r => r.id !== 'minsk' && r.count > t.count).sort((a,b) => b.count - a.count)[0];
  if (leader) cards.push({ title: t.name + ', а мы?))', subtitle, lines: [leader.name + ' · уже ' + leader.count, t.name + ' · пока ' + t.count], question: 'Соберём компанию у нас?',
    text: t.name + ', а мы?)) В ГУЛЯЙ! уже ' + leader.count + ' человек (' + leader.name + '). Давайте тоже соберёмся на кофе! Кто за?' });
  if (own && t.count === 1) cards.push({ title: t.name + ', отзовитесь!', subtitle, lines: ['Я здесь пока без компании.', 'Хочется найти своих.'], question: 'Пойдём на кофе?',
    text: t.name + ', я тут пока без компании. Хочется найти друзей, чтобы было с кем выйти на кофе. Кто со мной в ГУЛЯЙ!?' });
  if (left > 0 && left <= 5) cards.push({ title: t.name + ', ещё ' + left + '!', subtitle, lines: [t.count + ' из ' + next, 'Совсем немного осталось!'], question,
    text: t.name + ', нас в ГУЛЯЙ! уже ' + t.count + ' из ' + next + '! Кто ещё хочет найти друзей и вместе погулять?))' });
  return cards;
}

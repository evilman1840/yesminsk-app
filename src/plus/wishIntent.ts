import { wantChips } from '../texts/liveStatus';

export const combinedGames = 'в настолки или на квиз';
export const splitChips = wantChips.flatMap(chip => chip.value === combinedGames
  ? [{ emoji: '🎲', label: 'Настолки', value: 'в настолки' }, { emoji: '💡', label: 'Квиз', value: 'на квиз' }]
  : [chip]);

export type WishIntent = { label: string; kind: string; sport?: string };
const boardgames = { label: '🎲 Настолки', kind: 'boardgames' };
const quiz = { label: '💡 Квиз', kind: 'custom', sport: 'квиз' };

// Привязываем только известные фразы. Свободный текст статуса не копируем
// в другое публичное поле, неоднозначное намерение должен выбрать сам человек.
export function wishIntents(want: string): WishIntent[] {
  switch (want.trim().toLowerCase()) {
    case combinedGames: return [boardgames, quiz];
    case 'в настолки': case 'настолки': return [boardgames];
    case 'на квиз': case 'квиз': return [quiz];
    case 'на кофе': return [{ label: '☕ На кофе', kind: 'coffee' }];
    case 'погулять': return [{ label: '🚶 Погулять', kind: 'walk' }];
    case 'на горнолыжку': return [{ label: '⛷ На горнолыжку', kind: 'skiing' }];
    case 'на выставку': return [{ label: '🖼 На выставку', kind: 'expo' }];
    case 'в театр': return [{ label: '🎭 В театр', kind: 'custom', sport: 'театр' }];
    case 'сквош': case 'на сквош': case 'в сквош': return [{ label: '🟡 Сквош', kind: 'sport', sport: 'squash' }];
    case 'настольный теннис': case 'в настольный теннис': case 'в пинг-понг':
      return [{ label: '🏓 Настольный теннис', kind: 'sport', sport: 'tabletennis' }];
    case 'в кино': return [{ label: '🎬 В кино', kind: 'cinema' }];
    case 'в пинг-понг или на спорт': return [
      { label: '🏓 Настольный теннис', kind: 'sport', sport: 'tabletennis' },
      { label: 'Другой спорт', kind: 'sport' }
    ];
    case 'на выставку или в театр': return [
      { label: '🖼 На выставку', kind: 'expo' },
      { label: '🎭 В театр', kind: 'custom', sport: 'театр' }
    ];
    default: {
      const phrase = splitChips.find(c => c.value === want.trim().toLowerCase());
      return phrase ? [{ label: phrase.emoji + ' ' + phrase.label, kind: 'custom', sport: phrase.value }] : [];
    }
  }
}

export interface DrawMyComic {
  id: string;
  status: 'open' | 'finished';
  prompt: string | null;
  lastGuess: string | null;
  stepsCount: number;
  maxSteps: number;
  authors: string[];
  unseen: boolean;
  finishedAt: string | null;
}

export interface DrawLobby {
  activeChains: number;
  finishedToday: number;
  totalFinished: number;
  totalSteps?: number;
  totalPlayers?: number;
  unseenReady: number;
  myComics: DrawMyComic[];
}

export interface DrawTurn {
  chainId: string;
  stepIdx: number;
  maxSteps: number;
  kind: 'draw' | 'guess';
  prompt: string | null;
  prevImage: string | null;
  prevAuthor: { firstName: string; age: number | null; areaName: string } | null;
}

export interface DrawReaction {
  emoji: string;
  count: number;
  picked: boolean;
}

export interface DrawComicStep {
  idx: number;
  kind: 'draw' | 'guess';
  telegramId: number;
  isMe: boolean;
  firstName: string;
  age: number | null;
  areaName: string;
  avatar: string;
  image: string | null;
  text: string | null;
  reactions: DrawReaction[];
  votes: number;
}

export interface DrawComic {
  id: string;
  status: 'open' | 'finished';
  maxSteps: number;
  prompt: string;
  finishedAt: string | null;
  myVote: number | null;
  topStepIdx: number | null;
  steps: DrawComicStep[];
}

export interface DrawSubmitResult {
  finished: boolean;
  stepsCount?: number;
  maxSteps?: number;
  comic?: DrawComic;
}

import { createContext, useContext } from 'react';
import type { GameBeaconWaiting, GameView } from '../games/types';

export interface FiveSearchContextValue {
  activeSearch: GameView | null;
  foundMatch: GameView | null;
  waitingBeacon: GameBeaconWaiting | null;
  searchStartedAt: number;
  reportSearch: (game: GameView | null) => void;
  reportFound: (game: GameView | null) => void;
  cancelSearch: (id?: string, silent?: boolean) => void;
  enableStandby: (id: string) => Promise<GameView | null>;
}

export const FiveSearchContext = createContext<FiveSearchContextValue | null>(null);
export const useFiveSearch = () => useContext(FiveSearchContext);

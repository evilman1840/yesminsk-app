import { createContext, useContext } from 'react';

export interface OpenChatPeer {
  id: number;
  name: string;
  avatarUrl?: string;
}

/**
 * Открыть встроенный личный чат 1 на 1 из любого места (например, после победного вопроса в игре)
 */
export const OpenChatContext = createContext<((peer: OpenChatPeer) => void) | null>(null);
export const useOpenChat = () => useContext(OpenChatContext);

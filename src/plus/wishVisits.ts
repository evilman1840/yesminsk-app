import { api } from '../services/api';
import { trackPlus } from './tracking';

export type BoardgamePlan = Awaited<ReturnType<typeof api.boardgamePilot>>;
const opened = new Set<string>();

export function rememberBoardgame(id: string) {
  opened.add(id);
}

export function recordVisitStages(plan: BoardgamePlan) {
  plan.outcomes?.forEach(action => trackPlus(action));
}

// Только после успешного ответа обычного API записи. Сервер отличает
// неподтверждённую заявку от записи и повторно сверяет её при входе.
export async function syncBoardgameVisit(id: string) {
  if (!opened.has(id)) return;
  try {
    recordVisitStages(await api.boardgamePilot({ action: 'sync' }));
  } catch {
    // Следующее открытие «Сходок» повторит сверку.
  }
}

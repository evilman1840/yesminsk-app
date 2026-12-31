import { api } from '../services/api';
import { trackPlus } from './tracking';

export type BoardgamePlan = Awaited<ReturnType<typeof api.boardgamePilot>>;
const opened = new Set<string>();

export function rememberBoardgame(id: string) {
  opened.add(id);
}

export function recordVisitStages(plan: BoardgamePlan, track: typeof trackPlus) {
  plan.outcomes?.forEach(action => track(action));
}

// Только после успешного ответа обычного API записи. Сервер отличает
// неподтверждённую заявку от записи и повторно сверяет её при входе.
export async function syncBoardgameVisit(id: string, preview = false) {
  if (!opened.has(id)) return;
  try {
    const plan = await api.boardgamePilot({ action: 'sync' });
    if (!preview) recordVisitStages(plan, trackPlus);
  } catch {
    // Следующее открытие «Сходок» повторит сверку.
  }
}

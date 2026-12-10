import type { AnalyticsChatDonateKind, AnalyticsChatDonateVariant } from '../analytics/contract';

export type ChatDonateVariant = AnalyticsChatDonateVariant;
export type ChatDonateKind = AnalyticsChatDonateKind;

export const DIRECT_CHAT_DONATE_MIN_MESSAGES = 6;
export const MEETUP_CHAT_DONATE_MIN_MESSAGES = 3;

const STORAGE_KEY = 'gulyai_chat_donate_v1';

// «Позже» прячет записку на 24 часа; после подтверждённого доната пауза 7 дней (до 4 раз в месяц)
const LATER_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const DONE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredState {
  until?: number;
}

const readState = (): StoredState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredState;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeState = (next: StoredState) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // В приватном режиме хранилище может быть недоступно
  }
};

/**
 * По итогам A/B теста (1-10 декабря) победил вариант inline_sheet (конверт в ленте + шторка):
 * показываем его 100% пользователей.
 */
export function getChatDonateVariant(_userId?: number): ChatDonateVariant {
  return 'inline_sheet';
}

export function isChatDonateSnoozed(now = Date.now()): boolean {
  const { until } = readState();
  return typeof until === 'number' && now < until;
}

export function snoozeChatDonateLater(now = Date.now()): void {
  writeState({ until: now + LATER_COOLDOWN_MS });
}

export function snoozeChatDonateDone(now = Date.now()): void {
  writeState({ until: now + DONE_COOLDOWN_MS });
}

export function canShowChatDonate(
  kind: ChatDonateKind,
  messages: Array<{ mine?: boolean; senderId: number }>,
  disabled: boolean
): boolean {
  if (disabled) return false;
  if (isChatDonateSnoozed()) return false;

  if (kind === 'direct') {
    if (messages.length < DIRECT_CHAT_DONATE_MIN_MESSAGES) return false;
    const hasMine = messages.some((m) => m.mine);
    const hasTheirs = messages.some((m) => !m.mine);
    return hasMine && hasTheirs;
  }

  if (messages.length < MEETUP_CHAT_DONATE_MIN_MESSAGES) return false;
  const uniqueSenders = new Set(messages.map((m) => m.senderId));
  return uniqueSenders.size >= 2;
}

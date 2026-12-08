import type { AnalyticsChatDonateKind, AnalyticsChatDonateVariant } from '../analytics/contract';

export type ChatDonateVariant = AnalyticsChatDonateVariant;
export type ChatDonateKind = AnalyticsChatDonateKind;

export const DIRECT_CHAT_DONATE_MIN_MESSAGES = 6;
export const MEETUP_CHAT_DONATE_MIN_MESSAGES = 3;

const STORAGE_KEY = 'gulyai_chat_donate_v1';
const FALLBACK_VARIANT_KEY = 'gulyai_chat_donate_variant_v1';

// «Позже» прячет записку на неделю; после подтверждённого доната пауза 7 дней (до 4 раз в месяц)
const LATER_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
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
 * Стабильное деление 50/50 для A/B теста:
 * чётный userId -> inline_sheet (вариант 1: конверт в ленте + шторка),
 * нечётный userId -> docked_sheet (вариант 3: конверт над полем ввода + шторка).
 */
export function getChatDonateVariant(userId?: number): ChatDonateVariant {
  if (typeof userId === 'number' && Number.isFinite(userId) && userId > 0) {
    return Math.abs(Math.trunc(userId)) % 2 === 0 ? 'inline_sheet' : 'docked_sheet';
  }
  try {
    const saved = localStorage.getItem(FALLBACK_VARIANT_KEY);
    if (saved === 'inline_sheet' || saved === 'docked_sheet') return saved;
    const picked: ChatDonateVariant = Math.random() < 0.5 ? 'inline_sheet' : 'docked_sheet';
    localStorage.setItem(FALLBACK_VARIANT_KEY, picked);
    return picked;
  } catch {
    return 'inline_sheet';
  }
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

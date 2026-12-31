export type LetterProgress = { step: number; changed: boolean; threads: boolean };

// Coalesce screen changes. Never send text, draft numbers, or launch links.
// The server merges with max/true, so late keepalive requests cannot undo a later step.
export function letterProgress(
  saved: LetterProgress | undefined,
  send: (progress: LetterProgress) => Promise<void>,
) {
  if (!saved) return null;
  let state = { ...saved };
  let timer: number | undefined;
  let dirty = false;
  let revision = 0;
  function flush() {
    window.clearTimeout(timer);
    if (!dirty) return;
    dirty = false;
    const sent = revision;
    void send(state).catch(() => {
      // Retry only on another action or exit, never in a background loop.
      if (sent === revision) dirty = true;
    });
  }
  function mark(step: number, action?: 'threads' | 'changed') {
    if (step > state.step || (action && !state[action])) {
      state = { ...state, step: Math.max(step, state.step) };
      if (action) state[action] = true;
      revision++;
      dirty = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 8000);
    }
    if (action === 'threads') flush();
  }
  const visibility = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', visibility);
  return {
    mark,
    flush,
    dispose() {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', visibility);
      flush();
    },
  };
}

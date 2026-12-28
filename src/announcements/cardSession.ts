// One delivery belongs to the account and announcement, not the mounted map.
export class CardSession {
  private request?: Promise<boolean>;
  private started?: number;
  private left = 16000;

  get pendingOrClaimed() {
    return !!this.request && this.left > 0;
  }

  async claim(send: () => Promise<boolean>) {
    if (!this.left) return false;
    this.request ??= send().catch(() => {
      this.request = undefined;
      return false;
    });
    const allowed = await this.request;
    if (!allowed && this.request) this.finish();
    return allowed && this.left > 0;
  }

  start(now: number) {
    this.started = now;
    return this.left;
  }

  pause(now: number) {
    if (this.started === undefined || !this.left) return;
    this.left = Math.max(0, this.left - Math.max(0, now - this.started));
    this.started = undefined;
    // Don't flash the last few seconds after a substantial viewing.
    if (this.left < 5000) this.finish();
  }

  finish() {
    this.left = 0;
    this.started = undefined;
  }
}

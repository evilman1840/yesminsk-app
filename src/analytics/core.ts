import { AnalyticsElement, AnalyticsProperties, AnalyticsScreen, ClientAnalyticsEvent, ClientEventName, ELEMENTS, SCREENS } from './contract';
export type AnalyticsSender = (events: ClientAnalyticsEvent[], keepalive: boolean) => Promise<unknown>;
export const randomId = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
};
const SESSION_NAVIGATION = new Set<AnalyticsElement>([
  'nav_map', 'nav_people', 'nav_meetups', 'nav_games', 'nav_menu', 'nav_avatar',
]);
const DAY_MS = 24 * 60 * 60 * 1000;
const MINSK_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Counts only foreground time within 60 seconds of interaction. Injectable clock/transport for tests. */
export class ActivityTracker {
  enabled = false;
  private visible = true;
  private viewRecorded = false;
  private screen: AnalyticsScreen = 'map';
  private session: string;
  private sessionLastAction = 0;
  private view = 0;
  private lastTick = 0;
  private lastAction = 0;
  private active = 0;
  private queue: ClientAnalyticsEvent[] = [];
  private seen = new Set<string>();
  private navigationSeen = new Map<string, string>();
  private sending = false;
  private failures = 0;
  constructor(private send: AnalyticsSender, private now: () => number = Date.now, private uuid: () => string = randomId) { this.session = uuid(); }
  configure(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled; this.queue = []; this.active = 0; this.failures = 0;
    this.navigationSeen.clear();
    this.lastTick = this.lastAction = this.sessionLastAction = this.now();
    if (enabled) { this.view++; this.seen.clear(); this.viewRecorded=false; this.recordView(); }
  }
  setScreen(screen: AnalyticsScreen): void {
    if (!SCREENS.includes(screen) || this.screen === screen) return;
    this.tick(); this.commitTime(); this.screen = screen; this.view++; this.seen.clear(); this.viewRecorded=false;
    this.lastTick = this.lastAction = this.now();
    if (this.enabled) this.recordView();
  }
  interaction(): void {
    const now = this.now(); this.tick();
    if (now-this.sessionLastAction > 30*60*1000) {
      this.commitTime(); this.session = this.uuid(); this.view++; this.seen.clear(); this.viewRecorded=false;
      this.navigationSeen.clear();
      if (this.enabled) this.recordView();
    }
    this.lastAction = this.sessionLastAction = now;
  }
  setVisible(visible: boolean): void {
    this.tick(); if (!visible) this.commitTime();
    this.visible = visible; this.lastTick = this.now();
    if (visible) { this.interaction(); this.recordView(); }
  }
  private recordView(): void { if(this.enabled && this.visible && !this.viewRecorded){this.viewRecorded=true;this.record('gulyai_screen_viewed');} }
  tick(): void {
    const now = this.now();
    if (this.enabled && this.visible) this.active += Math.max(0,Math.min(now,this.lastAction+60000)-this.lastTick);
    this.lastTick = now;
  }
  private commitTime(): void {
    if (this.active >= 1000) this.record('gulyai_screen_active',{active_ms:Math.min(120000,Math.floor(this.active))});
    this.active = 0;
  }
  record(event: ClientEventName, properties: AnalyticsProperties = {}): boolean {
    if (!this.enabled || !this.visible || this.queue.length >= 200) return false;
    this.queue.push({ id:this.uuid(),event,session_id:this.session,at:this.now(),properties:{screen:this.screen,...properties,navigation_layout:'drawer_v1'} });
    return true;
  }
  impression(element: AnalyticsElement, hasBadge?: boolean): void {
    if (!this.enabled || !this.visible || !ELEMENTS.includes(element)) return;
    if (SESSION_NAVIGATION.has(element)) {
      // Preserve daily reach in both UTC and Minsk, separately for each badge state.
      const now = this.now();
      const days = [Math.floor(now / DAY_MS), Math.floor((now + MINSK_OFFSET_MS) / DAY_MS)].join(':');
      const key = [element, hasBadge].join(':');
      if (this.navigationSeen.get(key) === days) return;
      if (this.record('gulyai_element_seen', {element, has_badge: hasBadge})) this.navigationSeen.set(key, days);
      return;
    }
    const key = [this.view, element, hasBadge].join(':');
    if (this.seen.has(key)) return;
    if (this.record('gulyai_element_seen', {element, has_badge: hasBadge})) this.seen.add(key);
  }
  click(element: AnalyticsElement, hasBadge?: boolean, meetupId?: string): void {
    if (!ELEMENTS.includes(element)) return;
    this.interaction();
    this.impression(element, hasBadge);
    this.record('gulyai_element_clicked', {
      element,
      has_badge: hasBadge,
      ...(element === 'meetup_join' && meetupId ? { meetup_id: meetupId } : {}),
    });
  }
  async flush(keepalive=false): Promise<void> {
    this.tick(); this.commitTime();
    if (!this.enabled || this.sending || !this.queue.length) return;
    this.sending=true; const batch=this.queue.splice(0,40);
    try { await this.send(batch,keepalive); this.failures=0; }
    catch { if(this.enabled && ++this.failures<=3) this.queue=[...batch,...this.queue].slice(0,200); }
    finally { this.sending=false; }
  }
}

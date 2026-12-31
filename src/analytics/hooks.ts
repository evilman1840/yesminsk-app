import { useEffect, useRef } from 'react';
import { AnalyticsProperties, ClientEventName } from './contract';
import { track, whenAnalyticsEnabled } from './runtime';
/** instanceKey is only a React dependency: it is never sent to analytics. */
export function useAnalyticsView(event: ClientEventName | null,instanceKey?: string | number, properties: Pick<AnalyticsProperties, 'screen' | 'entry_point' | 'meetup_id' | 'donation_source'> = {}): void {
 const seen=useRef<string>();const key=event+':'+String(instanceKey??'');
 useEffect(() => {
   if (!event) { seen.current = undefined; return; }
   return whenAnalyticsEnabled(() => {
     if (seen.current !== key && track(event, properties)) seen.current = key;
   });
 }, [key, properties.screen, properties.entry_point, properties.meetup_id, properties.donation_source]);
}

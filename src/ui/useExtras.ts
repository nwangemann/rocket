import { useSyncExternalStore } from 'react';
import { readExtras, subscribeExtras, type Extra } from './extras.ts';

/** The optional panels switched on; every reader follows the footer's switches. */
export function useExtras(): readonly Extra[] {
  return useSyncExternalStore(subscribeExtras, readExtras);
}

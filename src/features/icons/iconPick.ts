import { router } from 'expo-router';

import type { IconKind } from './iconCatalog';

export interface IconRequest {
  /** What the icon is for. */
  kind: IconKind;
  /** The icon it has now, '' for none. */
  value: string;
  /** The ring round the chosen icon. */
  color: string;
  /** Gets the chosen icon, or '' when it's taken away (only plans can go without one). */
  onPick: (icon: string) => void;
}

/** Hands the icon page its current value and where to send the choice. */
let request: IconRequest | null = null;

export function openIconPicker(r: IconRequest) {
  request = r;
  router.push('/icons');
}

export function iconRequest() {
  return request;
}

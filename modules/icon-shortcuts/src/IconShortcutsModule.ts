import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export interface IconShortcut {
  id: string;
  title: string;
  /** A smaller second line. */
  subtitle?: string;
  /** An SF Symbol, e.g. "timer". */
  symbol: string;
  /** The page of the app it opens, e.g. "doit:///note?quick=1". */
  link: string;
}

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<{ set(shortcuts: IconShortcut[]): Promise<void> }>('IconShortcuts') : null;

/**
 * What the phone offers when you hold the app's icon; an empty list takes them
 * away. Does nothing off iOS, or on an app build made before this native part existed.
 */
export function setIconShortcuts(shortcuts: IconShortcut[]): Promise<void> {
  return native ? native.set(shortcuts) : Promise.resolve();
}

import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<{ dismiss(): Promise<boolean> }>('ColorPickerDismiss') : null;

/**
 * Close iOS's colour picker if it's open (for a tap anywhere else in the app).
 * Resolves true if one was open. Does nothing off iOS, or on an app build made
 * before this native part existed.
 */
export function dismissColorPicker(): Promise<boolean> {
  return native ? native.dismiss().catch(() => false) : Promise.resolve(false);
}

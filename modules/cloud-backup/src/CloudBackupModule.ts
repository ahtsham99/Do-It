import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export interface CloudFile {
  /** Path inside the iCloud folder, e.g. "Do It backup k3x9qa.json". */
  name: string;
  /** Last change, in ms since 1970 (0 if iCloud didn't say). */
  modifiedAt: number;
  size: number;
}

interface CloudBackupNative {
  isAvailable(): Promise<boolean>;
  write(name: string, text: string): Promise<void>;
  read(name: string, timeoutSeconds: number): Promise<string | null>;
  remove(name: string): Promise<void>;
  list(timeoutSeconds: number): Promise<CloudFile[]>;
}

/**
 * The iCloud Drive part of Do It (iOS only). Null on Android, the web, and app
 * builds made before this native part existed, so callers just skip iCloud.
 */
export const cloudNative = Platform.OS === 'ios' ? requireOptionalNativeModule<CloudBackupNative>('CloudBackup') : null;

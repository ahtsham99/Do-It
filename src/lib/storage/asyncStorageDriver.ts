import { memory } from '@/demo/data'; // TEST BUILD ONLY

import type { StorageDriver } from './types';

/** Device-local persistence (localStorage on web, native storage on iOS/Android). */
export const asyncStorageDriver: StorageDriver = memory; // TEST BUILD ONLY

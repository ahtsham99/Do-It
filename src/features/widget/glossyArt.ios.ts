import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';

import { glossyArt, isGlossy, plainIcon } from '@/lib/glossyIcons';

import type { WidgetArt } from './widgetIcon';

/*
 * Premium's glossy icons on the Today, Habits and Countdown widgets. Widgets
 * can't read the app's own pictures, so the ones in use are copied into the
 * folder they share.
 */

/** Bump when the pictures change, so old copies aren't reused. */
const VERSION = 1;

/** The picture file for each glossy icon in the list. One that can't be copied is left out: the widget then shows its emoji. */
export async function glossyArtFiles(icons: string[]): Promise<WidgetArt> {
  const out: WidgetArt = {};
  const wanted = [...new Set(icons.filter(isGlossy))];
  if (!wanted.length || !widgetsDirectory) return out;
  try {
    const base = widgetsDirectory.endsWith('/') ? widgetsDirectory : `${widgetsDirectory}/`;
    const dir = new Directory(`${base}glossy-v${VERSION}/`);
    if (!dir.exists) dir.create({ intermediates: true });
    for (const icon of wanted) {
      const file = await copy(icon, dir);
      if (file) out[icon] = file;
    }
  } catch (e) {
    console.warn('[widget] icons', e);
  }
  return out;
}

async function copy(icon: string, dir: Directory): Promise<string> {
  const art = glossyArt(icon);
  if (!art) return '';
  // Named by the emoji's code ("1f382.webp"), which is safe in a file address.
  const name = Array.from(plainIcon(icon), (ch) => ch.codePointAt(0)!.toString(16)).join('-');
  const target = new File(dir, `${name}.webp`);
  if (!target.exists) {
    const asset = Asset.fromModule(art as number);
    if (!asset.localUri) await asset.downloadAsync();
    if (!asset.localUri) return '';
    await new File(asset.localUri).copy(target);
  }
  return target.uri;
}

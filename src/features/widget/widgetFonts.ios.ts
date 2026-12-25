import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';

/*
 * The "Modern" font (Inter) for the widgets and the Lock Screen card. They run
 * in the widget extension, which can't read the app's bundled fonts, so the
 * files are copied once into the shared folder ("…/ExpoWidgets/fonts/").
 * The extension does NOT register them: registering fonts in the widget
 * extension (CTFontManager) left every widget blank on TestFlight builds 17-18,
 * so widgets use the phone's font. Only turn it back on after a device test.
 */

const FONTS = {
  'Inter-Regular.ttf': Inter_400Regular,
  'Inter-Medium.ttf': Inter_500Medium,
  'Inter-SemiBold.ttf': Inter_600SemiBold,
  'Inter-Bold.ttf': Inter_700Bold,
} as const;

let ready: Promise<boolean> | null = null;

/** Copy the font files once per install. Resolves true when they're in place. */
export function ensureWidgetFonts(): Promise<boolean> {
  if (!ready) {
    ready = copyFonts().catch((e) => {
      console.warn('[widget] fonts', e);
      ready = null;
      return false;
    });
  }
  return ready;
}

async function copyFonts(): Promise<boolean> {
  if (!widgetsDirectory) return false;
  const base = widgetsDirectory.endsWith('/') ? widgetsDirectory : `${widgetsDirectory}/`;
  const dir = new Directory(`${base}fonts/`);
  if (!dir.exists) dir.create({ intermediates: true });
  for (const [name, mod] of Object.entries(FONTS)) {
    const target = new File(dir, name);
    if (target.exists) continue;
    const asset = Asset.fromModule(mod);
    if (!asset.localUri) await asset.downloadAsync();
    if (!asset.localUri) return false;
    await new File(asset.localUri).copy(target);
  }
  return true;
}

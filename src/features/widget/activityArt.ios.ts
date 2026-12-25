import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';

/*
 * The Today card's time-of-day pictures. The card runs in the widget
 * extension, which can't read the app's bundled assets, so they're copied once
 * into the folder the app and the extension share.
 */

/** Bump when the pictures change, so old copies aren't reused. */
const VERSION = 2;

const ART = {
  'morning-sky': require('../../../assets/images/activity/morning-sky.png'),
  'morning-body': require('../../../assets/images/activity/morning-body.png'),
  'morning-hills': require('../../../assets/images/activity/morning-hills.png'),
  'afternoon-sky': require('../../../assets/images/activity/afternoon-sky.png'),
  'afternoon-body': require('../../../assets/images/activity/afternoon-body.png'),
  'afternoon-hills': require('../../../assets/images/activity/afternoon-hills.png'),
  'evening-sky': require('../../../assets/images/activity/evening-sky.png'),
  'evening-body': require('../../../assets/images/activity/evening-body.png'),
  'evening-hills': require('../../../assets/images/activity/evening-hills.png'),
  'night-sky': require('../../../assets/images/activity/night-sky.png'),
  'night-body': require('../../../assets/images/activity/night-body.png'),
  'night-hills': require('../../../assets/images/activity/night-hills.png'),
} as const;

let ready: Promise<string> | null = null;

/**
 * The shared folder's URL plus a file prefix ("…/ExpoWidgets/activity-v1/"),
 * which the card adds "morning-sky.png" etc. to. '' if the pictures couldn't
 * be copied; the card is then drawn plain, as before.
 */
export function activityArtDir(): Promise<string> {
  if (!ready) {
    ready = copyArt().catch((e) => {
      console.warn('[live activity] art', e);
      ready = null;
      return '';
    });
  }
  return ready;
}

async function copyArt(): Promise<string> {
  if (!widgetsDirectory) return '';
  const base = widgetsDirectory.endsWith('/') ? widgetsDirectory : `${widgetsDirectory}/`;
  const dir = new Directory(`${base}activity-v${VERSION}/`);
  if (!dir.exists) dir.create({ intermediates: true });
  for (const [name, mod] of Object.entries(ART)) {
    const target = new File(dir, `${name}.png`);
    if (target.exists) continue;
    const asset = Asset.fromModule(mod);
    if (!asset.localUri) await asset.downloadAsync();
    if (!asset.localUri) return '';
    await new File(asset.localUri).copy(target);
  }
  return dir.uri.endsWith('/') ? dir.uri : `${dir.uri}/`;
}

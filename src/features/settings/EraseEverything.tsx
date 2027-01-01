import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { ListRow, Press, SlideToConfirm, Text, showDialog, showToast } from '@/components/ui';
import { ScreenScroll } from '@/components/ui/Screen';
import { eraseEverything } from '@/features/data/erase';
import { saveBackup } from '@/lib/backup';
import { cloudSupported } from '@/lib/cloudBackup';
import { t } from '@/lib/i18n';
import { space } from '@/theme';

/**
 * The last row in Settings. Erasing is the one thing that can't be brought back, so it takes two separate steps: a
 * message to answer, then a slide all the way across.
 */
export function EraseEverything() {
  const [armed, setArmed] = useState(false);
  // The slider opens at the very end of the page, half below the screen, so the page moves up to show all of it.
  const box = useRef<ComponentRef<typeof View>>(null);
  const page = useContext(ScreenScroll);
  useEffect(() => {
    if (armed) page?.reveal(box.current);
  }, [armed, page]);

  const ask = () =>
    showDialog({
      title: t('Erase everything?'),
      message: t('All reminders, habits, countdowns, focus history and streaks will be deleted. This can’t be undone.'),
      actions: [
        { label: t('Back up first'), onPress: () => saveBackup().catch(() => showToast(t('Couldn’t save the backup'), 'alert-circle-outline')) },
        { label: t('Erase all data'), destructive: true, onPress: () => setArmed(true) },
      ],
    });
  const erase = async () => {
    if (await eraseEverything()) return;
    setArmed(false);
    showToast(t('Couldn’t erase everything. Try again.'), 'alert-circle-outline');
  };

  return (
    <>
      {/* With the message answered, this is only the slider's heading: tapping it mustn't ask the same again. */}
      <ListRow icon="trash-outline" label={t('Erase everything')} danger={!armed} last onPress={armed ? undefined : ask} />
      {armed && (
        <View ref={box} style={styles.box}>
          <Text variant="small" tone="muted">
            {/* Erasing leaves the iCloud copy alone (see resetAll), so it mustn't promise that every copy goes. */}
            {cloudSupported
              ? t('Everything on this iPhone will be erased for good. Any iCloud backup stays: to remove it too, delete the Do It folder in iCloud Drive (Files app).')
              : t('Your data and its automatic copies will be gone for good.')}
          </Text>
          <SlideToConfirm label={t('Slide to erase everything')} onConfirm={erase} />
          <Press onPress={() => setArmed(false)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center' }}>
            <Text variant="bodyStrong" tone="muted">
              {t('Cancel')}
            </Text>
          </Press>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.md, gap: space.md },
});

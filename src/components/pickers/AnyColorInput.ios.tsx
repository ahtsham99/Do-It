import { ColorPicker, Host } from '@expo/ui/swift-ui';
import { font, foregroundStyle, padding } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import { Icon } from '@/components/ui';
import { radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/** '#RRGGBB' from whatever the system picker reports ('#RRGGBBAA', lower case…). */
function toHex(v: string) {
  const m = /^#?([0-9a-f]{6})/i.exec(v ?? '');
  return m ? `#${m[1].toUpperCase()}` : null;
}

/**
 * iPhone: iOS's own colour picker (grid, spectrum and sliders), the same one
 * the web app opens. Tap the colour circle on the right.
 */
export function AnyColorInput({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const { c, dark } = useTheme();
  return (
    // Touches on the row itself (opening the picker) don't count as "tap elsewhere to close".
    <View onTouchStart={(e) => e.stopPropagation()} style={{ flexDirection: 'row', alignItems: 'center', height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingStart: space.lg }}>
      <Icon name="color-palette-outline" size={18} color={c.text} />
      {/*
        ignoreSafeArea: the SwiftUI host otherwise picks up the screen's safe-area insets
        (home indicator, keyboard) while inside a scrolling sheet and shifts the label and
        swatch up out of the row. alignSelf stretch keeps it inside the 1pt border.
      */}
      <Host style={{ flex: 1, alignSelf: 'stretch' }} colorScheme={dark ? 'dark' : 'light'} alignment="center" ignoreSafeArea="all">
        <ColorPicker
          label={t('Pick any colour…')}
          selection={/^#[0-9a-f]{6}$/i.test(value) ? value : null}
          supportsOpacity={false}
          onSelectionChange={(v) => {
            const hex = toHex(v);
            if (hex) onChange(hex);
          }}
          modifiers={[font({ size: 16, weight: 'semibold' }), foregroundStyle(c.text), padding({ leading: 8, trailing: 14 })]}
        />
      </Host>
    </View>
  );
}
export const hasSystemColorPicker = true;

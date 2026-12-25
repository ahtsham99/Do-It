import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Text } from 'react-native';

import { glossyArt, plainIcon } from '@/lib/glossyIcons';
import { useTheme } from '@/theme';

/** The room a glyph of this size can take: the glossy pictures are the widest. */
export const glyphBox = (size: number) => Math.round(size * 1.45);

/**
 * Renders a user-chosen icon: an emoji, an Ionicons name (line icons, and
 * older data), or one of Premium's glossy 3D pictures. `color` is for line
 * icons only; the others keep their own colours.
 */
export function Glyph({ value, size = 24, color }: { value: string; size?: number; color?: string }) {
  const { c } = useTheme();
  if (/^[a-z0-9-]+$/.test(value)) {
    return <Ionicons name={value as never} size={size} color={color ?? c.text} />;
  }
  const art = glossyArt(value);
  if (art) {
    // Bigger than an emoji of the same size: the detail is what makes them nice.
    const side = glyphBox(size);
    return <Image source={art} style={{ width: side, height: side }} resizeMode="contain" fadeDuration={0} accessibilityIgnoresInvertColors />;
  }
  return (
    <Text allowFontScaling={false} style={{ fontSize: size, lineHeight: size * 1.25, textAlign: 'center' }}>
      {plainIcon(value)}
    </Text>
  );
}

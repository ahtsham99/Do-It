import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Text } from 'react-native';

import { glossyArt, plainIcon } from '@/lib/glossyIcons';

/**
 * Renders a user-chosen icon: an emoji, an Ionicons name (line icons, and
 * older data), or one of Premium's glossy 3D pictures.
 */
export function Glyph({ value, size = 24, color = '#fff' }: { value: string; size?: number; color?: string }) {
  if (/^[a-z0-9-]+$/.test(value)) {
    return <Ionicons name={value as never} size={size} color={color} />;
  }
  const art = glossyArt(value);
  if (art) {
    // Bigger than an emoji of the same size: the detail is what makes them nice.
    const side = Math.round(size * 1.45);
    return <Image source={art} style={{ width: side, height: side }} resizeMode="contain" fadeDuration={0} accessibilityIgnoresInvertColors />;
  }
  return (
    <Text allowFontScaling={false} style={{ fontSize: size, lineHeight: size * 1.25, textAlign: 'center' }}>
      {plainIcon(value)}
    </Text>
  );
}

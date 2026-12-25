import type { ReactNode } from 'react';
import { Text as RNText, StyleSheet, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { textStart } from '@/lib/i18n';
import { LOGO, SERIF, font, useTheme, type ResolvedFonts } from '@/theme';

type Variant = keyof typeof font;
type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'danger' | 'success' | 'inverse';

/** Swap font tokens for the user's chosen fonts (also used for text inputs). */
export function resolveFont(styleProp: StyleProp<TextStyle>, fonts: ResolvedFonts): TextStyle {
  const style: TextStyle = StyleSheet.flatten(styleProp) ?? {};
  const weight = Number(style.fontWeight ?? 400) || 400;
  let family: string | undefined;
  if (style.fontFamily === SERIF) family = fonts.display;
  else if (style.fontFamily === LOGO) family = fonts.logo;
  else if (style.fontFamily) return style; // an explicit family wins
  else family = fonts.text(weight);

  if (family) {
    // Each face already has its weight built in; asking for bold again would fake-bold it.
    return { ...style, fontFamily: family, fontWeight: 'normal' };
  }
  // System font: headings that wanted a display serif get a bolder system weight instead.
  const isToken = style.fontFamily === SERIF || style.fontFamily === LOGO;
  return { ...style, fontFamily: undefined, fontWeight: isToken ? '600' : style.fontWeight };
}

/** Arabic, Urdu and Hindi letters reach further up and down than Latin ones. */
const TALL_LETTERS = /[\u0600-\u06FF\u0750-\u077F\u0900-\u097F]/;

/** Big titles have tight lines, which would cut the tips off those letters: they get a taller line. */
function roomForTips(style: TextStyle, children: ReactNode): TextStyle {
  const { fontSize = 0, lineHeight = 0 } = style;
  if (fontSize < 26 || !lineHeight || typeof children !== 'string' || !TALL_LETTERS.test(children)) return style;
  return { ...style, lineHeight: Math.max(lineHeight, Math.round(fontSize * 1.45)) };
}

export function Text({
  variant = 'body',
  tone = 'default',
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; tone?: Tone; color?: string }) {
  const { c, fonts } = useTheme();
  const toneColor = {
    default: c.text,
    muted: c.textMuted,
    faint: c.textFaint,
    accent: c.accentInk,
    danger: c.danger,
    success: c.accentInk,
    inverse: c.accentText,
  }[tone];
  const flat = StyleSheet.flatten([font[variant], textStart(), { color: color ?? toneColor }, style]) as TextStyle;
  return <RNText {...rest} style={resolveFont(roomForTips(flat, rest.children), fonts)} />;
}

import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';

/**
 * First-launch screens have their own look, whatever fonts are picked later:
 * Bricolage Grotesque for big headlines, DM Sans for everything else.
 */
const FACES = {
  BricolageGrotesque_800ExtraBold,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
};

/** True once the faces are ready (or failed: the system font is used then). */
export function useOnboardingFonts() {
  const [loaded, error] = useFonts(FACES);
  return loaded || !!error;
}

const face = (family: keyof typeof FACES): TextStyle => ({ fontFamily: family, fontWeight: 'normal' });

export const OB_FONTS = {
  display: face('BricolageGrotesque_800ExtraBold'),
  text: face('DMSans_400Regular'),
  textMedium: face('DMSans_500Medium'),
  textBold: face('DMSans_700Bold'),
};

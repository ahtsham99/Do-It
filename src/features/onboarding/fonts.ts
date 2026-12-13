import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';

/**
 * First-launch screens use the app's standard Modern font (Inter) before any
 * settings exist: extra bold for big headlines, regular weights for the rest.
 */
const FACES = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
  Inter_800ExtraBold,
};

/** True once the faces are ready (or failed: the system font is used then). */
export function useOnboardingFonts() {
  const [loaded, error] = useFonts(FACES);
  return loaded || !!error;
}

const face = (family: keyof typeof FACES): TextStyle => ({ fontFamily: family, fontWeight: 'normal' });

export const OB_FONTS = {
  display: face('Inter_800ExtraBold'),
  text: face('Inter_400Regular'),
  textMedium: face('Inter_500Medium'),
  textBold: face('Inter_700Bold'),
};

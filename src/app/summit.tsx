import { router } from 'expo-router';
import { useEffect } from 'react';
import { Image, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Press, Text, tap } from '@/components/ui';
import { OB_FONTS, useOnboardingFonts } from '@/features/onboarding/fonts';
import { t } from '@/lib/i18n';
import { markSummitShown } from '@/store/actions/stats';

const NAVY = '#0E183A';
const GOLD = '#D9A441';
const K2 = require('../../assets/images/summit-k2.jpg');
/** summit-k2.jpg is 1080 × 2000. */
const K2_ASPECT = 2000 / 1080;

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Day 365: the streak reaches the summit. Shown once, full screen, the first
 * time a streak reaches a year (see SummitWatcher). K2 is the mountain from the
 * welcome screens.
 */
export default function SummitScreen() {
  useOnboardingFonts();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const imgH = width * K2_ASPECT;
  // The peak sits below the title, on the picture's own navy sky.
  const imgTop = insets.top + 44;

  // A slow settle as the mountain comes in.
  const rise = useSharedValue(0);
  const mountain = useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ scale: 1.06 - 0.06 * rise.value }] }));

  useEffect(() => {
    markSummitShown();
    tap('success');
    rise.set(withTiming(1, { duration: 1600, easing: Easing.out(Easing.cubic) }));
  }, [rise]);

  const share = () => {
    Share.share({ message: t('365 days in a row. I reached the summit with Do It.') }).catch(() => {});
  };

  return (
    <View style={styles.root}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: imgTop, width, height: imgH }, mountain]}>
        <Image source={K2} style={{ width, height: imgH }} resizeMode="cover" accessibilityIgnoresInvertColors />
        {/* Blend the picture's top edge into the navy above it. */}
        <Fade height={70} from={NAVY} style={{ top: 0 }} />
      </Animated.View>
      {/* Navy rising from the bottom, under the words and buttons. */}
      <Fade height={Math.min(520, height * 0.6)} from={NAVY} up style={{ bottom: 0 }} />

      <Animated.View entering={FadeIn.duration(500).delay(300)} style={{ position: 'absolute', top: insets.top + 8, left: 24, right: 24, gap: 6 }}>
        <View style={styles.pill}>
          <Text style={[OB_FONTS.textBold, styles.pillText]}>{t('Milestone earned')}</Text>
        </View>
        <Text style={[OB_FONTS.display, styles.day]} accessibilityRole="header">
          {t('Day {n}', { n: 365 })}
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(600).delay(900)} style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={[OB_FONTS.display, styles.title]}>{t('A year without stopping.')}</Text>
        <Text style={[OB_FONTS.text, styles.body]}>{t('365 days in a row of keeping your word to yourself. You reached the summit.')}</Text>
        <Press onPress={close} style={styles.btn} accessibilityRole="button">
          <Text style={[OB_FONTS.textBold, styles.btnText]}>{t('Keep climbing')}</Text>
        </Press>
        <Press onPress={share} style={styles.btn2} accessibilityRole="button">
          <Text style={[OB_FONTS.textBold, styles.btn2Text]}>{t('Share this moment')}</Text>
        </Press>
      </Animated.View>
    </View>
  );
}

/** A navy fade: solid at one edge, clear at the other. `up`: solid at the bottom. */
function Fade({ height, from, up, style }: { height: number; from: string; up?: boolean; style: object }) {
  const id = up ? 'fadeUp' : 'fadeDown';
  return (
    <Svg pointerEvents="none" width="100%" height={height} style={[{ position: 'absolute', left: 0, right: 0 }, style]}>
      <Defs>
        <LinearGradient id={id} x1="0" y1={up ? '1' : '0'} x2="0" y2={up ? '0' : '1'}>
          <Stop offset="0" stopColor={from} stopOpacity="1" />
          <Stop offset={up ? '0.55' : '0.2'} stopColor={from} stopOpacity={up ? '0.92' : '0.75'} />
          <Stop offset="1" stopColor={from} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NAVY, overflow: 'hidden' },
  pill: { alignSelf: 'flex-start', backgroundColor: GOLD, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 5 },
  pillText: { color: NAVY, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase' },
  day: { color: '#fff', fontSize: 68, lineHeight: 76, letterSpacing: -2 },
  bottom: { position: 'absolute', left: 24, right: 24, bottom: 0 },
  title: { color: '#fff', fontSize: 42, lineHeight: 44, letterSpacing: -1, marginBottom: 12 },
  body: { color: '#D9DEEA', fontSize: 17, lineHeight: 24, marginBottom: 22 },
  btn: { backgroundColor: '#fff', borderRadius: 99, paddingVertical: 17, alignItems: 'center' },
  btnText: { color: NAVY, fontSize: 18 },
  btn2: { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  btn2Text: { color: '#fff', fontSize: 16 },
});

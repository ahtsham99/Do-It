import { Image } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';

/**
 * A milestone's picture: an emoji, or one of the few drawn ones (named `art:…`
 * in milestones.ts) that fill the whole tile.
 */
export function MilestoneIcon({ icon, size, radius, dim }: { icon: string; size: number; radius: number; dim: boolean }) {
  if (icon === 'art:summit')
    return <Image source={require('../../../assets/images/milestone-summit.jpg')} style={{ position: 'absolute', width: size, height: size, borderRadius: radius, opacity: dim ? 0.3 : 1 }} accessibilityIgnoresInvertColors />;
  if (icon === 'art:shooting-star') return <ShootingStar size={size} radius={radius} dim={dim} />;
  return <Text style={{ fontSize: 26, opacity: dim ? 0.35 : 1 }}>{icon}</Text>;
}

/** "Showed up 200 days": a bright star with a glowing trail across a deep night sky. */
function ShootingStar({ size, radius, dim }: { size: number; radius: number; dim: boolean }) {
  const r = (radius / size) * 60;
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60" style={{ position: 'absolute', opacity: dim ? 0.3 : 1 }}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#0E1838" />
          <Stop offset="1" stopColor="#24346B" />
        </LinearGradient>
        <LinearGradient id="trail" x1="8" y1="48" x2="40" y2="20" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FFD58A" stopOpacity="0" />
          <Stop offset="0.6" stopColor="#FFD58A" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#FFF4DA" stopOpacity="1" />
        </LinearGradient>
        <RadialGradient id="glow" cx="41" cy="19" r="14" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FFE3A3" stopOpacity="0.9" />
          <Stop offset="0.35" stopColor="#FFC96B" stopOpacity="0.35" />
          <Stop offset="1" stopColor="#FFC96B" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="60" height="60" rx={r} fill="url(#sky)" />
      {/* Far stars */}
      <Circle cx="12" cy="13" r="0.9" fill="#fff" opacity={0.7} />
      <Circle cx="22" cy="8" r="0.6" fill="#fff" opacity={0.5} />
      <Circle cx="50" cy="42" r="0.8" fill="#fff" opacity={0.6} />
      <Circle cx="17" cy="30" r="0.5" fill="#fff" opacity={0.45} />
      <Circle cx="44" cy="52" r="0.6" fill="#fff" opacity={0.5} />
      <Circle cx="53" cy="10" r="0.5" fill="#fff" opacity={0.5} />
      {/* The trail: a tapered streak, wide at the star, fading to nothing. */}
      <Path d="M6 52 L39.4 17.6 L42.6 20.6 Z" fill="url(#trail)" />
      <Path d="M14 48 L40.2 18.6 L41.6 19.8 Z" fill="#FFF8E8" opacity={0.6} />
      <Circle cx="41" cy="19" r="14" fill="url(#glow)" />
      {/* Four-point star */}
      <Path d="M41 11.5 Q42 18 48.5 19 Q42 20 41 26.5 Q40 20 33.5 19 Q40 18 41 11.5 Z" fill="#FFFDF6" />
      <Circle cx="41" cy="19" r="2.2" fill="#FFFFFF" />
    </Svg>
  );
}

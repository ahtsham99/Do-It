import { Image, View } from 'react-native';

import { Text } from '@/components/ui';
import { useSettings } from '@/store/hooks';
import { SERIF, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

export const isPhoto = (a: string) => a.startsWith('data:') || a.startsWith('file:') || a.startsWith('http') || a.startsWith('blob:');

/** Emojis you can pick as a profile picture (Profile and first-time setup). */
export const AVATAR_EMOJIS = ['🦊', '🐼', '🐨', '🦁', '🐯', '🐸', '🐧', '🦉', '🐙', '🦋', '🌻', '🌙', '⭐', '🔥', '🌊', '🍀', '🎧', '📚', '☕', '🚀', '🎨', '⚽', '🧠', '😊'];

/** Your profile picture: photo, emoji or initials. */
export function Avatar({ size, ring, small }: { size: number; ring?: boolean; small?: boolean }) {
  const { avatar, name } = useSettings();
  return <AvatarView avatar={avatar} name={name} size={size} ring={ring} small={small} />;
}

/** Draws a given picture (for screens that haven't saved it yet, like setup). */
export function AvatarView({ avatar, name, size, ring, small, bg }: { avatar: string; name: string; size: number; ring?: boolean; small?: boolean; bg?: string }) {
  const { c } = useTheme();
  const initials = (name.trim() || 'Me').slice(0, 2).toUpperCase();
  const inner = ring ? size - 8 : size;
  const body = (
    <View
      style={{
        width: inner,
        height: inner,
        borderRadius: inner / 2,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg ?? c.surfaceAlt,
        borderWidth: ring || bg ? 0 : 1,
        borderColor: c.border,
      }}>
      {isPhoto(avatar) ? (
        <Image source={{ uri: avatar }} style={{ width: inner, height: inner }} resizeMode="cover" accessibilityLabel={t('Profile picture')} />
      ) : avatar ? (
        <Text style={{ fontSize: inner * 0.5, lineHeight: inner * 0.62 }}>{avatar}</Text>
      ) : (
        <Text tone="muted" style={small ? { fontWeight: '500', letterSpacing: 0.5, fontSize: Math.round(inner * 0.33) } : { fontFamily: SERIF, fontSize: inner * 0.38, lineHeight: inner * 0.46 }}>
          {initials}
        </Text>
      )}
    </View>
  );
  if (!ring) return body;
  return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>{body}</View>;
}

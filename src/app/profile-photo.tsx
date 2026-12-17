import { router } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { Image, ScrollView, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Press } from '@/components/ui';
import { isPhoto } from '@/features/profile/Avatar';
import { useSettings } from '@/store/hooks';
import { t } from '@/lib/i18n';

const MAX_ZOOM = 4;
const DOUBLE_TAP_MS = 280;

/**
 * Your profile picture, full width on black. Pinch to zoom (and pan while
 * zoomed), double tap to zoom in or back out. iOS's own scroll view does the
 * zooming, so it feels like the Photos app. Pull down or swipe in from the
 * edge to close.
 */
export default function ProfilePhotoScreen() {
  const { avatar } = useSettings();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const zoomed = useRef(false);
  const lastTap = useRef(0);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  // A square photo, as wide as the screen (profile photos are cropped square).
  const side = Math.min(width, height);

  const onTap = (e: GestureResponderEvent) => {
    const now = Date.now();
    if (now - lastTap.current > DOUBLE_TAP_MS) {
      lastTap.current = now;
      return;
    }
    lastTap.current = 0;
    const s = scroll.current as unknown as { scrollResponderZoomTo?: (r: { x: number; y: number; width: number; height: number; animated?: boolean }) => void } | null;
    if (!s?.scrollResponderZoomTo) return;
    if (zoomed.current) {
      s.scrollResponderZoomTo({ x: 0, y: 0, width, height, animated: true });
    } else {
      // Zoom 2.5x around where you tapped.
      const w = width / 2.5;
      const h = height / 2.5;
      const { locationX, locationY } = e.nativeEvent;
      s.scrollResponderZoomTo({ x: locationX - w / 2, y: locationY - h / 2, width: w, height: h, animated: true });
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ width, height, alignItems: 'center', justifyContent: 'center' }}
        maximumZoomScale={MAX_ZOOM}
        minimumZoomScale={1}
        bouncesZoom
        centerContent
        pinchGestureEnabled
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        // Pull the picture down (when not zoomed) to close it, like Photos.
        alwaysBounceVertical
        onScrollEndDrag={(e) => {
          if (!zoomed.current && e.nativeEvent.contentOffset.y < -90) close();
        }}
        onScroll={(e) => (zoomed.current = (e.nativeEvent.zoomScale ?? 1) > 1.01)}
        scrollEventThrottle={32}>
        <Press haptic={false} onPress={onTap} accessibilityRole="image" accessibilityLabel={t('Profile picture')}>
          <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
            {isPhoto(avatar) && <Image source={{ uri: avatar }} style={{ width: side, height: side }} resizeMode="contain" />}
          </View>
        </Press>
      </ScrollView>
      <Press
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel={t('Close')}
        hitSlop={12}
        style={[styles.close, { top: insets.top + 8 }]}>
        <Icon name="close" size={22} color="#fff" />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  close: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
});

import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeInDown,
  interpolate,
  Layout,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Heart, MapPin, X } from 'lucide-react-native';
import { useTheme, type ThemeColors } from '@/store/session';
import type { DestinationPost } from '@/types/db';
import { formatPostTime } from '@/lib/postValidation';
import { formatTerrainExplorer } from '@/lib/formatters';
import { hapticImpact, SPRING_BOUNCY, SPRING_SNAPPY } from '@/lib/motion';
import { LottieSpinner } from '@/components/ui';
import { ShimmerBox } from '@/components/Shimmer';

export function PostCard({
  post,
  onToggleLike,
  likeBusy,
}: {
  post: DestinationPost;
  onToggleLike: () => void;
  likeBusy?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const burst = useSharedValue(0);
  const heartPop = useSharedValue(1);

  const openZoom = () => setZoomed(true);

  const handleDoubleTap = () => {
    void hapticImpact();
    if (!reduced) {
      burst.value = 0;
      burst.value = withSequence(
        withSpring(1, SPRING_BOUNCY),
        withDelay(200, withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) })),
      );
      heartPop.value = withSequence(withSpring(1.38, SPRING_BOUNCY), withSpring(1, SPRING_SNAPPY));
    }
    if (!post.liked_by_me && !likeBusy) onToggleLike();
  };

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDelay: 320,
    onActivate: () => {
      'worklet';
      runOnJS(handleDoubleTap)();
    },
  });

  const singleTap = useTapGesture({
    onActivate: () => {
      'worklet';
      runOnJS(openZoom)();
    },
  });

  const composedTaps = useExclusiveGestures(doubleTap, singleTap);

  const burstStyle = useAnimatedStyle(() => ({
    opacity: burst.value === 0 ? 0 : interpolate(burst.value, [0, 0.14, 1], [0, 1, 1]),
    transform: [{ scale: interpolate(burst.value, [0, 1], [0.35, 1.35]) }],
  }));

  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartPop.value }],
  }));

  const handleHeartPress = () => {
    void hapticImpact();
    if (!reduced) {
      heartPop.value = withSequence(withSpring(1.38, SPRING_BOUNCY), withSpring(1, SPRING_SNAPPY));
    }
    if (!likeBusy) onToggleLike();
  };

  const metaLine = `${formatPostTime(post.created_at)}${
    post.author_terrain ? ` · ${formatTerrainExplorer(post.author_terrain)}` : ''
  }`;

  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.springify().damping(16)}
      layout={reduced ? undefined : Layout.springify().damping(18)}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {post.image_url ? (
        <GestureDetector gesture={composedTaps}>
          <View
            accessible
            accessibilityRole="imagebutton"
            accessibilityLabel={`Photo by ${post.author_name || 'traveller'}. Double tap to like, tap to zoom.`}
            style={styles.photoWrap}
          >
            {!loaded ? (
              <ShimmerBox width="100%" height="100%" borderRadius={0} style={StyleSheet.absoluteFill} />
            ) : null}
            <Image
              source={{ uri: post.image_url }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={300}
              cachePolicy="memory-disk"
              placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(true)}
            />
            <Animated.View pointerEvents="none" style={[styles.burst, burstStyle]}>
              <Heart size={94} color={colors.onImage} fill={colors.accent} />
            </Animated.View>
          </View>
        </GestureDetector>
      ) : null}

      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 99,
                backgroundColor: colors.primarySoft,
                borderWidth: 1,
                borderColor: colors.primaryBorder,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>
                {(post.author_name || 'T').slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
                {post.author_name || 'Traveller'}
              </Text>
              <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                {metaLine}
              </Text>
            </View>
          </View>
          {post.kind === 'photo' ? (
            <View style={styles.kindBadge}>
              <Text style={styles.kindBadgeText}>Photo</Text>
            </View>
          ) : null}
        </View>

        {post.title ? (
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 19, marginTop: 15 }}>
            {post.title}
          </Text>
        ) : null}
        <Text
          style={{
            color: colors.text,
            lineHeight: 22,
            fontFamily: 'Inter_400Regular',
            marginTop: post.title ? 5 : 15,
          }}
        >
          {post.body}
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 15, gap: 16 }}>
          <Pressable
            onPress={handleHeartPress}
            disabled={likeBusy}
            accessibilityRole="button"
            accessibilityLabel={post.liked_by_me ? 'Unlike post' : 'Like post'}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 7,
              opacity: pressed || likeBusy ? 0.6 : 1,
              minHeight: 40,
            })}
          >
            {likeBusy ? (
              <LottieSpinner size={22} />
            ) : (
              <Animated.View style={heartStyle}>
                <Heart
                  size={20}
                  color={post.liked_by_me ? colors.accent : colors.muted}
                  fill={post.liked_by_me ? colors.accent : 'transparent'}
                />
              </Animated.View>
            )}
            <Text
              style={{
                color: post.liked_by_me ? colors.accent : colors.muted,
                fontFamily: 'Inter_600SemiBold',
                fontSize: 13,
              }}
            >
              {post.like_count}
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <MapPin size={15} color={colors.muted} />
            <Text style={{ color: colors.muted, fontSize: 12 }}>City journal</Text>
          </View>
        </View>
      </View>

      <Modal
        visible={zoomed}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setZoomed(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setZoomed(false)}
            accessibilityRole="button"
            accessibilityLabel="Close photo viewer"
          />
          <Animated.View entering={ZoomIn.duration(220)} style={styles.zoomCard}>
            {post.image_url ? (
              <Image
                source={{ uri: post.image_url }}
                style={styles.zoomImage}
                contentFit="contain"
                transition={200}
                pointerEvents="none"
              />
            ) : null}
            <Pressable
              onPress={() => setZoomed(false)}
              accessibilityRole="button"
              accessibilityLabel="Close photo viewer"
              hitSlop={10}
              style={styles.closeButton}
            >
              <X size={20} color={colors.text} />
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      borderWidth: 1,
      borderRadius: 22,
      marginBottom: 14,
      overflow: 'hidden',
    },
    photoWrap: {
      width: '100%',
      aspectRatio: 16 / 10,
      backgroundColor: colors.surfaceAlt,
      position: 'relative',
      overflow: 'hidden',
    },
    burst: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kindBadge: {
      backgroundColor: colors.goldSoft,
      borderColor: colors.goldBorder,
      borderWidth: 1,
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    kindBadgeText: {
      color: colors.gold,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    modalRoot: {
      flex: 1,
      backgroundColor: colors.photoBackdrop,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
    },
    zoomCard: {
      width: '100%',
      maxWidth: 720,
      height: '78%',
      borderRadius: 20,
      overflow: 'hidden',
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    zoomImage: {
      width: '100%',
      height: '100%',
    },
    closeButton: {
      position: 'absolute',
      top: 12,
      right: 12,
      zIndex: 20,
      width: 38,
      height: 38,
      borderRadius: 99,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.backgroundAlt,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
  });
}

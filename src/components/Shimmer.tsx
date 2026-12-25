import { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, type ThemeColors } from '@/store/session';

type ShimmerBoxProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Shared shimmer engine: a theme-aware skeleton base with a sweeping
 * LinearGradient highlight every 1150ms. Respects reduced motion.
 */
export function ShimmerBox({ width = '100%', height, borderRadius = 12, style }: ShimmerBoxProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(typeof width === 'number' ? width : 180);
  const translateX = useSharedValue(-measuredWidth);

  useEffect(() => {
    if (reduced) return;
    const band = Math.max(measuredWidth, 80);
    translateX.value = -band;
    translateX.value = withRepeat(
      withTiming(band * 1.7, { duration: 1150, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
  }, [measuredWidth, reduced, translateX]);

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      onLayout={(event) => {
        const nextWidth = event.nativeEvent.layout.width;
        if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 1) setMeasuredWidth(nextWidth);
      }}
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.skeleton,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {reduced ? null : (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: Math.max(measuredWidth * 1.05, 90),
            },
            sweepStyle,
          ]}
        >
          <LinearGradient
            colors={['transparent', colors.skeletonHighlight, 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

export function ShimmerCircle({ size }: { size: number }) {
  return <ShimmerBox width={size} height={size} borderRadius={size / 2} />;
}

export function ExploreSkeleton() {
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 120 }}>
      <ShimmerBox width="100%" height={50} borderRadius={16} style={{ marginTop: 8 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {[64, 108, 76, 72].map((pillWidth, index) => (
          <ShimmerBox key={index} width={pillWidth} height={34} borderRadius={99} />
        ))}
      </View>
      <ShimmerBox width="100%" height={185} borderRadius={22} style={{ marginTop: 18 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 14 }}>
        <ShimmerBox width={170} height={20} borderRadius={8} />
        <ShimmerBox width={64} height={16} borderRadius={8} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 12 }}>
          <ShimmerBox width="100%" height={212} borderRadius={20} />
          <ShimmerBox width="100%" height={212} borderRadius={20} />
        </View>
        <View style={{ flex: 1, gap: 12 }}>
          <ShimmerBox width="100%" height={212} borderRadius={20} />
          <ShimmerBox width="100%" height={212} borderRadius={20} />
        </View>
      </View>
    </View>
  );
}

export function LocalSkeleton() {
  const styles = useShimmerStyles();
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 120 }}>
      {[0, 1, 2].map((index) => (
        <View key={index} style={styles.cardSurface}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ShimmerCircle size={42} />
            <View style={{ flex: 1, gap: 8 }}>
              <ShimmerBox width="62%" height={14} borderRadius={7} />
              <ShimmerBox width="42%" height={11} borderRadius={6} />
            </View>
            <ShimmerBox width={64} height={24} borderRadius={99} />
          </View>
          <ShimmerBox width="76%" height={12} borderRadius={6} style={{ marginTop: 16 }} />
          <ShimmerBox width="48%" height={12} borderRadius={6} style={{ marginTop: 8 }} />
          <ShimmerBox width="100%" height={44} borderRadius={14} style={{ marginTop: 16 }} />
        </View>
      ))}
    </View>
  );
}

export function StoriesSkeleton({ includePills = true }: { includePills?: boolean }) {
  const styles = useShimmerStyles();
  return (
    <View style={{ paddingBottom: 120 }}>
      {includePills ? (
        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 14 }}>
          {[78, 92, 74, 96].map((pillWidth, index) => (
            <ShimmerBox key={index} width={pillWidth} height={38} borderRadius={99} />
          ))}
        </View>
      ) : null}
      {[0, 1].map((index) => (
        <View key={index} style={styles.postSurface}>
          <ShimmerBox width="100%" height={190} borderRadius={0} />
          <View style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ShimmerCircle size={38} />
              <View style={{ flex: 1, gap: 7 }}>
                <ShimmerBox width="42%" height={13} borderRadius={6} />
                <ShimmerBox width="26%" height={10} borderRadius={5} />
              </View>
            </View>
            <ShimmerBox width="92%" height={12} borderRadius={6} style={{ marginTop: 16 }} />
            <ShimmerBox width="100%" height={12} borderRadius={6} style={{ marginTop: 9 }} />
            <ShimmerBox width="64%" height={12} borderRadius={6} style={{ marginTop: 9 }} />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
              <ShimmerBox width={54} height={28} borderRadius={99} />
              <ShimmerBox width={92} height={28} borderRadius={99} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function ProfileSkeleton() {
  const styles = useShimmerStyles();
  return (
    <View style={{ padding: 20, paddingBottom: 120 }}>
      <View style={[styles.cardSurface, { alignItems: 'center', paddingVertical: 24 }]}>
        <ShimmerCircle size={72} />
        <ShimmerBox width={142} height={20} borderRadius={8} style={{ marginTop: 14 }} />
        <ShimmerBox width={112} height={12} borderRadius={6} style={{ marginTop: 9 }} />
        <ShimmerBox width={148} height={34} borderRadius={99} style={{ marginTop: 16 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}>
        {[0, 1, 2].map((index) => (
          <ShimmerBox key={index} width="31%" height={72} borderRadius={16} />
        ))}
      </View>
      <View style={[styles.cardSurface, { marginBottom: 14 }]}>
        <ShimmerBox width={140} height={17} borderRadius={8} />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <ShimmerBox width={110} height={28} borderRadius={99} />
          <ShimmerBox width={112} height={28} borderRadius={99} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <ShimmerBox width={104} height={28} borderRadius={99} />
          <ShimmerBox width={132} height={28} borderRadius={99} />
        </View>
      </View>
      <ShimmerBox width="100%" height={44} borderRadius={99} />
      <View style={{ gap: 10, marginTop: 14 }}>
        <ShimmerBox width="100%" height={64} borderRadius={18} />
        <ShimmerBox width="100%" height={64} borderRadius={18} />
      </View>
    </View>
  );
}

export function DestinationDetailSkeleton() {
  const styles = useShimmerStyles();
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 120 }}>
      <ShimmerBox width="100%" height={260} borderRadius={22} />
      <ShimmerBox width="58%" height={14} borderRadius={7} style={{ marginTop: 20 }} />
      <ShimmerBox width="82%" height={26} borderRadius={10} style={{ marginTop: 12 }} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <ShimmerBox width="48%" height={46} borderRadius={14} />
        <ShimmerBox width="48%" height={46} borderRadius={14} />
      </View>
      <ShimmerBox width="100%" height={46} borderRadius={14} style={{ marginTop: 10 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginVertical: 20 }}>
        {[58, 86, 62, 96].map((pillWidth, index) => (
          <ShimmerBox key={index} width={pillWidth} height={36} borderRadius={99} />
        ))}
      </View>
      {[0, 1, 2].map((index) => (
        <View key={index} style={[styles.cardSurface, { marginBottom: 12 }]}>
          <ShimmerBox width={74} height={11} borderRadius={5} />
          <ShimmerBox width="64%" height={17} borderRadius={7} style={{ marginTop: 10 }} />
          <ShimmerBox width="96%" height={12} borderRadius={6} style={{ marginTop: 10 }} />
          <ShimmerBox width="74%" height={12} borderRadius={6} style={{ marginTop: 8 }} />
          <ShimmerBox width="100%" height={42} borderRadius={12} style={{ marginTop: 14 }} />
        </View>
      ))}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    cardSurface: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
      marginBottom: 12,
    },
    postSurface: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 22,
      marginBottom: 14,
      overflow: 'hidden',
    },
  });
}

function useShimmerStyles() {
  const { colors } = useTheme();
  return useMemo(() => createStyles(colors), [colors]);
}

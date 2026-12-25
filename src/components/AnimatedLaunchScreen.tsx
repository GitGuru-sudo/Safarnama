import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import LottieView from 'lottie-react-native';
import { BrandMark } from '@/components/BrandMark';
import { useTheme, type ThemeColors } from '@/store/session';

const travelSource = require('../../assets/lottie/travel.json');

const STATUS_COPY = [
  'Charting local trails...',
  'Verifying your passport...',
  'Preparing your circle...',
];

/**
 * Branded launch / cold-start screen.
 * Replaces the bare ActivityIndicator across the root layout and every guarded route.
 */
export function AnimatedLaunchScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();
  const [copyIndex, setCopyIndex] = useState(0);

  const haloScale = useSharedValue(1);
  const progress = useSharedValue(reduced ? 1 : 0.2);

  useEffect(() => {
    if (reduced) {
      haloScale.value = 1;
      progress.value = 1;
      return;
    }
    haloScale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1250, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.32, { duration: 520, easing: Easing.out(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [haloScale, progress, reduced]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCopyIndex((current) => (current + 1) % STATUS_COPY.length);
    }, 1100);
    return () => clearInterval(timer);
  }, []);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
  }));

  const progressStyle = useAnimatedStyle(() => ({
    width: 160 * progress.value,
  }));

  const statusCopy = useMemo(() => STATUS_COPY[copyIndex] ?? STATUS_COPY[0], [copyIndex]);

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(260)}
      style={styles.root}
      accessibilityLabel="Safarnama is launching"
    >
      <View style={styles.center}>
        <View style={styles.haloWrap}>
          <Animated.View style={[styles.haloOuter, haloStyle]} />
          <Animated.View style={[styles.haloInner, haloStyle]} />
          <View style={styles.markWrap}>
            <BrandMark size={96} />
          </View>
        </View>

        <View style={styles.lottieWrap} pointerEvents="none">
          <LottieView
            source={travelSource}
            autoPlay
            loop
            speed={reduced ? 0 : 1}
            style={styles.lottie}
            webStyle={{ width: 78, height: 78 }}
          />
        </View>

        <Animated.View
          entering={reduced ? FadeIn.duration(160) : FadeInDown.delay(100).duration(420).easing(Easing.out(Easing.cubic))}
          style={styles.wordmarkWrap}
        >
          <Text style={styles.wordmark}>Safarnama</Text>
          <Text style={styles.kicker}>TRAVEL TOGETHER</Text>
        </Animated.View>

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, progressStyle]}>
            <LinearGradient
              colors={[colors.primary, colors.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.progressGradient}
            />
          </Animated.View>
        </View>

        <Animated.Text
          key={reduced ? 'status-static' : copyIndex}
          entering={reduced ? undefined : FadeIn.duration(180)}
          exiting={reduced ? undefined : FadeOut.duration(140)}
          style={styles.statusCopy}
        >
          {statusCopy}
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.backgroundAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    haloWrap: {
      width: 220,
      height: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },
    haloOuter: {
      position: 'absolute',
      width: 220,
      height: 220,
      borderRadius: 110,
      backgroundColor: colors.primarySoft,
    },
    haloInner: {
      position: 'absolute',
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: colors.accentSoft,
    },
    markWrap: {
      width: 112,
      height: 112,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    lottieWrap: {
      width: 84,
      height: 84,
      marginTop: -18,
      alignItems: 'center',
      justifyContent: 'center',
      opacity: 0.95,
    },
    lottie: {
      width: 78,
      height: 78,
    },
    wordmarkWrap: {
      alignItems: 'center',
      marginTop: -4,
    },
    wordmark: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 34,
      letterSpacing: -0.6,
    },
    kicker: {
      color: colors.primaryGlow,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      letterSpacing: 3,
      marginTop: 4,
    },
    progressTrack: {
      width: 160,
      height: 3,
      borderRadius: 99,
      backgroundColor: colors.borderStrong,
      overflow: 'hidden',
      marginTop: 26,
    },
    progressFill: {
      height: '100%',
      borderRadius: 99,
      overflow: 'hidden',
    },
    progressGradient: {
      flex: 1,
      borderRadius: 99,
    },
    statusCopy: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      marginTop: 14,
      letterSpacing: 0.2,
      ...(Platform.OS === 'web' ? { minWidth: 200, textAlign: 'center' as const } : null),
    },
  });
}

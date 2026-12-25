import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { Compass, Images, UserRound, UsersRound } from 'lucide-react-native';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { isProfileComplete } from '@/lib/formatters';
import { hapticImpact, SPRING_BOUNCY, SPRING_SNAPPY } from '@/lib/motion';
import { useSession, useTheme } from '@/store/session';

function renderIcon(name: string, color: string) {
  if (name === 'local') return <UsersRound color={color} size={22} />;
  if (name === 'stories') return <Images color={color} size={22} />;
  if (name === 'profile') return <UserRound color={color} size={22} />;
  return <Compass color={color} size={22} />;
}

export default function TabsLayout() {
  const { session, profile, loading } = useSession();
  const { colors } = useTheme();

  // Defense-in-depth: never render a single frame of tab UI before auth resolves.
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="local" options={{ title: 'Local' }} />
      <Tabs.Screen name="stories" options={{ title: 'Stories' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

function GlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const [dockWidth, setDockWidth] = useState(0);
  const routeCount = Math.max(state.routes.length, 1);
  const tabWidth = dockWidth > 0 ? dockWidth / routeCount : 0;
  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth <= 0) return;
    const target = state.index * tabWidth;
    translateX.value = reduced ? target : withSpring(target, {
      damping: 18,
      stiffness: 190,
      mass: 0.9,
    });
  }, [reduced, state.index, tabWidth, translateX]);

  const pillStyle = useAnimatedStyle(() => ({
    width: tabWidth > 0 ? tabWidth - 8 : 0,
    transform: [{ translateX: translateX.value }],
  }));

  if (state.routes.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dockWrap, { bottom: Math.max(insets.bottom, 8) + 10 }]}
    >
      <View
        onLayout={(event) => {
          const next = event.nativeEvent.layout.width;
          if (next > 0 && Math.abs(next - dockWidth) > 1) setDockWidth(next);
        }}
        style={[
          styles.dock,
          {
            borderColor: colors.glassBorder,
            backgroundColor: colors.tabBar,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <BlurView intensity={45} tint={colors.blurTint} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBarTint }]} />
        <Animated.View pointerEvents="none" style={[styles.activePill, pillStyle, { backgroundColor: colors.primary }]}>
          <BlurView intensity={12} tint={colors.blurTint} style={StyleSheet.absoluteFill} />
        </Animated.View>

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const options = descriptors[route.key]?.options;
          const label =
            typeof options?.title === 'string' && options.title.length > 0
              ? options.title
              : route.name.charAt(0).toUpperCase() + route.name.slice(1);

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused) {
              void hapticImpact();
              if (!event.defaultPrevented) {
                navigateToTab(route.key);
              }
            }
          };

          return (
            <TabButton
              key={route.key}
              label={label}
              routeName={route.name}
              focused={focused}
              onPress={onPress}
              onLongPress={() =>
                emitter.emit({ type: 'tabLongPress', target: route.key })
              }
              accessibilityLabel={
                options?.tabBarAccessibilityLabel ?? `${label} tab`
              }
            />
          );
        })}
      </View>
    </View>
  );
}

function TabButton({
  label,
  routeName,
  focused,
  onPress,
  onLongPress,
  accessibilityLabel,
}: {
  label: string;
  routeName: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel: string;
}) {
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      return;
    }
    if (focused) {
      scale.value = withSequence(withSpring(1.18, SPRING_BOUNCY), withSpring(1, SPRING_SNAPPY));
    } else {
      scale.value = withSpring(1, SPRING_SNAPPY);
    }
  }, [focused, reduced, scale]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const color = focused ? colors.onPrimary : colors.muted;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      style={styles.tabButton}
    >
      <Animated.View style={[styles.tabIcon, iconStyle]}>
        {renderIcon(routeName, color)}
      </Animated.View>
      <Text
        numberOfLines={1}
        style={[styles.tabLabel, { color }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dockWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 50,
  },
  dock: {
    width: '100%',
    maxWidth: 520,
    height: 66,
    borderRadius: 28,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  activePill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 24,
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    zIndex: 1,
  },
  tabIcon: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    letterSpacing: 0.2,
  },
});

import { useEffect, useState, type ReactNode } from 'react';
import {
  Clipboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  LockKeyhole,
  MapPin,
  Mountain,
  RefreshCw,
  Sparkles,
  Waves,
} from 'lucide-react-native';
import LottieView from 'lottie-react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  Layout,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { Destination, Meetup, Spot } from '@/types/db';
import { useTheme } from '@/store/session';
import { useOutboxSync } from '@/store/outbox';
import { formatGenderFilter, formatSpotCategory, formatTerrain, formatTerrainExplorer } from '@/lib/formatters';
import { hapticSelection, SPRING_SNAPPY } from '@/lib/motion';
import { BrandMark } from '@/components/BrandMark';
import { ShimmerBox } from '@/components/Shimmer';

const loadingSource = require('../../assets/lottie/loading.json');

export function LottieSpinner({ size = 24 }: { size?: number }) {
  return (
    <LottieView
      source={loadingSource}
      autoPlay
      loop
      style={{ width: size, height: size }}
      webStyle={{ width: size, height: size }}
    />
  );
}

export function Screen({ children, style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.background }, style]} {...props}>
      {children}
    </SafeAreaView>
  );
}

export function Card({ children, style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: 16 },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

/** Cohesive dark journal card used by onboarding, host and journal flows. */
export function JournalCard({ children, style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.paper, borderColor: colors.paperBorder, borderWidth: 1, borderRadius: 22, padding: 18 },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function journalTitleStyle(colors: ReturnType<typeof useTheme>['colors'], size = 28) {
  return { color: colors.ink, fontFamily: 'Poppins_600SemiBold', fontSize: size } as const;
}

export function journalBodyStyle(colors: ReturnType<typeof useTheme>['colors']) {
  return { color: colors.inkMuted, fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 22 } as const;
}

export function journalLabelStyle(colors: ReturnType<typeof useTheme>['colors']) {
  return { color: colors.ink, fontFamily: 'Inter_600SemiBold', fontSize: 14 } as const;
}

export function journalInputStyle(colors: ReturnType<typeof useTheme>['colors']) {
  return {
    color: colors.ink,
    backgroundColor: colors.paperAlt,
    borderColor: colors.paperBorder,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  } as const;
}

export function JournalPill({ label, colors }: { label: string; colors: ReturnType<typeof useTheme>['colors'] }) {
  return (
    <View style={{ backgroundColor: colors.saffronSoft, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 }}>
      <Text style={{ color: colors.saffron, fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 }}>
        {label}
      </Text>
    </View>
  );
}

export function Button({
  children,
  loading,
  loadingIndicator,
  loadingLabel,
  variant = 'primary',
  disabled,
  style,
  accessibilityRole = 'button',
  ...props
}: Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  loading?: boolean;
  loadingIndicator?: ReactNode;
  loadingLabel?: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'paper';
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.primary, border: colors.primary, text: colors.onPrimary },
    secondary: { bg: colors.surface, border: colors.border, text: colors.text },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.primary },
    paper: { bg: colors.paperAlt, border: colors.paperBorder, text: colors.ink },
  }[variant];
  const isText = typeof children === 'string' || typeof children === 'number';
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: Boolean(disabled || loading) }}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          minHeight: 48,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
          paddingVertical: 10,
          backgroundColor: palette.bg,
          borderWidth: variant === 'ghost' ? 0 : 1,
          borderColor: palette.border,
          opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
        },
        style,
      ]}
      {...props}
    >
      {loading ? (
        loadingIndicator ?? (loadingLabel ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <LottieSpinner size={24} />
            <Text style={{ color: palette.text, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>{loadingLabel}</Text>
          </View>
        ) : (
          <LottieSpinner size={24} />
        ))
      ) : isText ? (
        <Text style={{ color: palette.text, fontFamily: 'Inter_600SemiBold', fontSize: 15, textAlign: 'center' }}>
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

export function CoinPill({ coins, onPress, loading }: { coins?: number; onPress?: () => void; loading?: boolean }) {
  const { colors } = useTheme();
  if (loading || coins === undefined) {
    return <ShimmerBox width={92} height={36} borderRadius={99} />;
  }
  const content = (
    <View
      accessibilityLabel={`${coins} coins`}
      style={{
        borderRadius: 99,
        backgroundColor: colors.goldSoft,
        borderWidth: 1,
        borderColor: colors.goldBorder,
        paddingHorizontal: 11,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        minHeight: 36,
      }}
    >
      <Sparkles size={14} color={colors.gold} />
      <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>{coins}</Text>
      <Text style={{ color: colors.gold, fontFamily: 'Inter_400Regular', fontSize: 11 }}>coins</Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${coins} coins. Open coin wallet`}
      hitSlop={8}
      style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1 })}
    >
      {content}
    </Pressable>
  );
}

export function SelectablePill({
  label,
  active,
  onPress,
  icon,
  style,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[animStyle, style]}>
      <Pressable
        onPress={() => {
          if (!active) void hapticSelection();
          if (!reduced) scale.value = withSequence(withSpring(0.94, SPRING_SNAPPY), withSpring(1, SPRING_SNAPPY));
          onPress();
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 99,
          backgroundColor: active ? colors.primary : colors.surface,
          borderWidth: 1,
          borderColor: active ? colors.primary : colors.border,
        }}
      >
        {icon}
        <Text style={{ color: active ? colors.onPrimary : colors.muted, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function AppHeader({
  title,
  coins,
  onCoinsPress,
  coinLoading,
  onBack,
  right,
  showBrand = false,
}: {
  title: string;
  coins?: number;
  onCoinsPress?: () => void;
  coinLoading?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  showBrand?: boolean;
}) {
  const { colors } = useTheme();
  const showCoins = coins !== undefined || coinLoading || onCoinsPress;
  return (
    <View
      style={{
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
      }}
    >
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          style={{ minHeight: 44, minWidth: 64, flexDirection: 'row', alignItems: 'center', gap: 2 }}
        >
          <ChevronLeft size={20} color={colors.primary} />
          <Text style={{ color: colors.primary, fontSize: 15, fontFamily: 'Inter_600SemiBold' }}>Back</Text>
        </Pressable>
      ) : showBrand ? (
        <View style={{ width: 44, height: 44, justifyContent: 'center' }}>
          <BrandMark size={36} framed />
        </View>
      ) : (
        <View style={{ width: 20, height: 44 }} />
      )}
      <Text
        numberOfLines={1}
        style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 20, flex: 1, textAlign: 'center' }}
      >
        {title}
      </Text>
      {right ? (
        right
      ) : showCoins ? (
        <CoinPill coins={coins} loading={coinLoading || coins === undefined} onPress={onCoinsPress} />
      ) : (
        <View style={{ minWidth: 20, minHeight: 44 }} />
      )}
    </View>
  );
}

export function OfflineBanner() {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.accent, paddingVertical: 7, paddingHorizontal: 16 }}>
      <Text style={{ color: colors.onAccent, textAlign: 'center', fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>
        Offline · showing saved data
      </Text>
    </View>
  );
}

export function RefreshBanner({ visible, label = 'Updating...' }: { visible: boolean; label?: string }) {
  const { colors } = useTheme();
  if (!visible) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={{
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        backgroundColor: colors.primarySoft,
        borderColor: colors.primaryBorder,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        marginBottom: 8,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 99, backgroundColor: colors.primary }} />
      <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 11 }}>{label}</Text>
    </Animated.View>
  );
}

export function ErrorState({ message, onRetry, compact = false }: { message: string; onRetry: () => void; compact?: boolean }) {
  const { colors } = useTheme();
  if (compact) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          backgroundColor: colors.dangerSoft,
          borderColor: colors.dangerBorder,
          borderWidth: 1,
          borderRadius: 14,
          paddingHorizontal: 12,
          paddingVertical: 10,
          marginBottom: 12,
        }}
      >
        <RefreshCw color={colors.danger} size={16} />
        <Text style={{ color: colors.text, flex: 1, fontFamily: 'Inter_400Regular', fontSize: 13 }}>{message}</Text>
        <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={8} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: colors.overlay }}>
          <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>Retry</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={{ padding: 30, alignItems: 'center', gap: 12 }}>
      <RefreshCw color={colors.muted} size={28} />
      <Text style={{ color: colors.text, textAlign: 'center' }}>{message}</Text>
      <Button variant="secondary" onPress={onRetry}>
        Retry
      </Button>
    </View>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
      <MapPin color={colors.primary} size={30} />
      <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 18 }}>{title}</Text>
      <Text style={{ color: colors.muted, textAlign: 'center', lineHeight: 21 }}>{message}</Text>
      {action ? <View style={{ marginTop: 8, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

function TerrainIcon({ terrain, color, size = 14 }: { terrain?: Destination['terrain']; color: string; size?: number }) {
  if (terrain === 'beach') return <Waves color={color} size={size} />;
  if (terrain === 'city') return <Building2 color={color} size={size} />;
  return <Mountain color={color} size={size} />;
}

export function DestinationCard({
  item,
  onPress,
  index = 0,
}: {
  item: Destination;
  onPress: () => void;
  index?: number;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState(false);
  const scale = useSharedValue(1);
  const imageScale = useSharedValue(1);
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const imageStyle = useAnimatedStyle(() => ({ transform: [{ scale: imageScale.value }] }));
  const spotCount = item.spot_count ?? 0;
  const subtitle = `${formatTerrain(item.terrain)} · ${spotCount} ${spotCount === 1 ? 'spot' : 'spots'}`;

  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(200).delay(Math.min(index, 6) * 35) : FadeInDown.delay(Math.min(index, 8) * 55).springify().damping(16)}
      style={{ marginBottom: 14 }}
    >
      <Animated.View style={cardStyle}>
        <Pressable
          onPress={onPress}
          onPressIn={() => {
            scale.value = withSpring(0.96, SPRING_SNAPPY);
            imageScale.value = withSpring(1.04, SPRING_SNAPPY);
          }}
          onPressOut={() => {
            scale.value = withSpring(1, SPRING_SNAPPY);
            imageScale.value = withSpring(1, SPRING_SNAPPY);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${item.name} destination, ${subtitle}`}
          style={{
            height: 212,
            borderRadius: 20,
            overflow: 'hidden',
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          {!loaded ? <ShimmerBox width="100%" height={212} borderRadius={20} style={StyleSheet.absoluteFill} /> : null}
          <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
            <Image
              source={item.cover_url ? { uri: item.cover_url } : undefined}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={300}
              cachePolicy="memory-disk"
              placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(true)}
            />
          </Animated.View>
          <LinearGradient
            colors={[colors.imageScrimStart, colors.imageScrimMid, colors.imageScrimEnd]}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          {item.unlocked ? (
            <View style={[styles.unlockedBadge, { backgroundColor: colors.success }]}>
              <Text style={[styles.unlockedBadgeText, { color: colors.onSuccess }]}>Unlocked</Text>
            </View>
          ) : (
            <View style={[styles.lockedBadge, { backgroundColor: colors.accent }]}>
              <LockKeyhole size={12} color={colors.onAccent} />
              <Text style={[styles.lockedBadgeText, { color: colors.onAccent }]}>{item.unlock_cost} coins</Text>
            </View>
          )}

          <View style={styles.cardBottom}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.cardTitle, { color: colors.onImage }]}>
              {item.name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
              <TerrainIcon terrain={item.terrain} color={colors.onImageMuted} size={12} />
              <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.cardSubtitle, { color: colors.onImageMuted }]}>
                {subtitle}
              </Text>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export function SpotCard({ spot, onDirections }: { spot: Spot; onDirections: () => void }) {
  const { colors } = useTheme();
  const categoryStyle =
    spot.category === 'historical'
      ? colors.categories.historical
      : spot.category === 'photo'
        ? colors.categories.photo
        : spot.category === 'street food'
          ? colors.categories.food
          : spot.category === 'shopping'
            ? colors.categories.shopping
            : colors.categories.photo;
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ backgroundColor: categoryStyle.bg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ color: categoryStyle.fg, fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.4 }}>
              {formatSpotCategory(spot.category)}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.overlay, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4 }}>
            <MapPin size={11} color={colors.muted} />
            <Text style={{ color: colors.muted, fontSize: 10, fontFamily: 'Inter_400Regular' }}>
              {spot.lat.toFixed(2)}, {spot.lng.toFixed(2)}
            </Text>
          </View>
        </View>
      </View>
      <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17, marginTop: 9 }}>{spot.name}</Text>
      <Text style={{ color: colors.muted, lineHeight: 20, marginTop: 5 }}>{spot.description}</Text>
      <Button variant="secondary" onPress={onDirections} style={{ marginTop: 12, minHeight: 42 }}>
        <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
          <MapPin size={16} color={colors.primary} />
          <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>Open in Maps</Text>
          <ChevronRight size={16} color={colors.muted} />
        </View>
      </Button>
    </Card>
  );
}

export function MeetupCard({
  item,
  onRequest,
  busy = false,
}: {
  item: Meetup;
  onRequest: () => void;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);
  const hostName = item.host?.name ?? 'Traveller';
  const initials = hostName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const dateLabel = new Date(item.travel_date).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const contactHandle = item.contact_value ?? 'contact available';
  const seatDots = Math.min(Math.max(item.seats, 1), 5);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyContact = async () => {
    const value = item.contact_value ?? '';
    if (!value) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        Clipboard.setString(value);
      }
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Animated.View layout={Layout.springify().damping(18)}>
      <Card style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={{ width: 40, height: 40, borderRadius: 99, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>{initials || 'T'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 16 }}>
                {hostName} is going
              </Text>
              <Text numberOfLines={1} style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 11, marginTop: 2 }}>
                {item.destination?.name ?? 'Destination'} · {formatTerrainExplorer(item.host?.terrain)}
              </Text>
            </View>
          </View>
          <View style={{ backgroundColor: colors.primarySoft, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 5 }}>
            <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 11 }}>{formatGenderFilter(item.gender_filter)}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <View style={{ backgroundColor: colors.goldSoft, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4 }}>
            <Text style={{ color: colors.gold, fontSize: 11, fontFamily: 'Inter_600SemiBold' }}>{dateLabel}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {Array.from({ length: seatDots }).map((_, index) => (
              <View
                key={index}
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 99,
                  backgroundColor: index < Math.min(item.seats, seatDots) ? colors.primary : colors.borderStrong,
                }}
              />
            ))}
            <Text style={{ color: colors.muted, fontSize: 11, marginLeft: 3 }}>
              {item.seats} seat{item.seats === 1 ? '' : 's'} left
            </Text>
          </View>
        </View>

        {item.request_status === 'pending' ? (
          <Animated.View
            entering={FadeIn.duration(180)}
            layout={Layout.springify().damping(18)}
            style={{
              marginTop: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.goldBorder,
              backgroundColor: colors.goldSoft,
              paddingVertical: 12,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.gold, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Pending approval</Text>
          </Animated.View>
        ) : item.request_status === 'approved' ? (
          <Pressable
            onPress={() => void copyContact()}
            accessibilityRole="button"
            accessibilityLabel={`Approved. Tap to copy contact ${contactHandle}`}
            style={{
              marginTop: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.successBorder,
              backgroundColor: colors.successSoft,
              paddingVertical: 11,
              paddingHorizontal: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
            }}
          >
            {copied ? <Check size={15} color={colors.success} /> : <Copy size={14} color={colors.success} />}
            <Text style={{ color: colors.success, fontFamily: 'Inter_600SemiBold', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
              {copied ? 'Copied to clipboard' : `Approved · Tap to copy @${contactHandle}`}
            </Text>
          </Pressable>
        ) : (
          <Button loading={busy} loadingLabel="Sending request..." disabled={busy} onPress={onRequest} style={{ marginTop: 14 }}>
            Request to join
          </Button>
        )}
      </Card>
    </Animated.View>
  );
}

export function Skeleton() {
  return <ShimmerBox width="100%" height={120} borderRadius={20} style={{ margin: 20 }} />;
}

/** Slim top sync banner shown whenever the offline outbox flushes queued actions. */
export function OutboxSyncOverlay() {
  const sync = useOutboxSync();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    if (sync.status !== 'done') {
      setShowDone(false);
      return;
    }
    setShowDone(true);
    const hide = setTimeout(() => setShowDone(false), 2000);
    return () => clearTimeout(hide);
  }, [sync.runId, sync.status]);

  const syncing = sync.status === 'syncing' && sync.pending > 0;
  if (!syncing && !showDone) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(180)}
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: insets.top + 6,
        left: 16,
        right: 16,
        zIndex: 999,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingVertical: 7,
        paddingHorizontal: 14,
        borderRadius: 99,
        backgroundColor: syncing ? colors.goldSoft : colors.successSoft,
        borderWidth: 1,
        borderColor: syncing ? colors.goldBorder : colors.successBorder,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 99, backgroundColor: syncing ? colors.gold : colors.success }} />
      <Text style={{ color: syncing ? colors.gold : colors.success, fontFamily: 'Inter_600SemiBold', fontSize: 11 }}>
        {syncing
          ? `Syncing ${sync.pending} saved ${sync.pending === 1 ? 'action' : 'actions'}...`
          : 'All caught up ✓'}
      </Text>
    </Animated.View>
  );
}

// Keep a small pulse utility available for screens that need a live radar dot.
export function LivePulseDot({ color, size = 8 }: { color?: string; size?: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    pulse.value = withRepeat(
      withSequence(withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.ease) }), withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) })),
      -1,
      false,
    );
  }, [pulse, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value, transform: [{ scale: pulse.value }] }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? colors.primary }, style]} />;
}

const styles = StyleSheet.create({
  unlockedBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 5,
    zIndex: 2,
  },
  unlockedBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  lockedBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 2,
  },
  lockedBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  cardBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingBottom: 13,
    paddingTop: 8,
  },
  cardTitle: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 18,
  },
  cardSubtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    flexShrink: 1,
  },
});

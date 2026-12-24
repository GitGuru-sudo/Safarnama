import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, LockKeyhole, MapPin, RefreshCw, Sparkles } from 'lucide-react-native';
import { Image } from 'expo-image';
import type { Destination, Meetup, Spot } from '@/types/db';
import { useTheme } from '@/store/session';
import { BrandMark } from '@/components/BrandMark';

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

/** Warm paper-like surface used by the field-journal flows (auth, onboarding, host, destination, posts). */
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
  variant = 'primary',
  disabled,
  style,
  accessibilityRole = 'button',
  ...props
}: Omit<PressableProps, 'children' | 'style'> & {
  children: React.ReactNode;
  loading?: boolean;
  loadingIndicator?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'paper';
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.primary, border: colors.primary, text: '#061C1A', spin: '#061C1A' },
    secondary: { bg: colors.surface, border: colors.border, text: colors.text, spin: colors.primary },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.primary, spin: colors.primary },
    paper: { bg: colors.paperAlt, border: colors.paperBorder, text: colors.ink, spin: colors.tealDeep },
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
        loadingIndicator ?? <ActivityIndicator color={palette.spin} />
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

export function CoinPill({ coins }: { coins: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLabel={`${coins} coins`}
      style={{
        borderRadius: 99,
        backgroundColor: colors.accent + '20',
        borderWidth: 1,
        borderColor: colors.accent + '50',
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <Sparkles size={15} color={colors.accent} />
      <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>{coins}</Text>
    </View>
  );
}

export function AppHeader({ title, coins, onBack }: { title: string; coins?: number; onBack?: () => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 12,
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
          <Text style={{ color: colors.primary, fontSize: 16, fontFamily: 'Inter_600SemiBold' }}>Back</Text>
        </Pressable>
      ) : (
        <View style={{ minWidth: 64, minHeight: 44, justifyContent: 'center' }}><BrandMark size={44} framed /></View>
      )}
      <Text
        numberOfLines={1}
        style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 20, flex: 1, textAlign: 'center' }}
      >
        {title}
      </Text>
      {coins !== undefined ? <CoinPill coins={coins} /> : <View style={{ minWidth: 64, minHeight: 44 }} />}
    </View>
  );
}

export function OfflineBanner() {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.accent, paddingVertical: 7, paddingHorizontal: 16 }}>
      <Text style={{ color: '#061C1A', textAlign: 'center', fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>
        Offline - showing saved data
      </Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useTheme();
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
  action?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
      <MapPin color={colors.primary} size={30} />
      <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 18 }}>{title}</Text>
      <Text style={{ color: colors.muted, textAlign: 'center' }}>{message}</Text>
      {action}
    </View>
  );
}

export function DestinationCard({ item, onPress }: { item: Destination; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name} destination`}
      style={({ pressed }) => [
        { height: 212, borderRadius: 20, overflow: 'hidden', marginBottom: 14, transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}
    >
      <Image
        source={item.cover_url ? { uri: item.cover_url } : undefined}
        style={{ width: '100%', height: '100%', position: 'absolute' }}
        contentFit="cover"
        cachePolicy="memory-disk"
        placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
      />
      <LinearGradient
        colors={['transparent', 'rgba(6,28,26,0.92)']}
        style={{ flex: 1, justifyContent: 'flex-end', padding: 14 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontFamily: 'Poppins_600SemiBold', fontSize: 18 }}>{item.name}</Text>
            <Text style={{ color: '#D1FAE5', marginTop: 2, textTransform: 'capitalize' }}>{item.terrain}</Text>
          </View>
          {item.unlocked ? (
            <View style={{ backgroundColor: '#4ADE80', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99 }}>
              <Text style={{ color: '#061C1A', fontSize: 11, fontFamily: 'Inter_600SemiBold' }}>Unlocked</Text>
            </View>
          ) : (
            <View
              style={{
                backgroundColor: colors.accent,
                paddingHorizontal: 9,
                paddingVertical: 5,
                borderRadius: 99,
                flexDirection: 'row',
                gap: 4,
              }}
            >
              <LockKeyhole size={13} color="#061C1A" />
              <Text style={{ color: '#061C1A', fontSize: 11, fontFamily: 'Inter_600SemiBold' }}>{item.unlock_cost} coins</Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export function SpotCard({ spot, onDirections }: { spot: Spot; onDirections: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ marginBottom: 12 }}>
      <Text style={{ color: colors.primary, textTransform: 'capitalize', fontSize: 12, fontFamily: 'Inter_600SemiBold' }}>
        {spot.category}
      </Text>
      <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17, marginTop: 5 }}>{spot.name}</Text>
      <Text style={{ color: colors.muted, lineHeight: 20, marginTop: 5 }}>{spot.description}</Text>
      <Button variant="secondary" onPress={onDirections} style={{ marginTop: 12, minHeight: 42 }}>
        <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
          <MapPin size={16} color={colors.primary} />
          <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>Directions</Text>
          <ChevronRight size={16} color={colors.muted} />
        </View>
      </Button>
    </Card>
  );
}

export function MeetupCard({ item, onRequest }: { item: Meetup; onRequest: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View>
          <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>
            {item.destination?.name ?? 'Destination'}
          </Text>
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17, marginTop: 4 }}>
            {item.host?.name ?? 'Traveller'} is going
          </Text>
        </View>
        <View style={{ backgroundColor: colors.primary + '20', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 5 }}>
          <Text style={{ color: colors.primary, fontSize: 12, textTransform: 'capitalize' }}>{item.gender_filter}</Text>
        </View>
      </View>
      <Text style={{ color: colors.muted, marginTop: 8 }}>
        Travel date - {new Date(item.travel_date).toLocaleDateString()}
      </Text>
      <Text style={{ color: colors.muted, marginTop: 4 }}>
        {item.seats} seat{item.seats === 1 ? '' : 's'} available
      </Text>
      {item.request_status === 'pending' ? (
        <Button variant="secondary" disabled style={{ marginTop: 12 }}>
          Pending
        </Button>
      ) : item.request_status === 'approved' ? (
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: colors.primary + '18' }}>
          <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>
            Approved - {item.contact_type}: {item.contact_value ?? 'contact available'}
          </Text>
        </View>
      ) : (
        <Button onPress={onRequest} style={{ marginTop: 12 }}>
          Request to join
        </Button>
      )}
    </Card>
  );
}

export function Skeleton() { const { colors } = useTheme(); return <View style={{ height: 120, borderRadius: 20, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, margin: 20, opacity: 0.7 }} />; }

import { useMemo, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme, type ThemeColors } from '@/store/session';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  showClose?: boolean;
};

/** Shared themed bottom-sheet / modal used by the composer, coin wallet and editors. */
export function Sheet({ visible, onClose, title, subtitle, children, showClose = true }: SheetProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} style={StyleSheet.absoluteFill}>
          <BlurView intensity={30} tint={colors.blurTint} style={StyleSheet.absoluteFill} />
          <Pressable onPress={onClose} style={styles.backdrop} accessibilityRole="button" accessibilityLabel="Close sheet" />
        </Animated.View>

        <Animated.View
          entering={reduced ? FadeIn.duration(160) : SlideInDown.springify().damping(20).stiffness(180)}
          exiting={reduced ? FadeOut.duration(140) : SlideOutDown.duration(200)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}
        >
          <View style={styles.handle} />
          {title ? (
            <View style={styles.header}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.title}>{title}</Text>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              {showClose ? (
                <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={styles.closeButton}>
                  <X color={colors.text} size={18} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.scrim,
    },
    sheet: {
      backgroundColor: colors.sheet,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderBottomWidth: 0,
      paddingHorizontal: 20,
      paddingTop: 10,
      maxHeight: '92%',
    },
    handle: {
      alignSelf: 'center',
      width: 44,
      height: 4,
      borderRadius: 99,
      backgroundColor: colors.handle,
      marginBottom: 14,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 16,
    },
    title: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 20,
    },
    subtitle: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      marginTop: 4,
      lineHeight: 19,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 99,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.overlay,
      borderWidth: 1,
      borderColor: colors.border,
    },
  });
}

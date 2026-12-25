import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Coins, LockKeyhole, Sparkles, Ticket } from 'lucide-react-native';
import { Sheet } from '@/components/Sheet';
import { useTheme, type ThemeColors } from '@/store/session';

type CoinSheetProps = {
  visible: boolean;
  onClose: () => void;
  coins?: number;
  unlockedCount?: number;
  title?: string;
};

/** Interactive coin wallet / rewards info sheet opened from the header CoinPill. */
export function CoinSheet({ visible, onClose, coins, unlockedCount = 0, title = 'Coins & Rewards' }: CoinSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle="Your travel wallet on Safarnama.">
      <View style={styles.balanceCard}>
        <View style={styles.balanceIcon}>
          <Sparkles size={22} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.balanceLabel}>Available balance</Text>
          <Text style={styles.balanceValue}>{coins !== undefined ? `${coins} coins` : 'Loading...'}</Text>
        </View>
        <View style={styles.unlockedBadge}>
          <Ticket size={14} color={colors.primary} />
          <Text style={styles.unlockedText}>{unlockedCount} unlocked</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>How coins work</Text>
      <View style={styles.ruleRow}>
        <View style={styles.ruleIcon}>
          <LockKeyhole size={16} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.ruleTitle}>Unlocking a destination costs 2 coins</Text>
          <Text style={styles.ruleBody}>Open a city once and keep its curated spots, local meetups and city stories forever.</Text>
        </View>
      </View>
      <View style={styles.ruleRow}>
        <View style={styles.ruleIcon}>
          <Coins size={16} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.ruleTitle}>Coins stay in your passport</Text>
          <Text style={styles.ruleBody}>Every unlock is tied to your account, across phone and web.</Text>
        </View>
      </View>
    </Sheet>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    balanceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.goldSoft,
      borderColor: colors.goldBorder,
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
    },
    balanceIcon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      backgroundColor: colors.overlay,
      borderWidth: 1,
      borderColor: colors.goldBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    balanceLabel: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
    },
    balanceValue: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 23,
      marginTop: 2,
    },
    unlockedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 6,
    },
    unlockedText: {
      color: colors.primary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
    },
    sectionTitle: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 16,
      marginTop: 22,
      marginBottom: 10,
    },
    ruleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.overlay,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      padding: 13,
      marginBottom: 10,
    },
    ruleIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: colors.overlayStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ruleTitle: {
      color: colors.text,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
    },
    ruleBody: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
      lineHeight: 18,
      marginTop: 3,
    },
  });
}

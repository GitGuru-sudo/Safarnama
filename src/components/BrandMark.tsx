import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/store/session';

type BrandMarkProps = {
  size?: number;
  framed?: boolean;
};

const logo = require('../../assets/brand/logo.svg');

export function BrandMark({ size = 64, framed = false }: BrandMarkProps) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Safarnama - a trail through the mountains"
      style={[
        { width: size, height: size },
        framed && styles.frame,
        framed && {
          borderRadius: size * 0.26,
          padding: size * 0.12,
          backgroundColor: colors.background,
          borderColor: colors.border,
        },
      ]}
    >
      <Image source={logo} style={styles.image} contentFit="contain" cachePolicy="memory-disk" accessible={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 1,
  },
  image: { width: '100%', height: '100%' },
});

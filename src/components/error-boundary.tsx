import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Button, Screen } from '@/components/ui';
import { dark, useTheme, type ThemeColors } from '@/store/session';

type Props = { children: ReactNode };
type State = { error: Error | null };

class Boundary extends Component<Props & { colors: ThemeColors }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {}

  render() {
    if (!this.state.error) return this.props.children;
    const { colors } = this.props;
    return (
      <Screen style={{ justifyContent: 'center', padding: 24 }}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 22, textAlign: 'center' }}>
            Safarnama needs a restart
          </Text>
          <Text style={{ color: colors.muted, textAlign: 'center', marginVertical: 10 }}>
            We hit an unexpected screen error.
          </Text>
          <Button onPress={() => this.setState({ error: null })}>Restart</Button>
        </View>
      </Screen>
    );
  }
}

export function ErrorBoundary({ children }: Props) {
  const { colors } = useThemeSafe();
  return <Boundary colors={colors}>{children}</Boundary>;
}

function useThemeSafe(): { colors: ThemeColors } {
  try {
    return useTheme();
  } catch {
    return { colors: dark };
  }
}

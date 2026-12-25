import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/store/session';

export type DialogButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

type ActiveDialog = {
  title: string;
  message?: string;
  buttons: DialogButton[];
};

type DialogContextValue = {
  showAlert: (title: string, message?: string, buttons?: DialogButton[]) => void;
};

const DialogContext = createContext<DialogContextValue | null>(null);

/**
 * Cross-platform alert helper.
 * Native keeps the system Alert; web gets a themed modal because
 * react-native-web's Alert.alert is a no-op.
 */
export function DialogProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);

  const showAlert = useCallback((title: string, message?: string, buttons?: DialogButton[]) => {
    if (Platform.OS !== 'web') {
      Alert.alert(title, message, buttons);
      return;
    }
    setDialog({
      title,
      message,
      buttons: buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }],
    });
  }, []);

  const dismiss = useCallback(() => setDialog(null), []);

  const value = useMemo(() => ({ showAlert }), [showAlert]);

  return (
    <DialogContext.Provider value={value}>
      {children}
      {Platform.OS === 'web' ? (
        <Modal visible={Boolean(dialog)} transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
          {dialog ? (
            <View style={[styles.backdrop, { backgroundColor: colors.scrim }]}>
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={dismiss}
                accessibilityRole="button"
                accessibilityLabel="Dismiss dialog"
              />
              <View
                accessibilityViewIsModal
                style={[styles.card, { backgroundColor: colors.sheet, borderColor: colors.borderStrong }]}
              >
                <Text accessibilityRole="alert" style={[styles.title, { color: colors.text }]}>
                  {dialog.title}
                </Text>
                {dialog.message ? (
                  <Text style={[styles.message, { color: colors.muted }]}>{dialog.message}</Text>
                ) : null}
                <View style={styles.buttons}>
                  {dialog.buttons.map((button, index) => {
                    const tone = button.style ?? 'default';
                    const isPrimary = tone === 'default';
                    const isDestructive = tone === 'destructive';
                    const backgroundColor = isPrimary
                      ? colors.primary
                      : isDestructive
                        ? colors.dangerSoft
                        : colors.overlay;
                    const borderColor = isPrimary
                      ? colors.primary
                      : isDestructive
                        ? colors.dangerBorder
                        : colors.border;
                    const textColor = isPrimary
                      ? colors.onPrimary
                      : isDestructive
                        ? colors.danger
                        : colors.text;
                    return (
                      <Pressable
                        key={`${button.text}-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={button.text}
                        onPress={() => {
                          setDialog(null);
                          button.onPress?.();
                        }}
                        style={({ pressed }) => [
                          styles.button,
                          { backgroundColor, borderColor, opacity: pressed ? 0.8 : 1 },
                        ]}
                      >
                        <Text style={[styles.buttonText, { color: textColor }]}>{button.text}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}
        </Modal>
      ) : null}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const value = useContext(DialogContext);
  if (!value) throw new Error('DialogProvider missing');
  return value;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
  },
  title: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 21,
    lineHeight: 28,
  },
  message: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  buttons: {
    gap: 9,
    marginTop: 20,
  },
  button: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  buttonText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    textAlign: 'center',
  },
});

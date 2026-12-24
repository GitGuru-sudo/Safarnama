import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  Animated,
  Easing,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import LottieView from 'lottie-react-native';
import { useTheme } from '@/store/session';
import { Button, Card, Screen } from '@/components/ui';
import { BrandMark } from '@/components/BrandMark';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errorMapper';
import { withRetry } from '@/lib/request';

WebBrowser.maybeCompleteAuthSession();

const confettiSource = require('../assets/lottie/confetti.json');
const loadingSource = require('../assets/lottie/loading.json');
const travelSource = require('../assets/lottie/travel.json');

const ONLINE_COUNT = 1248;
const SUCCESS_DELAY_MS = 1100;
const BORDER_COLOR = 'rgba(148, 163, 184, 0.28)';
const MUTED_COLOR = '#94A3B8';
const DARK_TEXT = '#061C1A';

type Mode = 'login' | 'signup';
type BusyAction = 'credentials' | 'google' | 'reset' | null;
type MessageTone = 'error' | 'info';

async function hapticImpact(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(style);
  } catch {
    // Haptics are a nice-to-have and can be unavailable on some devices.
  }
}

function getPasswordStrength(value: string) {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value)) score += 1;
  if (/[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
}

function getStrengthMeta(score: number) {
  if (score >= 5) return { label: 'Excellent', color: '#22C55E' };
  if (score === 4) return { label: 'Strong', color: '#4ADE80' };
  if (score === 3) return { label: 'Good', color: '#FACC15' };
  if (score === 2) return { label: 'Fair', color: '#FB923C' };
  return { label: 'Weak', color: '#F87171' };
}

function ScalePress({
  children,
  style,
  containerStyle,
  haptic = true,
  disabled,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  haptic?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!disabled) {
      if (haptic) void hapticImpact();
      Animated.spring(scale, {
        toValue: 0.96,
        friction: 7,
        tension: 140,
        useNativeDriver: true,
      }).start();
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();
    onPressOut?.(event);
  };

  return (
    <Animated.View
      style={[
        containerStyle,
        disabled ? { opacity: 0.6 } : null,
        { transform: [{ scale }] },
      ]}
    >
      <Pressable
        {...props}
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

function AnimatedButton({ children, disabled, loading, ...props }: ComponentProps<typeof Button>) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled || loading) return;
    void hapticImpact();
    Animated.spring(scale, {
      toValue: 0.97,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Button
        {...props}
        disabled={disabled}
        loading={loading}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        {children}
      </Button>
    </Animated.View>
  );
}

function ButtonSpinner() {
  return (
    <LottieView
      source={loadingSource}
      autoPlay
      loop
      style={styles.buttonSpinner}
      webStyle={{ width: 26, height: 26 }}
    />
  );
}

export default function AuthScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const accent = colors.primary;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState<BusyAction>(null);
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState<MessageTone>('error');
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [success, setSuccess] = useState(false);

  // Entrance animation
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(28)).current;
  const scaleAnim = useRef(new Animated.Value(0.96)).current;

  // Small loop animations
  const onlinePulse = useRef(new Animated.Value(1)).current;
  const strengthProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [fadeAnim, slideAnim, scaleAnim]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(onlinePulse, {
          toValue: 0.35,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(onlinePulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [onlinePulse]);

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const strengthMeta = getStrengthMeta(passwordStrength);

  useEffect(() => {
    Animated.timing(strengthProgress, {
      toValue: password ? passwordStrength : 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [password, passwordStrength, strengthProgress]);

  // Give the confetti a moment to pop before moving into the app.
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => {
      router.replace('/');
    }, SUCCESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [success, router]);

  const showMessage = useCallback((text: string, tone: MessageTone = 'error') => {
    setMessage(text);
    setMessageTone(tone);
  }, []);

  const celebrate = useCallback(() => {
    setShowConfetti(true);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    setSuccess(true);
  }, []);

  const switchMode = (nextMode: Mode) => {
    if (busy) return;
    setMode(nextMode);
    setMessage('');
  };

  const submit = async () => {
    if (busy) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      showMessage('Email and password are required');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      showMessage('Enter a valid email address.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      showMessage('Password must be at least 6 characters.');
      return;
    }

    setBusy('credentials');
    setMessage('');
    let didSucceed = false;

    try {
      const result =
        mode === 'login'
          ? await withRetry(
              () => supabase.auth.signInWithPassword({ email: trimmedEmail, password }),
              { idempotent: false },
            )
          : await withRetry(
              () => supabase.auth.signUp({ email: trimmedEmail, password }),
              { idempotent: false },
            );

      if (result.error) throw result.error;

      if (mode === 'signup' && !result.data.session) {
        showMessage('Account created! Check your email to confirm, then sign in.', 'info');
        setMode('login');
        return;
      }

      didSucceed = true;
      celebrate();
    } catch (error) {
      showMessage(friendlyError(error));
    } finally {
      if (!didSucceed) setBusy(null);
    }
  };

  const forgotPassword = async () => {
    if (busy) return;
    const trimmedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      showMessage('Enter your email above, then tap Forgot password.');
      return;
    }

    setBusy('reset');
    setMessage('');
    try {
      const redirectTo =
        Platform.OS === 'web'
          ? window.location.origin
          : Linking.createURL('/', { scheme: 'safarnama' });
      const { error } = await withRetry(
        () => supabase.auth.resetPasswordForEmail(trimmedEmail, { redirectTo }),
        { idempotent: false },
      );
      if (error) throw error;
      showMessage('Password reset link sent. Check your inbox.', 'info');
    } catch (error) {
      showMessage(friendlyError(error));
    } finally {
      setBusy(null);
    }
  };

  const googleSignIn = async () => {
    if (busy) return;
    setBusy('google');
    setMessage('');
    let didSucceed = false;

    try {
      const redirectTo =
        Platform.OS === 'web'
          ? window.location.origin
          : Linking.createURL('auth/callback', { scheme: 'safarnama' });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });
      if (error) throw error;
      if (Platform.OS === 'web') return;
      if (!data.url) throw new Error('Google sign-in could not be started.');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') {
        showMessage('Google sign-in was cancelled.', 'info');
        return;
      }

      const callbackUrl = new URL(result.url);
      const code = callbackUrl.searchParams.get('code');
      if (!code) {
        throw new Error(
          callbackUrl.searchParams.get('error_description') ?? 'Google sign-in could not be completed.',
        );
      }

      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;

      didSucceed = true;
      celebrate();
    } catch (error) {
      showMessage(friendlyError(error));
    } finally {
      if (!didSucceed) setBusy(null);
    }
  };

  const isBusy = busy !== null;

  return (
    <Screen style={styles.screen}>
      <ImageBackground
        source={{
          uri: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=80',
        }}
        style={styles.background}
        imageStyle={styles.backgroundImage}
      >
        <LinearGradient
          colors={['rgba(11,18,32,0.86)', 'rgba(11,18,32,0.97)']}
          style={styles.gradient}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.flex}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                style={[
                  styles.shell,
                  {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
                  },
                ]}
              >
                <View style={styles.brandRow}>
                  <BrandMark size={64} framed />
                  <View style={styles.brandCopy}>
                    <Text style={styles.brandTitle}>Safarnama</Text>
                    <Text style={styles.brandKicker}>TRAVEL TOGETHER</Text>
                  </View>
                </View>

                <View style={styles.taglineRow}>
                  <Text style={styles.tagline}>
                    Discover the world. Connect with fellow travellers.
                  </Text>
                  <View style={styles.travelArt} pointerEvents="none">
                    <LottieView
                      source={travelSource}
                      autoPlay
                      loop
                      style={styles.travelArt}
                      webStyle={{ width: 58, height: 58 }}
                    />
                  </View>
                </View>

                <Card style={styles.card}>
                  {/* Mode toggle */}
                  <View style={styles.modeRow}>
                    <ScalePress
                      onPress={() => switchMode('login')}
                      disabled={isBusy}
                      accessibilityRole="button"
                      accessibilityState={{ selected: mode === 'login' }}
                      containerStyle={styles.modePress}
                      style={[
                        styles.modeButton,
                        { borderColor: mode === 'login' ? accent : BORDER_COLOR },
                        mode === 'login' && { backgroundColor: accent },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          mode === 'login' && styles.modeTextActive,
                        ]}
                      >
                        Sign in
                      </Text>
                    </ScalePress>

                    <ScalePress
                      onPress={() => switchMode('signup')}
                      disabled={isBusy}
                      accessibilityRole="button"
                      accessibilityState={{ selected: mode === 'signup' }}
                      containerStyle={styles.modePress}
                      style={[
                        styles.modeButton,
                        { borderColor: mode === 'signup' ? accent : BORDER_COLOR },
                        mode === 'signup' && { backgroundColor: accent },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          mode === 'signup' && styles.modeTextActive,
                        ]}
                      >
                        Create account
                      </Text>
                    </ScalePress>
                  </View>

                  <View style={styles.form}>
                    <View
                      style={[
                        styles.inputWrap,
                        { borderColor: focused === 'email' ? accent : BORDER_COLOR },
                      ]}
                    >
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="Email address"
                        placeholderTextColor="#64748B"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="email"
                        textContentType="emailAddress"
                        returnKeyType="next"
                        editable={!isBusy}
                        onFocus={() => setFocused('email')}
                        onBlur={() => setFocused(null)}
                        style={styles.input}
                        accessibilityLabel="Email address"
                      />
                    </View>

                    <View
                      style={[
                        styles.passwordContainer,
                        { borderColor: focused === 'password' ? accent : BORDER_COLOR },
                      ]}
                    >
                      <TextInput
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Password"
                        placeholderTextColor="#64748B"
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        textContentType={mode === 'login' ? 'password' : 'newPassword'}
                        returnKeyType="done"
                        onSubmitEditing={() => {
                          void submit();
                        }}
                        editable={!isBusy}
                        onFocus={() => setFocused('password')}
                        onBlur={() => setFocused(null)}
                        style={[styles.input, styles.passwordInput]}
                        accessibilityLabel="Password"
                      />
                      <ScalePress
                        onPress={() => setShowPassword((visible) => !visible)}
                        haptic={false}
                        disabled={isBusy}
                        accessibilityRole="button"
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        style={styles.eyeButton}
                      >
                        <Text style={styles.eyeText}>{showPassword ? 'Hide' : 'Show'}</Text>
                      </ScalePress>
                    </View>

                    {mode === 'signup' && password.length > 0 ? (
                      <View style={styles.strengthBlock}>
                        <View style={styles.strengthTrack}>
                          <Animated.View
                            style={[
                              styles.strengthFill,
                              {
                                backgroundColor: strengthMeta.color,
                                width: strengthProgress.interpolate({
                                  inputRange: [0, 5],
                                  outputRange: ['0%', '100%'],
                                }),
                              },
                            ]}
                          />
                        </View>
                        <Text style={[styles.strengthLabel, { color: strengthMeta.color }]}>
                          {strengthMeta.label}
                        </Text>
                      </View>
                    ) : null}

                    {mode === 'login' ? (
                      <ScalePress
                        onPress={() => {
                          void forgotPassword();
                        }}
                        haptic={false}
                        disabled={isBusy}
                        accessibilityRole="link"
                        accessibilityLabel="Forgot password"
                        containerStyle={styles.forgotWrap}
                        style={styles.forgotButton}
                      >
                        <Text style={styles.forgotText}>
                          {busy === 'reset' ? 'Sending reset link...' : 'Forgot password?'}
                        </Text>
                      </ScalePress>
                    ) : null}

                    {message ? (
                      <View
                        style={[
                          styles.messageBox,
                          messageTone === 'error'
                            ? styles.messageError
                            : styles.messageInfo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.messageText,
                            { color: messageTone === 'error' ? '#FCA5A5' : '#5EEAD4' },
                          ]}
                        >
                          {message}
                        </Text>
                      </View>
                    ) : null}

                    <AnimatedButton
                      onPress={() => {
                        void submit();
                      }}
                      loading={busy === 'credentials'}
                      disabled={isBusy && busy !== 'credentials'}
                      style={styles.primaryButton}
                      loadingIndicator={<ButtonSpinner />}
                    >
                      {mode === 'login' ? 'Sign in' : 'Create account'}
                    </AnimatedButton>

                    <AnimatedButton
                      variant="ghost"
                      onPress={() => {
                        void googleSignIn();
                      }}
                      loading={busy === 'google'}
                      disabled={isBusy && busy !== 'google'}
                      style={styles.googleButton}
                      loadingIndicator={<ButtonSpinner />}
                    >
                      <Text style={styles.googleLabel}>Continue with Google</Text>
                    </AnimatedButton>

                    <ScalePress
                      onPress={() => router.replace('/onboarding')}
                      disabled={isBusy}
                      accessibilityRole="button"
                      containerStyle={styles.tertiaryWrap}
                      style={styles.tertiaryButton}
                    >
                      <Text style={styles.tertiaryText}>Try without account</Text>
                    </ScalePress>
                  </View>
                </Card>

                <View style={styles.legalWrap}>
                  <Text style={styles.legalText}>
                    By continuing, you agree to our{' '}
                    <Text style={[styles.legalLink, { color: accent }]}>Terms</Text> and{' '}
                    <Text style={[styles.legalLink, { color: accent }]}>Privacy Policy</Text>
                  </Text>
                </View>

                <View style={styles.socialProof}>
                  <Animated.View style={[styles.onlineDot, { opacity: onlinePulse }]} />
                  <Text style={styles.socialProofText}>
                    {ONLINE_COUNT.toLocaleString()} travellers online right now
                  </Text>
                </View>
              </Animated.View>
            </ScrollView>
          </KeyboardAvoidingView>
        </LinearGradient>
      </ImageBackground>

      {showConfetti ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <LottieView
            source={confettiSource}
            autoPlay
            loop={false}
            resizeMode="cover"
            style={styles.confetti}
            webStyle={{ width: '100%', height: '100%' }}
            onAnimationFinish={() => setShowConfetti(false)}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  flex: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  backgroundImage: {
    opacity: 0.22,
  },
  gradient: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 52,
    paddingBottom: 32,
  },
  shell: {
    width: '100%',
    maxWidth: 460,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  brandCopy: {
    flex: 1,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 34,
    letterSpacing: -0.6,
  },
  brandKicker: {
    color: '#5EEAD4',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    letterSpacing: 2.2,
    marginTop: 2,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
    gap: 8,
  },
  tagline: {
    flex: 1,
    color: '#D1FAE5',
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    lineHeight: 23,
  },
  travelArt: {
    width: 58,
    height: 58,
  },
  card: {
    borderRadius: 24,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    backgroundColor: 'rgba(17, 26, 46, 0.86)',
    padding: 20,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  modePress: {
    flex: 1,
  },
  modeButton: {
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
  },
  modeText: {
    color: MUTED_COLOR,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
  modeTextActive: {
    color: DARK_TEXT,
  },
  form: {
    gap: 14,
  },
  inputWrap: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderRadius: 16,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderRadius: 16,
  },
  input: {
    color: '#FFFFFF',
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 15,
    outlineWidth: 0,
  },
  passwordInput: {
    flex: 1,
  },
  eyeButton: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeText: {
    color: '#2DD4BF',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  strengthBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  strengthTrack: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(148, 163, 184, 0.22)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 999,
  },
  strengthLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    minWidth: 58,
    textAlign: 'right',
  },
  forgotWrap: {
    alignSelf: 'flex-end',
  },
  forgotButton: {
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  forgotText: {
    color: MUTED_COLOR,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  messageBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  messageError: {
    backgroundColor: 'rgba(248, 113, 113, 0.10)',
    borderColor: 'rgba(248, 113, 113, 0.28)',
  },
  messageInfo: {
    backgroundColor: 'rgba(45, 212, 191, 0.10)',
    borderColor: 'rgba(45, 212, 191, 0.28)',
  },
  messageText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  primaryButton: {
    height: 52,
    borderRadius: 16,
  },
  googleButton: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  googleLabel: {
    color: '#F8FAFC',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
  },
  buttonSpinner: {
    width: 26,
    height: 26,
  },
  tertiaryWrap: {
    alignSelf: 'center',
  },
  tertiaryButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tertiaryText: {
    color: MUTED_COLOR,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  legalWrap: {
    paddingHorizontal: 10,
    marginTop: 22,
  },
  legalText: {
    color: '#64748B',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  legalLink: {
    textDecorationLine: 'underline',
  },
  socialProof: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  socialProofText: {
    color: MUTED_COLOR,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
  confetti: {
    width: '100%',
    height: '100%',
  },
});

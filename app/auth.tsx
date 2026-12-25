import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import LottieView from 'lottie-react-native';
import { Lock, Mail } from 'lucide-react-native';
import { useTheme, type ThemeColors } from '@/store/session';
import { Button, Screen } from '@/components/ui';
import { BrandMark } from '@/components/BrandMark';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errorMapper';
import { withRetry } from '@/lib/request';
import { hapticError, hapticSelection, hapticSuccess, SPRING_SNAPPY } from '@/lib/motion';

WebBrowser.maybeCompleteAuthSession();

const confettiSource = require('../assets/lottie/confetti.json');
const travelSource = require('../assets/lottie/travel.json');

const SUCCESS_DELAY_MS = 1100;

type Mode = 'login' | 'signup';
type BusyAction = 'credentials' | 'google' | 'reset' | null;
type MessageTone = 'error' | 'info';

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

function getStrengthMeta(score: number, colors: ThemeColors) {
  if (score >= 5) return { label: 'Excellent', color: colors.success };
  if (score === 4) return { label: 'Strong', color: colors.success };
  if (score === 3) return { label: 'Good', color: colors.gold };
  if (score === 2) return { label: 'Fair', color: colors.accent };
  return { label: 'Weak', color: colors.danger };
}

export default function AuthScreen() {
  const router = useRouter();
  const { colors, session } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();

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
  const [trackWidth, setTrackWidth] = useState(0);
  const [strengthTrackWidth, setStrengthTrackWidth] = useState(0);

  const shake = useSharedValue(0);
  const modeAnim = useSharedValue(0);
  const emailFocus = useSharedValue(0);
  const passwordFocus = useSharedValue(0);
  const strengthWidth = useSharedValue(0);

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const strengthMeta = getStrengthMeta(passwordStrength, colors);
  const pillWidth = trackWidth > 0 ? (trackWidth - 8) / 2 : 0;

  useEffect(() => {
    modeAnim.value = reduced ? (mode === 'signup' ? 1 : 0) : withSpring(mode === 'signup' ? 1 : 0, SPRING_SNAPPY);
  }, [mode, modeAnim, reduced]);

  useEffect(() => {
    emailFocus.value = withTiming(focused === 'email' ? 1 : 0, { duration: 180, easing: Easing.out(Easing.quad) });
  }, [emailFocus, focused]);

  useEffect(() => {
    passwordFocus.value = withTiming(focused === 'password' ? 1 : 0, { duration: 180, easing: Easing.out(Easing.quad) });
  }, [focused, passwordFocus]);

  useEffect(() => {
    const target = password ? strengthTrackWidth * (passwordStrength / 5) : 0;
    strengthWidth.value = reduced ? target : withTiming(target, { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [password, passwordStrength, reduced, strengthTrackWidth, strengthWidth]);

  // Give the confetti a moment to pop before moving into the app.
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => {
      router.replace('/');
    }, SUCCESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [success, router]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const modePillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: modeAnim.value * pillWidth }] }));
  const emailBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(emailFocus.value, [0, 1], [colors.inputBorder, colors.primary]),
  }));
  const passwordBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(passwordFocus.value, [0, 1], [colors.inputBorder, colors.primary]),
  }));
  const strengthFillStyle = useAnimatedStyle(() => ({ width: strengthWidth.value }));

  const showMessage = useCallback((text: string, tone: MessageTone = 'error') => {
    setMessage(text);
    setMessageTone(tone);
  }, []);

  const triggerError = useCallback(
    (text: string) => {
      showMessage(text, 'error');
      void hapticError();
      if (reduced) return;
      shake.value = withSequence(
        withTiming(-7, { duration: 50 }),
        withTiming(7, { duration: 50 }),
        withTiming(-4, { duration: 50 }),
        withTiming(4, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      );
    },
    [reduced, shake, showMessage],
  );

  const celebrate = useCallback(() => {
    setShowConfetti(true);
    void hapticSuccess();
    setSuccess(true);
  }, []);

  const switchMode = (nextMode: Mode) => {
    if (busy) return;
    if (nextMode === mode) return;
    void hapticSelection();
    setMode(nextMode);
    setMessage('');
  };

  const submit = async () => {
    if (busy) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      triggerError('Email and password are required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      triggerError('Enter a valid email address.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      triggerError('Password must be at least 6 characters.');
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
      triggerError(friendlyError(error));
    } finally {
      if (!didSucceed) setBusy(null);
    }
  };

  const forgotPassword = async () => {
    if (busy) return;
    const trimmedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      triggerError('Enter your email above, then tap Forgot password.');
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
      triggerError(friendlyError(error));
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
      triggerError(friendlyError(error));
    } finally {
      if (!didSucceed) setBusy(null);
    }
  };

  if (session) return <Redirect href="/" />;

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
          colors={[colors.authGradientStart, colors.authGradientEnd]}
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
              <Animated.View entering={FadeIn.duration(320)} style={styles.shell}>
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
                      speed={reduced ? 0 : 1}
                      style={styles.travelArt}
                      webStyle={{ width: 58, height: 58 }}
                    />
                  </View>
                </View>

                <View style={styles.card}>
                  <Animated.View style={shakeStyle}>
                    <View
                      style={styles.modeTrack}
                      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
                      accessibilityRole="tablist"
                    >
                      <Animated.View
                        style={[
                          styles.modePill,
                          { width: pillWidth },
                          modePillStyle,
                        ]}
                      />
                      <Pressable
                        onPress={() => switchMode('login')}
                        disabled={isBusy}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: mode === 'login' }}
                        style={styles.modeButton}
                      >
                        <Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>
                          Sign in
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => switchMode('signup')}
                        disabled={isBusy}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: mode === 'signup' }}
                        style={styles.modeButton}
                      >
                        <Text style={[styles.modeText, mode === 'signup' && styles.modeTextActive]}>
                          Create account
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.form}>
                      <Animated.View style={[styles.inputWrap, emailBorderStyle]}>
                        <Mail size={18} color={focused === 'email' ? colors.primary : colors.muted} />
                        <TextInput
                          value={email}
                          onChangeText={setEmail}
                          placeholder="Email address"
                          placeholderTextColor={colors.placeholder}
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
                      </Animated.View>

                      <Animated.View style={[styles.inputWrap, passwordBorderStyle]}>
                        <Lock
                          size={18}
                          color={focused === 'password' ? colors.primary : colors.muted}
                        />
                        <TextInput
                          value={password}
                          onChangeText={setPassword}
                          placeholder="Password"
                          placeholderTextColor={colors.placeholder}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          textContentType={mode === 'login' ? 'password' : 'newPassword'}
                          returnKeyType="done"
                          onSubmitEditing={() => void submit()}
                          editable={!isBusy}
                          onFocus={() => setFocused('password')}
                          onBlur={() => setFocused(null)}
                          style={styles.input}
                          accessibilityLabel="Password"
                        />
                        <Pressable
                          onPress={() => setShowPassword((visible) => !visible)}
                          disabled={isBusy}
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                          hitSlop={8}
                          style={styles.eyeButton}
                        >
                          <Text style={styles.eyeText}>{showPassword ? 'Hide' : 'Show'}</Text>
                        </Pressable>
                      </Animated.View>

                      {mode === 'signup' && password.length > 0 ? (
                        <View style={styles.strengthBlock}>
                          <View
                            style={styles.strengthTrack}
                            onLayout={(event) => setStrengthTrackWidth(event.nativeEvent.layout.width)}
                          >
                            <Animated.View
                              style={[
                                styles.strengthFill,
                                { backgroundColor: strengthMeta.color },
                                strengthFillStyle,
                              ]}
                            />
                          </View>
                          <Text style={[styles.strengthLabel, { color: strengthMeta.color }]}>
                            {strengthMeta.label}
                          </Text>
                        </View>
                      ) : null}

                      {mode === 'login' ? (
                        <Pressable
                          onPress={() => void forgotPassword()}
                          disabled={isBusy}
                          accessibilityRole="link"
                          accessibilityLabel="Forgot password"
                          hitSlop={8}
                          style={styles.forgotButton}
                        >
                          <Text style={styles.forgotText}>
                            {busy === 'reset' ? 'Sending reset link...' : 'Forgot password?'}
                          </Text>
                        </Pressable>
                      ) : null}

                      {message ? (
                        <View
                          accessibilityRole="alert"
                          style={[
                            styles.messageBox,
                            messageTone === 'error' ? styles.messageError : styles.messageInfo,
                          ]}
                        >
                          <Text
                            style={[
                              styles.messageText,
                              { color: messageTone === 'error' ? colors.danger : colors.primary },
                            ]}
                          >
                            {message}
                          </Text>
                        </View>
                      ) : null}

                      <Button
                        onPress={() => void submit()}
                        loading={busy === 'credentials'}
                        loadingLabel={mode === 'login' ? 'Connecting...' : 'Creating account...'}
                        disabled={isBusy && busy !== 'credentials'}
                        style={styles.primaryButton}
                      >
                        {mode === 'login' ? 'Sign in' : 'Create account'}
                      </Button>

                      <Button
                        variant="secondary"
                        onPress={() => void googleSignIn()}
                        loading={busy === 'google'}
                        loadingLabel="Connecting..."
                        disabled={isBusy && busy !== 'google'}
                        style={styles.googleButton}
                      >
                        Continue with Google
                      </Button>
                    </View>
                  </Animated.View>
                </View>

                <View style={styles.legalWrap}>
                  <Text style={styles.legalText}>
                    By continuing, you agree to our{' '}
                    <Text style={[styles.legalLink, { color: colors.primary }]}>Terms</Text> and{' '}
                    <Text style={[styles.legalLink, { color: colors.primary }]}>Privacy Policy</Text>
                  </Text>
                </View>

                <View style={styles.valueStrip}>
                  <View style={styles.valueDot} />
                  <Text style={styles.valueText}>
                    Verified traveller circles · Curated local spots · Zero spam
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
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
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 34,
      letterSpacing: -0.6,
    },
    brandKicker: {
      color: colors.accent,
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
      color: colors.muted,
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
      borderColor: colors.glassBorder,
      borderWidth: 1,
      backgroundColor: colors.glass,
      padding: 20,
    },
    modeTrack: {
      flexDirection: 'row',
      height: 46,
      borderRadius: 999,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      padding: 4,
      position: 'relative',
      marginBottom: 22,
    },
    modePill: {
      position: 'absolute',
      top: 4,
      bottom: 4,
      left: 4,
      borderRadius: 999,
      backgroundColor: colors.primary,
    },
    modeButton: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1,
    },
    modeText: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
    },
    modeTextActive: {
      color: colors.onPrimary,
    },
    form: {
      gap: 14,
    },
    inputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.input,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      gap: 10,
    },
    input: {
      flex: 1,
      color: colors.text,
      fontFamily: 'Inter_400Regular',
      fontSize: 16,
      paddingVertical: 15,
      outlineWidth: 0,
    },
    eyeButton: {
      paddingVertical: 8,
      paddingHorizontal: 2,
    },
    eyeText: {
      color: colors.primary,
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
      backgroundColor: colors.border,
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
    forgotButton: {
      alignSelf: 'flex-end',
      paddingVertical: 2,
      paddingHorizontal: 2,
    },
    forgotText: {
      color: colors.muted,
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
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder,
    },
    messageInfo: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primaryBorder,
    },
    messageText: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      lineHeight: 18,
    },
    primaryButton: {
      minHeight: 52,
      borderRadius: 16,
    },
    googleButton: {
      minHeight: 52,
      borderRadius: 16,
      borderColor: colors.borderStrong,
      backgroundColor: colors.overlay,
    },
    legalWrap: {
      paddingHorizontal: 10,
      marginTop: 22,
    },
    legalText: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
      lineHeight: 18,
      textAlign: 'center',
    },
    legalLink: {
      textDecorationLine: 'underline',
    },
    valueStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 18,
      paddingHorizontal: 8,
    },
    valueDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.primary,
    },
    valueText: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
      lineHeight: 18,
      flexShrink: 1,
      textAlign: 'center',
    },
    confetti: {
      width: '100%',
      height: '100%',
    },
  });
}

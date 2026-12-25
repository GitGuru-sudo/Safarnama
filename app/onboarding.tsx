import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import Animated, {
  Easing,
  FadeIn,
  Layout,
  SlideInLeft,
  SlideInRight,
  SlideOutLeft,
  SlideOutRight,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
  Heart,
  Mountain,
  Rocket,
  Sparkles,
  Turtle,
  User,
  Users,
  Waves,
  Zap,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errorMapper';
import { isProfileComplete } from '@/lib/formatters';
import { withRetry } from '@/lib/request';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { Button, Screen } from '@/components/ui';
import { useSession, useTheme } from '@/store/session';
import { hapticImpact, hapticSelection, SPRING_BOUNCY, SPRING_SNAPPY } from '@/lib/motion';
import type {
  MeetPreference,
  Profession,
  Terrain,
  TravelCompany,
  TravelFrequency,
  TravelPace,
} from '@/types/db';

type Choice = { value: string; label: string; hint: string };
type FormState = {
  name: string;
  age: string;
  profession: Profession | null;
  terrain: Terrain | null;
  pace: TravelPace | null;
  company: TravelCompany | null;
  frequency: TravelFrequency | null;
  meet: MeetPreference | null;
};
type StepKey = keyof FormState;

const initialForm: FormState = {
  name: '',
  age: '',
  profession: null,
  terrain: null,
  pace: null,
  company: null,
  frequency: null,
  meet: null,
};

const steps: Array<{ title: string; subtitle: string; key: StepKey; choices?: Choice[] }> = [
  {
    title: 'What should we call you?',
    subtitle: 'A first name makes every meetup feel warmer.',
    key: 'name',
  },
  {
    title: 'How old are you?',
    subtitle: 'Safarnama is a community for adults aged 18 and above.',
    key: 'age',
  },
  {
    title: 'What keeps you busy?',
    subtitle: 'Your answer helps us introduce you naturally.',
    key: 'profession',
    choices: [
      { value: 'working', label: 'Working', hint: 'Building a career' },
      { value: 'student', label: 'College student', hint: 'Learning and exploring' },
      { value: 'self_employed', label: 'Self-employed', hint: 'Making my own path' },
      { value: 'other', label: 'Something else', hint: 'I will tell you later' },
    ],
  },
  {
    title: 'What kind of places pull you in?',
    subtitle: 'We will put your terrain first on Explore.',
    key: 'terrain',
    choices: [
      { value: 'mountains', label: 'Mountains', hint: 'Trails, peaks and cold air' },
      { value: 'beach', label: 'Beach', hint: 'Sunsets, shores and slow mornings' },
      { value: 'city', label: 'City', hint: 'Food, culture and street life' },
    ],
  },
  {
    title: 'What is your travel pace?',
    subtitle: 'Tell us how you like a day to unfold.',
    key: 'pace',
    choices: [
      { value: 'slow', label: 'Slow and local', hint: 'Fewer places, deeper moments' },
      { value: 'balanced', label: 'A little of everything', hint: 'The balanced route' },
      { value: 'fast', label: 'See it all', hint: 'Full days and new stories' },
    ],
  },
  {
    title: 'Who do you usually travel with?',
    subtitle: 'This only shapes better suggestions.',
    key: 'company',
    choices: [
      { value: 'solo', label: 'Mostly solo', hint: 'I find my people on the road' },
      { value: 'friends', label: 'With friends', hint: 'The more, the merrier' },
      { value: 'mixed', label: 'It depends', hint: 'Solo sometimes, group sometimes' },
    ],
  },
  {
    title: 'How often do you travel?',
    subtitle: 'There is no right answer.',
    key: 'frequency',
    choices: [
      { value: 'rarely', label: 'Rarely', hint: 'When the right chance appears' },
      { value: 'sometimes', label: 'Sometimes', hint: 'A few trips a year' },
      { value: 'often', label: 'Often', hint: 'Travel is part of my rhythm' },
    ],
  },
  {
    title: 'Who would you like to meet?',
    subtitle: 'You can always change this from your profile.',
    key: 'meet',
    choices: [
      { value: 'male', label: 'Men', hint: 'Show me male travellers' },
      { value: 'female', label: 'Women', hint: 'Show me female travellers' },
      { value: 'mixed', label: 'Everyone', hint: 'Keep the circle open' },
    ],
  },
];

function choiceIcon(key: StepKey, value: string, color: string) {
  const size = 18;
  if (key === 'profession') {
    if (value === 'working') return <Briefcase size={size} color={color} />;
    if (value === 'student') return <GraduationCap size={size} color={color} />;
    if (value === 'self_employed') return <Rocket size={size} color={color} />;
    return <Sparkles size={size} color={color} />;
  }
  if (key === 'terrain') {
    if (value === 'beach') return <Waves size={size} color={color} />;
    if (value === 'city') return <Building2 size={size} color={color} />;
    return <Mountain size={size} color={color} />;
  }
  if (key === 'pace') {
    if (value === 'slow') return <Turtle size={size} color={color} />;
    if (value === 'fast') return <Zap size={size} color={color} />;
    return <Compass size={size} color={color} />;
  }
  if (key === 'company') {
    if (value === 'solo') return <User size={size} color={color} />;
    if (value === 'friends') return <Users size={size} color={color} />;
    return <Sparkles size={size} color={color} />;
  }
  if (key === 'frequency') {
    if (value === 'rarely') return <CalendarDays size={size} color={color} />;
    if (value === 'often') return <Rocket size={size} color={color} />;
    return <Compass size={size} color={color} />;
  }
  if (value === 'male') return <User size={size} color={color} />;
  if (value === 'female') return <Heart size={size} color={color} />;
  return <Users size={size} color={color} />;
}

export default function Onboarding() {
  const { session, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  return <OnboardingFlow />;
}

function OnboardingFlow() {
  const router = useRouter();
  const { user, profile, setProfile, signOut } = useSession();
  const { colors } = useTheme();
  const editingProfile = isProfileComplete(profile);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [form, setForm] = useState<FormState>(initialForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);

  const progressWidth = useSharedValue(0);
  const errorNudge = useSharedValue(0);

  const current = steps[step] ?? steps[0]!;
  const isLast = step === steps.length - 1;

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name ?? '',
        age: profile.age ? String(profile.age) : '',
        profession: profile.profession ?? null,
        terrain: profile.terrain ?? null,
        pace: profile.travel_pace ?? null,
        company: profile.travel_company ?? null,
        frequency: profile.travel_frequency ?? null,
        meet: profile.meet_pref ?? null,
      });
    }
  }, [profile]);

  useEffect(() => {
    if (trackWidth <= 0) return;
    const target = (trackWidth * (step + 1)) / steps.length;
    progressWidth.value = reduced
      ? target
      : withSpring(target, { damping: 18, stiffness: 190 });
  }, [progressWidth, reduced, step, steps.length, trackWidth]);

  const progressStyle = useAnimatedStyle(() => ({ width: progressWidth.value }));
  const nudgeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: errorNudge.value }] }));

  const setValue = (value: string) =>
    setForm((previous) => ({ ...previous, [current.key]: value }));

  const validate = (): string | null => {
    const value = form[current.key];
    if (current.key === 'name' && form.name.trim().length < 2) {
      return 'Add a name with at least 2 letters.';
    }
    if (current.key === 'age' && (!/^\d+$/.test(form.age) || Number(form.age) < 18)) {
      return 'You must be 18 or older to continue.';
    }
    if (current.choices && !value) return 'Choose one option to continue.';
    return null;
  };

  const showError = (message: string) => {
    setError(message);
    void hapticImpact();
    if (reduced) return;
    errorNudge.value = withSequence(
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 45 }),
      withTiming(-3, { duration: 45 }),
      withTiming(0, { duration: 45 }),
    );
  };

  const next = async () => {
    if (busy) return;
    const validationError = validate();
    if (validationError) {
      showError(validationError);
      return;
    }
    setError('');
    void hapticSelection();
    if (step < steps.length - 1) {
      setDirection('forward');
      setStep((previous) => previous + 1);
      return;
    }
    if (!user) {
      router.replace('/auth');
      return;
    }
    setBusy(true);
    try {
      const { data, error: updateError } = await withRetry(
        () =>
          supabase
            .from('profiles')
            .update({
              name: form.name.trim(),
              age: Number(form.age),
              terrain: form.terrain,
              meet_pref: form.meet,
              profession: form.profession,
              travel_pace: form.pace,
              travel_company: form.company,
              travel_frequency: form.frequency,
            })
            .eq('id', user.id)
            .select(
              'id,name,age,terrain,meet_pref,profession,travel_pace,travel_company,travel_frequency,coins',
            )
            .single(),
        { idempotent: false },
      );
      if (updateError) throw updateError;
      setProfile(data);
      router.replace('/(tabs)/explore');
    } catch (cause) {
      showError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (busy) return;
    setError('');
    if (step === 0) {
      if (editingProfile) {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/profile');
      } else {
        void signOut();
      }
      return;
    }
    void hapticSelection();
    setDirection('back');
    setStep((previous) => previous - 1);
  };

  const stepEntering = reduced
    ? FadeIn.duration(160)
    : direction === 'forward'
      ? SlideInRight.duration(260).easing(Easing.out(Easing.cubic))
      : SlideInLeft.duration(260).easing(Easing.out(Easing.cubic));
  const stepExiting = reduced
    ? undefined
    : direction === 'forward'
      ? SlideOutLeft.duration(200)
      : SlideOutRight.duration(200);

  const choices = useMemo(() => current.choices ?? [], [current.choices]);

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 24 }}>
              Your travel profile
            </Text>
            <View
              style={{
                backgroundColor: colors.saffronSoft,
                borderRadius: 99,
                paddingHorizontal: 11,
                paddingVertical: 6,
              }}
            >
              <Text
                style={{
                  color: colors.saffron,
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12,
                }}
              >
                Step {step + 1} of {steps.length}
              </Text>
            </View>
          </View>
          <Text style={{ color: colors.muted, fontFamily: 'Inter_400Regular', fontSize: 13, marginTop: 5 }}>
            Takes about 2 minutes · You can edit this anytime
          </Text>

          <View
            onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
            style={{
              height: 7,
              backgroundColor: colors.border,
              borderRadius: 99,
              marginTop: 14,
              overflow: 'hidden',
            }}
          >
            <Animated.View
              style={[
                {
                  height: '100%',
                  borderRadius: 99,
                  backgroundColor: colors.primary,
                },
                progressStyle,
              ]}
            />
          </View>

          <Animated.View
            key={`step-${step}`}
            entering={stepEntering}
            exiting={stepExiting}
            layout={reduced ? undefined : Layout.springify().damping(18)}
            style={{ marginTop: 24 }}
          >
            <Animated.View
              style={[
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: 24,
                  padding: 20,
                },
                nudgeStyle,
              ]}
            >
              <Text
                style={{
                  color: colors.text,
                  fontFamily: 'Poppins_600SemiBold',
                  fontSize: 26,
                  lineHeight: 33,
                }}
              >
                {current.title}
              </Text>
              <Text
                style={{
                  color: colors.muted,
                  fontFamily: 'Inter_400Regular',
                  fontSize: 14,
                  lineHeight: 21,
                  marginTop: 8,
                }}
              >
                {current.subtitle}
              </Text>

              {current.key === 'name' ? (
                <TextInput
                  value={form.name}
                  onChangeText={setValue}
                  placeholder="Your name"
                  placeholderTextColor={colors.placeholder}
                  autoCapitalize="words"
                  returnKeyType="next"
                  editable={!busy}
                  style={{
                    color: colors.text,
                    backgroundColor: colors.paperAlt,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: 14,
                    paddingHorizontal: 15,
                    paddingVertical: 13,
                    fontSize: 16,
                    fontFamily: 'Inter_400Regular',
                    marginTop: 22,
                  }}
                />
              ) : current.key === 'age' ? (
                <TextInput
                  value={form.age}
                  onChangeText={setValue}
                  placeholder="Age"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  editable={!busy}
                  style={{
                    color: colors.text,
                    backgroundColor: colors.paperAlt,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: 14,
                    paddingHorizontal: 15,
                    paddingVertical: 13,
                    fontSize: 16,
                    fontFamily: 'Inter_400Regular',
                    marginTop: 22,
                  }}
                />
              ) : (
                <View style={{ gap: 10, marginTop: 22 }}>
                  {choices.map((choice) => (
                    <ChoiceCard
                      key={choice.value}
                      stepKey={current.key}
                      choice={choice}
                      selected={form[current.key] === choice.value}
                      onPress={() => {
                        void hapticSelection();
                        setValue(choice.value);
                        setError('');
                      }}
                      colors={colors}
                    />
                  ))}
                </View>
              )}

              {error ? (
                <View
                  accessibilityRole="alert"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 14,
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.dangerBorder,
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 11,
                    paddingVertical: 9,
                  }}
                >
                  <Text
                    style={{
                      color: colors.danger,
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12,
                      flex: 1,
                    }}
                  >
                    {error}
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          </Animated.View>
        </ScrollView>

        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 18,
            backgroundColor: colors.background,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Button
            variant="secondary"
            onPress={back}
            disabled={busy}
            style={{ flex: 1, minHeight: 52 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <ChevronLeft size={17} color={colors.primary} />
              <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>
                {step === 0 ? (editingProfile ? 'Back' : 'Sign out') : 'Back'}
              </Text>
            </View>
          </Button>
          <Button
            onPress={() => void next()}
            loading={busy}
            loadingLabel="Saving your passport..."
            style={{ flex: 1.4, minHeight: 52 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Text style={{ color: colors.onPrimary, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>
                {isLast ? 'Start exploring' : 'Next'}
              </Text>
              {isLast ? (
                <Check size={17} color={colors.onPrimary} />
              ) : (
                <ChevronRight size={17} color={colors.onPrimary} />
              )}
            </View>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function ChoiceCard({
  stepKey,
  choice,
  selected,
  onPress,
  colors,
}: {
  stepKey: StepKey;
  choice: Choice;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  const reduced = useReducedMotion();
  const pressScale = useSharedValue(1);
  const dotScale = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    dotScale.value = reduced
      ? selected
        ? 1
        : 0
      : withSpring(selected ? 1 : 0, SPRING_BOUNCY);
  }, [dotScale, reduced, selected]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressScale.value }] }));
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: dotScale.value }] }));

  const isFemaleMeet = stepKey === 'meet' && choice.value === 'female';
  const accent = isFemaleMeet ? colors.accent : colors.primary;
  const selectedBg = isFemaleMeet ? colors.accentSoft : colors.primarySoft;
  const selectedIconBg = isFemaleMeet ? colors.accentBorder : colors.primaryBorder;

  return (
    <Animated.View style={cardStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (!reduced) pressScale.value = withSpring(0.98, SPRING_SNAPPY);
        }}
        onPressOut={() => {
          if (!reduced) pressScale.value = withSpring(1, SPRING_SNAPPY);
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        style={{
          borderRadius: 16,
          padding: 14,
          borderWidth: 1,
          borderColor: selected ? accent : colors.border,
          backgroundColor: selected ? selectedBg : colors.paperAlt,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 13,
              backgroundColor: selected ? selectedIconBg : colors.overlay,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {choiceIcon(stepKey, choice.value, selected ? accent : colors.muted)}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
              {choice.label}
            </Text>
            <Text style={{ color: colors.muted, fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 }}>
              {choice.hint}
            </Text>
          </View>
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 99,
              borderWidth: 2,
              borderColor: selected ? accent : colors.borderStrong,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Animated.View
              style={[
                {
                  width: 11,
                  height: 11,
                  borderRadius: 99,
                  backgroundColor: accent,
                },
                dotStyle,
              ]}
            />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { enqueue } from '@/store/outbox';
import { friendlyError } from '@/lib/errorMapper';
import { withRetry } from '@/lib/request';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { Button, Card, AppHeader, Screen, journalBodyStyle, journalInputStyle, journalLabelStyle, JournalPill } from '@/components/ui';
import { useDialog } from '@/components/dialog';
import { isProfileComplete } from '@/lib/formatters';
import { isOnline } from '@/lib/network';
import { useSession, useTheme } from '@/store/session';
import type { ContactType, GenderFilter } from '@/types/db';

const tomorrow = () => {
  const value = new Date();
  value.setDate(value.getDate() + 1);
  value.setHours(12, 0, 0, 0);
  return value;
};

export default function Host() {
  const { session, profile, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <HostScreen />;
}

function HostScreen() {
  const { destinationId } = useLocalSearchParams<{ destinationId?: string }>();
  const router = useRouter();
  const { user } = useSession();
  const { colors, theme } = useTheme();
  const { showAlert } = useDialog();
  const [seats, setSeats] = useState(2);
  const [gender, setGender] = useState<GenderFilter>('any');
  const [contact, setContact] = useState<ContactType>('instagram');
  const [value, setValue] = useState('');
  const [date, setDate] = useState(tomorrow);
  const [draftDate, setDraftDate] = useState(tomorrow);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid = Boolean(destinationId && value.trim().length >= 3 && date.getTime() > Date.now());
  const openPicker = () => {
    setDraftDate(date);
    setShowDatePicker(true);
  };
  const onDateChange = (_event: DateTimePickerEvent, nextDate?: Date) => {
    if (nextDate) setDraftDate(nextDate);
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (nextDate) setDate(nextDate);
    }
  };
  const cancelDate = () => {
    setDraftDate(date);
    setShowDatePicker(false);
  };
  const confirmDate = () => {
    setDate(draftDate);
    setShowDatePicker(false);
  };

  const submit = async () => {
    if (!valid || !user || busy) return;
    setBusy(true);
    setError('');
    const idempotencyKey = Crypto.randomUUID();
    const payload = {
      destinationId: Number(destinationId),
      seats,
      genderFilter: gender,
      contactType: contact,
      contactValue: value.trim(),
      travelDate: date.toISOString(),
      userId: user.id,
    };
    try {
      if (!hasSupabaseConfig || !(await isOnline())) {
        await enqueue({ id: idempotencyKey, kind: 'meetup', payload });
        showAlert('Saved for later', 'Your meetup will publish when you reconnect.');
        router.back();
        return;
      }
      const { error: rpcError } = await withRetry(
        () =>
          supabase.rpc('create_meetup', {
            p_destination: Number(destinationId),
            p_seats: seats,
            p_gender_filter: gender,
            p_contact_type: contact,
            p_contact_value: value.trim(),
            p_travel_date: date.toISOString(),
            p_idempotency_key: idempotencyKey,
          }),
        { idempotent: false },
      );
      if (rpcError) throw rpcError;
      showAlert('Meetup published', 'Travellers can now request a seat.', [{ text: 'Done', onPress: () => router.back() }]);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <AppHeader title="Host a meetup" onBack={() => router.back()} />
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 30, marginTop: 12 }}>Make a plan, find your people.</Text>
          <Text style={[journalBodyStyle(colors), { color: colors.muted, marginTop: 6 }]}>A clear plan makes it easier for the right travellers to join.</Text>
          <Card style={{ marginTop: 20 }}>
            <Text style={journalLabelStyle(colors)}>Seats available</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 }}>
              <Button variant="secondary" onPress={() => setSeats(Math.max(1, seats - 1))} accessibilityLabel="Decrease seats">-</Button>
              <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 24, minWidth: 36, textAlign: 'center' }}>{seats}</Text>
              <Button variant="secondary" onPress={() => setSeats(Math.min(10, seats + 1))} accessibilityLabel="Increase seats">+</Button>
            </View>
            <Text style={[journalLabelStyle(colors), { marginTop: 22 }]}>Who can join?</Text>
            <OptionRow values={[['male', 'Men'], ['female', 'Women'], ['any', 'Everyone']]} selected={gender} onSelect={(item) => setGender(item as GenderFilter)} colors={colors} />
            <Text style={[journalLabelStyle(colors), { marginTop: 22 }]}>Contact preference</Text>
            <OptionRow values={[['instagram', 'Instagram'], ['whatsapp', 'WhatsApp']]} selected={contact} onSelect={(item) => setContact(item as ContactType)} colors={colors} />
            <TextInput
              value={value}
              onChangeText={setValue}
              autoCapitalize="none"
              placeholder={contact === 'instagram' ? 'Your Instagram handle' : 'Your WhatsApp number'}
              placeholderTextColor={colors.muted}
              style={[journalInputStyle(colors), { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, marginTop: 12 }]}
            />
            <Text style={[journalLabelStyle(colors), { marginTop: 22 }]}>Travel date</Text>
            <Pressable
              onPress={openPicker}
              accessibilityRole="button"
              style={{ minHeight: 50, marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 15, justifyContent: 'center' }}
            >
              <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>
                {date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>Tap to change the date</Text>
            </Pressable>
            {showDatePicker && Platform.OS === 'android' ? (
              <DateTimePicker value={draftDate} minimumDate={tomorrow()} mode="date" onChange={onDateChange} />
            ) : null}
            {showDatePicker && Platform.OS === 'ios' ? (
              <View style={{ marginTop: 12, borderRadius: 16, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, overflow: 'hidden' }}>
                <DateTimePicker value={draftDate} minimumDate={tomorrow()} mode="date" display="spinner" onChange={onDateChange} themeVariant={theme === 'dark' ? 'dark' : 'light'} />
                <View style={{ flexDirection: 'row', gap: 10, padding: 12 }}>
                  <Button variant="secondary" onPress={cancelDate} style={{ flex: 1 }}>Cancel</Button>
                  <Button onPress={confirmDate} style={{ flex: 1 }}>Use this date</Button>
                </View>
              </View>
            ) : null}
            {!valid && value.length > 0 ? <Text style={{ color: colors.danger, marginTop: 12 }}>Add a valid contact and choose a future date.</Text> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginTop: 12 }}>{error}</Text> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 }}>
              <JournalPill label="Destination members only" colors={colors} />
              <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>Your contact stays private until someone is approved.</Text>
            </View>
            <Button disabled={!valid || busy} loading={busy} loadingLabel="Publishing meetup..." onPress={() => void submit()} style={{ marginTop: 20 }}>
              Publish meetup
            </Button>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function OptionRow({
  values,
  selected,
  onSelect,
  colors,
}: {
  values: Array<[string, string]>;
  selected: string;
  onSelect: (value: string) => void;
  colors: { text: string; primary: string; onPrimary: string; surface: string; border: string };
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
      {values.map(([value, label]) => (
        <Pressable
          key={value}
          onPress={() => onSelect(value)}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === value }}
          style={{
            flex: 1,
            backgroundColor: selected === value ? colors.primary : colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: 12,
            paddingVertical: 13,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: selected === value ? colors.onPrimary : colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

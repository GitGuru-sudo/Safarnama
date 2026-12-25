import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { decode } from 'base64-arraybuffer';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Camera, ImagePlus, Send, X } from 'lucide-react-native';
import { useTheme, type ThemeColors } from '@/store/session';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { createDestinationPost } from '@/api/data';
import { buildPostImagePath, POST_IMAGE_BUCKET, validateImageAsset, validatePostDraft } from '@/lib/postValidation';
import { friendlyError } from '@/lib/errorMapper';
import { Button } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import type { DestinationPost, PostKind } from '@/types/db';

type PostComposerProps = {
  destinationId: number;
  destinationName?: string;
  userId: string;
  onPublished: (post: DestinationPost) => void;
};

export function PostComposer({ destinationId, destinationName = 'this city', userId, onPublished }: PostComposerProps) {
  const { colors, profile } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<PostKind>('text');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!busy) {
      if (progressTimer.current) {
        clearInterval(progressTimer.current);
        progressTimer.current = null;
      }
      return;
    }
    setUploadProgress((current) => (current > 0 ? current : 6));
    progressTimer.current = setInterval(() => {
      setUploadProgress((current) => {
        if (current >= 88) return current;
        return Math.min(88, current + Math.max(2, Math.round((92 - current) * 0.16)));
      });
    }, 180);
    return () => {
      if (progressTimer.current) {
        clearInterval(progressTimer.current);
        progressTimer.current = null;
      }
    };
  }, [busy]);

  const chooseImage = async () => {
    setError('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Allow photo access to share a city moment.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });
      if (result.canceled) return;
      const picked = result.assets[0];
      if (!picked) return;
      const imageError = validateImageAsset(picked);
      if (imageError) {
        setError(imageError);
        return;
      }
      setAsset(picked);
    } catch (cause) {
      setError(friendlyError(cause));
    }
  };

  const selectKind = (next: PostKind) => {
    setKind(next);
    setError('');
    if (next === 'text') setAsset(null);
  };

  const closeSheet = () => {
    if (busy) return;
    setOpen(false);
    setError('');
  };

  const publish = async () => {
    if (busy) return;
    setError('');

    if (kind === 'photo' && !asset) {
      setError('Choose a photo before publishing.');
      return;
    }
    if (!hasSupabaseConfig) {
      setError('Connect to publish a city journal.');
      return;
    }

    const imagePathForValidation =
      kind === 'photo' && asset
        ? buildPostImagePath(destinationId, userId, Crypto.randomUUID(), asset.mimeType ?? 'image/jpeg')
        : null;
    const draftError = validatePostDraft({
      kind,
      title,
      body,
      imagePath: imagePathForValidation,
    });
    if (draftError) {
      setError(draftError);
      return;
    }

    setBusy(true);
    setUploadProgress(0);
    try {
      let imagePath: string | null = null;
      if (kind === 'photo') {
        if (!asset?.base64) throw new Error('That photo could not be prepared for upload. Try another photo.');
        imagePath = imagePathForValidation ?? buildPostImagePath(destinationId, userId, Crypto.randomUUID(), asset.mimeType ?? 'image/jpeg');
        const { error: uploadError } = await supabase.storage
          .from(POST_IMAGE_BUCKET)
          .upload(imagePath, decode(asset.base64), { contentType: asset.mimeType ?? 'image/jpeg', upsert: false });
        if (uploadError) throw uploadError;
      }

      const created = await createDestinationPost({ destinationId, kind, title, body, imagePath });
      let imageUrl: string | null = null;
      if (imagePath) {
        const signed = await supabase.storage.from(POST_IMAGE_BUCKET).createSignedUrl(imagePath, 60 * 60);
        imageUrl = signed.data?.signedUrl ?? null;
      }
      setUploadProgress(100);
      onPublished({
        ...created,
        image_url: imageUrl,
        author_name: profile?.name ?? 'You',
        author_terrain: profile?.terrain ?? null,
        like_count: 0,
        liked_by_me: false,
      });
      setTitle('');
      setBody('');
      setAsset(null);
      setKind('text');
      setOpen(false);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Share a story or photo from ${destinationName}`}
        style={({ pressed }) => [styles.promptBar, { opacity: pressed ? 0.86 : 1 }]}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(profile?.name?.trim().slice(0, 1) ?? 'Y').toUpperCase()}
          </Text>
        </View>
        <Text numberOfLines={1} style={styles.promptText}>
          Share a story or photo from {destinationName}...
        </Text>
        <View style={styles.cameraButton}>
          <Camera size={18} color={colors.primary} />
        </View>
      </Pressable>

      <Sheet visible={open} onClose={closeSheet} title="Share a city moment" subtitle={`Published to ${destinationName} by travellers who unlocked it.`}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
          <View style={styles.modeTrack}>
            {(['text', 'photo'] as const).map((mode) => {
              const active = kind === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => selectKind(mode)}
                  disabled={busy}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.modePill, active && styles.modePillActive]}
                >
                  <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{mode === 'text' ? 'Note' : 'Photo'}</Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title (optional)"
            placeholderTextColor={colors.placeholder}
            editable={!busy}
            style={styles.titleInput}
          />
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={kind === 'photo' ? 'Add a caption...' : 'What did this city make you feel?'}
            placeholderTextColor={colors.placeholder}
            editable={!busy}
            multiline
            textAlignVertical="top"
            style={styles.bodyInput}
          />

          {kind === 'photo' ? (
            <View style={{ marginTop: 12 }}>
              {asset ? (
                <View style={styles.previewWrap}>
                  <Image source={{ uri: asset.uri }} style={styles.preview} contentFit="cover" transition={220} />
                  <Pressable
                    onPress={() => {
                      if (!busy) setAsset(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Remove photo"
                    hitSlop={8}
                    style={styles.removePhoto}
                  >
                    <X color={colors.onImage} size={16} />
                  </Pressable>
                </View>
              ) : null}

              <Pressable
                onPress={() => void chooseImage()}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.pickerButton, asset ? { marginTop: 10 } : null]}
              >
                <ImagePlus size={17} color={colors.primary} />
                <Text style={styles.pickerLabel}>{asset ? 'Change photo' : 'Choose photo'}</Text>
              </Pressable>

              {busy ? (
                <View style={{ marginTop: 12 }}>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFillWrap, { width: `${uploadProgress}%` }]}>
                      <LinearGradient
                        colors={[colors.primary, colors.accent]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.progressFill}
                      />
                    </View>
                  </View>
                  <Text style={styles.progressLabel}>Uploading {Math.round(uploadProgress)}%</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {error ? (
            <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          <Button
            loading={busy}
            loadingLabel="Publishing story..."
            disabled={busy}
            onPress={() => void publish()}
            style={{ marginTop: 16, minHeight: 52 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Send size={16} color={colors.onPrimary} />
              <Text style={{ color: colors.onPrimary, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>Publish story</Text>
            </View>
          </Button>
        </ScrollView>
      </Sheet>
    </>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    promptBar: {
      height: 64,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 16,
    },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 99,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
    },
    avatarText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
      color: colors.primary,
    },
    promptText: {
      flex: 1,
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
    },
    cameraButton: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
    },
    modeTrack: {
      flexDirection: 'row',
      backgroundColor: colors.input,
      borderRadius: 99,
      padding: 4,
      borderWidth: 1,
      borderColor: colors.inputBorder,
    },
    modePill: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 99,
      alignItems: 'center',
    },
    modePillActive: {
      backgroundColor: colors.primary,
    },
    modeLabel: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
    },
    modeLabelActive: {
      color: colors.onPrimary,
    },
    titleInput: {
      color: colors.text,
      backgroundColor: colors.input,
      borderColor: colors.inputBorder,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      fontFamily: 'Inter_600SemiBold',
      marginTop: 14,
    },
    bodyInput: {
      color: colors.text,
      backgroundColor: colors.input,
      borderColor: colors.inputBorder,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      fontFamily: 'Inter_400Regular',
      minHeight: 112,
      marginTop: 10,
    },
    previewWrap: {
      borderRadius: 16,
      overflow: 'hidden',
      height: 168,
      backgroundColor: colors.input,
    },
    preview: {
      width: '100%',
      height: '100%',
    },
    removePhoto: {
      position: 'absolute',
      top: 8,
      right: 8,
      backgroundColor: colors.imageControl,
      borderRadius: 99,
      padding: 7,
    },
    pickerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.primaryBorder,
      backgroundColor: colors.primarySoft,
    },
    pickerLabel: {
      color: colors.primary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
    },
    progressTrack: {
      height: 5,
      borderRadius: 99,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    progressFillWrap: {
      height: '100%',
      borderRadius: 99,
      overflow: 'hidden',
    },
    progressFill: {
      flex: 1,
    },
    progressLabel: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      marginTop: 7,
    },
    errorText: {
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      marginTop: 12,
      lineHeight: 18,
    },
  });
}

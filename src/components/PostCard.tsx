import { Pressable, Text, View } from 'react-native';
import { Heart, MapPin, MoreHorizontal } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/store/session';
import type { DestinationPost } from '@/types/db';
import { formatPostTime } from '@/lib/postValidation';

export function PostCard({ post, onToggleLike, likeBusy }: { post: DestinationPost; onToggleLike: () => void; likeBusy?: boolean }) {
  const { colors } = useTheme();
  return <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 22, marginBottom: 14, overflow: 'hidden' }}>
    {post.image_url ? <Image source={{ uri: post.image_url }} contentFit="cover" cachePolicy="memory-disk" style={{ width: '100%', height: 220 }} /> : null}
    <View style={{ padding: 16 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}><View style={{ width: 38, height: 38, borderRadius: 99, backgroundColor: colors.primary + '22', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>{(post.author_name || 'T').slice(0, 1).toUpperCase()}</Text></View><View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>{post.author_name || 'Traveller'}</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{formatPostTime(post.created_at)}</Text></View></View><MoreHorizontal size={18} color={colors.muted} /></View>
      {post.title ? <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 19, marginTop: 15 }}>{post.title}</Text> : null}<Text style={{ color: colors.text, lineHeight: 22, marginTop: post.title ? 5 : 15 }}>{post.body}</Text><View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 15, gap: 14 }}><Pressable onPress={onToggleLike} disabled={likeBusy} accessibilityRole="button" accessibilityLabel={post.liked_by_me ? 'Unlike post' : 'Like post'} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, opacity: pressed || likeBusy ? 0.55 : 1, minHeight: 40 })}><Heart size={19} color={post.liked_by_me ? colors.accent : colors.muted} fill={post.liked_by_me ? colors.accent : 'transparent'} /><Text style={{ color: post.liked_by_me ? colors.accent : colors.muted, fontFamily: 'Inter_600SemiBold' }}>{post.like_count}</Text></Pressable><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><MapPin size={15} color={colors.muted} /><Text style={{ color: colors.muted, fontSize: 12 }}>City journal</Text></View></View>
    </View></View>;
}



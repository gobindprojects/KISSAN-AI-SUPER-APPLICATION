import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Modal, Alert, RefreshControl, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Heart, MessageCircle, Share2, Plus, X, BadgeCheck, Play, BookOpen, Pause } from 'lucide-react-native';
import { useStore } from '../../src/store';
import { api } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useRouter } from 'expo-router';

type Tab = 'posts' | 'reels' | 'learn';

const REELS: { title: string; views: string; author: string; url: string; poster: string; emoji: string }[] = [
  {
    title: 'Zero-till wheat sowing',
    views: '12K', author: 'PAU Ludhiana', emoji: '🌾',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    poster: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=400',
  },
  {
    title: 'Drone spraying basics',
    views: '8.2K', author: 'ICAR-IARI', emoji: '🚁',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    poster: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?w=400',
  },
  {
    title: 'Drip irrigation on a budget',
    views: '23K', author: 'Krishi Jagran', emoji: '💧',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    poster: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=400',
  },
];

// Cross-platform reel video: uses native <video> element on web, expo-video on native
function ReelVideoPlayer({ url, playing, poster }: { url: string; playing: boolean; poster?: string }) {
  if (Platform.OS === 'web') {
    // Use plain React.createElement to create a native HTML5 video element on web
    const videoRef = React.useRef<any>(null);
    React.useEffect(() => {
      const v = videoRef.current;
      if (!v) return;
      if (playing) {
        v.muted = false;
        const p = v.play();
        if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); });
      } else {
        v.pause();
      }
    }, [playing]);
    return React.createElement('video', {
      ref: videoRef,
      src: url,
      poster: poster,
      loop: true,
      playsInline: true,
      controls: false,
      preload: 'metadata',
      crossOrigin: 'anonymous',
      style: { width: '100%', aspectRatio: '16/9', backgroundColor: '#000', display: 'block', objectFit: 'cover' },
    });
  }
  // Native fallback — use expo-video
  return <NativeReelPlayer url={url} playing={playing} />;
}

function NativeReelPlayer({ url, playing }: { url: string; playing: boolean }) {
  const player = useVideoPlayer(url, (p) => { p.loop = true; p.muted = false; });
  React.useEffect(() => {
    try { playing ? player.play() : player.pause(); } catch { /* noop */ }
  }, [playing]);
  return (
    <VideoView player={player} style={styles.reelVideo} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} />
  );
}

const COURSES = [
  { title: 'Organic Paddy 101', lessons: 8, by: 'PAU Ludhiana' },
  { title: 'Drone Spraying Basics', lessons: 5, by: 'ICAR-IARI' },
  { title: 'Post-harvest Handling', lessons: 12, by: 'IIHR Bangalore' },
  { title: 'Soil Health for Beginners', lessons: 6, by: 'ICAR-IISS' },
];

export default function Community() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('posts');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('nav.community')}</Text>
      </View>
      <View style={styles.tabs}>
        {(['posts', 'reels', 'learn'] as Tab[]).map((k) => (
          <TouchableOpacity
            key={k}
            style={[styles.tab, tab === k && styles.tabActive]}
            onPress={() => setTab(k)}
            testID={`community-tab-${k}`}
          >
            <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{t(`community.${k}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {tab === 'posts' && <Posts />}
      {tab === 'reels' && <Reels />}
      {tab === 'learn' && <Learn />}
    </SafeAreaView>
  );
}

function Posts() {
  const { t } = useTranslation();
  const { user } = useStore();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState({ text: '', type: 'story' });

  const load = async () => {
    setLoading(true);
    try {
      setPosts(await api.posts());
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const publish = async () => {
    if (!form.text.trim()) return Alert.alert('Empty post');
    try {
      await api.createPost({
        author_id: user?.id || 'anon',
        author_name: user?.name || 'Anonymous',
        village: user?.village || '',
        text: form.text, type: form.type,
      });
      setShowForm(false);
      setForm({ text: '', type: 'story' });
      await load();
    } catch (e: any) {
      Alert.alert('Failed', e.message);
    }
  };

  const toggleLike = async (p: any) => {
    try {
      setPosts((prev) => prev.map((x) => x.id === p.id ? { ...x, likes: x.likes + 1 } : x));
      await api.likePost(p.id);
    } catch { /* ignore */ }
  };

  const typeColor = (t: string) => t === 'advisory' ? colors.danger : t === 'question' ? colors.info : t === 'learning' ? colors.warning : colors.primary;

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : (
          posts.map((p) => (
            <View key={p.id} style={styles.postCard} testID={`post-${p.id}`}>
              <View style={styles.postHead}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(p.author_name || 'A').charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={styles.authorName}>{p.author_name}</Text>
                    {p.verified && <BadgeCheck color={colors.info} size={14} />}
                  </View>
                  <Text style={styles.authorMeta}>{p.village}</Text>
                </View>
                <View style={[styles.typeBadge, { backgroundColor: typeColor(p.type) + '22' }]}>
                  <Text style={[styles.typeBadgeText, { color: typeColor(p.type) }]}>
                    {t(`community.types.${p.type}`)}
                  </Text>
                </View>
              </View>
              <Text style={styles.postText}>{p.text}</Text>
              <View style={styles.postActions}>
                <TouchableOpacity style={styles.postAction} onPress={() => toggleLike(p)} testID={`like-${p.id}`}>
                  <Heart color={colors.danger} size={18} strokeWidth={2} />
                  <Text style={styles.postActionText}>{p.likes}</Text>
                </TouchableOpacity>
                <View style={styles.postAction}>
                  <MessageCircle color={colors.textSecondary} size={18} />
                  <Text style={styles.postActionText}>{p.comments || 0}</Text>
                </View>
                <View style={styles.postAction}>
                  <Share2 color={colors.textSecondary} size={18} />
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
      <TouchableOpacity style={styles.fab} onPress={() => setShowForm(true)} testID="new-post-fab">
        <Plus color="#fff" size={24} />
      </TouchableOpacity>

      <Modal visible={showForm} animationType="slide" onRequestClose={() => setShowForm(false)} transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('community.newPost')}</Text>
              <TouchableOpacity onPress={() => setShowForm(false)}><X color={colors.textSecondary} size={24} /></TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>{t('community.postType')}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {['story', 'advisory', 'question', 'learning'].map((ty) => (
                <TouchableOpacity
                  key={ty}
                  style={[styles.typeChip, form.type === ty && styles.typeChipActive]}
                  onPress={() => setForm({ ...form, type: ty })}
                >
                  <Text style={[styles.typeChipText, form.type === ty && { color: '#fff' }]}>{t(`community.types.${ty}`)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 120, textAlignVertical: 'top' }]}
              placeholder={t('community.postText')}
              placeholderTextColor={colors.textTertiary}
              value={form.text}
              onChangeText={(v) => setForm({ ...form, text: v })}
              multiline
              maxLength={280}
              testID="post-text"
            />
            <TouchableOpacity style={styles.submitBtn} onPress={publish} testID="publish-post">
              <Text style={styles.submitBtnText}>{t('community.publish')}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

function Reels() {
  const { t } = useTranslation();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
      {REELS.map((r, i) => (
        <ReelCard
          key={i}
          reel={r}
          active={activeIdx === i}
          onToggle={() => setActiveIdx(activeIdx === i ? null : i)}
          testID={`reel-${i}`}
        />
      ))}
      <Text style={styles.soonNote}>{t('community.moreReelsSoon')}</Text>
    </ScrollView>
  );
}

function ReelCard({
  reel, active, onToggle, testID,
}: { reel: typeof REELS[0]; active: boolean; onToggle: () => void; testID?: string }) {
  return (
    <View style={styles.reelFull} testID={testID}>
      {active ? (
        <ReelVideoPlayer url={reel.url} playing={active} poster={reel.poster} />
      ) : (
        <View style={[styles.reelThumbFull, { backgroundColor: colors.primaryDark }]}>
          <Text style={{ fontSize: 64 }}>{reel.emoji}</Text>
        </View>
      )}
      <TouchableOpacity style={styles.reelOverlay} onPress={onToggle} activeOpacity={0.85} testID={`reel-toggle-${testID}`}>
        <View style={styles.reelPlayBtn}>
          {active ? <Pause color="#fff" size={28} fill="#fff" /> : <Play color="#fff" size={28} fill="#fff" />}
        </View>
      </TouchableOpacity>
      <View style={styles.reelMeta}>
        <Text style={styles.reelTitleFull}>{reel.emoji} {reel.title}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          <Text style={styles.reelAuthor}>{reel.author}</Text>
          <Text style={styles.reelViewsFull}>👁 {reel.views}</Text>
        </View>
      </View>
    </View>
  );
}

function Learn() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}>
      {/* Hero CTA — open full learning hub */}
      <TouchableOpacity
        style={styles.learnHero}
        activeOpacity={0.85}
        onPress={() => router.push('/learning')}
        testID="community-open-learning"
      >
        <View style={styles.learnHeroIcon}><BookOpen color="#fff" size={28} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.learnHeroTitle}>{t('community.openLearning')}</Text>
          <Text style={styles.learnHeroSub}>{t('community.openLearningSub')}</Text>
        </View>
        <Text style={styles.learnArrow}>→</Text>
      </TouchableOpacity>

      <Text style={styles.learnSectionTitle}>{t('community.featuredCourses')}</Text>
      {COURSES.map((c, i) => (
        <TouchableOpacity key={i} style={styles.courseCard} onPress={() => router.push('/learning')}>
          <View style={styles.courseIcon}><BookOpen color={colors.primary} size={28} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.courseTitle}>{c.title}</Text>
            <Text style={styles.courseMeta}>{c.lessons} lessons · {c.by}</Text>
          </View>
          <Text style={styles.learnArrow}>→</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.soonNote}>{t('community.coursesSoon')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  title: { ...font.h1, fontSize: 26 },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: 6, marginBottom: spacing.sm },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  tabText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: colors.primary },

  postCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md, marginBottom: 12, ...shadows.soft },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: spacing.sm },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  authorName: { fontWeight: '700', fontSize: 14 },
  authorMeta: { fontSize: 11, color: colors.textTertiary },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  typeBadgeText: { fontSize: 10, fontWeight: '700' },
  postText: { fontSize: 14, color: colors.textPrimary, lineHeight: 20, marginBottom: spacing.sm },
  postActions: { flexDirection: 'row', gap: 20, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  postAction: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  postActionText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },

  fab: { position: 'absolute', bottom: 90, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.floating },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { ...font.h2, fontSize: 20 },
  inputLabel: { ...font.caption, marginBottom: 6 },
  input: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, padding: 12, fontSize: 15, color: colors.textPrimary, marginBottom: 12 },
  typeChip: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipText: { fontWeight: '600', color: colors.textSecondary, fontSize: 12 },
  submitBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: radius.md, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  reelCard: { width: '48%' },
  reelThumb: { aspectRatio: 9 / 16, borderRadius: radius.lg, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center' },
  reelTitle: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  reelViews: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
  soonNote: { textAlign: 'center', color: colors.textTertiary, marginTop: 20, fontStyle: 'italic' },

  reelFull: { marginBottom: spacing.lg, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface, ...shadows.soft, position: 'relative' },
  reelVideo: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  reelThumbFull: { width: '100%', aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center' },
  reelOverlay: { position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center' },
  reelPlayBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  reelMeta: { padding: spacing.md },
  reelTitleFull: { ...font.h3, fontSize: 15 },
  reelAuthor: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  reelViewsFull: { fontSize: 12, color: colors.textTertiary },

  learnHero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.lg, borderRadius: radius.xl, backgroundColor: colors.primary, marginBottom: spacing.lg, ...shadows.medium },
  learnHeroIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  learnHeroTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  learnHeroSub: { fontSize: 12, color: '#DCFCE7', marginTop: 2 },
  learnArrow: { fontSize: 22, color: colors.primary, fontWeight: '800' },
  learnSectionTitle: { ...font.h3, fontSize: 14, marginBottom: spacing.sm, color: colors.textSecondary, letterSpacing: 0.5, textTransform: 'uppercase' as const },

  courseCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  courseIcon: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  courseTitle: { ...font.h3, fontSize: 15 },
  courseMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
});

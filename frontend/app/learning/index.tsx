import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, BookOpen, ChevronRight, Award } from 'lucide-react-native';
import { useStore } from '../../src/store';
import { api } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

export default function LearningHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, language } = useStore();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; course?: any; content?: any; contentLoading?: boolean }>({ open: false });

  useEffect(() => { api.learningCourses().then((c) => { setCourses(c); setLoading(false); }).catch(() => setLoading(false)); }, []);

  const openCourse = async (c: any) => {
    setModal({ open: true, course: c, contentLoading: true });
    try {
      const content = await api.learningContent({
        topic_id: c.id, title: c.title, language,
        crops: user?.crops || [], state: user?.state || 'Punjab',
      });
      setModal({ open: true, course: c, content, contentLoading: false });
    } catch {
      setModal({ open: true, course: c, content: null, contentLoading: false });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><ArrowLeft color={colors.textPrimary} size={22} /></TouchableOpacity>
        <Text style={styles.title}>{t('learning.title')}</Text>
        <View style={{ width: 36 }} />
      </View>
      <Text style={styles.subtitle}>{t('learning.subtitle')}</Text>

      {loading ? <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}>
          {courses.map((c) => (
            <TouchableOpacity key={c.id} style={styles.card} onPress={() => openCourse(c)} testID={`course-${c.id}`}>
              <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
                <Text style={{ fontSize: 28 }}>{c.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.courseTitle}>{c.title}</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  <Text style={styles.courseMeta}>📖 {c.lessons} {t('learning.lessons')}</Text>
                  <View style={styles.levelPill}><Text style={styles.levelText}>{c.level}</Text></View>
                </View>
              </View>
              <ChevronRight color={colors.textTertiary} size={20} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <Modal visible={modal.open} animationType="slide" onRequestClose={() => setModal({ open: false })}>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setModal({ open: false })} style={styles.backBtn}><ArrowLeft color={colors.textPrimary} size={22} /></TouchableOpacity>
            <Text style={styles.title} numberOfLines={1}>{modal.course?.title || ''}</Text>
            <View style={{ width: 36 }} />
          </View>
          {modal.contentLoading ? <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} /> : modal.content ? (
            <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>{t('learning.summary')}</Text>
                <Text style={styles.summaryText}>{modal.content.summary}</Text>
              </View>
              {(modal.content.lessons || []).map((lesson: any, i: number) => (
                <View key={i} style={styles.lessonCard}>
                  <View style={styles.lessonBadge}><Text style={styles.lessonBadgeText}>{i + 1}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lessonTitle}>{lesson.title}</Text>
                    <Text style={styles.lessonContent}>{lesson.content}</Text>
                  </View>
                </View>
              ))}
              {(modal.content.key_tips || []).length > 0 && (
                <View style={styles.tipsCard}>
                  <Text style={styles.tipsTitle}>⭐ {t('learning.keyTips')}</Text>
                  {modal.content.key_tips.map((tip: string, i: number) => (
                    <View key={i} style={styles.tipRow}>
                      <Award color={colors.primary} size={14} />
                      <Text style={styles.tipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          ) : <Text style={{ padding: 40, textAlign: 'center', color: colors.textTertiary }}>—</Text>}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },
  subtitle: { ...font.bodySmall, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, gap: 12, ...shadows.soft },
  iconWrap: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  courseTitle: { ...font.h3, fontSize: 15 },
  courseMeta: { fontSize: 11, color: colors.textSecondary },
  levelPill: { backgroundColor: colors.primary + '22', paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill },
  levelText: { fontSize: 10, color: colors.primaryDark, fontWeight: '700' },
  summaryCard: { backgroundColor: colors.primaryLight, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  summaryLabel: { ...font.caption, color: colors.primaryDark, marginBottom: 4 },
  summaryText: { fontSize: 14, color: colors.textPrimary, lineHeight: 21 },
  lessonCard: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, gap: 12, ...shadows.soft },
  lessonBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  lessonBadgeText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  lessonTitle: { fontWeight: '700', fontSize: 14, marginBottom: 4 },
  lessonContent: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
  tipsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginTop: 6, ...shadows.soft, borderLeftWidth: 3, borderLeftColor: colors.primary },
  tipsTitle: { ...font.h3, fontSize: 14, marginBottom: 10 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  tipText: { flex: 1, fontSize: 13, color: colors.textPrimary },
});

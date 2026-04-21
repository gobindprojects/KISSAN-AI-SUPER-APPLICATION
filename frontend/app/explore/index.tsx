import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Globe, ChevronRight, Check, AlertTriangle } from 'lucide-react-native';
import { useStore } from '../../src/store';
import { api } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

export default function Explore() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, language } = useStore();
  const [methods, setMethods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; method?: any; content?: any; loading?: boolean }>({ open: false });

  useEffect(() => { api.exploreMethods().then((m) => { setMethods(m); setLoading(false); }).catch(() => setLoading(false)); }, []);

  const open = async (m: any) => {
    setModal({ open: true, method: m, loading: true });
    try {
      const content = await api.exploreContent({
        method_id: m.id, title: m.title, country: m.country, language,
        crops: user?.crops || [],
      });
      setModal({ open: true, method: m, content, loading: false });
    } catch {
      setModal({ open: true, method: m, loading: false });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><ArrowLeft color={colors.textPrimary} size={22} /></TouchableOpacity>
        <Text style={styles.title}>{t('explore.title')}</Text>
        <View style={{ width: 36 }} />
      </View>
      <Text style={styles.subtitle}>{t('explore.subtitle')}</Text>

      {loading ? <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}>
          {methods.map((m) => (
            <TouchableOpacity key={m.id} style={styles.card} onPress={() => open(m)} testID={`method-${m.id}`}>
              <Text style={styles.flag}>{m.flag}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.methodTitle}>{m.title}</Text>
                <Text style={styles.methodCountry}>{m.country}</Text>
                <Text style={styles.tagline}>{m.tagline}</Text>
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
            <Text style={styles.title} numberOfLines={1}>{modal.method?.title}</Text>
            <View style={{ width: 36 }} />
          </View>
          {modal.loading ? <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} /> : modal.content ? (
            <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}>
              <View style={styles.heroCard}>
                <Text style={styles.heroFlag}>{modal.method?.flag}</Text>
                <Text style={styles.heroCountry}>{modal.content.country}</Text>
              </View>

              <Section title={t('explore.overview')} text={modal.content.overview} />
              <Section title={t('explore.howWorks')} text={modal.content.how_it_works} />
              <Section title={'🇮🇳 ' + t('explore.indiaAdoption')} text={modal.content.india_adoption} highlight />

              <View style={styles.listCard}>
                <Text style={styles.listTitle}>✅ {t('explore.benefits')}</Text>
                {(modal.content.benefits || []).map((b: string, i: number) => (
                  <View key={i} style={styles.row}>
                    <Check color={colors.primary} size={14} />
                    <Text style={styles.rowText}>{b}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.listCard}>
                <Text style={styles.listTitle}>⚠️ {t('explore.challenges')}</Text>
                {(modal.content.challenges || []).map((c: string, i: number) => (
                  <View key={i} style={styles.row}>
                    <AlertTriangle color={colors.warning} size={14} />
                    <Text style={styles.rowText}>{c}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Section({ title, text, highlight }: { title: string; text: string; highlight?: boolean }) {
  return (
    <View style={[styles.sectionCard, highlight && { backgroundColor: colors.primaryLight, borderLeftWidth: 3, borderLeftColor: colors.primary }]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },
  subtitle: { ...font.bodySmall, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, gap: 12, ...shadows.soft },
  flag: { fontSize: 34 },
  methodTitle: { ...font.h3, fontSize: 15 },
  methodCountry: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
  tagline: { fontSize: 12, color: colors.primaryDark, marginTop: 4, fontWeight: '600' },
  heroCard: { alignItems: 'center', paddingVertical: spacing.lg },
  heroFlag: { fontSize: 72 },
  heroCountry: { ...font.h2, fontSize: 20, marginTop: 6 },
  sectionCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  sectionTitle: { ...font.h3, fontSize: 14, marginBottom: 8, color: colors.primaryDark },
  sectionText: { fontSize: 14, color: colors.textPrimary, lineHeight: 21 },
  listCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  listTitle: { ...font.h3, fontSize: 14, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  rowText: { flex: 1, fontSize: 13, color: colors.textPrimary },
});

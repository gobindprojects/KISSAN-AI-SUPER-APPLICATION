import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, MapPin, TrendingUp, Sparkles } from 'lucide-react-native';
import { api } from '../../src/api';
import { useStore } from '../../src/store';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

export default function BestCropsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, language } = useStore();
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState<string>(user?.state || 'Punjab');
  const [selectedDistrict, setSelectedDistrict] = useState<string>(user?.village || '');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.states().then(setStates).catch(() => setStates(['Punjab', 'Haryana', 'Uttar Pradesh', 'Maharashtra', 'Karnataka']));
  }, []);

  useEffect(() => {
    api.districts(selectedState).then(setDistricts).catch(() => setDistricts([]));
  }, [selectedState]);

  useEffect(() => { load(); }, [selectedState, selectedDistrict, language]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.bestCrops(selectedState, selectedDistrict || undefined, language);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const scoreColor = (s: number) => (s >= 90 ? '#10B981' : s >= 80 ? '#22C55E' : s >= 70 ? '#F59E0B' : '#EF4444');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="bc-back">
          <ArrowLeft color={colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>🌾 {t('bestCrops.title')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}><Sparkles color="#fff" size={26} /></View>
          <Text style={styles.heroTitle}>{t('bestCrops.heroTitle')}</Text>
          <Text style={styles.heroSub}>{t('bestCrops.heroSub')}</Text>
        </View>

        {/* State picker */}
        <View style={{ paddingHorizontal: spacing.lg }}>
          <Text style={styles.label}>
            <MapPin color={colors.primary} size={12} /> {t('bestCrops.state')}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            {states.map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.chip, selectedState === s && styles.chipActive]}
                onPress={() => { setSelectedState(s); setSelectedDistrict(''); }}
                testID={`state-${s}`}
              >
                <Text style={[styles.chipText, selectedState === s && { color: '#fff' }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.label}>📍 {t('bestCrops.district')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            <TouchableOpacity
              style={[styles.chip, selectedDistrict === '' && styles.chipActive]}
              onPress={() => setSelectedDistrict('')}
            >
              <Text style={[styles.chipText, selectedDistrict === '' && { color: '#fff' }]}>{t('bestCrops.allDistricts')}</Text>
            </TouchableOpacity>
            {districts.map((d) => (
              <TouchableOpacity
                key={d}
                style={[styles.chip, selectedDistrict === d && styles.chipActive]}
                onPress={() => setSelectedDistrict(d)}
                testID={`district-${d}`}
              >
                <Text style={[styles.chipText, selectedDistrict === d && { color: '#fff' }]}>{d}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : !data ? (
          <Text style={styles.empty}>{t('bestCrops.noData')}</Text>
        ) : (
          <>
            <View style={styles.resultHeader}>
              <Text style={styles.resultTitle}>
                🏆 {t('bestCrops.topCropsFor')} {selectedState}
                {selectedDistrict ? ` · ${selectedDistrict}` : ''}
              </Text>
              <Text style={styles.resultSub}>{data.crops.length} {t('bestCrops.recommended')}</Text>
            </View>
            {data.crops.map((c: any, i: number) => (
              <View key={i} style={styles.cropCard} testID={`crop-${i}`}>
                <View style={styles.cropHeader}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankBadgeText}>#{i + 1}</Text>
                  </View>
                  <Text style={styles.cropEmoji}>{c.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cropName}>{c.crop}</Text>
                    <Text style={styles.cropSeason}>{c.season}</Text>
                  </View>
                  <View style={[styles.scoreBadge, { backgroundColor: scoreColor(c.score) + '22' }]}>
                    <Text style={[styles.scoreText, { color: scoreColor(c.score) }]}>{c.score}</Text>
                    <Text style={[styles.scoreSub, { color: scoreColor(c.score) }]}>{t('bestCrops.score')}</Text>
                  </View>
                </View>

                <View style={styles.kpiRow}>
                  <View style={styles.kpiCell}>
                    <Text style={styles.kpiLabel}>💰 {t('bestCrops.msp')}</Text>
                    <Text style={styles.kpiValue}>{c.msp}</Text>
                  </View>
                  <View style={styles.kpiCell}>
                    <Text style={styles.kpiLabel}>📈 {t('bestCrops.yield')}</Text>
                    <Text style={styles.kpiValue}>{c.yield}</Text>
                  </View>
                </View>

                <View style={styles.whyBox}>
                  <TrendingUp color={colors.primary} size={14} />
                  <Text style={styles.whyText}>{c.why}</Text>
                </View>
              </View>
            ))}

            <View style={styles.disclaimer}>
              <Text style={styles.disclaimerText}>
                {t('bestCrops.disclaimer')}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 17 },

  hero: { marginHorizontal: spacing.lg, marginBottom: spacing.lg, padding: spacing.lg, backgroundColor: colors.primary, borderRadius: radius.xl, alignItems: 'center', ...shadows.medium },
  heroIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  heroTitle: { fontSize: 17, fontWeight: '800', color: '#fff' },
  heroSub: { fontSize: 12, color: '#DCFCE7', marginTop: 4, textAlign: 'center' },

  label: { ...font.caption, marginBottom: 6, marginTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 6 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },

  resultHeader: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, marginTop: spacing.sm },
  resultTitle: { ...font.h3, fontSize: 15 },
  resultSub: { fontSize: 12, color: colors.textTertiary, marginTop: 2 },

  cropCard: { marginHorizontal: spacing.lg, marginBottom: spacing.md, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.xl, ...shadows.soft },
  cropHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  rankBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  rankBadgeText: { fontWeight: '800', color: colors.primaryDark, fontSize: 12 },
  cropEmoji: { fontSize: 28 },
  cropName: { fontWeight: '800', fontSize: 15, color: colors.textPrimary },
  cropSeason: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, alignItems: 'center' },
  scoreText: { fontWeight: '800', fontSize: 16 },
  scoreSub: { fontSize: 8, fontWeight: '700', marginTop: -2, textTransform: 'uppercase', letterSpacing: 0.5 },

  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  kpiCell: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 8 },
  kpiLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '700' },
  kpiValue: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginTop: 2 },

  whyBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.primaryLight, padding: 10, borderRadius: radius.md },
  whyText: { flex: 1, fontSize: 12, color: colors.primaryDark, lineHeight: 17, fontWeight: '500' },

  empty: { textAlign: 'center', marginTop: 40, color: colors.textTertiary, fontStyle: 'italic' },
  disclaimer: { marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, backgroundColor: '#FEF3C7', borderRadius: radius.md },
  disclaimerText: { fontSize: 11, color: '#92400E', lineHeight: 16 },
});

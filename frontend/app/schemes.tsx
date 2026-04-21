import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ExternalLink, Calendar, FileText } from 'lucide-react-native';
import { useStore } from '../src/store';
import { api } from '../src/api';
import { INDIAN_STATES } from '../src/crops';
import { colors, radius, spacing, shadows, font } from '../src/theme';

const CATEGORIES = ['all', 'insurance', 'credit', 'subsidy', 'equipment', 'market'];
const LEVELS: { key: string; emoji: string }[] = [
  { key: 'all', emoji: '🎯' },
  { key: 'central', emoji: '🏛️' },
  { key: 'state', emoji: '🗺️' },
  { key: 'district', emoji: '📍' },
];

export default function SchemesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useStore();
  const [state, setState] = useState(user?.state || 'Punjab');
  const [district, setDistrict] = useState<string>('');
  const [districts, setDistricts] = useState<string[]>([]);
  const [land, setLand] = useState(String(user?.farmSize || 5));
  const [category, setCategory] = useState('all');
  const [level, setLevel] = useState('all');
  const [schemes, setSchemes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.schemes({
        state, land: parseFloat(land) || 0,
        crops: (user?.crops || []).join(','),
        category, level: level === 'all' ? undefined : level,
        district: district || undefined,
      });
      setSchemes(res);
    } catch {
      setSchemes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [state, land, category, level, district]);
  useEffect(() => {
    api.districts(state).then(setDistricts).catch(() => setDistricts([]));
    setDistrict('');
  }, [state]);

  const catColor = (c: string) => ({
    insurance: colors.info, credit: colors.primary, subsidy: colors.warning,
    equipment: '#8B5CF6', market: '#EC4899',
  }[c] || colors.textSecondary);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="back-btn">
          <ArrowLeft color={colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('schemes.title')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Level tabs */}
        <View style={styles.levelTabs}>
          {LEVELS.map((l) => (
            <TouchableOpacity
              key={l.key}
              style={[styles.levelTab, level === l.key && styles.levelTabActive]}
              onPress={() => setLevel(l.key)}
              testID={`level-${l.key}`}
            >
              <Text style={[styles.levelEmoji]}>{l.emoji}</Text>
              <Text style={[styles.levelTabText, level === l.key && styles.levelTabTextActive]}>{t(`schemes.level.${l.key}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.filters}>
          <Text style={styles.label}>{t('schemes.state')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {INDIAN_STATES.map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.chip, state === s && styles.chipActive]}
                onPress={() => setState(s)}
              >
                <Text style={[styles.chipText, state === s && { color: '#fff' }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {level === 'district' && districts.length > 0 && (
            <>
              <Text style={styles.label}>{t('schemes.district')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <TouchableOpacity
                  style={[styles.chip, district === '' && styles.chipActive]}
                  onPress={() => setDistrict('')}
                >
                  <Text style={[styles.chipText, district === '' && { color: '#fff' }]}>{t('schemes.allDistricts')}</Text>
                </TouchableOpacity>
                {districts.map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.chip, district === d && styles.chipActive]}
                    onPress={() => setDistrict(d)}
                    testID={`district-${d}`}
                  >
                    <Text style={[styles.chipText, district === d && { color: '#fff' }]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={styles.label}>{t('schemes.landSize')}</Text>
          <TextInput
            style={styles.input}
            value={land}
            onChangeText={(v) => setLand(v.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="5"
            placeholderTextColor={colors.textTertiary}
            testID="land-input"
          />

          <Text style={styles.label}>{t('schemes.category')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.chip, category === c && styles.chipActive]}
                onPress={() => setCategory(c)}
                testID={`cat-${c}`}
              >
                <Text style={[styles.chipText, category === c && { color: '#fff' }]}>
                  {t(`schemes.categories.${c}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.resultBar}>
          <Text style={styles.resultText}>
            ✅ {schemes.length} {t('schemes.eligible')}
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} size="large" />
        ) : (
          schemes.map((s) => (
            <View key={s.id} style={styles.schemeCard} testID={`scheme-${s.id}`}>
              <View style={styles.schemeHeader}>
                <View style={[styles.catBadge, { backgroundColor: catColor(s.category) + '22' }]}>
                  <Text style={[styles.catBadgeText, { color: catColor(s.category) }]}>{s.category}</Text>
                </View>
                <View style={styles.deadline}>
                  <Calendar size={11} color={colors.textTertiary} />
                  <Text style={styles.deadlineText}>{s.deadline}</Text>
                </View>
              </View>
              <Text style={styles.schemeName}>{s.name}</Text>
              <View style={styles.benefit}>
                <Text style={styles.benefitText}>💰 {s.benefit}</Text>
              </View>
              <Text style={styles.schemeDesc}>{s.description}</Text>
              <View style={styles.docsRow}>
                <FileText size={12} color={colors.textSecondary} />
                <Text style={styles.docsText}>{s.docs.join(' · ')}</Text>
              </View>
              <TouchableOpacity
                style={styles.applyBtn}
                onPress={() => s.portal && Linking.openURL(s.portal)}
                testID={`apply-${s.id}`}
              >
                <Text style={styles.applyText}>{t('schemes.applyNow')}</Text>
                <ExternalLink color="#fff" size={16} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },
  filters: { paddingHorizontal: spacing.lg },
  label: { ...font.caption, marginBottom: 6, marginTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 6 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  input: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, padding: 10, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface, marginBottom: 4 },
  resultBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  resultText: { color: colors.primary, fontWeight: '700' },
  schemeCard: { marginHorizontal: spacing.lg, marginBottom: 12, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.xl, ...shadows.soft },
  schemeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  catBadgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  deadline: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  deadlineText: { fontSize: 11, color: colors.textTertiary },
  schemeName: { ...font.h3, fontSize: 16, marginTop: 8 },
  benefit: { backgroundColor: colors.primaryLight, padding: 10, borderRadius: radius.md, marginVertical: 8 },
  benefitText: { fontWeight: '700', color: colors.primaryDark, fontSize: 14 },
  schemeDesc: { fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginBottom: 8 },
  docsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 10 },
  docsText: { fontSize: 11, color: colors.textSecondary },
  applyBtn: { flexDirection: 'row', backgroundColor: colors.primary, padding: 12, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 6 },
  applyText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  levelTabs: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  levelTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  levelTabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  levelEmoji: { fontSize: 14 },
  levelTabText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  levelTabTextActive: { color: '#fff' },
});

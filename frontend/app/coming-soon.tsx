import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Bell, Hammer } from 'lucide-react-native';
import {
  Droplets, Bug, Snowflake, Sprout, TrendingUp, Recycle, Target, CloudSun,
} from 'lucide-react-native';
import { colors, radius, spacing, shadows, font } from '../src/theme';

const MODULES: Record<string, { Icon: any; color: string }> = {
  irrigation: { Icon: Droplets, color: '#06B6D4' },
  pest: { Icon: Bug, color: '#EF4444' },
  coldStorage: { Icon: Snowflake, color: '#3B82F6' },
  greenhouse: { Icon: Sprout, color: '#22C55E' },
  yield: { Icon: TrendingUp, color: '#10B981' },
  waste: { Icon: Recycle, color: '#84CC16' },
  precision: { Icon: Target, color: '#F97316' },
  advisory: { Icon: CloudSun, color: '#EAB308' },
};

const FEATURES: Record<string, string[]> = {
  irrigation: ['IoT soil moisture gauges', 'Auto-irrigation with rain-skip', 'Water usage logs', 'Push alerts'],
  pest: ['Regional outbreak heatmap', 'IoT smart trap dashboards', 'Risk scoring', 'Spray recommendations'],
  coldStorage: ['Live temp/humidity per unit', 'Inventory CRUD with shelf-life', 'FIFO sell-first suggestions'],
  greenhouse: ['Live sensors (temp/humidity/CO₂)', 'Auto-control rules', 'Crop climate presets'],
  yield: ['ML yield forecast (qtl/acre)', 'District comparison', 'Scenario simulator'],
  waste: ['Waste log', 'Composting tracker', 'Biogas / parali alternative guides'],
  precision: ['NDVI field maps', 'Best-crop recommendation', 'Optimal sowing calendar', 'Fertilizer schedule'],
  advisory: ['Hyperlocal extreme weather alerts', 'Crop-specific actions', 'Heat/frost/drought guidance'],
};

export default function ComingSoon() {
  const { t } = useTranslation();
  const router = useRouter();
  const { module } = useLocalSearchParams<{ module: string }>();
  const key = (module || 'irrigation') as string;
  const info = MODULES[key] || MODULES.irrigation;
  const features = FEATURES[key] || [];

  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(progress, { toValue: 1, duration: 2200, useNativeDriver: false })
    ).start();
  }, []);

  const width = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['10%', '70%', '10%'],
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="back-btn">
          <ArrowLeft color={colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.title}>{t(`comingSoon.${key}.title`)}</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.body}>
        <View style={[styles.iconWrap, { backgroundColor: info.color + '22' }]}>
          <info.Icon color={info.color} size={60} strokeWidth={1.8} />
        </View>

        <View style={styles.soonBadge}>
          <Hammer size={12} color={colors.primaryDark} />
          <Text style={styles.soonText}>{t('common.comingSoon')}</Text>
        </View>

        <Text style={styles.moduleDesc}>{t(`comingSoon.${key}.desc`)}</Text>

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressBar, { width, backgroundColor: info.color }]} />
        </View>

        <View style={styles.featuresCard}>
          <Text style={styles.featuresTitle}>What's coming</Text>
          {features.map((f, i) => (
            <View key={i} style={styles.featureRow}>
              <View style={[styles.featureDot, { backgroundColor: info.color }]} />
              <Text style={styles.featureText}>{f}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.notifyBtn}
          onPress={() => Alert.alert('🔔 ' + t('common.notifyMe'), "You'll be notified when this launches!")}
          testID="notify-btn"
        >
          <Bell color="#fff" size={18} />
          <Text style={styles.notifyText}>{t('common.notifyMe')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },
  body: { flex: 1, padding: spacing.xl, alignItems: 'center' },
  iconWrap: { width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  soonBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginBottom: spacing.md },
  soonText: { color: colors.primaryDark, fontWeight: '800', fontSize: 12 },
  moduleDesc: { ...font.body, textAlign: 'center', color: colors.textSecondary, marginBottom: spacing.xl, lineHeight: 22 },
  progressTrack: { width: '100%', height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', marginBottom: spacing.xl },
  progressBar: { height: 8, borderRadius: 4 },
  featuresCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, width: '100%', ...shadows.soft, marginBottom: spacing.lg },
  featuresTitle: { ...font.caption, marginBottom: spacing.sm },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  featureDot: { width: 6, height: 6, borderRadius: 3 },
  featureText: { fontSize: 13, color: colors.textPrimary, flex: 1 },
  notifyBtn: { flexDirection: 'row', backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8, ...shadows.floating },
  notifyText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});

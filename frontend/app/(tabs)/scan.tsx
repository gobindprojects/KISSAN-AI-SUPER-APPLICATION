import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Image, ActivityIndicator, Alert, Platform, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { Camera, ImageIcon, RotateCcw, Leaf, FlaskConical, Shield, MapPin, PhoneCall, Store, TrendingDown } from 'lucide-react-native';
import { useStore, ScanRecord } from '../../src/store';
import { api } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

export default function ScanScreen() {
  const { t } = useTranslation();
  const { user, scanHistory, addScan, language } = useStore();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  const loadHistory = async () => {
    if (!user?.id) return;
    try {
      const scans = await api.getScans(user.id);
      setHistory(scans);
    } catch {
      setHistory(scanHistory);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const pickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission required', 'Grant access to continue');
      return;
    }
    const pick = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true, allowsEditing: true })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.6, base64: true, allowsEditing: true, mediaTypes: ImagePicker.MediaTypeOptions.Images });

    if (pick.canceled || !pick.assets?.[0]) return;
    const asset = pick.assets[0];
    setImageUri(asset.uri);
    setImageBase64(asset.base64 || null);
    setResult(null);
    if (asset.base64) {
      analyze(asset.base64);
    }
  };

  const analyze = async (b64: string) => {
    setAnalyzing(true);
    try {
      const res = await api.scan(user?.id || 'anon', b64, 'image/jpeg', language, user?.village || '');
      setResult(res);
      const rec: ScanRecord = {
        id: res.id,
        crop: res.crop, disease: res.disease, confidence: res.confidence,
        severity: res.severity, organic: res.organic, chemical: res.chemical,
        prevention: res.prevention, is_healthy: res.is_healthy,
        imageUri: imageUri || undefined, created_at: res.created_at,
      };
      addScan(rec);
      setHistory((h) => [res, ...h]);
    } catch (e: any) {
      Alert.alert('Scan failed', e.message || 'Try again');
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    setImageUri(null); setImageBase64(null); setResult(null);
  };

  const severityColor = (s: string) =>
    s === 'severe' ? colors.danger : s === 'moderate' ? colors.warning : colors.primary;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('modules.scanCrop')} 🔬</Text>
          <Text style={styles.subtitle}>{t('scan.hint')}</Text>
        </View>

        {!imageUri && !result && (
          <View style={styles.cardContainer}>
            <View style={styles.emptyHero}>
              <View style={styles.emptyIconWrap}>
                <Leaf color={colors.primary} size={48} strokeWidth={2} />
              </View>
              <Text style={styles.emptyText}>{t('scan.hint')}</Text>
            </View>

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.photoBtn} onPress={() => pickImage(true)} testID="scan-camera">
                <Camera color="#fff" size={22} />
                <Text style={styles.photoBtnText}>{t('scan.takePhoto')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.galleryBtn} onPress={() => pickImage(false)} testID="scan-gallery">
                <ImageIcon color={colors.primary} size={22} />
                <Text style={styles.galleryBtnText}>{t('scan.gallery')}</Text>
              </TouchableOpacity>
            </View>

            {/* History */}
            {history.length > 0 && (
              <>
                <Text style={styles.historyTitle}>{t('scan.history')}</Text>
                {history.slice(0, 5).map((h) => (
                  <View key={h.id} style={styles.historyCard} testID={`history-${h.id}`}>
                    <View style={[styles.historyThumb, { backgroundColor: severityColor(h.severity) + '22' }]}>
                      <Text style={{ fontSize: 24 }}>{h.is_healthy ? '✅' : '🌿'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName} numberOfLines={1}>{h.disease}</Text>
                      <Text style={styles.historyCrop}>{h.crop} · {new Date(h.created_at).toLocaleDateString()}</Text>
                    </View>
                    <View style={[styles.sevBadge, { backgroundColor: severityColor(h.severity) }]}>
                      <Text style={styles.sevBadgeText}>{h.confidence}%</Text>
                    </View>
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        {imageUri && (
          <View style={styles.cardContainer}>
            <Image source={{ uri: imageUri }} style={styles.preview} />

            {analyzing && (
              <View style={styles.analyzing}>
                <ActivityIndicator color={colors.primary} size="large" />
                <Text style={styles.analyzingText}>{t('scan.analyzing')}</Text>
              </View>
            )}

            {result && (
              <>
                <View style={styles.resultHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resultCrop}>{result.crop}</Text>
                    <Text style={styles.resultDisease}>{result.disease}</Text>
                  </View>
                  <View style={[styles.confBadge, { backgroundColor: colors.primary }]}>
                    <Text style={styles.confBadgeText}>{result.confidence}%</Text>
                    <Text style={styles.confBadgeLabel}>{t('scan.confidence')}</Text>
                  </View>
                </View>
                <View style={[styles.sevTag, { backgroundColor: severityColor(result.severity) + '22', borderColor: severityColor(result.severity) }]}>
                  <Text style={[styles.sevTagText, { color: severityColor(result.severity) }]}>
                    {t('scan.severity')}: {t(`scan.${result.severity}`)}
                  </Text>
                </View>

                {result.symptoms ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.infoTitle}>🔍 {t('scan2.symptoms')}</Text>
                    <Text style={styles.infoText}>{result.symptoms}</Text>
                  </View>
                ) : null}
                {result.causes ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.infoTitle}>⚠️ {t('scan2.causes')}</Text>
                    <Text style={styles.infoText}>{result.causes}</Text>
                  </View>
                ) : null}

                <RemedyCard Icon={Leaf} title={t('scan.organic')} color={colors.primary} text={result.organic} />
                <RemedyCard Icon={FlaskConical} title={t('scan.chemical')} color={colors.info} text={result.chemical} />

                {(result.product_alternatives || []).length > 0 ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.infoTitle}>🏪 {t('scan2.products')}</Text>
                    {result.product_alternatives.map((p: string, i: number) => (
                      <Text key={i} style={styles.productItem}>• {p}</Text>
                    ))}
                  </View>
                ) : null}

                <RemedyCard Icon={Shield} title={t('scan.prevention')} color={colors.warning} text={result.prevention} />

                {(result.steps || []).length > 0 && (
                  <View style={styles.stepsCard}>
                    <Text style={styles.stepsTitle}>📋 {t('scan2.steps')}</Text>
                    {result.steps.map((s: string, i: number) => (
                      <View key={i} style={styles.stepRow}>
                        <View style={styles.stepNum}><Text style={styles.stepNumText}>{i + 1}</Text></View>
                        <Text style={styles.stepText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {result.yield_impact ? (
                  <View style={styles.yieldCard}>
                    <TrendingDown color={colors.danger} size={20} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.yieldTitle}>{t('scan2.yieldImpact')}</Text>
                      <Text style={styles.yieldText}>{result.yield_impact}</Text>
                    </View>
                  </View>
                ) : null}

                {result.economic_impact ? (
                  <View style={[styles.yieldCard, { backgroundColor: '#FEF3C7' }]}>
                    <Text style={{ fontSize: 20 }}>💸</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.yieldTitle, { color: '#92400E' }]}>{t('scan2.economic')}</Text>
                      <Text style={[styles.yieldText, { color: '#78350F' }]}>{result.economic_impact}</Text>
                    </View>
                  </View>
                ) : null}

                {result.nearby?.dealers?.length > 0 && (
                  <View style={styles.nearbyCard}>
                    <View style={styles.nearbyHead}>
                      <Store color={colors.primary} size={20} />
                      <Text style={styles.nearbyTitle}>{t('scan2.nearby')}</Text>
                    </View>
                    {result.nearby.dealers.map((d: any, i: number) => (
                      <View key={i} style={styles.dealerRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.dealerName}>{d.name}</Text>
                          <Text style={styles.dealerMeta}>{d.type} · {d.distance_km} {t('nearby.km')} · ⭐ {d.rating}</Text>
                        </View>
                        <TouchableOpacity onPress={() => Linking.openURL(`tel:${d.phone}`).catch(() => {})} style={styles.dealerBtn}>
                          <PhoneCall color={colors.primary} size={16} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => Linking.openURL(d.maps_query).catch(() => {})} style={styles.dealerBtn}>
                          <MapPin color={colors.info} size={16} />
                        </TouchableOpacity>
                      </View>
                    ))}
                    <TouchableOpacity style={styles.mapsAllBtn} onPress={() => Linking.openURL(result.nearby.search_all_url).catch(() => {})} testID="maps-all">
                      <MapPin color="#fff" size={16} />
                      <Text style={styles.mapsAllText}>{t('nearby.searchAll')}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity style={styles.resetBtn} onPress={reset} testID="scan-reset">
                  <RotateCcw color={colors.primary} size={18} />
                  <Text style={styles.resetBtnText}>{t('scan.scanAnother')}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function RemedyCard({ Icon, title, color, text }: any) {
  return (
    <View style={styles.remedy}>
      <View style={[styles.remedyIcon, { backgroundColor: color + '22' }]}>
        <Icon color={color} size={20} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.remedyTitle, { color }]}>{title}</Text>
        <Text style={styles.remedyText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { ...font.h1, fontSize: 26 },
  subtitle: { ...font.bodySmall, marginTop: 4, marginBottom: spacing.md },
  cardContainer: { padding: spacing.lg },
  emptyHero: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, alignItems: 'center', ...shadows.soft, marginBottom: spacing.lg },
  emptyIconWrap: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  emptyText: { ...font.bodySmall, textAlign: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.lg },
  photoBtn: { flex: 1, flexDirection: 'row', backgroundColor: colors.primary, padding: 16, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8, ...shadows.floating },
  photoBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  galleryBtn: { flex: 1, flexDirection: 'row', backgroundColor: colors.surface, padding: 16, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderColor: colors.primary },
  galleryBtnText: { color: colors.primary, fontWeight: '700', fontSize: 15 },

  historyTitle: { ...font.h3, marginBottom: spacing.sm },
  historyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 8, gap: 12, ...shadows.soft },
  historyThumb: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  historyName: { ...font.body, fontWeight: '700', fontSize: 14 },
  historyCrop: { ...font.bodySmall, fontSize: 11 },
  sevBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  sevBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  preview: { width: '100%', height: 280, borderRadius: radius.xl, marginBottom: spacing.lg, backgroundColor: colors.surface },
  analyzing: { backgroundColor: colors.surface, padding: spacing.xl, borderRadius: radius.xl, alignItems: 'center', gap: 12, ...shadows.soft },
  analyzingText: { color: colors.primary, fontWeight: '600' },

  resultHeader: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, marginBottom: 10, ...shadows.soft, alignItems: 'center' },
  resultCrop: { ...font.caption, color: colors.primary },
  resultDisease: { ...font.h2, fontSize: 18, marginTop: 2 },
  confBadge: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  confBadgeText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  confBadgeLabel: { color: '#ffffffcc', fontSize: 9, fontWeight: '600' },
  sevTag: { alignSelf: 'flex-start', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginBottom: spacing.md },
  sevTagText: { fontSize: 12, fontWeight: '700' },

  remedy: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, gap: 12, ...shadows.soft },
  remedyIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  remedyTitle: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  remedyText: { fontSize: 13, color: colors.textPrimary, lineHeight: 19 },

  resetBtn: { flexDirection: 'row', backgroundColor: colors.primaryLight, padding: 14, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10 },
  resetBtnText: { color: colors.primary, fontWeight: '700' },

  stepsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft, borderLeftWidth: 3, borderLeftColor: colors.primary },
  infoCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  infoTitle: { ...font.h3, fontSize: 14, marginBottom: 6 },
  infoText: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  productItem: { fontSize: 13, color: colors.textPrimary, paddingVertical: 3, fontWeight: '500' },
  stepsTitle: { ...font.h3, fontSize: 14, marginBottom: 10 },
  stepRow: { flexDirection: 'row', gap: 10, paddingVertical: 6, alignItems: 'flex-start' },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: '#fff', fontWeight: '800', fontSize: 11 },
  stepText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 19 },

  yieldCard: { flexDirection: 'row', gap: 10, backgroundColor: '#FEF2F2', borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, borderWidth: 1, borderColor: colors.danger + '44', alignItems: 'center' },
  yieldTitle: { fontSize: 12, fontWeight: '800', color: colors.danger, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  yieldText: { fontSize: 13, color: colors.textPrimary, lineHeight: 18 },

  nearbyCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  nearbyHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  nearbyTitle: { ...font.h3, fontSize: 14 },
  dealerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  dealerName: { fontWeight: '700', fontSize: 13 },
  dealerMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  dealerBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  mapsAllBtn: { flexDirection: 'row', marginTop: 8, backgroundColor: colors.info, padding: 12, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 6 },
  mapsAllText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});

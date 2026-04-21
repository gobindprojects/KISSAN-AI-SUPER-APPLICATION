import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  LogOut, Edit3, Globe, Scan, Plane, ChevronRight, Sprout, Moon, Sun,
} from 'lucide-react-native';
import { useStore, Lang } from '../../src/store';
import { api } from '../../src/api';
import i18n from '../../src/i18n';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

const LANGS: { code: Lang; label: string }[] = [
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, language, setLanguage, logout, scanHistory, themeMode, toggleTheme } = useStore();
  const [bookings, setBookings] = useState<any[]>([]);

  useEffect(() => {
    if (user?.id) api.getBookings(user.id).then(setBookings).catch(() => setBookings([]));
  }, [user?.id]);

  const changeLang = (l: Lang) => {
    setLanguage(l);
    i18n.changeLanguage(l);
  };

  const doLogout = () => {
    logout();
    router.replace('/');
  };

  if (!user) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Avatar header */}
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(user.name || 'F').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.name}>{user.name}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{t(`auth.roles.${user.role}`)}</Text>
          </View>
          <Text style={styles.location}>📍 {user.village}, {user.state}</Text>

          <View style={styles.statsRow}>
            <Stat value={String(user.farmSize || 0)} label="Acres" />
            <Stat value={String((user.crops || []).length)} label="Crops" />
            <Stat value={String(scanHistory.length)} label="Scans" />
          </View>
        </View>

        {/* Language */}
        <Section title={t('profile.language')}>
          <View style={styles.langRow}>
            {LANGS.map((l) => (
              <TouchableOpacity
                key={l.code}
                style={[styles.langBtn, language === l.code && styles.langBtnActive]}
                onPress={() => changeLang(l.code)}
                testID={`profile-lang-${l.code}`}
              >
                <Text style={[styles.langText, language === l.code && styles.langTextActive]}>
                  {l.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>

        {/* Theme Toggle */}
        <Section title={t('profile.theme')}>
          <TouchableOpacity style={styles.themeRow} onPress={toggleTheme} testID="theme-toggle">
            <View style={styles.themeIconWrap}>
              {themeMode === 'dark' ? <Moon color={colors.primary} size={22} /> : <Sun color={colors.warning} size={22} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.themeTitle}>
                {themeMode === 'dark' ? t('profile.darkMode') : t('profile.lightMode')}
              </Text>
              <Text style={styles.themeSub}>
                {themeMode === 'dark' ? t('profile.darkModeSub') : t('profile.lightModeSub')}
              </Text>
            </View>
            <View style={[styles.themeSwitch, themeMode === 'dark' && styles.themeSwitchOn]}>
              <View style={[styles.themeThumb, themeMode === 'dark' && styles.themeThumbOn]} />
            </View>
          </TouchableOpacity>
        </Section>

        {/* Bookings */}
        {bookings.length > 0 && (
          <Section title={t('profile.myBookings')}>
            {bookings.slice(0, 5).map((b) => (
              <View key={b.id} style={styles.bookingCard}>
                <View style={styles.bookingIcon}><Plane color={colors.primary} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bookingPilot}>{b.pilot_name}</Text>
                  <Text style={styles.bookingMeta}>{b.drone_model} · {b.acres} acres · {b.scheduled_date}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: b.status === 'confirmed' ? colors.primary : colors.warning }]}>
                  <Text style={styles.statusText}>{b.status}</Text>
                </View>
              </View>
            ))}
          </Section>
        )}

        {/* Scan history */}
        {scanHistory.length > 0 && (
          <Section title={t('profile.scanHistory')}>
            {scanHistory.slice(0, 5).map((s) => (
              <View key={s.id} style={styles.scanCard}>
                <View style={styles.scanIcon}><Scan color={colors.primary} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.scanDisease}>{s.disease}</Text>
                  <Text style={styles.scanCrop}>{s.crop} · {new Date(s.created_at).toLocaleDateString()}</Text>
                </View>
                <Text style={styles.scanConf}>{s.confidence}%</Text>
              </View>
            ))}
          </Section>
        )}

        {/* Crops */}
        {user.crops?.length > 0 && (
          <Section title="My Crops">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {user.crops.map((c) => (
                <View key={c} style={styles.cropChip}>
                  <Sprout color={colors.primary} size={14} />
                  <Text style={styles.cropChipText}>{c}</Text>
                </View>
              ))}
            </View>
          </Section>
        )}

        <TouchableOpacity style={styles.logoutBtn} onPress={doLogout} testID="logout-btn">
          <LogOut color={colors.danger} size={18} />
          <Text style={styles.logoutText}>{t('profile.logout')}</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>Kissan AI v1.0 · Made with 🌾 for Indian farmers</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: any) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  hero: { alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, backgroundColor: colors.surface, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, ...shadows.soft },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm, ...shadows.floating },
  avatarText: { color: '#fff', fontSize: 36, fontWeight: '800' },
  name: { ...font.h2 },
  roleBadge: { backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginTop: 6 },
  roleBadgeText: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  location: { ...font.bodySmall, marginTop: 6 },
  statsRow: { flexDirection: 'row', gap: 24, marginTop: spacing.lg },
  statBox: { alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '800', color: colors.primaryDark },
  statLabel: { fontSize: 11, color: colors.textTertiary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },

  section: { padding: spacing.lg, paddingBottom: 0 },
  sectionTitle: { ...font.h3, marginBottom: spacing.sm, fontSize: 16 },
  sectionCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadows.soft },

  langRow: { flexDirection: 'row', gap: 6 },
  langBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.background, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  langBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  langTextActive: { color: '#fff' },

  bookingCard: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  bookingIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  bookingPilot: { fontWeight: '700', fontSize: 13 },
  bookingMeta: { fontSize: 11, color: colors.textTertiary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  statusText: { color: '#fff', fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },

  scanCard: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  scanIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  scanDisease: { fontWeight: '700', fontSize: 13 },
  scanCrop: { fontSize: 11, color: colors.textTertiary },
  scanConf: { fontWeight: '800', color: colors.primary },

  cropChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  cropChipText: { color: colors.primaryDark, fontWeight: '600', fontSize: 12, textTransform: 'capitalize' },

  logoutBtn: { flexDirection: 'row', margin: spacing.lg, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoutText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
  footer: { textAlign: 'center', color: colors.textTertiary, fontSize: 11, marginVertical: 8 },

  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  themeIconWrap: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  themeTitle: { fontWeight: '700', fontSize: 14, color: colors.textPrimary },
  themeSub: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
  themeSwitch: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.border, padding: 2, justifyContent: 'center' },
  themeSwitchOn: { backgroundColor: colors.primary },
  themeThumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', ...shadows.soft },
  themeThumbOn: { transform: [{ translateX: 20 }] },
});

import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image, ImageBackground,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Check, Sprout } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStore, Lang, Role } from '../src/store';
import { api } from '../src/api';
import i18n from '../src/i18n';
import { colors, radius, spacing, shadows, font } from '../src/theme';
import { INDIAN_STATES } from '../src/crops';

const LANGS: { code: Lang; label: string }[] = [
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

const ROLES: Role[] = ['farmer', 'buyer', 'retailer', 'fpo', 'officer', 'pilot'];

export default function Landing() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, setLanguage, setUser, isAuthenticated } = useStore();

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [profile, setProfile] = useState({
    role: 'farmer' as Role,
    name: '',
    village: '',
    state: 'Punjab',
    farmSize: '5',
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    // Defer navigation to after the root layout has mounted (fixes "Attempted to
    // navigate before mounting the Root Layout component" on native Expo Go).
    const id = setTimeout(() => {
      try { router.replace('/(tabs)/home'); } catch { /* navigator not ready */ }
    }, 0);
    return () => clearTimeout(id);
  }, [isAuthenticated]);

  const changeLang = (l: Lang) => {
    setLanguage(l);
    i18n.changeLanguage(l);
  };

  const sendOtp = async () => {
    if (!/^\d{10}$/.test(phone)) {
      Alert.alert('Invalid', 'Enter a valid 10-digit phone number');
      return;
    }
    try {
      await api.sendOtp(phone);
      setOtpSent(true);
    } catch {
      // demo fallback — still allow
      setOtpSent(true);
    }
  };

  const verifyOtp = async () => {
    if (otp !== '123456') {
      Alert.alert('Wrong OTP', 'Demo OTP is 123456');
      return;
    }
    setVerifying(true);
    try {
      const res = await api.verifyOtp(phone, otp);
      if (res.is_new_user) setNeedsProfile(true);
      else {
        const p = res.profile;
        setUser({
          id: p.id, phone: p.phone, name: p.name, village: p.village || '',
          state: p.state || 'Punjab', farmSize: p.farm_size || 0,
          crops: p.crops || [], role: p.role || 'farmer',
          language: p.language || language, avatarUrl: p.avatar_url,
          droneModel: p.drone_model, pricePerAcre: p.price_per_acre,
          serviceRadiusKm: p.service_radius_km,
        });
        router.replace('/(tabs)/home');
      }
    } catch (e) {
      setNeedsProfile(true);
    } finally {
      setVerifying(false);
    }
  };

  const saveProfile = async () => {
    if (!profile.name.trim()) {
      Alert.alert('Name required');
      return;
    }
    setVerifying(true);
    try {
      const crops = profile.role === 'farmer' ? ['wheat', 'paddy'] : [];
      const saved = await api.upsertProfile({
        phone,
        name: profile.name,
        village: profile.village,
        state: profile.state,
        farm_size: parseFloat(profile.farmSize || '0') || 0,
        crops,
        role: profile.role,
        language,
      });
      setUser({
        id: saved.id, phone: saved.phone, name: saved.name,
        village: saved.village || '', state: saved.state || 'Punjab',
        farmSize: saved.farm_size || 0, crops: saved.crops || [],
        role: saved.role, language: saved.language || language,
      });
      router.replace('/(tabs)/home');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save');
    } finally {
      setVerifying(false);
    }
  };

  const demoFarmer = async () => {
    setVerifying(true);
    try {
      const saved = await api.upsertProfile({
        phone: '9876543210', name: 'Gurpreet Singh', village: 'Ludhiana',
        state: 'Punjab', farm_size: 8, crops: ['wheat', 'paddy'],
        role: 'farmer', language,
      });
      setUser({
        id: saved.id, phone: saved.phone, name: saved.name,
        village: saved.village, state: saved.state, farmSize: saved.farm_size,
        crops: saved.crops, role: 'farmer', language,
      });
      router.replace('/(tabs)/home');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Network error — is the backend running?');
    } finally {
      setVerifying(false);
    }
  };

  const demoPilot = async () => {
    setVerifying(true);
    try {
      const saved = await api.upsertProfile({
        phone: '9876500003', name: 'Harjinder Singh', village: 'Ludhiana',
        state: 'Punjab', farm_size: 0, crops: [], role: 'pilot',
        language, drone_model: 'DJI Agras T40', price_per_acre: 400,
        service_radius_km: 30,
      });
      setUser({
        id: saved.id, phone: saved.phone, name: saved.name,
        village: saved.village, state: saved.state, farmSize: 0,
        crops: [], role: 'pilot', language,
        droneModel: 'DJI Agras T40', pricePerAcre: 400, serviceRadiusKm: 30,
      });
      router.replace('/(tabs)/home');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Network error');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Logo / Hero with field background */}
          <ImageBackground
            source={require('../assets/images/bg-fields.jpg')}
            style={styles.heroBg}
            imageStyle={{ borderRadius: radius.xl, opacity: 0.9 }}
          >
            <View style={styles.heroOverlay}>
              <Image source={require('../assets/images/logo-circle.jpg')} style={styles.logoImg} resizeMode="cover" />
              <Text style={styles.appNameHero}>{t('app.name')}</Text>
              <Text style={styles.taglineHero}>{t('app.tagline')}</Text>
            </View>
          </ImageBackground>

          {/* Language picker — inline on page */}
          <View style={styles.langRow} testID="language-picker">
            {LANGS.map((l) => (
              <TouchableOpacity
                key={l.code}
                style={[styles.langBtn, language === l.code && styles.langBtnActive]}
                onPress={() => changeLang(l.code)}
                testID={`lang-${l.code}`}
              >
                <Text style={[styles.langText, language === l.code && styles.langTextActive]}>
                  {l.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {!needsProfile ? (
            <>
              {/* Login card */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('auth.title')}</Text>
                <Text style={styles.cardSubtitle}>{t('auth.subtitle')}</Text>

                <View style={styles.phoneRow}>
                  <View style={styles.prefix}>
                    <Text style={styles.prefixText}>+91</Text>
                  </View>
                  <TextInput
                    style={styles.phoneInput}
                    placeholder={t('auth.phone')}
                    placeholderTextColor={colors.textTertiary}
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={phone}
                    onChangeText={(v) => setPhone(v.replace(/\D/g, ''))}
                    testID="phone-input"
                  />
                </View>

                {!otpSent ? (
                  <TouchableOpacity
                    style={[styles.primaryBtn, phone.length !== 10 && styles.btnDisabled]}
                    onPress={sendOtp}
                    disabled={phone.length !== 10}
                    testID="send-otp-btn"
                  >
                    <Text style={styles.primaryBtnText}>{t('auth.sendOtp')}</Text>
                    <ChevronRight color="#fff" size={18} />
                  </TouchableOpacity>
                ) : (
                  <>
                    <TextInput
                      style={styles.otpInput}
                      placeholder={t('auth.otp')}
                      placeholderTextColor={colors.textTertiary}
                      keyboardType="number-pad"
                      maxLength={6}
                      value={otp}
                      onChangeText={setOtp}
                      testID="otp-input"
                    />
                    <TouchableOpacity
                      style={[styles.primaryBtn, otp.length !== 6 && styles.btnDisabled]}
                      onPress={verifyOtp}
                      disabled={otp.length !== 6 || verifying}
                      testID="verify-otp-btn"
                    >
                      {verifying ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <>
                          <Text style={styles.primaryBtnText}>{t('auth.verify')}</Text>
                          <Check color="#fff" size={18} />
                        </>
                      )}
                    </TouchableOpacity>
                  </>
                )}

                <View style={styles.demoBadge}>
                  <Text style={styles.demoBadgeText}>🔑 {t('auth.demoOtp')}</Text>
                </View>
              </View>

              {/* Demo quick-login */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or try demo</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity style={styles.demoFarmerBtn} onPress={demoFarmer} disabled={verifying} testID="demo-farmer-btn">
                <Sprout color={colors.primary} size={22} />
                <Text style={styles.demoFarmerText}>{t('auth.tryDemoFarmer')}</Text>
                <ChevronRight color={colors.primary} size={18} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.demoPilotBtn} onPress={demoPilot} disabled={verifying} testID="demo-pilot-btn">
                <Text style={styles.demoPilotText}>🚁 {t('auth.tryDemoPilot')}</Text>
              </TouchableOpacity>
            </>
          ) : (
            /* Profile setup sheet (inline) */
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('auth.chooseRole')}</Text>

              <View style={styles.roleGrid}>
                {ROLES.map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.roleCell, profile.role === r && styles.roleCellActive]}
                    onPress={() => setProfile({ ...profile, role: r })}
                    testID={`role-${r}`}
                  >
                    <Text style={[styles.roleText, profile.role === r && styles.roleTextActive]}>
                      {t(`auth.roles.${r}`)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>{t('auth.name')}</Text>
              <TextInput
                style={styles.input}
                value={profile.name}
                onChangeText={(v) => setProfile({ ...profile, name: v })}
                placeholder={t('auth.name')}
                placeholderTextColor={colors.textTertiary}
                testID="profile-name"
              />

              <Text style={styles.label}>{t('auth.village')}</Text>
              <TextInput
                style={styles.input}
                value={profile.village}
                onChangeText={(v) => setProfile({ ...profile, village: v })}
                placeholder="Ludhiana"
                placeholderTextColor={colors.textTertiary}
                testID="profile-village"
              />

              <Text style={styles.label}>State</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {INDIAN_STATES.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.stateChip, profile.state === s && styles.stateChipActive]}
                    onPress={() => setProfile({ ...profile, state: s })}
                  >
                    <Text style={[styles.stateChipText, profile.state === s && { color: '#fff' }]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {profile.role === 'farmer' && (
                <>
                  <Text style={styles.label}>{t('auth.farmSize')}</Text>
                  <TextInput
                    style={styles.input}
                    value={profile.farmSize}
                    onChangeText={(v) => setProfile({ ...profile, farmSize: v.replace(/[^0-9.]/g, '') })}
                    keyboardType="decimal-pad"
                    placeholder="5"
                    placeholderTextColor={colors.textTertiary}
                    testID="profile-farmsize"
                  />
                </>
              )}

              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 16 }]}
                onPress={saveProfile}
                disabled={verifying}
                testID="save-profile-btn"
              >
                {verifying ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Text style={styles.primaryBtnText}>{t('auth.saveEnter')}</Text>
                    <ChevronRight color="#fff" size={18} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hero: { alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.xl },
  heroBg: { height: 180, justifyContent: 'center', alignItems: 'center', marginHorizontal: 0, marginTop: spacing.sm, marginBottom: spacing.xl, borderRadius: radius.xl, overflow: 'hidden' },
  heroOverlay: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  logoImg: { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: '#fff', marginBottom: 10 },
  appNameHero: { fontSize: 26, fontWeight: '800', color: '#fff', letterSpacing: -0.5, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  taglineHero: { fontSize: 13, color: '#FEF3C7', fontWeight: '600', marginTop: 4, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  logoCircle: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md,
    ...shadows.floating,
  },
  appName: { ...font.h1, fontSize: 30, color: colors.primaryDark, marginBottom: 4 },
  tagline: { ...font.bodySmall, color: colors.textSecondary },
  langRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.xl },
  langBtn: {
    flex: 1, paddingVertical: 12, borderRadius: radius.pill,
    backgroundColor: colors.surface, alignItems: 'center',
    borderWidth: 1.5, borderColor: colors.border,
  },
  langBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langText: { fontWeight: '600', color: colors.textSecondary, fontSize: 14 },
  langTextActive: { color: '#fff' },

  card: {
    backgroundColor: colors.surface, borderRadius: radius.xl,
    padding: spacing.xl, ...shadows.soft, marginBottom: spacing.lg,
  },
  cardTitle: { ...font.h2, marginBottom: 4 },
  cardSubtitle: { ...font.bodySmall, marginBottom: spacing.lg },

  phoneRow: {
    flexDirection: 'row', borderRadius: radius.md,
    borderWidth: 1.5, borderColor: colors.border, overflow: 'hidden',
    marginBottom: spacing.md, alignItems: 'center',
  },
  prefix: { paddingHorizontal: 14, paddingVertical: 14, backgroundColor: colors.primaryLight },
  prefixText: { fontWeight: '700', color: colors.primaryDark },
  phoneInput: { flex: 1, paddingVertical: 14, paddingHorizontal: 12, fontSize: 16, color: colors.textPrimary },

  otpInput: {
    borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border,
    paddingVertical: 14, paddingHorizontal: 14, fontSize: 22, fontWeight: '600',
    letterSpacing: 8, textAlign: 'center', marginBottom: spacing.md, color: colors.textPrimary,
  },

  primaryBtn: {
    flexDirection: 'row', backgroundColor: colors.primary, paddingVertical: 16,
    borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 6,
    ...shadows.floating,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnDisabled: { opacity: 0.4 },

  demoBadge: {
    marginTop: spacing.md, backgroundColor: colors.primaryLight, padding: 10,
    borderRadius: radius.md, alignItems: 'center',
  },
  demoBadgeText: { color: colors.primaryDark, fontWeight: '600', fontSize: 13 },

  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.lg, gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textTertiary, fontSize: 12, fontWeight: '500' },

  demoFarmerBtn: {
    flexDirection: 'row', backgroundColor: colors.primaryLight, paddingVertical: 16,
    borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8,
    marginBottom: 10, borderWidth: 1.5, borderColor: colors.primary,
  },
  demoFarmerText: { color: colors.primaryDark, fontWeight: '700', fontSize: 16 },
  demoPilotBtn: {
    paddingVertical: 12, borderRadius: radius.md, alignItems: 'center',
    backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border,
  },
  demoPilotText: { color: colors.textSecondary, fontWeight: '600' },

  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.lg },
  roleCell: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill,
    backgroundColor: colors.background, borderWidth: 1.5, borderColor: colors.border,
  },
  roleCellActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleText: { fontWeight: '600', color: colors.textSecondary, fontSize: 13 },
  roleTextActive: { color: '#fff' },

  label: { ...font.caption, marginBottom: 6, marginTop: 4 },
  input: {
    borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border,
    paddingVertical: 12, paddingHorizontal: 12, fontSize: 15, color: colors.textPrimary,
    marginBottom: 12,
  },
  stateChip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, marginRight: 8,
  },
  stateChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stateChipText: { color: colors.textSecondary, fontWeight: '500', fontSize: 13 },
});

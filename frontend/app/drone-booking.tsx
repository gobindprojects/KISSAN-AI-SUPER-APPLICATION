import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, Animated, Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Plane, Star, Radio } from 'lucide-react-native';
import { useStore } from '../src/store';
import { api } from '../src/api';
import { colors, radius, spacing, shadows, font } from '../src/theme';

type Step = 'form' | 'searching' | 'pilots' | 'bookings';

export default function DroneBooking() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useStore();
  const [step, setStep] = useState<Step>('form');
  const [form, setForm] = useState({
    location: user?.village || 'Ludhiana', acres: '5',
    chemical: '', date: new Date().toISOString().split('T')[0],
  });
  const [pilots, setPilots] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    if (user?.id) {
      api.getBookings(user.id).then(setBookings).catch(() => setBookings([]));
    }
  }, [user?.id]);

  const findPilots = async () => {
    setStep('searching');
    const [res] = await Promise.all([
      api.pilots().catch(() => []),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    setPilots(res);
    setStep('pilots');
  };

  const bookPilot = async (p: any) => {
    if (!user?.id) return;
    setBooking(true);
    try {
      await api.createBooking({
        farmer_id: user.id, pilot_id: p.id, pilot_name: p.name,
        drone_model: p.drone_model, acres: parseFloat(form.acres) || 1,
        chemical: form.chemical, village: form.location,
        price_per_acre: p.price_per_acre, scheduled_date: form.date,
      });
      Alert.alert('✅ ' + t('drone.bookingSuccess'), `${p.name} — ${form.acres} acres`);
      const updated = await api.getBookings(user.id);
      setBookings(updated);
      setTimeout(() => router.back(), 1200);
    } catch (e: any) {
      Alert.alert('Failed', e.message);
    } finally {
      setBooking(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft color={colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('drone.title')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, step !== 'bookings' && styles.tabActive]}
          onPress={() => setStep('form')}
          testID="drone-tab-new"
        >
          <Text style={[styles.tabText, step !== 'bookings' && styles.tabTextActive]}>{t('drone.findPilots')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, step === 'bookings' && styles.tabActive]}
          onPress={() => setStep('bookings')}
          testID="drone-tab-bookings"
        >
          <Text style={[styles.tabText, step === 'bookings' && styles.tabTextActive]}>{t('drone.bookings')} ({bookings.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        {step === 'form' && (
          <View style={styles.card}>
            <Text style={styles.label}>{t('drone.location')}</Text>
            <TextInput style={styles.input} value={form.location} onChangeText={(v) => setForm({ ...form, location: v })} placeholderTextColor={colors.textTertiary} />
            <Text style={styles.label}>{t('drone.acres')}</Text>
            <TextInput style={styles.input} value={form.acres} onChangeText={(v) => setForm({ ...form, acres: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" placeholderTextColor={colors.textTertiary} testID="drone-acres" />
            <Text style={styles.label}>{t('drone.chemical')}</Text>
            <TextInput style={styles.input} value={form.chemical} onChangeText={(v) => setForm({ ...form, chemical: v })} placeholder="e.g. Urea / Propiconazole" placeholderTextColor={colors.textTertiary} />
            <Text style={styles.label}>{t('drone.date')}</Text>
            <TextInput style={styles.input} value={form.date} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="2026-02-20" placeholderTextColor={colors.textTertiary} />

            <TouchableOpacity style={styles.primaryBtn} onPress={findPilots} testID="find-pilots-btn">
              <Radio color="#fff" size={18} />
              <Text style={styles.primaryBtnText}>{t('drone.findPilots')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 'searching' && <RadarSearch />}

        {step === 'pilots' && (
          <>
            <Text style={styles.sectionTitle}>
              {pilots.filter(p => p.online).length} {t('drone.findPilots')}
            </Text>
            {pilots.map((p) => (
              <View key={p.id} style={styles.pilotCard} testID={`pilot-${p.id}`}>
                <View style={styles.pilotHead}>
                  <View style={[styles.pilotAvatar, !p.online && { opacity: 0.5 }]}>
                    <Text style={styles.pilotAvatarText}>{p.name.charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.pilotName}>{p.name}</Text>
                      {p.online && <View style={styles.onlineDot} />}
                    </View>
                    <Text style={styles.pilotDrone}>{p.drone_model}</Text>
                    <View style={styles.pilotStats}>
                      <Star color={colors.warning} size={12} fill={colors.warning} />
                      <Text style={styles.pilotStatText}>{p.rating}</Text>
                      <Text style={styles.pilotStatDot}>·</Text>
                      <Text style={styles.pilotStatText}>{p.jobs_completed} {t('drone.jobsDone')}</Text>
                      <Text style={styles.pilotStatDot}>·</Text>
                      <Text style={styles.pilotStatText}>{p.area}</Text>
                    </View>
                  </View>
                  <View style={styles.pricePill}>
                    <Text style={styles.priceAmount}>₹{p.price_per_acre}</Text>
                    <Text style={styles.priceUnit}>{t('drone.pricePerAcre')}</Text>
                  </View>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total ({form.acres} acres) · {t('drone.eta')}</Text>
                  <Text style={styles.totalValue}>₹{Math.round((parseFloat(form.acres) || 0) * p.price_per_acre).toLocaleString()}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.bookBtn, !p.online && styles.btnDisabled]}
                  onPress={() => p.online && bookPilot(p)}
                  disabled={!p.online || booking}
                  testID={`book-${p.id}`}
                >
                  {booking ? <ActivityIndicator color="#fff" /> : <Text style={styles.bookBtnText}>✅ {t('drone.book')}</Text>}
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}

        {step === 'bookings' && (
          <>
            {bookings.length === 0 ? (
              <Text style={styles.empty}>{t('drone.noBookings')}</Text>
            ) : (
              bookings.map((b) => (
                <View key={b.id} style={styles.pilotCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.pilotAvatar}><Plane color="#fff" size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pilotName}>{b.pilot_name}</Text>
                      <Text style={styles.pilotDrone}>{b.drone_model} · {b.acres} acres</Text>
                      <Text style={styles.pilotDrone}>{b.scheduled_date} · {b.village}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: colors.warning }]}>
                      <Text style={styles.statusText}>{b.status}</Text>
                    </View>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total cost</Text>
                    <Text style={styles.totalValue}>₹{(b.acres * b.price_per_acre).toLocaleString()}</Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function RadarSearch() {
  const { t } = useTranslation();
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = (v: Animated.Value, delay: number) =>
      Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 2000, delay, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])).start();
    loop(a1, 0); loop(a2, 1000);
  }, []);

  const ring = (v: Animated.Value) => ({
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 2.2] }) }],
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
  });

  return (
    <View style={styles.radar}>
      <Animated.View style={[styles.ring, ring(a1)]} />
      <Animated.View style={[styles.ring, ring(a2)]} />
      <View style={styles.radarCenter}>
        <Plane color="#fff" size={32} />
      </View>
      <Text style={styles.radarText}>{t('drone.searching')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: 8, marginBottom: spacing.sm },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  tabText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: colors.primary },

  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, ...shadows.soft },
  label: { ...font.caption, marginBottom: 6, marginTop: 10 },
  input: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, padding: 12, fontSize: 15, color: colors.textPrimary },
  primaryBtn: { flexDirection: 'row', backgroundColor: colors.primary, padding: 16, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: spacing.lg, ...shadows.floating },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  sectionTitle: { ...font.h3, marginBottom: spacing.sm },
  pilotCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  pilotHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  pilotAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  pilotAvatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  pilotName: { ...font.h3, fontSize: 15 },
  pilotDrone: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  pilotStats: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  pilotStatText: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  pilotStatDot: { fontSize: 11, color: colors.textTertiary },
  pricePill: { alignItems: 'flex-end' },
  priceAmount: { ...font.h3, fontSize: 18, color: colors.primaryDark },
  priceUnit: { fontSize: 10, color: colors.textTertiary },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, marginTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  totalValue: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  bookBtn: { backgroundColor: colors.primary, padding: 12, borderRadius: radius.md, alignItems: 'center', marginTop: 6 },
  bookBtnText: { color: '#fff', fontWeight: '700' },
  btnDisabled: { opacity: 0.4 },

  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  statusText: { color: '#fff', fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },

  radar: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  ring: { position: 'absolute', width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: colors.primary },
  radarCenter: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.floating },
  radarText: { marginTop: 40, color: colors.textSecondary, fontWeight: '600' },

  empty: { textAlign: 'center', padding: 40, color: colors.textTertiary },
});

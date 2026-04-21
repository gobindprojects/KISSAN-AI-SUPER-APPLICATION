import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Scan, LineChart, Plane, FileText, Droplets, Bug, Snowflake, TrendingUp,
  Target, Recycle, Sprout, CloudSun, RefreshCw, MapPin, Bell, Mic,
  BookOpen, Globe, MessageCircle, X, Search,
} from 'lucide-react-native';
import { useStore } from '../../src/store';
import { api, fetchWeather, weatherIcon, searchPlaces } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

const QUICK_ACTIONS = [
  { key: 'scanCrop', route: '/(tabs)/scan', Icon: Scan, color: '#15803D' },
  { key: 'mandi', route: '/(tabs)/market', Icon: LineChart, color: '#0EA5E9' },
  { key: 'bestCrops', route: '/modules/best-crops', Icon: TrendingUp, color: '#F59E0B', labelKey: 'bestCrops.title' },
  { key: 'drone', route: '/drone-booking', Icon: Plane, color: '#8B5CF6' },
  { key: 'schemes', route: '/schemes', Icon: FileText, color: '#14B8A6' },
  { key: 'learning', route: '/learning', Icon: BookOpen, color: '#10B981', labelKey: 'learning.title' },
  { key: 'explore', route: '/explore', Icon: Globe, color: '#EC4899', labelKey: 'explore.title' },
  { key: 'chat', route: '/chat', Icon: MessageCircle, color: '#6366F1', labelKey: 'chat.title' },
  { key: 'irrigation', route: '/modules/irrigation', Icon: Droplets, color: '#06B6D4' },
  { key: 'waste', route: '/modules/waste', Icon: Recycle, color: '#84CC16' },
  { key: 'precision', route: '/modules/precision', Icon: Target, color: '#F97316' },
  { key: 'advisory', route: '/modules/advisory', Icon: CloudSun, color: '#EAB308' },
];

type Task = { icon: string; text: string; priority: string };

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, weatherLocation, language, setWeatherLocation } = useStore();
  const [weather, setWeather] = useState<any>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksSource, setTasksSource] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [taskLoading, setTaskLoading] = useState(false);
  const [locPickerOpen, setLocPickerOpen] = useState(false);
  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<any[]>([]);

  const loadWeather = async () => {
    try {
      const data = await fetchWeather(weatherLocation.lat, weatherLocation.lon);
      setWeather(data);
      return data;
    } catch {
      setWeather(null);
      return null;
    }
  };

  const loadTasks = useCallback(async (w?: any) => {
    setTaskLoading(true);
    try {
      const weatherData = w || weather;
      const payload = {
        crops: user?.crops || ['wheat', 'paddy'],
        state: user?.state || 'Punjab',
        farm_size: user?.farmSize || 5,
        temp: weatherData?.current?.temperature_2m ?? 28,
        humidity: weatherData?.current?.relative_humidity_2m ?? 60,
        wind_speed: weatherData?.current?.wind_speed_10m ?? 8,
        rain_prob: weatherData?.daily?.precipitation_probability_max?.[0] ?? 10,
        soil_temp: 25,
      };
      const res = await api.smartTasks(payload);
      setTasks(res.tasks);
      setTasksSource(res.source);
    } catch {
      setTasks([]);
    } finally {
      setTaskLoading(false);
    }
  }, [user, weather, weatherLocation]);

  const loadAll = async () => {
    setLoading(true);
    const w = await loadWeather();
    await loadTasks(w);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, [weatherLocation.lat, weatherLocation.lon]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const temp = weather?.current?.temperature_2m;
  const humidity = weather?.current?.relative_humidity_2m;
  const wind = weather?.current?.wind_speed_10m;
  const uv = weather?.current?.uv_index ?? 0;
  const code = weather?.current?.weather_code ?? 0;

  const stress = temp > 35 ? t('dashboard.stressHigh') : temp > 30 ? t('dashboard.stressMedium') : t('dashboard.stressLow');
  const stressColor = temp > 35 ? colors.danger : temp > 30 ? colors.warning : colors.primary;

  const priorityColor = (p: string) =>
    p === 'alert' ? colors.danger : p === 'warn' ? colors.warning : p === 'good' ? colors.primary : colors.info;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{t('dashboard.greeting')},</Text>
            <Text style={styles.userName}>{user?.name || 'Farmer'} 👋</Text>
            <TouchableOpacity style={styles.locationPill} onPress={() => setLocPickerOpen(true)} testID="location-pill">
              <MapPin size={12} color={colors.textSecondary} />
              <Text style={styles.locationText}>{weatherLocation.name}</Text>
              <Text style={styles.locationChange}>{' · ' + t('location.change')}</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.bell} onPress={() => router.push('/chat')} testID="chat-header">
            <MessageCircle color={colors.textPrimary} size={22} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.bell, { marginLeft: 6 }]} testID="notif-bell">
            <Bell color={colors.textPrimary} size={22} />
          </TouchableOpacity>
        </View>

        {/* Weather hero card */}
        <View style={styles.weatherCard} testID="weather-card">
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <View style={styles.weatherTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.weatherIcon}>{weatherIcon(code)}</Text>
                  <Text style={styles.temp}>{temp != null ? `${Math.round(temp)}°C` : '—'}</Text>
                  <View style={[styles.stressBadge, { backgroundColor: stressColor + '22', borderColor: stressColor }]}>
                    <View style={[styles.stressDot, { backgroundColor: stressColor }]} />
                    <Text style={[styles.stressText, { color: stressColor }]}>{t('dashboard.stress')}: {stress}</Text>
                  </View>
                </View>
                <View style={styles.weatherStats}>
                  <Stat label={t('dashboard.humidity')} value={humidity != null ? `${humidity}%` : '—'} />
                  <Stat label={t('dashboard.wind')} value={wind != null ? `${wind} km/h` : '—'} />
                  <Stat label={t('dashboard.uv')} value={`${Math.round(uv)}`} />
                </View>
              </View>

              {weather?.daily?.time && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.forecast}>
                  {weather.daily.time.map((d: string, i: number) => (
                    <View key={d} style={styles.forecastDay}>
                      <Text style={styles.forecastLabel}>
                        {i === 0 ? 'Today' : new Date(d).toLocaleDateString('en', { weekday: 'short' })}
                      </Text>
                      <Text style={styles.forecastIcon}>{weatherIcon(weather.daily.weather_code[i])}</Text>
                      <Text style={styles.forecastTemp}>
                        {Math.round(weather.daily.temperature_2m_max[i])}°
                      </Text>
                      <Text style={styles.forecastTempLow}>
                        {Math.round(weather.daily.temperature_2m_min[i])}°
                      </Text>
                      {weather.daily.precipitation_probability_max[i] > 30 && (
                        <Text style={styles.forecastRain}>
                          💧{weather.daily.precipitation_probability_max[i]}%
                        </Text>
                      )}
                    </View>
                  ))}
                </ScrollView>
              )}
            </>
          )}
        </View>

        {/* Smart tasks */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('dashboard.todayTasks')}</Text>
          <TouchableOpacity onPress={() => loadTasks()} style={styles.refreshBtn} testID="refresh-tasks">
            {taskLoading ? <ActivityIndicator color={colors.primary} size="small" /> : <RefreshCw color={colors.primary} size={16} />}
          </TouchableOpacity>
        </View>
        {tasksSource === 'gemini' && (
          <View style={styles.aiPill}>
            <Text style={styles.aiPillText}>✨ AI-generated</Text>
          </View>
        )}
        <View style={styles.tasksCard}>
          {tasks.map((task, i) => (
            <View key={i} style={[styles.taskRow, i === tasks.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={[styles.taskIconWrap, { backgroundColor: priorityColor(task.priority) + '22' }]}>
                <Text style={styles.taskIcon}>{task.icon}</Text>
              </View>
              <Text style={styles.taskText}>{task.text}</Text>
              <View style={[styles.priorityDot, { backgroundColor: priorityColor(task.priority) }]} />
            </View>
          ))}
          {tasks.length === 0 && !taskLoading && (
            <Text style={styles.emptyText}>{t('common.loading')}</Text>
          )}
        </View>

        {/* Quick actions */}
        <Text style={styles.sectionTitle}>{t('dashboard.quickActions')}</Text>
        <View style={styles.grid}>
          {QUICK_ACTIONS.map((a) => (
            <TouchableOpacity
              key={a.key}
              style={styles.gridCell}
              onPress={() => router.push(a.route as any)}
              testID={`qa-${a.key}`}
            >
              <View style={[styles.gridIconWrap, { backgroundColor: a.color + '18' }]}>
                <a.Icon color={a.color} size={24} strokeWidth={2.2} />
              </View>
              <Text style={styles.gridLabel} numberOfLines={2}>{a.labelKey ? t(a.labelKey) : t(`modules.${a.key}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* Location picker */}
      <Modal visible={locPickerOpen} animationType="slide" transparent onRequestClose={() => setLocPickerOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('location.change')}</Text>
              <TouchableOpacity onPress={() => setLocPickerOpen(false)}><X color={colors.textSecondary} size={24} /></TouchableOpacity>
            </View>
            <View style={styles.locSearchBar}>
              <Search color={colors.textTertiary} size={18} />
              <TextInput
                style={styles.locSearchInput}
                placeholder={t('location.search')}
                placeholderTextColor={colors.textTertiary}
                value={locQuery}
                onChangeText={async (v) => {
                  setLocQuery(v);
                  if (v.length > 1) {
                    try { setLocResults(await searchPlaces(v)); } catch { setLocResults([]); }
                  }
                }}
                testID="loc-search-input"
              />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              {locResults.map((r, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.locRow}
                  onPress={() => {
                    setWeatherLocation({ name: `${r.name}${r.admin1 ? ', ' + r.admin1 : ''}`, lat: r.latitude, lon: r.longitude });
                    setLocPickerOpen(false);
                    setLocQuery('');
                    setLocResults([]);
                  }}
                  testID={`loc-result-${i}`}
                >
                  <MapPin color={colors.primary} size={16} />
                  <Text style={styles.locRowText}>{r.name}{r.admin1 ? `, ${r.admin1}` : ''}{r.country_code ? ` · ${r.country_code}` : ''}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Floating voice AI button */}
      <TouchableOpacity
        style={styles.voiceFab}
        onPress={() => router.push('/voice')}
        testID="voice-fab"
      >
        <Mic color="#fff" size={26} strokeWidth={2.4} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: 120 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  greeting: { ...font.bodySmall },
  userName: { ...font.h2, fontSize: 22, marginTop: 2 },
  locationPill: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  locationText: { ...font.bodySmall, fontSize: 12 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },

  weatherCard: {
    backgroundColor: colors.weatherStart, borderRadius: radius.xl,
    padding: spacing.lg, marginBottom: spacing.lg, ...shadows.soft,
    borderWidth: 1, borderColor: '#BAE6FD',
  },
  weatherTopRow: { flexDirection: 'row', alignItems: 'flex-start' },
  weatherIcon: { fontSize: 44 },
  temp: { fontSize: 44, fontWeight: '700', color: colors.textPrimary, marginTop: -8, letterSpacing: -1 },
  stressBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, alignSelf: 'flex-start', marginTop: 4 },
  stressDot: { width: 7, height: 7, borderRadius: 4 },
  stressText: { fontSize: 11, fontWeight: '700' },
  weatherStats: { gap: 6 },
  statBox: { backgroundColor: '#ffffffaa', borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, minWidth: 90, alignItems: 'flex-end' },
  statValue: { fontWeight: '700', fontSize: 14, color: colors.textPrimary },
  statLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '500' },
  forecast: { marginTop: spacing.md, marginHorizontal: -spacing.lg, paddingHorizontal: spacing.lg },
  forecastDay: { backgroundColor: '#ffffffcc', borderRadius: radius.md, padding: 10, alignItems: 'center', marginRight: 8, minWidth: 58 },
  forecastLabel: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginBottom: 4 },
  forecastIcon: { fontSize: 20 },
  forecastTemp: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginTop: 2 },
  forecastTempLow: { fontSize: 11, color: colors.textTertiary },
  forecastRain: { fontSize: 10, color: colors.info, marginTop: 2, fontWeight: '600' },

  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  sectionTitle: { ...font.h3, marginBottom: spacing.sm, marginTop: spacing.sm },
  refreshBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  aiPill: { alignSelf: 'flex-start', backgroundColor: '#F3E8FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginBottom: 8 },
  aiPillText: { fontSize: 10, color: '#7C3AED', fontWeight: '700' },

  tasksCard: { backgroundColor: colors.surface, borderRadius: radius.xl, paddingHorizontal: spacing.md, ...shadows.soft, marginBottom: spacing.lg },
  taskRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
  taskIconWrap: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  taskIcon: { fontSize: 20 },
  taskText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 18 },
  priorityDot: { width: 8, height: 8, borderRadius: 4 },
  emptyText: { padding: 20, textAlign: 'center', color: colors.textTertiary },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  gridCell: { width: '25%', padding: 4, marginBottom: 8 },
  gridIconWrap: { aspectRatio: 1, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', marginBottom: 6, ...shadows.soft, backgroundColor: colors.surface },
  gridLabel: { fontSize: 11, fontWeight: '600', textAlign: 'center', color: colors.textPrimary },

  voiceFab: {
    position: 'absolute', bottom: 88, right: 20,
    width: 58, height: 58, borderRadius: 29, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', ...shadows.floating,
  },
  locationChange: { fontSize: 11, color: colors.primary, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { ...font.h2, fontSize: 20 },
  locSearchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, gap: 8, marginBottom: 10 },
  locSearchInput: { flex: 1, padding: 12, fontSize: 15, color: colors.textPrimary },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  locRowText: { fontSize: 14, color: colors.textPrimary },
});

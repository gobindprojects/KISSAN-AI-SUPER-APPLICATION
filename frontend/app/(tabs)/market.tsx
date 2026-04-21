import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, Modal, Alert, RefreshControl, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Search, TrendingUp, TrendingDown, X, Plus, Store, Wheat, Wrench, Beef, FlaskConical, HeartHandshake, Grid3x3 } from 'lucide-react-native';
import Svg, { Polyline } from 'react-native-svg';
import { useStore } from '../../src/store';
import { api } from '../../src/api';
import { CROPS, searchCrops, cropLabel } from '../../src/crops';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

type Tab = 'prices' | 'listings';

export default function Market() {
  const { t } = useTranslation();
  const { language, user } = useStore();
  const [tab, setTab] = useState<Tab>('prices');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('nav.market')}</Text>
      </View>
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'prices' && styles.tabActive]}
          onPress={() => setTab('prices')}
          testID="tab-prices"
        >
          <TrendingUp size={16} color={tab === 'prices' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.tabText, tab === 'prices' && styles.tabTextActive]}>{t('market.tabPrices')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'listings' && styles.tabActive]}
          onPress={() => setTab('listings')}
          testID="tab-listings"
        >
          <Store size={16} color={tab === 'listings' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.tabText, tab === 'listings' && styles.tabTextActive]}>{t('market.tabListings')}</Text>
        </TouchableOpacity>
      </View>

      {tab === 'prices' ? <PricesTab /> : <ListingsTab />}
    </SafeAreaView>
  );
}

function PricesTab() {
  const { t } = useTranslation();
  const { language } = useStore();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('wheat');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = async (cropId: string) => {
    setLoading(true);
    try {
      const res = await api.mandi(cropId);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(selected);
  }, [selected]);

  const cropsMatched = searchCrops(query, language);
  const stats = data?.records && data.records.length > 0 ? {
    top: data.records[0],
    low: data.records[data.records.length - 1],
    bestMax: Math.max(...data.records.map((r: any) => r.max_price)),
  } : null;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(selected); setRefreshing(false); }} />}
    >
      <View style={styles.searchBar}>
        <Search size={18} color={colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('market.searchCrop')}
          placeholderTextColor={colors.textTertiary}
          value={query}
          onChangeText={setQuery}
          testID="market-search"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cropStrip}>
        {cropsMatched.slice(0, 30).map((c) => (
          <TouchableOpacity
            key={c.id}
            style={[styles.cropChip, selected === c.id && styles.cropChipActive]}
            onPress={() => { setSelected(c.id); setQuery(''); }}
            testID={`crop-chip-${c.id}`}
          >
            <Text style={styles.cropEmoji}>{c.emoji}</Text>
            <Text style={[styles.cropChipText, selected === c.id && { color: '#fff' }]}>
              {cropLabel(c, language)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {data && (
        <View style={[styles.badge, { backgroundColor: data.source === 'live' ? colors.primary : colors.warning }]}>
          <Text style={styles.badgeText}>{data.source === 'live' ? t('market.live') : t('market.demo')}</Text>
        </View>
      )}

      {loading ? (
        <View style={{ padding: 40, alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : stats ? (
        <>
          <View style={styles.statsRow}>
            <MiniStat label={t('market.max')} value={`₹${stats.top.modal_price}`} color={colors.primary} />
            <MiniStat label={t('market.min')} value={`₹${stats.low.modal_price}`} color={colors.warning} />
            <MiniStat label="Best" value={`₹${stats.bestMax}`} color={colors.info} />
          </View>

          {data.records.map((r: any, i: number) => (
            <PriceCard key={`${r.state}-${r.market}-${i}`} record={r} best={i === 0} />
          ))}
        </>
      ) : (
        <Text style={styles.empty}>{t('market.noResults')}</Text>
      )}
    </ScrollView>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={[styles.miniStat, { borderLeftColor: color }]}>
      <Text style={styles.miniStatLabel}>{label}</Text>
      <Text style={[styles.miniStatValue, { color }]}>{value}</Text>
    </View>
  );
}

function PriceCard({ record, best }: { record: any; best?: boolean }) {
  const { t } = useTranslation();
  const trend = record.trend || [];
  const up = record.change_pct >= 0;
  return (
    <View style={[styles.priceCard, best && styles.priceCardBest]} testID={`price-${record.market}`}>
      <View style={{ flex: 1 }}>
        {best && <View style={styles.bestBadge}><Text style={styles.bestBadgeText}>🏆 {t('market.topMarket')}</Text></View>}
        <Text style={styles.marketName}>{record.market}</Text>
        <Text style={styles.marketState}>{record.state} · {record.grade || 'FAQ'}</Text>
        <View style={styles.priceRow}>
          <View>
            <Text style={styles.priceLabel}>{t('market.modal')}</Text>
            <Text style={styles.priceModal}>₹{record.modal_price}</Text>
          </View>
          <View style={styles.priceMinMax}>
            <Text style={styles.priceSmall}>↓ ₹{record.min_price}</Text>
            <Text style={styles.priceSmall}>↑ ₹{record.max_price}</Text>
          </View>
        </View>
        <View style={[styles.changeTag, { backgroundColor: (up ? colors.primary : colors.danger) + '22' }]}>
          {up ? <TrendingUp size={11} color={colors.primary} /> : <TrendingDown size={11} color={colors.danger} />}
          <Text style={[styles.changeTagText, { color: up ? colors.primary : colors.danger }]}>
            {Math.abs(record.change_pct).toFixed(1)}%
          </Text>
        </View>
      </View>
      {trend.length > 0 && <Sparkline data={trend} up={up} />}
    </View>
  );
}

function Sparkline({ data, up }: { data: number[]; up: boolean }) {
  const w = 72, h = 44;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <Polyline points={pts} fill="none" stroke={up ? colors.primary : colors.danger} strokeWidth={2.2} />
    </Svg>
  );
}

function ListingsTab() {
  const { t } = useTranslation();
  const { user } = useStore();
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ type: 'B2B', category: 'crops', crop: '', qty: '', price: '', description: '', grade: '' });
  const [category, setCategory] = useState('all');

  const CATEGORIES: { key: string; label: string; Icon: any; emoji: string }[] = [
    { key: 'all', label: t('market.catAll'), Icon: Grid3x3, emoji: '🛒' },
    { key: 'crops', label: t('market.catCrops'), Icon: Wheat, emoji: '🌾' },
    { key: 'tools', label: t('market.catTools'), Icon: Wrench, emoji: '🚜' },
    { key: 'livestock', label: t('market.catLivestock'), Icon: Beef, emoji: '🐄' },
    { key: 'inputs', label: t('market.catInputs'), Icon: FlaskConical, emoji: '🧪' },
    { key: 'services', label: t('market.catServices'), Icon: HeartHandshake, emoji: '🤝' },
  ];

  const CAT_EMOJI: Record<string, string> = { crops: '🌾', tools: '🚜', livestock: '🐄', inputs: '🧪', services: '🤝' };

  const load = async () => {
    setLoading(true);
    try {
      setListings(await api.listings());
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!form.crop.trim() || !form.qty.trim() || !form.price.trim()) {
      Alert.alert('Missing fields', 'Name, quantity and price are required');
      return;
    }
    try {
      await api.createListing({
        seller_id: user?.id || 'anon',
        seller_name: user?.name || 'Anonymous',
        type: form.type, category: form.category,
        crop: form.crop, qty: form.qty,
        price: form.price, description: form.description,
        grade: form.grade, village: user?.village || '',
      });
      setShowForm(false);
      setForm({ type: 'B2B', category: 'crops', crop: '', qty: '', price: '', description: '', grade: '' });
      await load();
    } catch (e: any) {
      Alert.alert('Failed', e.message);
    }
  };

  const filtered = category === 'all' ? listings : listings.filter((l) => (l.category || 'crops') === category);
  const counts: Record<string, number> = { all: listings.length };
  listings.forEach((l) => {
    const c = l.category || 'crops';
    counts[c] = (counts[c] || 0) + 1;
  });

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <TouchableOpacity style={styles.postBtn} onPress={() => setShowForm(true)} testID="open-post-listing">
          <Plus color="#fff" size={20} />
          <Text style={styles.postBtnText}>{t('market.postListing')}</Text>
        </TouchableOpacity>

        {/* Category chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }} contentContainerStyle={{ gap: 8 }}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c.key}
              style={[styles.catChip, category === c.key && styles.catChipActive]}
              onPress={() => setCategory(c.key)}
              testID={`cat-chip-${c.key}`}
            >
              <Text style={styles.catEmoji}>{c.emoji}</Text>
              <Text style={[styles.catChipText, category === c.key && { color: '#fff' }]}>{c.label}</Text>
              {(counts[c.key] || 0) > 0 && (
                <View style={[styles.catCount, category === c.key && { backgroundColor: '#ffffff33' }]}>
                  <Text style={[styles.catCountText, category === c.key && { color: '#fff' }]}>{counts[c.key] || 0}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <Text style={styles.empty}>{t('market.listingsEmpty')}</Text>
        ) : (
          filtered.map((l) => (
            <View key={l.id} style={styles.listingCard} testID={`listing-${l.id}`}>
              <View style={styles.listingHeader}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <View style={[styles.listingTypeTag, { backgroundColor: l.type === 'B2B' ? colors.primary : colors.info }]}>
                    <Text style={styles.listingTypeText}>{l.type}</Text>
                  </View>
                  <View style={styles.catTag}>
                    <Text style={styles.catTagText}>{CAT_EMOJI[l.category || 'crops']} {t(`market.cat${(l.category || 'crops').charAt(0).toUpperCase() + (l.category || 'crops').slice(1)}`)}</Text>
                  </View>
                </View>
                <Text style={styles.listingPrice}>{l.price}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <Text style={{ fontSize: 18 }}>{CAT_EMOJI[l.category || 'crops']}</Text>
                <Text style={styles.listingCrop}>{l.crop}</Text>
              </View>
              <Text style={styles.listingMeta}>
                {l.qty}{l.grade ? ` · ${l.grade}` : ''}{l.village ? ` · ${l.village}` : ''}
              </Text>
              {l.description ? <Text style={styles.listingDesc}>{l.description}</Text> : null}
              <Text style={styles.listingSeller}>— {l.seller_name}</Text>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={showForm} animationType="slide" onRequestClose={() => setShowForm(false)} transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('market.postSell')}</Text>
              <TouchableOpacity onPress={() => setShowForm(false)} testID="close-listing-form">
                <X color={colors.textSecondary} size={24} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={styles.inputLabel}>{t('market.type')}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {['B2B', 'P2P'].map((t2) => (
                  <TouchableOpacity
                    key={t2}
                    style={[styles.typeChip, form.type === t2 && styles.typeChipActive]}
                    onPress={() => setForm({ ...form, type: t2 })}
                  >
                    <Text style={[styles.typeChipText, form.type === t2 && { color: '#fff' }]}>{t2}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.inputLabel}>{t('market.category')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginBottom: 12 }}>
                {CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.catChip, form.category === c.key && styles.catChipActive]}
                    onPress={() => setForm({ ...form, category: c.key })}
                  >
                    <Text style={styles.catEmoji}>{c.emoji}</Text>
                    <Text style={[styles.catChipText, form.category === c.key && { color: '#fff' }]}>{c.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={styles.inputLabel}>{t('market.crop')}</Text>
              <TextInput style={styles.input} value={form.crop} onChangeText={(v) => setForm({ ...form, crop: v })} placeholder="Wheat / Tractor / Buffalo..." placeholderTextColor={colors.textTertiary} testID="listing-crop" />
              <Text style={styles.inputLabel}>{t('market.qty')}</Text>
              <TextInput style={styles.input} value={form.qty} onChangeText={(v) => setForm({ ...form, qty: v })} placeholder="120 qtl" placeholderTextColor={colors.textTertiary} testID="listing-qty" />
              <Text style={styles.inputLabel}>{t('market.price')}</Text>
              <TextInput style={styles.input} value={form.price} onChangeText={(v) => setForm({ ...form, price: v })} placeholder="₹2,300/qtl" placeholderTextColor={colors.textTertiary} testID="listing-price" />
              <Text style={styles.inputLabel}>{t('market.grade')}</Text>
              <TextInput style={styles.input} value={form.grade} onChangeText={(v) => setForm({ ...form, grade: v })} placeholder="FAQ / Premium" placeholderTextColor={colors.textTertiary} />
              <Text style={styles.inputLabel}>{t('market.description')}</Text>
              <TextInput style={[styles.input, { height: 80 }]} value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Fresh harvest, clean grain..." placeholderTextColor={colors.textTertiary} multiline />
              <TouchableOpacity style={styles.submitBtn} onPress={submit} testID="submit-listing">
                <Text style={styles.submitBtnText}>{t('market.postListing')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  title: { ...font.h1, fontSize: 26 },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, marginBottom: spacing.md, gap: 8 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  tabActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  tabText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: colors.primary },

  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, marginHorizontal: spacing.lg, gap: 8, ...shadows.soft },
  searchInput: { flex: 1, fontSize: 14, color: colors.textPrimary, paddingVertical: 4 },
  cropStrip: { paddingHorizontal: spacing.lg, marginVertical: spacing.md },
  cropChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  cropChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  cropEmoji: { fontSize: 14 },
  cropChipText: { fontSize: 13, color: colors.textPrimary, fontWeight: '600' },

  badge: { alignSelf: 'flex-start', marginHorizontal: spacing.lg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginBottom: spacing.sm },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },

  statsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  miniStat: { flex: 1, backgroundColor: colors.surface, borderLeftWidth: 3, borderRadius: radius.md, padding: 10, ...shadows.soft },
  miniStatLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '600' },
  miniStatValue: { fontSize: 15, fontWeight: '700', marginTop: 2 },

  priceCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, marginHorizontal: spacing.lg, marginBottom: 10, padding: spacing.md, borderRadius: radius.lg, gap: 12, ...shadows.soft },
  priceCardBest: { borderWidth: 2, borderColor: colors.primary },
  bestBadge: { alignSelf: 'flex-start', backgroundColor: colors.primaryLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginBottom: 4 },
  bestBadgeText: { fontSize: 10, color: colors.primaryDark, fontWeight: '700' },
  marketName: { ...font.h3, fontSize: 16 },
  marketState: { fontSize: 11, color: colors.textTertiary, marginBottom: 6 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 },
  priceLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '600' },
  priceModal: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
  priceMinMax: { alignItems: 'flex-end', gap: 2 },
  priceSmall: { fontSize: 11, color: colors.textSecondary },
  changeTag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill, marginTop: 6 },
  changeTagText: { fontSize: 10, fontWeight: '700' },

  empty: { padding: 40, textAlign: 'center', color: colors.textTertiary, fontSize: 14 },

  postBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, marginBottom: spacing.lg, ...shadows.floating },
  postBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  listingCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: 10, ...shadows.soft },
  listingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  listingTypeTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  listingTypeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  listingPrice: { ...font.h3, color: colors.primaryDark },
  listingCrop: { ...font.h3, fontSize: 16, flex: 1 },
  listingMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  listingDesc: { fontSize: 13, color: colors.textPrimary, marginTop: 6, lineHeight: 18 },
  listingSeller: { fontSize: 11, color: colors.textTertiary, marginTop: 6, fontStyle: 'italic' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { ...font.h2, fontSize: 20 },
  inputLabel: { ...font.caption, marginBottom: 6, marginTop: 4 },
  input: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, padding: 12, fontSize: 15, color: colors.textPrimary, marginBottom: 12 },
  typeChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.background, borderWidth: 1.5, borderColor: colors.border },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipText: { fontWeight: '700', color: colors.textSecondary },
  submitBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, alignItems: 'center', marginTop: 10 },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});

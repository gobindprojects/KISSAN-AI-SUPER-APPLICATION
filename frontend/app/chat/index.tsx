import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  Modal, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Plus, X, MessageCircle, Globe, UserPlus, Trash2 } from 'lucide-react-native';
import { useStore } from '../../src/store';
import { api } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

const COUNTRIES = [
  { code: '+91', flag: '🇮🇳', name: 'India' }, { code: '+1', flag: '🇺🇸', name: 'USA/CA' },
  { code: '+44', flag: '🇬🇧', name: 'UK' }, { code: '+971', flag: '🇦🇪', name: 'UAE' },
  { code: '+61', flag: '🇦🇺', name: 'AU' }, { code: '+65', flag: '🇸🇬', name: 'SG' },
  { code: '+966', flag: '🇸🇦', name: 'SA' }, { code: '+974', flag: '🇶🇦', name: 'QA' },
  { code: '+64', flag: '🇳🇿', name: 'NZ' }, { code: '+49', flag: '🇩🇪', name: 'DE' },
  { code: '+86', flag: '🇨🇳', name: 'CN' }, { code: '+81', flag: '🇯🇵', name: 'JP' },
];

type Tab = 'chats' | 'contacts';

export default function ChatIndex() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useStore();
  const [tab, setTab] = useState<Tab>('chats');
  const [chats, setChats] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', country_code: '+91', role: 'farmer', village: '' });

  const load = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [c, ct] = await Promise.all([api.chatConversations(user.id), api.chatContacts(user.id)]);
      setChats(c); setContacts(ct);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user?.id]);

  const addContact = async () => {
    if (!form.name.trim() || !form.phone.trim()) return Alert.alert('Missing', 'Name and phone are required');
    try {
      await api.chatContactAdd({ owner_id: user?.id, ...form });
      setShowAdd(false);
      setForm({ name: '', phone: '', country_code: '+91', role: 'farmer', village: '' });
      await load();
    } catch (e: any) { Alert.alert('Failed', e.message); }
  };

  const deleteContact = async (id: string) => {
    await api.chatContactDelete(id).catch(() => {});
    await load();
  };

  const openChat = (otherId: string, otherName: string) => {
    router.push({ pathname: '/chat/[userId]', params: { userId: otherId, name: otherName } } as any);
  };

  const isInternational = (c: any) => (c.country_code || '+91') !== '+91';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><ArrowLeft color={colors.textPrimary} size={22} /></TouchableOpacity>
        <Text style={styles.title}>{t('chat.title')}</Text>
        <View style={{ width: 36 }} />
      </View>
      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, tab === 'chats' && styles.tabActive]} onPress={() => setTab('chats')} testID="chat-tab-chats">
          <MessageCircle size={16} color={tab === 'chats' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.tabText, tab === 'chats' && styles.tabTextActive]}>{t('chat.title')} ({chats.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === 'contacts' && styles.tabActive]} onPress={() => setTab('contacts')} testID="chat-tab-contacts">
          <UserPlus size={16} color={tab === 'contacts' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.tabText, tab === 'contacts' && styles.tabTextActive]}>{t('chat.contacts')} ({contacts.length})</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}>
          {tab === 'chats' ? (
            chats.length === 0 ? <Text style={styles.empty}>{t('chat.noMessages')}</Text> :
            chats.map((c) => (
              <TouchableOpacity key={c.other_id} style={styles.chatRow} onPress={() => openChat(c.other_id, c.other_name)} testID={`chat-${c.other_id}`}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{(c.other_name || 'U').charAt(0).toUpperCase()}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.chatName}>{c.other_name || 'Unknown'}</Text>
                  <Text style={styles.chatLast} numberOfLines={1}>{c.last_text}</Text>
                </View>
                <Text style={styles.chatTime}>{new Date(c.last_time).toLocaleDateString()}</Text>
              </TouchableOpacity>
            ))
          ) : (
            contacts.length === 0 ? <Text style={styles.empty}>No contacts yet. Add your first!</Text> :
            contacts.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={styles.chatRow}
                onPress={() => openChat(`contact-${c.id}`, c.name)}
                testID={`contact-${c.id}`}
              >
                <View style={[styles.avatar, { backgroundColor: isInternational(c) ? '#6366F1' : colors.info }]}>
                  <Text style={styles.avatarText}>{(c.name || 'U').charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.chatName}>{c.name}</Text>
                    {isInternational(c) && (
                      <View style={styles.intlBadge}>
                        <Globe color="#6366F1" size={10} />
                        <Text style={styles.intlBadgeText}>{t('chat.international')}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.chatLast}>{c.country_code} {c.phone} · {c.role}</Text>
                </View>
                <TouchableOpacity
                  onPress={(e: any) => { e.stopPropagation?.(); openChat(`contact-${c.id}`, c.name); }}
                  style={styles.iconBtn}
                  testID={`chat-with-${c.id}`}
                >
                  <MessageCircle color={colors.primary} size={18} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={(e: any) => { e.stopPropagation?.(); deleteContact(c.id); }}
                  style={styles.iconBtn}
                >
                  <Trash2 color={colors.danger} size={16} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}

      {tab === 'contacts' && (
        <TouchableOpacity style={styles.fab} onPress={() => setShowAdd(true)} testID="add-contact-fab">
          <Plus color="#fff" size={24} />
        </TouchableOpacity>
      )}

      <Modal visible={showAdd} animationType="slide" transparent onRequestClose={() => setShowAdd(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('chat.addContact')}</Text>
              <TouchableOpacity onPress={() => setShowAdd(false)}><X color={colors.textSecondary} size={24} /></TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={styles.label}>{t('chat.name')}</Text>
              <TextInput style={styles.input} value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Baldev Singh" placeholderTextColor={colors.textTertiary} testID="contact-name" />

              <Text style={styles.label}>{t('chat.country')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {COUNTRIES.map((c) => (
                  <TouchableOpacity key={c.code} style={[styles.countryChip, form.country_code === c.code && styles.countryChipActive]} onPress={() => setForm({ ...form, country_code: c.code })} testID={`country-${c.code}`}>
                    <Text style={{ fontSize: 18 }}>{c.flag}</Text>
                    <Text style={[styles.countryText, form.country_code === c.code && { color: '#fff' }]}>{c.code}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.label}>{t('chat.phone')}</Text>
              <TextInput style={styles.input} value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v.replace(/\D/g, '') })} keyboardType="phone-pad" placeholder="9876543210" placeholderTextColor={colors.textTertiary} testID="contact-phone" />

              <Text style={styles.label}>{t('chat.role')}</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                {['farmer', 'buyer', 'retailer', 'pilot', 'officer'].map((r) => (
                  <TouchableOpacity key={r} style={[styles.roleChip, form.role === r && styles.roleChipActive]} onPress={() => setForm({ ...form, role: r })}>
                    <Text style={[styles.roleChipText, form.role === r && { color: '#fff' }]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={addContact} testID="save-contact">
                <Text style={styles.saveText}>{t('chat.saveContact')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: 8, marginBottom: spacing.sm },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  tabActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.primary },
  chatRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.md, marginBottom: 8, backgroundColor: colors.surface, borderRadius: radius.lg, ...shadows.soft },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  chatName: { fontWeight: '700', fontSize: 14 },
  chatLast: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  chatTime: { fontSize: 10, color: colors.textTertiary },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', color: colors.textTertiary, marginTop: 40 },
  fab: { position: 'absolute', bottom: 30, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.floating },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { ...font.h2, fontSize: 20 },
  label: { ...font.caption, marginBottom: 6, marginTop: 4 },
  input: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, padding: 12, fontSize: 15, color: colors.textPrimary, marginBottom: 12 },
  countryChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, marginRight: 6 },
  countryChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  countryText: { fontWeight: '600', fontSize: 12, color: colors.textSecondary },
  roleChip: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  roleChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleChipText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, textTransform: 'capitalize' },
  saveBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: radius.md, alignItems: 'center', marginTop: 10 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  intlBadge: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#EEF2FF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill },
  intlBadgeText: { fontSize: 9, fontWeight: '700', color: '#6366F1' },
});

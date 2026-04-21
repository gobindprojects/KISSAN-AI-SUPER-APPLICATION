import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Send } from 'lucide-react-native';
import { useStore } from '../../src/store';
import { api } from '../../src/api';
import { colors, radius, spacing, shadows, font } from '../../src/theme';

export default function ChatThread() {
  const { t } = useTranslation();
  const router = useRouter();
  const { userId, name } = useLocalSearchParams<{ userId: string; name: string }>();
  const { user } = useStore();
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const load = async () => {
    if (!user?.id || !userId) return;
    try { setMessages(await api.chatThread(user.id, userId)); } catch { /* ignore */ }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [user?.id, userId]);

  const send = async () => {
    if (!input.trim() || !user?.id) return;
    setSending(true);
    try {
      await api.chatSend({
        from_id: user.id, from_name: user.name, to_id: userId, to_name: name || '', text: input,
      });
      setInput('');
      await load();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } finally { setSending(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><ArrowLeft color={colors.textPrimary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(name || 'U').charAt(0).toUpperCase()}</Text></View>
          <Text style={styles.title}>{name || 'Chat'}</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: spacing.lg, gap: 8 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 && (
            <Text style={styles.empty}>{t('chat.noMessages')}</Text>
          )}
          {messages.map((m, i) => {
            const me = m.from_id === user?.id;
            return (
              <View key={m.id || i} style={[styles.bubble, me ? styles.me : styles.them]}>
                <Text style={[styles.bubbleText, me && { color: '#fff' }]}>{m.text}</Text>
                <Text style={[styles.bubbleTime, me && { color: '#ffffffaa' }]}>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
              </View>
            );
          })}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder={t('chat.typeMessage')}
            placeholderTextColor={colors.textTertiary}
            value={input}
            onChangeText={setInput}
            multiline
            testID="chat-input"
          />
          <TouchableOpacity style={styles.sendBtn} onPress={send} disabled={!input.trim() || sending} testID="chat-send">
            {sending ? <ActivityIndicator color="#fff" /> : <Send color="#fff" size={18} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  title: { ...font.h3, fontSize: 16 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  empty: { textAlign: 'center', color: colors.textTertiary, marginTop: 40 },
  bubble: { padding: 10, borderRadius: radius.lg, maxWidth: '80%' },
  me: { backgroundColor: colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  them: { backgroundColor: colors.surface, alignSelf: 'flex-start', borderBottomLeftRadius: 4, ...shadows.soft },
  bubbleText: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  bubbleTime: { fontSize: 10, color: colors.textTertiary, marginTop: 2, alignSelf: 'flex-end' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  input: { flex: 1, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, maxHeight: 100, color: colors.textPrimary },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.floating },
});

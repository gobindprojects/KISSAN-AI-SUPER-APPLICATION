import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { X, Send, Mic, Sparkles, Trash2 } from 'lucide-react-native';
import { useStore } from '../src/store';
import { api } from '../src/api';
import { colors, radius, spacing, shadows, font } from '../src/theme';

type Msg = { role: 'user' | 'ai'; text: string };

const SUGGESTIONS_EN = [
  'Best time to sow wheat in Punjab?',
  'Yellow leaves on my paddy — what to do?',
  'Organic ways to control aphids',
  'How much water does cotton need?',
];
const SUGGESTIONS_HI = [
  'पंजाब में गेहूं बोने का सही समय?',
  'धान के पीले पत्ते — क्या करें?',
  'एफिड्स का जैविक उपचार',
];
const SUGGESTIONS_PA = [
  'ਪੰਜਾਬ ਵਿੱਚ ਕਣਕ ਬੀਜਣ ਦਾ ਵਧੀਆ ਸਮਾਂ?',
  'ਝੋਨੇ ਦੇ ਪੀਲੇ ਪੱਤੇ — ਕੀ ਕਰੀਏ?',
];

export default function VoiceAssistant() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, language } = useStore();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const suggestions = language === 'hi' ? SUGGESTIONS_HI : language === 'pa' ? SUGGESTIONS_PA : SUGGESTIONS_EN;

  const ask = async (text: string) => {
    if (!text.trim()) return;
    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.voice({
        user_id: user?.id || 'anon', text, language,
        role: user?.role || 'farmer',
        crops: user?.crops || [], state: user?.state || 'Punjab',
        farm_size: user?.farmSize || 5,
      });
      setMessages((m) => [...m, { role: 'ai', text: res.answer }]);
    } catch {
      setMessages((m) => [...m, { role: 'ai', text: '⚠️ AI unavailable. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <View style={styles.aiBadge}><Sparkles color="#fff" size={16} /></View>
          <View>
            <Text style={styles.title}>Kissan Sathi</Text>
            <Text style={styles.subtitle}>AI farming assistant</Text>
          </View>
        </View>
        {messages.length > 0 && (
          <TouchableOpacity onPress={() => setMessages([])} style={styles.closeBtn} testID="clear-chat">
            <Trash2 color={colors.textSecondary} size={18} />
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn} testID="close-voice">
          <X color={colors.textPrimary} size={22} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 20 }}>
          {messages.length === 0 && (
            <View style={styles.welcome}>
              <Text style={styles.welcomeEmoji}>👨‍🌾</Text>
              <Text style={styles.welcomeTitle}>{t('voice.askAnything')}</Text>
              <Text style={styles.welcomeSubtitle}>{t('voice.suggestions')}:</Text>
              {suggestions.map((s, i) => (
                <TouchableOpacity key={i} style={styles.suggestion} onPress={() => ask(s)} testID={`suggest-${i}`}>
                  <Text style={styles.suggestionText}>💬 {s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {messages.map((m, i) => (
            <View key={i} style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}>
              {m.role === 'ai' && (
                <View style={styles.aiIcon}><Sparkles color={colors.primary} size={12} /></View>
              )}
              <Text style={[styles.bubbleText, m.role === 'user' ? { color: '#fff' } : {}]}>{m.text}</Text>
            </View>
          ))}

          {loading && (
            <View style={[styles.bubble, styles.aiBubble]}>
              <ActivityIndicator color={colors.primary} size="small" />
            </View>
          )}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder={t('voice.tapMic')}
            placeholderTextColor={colors.textTertiary}
            value={input}
            onChangeText={setInput}
            multiline
            onSubmitEditing={() => ask(input)}
            testID="voice-input"
          />
          <TouchableOpacity style={styles.sendBtn} onPress={() => ask(input)} disabled={!input.trim() || loading} testID="send-btn">
            {loading ? <ActivityIndicator color="#fff" /> : <Send color="#fff" size={18} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 6, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  aiBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: 11, color: colors.textTertiary },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },

  welcome: { alignItems: 'center', paddingVertical: spacing.xl },
  welcomeEmoji: { fontSize: 60, marginBottom: spacing.md },
  welcomeTitle: { ...font.h2, fontSize: 18, marginBottom: spacing.sm, textAlign: 'center' },
  welcomeSubtitle: { ...font.bodySmall, marginBottom: spacing.md },
  suggestion: { backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.lg, marginBottom: 8, alignSelf: 'stretch', ...shadows.soft },
  suggestionText: { fontSize: 13, color: colors.textPrimary },

  bubble: { padding: 12, borderRadius: radius.lg, marginBottom: 10, maxWidth: '85%', flexDirection: 'row', gap: 6 },
  userBubble: { backgroundColor: colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  aiBubble: { backgroundColor: colors.surface, alignSelf: 'flex-start', borderBottomLeftRadius: 4, ...shadows.soft },
  aiIcon: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontSize: 14, lineHeight: 20, color: colors.textPrimary, flex: 1 },

  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  input: { flex: 1, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, maxHeight: 100, color: colors.textPrimary },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.floating },
});

// Responsive wrapper that provides desktop layout with side info panel on wide screens
import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Platform, ImageBackground, Image } from 'react-native';
import { colors, radius, spacing, shadows, font } from './theme';
import {
  Scan, Sparkles, Globe, Leaf, Sun, CloudSun, Wheat, Droplets, Plane, BookOpen, TrendingUp,
} from 'lucide-react-native';

// Returns true if we should show desktop layout (wide web screens only)
export function useIsDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 900;
}

// Wraps children in a centered phone-width frame on desktop, with a side hero panel
export function ResponsiveFrame({ children }: { children: React.ReactNode }) {
  const isDesktop = useIsDesktop();
  if (!isDesktop) return <>{children}</>;

  return (
    <View style={styles.desktopRoot}>
      <SideHero />
      <View style={styles.phoneFrame}>
        {children}
      </View>
      <SideFeatures />
    </View>
  );
}

function SideHero() {
  return (
    <ImageBackground
      source={require('../assets/images/bg-fields.jpg')}
      style={styles.heroSide}
      imageStyle={{ opacity: 0.9 }}
    >
      <View style={styles.heroOverlay}>
        <Image source={require('../assets/images/logo-circle.jpg')} style={styles.heroLogo} resizeMode="cover" />
        <Text style={styles.heroBrand}>Kissan AI</Text>
        <Text style={styles.heroTagline}>ਜੈ ਜਵਾਨ · ਜੈ ਕਿਸਾਨ</Text>
        <Text style={styles.heroSub}>Smart farming for 120M+ Indian farmers</Text>

        <View style={styles.pillRow}>
          <View style={styles.pill}><Text style={styles.pillText}>🌾 11 modules</Text></View>
          <View style={styles.pill}><Text style={styles.pillText}>🗣️ 3 languages</Text></View>
          <View style={styles.pill}><Text style={styles.pillText}>🤖 AI-powered</Text></View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>120M+</Text>
            <Text style={styles.statLabel}>farmers</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>36</Text>
            <Text style={styles.statLabel}>states/UTs</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>₹5L+</Text>
            <Text style={styles.statLabel}>subsidies</Text>
          </View>
        </View>
      </View>
    </ImageBackground>
  );
}

function SideFeatures() {
  const items = [
    { Icon: Scan, title: 'AI Crop Scanner', desc: 'Instant disease diagnosis with Gemini Vision' },
    { Icon: TrendingUp, title: 'Best Crops', desc: 'State + district crop recommendations' },
    { Icon: Droplets, title: 'Smart Irrigation', desc: 'IoT moisture & auto-schedule' },
    { Icon: CloudSun, title: 'Weather Advisory', desc: 'Hyperlocal alerts & actions' },
    { Icon: Wheat, title: 'Live Mandi Prices', desc: 'data.gov.in integration · 50+ commodities' },
    { Icon: Plane, title: 'Drone Booking', desc: 'Certified pilot + 50% subsidy support' },
    { Icon: BookOpen, title: 'Learning Hub', desc: 'Gemini courses in Punjabi' },
    { Icon: Globe, title: 'Explore Global', desc: 'International farming methods' },
  ];

  return (
    <View style={styles.featuresSide}>
      <Text style={styles.featuresHeader}>✨ Everything a farmer needs</Text>
      <Text style={styles.featuresSub}>AI, market, schemes, learning — one app, three languages.</Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        {items.map((it, i) => (
          <View key={i} style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <it.Icon color={colors.primary} size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.featureTitle}>{it.title}</Text>
              <Text style={styles.featureDesc}>{it.desc}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.footerNote}>
        <Sparkles color={colors.warning} size={14} />
        <Text style={styles.footerNoteText}>Works on mobile, tablet, and desktop</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desktopRoot: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
    minHeight: '100%',
  } as any,
  phoneFrame: {
    width: 430,
    maxHeight: 920,
    marginVertical: 24,
    marginHorizontal: 16,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    ...shadows.floating,
    borderWidth: 8,
    borderColor: '#111827',
  } as any,

  heroSide: {
    flex: 1,
    minHeight: '100%',
    overflow: 'hidden',
  } as any,
  heroOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 46, 22, 0.75)',
    padding: 48,
    justifyContent: 'center',
  },
  heroLogo: { width: 110, height: 110, borderRadius: 55, borderWidth: 4, borderColor: '#fff', marginBottom: 20 },
  heroBrand: { fontSize: 52, fontWeight: '900', color: '#fff', letterSpacing: -1 },
  heroTagline: { fontSize: 20, fontWeight: '700', color: '#FEF3C7', marginTop: 6 },
  heroSub: { fontSize: 16, color: '#D1FAE5', marginTop: 8, maxWidth: 420, lineHeight: 22 },

  pillRow: { flexDirection: 'row', gap: 10, marginTop: 28, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  pillText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  statsRow: { flexDirection: 'row', gap: 20, marginTop: 40 },
  statBox: { backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 18, paddingVertical: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  statNum: { color: '#fff', fontSize: 24, fontWeight: '900' },
  statLabel: { color: '#D1FAE5', fontSize: 11, fontWeight: '600', marginTop: 2 },

  featuresSide: { width: 340, padding: 36, backgroundColor: colors.surface, alignSelf: 'stretch' } as any,
  featuresHeader: { ...font.h2, fontSize: 20 },
  featuresSub: { ...font.bodySmall, marginTop: 4 },
  featureRow: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  featureIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  featureDesc: { fontSize: 11, color: colors.textSecondary, marginTop: 1, lineHeight: 15 },
  footerNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },
  footerNoteText: { fontSize: 11, color: colors.textTertiary, fontStyle: 'italic' },
});

// Suppress unused import warnings
void Sun; void Leaf;

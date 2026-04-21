import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, Droplets, Recycle, Target, CloudSun, AlertTriangle,
  Check, TrendingUp, Gauge, Zap, Leaf, Wind, Calendar,
} from 'lucide-react-native';
import { colors, radius, spacing, shadows, font } from '../../src/theme';
import { useStore } from '../../src/store';

type KPI = { label: string; value: string; hint?: string; color?: string };
type Alert = { severity: 'info' | 'warn' | 'alert' | 'good'; icon: string; text: string };
type Action = { title: string; detail: string; icon?: string };

type ModuleData = {
  title: string;
  subtitle: string;
  color: string;
  Icon: any;
  kpis: KPI[];
  alerts: Alert[];
  actions: Action[];
  insight?: string;
};

// ————————————————— Language-aware mock data —————————————————
const MOCK: Record<string, Record<string, ModuleData>> = {
  irrigation: {
    pa: {
      title: 'ਸਮਾਰਟ ਸਿੰਚਾਈ', subtitle: 'IoT ਮਿੱਟੀ ਨਮੀ ਅਤੇ ਆਟੋ-ਸ਼ਡਿਊਲ',
      color: '#06B6D4', Icon: Droplets,
      kpis: [
        { label: 'ਮਿੱਟੀ ਨਮੀ', value: '38%', hint: 'ਆਦਰਸ਼: 35-45%', color: '#10B981' },
        { label: 'ਅਗਲੀ ਸਿੰਚਾਈ', value: '2 ਦਿਨ', hint: 'ਖੇਤ-2 ਕਣਕ' },
        { label: 'ਪਾਣੀ ਖਰਚ (ਹਫ਼ਤਾ)', value: '12,400 L', hint: '-18% ਪਿਛਲੇ ਹਫ਼ਤੇ ਤੋਂ', color: '#10B981' },
        { label: 'ਜ਼ੋਨ ਸਰਗਰਮ', value: '3 / 5' },
      ],
      alerts: [
        { severity: 'good', icon: '💧', text: 'ਖੇਤ-2 ਦੀ ਨਮੀ ਸਹੀ ਹੈ — ਅੱਜ ਸਿੰਚਾਈ ਛੱਡੋ, ₹240 ਦੀ ਬਚਤ।' },
        { severity: 'warn', icon: '🌡️', text: 'ਅਗਲੇ 3 ਦਿਨ ਗਰਮੀ ਦੀ ਲਹਿਰ — ਝੋਨੇ ਦੀ ਸਿੰਚਾਈ 20% ਵਧਾਓ।' },
        { severity: 'info', icon: '🌧️', text: 'ਸ਼ਨੀਵਾਰ ਬਾਰਿਸ਼ ਦੀ ਸੰਭਾਵਨਾ 70% — ਉਸ ਦਿਨ ਆਟੋ-ਸਕਿੱਪ ਚਾਲੂ।' },
      ],
      actions: [
        { title: 'ਡ੍ਰਿਪ ਸ਼ਡਿਊਲ', detail: 'ਸਵੇਰੇ 5:30–6:30 — ਖੇਤ-1 ਅਤੇ ਖੇਤ-3', icon: '⏰' },
        { title: 'ਬਾਰਿਸ਼ ਸਕਿੱਪ', detail: 'ਆਟੋਮੈਟਿਕ — 70% ਤੋਂ ਵੱਧ ਸੰਭਾਵਨਾ ਤੇ', icon: '🌂' },
        { title: 'ਸੋਲਰ ਪੰਪ ਸਥਿਤੀ', detail: 'ਚਾਲੂ · 4.2 kW · ਬੈਟਰੀ 85%', icon: '☀️' },
        { title: 'ਲੀਕ ਚੇਤਾਵਨੀ', detail: 'ਨਹੀਂ ਮਿਲੀ — ਪਾਈਪ ਦਬਾਅ 2.1 bar', icon: '✅' },
      ],
      insight: 'ਇਸ ਮਹੀਨੇ ਤੁਸੀਂ ਡ੍ਰਿਪ + ਨਮੀ ਸੈਂਸਰ ਨਾਲ 22% ਪਾਣੀ ਬਚਾਇਆ ਹੈ।',
    },
    hi: {
      title: 'स्मार्ट सिंचाई', subtitle: 'IoT मिट्टी नमी और ऑटो-शेड्यूल',
      color: '#06B6D4', Icon: Droplets,
      kpis: [
        { label: 'मिट्टी नमी', value: '38%', hint: 'आदर्श: 35-45%', color: '#10B981' },
        { label: 'अगली सिंचाई', value: '2 दिन', hint: 'खेत-2 गेहूँ' },
        { label: 'पानी खर्च (सप्ताह)', value: '12,400 L', hint: '-18% पिछले सप्ताह से', color: '#10B981' },
        { label: 'ज़ोन सक्रिय', value: '3 / 5' },
      ],
      alerts: [
        { severity: 'good', icon: '💧', text: 'खेत-2 की नमी सही — आज सिंचाई छोड़ें, ₹240 बचत।' },
        { severity: 'warn', icon: '🌡️', text: 'अगले 3 दिन गर्मी की लहर — धान सिंचाई 20% बढ़ाएँ।' },
        { severity: 'info', icon: '🌧️', text: 'शनिवार बारिश 70% संभावित — ऑटो-स्किप चालू।' },
      ],
      actions: [
        { title: 'ड्रिप शेड्यूल', detail: 'सुबह 5:30–6:30 — खेत-1 और खेत-3', icon: '⏰' },
        { title: 'बारिश स्किप', detail: 'स्वचालित — 70% संभावना पर', icon: '🌂' },
        { title: 'सोलर पंप', detail: 'चालू · 4.2 kW · बैटरी 85%', icon: '☀️' },
        { title: 'लीक अलर्ट', detail: 'कुछ नहीं — पाइप दबाव 2.1 bar', icon: '✅' },
      ],
      insight: 'इस माह आपने ड्रिप + नमी सेंसर से 22% पानी बचाया है।',
    },
    en: {
      title: 'Smart Irrigation', subtitle: 'IoT soil moisture with auto-schedule',
      color: '#06B6D4', Icon: Droplets,
      kpis: [
        { label: 'Soil moisture', value: '38%', hint: 'Ideal: 35-45%', color: '#10B981' },
        { label: 'Next irrigation', value: '2 days', hint: 'Field-2 Wheat' },
        { label: 'Water use (week)', value: '12,400 L', hint: '-18% vs last week', color: '#10B981' },
        { label: 'Zones active', value: '3 / 5' },
      ],
      alerts: [
        { severity: 'good', icon: '💧', text: 'Field-2 moisture is optimal — skip today, save ₹240.' },
        { severity: 'warn', icon: '🌡️', text: 'Heat wave next 3 days — raise paddy irrigation by 20%.' },
        { severity: 'info', icon: '🌧️', text: 'Saturday rain 70% probable — auto-skip enabled.' },
      ],
      actions: [
        { title: 'Drip schedule', detail: '5:30–6:30 AM — Field-1 & Field-3', icon: '⏰' },
        { title: 'Rain-skip rule', detail: 'Auto — when prob > 70%', icon: '🌂' },
        { title: 'Solar pump', detail: 'ON · 4.2 kW · battery 85%', icon: '☀️' },
        { title: 'Leak alerts', detail: 'None — line pressure 2.1 bar', icon: '✅' },
      ],
      insight: 'This month you saved 22% water with drip + soil sensors.',
    },
  },
  waste: {
    pa: {
      title: 'ਕੂੜਾ ਪ੍ਰਬੰਧ', subtitle: 'ਪਰਾਲੀ, ਕੰਪੋਸਟ ਅਤੇ ਬਾਇਓਗੈਸ ਟਰੈਕਰ',
      color: '#84CC16', Icon: Recycle,
      kpis: [
        { label: 'ਪਰਾਲੀ ਇਸ ਸੀਜ਼ਨ', value: '4.2 ਟਨ', hint: 'ਲਗਭਗ 2.8 ਟਨ CO₂' },
        { label: 'ਕੰਪੋਸਟ ਤਿਆਰ', value: '1.1 ਟਨ', color: '#10B981' },
        { label: 'ਬਾਇਓਗੈਸ ਉਤਪਾਦਨ', value: '85 m³', hint: 'ਇਸ ਮਹੀਨੇ' },
        { label: 'ਕਮਾਈ', value: '₹12,400', hint: 'ਕੰਪੋਸਟ + ਗੈਸ ਤੋਂ', color: '#10B981' },
      ],
      alerts: [
        { severity: 'alert', icon: '🔥', text: 'ਪਰਾਲੀ ਨਾ ਜਲਾਓ! ਸਰਕਾਰ ਤੋਂ ₹2,500/ਏਕੜ ਦੀ ਬਚਤ।' },
        { severity: 'good', icon: '♻️', text: 'ਬਾਇਓ-ਡਿਕੰਪੋਜ਼ਰ ਛਿੜਕਾਅ ਹਫ਼ਤੇ ਵਿੱਚ ਪਰਾਲੀ ਨੂੰ ਖਾਦ ਵਿੱਚ ਬਦਲਦਾ ਹੈ।' },
        { severity: 'info', icon: '🌱', text: 'PUSA ਬਾਇਓ-ਡਿਕੰਪੋਜ਼ਰ ਮੁਫ਼ਤ — PPCB ਪੋਰਟਲ ਤੋਂ ਮੰਗਵਾਓ।' },
      ],
      actions: [
        { title: 'ਬਾਇਓ-ਡਿਕੰਪੋਜ਼ਰ ਛਿੜਕਾਅ', detail: '4 ਕੈਪਸੂਲ/ਏਕੜ · 150 ਲੀਟਰ ਪਾਣੀ', icon: '💊' },
        { title: 'ਕੰਪੋਸਟ ਪਿਟ', detail: '3x3x1.5m · 21 ਦਿਨ ਪਰਿਪੱਕ', icon: '🕳️' },
        { title: 'ਹੈਪੀ ਸੀਡਰ', detail: '3,500/ਏਕੜ ਬਚਤ · ਬਿਨਾਂ ਜਲਾਏ ਬਿਜਾਈ', icon: '🚜' },
        { title: 'ਬਾਇਓਗੈਸ ਪਲਾਂਟ', detail: '3 m³ · ਰਸੋਈ ਲਈ ਲੋੜੀਂਦਾ', icon: '🔥' },
      ],
      insight: 'ਪਰਾਲੀ ਨਾ ਸਾੜ ਕੇ ਤੁਸੀਂ ਇਸ ਸਾਲ 2.8 ਟਨ CO₂ ਤੋਂ ਬਚਾਅ ਕੀਤਾ।',
    },
    hi: {
      title: 'कचरा प्रबंधन', subtitle: 'पराली, कंपोस्ट और बायोगैस ट्रैकर',
      color: '#84CC16', Icon: Recycle,
      kpis: [
        { label: 'पराली इस सीज़न', value: '4.2 टन', hint: '~ 2.8 टन CO₂' },
        { label: 'कंपोस्ट तैयार', value: '1.1 टन', color: '#10B981' },
        { label: 'बायोगैस उत्पादन', value: '85 m³', hint: 'इस माह' },
        { label: 'कमाई', value: '₹12,400', hint: 'कंपोस्ट + गैस से', color: '#10B981' },
      ],
      alerts: [
        { severity: 'alert', icon: '🔥', text: 'पराली ना जलाएँ! सरकार से ₹2,500/एकड़ की बचत।' },
        { severity: 'good', icon: '♻️', text: 'बायो-डीकंपोज़र 1 हफ़्ते में पराली को खाद बनाता है।' },
        { severity: 'info', icon: '🌱', text: 'PUSA बायो-डीकंपोज़र मुफ्त — PPCB पोर्टल से मंगवाएँ।' },
      ],
      actions: [
        { title: 'बायो-डीकंपोज़र', detail: '4 कैप्सूल/एकड़ · 150 L पानी', icon: '💊' },
        { title: 'कंपोस्ट पिट', detail: '3x3x1.5m · 21 दिन पका', icon: '🕳️' },
        { title: 'हैपी सीडर', detail: '₹3,500/एकड़ बचत · बिना जलाए बुवाई', icon: '🚜' },
        { title: 'बायोगैस प्लांट', detail: '3 m³ · रसोई भर', icon: '🔥' },
      ],
      insight: 'पराली न जलाकर आपने इस वर्ष 2.8 टन CO₂ से बचाव किया।',
    },
    en: {
      title: 'Waste Management', subtitle: 'Stubble, compost & biogas tracker',
      color: '#84CC16', Icon: Recycle,
      kpis: [
        { label: 'Stubble this season', value: '4.2 t', hint: '~ 2.8 t CO₂' },
        { label: 'Compost ready', value: '1.1 t', color: '#10B981' },
        { label: 'Biogas output', value: '85 m³', hint: 'This month' },
        { label: 'Revenue', value: '₹12,400', hint: 'From compost + gas', color: '#10B981' },
      ],
      alerts: [
        { severity: 'alert', icon: '🔥', text: 'Do not burn stubble! Save ₹2,500/acre subsidy.' },
        { severity: 'good', icon: '♻️', text: 'Bio-decomposer converts stubble to manure in 1 week.' },
        { severity: 'info', icon: '🌱', text: 'PUSA bio-decomposer free via PPCB portal.' },
      ],
      actions: [
        { title: 'Bio-decomposer spray', detail: '4 capsules/acre · 150 L water', icon: '💊' },
        { title: 'Compost pit', detail: '3x3x1.5m · 21-day ready', icon: '🕳️' },
        { title: 'Happy Seeder', detail: 'Saves ₹3,500/acre · no-burn sowing', icon: '🚜' },
        { title: 'Biogas plant', detail: '3 m³ · covers home kitchen', icon: '🔥' },
      ],
      insight: 'Not burning stubble saved 2.8 t CO₂ this year.',
    },
  },
  precision: {
    pa: {
      title: 'ਸਟੀਕ ਖੇਤੀ', subtitle: 'NDVI, ਮਿੱਟੀ ਅਤੇ GPS-ਆਧਾਰਿਤ ਸਲਾਹ',
      color: '#F97316', Icon: Target,
      kpis: [
        { label: 'NDVI ਸਕੋਰ', value: '0.72', hint: 'ਸਿਹਤਮੰਦ', color: '#10B981' },
        { label: 'ਉਪਜ ਅੰਦਾਜ਼ਾ', value: '48 qtl/ਏਕੜ', hint: '+12% vs ਜ਼ਿਲ੍ਹਾ ਔਸਤ', color: '#10B981' },
        { label: 'ਖਾਦ ਬਚਤ', value: '₹1,850', hint: 'ਇਸ ਸੀਜ਼ਨ' },
        { label: 'ਪਰਿਵਰਤਨਸ਼ੀਲ ਜ਼ੋਨ', value: '4 / 6' },
      ],
      alerts: [
        { severity: 'warn', icon: '🎯', text: 'ਜ਼ੋਨ-3 ਵਿੱਚ NDVI ਘੱਟ (0.45) — ਨਾਈਟ੍ਰੋਜਨ ਖੁਰਾਕ ਵਧਾਓ।' },
        { severity: 'good', icon: '🌿', text: 'ਸਿਫ਼ਾਰਸ਼ੀ ਫ਼ਸਲ: ਕਣਕ PBW-725 (ਸੋਕਾ-ਰੋਧੀ)।' },
        { severity: 'info', icon: '📅', text: 'ਬਿਜਾਈ ਵਿੰਡੋ: 5-20 ਨਵੰਬਰ (ਵਧੀਆ ਮਿੱਟੀ ਤਾਪਮਾਨ)।' },
      ],
      actions: [
        { title: 'ਪਰਿਵਰਤਨਸ਼ੀਲ ਖਾਦ', detail: 'ਜ਼ੋਨ-3 ਨੂੰ 30 kg N ਵੱਧ · ਬਾਕੀ ਘੱਟ', icon: '📊' },
        { title: 'ਮਿੱਟੀ ਸਿਹਤ ਕਾਰਡ', detail: 'pH 7.2 · OC 0.6% · EC 0.4', icon: '🧪' },
        { title: 'ਬਿਜਾਈ ਕੈਲੰਡਰ', detail: 'ਕਣਕ 5-20 ਨਵੰਬਰ · ਸਰ੍ਹੋਂ 10-30 ਨਵੰਬਰ', icon: '📅' },
        { title: 'GPS ਫ਼ੀਲਡ ਮੈਪ', detail: '6 ਜ਼ੋਨ · 4.5 ਏਕੜ ਕੁੱਲ', icon: '🗺️' },
      ],
      insight: 'ਸੈਟੇਲਾਈਟ NDVI ਨਾਲ ਤੁਸੀਂ ਅੱਧੀ ਖਾਦ ਵਰਤ ਕੇ ਵੀ 12% ਵੱਧ ਉਪਜ ਪਾਈ।',
    },
    hi: {
      title: 'सटीक खेती', subtitle: 'NDVI, मिट्टी और GPS सलाह',
      color: '#F97316', Icon: Target,
      kpis: [
        { label: 'NDVI स्कोर', value: '0.72', hint: 'स्वस्थ', color: '#10B981' },
        { label: 'उपज अनुमान', value: '48 qtl/एकड़', hint: '+12% ज़िला औसत से', color: '#10B981' },
        { label: 'खाद बचत', value: '₹1,850', hint: 'इस सीज़न' },
        { label: 'वेरिएबल ज़ोन', value: '4 / 6' },
      ],
      alerts: [
        { severity: 'warn', icon: '🎯', text: 'ज़ोन-3 में NDVI कम (0.45) — नाइट्रोजन बढ़ाएँ।' },
        { severity: 'good', icon: '🌿', text: 'अनुशंसित: गेहूँ PBW-725 (सूखा सहन)।' },
        { severity: 'info', icon: '📅', text: 'बुवाई विंडो: 5-20 नवंबर।' },
      ],
      actions: [
        { title: 'वेरिएबल खाद', detail: 'ज़ोन-3 में 30 kg N अधिक · बाकी कम', icon: '📊' },
        { title: 'मिट्टी कार्ड', detail: 'pH 7.2 · OC 0.6% · EC 0.4', icon: '🧪' },
        { title: 'बुवाई कैलेंडर', detail: 'गेहूँ 5-20 नव · सरसों 10-30 नव', icon: '📅' },
        { title: 'GPS मैप', detail: '6 ज़ोन · 4.5 एकड़', icon: '🗺️' },
      ],
      insight: 'NDVI से आपने आधी खाद में 12% अधिक उपज पाई।',
    },
    en: {
      title: 'Precision Farming', subtitle: 'NDVI, soil & GPS-based guidance',
      color: '#F97316', Icon: Target,
      kpis: [
        { label: 'NDVI score', value: '0.72', hint: 'Healthy', color: '#10B981' },
        { label: 'Yield forecast', value: '48 qtl/acre', hint: '+12% vs district', color: '#10B981' },
        { label: 'Fertilizer saved', value: '₹1,850', hint: 'This season' },
        { label: 'Variable zones', value: '4 / 6' },
      ],
      alerts: [
        { severity: 'warn', icon: '🎯', text: 'Zone-3 NDVI low (0.45) — raise nitrogen dose.' },
        { severity: 'good', icon: '🌿', text: 'Recommended: Wheat PBW-725 (drought-tolerant).' },
        { severity: 'info', icon: '📅', text: 'Sowing window: 5-20 Nov (ideal soil temp).' },
      ],
      actions: [
        { title: 'Variable-rate fertilizer', detail: 'Zone-3 +30 kg N · others reduced', icon: '📊' },
        { title: 'Soil health card', detail: 'pH 7.2 · OC 0.6% · EC 0.4', icon: '🧪' },
        { title: 'Sowing calendar', detail: 'Wheat 5-20 Nov · Mustard 10-30 Nov', icon: '📅' },
        { title: 'GPS field map', detail: '6 zones · 4.5 acre total', icon: '🗺️' },
      ],
      insight: 'NDVI + variable rate cut fertilizer 50% while boosting yield 12%.',
    },
  },
  advisory: {
    pa: {
      title: 'ਮੌਸਮ ਸਲਾਹ', subtitle: 'ਹਾਈਪਰਲੋਕਲ ਚੇਤਾਵਨੀ ਅਤੇ ਫ਼ਸਲ ਕਿਰਿਆਵਾਂ',
      color: '#EAB308', Icon: CloudSun,
      kpis: [
        { label: 'ਮੌਜੂਦਾ ਤਾਪਮਾਨ', value: '35°C', hint: 'ਮਹਿਸੂਸ 39°C' },
        { label: 'ਅਗਲੇ 7 ਦਿਨ', value: '41°C ਵੱਧ', hint: 'ਵੀਰ-ਸ਼ਨੀ ਗਰਮੀ ਦੀ ਲਹਿਰ', color: '#EF4444' },
        { label: 'ਬਾਰਿਸ਼ ਸੰਭਾਵਨਾ', value: '70%', hint: 'ਸ਼ਨੀਵਾਰ', color: '#0EA5E9' },
        { label: 'ਹਵਾ ਦੀ ਰਫ਼ਤਾਰ', value: '8 km/h', hint: 'ਸਪਰੇਅ ਲਈ ਵਧੀਆ' },
      ],
      alerts: [
        { severity: 'alert', icon: '🌡️', text: 'ਗਰਮੀ ਦੀ ਲਹਿਰ ਚੇਤਾਵਨੀ ਵੀਰ-ਸ਼ਨੀ — ਝੋਨੇ ਦੀ ਸਿੰਚਾਈ 20% ਵਧਾਓ।' },
        { severity: 'warn', icon: '💨', text: 'ਸੋਮਵਾਰ ਤੇਜ਼ ਹਵਾ (22 km/h) — ਉਸ ਦਿਨ ਸਪਰੇਅ ਨਾ ਕਰੋ।' },
        { severity: 'good', icon: '🌱', text: 'ਅੱਜ ਸ਼ਾਮ ਯੂਰੀਆ ਛਿੜਕਣ ਲਈ ਵਧੀਆ ਹਾਲਾਤ।' },
        { severity: 'info', icon: '🌧️', text: 'ਸ਼ਨੀ ਬਾਰਿਸ਼ ਤੋਂ ਪਹਿਲਾਂ ਡੀਏਪੀ ਨਾ ਪਾਓ — ਧੁਲ ਸਕਦਾ।' },
      ],
      actions: [
        { title: 'ਕਣਕ ਲਈ', detail: 'ਗਰਮੀ ਵਿੱਚ ਸਵੇਰ 6 ਵਜੇ ਸਿੰਚਾਈ · ਦੁਪਹਿਰ ਨਹੀਂ', icon: '🌾' },
        { title: 'ਝੋਨੇ ਲਈ', detail: 'ਪਾਣੀ 5cm ਰੱਖੋ · 2 ਵਾਧੂ ਪਾਣੀ', icon: '🌾' },
        { title: 'ਕਪਾਹ ਲਈ', detail: 'ਫੁੱਲ ਝੜਨ ਤੋਂ ਬਚਾਅ — ਬੋਰਾਨ 1g/L ਛਿੜਕਾਅ', icon: '🧵' },
        { title: 'ਸਪਰੇਅ ਵਿੰਡੋ', detail: 'ਅੱਜ 5-7 PM ਸਹੀ · ਸ਼ਨੀ ਨਾ ਕਰੋ', icon: '💨' },
      ],
      insight: 'ਅਗਲੇ 7 ਦਿਨਾਂ ਵਿੱਚ ਤੁਹਾਡੀਆਂ ਫ਼ਸਲਾਂ ਲਈ 4 ਵਿੰਡੋ ਅਨੁਕੂਲ, 2 ਜੋਖਮ ਭਰੀਆਂ।',
    },
    hi: {
      title: 'मौसम सलाह', subtitle: 'हाइपरलोकल अलर्ट और फ़सल क्रियाएँ',
      color: '#EAB308', Icon: CloudSun,
      kpis: [
        { label: 'मौजूदा तापमान', value: '35°C', hint: 'महसूस 39°C' },
        { label: 'अगले 7 दिन', value: '41°C अधिकतम', hint: 'गुरु-शनि हीटवेव', color: '#EF4444' },
        { label: 'वर्षा संभावना', value: '70%', hint: 'शनिवार', color: '#0EA5E9' },
        { label: 'हवा की गति', value: '8 km/h', hint: 'स्प्रे के लिए उत्तम' },
      ],
      alerts: [
        { severity: 'alert', icon: '🌡️', text: 'हीटवेव चेतावनी गुरु-शनि — धान सिंचाई 20% बढ़ाएँ।' },
        { severity: 'warn', icon: '💨', text: 'सोमवार तेज़ हवा (22 km/h) — स्प्रे टालें।' },
        { severity: 'good', icon: '🌱', text: 'आज शाम यूरिया छिड़काव के लिए उत्तम।' },
        { severity: 'info', icon: '🌧️', text: 'शनिवार बारिश से पहले DAP न डालें।' },
      ],
      actions: [
        { title: 'गेहूँ', detail: 'गर्मी में सुबह 6 बजे सिंचाई · दोपहर नहीं', icon: '🌾' },
        { title: 'धान', detail: 'पानी 5cm · 2 अतिरिक्त सिंचाई', icon: '🌾' },
        { title: 'कपास', detail: 'फूल बचाव — बोरॉन 1g/L स्प्रे', icon: '🧵' },
        { title: 'स्प्रे विंडो', detail: 'आज 5-7 PM ठीक · शनि नहीं', icon: '💨' },
      ],
      insight: 'अगले 7 दिनों में 4 अनुकूल और 2 जोखिम भरी विंडो हैं।',
    },
    en: {
      title: 'Weather Advisory', subtitle: 'Hyperlocal alerts & crop-specific actions',
      color: '#EAB308', Icon: CloudSun,
      kpis: [
        { label: 'Current temp', value: '35°C', hint: 'Feels 39°C' },
        { label: 'Next 7 days', value: '41°C max', hint: 'Thu-Sat heatwave', color: '#EF4444' },
        { label: 'Rain probability', value: '70%', hint: 'Saturday', color: '#0EA5E9' },
        { label: 'Wind speed', value: '8 km/h', hint: 'Great for spraying' },
      ],
      alerts: [
        { severity: 'alert', icon: '🌡️', text: 'Heatwave warning Thu-Sat — raise paddy irrigation 20%.' },
        { severity: 'warn', icon: '💨', text: 'Monday strong wind (22 km/h) — no spraying.' },
        { severity: 'good', icon: '🌱', text: 'Tonight ideal for urea top-dressing.' },
        { severity: 'info', icon: '🌧️', text: "Don't apply DAP before Saturday rain — may wash off." },
      ],
      actions: [
        { title: 'Wheat', detail: 'Irrigate 6 AM during heat · avoid noon', icon: '🌾' },
        { title: 'Paddy', detail: 'Keep 5cm water · 2 extra irrigations', icon: '🌾' },
        { title: 'Cotton', detail: 'Boron 1 g/L to prevent flower drop', icon: '🧵' },
        { title: 'Spray window', detail: 'Today 5-7 PM OK · skip Saturday', icon: '💨' },
      ],
      insight: 'Next 7 days have 4 favorable and 2 risky windows for your crops.',
    },
  },
};

const sevColor: Record<string, string> = {
  alert: '#EF4444', warn: '#F59E0B', good: '#10B981', info: '#0EA5E9',
};

export default function ModuleScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { language } = useStore();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ModuleData | null>(null);

  useEffect(() => {
    setLoading(true);
    // Simulate small load delay for realism
    const timer = setTimeout(() => {
      const mod = MOCK[id as string];
      if (mod) {
        const langKey = mod[language] ? language : 'en';
        setData(mod[langKey]);
      }
      setLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [id, language]);

  if (loading || !data) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft color={colors.textPrimary} size={22} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('common.loading')}</Text>
          <View style={{ width: 36 }} />
        </View>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} size="large" />
      </SafeAreaView>
    );
  }

  const M = data.Icon;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="mod-back">
          <ArrowLeft color={colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{data.title}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}>
        {/* Hero */}
        <View style={[styles.hero, { backgroundColor: data.color + '18' }]}>
          <View style={[styles.heroIcon, { backgroundColor: data.color }]}>
            <M color="#fff" size={30} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{data.title}</Text>
            <Text style={styles.heroSub}>{data.subtitle}</Text>
          </View>
        </View>

        {/* KPIs */}
        <View style={styles.kpiGrid}>
          {data.kpis.map((k, i) => (
            <View key={i} style={styles.kpiCell}>
              <Text style={[styles.kpiValue, k.color ? { color: k.color } : {}]}>{k.value}</Text>
              <Text style={styles.kpiLabel}>{k.label}</Text>
              {k.hint && <Text style={styles.kpiHint}>{k.hint}</Text>}
            </View>
          ))}
        </View>

        {/* Alerts */}
        <Text style={styles.sectionTitle}>⚠️ {language === 'pa' ? 'ਚੇਤਾਵਨੀਆਂ' : language === 'hi' ? 'अलर्ट' : 'Alerts'}</Text>
        <View style={styles.alertCard}>
          {data.alerts.map((a, i) => (
            <View key={i} style={[styles.alertRow, i === data.alerts.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={[styles.alertIconWrap, { backgroundColor: sevColor[a.severity] + '22' }]}>
                <Text style={styles.alertIcon}>{a.icon}</Text>
              </View>
              <Text style={styles.alertText}>{a.text}</Text>
              <View style={[styles.alertDot, { backgroundColor: sevColor[a.severity] }]} />
            </View>
          ))}
        </View>

        {/* Actions */}
        <Text style={styles.sectionTitle}>🎯 {language === 'pa' ? 'ਕਿਰਿਆਵਾਂ' : language === 'hi' ? 'क्रियाएँ' : 'Actions'}</Text>
        <View style={styles.actionGrid}>
          {data.actions.map((a, i) => (
            <View key={i} style={styles.actionCell}>
              <Text style={styles.actionEmoji}>{a.icon}</Text>
              <Text style={styles.actionTitle}>{a.title}</Text>
              <Text style={styles.actionDetail}>{a.detail}</Text>
            </View>
          ))}
        </View>

        {/* Insight */}
        {data.insight && (
          <View style={[styles.insight, { borderLeftColor: data.color }]}>
            <TrendingUp color={data.color} size={18} />
            <Text style={styles.insightText}>{data.insight}</Text>
          </View>
        )}

        {/* Footnote */}
        <View style={styles.mockPill}>
          <Text style={styles.mockText}>
            {language === 'pa' ? 'ਇਹ ਡੈਮੋ ਡੇਟਾ ਹੈ — ਜਲਦੀ ਲਾਈਵ ਸੈਂਸਰ ਦੀ ਸੁਵਿਧਾ ਆਵੇਗੀ।' :
              language === 'hi' ? 'यह डेमो डेटा है — जल्द लाइव सेंसर सपोर्ट।' :
              'Demo data — live sensor integration coming soon.'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadows.soft },
  title: { ...font.h2, flex: 1, textAlign: 'center', fontSize: 18 },

  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: spacing.lg, borderRadius: radius.xl, marginBottom: spacing.lg },
  heroIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { ...font.h2, fontSize: 18 },
  heroSub: { ...font.bodySmall, marginTop: 2 },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: spacing.md },
  kpiCell: { width: '50%', padding: 4 },
  kpiValue: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, marginTop: 2 },
  kpiHint: { fontSize: 10, color: colors.textTertiary, marginTop: 2 },

  sectionTitle: { ...font.h3, fontSize: 15, marginTop: spacing.md, marginBottom: spacing.sm },

  alertCard: { backgroundColor: colors.surface, borderRadius: radius.xl, paddingHorizontal: spacing.md, ...shadows.soft, marginBottom: spacing.md },
  alertRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
  alertIconWrap: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  alertIcon: { fontSize: 18 },
  alertText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 18 },
  alertDot: { width: 8, height: 8, borderRadius: 4 },

  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  actionCell: { width: '50%', padding: 4 },
  actionEmoji: { fontSize: 24, marginBottom: 4 },
  actionTitle: { fontWeight: '800', fontSize: 13, color: colors.textPrimary, marginBottom: 2 },
  actionDetail: { fontSize: 11, color: colors.textSecondary, lineHeight: 15 },

  insight: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderLeftWidth: 3, marginTop: spacing.md, ...shadows.soft },
  insightText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 19, fontWeight: '500' },

  mockPill: { alignSelf: 'center', backgroundColor: '#FEF3C7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginTop: spacing.lg },
  mockText: { fontSize: 10, color: '#92400E', fontWeight: '700' },
});

// Suppress unused-import warnings for icons we might use later
void AlertTriangle; void Check; void Gauge; void Zap; void Leaf; void Wind; void Calendar;

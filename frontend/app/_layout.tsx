import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useEffect } from 'react';
import { useStore } from '../src/store';
import i18n from '../src/i18n';
import { colors } from '../src/theme';
import { ResponsiveFrame } from '../src/ResponsiveFrame';

export default function RootLayout() {
  const { language, themeMode } = useStore();

  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language]);

  return (
    <SafeAreaProvider>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <View key={themeMode} style={{ flex: 1, backgroundColor: colors.background }}>
        <ResponsiveFrame>
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="schemes" options={{ presentation: 'card' }} />
            <Stack.Screen name="drone-booking" options={{ presentation: 'card' }} />
            <Stack.Screen name="voice" options={{ presentation: 'modal' }} />
            <Stack.Screen name="coming-soon" options={{ presentation: 'card' }} />
            <Stack.Screen name="chat/index" options={{ presentation: 'card' }} />
            <Stack.Screen name="chat/[userId]" options={{ presentation: 'card' }} />
            <Stack.Screen name="learning/index" options={{ presentation: 'card' }} />
            <Stack.Screen name="explore/index" options={{ presentation: 'card' }} />
            <Stack.Screen name="modules/[id]" options={{ presentation: 'card' }} />
            <Stack.Screen name="modules/best-crops" options={{ presentation: 'card' }} />
          </Stack>
        </ResponsiveFrame>
      </View>
    </SafeAreaProvider>
  );
}

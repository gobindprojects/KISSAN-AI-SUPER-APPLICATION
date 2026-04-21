import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import { useStore } from '../src/store';
import i18n from '../src/i18n';

export default function RootLayout() {
  const language = useStore((s) => s.language);

  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="schemes" options={{ presentation: 'card' }} />
        <Stack.Screen name="drone-booking" options={{ presentation: 'card' }} />
        <Stack.Screen name="voice" options={{ presentation: 'modal' }} />
        <Stack.Screen name="coming-soon" options={{ presentation: 'card' }} />
      </Stack>
    </SafeAreaProvider>
  );
}

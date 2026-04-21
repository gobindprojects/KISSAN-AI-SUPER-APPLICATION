// Minimal pub-sub store with AsyncStorage persistence for Kissan AI
// Replaces zustand which has `import.meta` incompatible with Metro web bundle.
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyTheme, ThemeMode as ApplyThemeMode } from './theme';
import { Platform, DevSettings } from 'react-native';
void ApplyThemeMode;

// Synchronously apply cached theme from localStorage (web) BEFORE any StyleSheet.create runs
try {
  if (typeof (globalThis as any).localStorage !== 'undefined') {
    const cached = (globalThis as any).localStorage.getItem('kissan-ai:themeMode');
    if (cached === 'dark' || cached === 'light') {
      applyTheme(cached);
    }
  }
} catch { /* ignore */ }

// Cross-platform app reload so StyleSheet captures new palette values
function reloadApp() {
  setTimeout(() => {
    try {
      if (Platform.OS === 'web' && typeof (globalThis as any).window !== 'undefined') {
        (globalThis as any).window.location.reload();
      } else if (typeof DevSettings?.reload === 'function') {
        // dev-time reload on native
        DevSettings.reload('theme-change');
      }
    } catch { /* ignore */ }
  }, 150);
}

export type Role = 'farmer' | 'buyer' | 'retailer' | 'fpo' | 'officer' | 'pilot';
export type Lang = 'en' | 'hi' | 'pa';
export type ThemeMode = 'light' | 'dark';

export type User = {
  id: string;
  phone: string;
  name: string;
  village: string;
  state: string;
  farmSize: number;
  crops: string[];
  role: Role;
  language: Lang;
  avatarUrl?: string;
  droneModel?: string;
  pricePerAcre?: number;
  serviceRadiusKm?: number;
};

export type ScanRecord = {
  id: string;
  crop: string;
  disease: string;
  confidence: number;
  severity: 'mild' | 'moderate' | 'severe';
  organic: string;
  chemical: string;
  prevention: string;
  is_healthy: boolean;
  imageUri?: string;
  created_at: string;
};

export type WeatherLocation = { name: string; lat: number; lon: number };

type State = {
  userId: string | null;
  user: User | null;
  isAuthenticated: boolean;
  language: Lang;
  themeMode: ThemeMode;
  weatherLocation: WeatherLocation;
  scanHistory: ScanRecord[];
};

const initial: State = {
  userId: null, user: null, isAuthenticated: false, language: 'pa',
  themeMode: 'light',
  weatherLocation: { name: 'Ludhiana, Punjab', lat: 30.901, lon: 75.857 },
  scanHistory: [],
};

const STORAGE_KEY = 'kissan-ai-store';

let state: State = { ...initial };
const listeners = new Set<() => void>();
let hydrated = false;

function emit() {
  for (const l of listeners) l();
}

function save() {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
}

function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
  if (hydrated) save();
}

// Hydrate from AsyncStorage on first import
(async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { ...initial, ...parsed };
    }
  } catch {
    /* ignore */
  } finally {
    hydrated = true;
    applyTheme(state.themeMode);
    emit();
  }
})();

// Actions — stable references
export const actions = {
  setLanguage: (language: Lang) => {
    const patch: Partial<State> = { language };
    if (state.user) patch.user = { ...state.user, language };
    setState(patch);
  },
  setUser: (user: User) => setState({
    user, userId: user.id, isAuthenticated: true, language: user.language,
  }),
  updateUser: (patch: Partial<User>) => {
    if (state.user) setState({ user: { ...state.user, ...patch } });
  },
  setWeatherLocation: (loc: WeatherLocation) => setState({ weatherLocation: loc }),
  setThemeMode: (mode: ThemeMode) => {
    applyTheme(mode);
    try {
      if (typeof (globalThis as any).localStorage !== 'undefined') {
        (globalThis as any).localStorage.setItem('kissan-ai:themeMode', mode);
      }
    } catch { /* ignore */ }
    setState({ themeMode: mode });
    reloadApp();
  },
  toggleTheme: () => {
    const next: ThemeMode = state.themeMode === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try {
      if (typeof (globalThis as any).localStorage !== 'undefined') {
        (globalThis as any).localStorage.setItem('kissan-ai:themeMode', next);
      }
    } catch { /* ignore */ }
    setState({ themeMode: next });
    reloadApp();
  },
  addScan: (s: ScanRecord) => setState({ scanHistory: [s, ...state.scanHistory].slice(0, 50) }),
  logout: () => setState({ userId: null, user: null, isAuthenticated: false, scanHistory: [] }),
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = () => state;

// React hook: returns the current state merged with actions. Stable because
// state reference only changes on setState; actions object is module-level constant.
export function useStore() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...s,
    setLanguage: actions.setLanguage,
    setUser: actions.setUser,
    updateUser: actions.updateUser,
    setWeatherLocation: actions.setWeatherLocation,
    setThemeMode: actions.setThemeMode,
    toggleTheme: actions.toggleTheme,
    addScan: actions.addScan,
    logout: actions.logout,
  };
}

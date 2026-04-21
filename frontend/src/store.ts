// Zustand store with AsyncStorage persistence for Kissan AI
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type Role = 'farmer' | 'buyer' | 'retailer' | 'fpo' | 'officer' | 'pilot';
export type Lang = 'en' | 'hi' | 'pa';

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

type Store = {
  userId: string | null;
  user: User | null;
  isAuthenticated: boolean;
  language: Lang;
  weatherLocation: WeatherLocation;
  scanHistory: ScanRecord[];
  setLanguage: (lang: Lang) => void;
  setUser: (user: User) => void;
  updateUser: (patch: Partial<User>) => void;
  setWeatherLocation: (loc: WeatherLocation) => void;
  addScan: (s: ScanRecord) => void;
  logout: () => void;
};

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      userId: null,
      user: null,
      isAuthenticated: false,
      language: 'en',
      weatherLocation: { name: 'Ludhiana, Punjab', lat: 30.901, lon: 75.857 },
      scanHistory: [],
      setLanguage: (lang) => {
        set({ language: lang });
        const u = get().user;
        if (u) set({ user: { ...u, language: lang } });
      },
      setUser: (user) =>
        set({ user, userId: user.id, isAuthenticated: true, language: user.language }),
      updateUser: (patch) => {
        const u = get().user;
        if (u) set({ user: { ...u, ...patch } });
      },
      setWeatherLocation: (loc) => set({ weatherLocation: loc }),
      addScan: (s) => set({ scanHistory: [s, ...get().scanHistory].slice(0, 50) }),
      logout: () => set({ userId: null, user: null, isAuthenticated: false, scanHistory: [] }),
    }),
    {
      name: 'kissan-ai-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

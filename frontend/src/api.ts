// API client for Kissan AI
const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${res.status} ${txt}`);
  }
  return res.json();
}

export const api = {
  // auth
  sendOtp: (phone: string) => request<{ success: boolean; demo_otp: string }>(`/auth/send-otp`, { method: 'POST', body: JSON.stringify({ phone }) }),
  verifyOtp: (phone: string, otp: string) => request<{ success: boolean; is_new_user: boolean; profile: any }>(`/auth/verify-otp`, { method: 'POST', body: JSON.stringify({ phone, otp }) }),
  upsertProfile: (profile: any) => request<any>(`/profiles`, { method: 'POST', body: JSON.stringify(profile) }),
  getProfile: (id: string) => request<any>(`/profiles/${id}`),

  // smart tasks (gemini)
  smartTasks: (payload: any) => request<{ source: string; tasks: { icon: string; text: string; priority: string }[] }>(`/smart-tasks`, { method: 'POST', body: JSON.stringify(payload) }),

  // scan
  scan: (user_id: string, image_base64: string, mime_type = 'image/jpeg', language = 'pa', village = '') =>
    request<any>(`/scan`, { method: 'POST', body: JSON.stringify({ user_id, image_base64, mime_type, language, village }) }),
  getScans: (user_id: string) => request<any[]>(`/scans/${user_id}`),

  // voice
  voice: (payload: any) => request<{ source: string; answer: string }>(`/voice`, { method: 'POST', body: JSON.stringify(payload) }),
  voiceCommand: (payload: any) => request<{ source: string; action: 'navigate'|'answer'; route: string; answer: string }>(`/voice-command`, { method: 'POST', body: JSON.stringify(payload) }),

  // learning
  learningCourses: () => request<any[]>(`/learning/courses`),
  learningContent: (payload: any) => request<any>(`/learning/course-content`, { method: 'POST', body: JSON.stringify(payload) }),

  // explore
  exploreMethods: () => request<any[]>(`/explore/methods`),
  exploreContent: (payload: any) => request<any>(`/explore/method-content`, { method: 'POST', body: JSON.stringify(payload) }),

  // chat
  chatConversations: (user_id: string) => request<any[]>(`/chat/conversations/${user_id}`),
  chatThread: (a: string, b: string) => request<any[]>(`/chat/thread/${a}/${b}`),
  chatSend: (payload: any) => request<any>(`/chat/send`, { method: 'POST', body: JSON.stringify(payload) }),
  chatContacts: (owner_id: string) => request<any[]>(`/chat/contacts/${owner_id}`),
  chatContactAdd: (payload: any) => request<any>(`/chat/contacts`, { method: 'POST', body: JSON.stringify(payload) }),
  chatContactDelete: (id: string) => request<any>(`/chat/contacts/${id}`, { method: 'DELETE' }),

  // mandi
  mandi: (crop: string, state?: string) =>
    request<{ source: string; commodity: string; records: any[] }>(`/mandi/${crop}${state ? `?state=${encodeURIComponent(state)}` : ''}`),

  // drone
  pilots: () => request<any[]>(`/pilots`),
  createBooking: (b: any) => request<any>(`/bookings`, { method: 'POST', body: JSON.stringify(b) }),
  getBookings: (user_id: string) => request<any[]>(`/bookings/${user_id}`),

  // schemes
  schemes: (params: { state?: string; land?: number; crops?: string; category?: string; level?: string; district?: string }) => {
    const q = new URLSearchParams();
    if (params.state) q.set('state', params.state);
    if (params.land !== undefined) q.set('land', String(params.land));
    if (params.crops) q.set('crops', params.crops);
    if (params.category) q.set('category', params.category);
    if (params.level) q.set('level', params.level);
    if (params.district) q.set('district', params.district);
    return request<any[]>(`/schemes?${q.toString()}`);
  },

  // regions / best crops
  states: () => request<string[]>(`/regions/states`),
  districts: (state: string) => request<string[]>(`/regions/districts/${encodeURIComponent(state)}`),
  bestCrops: (state: string, district?: string, language = 'pa') => {
    const q = new URLSearchParams({ state, language });
    if (district) q.set('district', district);
    return request<any>(`/best-crops?${q.toString()}`);
  },

  // community
  posts: () => request<any[]>(`/posts`),
  createPost: (p: any) => request<any>(`/posts`, { method: 'POST', body: JSON.stringify(p) }),
  likePost: (id: string) => request<any>(`/posts/${id}/like`, { method: 'POST' }),

  // marketplace
  listings: () => request<any[]>(`/listings`),
  createListing: (l: any) => request<any>(`/listings`, { method: 'POST', body: JSON.stringify(l) }),
};

// Weather (direct Open-Meteo call)
export async function fetchWeather(lat: number, lon: number) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,uv_index&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=7`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('weather failed');
  return r.json();
}

export async function searchPlaces(query: string) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&country=IN`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('geocoding failed');
  const data = await r.json();
  return data.results || [];
}

export function weatherIcon(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  if (code >= 61 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '🌨️';
  if (code >= 80 && code <= 82) return '🌦️';
  if (code >= 95) return '⛈️';
  return '☁️';
}

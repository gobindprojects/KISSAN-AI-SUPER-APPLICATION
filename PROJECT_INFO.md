# 📘 Kissan AI — Project Information

## 1. 🌾 What is Kissan AI?

Kissan AI is a **mobile-first (also desktop-responsive) smart-farming platform** built for the
~120 million smallholder farmers of India. It blends artificial intelligence, real-time
government data, community knowledge, and vernacular design into a single no-friction app that a
farmer can use in their **native language** (Punjabi by default, plus Hindi and English).

> One-line pitch — _"Your pocket agronomist, agri-market and government-scheme officer, all in Punjabi."_

---

## 2. 🎯 Problem statement — Why does it exist?

Indian agriculture faces structural challenges that cost farmers time, money, and dignity every
season. Kissan AI directly addresses seven of the biggest pain-points:

| # | Problem (today) | What Kissan AI does |
|--|--|--|
| 1 | **Pest & disease mis-diagnosis** → wrong pesticide spray, crop loss | AI Crop Scanner (Gemini Vision) → instant diagnosis + Indian-brand product recommendations + prevention + economic impact |
| 2 | **Mandi price opacity** → middlemen margins | Live MSP + current mandi prices from data.gov.in + 50+ commodities |
| 3 | **Unknown government schemes** → subsidies unclaimed | Personalised scheme matcher (Central / State / District) with 19+ real schemes and application portals |
| 4 | **"What to grow?"** confusion | Best-Crops-by-Region engine — state + district → ranked crops with ICAR/KVK reasoning |
| 5 | **Water wasted on paddy** → groundwater depletion | Smart Irrigation module with bio-decomposer guide + drip schedule |
| 6 | **Stubble burning** → ₹8,000/acre penalty + air pollution | Waste-management module with PUSA bio-decomposer + happy-seeder guidance |
| 7 | **Language barrier** → English-only apps ignored by rural users | Every screen, every AI response delivered in **Punjabi · Hindi · English** (default = Punjabi) |

Secondary problems also addressed:

- **Isolation** — private chat with saved contacts + 🌐 international farmer networking
- **Knowledge gap** — Gemini-generated learning courses in Punjabi, explore 10 global farming methods
- **Drone access** — peer-to-peer drone booking marketplace (₹400/acre)
- **Accessibility at night** — dark mode for low-light usage

---

## 3. 🛠️ Tech stack at a glance

### 3.1 Languages & core runtimes

| Layer | Language | Key framework |
|------|---------|---------------|
| **Mobile / Web frontend** | TypeScript (React) | Expo SDK 54 + Expo Router 6 + React Native Web |
| **Backend API** | Python 3.11 | FastAPI + Uvicorn |
| **Database** | — | MongoDB 7 via Motor (async) |
| **State management** | TypeScript | Custom `useSyncExternalStore` store (no Zustand/Redux) |
| **Internationalisation** | TypeScript | `i18next` + `react-i18next` |
| **Styling** | StyleSheet (React Native) | Light + dark palette in `theme.ts` |

### 3.2 Frontend library inventory

| Library | Purpose |
|--|--|
| `expo-router` | File-based navigation (Slot + Stack + Tabs) |
| `react-native-safe-area-context` | Safe-area insets on iOS notch |
| `react-native-reanimated` | 60-fps animations |
| `react-native-gesture-handler` | Swipe / pan gestures |
| `@shopify/flash-list` | Performant feed list |
| `expo-video` | Native video playback (Reels on iOS/Android) |
| `expo-image-picker` / `expo-camera` | Crop scanner capture |
| `expo-location` | Location picker for weather |
| `expo-haptics` | Tactile feedback on button press |
| `expo-speech` | Text-to-speech for AI answers (voice assistant) |
| `@react-native-async-storage/async-storage` | Local persistence of user + language + theme |
| `lucide-react-native` | Icon system |
| `react-hook-form` | Form validation (not currently used, available) |

### 3.3 Backend library inventory

| Library | Purpose |
|--|--|
| `fastapi` | HTTP API framework |
| `uvicorn[standard]` | ASGI server |
| `motor` | MongoDB async driver |
| `pydantic v2` | Request/response validation |
| `python-dotenv` | Load env vars |
| `httpx` | Async HTTP client for Gemini, data.gov.in, Open-Meteo |
| `pillow` | Image pre-processing before Gemini Vision |
| `python-multipart` | Multipart form support |

---

## 4. 🔌 External APIs & third-party integrations

| Service | Used for | Endpoint | Auth |
|--|--|--|--|
| **Gemini 2.0 Flash** (Google) | Crop disease vision + text generation (smart tasks, learning, explore, voice intent) | `generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent` | API key |
| **data.gov.in Mandi API** | Live mandi prices across India | `api.data.gov.in/resource/9ef84268-…` | API key |
| **Open-Meteo Weather** | Current + 7-day forecast | `api.open-meteo.com/v1/forecast` | Free, no key |
| **Open-Meteo Geocoding** | City → lat/lon for location picker | `geocoding-api.open-meteo.com/v1/search` | Free, no key |

Gemini & data.gov.in both have **seeded fallbacks** inside the backend so the app works
end-to-end even when rate-limited (429) or offline.

---

## 5. 📡 Full API surface (`/api` prefix)

### 5.1 Auth / profile
| Method | Route | Purpose |
|--|--|--|
| `POST` | `/api/auth/send-otp` | Stub OTP (always returns `123456`) |
| `POST` | `/api/auth/verify-otp` | Accept demo OTP + return user |
| `POST` | `/api/profiles` | Create / update profile |
| `GET` | `/api/profiles/{id}` | Fetch profile |

### 5.2 AI crop scanner
| `POST` | `/api/scan` | Base64 image → disease, symptoms, causes, organic + chemical treatments, Indian product alternatives, steps, yield impact, economic impact |
| `GET` | `/api/scans/{user_id}` | Scan history |

### 5.3 Weather & tasks
| `POST` | `/api/weather` | Lat/lon → current + 7-day forecast |
| `POST` | `/api/smart-tasks` | Gemini-generated daily farm to-do list |

### 5.4 Mandi / marketplace
| `GET` | `/api/mandi/{commodity}` | Live prices |
| `GET` | `/api/listings` | Marketplace listings (with `category` filter) |
| `POST` | `/api/listings` | Create listing |

### 5.5 Schemes & regions
| `GET` | `/api/schemes?level=&state=&district=&crops=&land=` | Personalised schemes |
| `GET` | `/api/regions/states` | 10 Indian states |
| `GET` | `/api/regions/districts/{state}` | Districts for a state |
| `GET` | `/api/best-crops?state=&district=&language=` | Top crops for a region (score + MSP + yield + reasoning) |

### 5.6 Drone booking
| `POST` | `/api/bookings` | Create booking |
| `GET` | `/api/bookings/{user_id}` | Booking history |
| `GET` | `/api/pilots` | List of available drone pilots |

### 5.7 Community
| `GET` | `/api/posts` | Feed |
| `POST` | `/api/posts` | Create post |
| `POST` | `/api/posts/{id}/like` | Like / unlike |

### 5.8 Learning
| `GET` | `/api/learning/courses` | 12 course topics |
| `POST` | `/api/learning/course-content` | Gemini-generated lessons for a topic in chosen language |

### 5.9 Explore global methods
| `GET` | `/api/explore/methods` | 10 international methods |
| `POST` | `/api/explore/method-content` | Deep-dive content in chosen language |

### 5.10 Voice assistant
| `POST` | `/api/voice-command` | Text → intent (navigate to route OR natural-language answer) |

### 5.11 Chat
| `GET` | `/api/chat/contacts/{owner_id}` | Saved contacts |
| `POST` | `/api/chat/contacts` | Upsert contact (supports +country_code for international) |
| `DELETE` | `/api/chat/contacts/{id}` | Remove contact |
| `POST` | `/api/chat/send` | Send message |
| `GET` | `/api/chat/thread/{from}/{to}` | Conversation history |
| `GET` | `/api/chat/conversations/{user_id}` | Threads list |

---

## 6. 🗂️ MongoDB collections

| Collection | Schema highlights |
|--|--|
| `profiles` | `phone, name, village, state, farm_size, role, language, crops` |
| `crop_scans` | `user_id, crop, disease, severity, symptoms, causes, treatments, product_alternatives, economic_impact, language` |
| `marketplace_listings` | `type (B2B/P2P), category (crops/tools/livestock/inputs/services), crop, qty, price, seller, village` |
| `posts` | `author, text, post_type, likes, created_at` |
| `bookings` | `user_id, pilot_id, date, acres, crop, status` |
| `chat_contacts` | `owner_id, name, phone, country_code, role, village` |
| `chat_messages` | `from_id, to_id, text, created_at` |

---

## 7. 🎨 Design principles

1. **Vernacular-first** — Every AI call sends an explicit "reply in {pa/hi/en} only, don't mix English" prompt.
2. **Thumb-first mobile UX** — 44 pt minimum tap targets, bottom tab nav, single-handed operation.
3. **Zero-blocker fallbacks** — Gemini 429, mandi 429, or offline → always serve a cached/seeded response.
4. **Culturally grounded** — Punjabi typography, rupee currency everywhere, Indian product brand names (IFFCO, Dhanuka, UPL, Bayer India, Tata Rallis…).
5. **Respectful use of data** — Demo mode stores nothing remote; real mode only persists user-entered data with profile.
6. **Responsive** — Phones (<900 px) get native mobile UI, desktop (≥900 px) gets a branded 3-column landing.
7. **Dark mode first-class** — Full light + dark palettes with a persistent toggle.

---

## 8. 🧪 Testing status

| Layer | Tests | Status |
|--|--|--|
| Backend (pytest-free, curl-driven) | 54 automated assertions across all endpoints | ✅ 54/54 PASS |
| Frontend (Playwright + expo_frontend_testing_agent) | End-to-end sweep across 10+ screens | ✅ Passed |
| Manual mobile (Expo Go) | Login, demo, home, scan, profile | ✅ Working (post fix for "navigate-before-mount") |

---

## 9. 🗺️ Roadmap

### ✅ Completed (MVP + polish rounds 1-4)
- Login + OTP (demo)
- Home dashboard with weather + smart tasks + 11 quick actions
- AI Crop Scanner (Gemini Vision) with full disease schema
- Live mandi prices
- Marketplace (B2B + P2P) with 5 categories
- Drone booking
- Government schemes (Central / State / District)
- Best Crops by Region
- Private chat (international capable, no calling)
- Learning Hub
- International Explore
- Voice Assistant (Gemini intent routing)
- 4 functional modules (Irrigation, Waste, Precision, Advisory)
- Community (posts + reels + learning)
- Dark / Light mode
- Desktop responsive layout

### 🚧 Next up (user-requested)
- Separate desktop-first Next.js website (Option B)
- Real IoT sensor integration for irrigation
- WebSocket-based real-time chat
- Remaining modules: Pest Monitor, Cold Storage, Greenhouse, Yield Prediction

---

## 10. 👥 Target users

- **Smallholder farmers** (≤ 5 acres) in Punjab, Haryana, UP, Maharashtra, Karnataka
- **FPOs & agri-cooperatives** — drone & scheme coordination
- **Krishi Vigyan Kendras (KVKs)** — extension officers using the app as a reference
- **Retailers / input dealers** — connecting via marketplace
- **Drone pilots** — selling aerial-spray services

---

## 11. 📞 Contact & credits

- Built by team **Kissan AI** — 2026
- Logo & branding: "Jai Jawan · Jai Kissan"
- AI models: Google Gemini 2.0 Flash
- Real data: data.gov.in, Open-Meteo
- Icons: Lucide
- Images: public Pixabay / Unsplash / Google sample CDN

---

_Last updated: April 2026_

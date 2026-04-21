# 🌾 Kissan AI — Smart Farming Platform for Indian Farmers

> **"ਜੈ ਜਵਾਨ · ਜੈ ਕਿਸਾਨ"** — Smart farming for 120 million+ Indian farmers, in their language.

Kissan AI is a mobile-first (also desktop-responsive) web application that puts the power of
modern agriculture technology — AI disease diagnosis, live mandi prices, drone booking, government
schemes, crop recommendations, learning, community — into the hands of every farmer in India, in
**Punjabi, Hindi, or English**.

<p align="center">
  <img src="./frontend/assets/images/logo-circle.jpg" width="120" height="120" alt="Kissan AI logo" />
</p>

📘 For full project details, problem statement, tech stack, API list and roadmap see
**[PROJECT_INFO.md](./PROJECT_INFO.md)**.

---

## 🚀 Quick Start

### Prerequisites
- Node.js ≥ 18, Yarn 1.22+
- Python 3.11+
- MongoDB running locally on `mongodb://localhost:27017`
- (Optional) Gemini API key, data.gov.in API key — fallbacks are built-in so the app works without them

### 1. Clone & install
```bash
git clone <repo>
cd kissan-ai

# Backend
cd backend && pip install -r requirements.txt

# Frontend
cd ../frontend && yarn install
```

### 2. Configure env vars
```bash
# backend/.env
MONGO_URL=mongodb://localhost:27017
DB_NAME=kissan_ai
GEMINI_API_KEY=your-gemini-key          # optional
DATA_GOV_API_KEY=your-data.gov.in-key    # optional

# frontend/.env  (auto-configured by Expo)
EXPO_PUBLIC_BACKEND_URL=http://localhost:8001
```

### 3. Run the app
```bash
# Terminal 1 — backend
cd backend
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# Terminal 2 — expo frontend
cd frontend
expo start
```

Open:
- 🌐 **Web**: <http://localhost:3000>
- 📱 **Mobile**: scan the QR code with **Expo Go** (iOS/Android)

### 4. Demo mode — zero setup
On the login screen tap **"ਕਿਸਾਨ ਡੈਮੋ"** (Farmer Demo) to enter a pre-seeded profile instantly.

Test credentials if you prefer manual login:
- **Phone**: any 10-digit number
- **OTP**: `123456` (shown on the login screen)

---

## 🧭 How to use — screen by screen

### 🏠 Home
- Tap the **weather card** to change your location (city search)
- The **smart-tasks list** is generated daily by Gemini (falls back to seeded tasks if rate-limited)
- Use the **11-action quick grid** to jump to any feature
- **Top-right chat icon** opens Private Chat
- **Floating green 🎤 button** opens the Voice Assistant

### 🔬 AI Crop Scanner (**Scan** tab)
1. Take a photo of an affected crop leaf OR pick from gallery
2. Select language for the result (Punjabi by default)
3. Get: disease name + confidence + severity + **symptoms / causes / organic / chemical treatments / Indian brand products / prevention / 4-step action plan / yield & economic impact** — all in chosen language
4. Scroll down to see nearby product stores

### 💹 Mandi Prices (**Market → Prices**)
- Search any commodity or tap a chip
- See up to 50 live mandi rows (state, market, min/max/modal in ₹/qtl)
- Trend arrows show price direction vs MSP

### 🛒 Marketplace (**Market → Listings**)
- Tap category chips to filter: All / Crops / Tools / Livestock / Inputs / Services
- Tap **Post Listing** to create a B2B or P2P listing

### 🌾 Best Crops by Region
- From Home → **Best Crops** card (or URL `/modules/best-crops`)
- Pick State + District → see top 4-5 crops ranked with MSP, yield, ICAR/KVK-style reasoning

### 🏛️ Government Schemes
- Tap Schemes on Home
- Use the **Central / State / District / All** tabs
- Filter by State chip, then District chip (if District tab)
- Tap "Apply Now" to open the official scheme portal

### 💧 Smart Irrigation / ♻️ Waste Mgmt / 🎯 Precision / ☀️ Weather Advisory
Each shows:
- 4 KPI cards (soil moisture / stubble tons / NDVI / forecast)
- Severity-colored alert list
- 4 actionable guidance cards
- A summary insight

### 📚 Learning Hub
- Tap any course → Gemini generates detailed lessons in chosen language
- 12 topics available: organic paddy, drip irrigation, pest management, etc.

### 🌐 Explore Global
- 10 international methods (Israeli drip, Japanese SRI, Dutch greenhouse, Australian no-till, etc.)
- Tap any method for deep-dive in your language

### 💬 Private Chat
- Saved contacts (add with name + country code + phone)
- Non-India contacts show a 🌐 "International" badge
- Tap a contact → opens a text-only chat thread (no calling)

### 🎤 Voice Assistant
- Tap microphone
- Speak a command: "ਮੰਡੀ ਖੋਲ੍ਹੋ" / "open schemes" → navigates automatically
- Ask a general question → answered by Gemini in your language
- Text-to-speech reads the answer aloud

### 👥 Community
- **Posts** tab: feed of farmer stories, advisories, questions
- **Reels** tab: tap ▶️ to play demo farming videos
- **Learn** tab: open Learning Hub + featured course cards

### 🛡️ Profile
- Edit name, village, state, farm size, role
- Change language (pa / hi / en)
- **Toggle Light / Dark mode** — triggers an app-level reload
- View scan history, bookings
- Logout

---

## 🌐 Desktop experience

Screens ≥ 900 px automatically enter 3-column mode:
```
┌────────────────┬──────────────┬─────────────────┐
│  Branded hero  │  Phone-frame │  Feature rail   │
│  + stats       │  (full app)  │  + short CTAs   │
└────────────────┴──────────────┴─────────────────┘
```

---

## 🛠️ Common commands

```bash
sudo supervisorctl restart backend     # restart FastAPI
sudo supervisorctl restart expo        # restart Metro bundler
curl http://localhost:8001/api/        # health check
```

Run the backend automated test suite (54 tests):
```bash
# See /app/memory/PRD.md → testing protocol
```

---

## 📂 Project structure

```
kissan-ai/
├── backend/                 # FastAPI app
│   ├── server.py            # ALL endpoints (auth, scan, mandi, schemes, best-crops, chat…)
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── app/                 # Expo Router file-based screens
│   │   ├── index.tsx        # Login / landing
│   │   ├── (tabs)/          # Home · Scan · Market · Community · Profile
│   │   ├── modules/         # Irrigation · Waste · Precision · Advisory · Best-Crops
│   │   ├── chat/            # Private chat
│   │   ├── learning/        # Course hub
│   │   ├── explore/         # Global methods
│   │   ├── schemes.tsx      # Central/State/District schemes
│   │   ├── drone-booking.tsx
│   │   └── voice.tsx
│   ├── src/
│   │   ├── api.ts           # Backend client
│   │   ├── store.ts         # Custom state (useSyncExternalStore)
│   │   ├── theme.ts         # Light + dark palettes
│   │   ├── i18n.ts          # Punjabi / Hindi / English
│   │   └── ResponsiveFrame.tsx
│   └── assets/images/       # Logo + hero background
├── memory/
│   ├── PRD.md
│   └── test_credentials.md
├── test_result.md           # testing protocol + history
├── PROJECT_INFO.md          # full technical project info
└── README.md
```

---

## 🔌 Key APIs used (fallbacks built-in)

| Service | Purpose |
|--|--|
| Google Gemini 2.0 Flash | Crop disease vision, smart tasks, learning, explore, voice intent |
| data.gov.in Mandi API | Live mandi prices |
| Open-Meteo | Weather + geocoding (free, no key) |

For a full API list (both external integrations and our `/api/*` endpoints) see
[PROJECT_INFO.md → §5](./PROJECT_INFO.md#5--full-api-surface-api-prefix).

---

## 🤝 Contributing

1. Fork  2. `git checkout -b feat/your-feature`  3. Run lint + tests  4. Open a PR

---

## 📜 License

MIT — use it, remix it, ship it to the mandis. Jai Kissan! 🌾

# Kissan AI — Product Requirements Document

## Overview
Kissan AI is a React Native Expo mobile app (testable in Expo Go) — a smart farming companion for Indian farmers with AI-powered crop diagnosis, live mandi prices, drone booking marketplace, government schemes, community feed, and a multi-language voice assistant.

## Tech Stack
- **Frontend:** Expo SDK 54, expo-router, React Native, Zustand + AsyncStorage, i18next (EN/HI/PA), react-native-svg, lucide-react-native, expo-image-picker
- **Backend:** FastAPI + Motor (async MongoDB)
- **AI:** Google Gemini 2.0 Flash (vision + text) via user-provided API key
- **APIs:** data.gov.in (Mandi prices, live), Open-Meteo (weather, no-key)
- **Auth:** Demo OTP "123456" (Twilio-ready for production)

## Core Features Shipped (v1)
1. **Auth & Onboarding** — Inline language picker (Punjabi / Hindi / English), phone OTP, demo quick-login for farmer & pilot roles, profile setup sheet with 6 roles.
2. **Home Dashboard** — Real Open-Meteo weather card with 7-day forecast strip, AI-generated smart tasks (Gemini with graceful fallback), 12-module quick actions grid, floating voice FAB.
3. **AI Crop Scanner** — Camera/Gallery → Gemini Vision diagnosis → Organic/Chemical/Prevention remedy cards, scan history stored in MongoDB.
4. **Live Mandi Prices** — Real data.gov.in API for 30 commodities with multi-lang search (EN/HI/PA + aliases), 7-day SVG sparkline, LIVE/DEMO badge, top-market highlight.
5. **Marketplace** — B2B/P2P listings for crops **and** tools (tractors, harvesters), post-listing sheet, seller/village metadata.
6. **Drone Booking** — Animated radar search, 5 seed pilots + any DB pilots, booking with cost calculator, "My Bookings" tab.
7. **Government Schemes Wizard** — 8 real schemes (PM-KISAN, PMFBY, KCC, drone subsidy, KUSUM, MSP, etc.), filter by state/land/category/crops, Apply Now → official portal.
8. **Community Feed** — Posts / Reels / Learn tabs, create post, like toggle, verified badges for officers/ICAR.
9. **Voice AI Assistant** — Text chat with Gemini in 3 languages, suggestion prompts, graceful fallback.
10. **Profile & Settings** — Avatar, role badge, stats, language switcher (live), scan history, booking history, logout.
11. **8 Coming Soon stubs** — Irrigation, Pest Monitor, Cold Storage, Greenhouse, Yield, Waste, Precision, Advisory — each with animated progress bar and feature list.

## Graceful Fallback Principle
Every AI/API call has a deterministic fallback. If Gemini returns 429 (rate-limited on user's free-tier key), the app shows realistic seed data. If data.gov.in is unavailable, demo market data is served. The app never crashes.

## Business Enhancement
**Marketplace** (emphasized by user) unlocks B2B/P2P commerce directly in-app — farmers can sell crops and rent tools, creating a network effect and unit economics beyond the free AI tools. Future: take-rate on transactions, featured listings.

## Test Credentials
See `test_credentials.md`.

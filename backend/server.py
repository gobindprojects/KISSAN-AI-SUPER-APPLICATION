"""Kissan AI - FastAPI backend.
Handles profiles, crop scans (Gemini Vision), smart tasks (Gemini),
voice assistant (Gemini), mandi prices (data.gov.in), drone bookings,
community posts, marketplace listings and government schemes.
"""
from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import json
import random
import re
import uuid
from pathlib import Path
from datetime import datetime, timezone
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
DB_NAME = os.environ.get('DB_NAME', 'kissan_ai')
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')
MANDI_API_KEY = os.environ.get('MANDI_API_KEY', '')

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
MANDI_URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Kissan AI API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("kissan")


# ═══════════════════════════════════════════════════════════════
# Helpers
# ═══════════════════════════════════════════════════════════════
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def clean(doc: Dict[str, Any]) -> Dict[str, Any]:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc

async def call_gemini_text(prompt: str, want_json: bool = False, max_tokens: int = 400, temperature: float = 0.4) -> str:
    if not GEMINI_API_KEY:
        raise RuntimeError("Gemini API key not configured")
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        },
    }
    if want_json:
        body["generationConfig"]["responseMimeType"] = "application/json"
    async with httpx.AsyncClient(timeout=45.0) as hc:
        r = await hc.post(f"{GEMINI_URL}?key={GEMINI_API_KEY}", json=body)
        r.raise_for_status()
        data = r.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]

async def call_gemini_vision(prompt: str, image_b64: str, mime: str = "image/jpeg") -> str:
    if not GEMINI_API_KEY:
        raise RuntimeError("Gemini API key not configured")
    body = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inlineData": {"mimeType": mime, "data": image_b64}},
            ]
        }],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 700},
    }
    async with httpx.AsyncClient(timeout=60.0) as hc:
        r = await hc.post(f"{GEMINI_URL}?key={GEMINI_API_KEY}", json=body)
        r.raise_for_status()
        data = r.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]

def extract_json(text: str) -> Any:
    """Extract JSON object/array from a possibly markdown-wrapped Gemini response."""
    # Strip code fences
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.MULTILINE)
    # First try direct
    try:
        return json.loads(text)
    except Exception:
        pass
    # Find first object or array
    m = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", text)
    if m:
        return json.loads(m.group(1))
    raise ValueError(f"Could not parse JSON from Gemini response: {text[:200]}")


# ═══════════════════════════════════════════════════════════════
# Models
# ═══════════════════════════════════════════════════════════════
class ProfileIn(BaseModel):
    id: Optional[str] = None
    phone: str
    name: str
    village: Optional[str] = ""
    state: Optional[str] = ""
    farm_size: Optional[float] = 0
    crops: Optional[List[str]] = []
    role: Optional[str] = "farmer"
    language: Optional[str] = "en"
    avatar_url: Optional[str] = None
    drone_model: Optional[str] = None
    price_per_acre: Optional[int] = None
    service_radius_km: Optional[int] = None

class OTPRequest(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    otp: str

class ScanIn(BaseModel):
    user_id: str
    image_base64: str
    mime_type: Optional[str] = "image/jpeg"
    language: Optional[str] = "pa"
    village: Optional[str] = ""

class SmartTasksIn(BaseModel):
    crops: List[str] = []
    state: str = "Punjab"
    farm_size: float = 5
    temp: Optional[float] = 28
    humidity: Optional[float] = 60
    wind_speed: Optional[float] = 8
    rain_prob: Optional[float] = 10
    soil_temp: Optional[float] = 25

class VoiceQuery(BaseModel):
    user_id: Optional[str] = ""
    text: str
    language: Optional[str] = "en"
    role: Optional[str] = "farmer"
    crops: Optional[List[str]] = []
    state: Optional[str] = "Punjab"
    farm_size: Optional[float] = 5
    temp: Optional[float] = 28
    humidity: Optional[float] = 60

class BookingIn(BaseModel):
    farmer_id: str
    pilot_id: str
    pilot_name: str
    drone_model: str
    acres: float
    chemical: Optional[str] = ""
    village: str
    price_per_acre: int
    scheduled_date: str

class PostIn(BaseModel):
    author_id: str
    author_name: str
    village: Optional[str] = ""
    text: str
    image_url: Optional[str] = None
    type: Optional[str] = "story"
    verified: Optional[bool] = False

class ListingIn(BaseModel):
    seller_id: str
    seller_name: str
    type: str  # B2B / P2P
    category: Optional[str] = "crops"  # crops / tools / livestock / inputs / services
    crop: str
    grade: Optional[str] = ""
    qty: str
    price: str
    description: Optional[str] = ""
    village: Optional[str] = ""


# New: learning, explore, chat, contact
class LearningContentIn(BaseModel):
    topic_id: str
    title: str
    language: Optional[str] = "pa"
    crops: Optional[List[str]] = []
    state: Optional[str] = "Punjab"


class ExploreContentIn(BaseModel):
    method_id: str
    title: str
    country: str
    language: Optional[str] = "pa"
    crops: Optional[List[str]] = []


class ChatSendIn(BaseModel):
    from_id: str
    from_name: str
    to_id: str
    to_name: Optional[str] = ""
    text: str


class ContactIn(BaseModel):
    owner_id: str
    name: str
    phone: str
    country_code: Optional[str] = "+91"
    role: Optional[str] = "farmer"
    village: Optional[str] = ""


class VoiceCommandIn(BaseModel):
    user_id: Optional[str] = ""
    text: str
    language: Optional[str] = "pa"
    role: Optional[str] = "farmer"
    crops: Optional[List[str]] = []
    state: Optional[str] = "Punjab"


# ═══════════════════════════════════════════════════════════════
# Seed data
# ═══════════════════════════════════════════════════════════════
SEED_PILOTS = [
    {"id": "p1", "name": "Harjinder Singh", "area": "Ludhiana", "radius_km": 30, "drone_model": "DJI Agras T40", "price_per_acre": 400, "rating": 4.8, "jobs_completed": 142, "accept_rate": 96, "online": True},
    {"id": "p2", "name": "Manpreet Kaur", "area": "Amritsar", "radius_km": 25, "drone_model": "DJI Agras T30", "price_per_acre": 380, "rating": 4.7, "jobs_completed": 98, "accept_rate": 92, "online": True},
    {"id": "p3", "name": "Rajinder Pal", "area": "Patiala", "radius_km": 35, "drone_model": "Garuda Kisan", "price_per_acre": 350, "rating": 4.6, "jobs_completed": 67, "accept_rate": 88, "online": False},
    {"id": "p4", "name": "Sukhdev Singh", "area": "Jalandhar", "radius_km": 28, "drone_model": "IoTechWorld AGRIBOT", "price_per_acre": 420, "rating": 4.9, "jobs_completed": 215, "accept_rate": 98, "online": True},
    {"id": "p5", "name": "Gurmeet Singh", "area": "Bathinda", "radius_km": 40, "drone_model": "DJI Agras T40", "price_per_acre": 410, "rating": 4.5, "jobs_completed": 51, "accept_rate": 85, "online": True},
]

SEED_SCHEMES = [
    # ─── CENTRAL (Government of India) ──────────────────────────
    {"id": "pm-kisan", "level": "central", "name": "PM-KISAN Samman Nidhi", "benefit": "₹6,000/year direct transfer", "benefit_value": 6000, "category": "credit", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-31", "docs": ["Aadhaar", "Bank account", "Land records"], "description": "Income support of ₹6,000 per year in 3 equal installments to all landholding farmer families.", "portal": "https://pmkisan.gov.in"},
    {"id": "pmfby", "level": "central", "name": "PM Fasal Bima Yojana", "benefit": "Crop insurance up to ₹2,00,000/ha", "benefit_value": 200000, "category": "insurance", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["wheat", "paddy", "cotton", "sugarcane", "maize", "mustard"], "deadline": "2026-07-31", "docs": ["Aadhaar", "Bank passbook", "Sowing certificate"], "description": "Comprehensive crop insurance against natural calamities, pests and diseases.", "portal": "https://pmfby.gov.in"},
    {"id": "kcc", "level": "central", "name": "Kisan Credit Card", "benefit": "Loan up to ₹3,00,000 @ 4% interest", "benefit_value": 300000, "category": "credit", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-31", "docs": ["Aadhaar", "PAN", "Land records", "Passport photo"], "description": "Short-term credit for crop production at concessional interest.", "portal": "https://www.myscheme.gov.in/schemes/kcc"},
    {"id": "drone-subsidy", "level": "central", "name": "SMAM Drone Subsidy", "benefit": "50% subsidy on drone (max ₹5L)", "benefit_value": 500000, "category": "equipment", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-09-30", "docs": ["Aadhaar", "Pilot certificate", "FPO/CHC registration"], "description": "Subsidy for purchase of agricultural drones by FPOs, CHCs, and individuals.", "portal": "https://agrimachinery.nic.in"},
    {"id": "solar-pump", "level": "central", "name": "PM-KUSUM Solar Pump", "benefit": "60% subsidy on solar pump", "benefit_value": 250000, "category": "subsidy", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-08-15", "docs": ["Aadhaar", "Land records", "Electricity bill"], "description": "Install solar-powered irrigation pumps with up to 60% subsidy.", "portal": "https://mnre.gov.in/solar/kusum"},
    {"id": "pmksy", "level": "central", "name": "PMKSY — Per Drop More Crop", "benefit": "55% subsidy on drip/sprinkler (SC/ST/small: 75%)", "benefit_value": 120000, "category": "subsidy", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-11-30", "docs": ["Aadhaar", "Land records", "Bank details"], "description": "Micro-irrigation subsidy for drip and sprinkler systems.", "portal": "https://pmksy.gov.in"},
    {"id": "shc", "level": "central", "name": "Soil Health Card", "benefit": "Free soil test every 2 years", "benefit_value": 250, "category": "service", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-31", "docs": ["Aadhaar", "Soil sample from field"], "description": "12-parameter soil test with crop-specific nutrient recommendations.", "portal": "https://soilhealth.dac.gov.in"},
    {"id": "enam", "level": "central", "name": "e-NAM (Electronic Mandi)", "benefit": "Direct sale — 8-12% higher price", "benefit_value": 0, "category": "market", "states": ["all"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-31", "docs": ["Aadhaar", "Bank details", "Land records"], "description": "Pan-India electronic trading platform for agri-commodities.", "portal": "https://www.enam.gov.in"},

    # ─── STATE schemes ──────────────────────────────────────────
    {"id": "punjab-paddy-msp", "level": "state", "name": "Punjab Paddy MSP Procurement", "benefit": "MSP @ ₹2,300/qtl", "benefit_value": 2300, "category": "market", "states": ["Punjab"], "districts": ["all"], "max_land_acres": 999, "crops": ["paddy"], "deadline": "2026-11-30", "docs": ["Aadhaar", "J-form", "Land records"], "description": "Guaranteed MSP procurement of paddy by Punjab Mandi Board.", "portal": "https://mandiboard.punjab.gov.in"},
    {"id": "punjab-crop-diversification", "level": "state", "name": "Punjab Crop Diversification Bonus", "benefit": "₹17,500/ha for switching paddy → alternate", "benefit_value": 17500, "category": "subsidy", "states": ["Punjab"], "districts": ["all"], "max_land_acres": 25, "crops": ["maize", "cotton", "moong", "basmati"], "deadline": "2026-06-15", "docs": ["Aadhaar", "Land records", "Previous year khasra girdawari"], "description": "Switch from paddy to less water-intensive crops and earn diversification bonus.", "portal": "https://agripb.gov.in"},
    {"id": "haryana-meri-fasal", "level": "state", "name": "Meri Fasal Mera Byora", "benefit": "MSP + ₹3,200/ha for DSR/bajra", "benefit_value": 3200, "category": "market", "states": ["Haryana"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-09-30", "docs": ["Aadhaar", "Portal registration"], "description": "Register crop & land to get MSP procurement and subsidies.", "portal": "https://fasal.haryana.gov.in"},
    {"id": "up-kisan-kalyan", "level": "state", "name": "UP Kisan Kalyan Mission", "benefit": "Training + input subsidy ₹6,000", "benefit_value": 6000, "category": "subsidy", "states": ["Uttar Pradesh"], "districts": ["all"], "max_land_acres": 2.5, "crops": ["all"], "deadline": "2026-10-31", "docs": ["Aadhaar", "Land records"], "description": "Training, credit, input subsidy and FPO formation support.", "portal": "https://upagriculture.com"},
    {"id": "mh-shetakri", "level": "state", "name": "Maharashtra Shetakri Karj Mukti", "benefit": "Loan waiver up to ₹1.5L", "benefit_value": 150000, "category": "credit", "states": ["Maharashtra"], "districts": ["all"], "max_land_acres": 5, "crops": ["all"], "deadline": "2026-06-30", "docs": ["Aadhaar", "Bank loan papers"], "description": "One-time crop loan waiver for distressed Maharashtra farmers.", "portal": "https://krishi.maharashtra.gov.in"},
    {"id": "kar-raitha-vidya", "level": "state", "name": "Karnataka Raitha Vidya Nidhi", "benefit": "₹2,500-₹11,000 education stipend", "benefit_value": 11000, "category": "welfare", "states": ["Karnataka"], "districts": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-09-15", "docs": ["Aadhaar", "Student ID", "Farmer ID"], "description": "Education stipend for farmer-family children in Karnataka.", "portal": "https://raitamitra.karnataka.gov.in"},

    # ─── DISTRICT / LOCAL schemes ───────────────────────────────
    {"id": "stubble-bio", "level": "district", "name": "Punjab Bio-Decomposer Subsidy", "benefit": "Free bio-decomposer + ₹2,500/acre", "benefit_value": 2500, "category": "subsidy", "states": ["Punjab", "Haryana"], "districts": ["Ludhiana", "Moga", "Patiala", "Karnal", "Kurukshetra"], "max_land_acres": 999, "crops": ["paddy"], "deadline": "2026-10-15", "docs": ["Aadhaar", "Land records", "Pollution dept registration"], "description": "District incentive for not burning paddy stubble; free PUSA bio-decomposer.", "portal": "https://ppcb.punjab.gov.in"},
    {"id": "marginal-input", "level": "district", "name": "District Marginal Input Subsidy", "benefit": "₹4,000 input voucher", "benefit_value": 4000, "category": "subsidy", "states": ["all"], "districts": ["all"], "max_land_acres": 2.5, "crops": ["all"], "deadline": "2026-06-30", "docs": ["Aadhaar", "Land records (≤2.5 acres)"], "description": "District-level input voucher at Block Development Office (BDO).", "portal": "https://www.myscheme.gov.in"},
    {"id": "ludhiana-dairy", "level": "district", "name": "Ludhiana Dairy Boost", "benefit": "25% subsidy on 2-cow dairy unit", "benefit_value": 75000, "category": "subsidy", "states": ["Punjab"], "districts": ["Ludhiana", "Jalandhar"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-15", "docs": ["Aadhaar", "Bank account", "Dairy shed photo"], "description": "District dairy mini-unit subsidy with Milkfed Punjab.", "portal": "https://dairydev.punjab.gov.in"},
    {"id": "moga-horti", "level": "district", "name": "Moga Horticulture Mission", "benefit": "₹50,000/acre fruit-orchard setup", "benefit_value": 50000, "category": "subsidy", "states": ["Punjab"], "districts": ["Moga", "Bathinda"], "max_land_acres": 10, "crops": ["mango", "guava", "pomegranate", "banana"], "deadline": "2026-08-30", "docs": ["Aadhaar", "Land records", "Orchard plan"], "description": "District horticulture setup subsidy for fruit orchards.", "portal": "https://punjabhorticulture.com"},
    {"id": "karnal-mushroom", "level": "district", "name": "Karnal Mushroom Enterprise Grant", "benefit": "40% subsidy on mushroom unit", "benefit_value": 80000, "category": "subsidy", "states": ["Haryana"], "districts": ["Karnal", "Kurukshetra"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-09-30", "docs": ["Aadhaar", "Training certificate", "Project report"], "description": "Karnal Directorate of Mushroom Research — mushroom unit subsidy.", "portal": "https://dmrkarnal.icar.gov.in"},
]

COMMODITY_MAP = {
    "wheat": "Wheat", "paddy": "Paddy(Dhan)(Common)", "cotton": "Cotton", "sugarcane": "Sugarcane",
    "maize": "Maize", "mustard": "Mustard", "moong": "Moong Dal", "chana": "Gram",
    "arhar": "Arhar (Tur/Red Gram)(Whole)", "masoor": "Masoor Dal", "urad": "Black Gram (Urd Beans)(Whole)",
    "soybean": "Soyabean", "groundnut": "Groundnut", "sunflower": "Sunflower",
    "onion": "Onion", "potato": "Potato", "tomato": "Tomato", "garlic": "Garlic",
    "cauliflower": "Cauliflower", "mango": "Mango", "banana": "Banana", "guava": "Guava",
    "pomegranate": "Pomegranate", "turmeric": "Turmeric", "coriander": "Coriander(Leaves)",
    "chili": "Chilli", "cumin": "Cummin Seed(Jeera)", "barley": "Barley",
    "bajra": "Bajra(Pearl Millet/Cumbu)", "jowar": "Jowar(Sorghum)",
}

BASE_PRICES = {
    "wheat": 2275, "paddy": 2300, "cotton": 7250, "sugarcane": 340, "maize": 2100,
    "mustard": 5650, "moong": 8550, "chana": 5500, "arhar": 7000, "masoor": 6400,
    "urad": 7400, "soybean": 4600, "groundnut": 6377, "sunflower": 6760,
    "onion": 2200, "potato": 1400, "tomato": 1800, "garlic": 11000, "cauliflower": 1500,
    "mango": 5500, "banana": 1800, "guava": 3000, "pomegranate": 9500,
    "turmeric": 14000, "coriander": 7800, "chili": 18500, "cumin": 27000,
    "barley": 1850, "bajra": 2500, "jowar": 3225,
}

DEMO_MARKETS = [
    ("Khanna", "Punjab"), ("Ludhiana", "Punjab"), ("Amritsar", "Punjab"),
    ("Patiala", "Punjab"), ("Jalandhar", "Punjab"), ("Karnal", "Haryana"),
    ("Hisar", "Haryana"), ("Azadpur", "Delhi"), ("Lucknow", "UP"), ("Indore", "MP"),
]

DEMO_SCANS = [
    {"crop": "Wheat", "disease": "Yellow Rust (Puccinia striiformis)", "confidence": 94, "severity": "moderate",
     "organic": "Spray neem oil 5ml/L + cow urine 1:10 ratio at 7-day intervals. Remove affected leaves and burn.",
     "chemical": "Propiconazole 25EC @ 200ml/acre in 200L water. Repeat after 15 days if needed.",
     "prevention": "Sow rust-resistant varieties (HD-3086, PBW-725). Avoid late sowing. Maintain field hygiene.",
     "is_healthy": False},
    {"crop": "Paddy", "disease": "Rice Blast (Magnaporthe oryzae)", "confidence": 89, "severity": "severe",
     "organic": "Apply Trichoderma viride 5g/L + neem cake 250kg/acre. Improve drainage.",
     "chemical": "Tricyclazole 75WP @ 120g/acre at panicle initiation stage.",
     "prevention": "Use certified seeds. Avoid excess nitrogen. Maintain 5cm water depth in nursery.",
     "is_healthy": False},
    {"crop": "Cotton", "disease": "Bollworm (Helicoverpa armigera)", "confidence": 92, "severity": "moderate",
     "organic": "Release Trichogramma chilonis 50,000/acre. Spray NSKE 5%.",
     "chemical": "Emamectin benzoate 5SG @ 88g/acre OR Spinosad 45SC @ 60ml/acre.",
     "prevention": "Grow Bt cotton hybrids. Maintain refuge crop. Monitor traps weekly.",
     "is_healthy": False},
    {"crop": "Tomato", "disease": "Early Blight (Alternaria solani)", "confidence": 87, "severity": "mild",
     "organic": "Spray Pseudomonas fluorescens 2g/L weekly. Mulch with straw.",
     "chemical": "Mancozeb 75WP @ 2g/L at 10-day intervals.",
     "prevention": "Rotate with non-solanaceous crops. Stake plants for airflow.",
     "is_healthy": False},
]

FALLBACK_TASKS = [
    {"icon": "💧", "text": "Optimal moisture in Field-2. Skip irrigation today.", "priority": "info"},
    {"icon": "🚁", "text": "Wind speed 6 km/h — great conditions for drone spraying.", "priority": "good"},
    {"icon": "🌡️", "text": "Heat wave Thu–Sat. Increase paddy irrigation by 20%.", "priority": "warn"},
    {"icon": "💊", "text": "High humidity — delay urea application by 2 days.", "priority": "warn"},
    {"icon": "🐛", "text": "Cotton bollworm reported 8km away. Check your traps.", "priority": "alert"},
]

SEED_POSTS = [
    {"author_name": "Baldev Singh", "village": "Moga", "text": "My wheat yield jumped 18% after switching to zero-till + Happy Seeder. Saved ₹3,500/acre on labour too! 🌾", "likes": 234, "comments": 45, "type": "story", "verified": False},
    {"author_name": "Dr. Preet Kaur (PAU)", "village": "KVK Ludhiana", "text": "Yellow rust alert for North Punjab — apply Propiconazole 25EC @ 200ml/acre at first sign. Don't wait!", "likes": 612, "comments": 89, "type": "advisory", "verified": True},
    {"author_name": "Sukhwinder Kaur", "village": "Hoshiarpur", "text": "Mushroom farming in 200 sq ft room earned me ₹35,000 last season. Happy to share setup! 🍄", "likes": 487, "comments": 156, "type": "story", "verified": False},
    {"author_name": "Jagdeep Singh", "village": "Bathinda", "text": "Cotton bollworm on my 4 acres — anyone faced this in last week? What worked?", "likes": 23, "comments": 38, "type": "question", "verified": False},
    {"author_name": "ICAR-IARI", "village": "Verified", "text": "🎥 5-minute guide: How to read your Soil Health Card. Save this for sowing season!", "likes": 1240, "comments": 203, "type": "learning", "verified": True},
]

SEED_LISTINGS = [
    {"type": "B2B", "category": "crops", "crop": "Wheat", "grade": "FAQ", "qty": "120 qtl", "price": "₹2,310/qtl", "seller_name": "Baldev Singh", "village": "Moga", "description": "Fresh harvest, clean grain, ready for pickup."},
    {"type": "P2P", "category": "tools", "crop": "Tractor Rental — Sonalika 60HP", "grade": "", "qty": "Per day", "price": "₹1,200/day", "seller_name": "Manjit Singh", "village": "Patiala", "description": "Well-maintained tractor with driver optional."},
    {"type": "B2B", "category": "crops", "crop": "Basmati Paddy 1121", "grade": "Premium", "qty": "80 qtl", "price": "₹4,200/qtl", "seller_name": "Gurdeep Kaur", "village": "Amritsar", "description": "Premium long-grain basmati, moisture tested."},
    {"type": "P2P", "category": "tools", "crop": "Combine Harvester", "grade": "", "qty": "Per acre", "price": "₹2,000/acre", "seller_name": "Sukhwinder", "village": "Bathinda", "description": "John Deere combine available for Oct season."},
    {"type": "B2B", "category": "crops", "crop": "Mustard", "grade": "FAQ", "qty": "45 qtl", "price": "₹5,750/qtl", "seller_name": "Harjit Singh", "village": "Ludhiana", "description": "Clean mustard seed, oil content 38%+."},
    {"type": "P2P", "category": "tools", "crop": "DJI Agras T40 Drone (rent)", "grade": "", "qty": "Per acre", "price": "₹400/acre", "seller_name": "Harjinder Singh", "village": "Ludhiana", "description": "Certified pilot included. 30+ km radius."},
    {"type": "P2P", "category": "livestock", "crop": "Murrah Buffalo — 10L/day", "grade": "", "qty": "1 animal", "price": "₹95,000", "seller_name": "Gurmeet Kaur", "village": "Karnal", "description": "3-year old Murrah, healthy, vaccinated."},
    {"type": "P2P", "category": "livestock", "crop": "Giriraja Chicks", "grade": "", "qty": "50 chicks", "price": "₹3,200", "seller_name": "Rajinder Pal", "village": "Patiala", "description": "Dual-purpose breed. Vaccinated."},
    {"type": "B2B", "category": "inputs", "crop": "Organic Neem Cake", "grade": "Certified", "qty": "1 ton", "price": "₹28,000", "seller_name": "KVK Ludhiana", "village": "Ludhiana", "description": "Cold-pressed neem cake fertilizer — 4% azadirachtin."},
    {"type": "B2B", "category": "inputs", "crop": "PUSA Bio-Decomposer", "grade": "", "qty": "4 capsules/acre", "price": "₹20/acre", "seller_name": "ICAR-IARI", "village": "Delhi", "description": "Free via PPCB portal for paddy-growing states."},
    {"type": "P2P", "category": "services", "crop": "Custom Spraying Service", "grade": "", "qty": "Per acre", "price": "₹350/acre", "seller_name": "Sukhdev Singh", "village": "Jalandhar", "description": "Drone spraying with chemicals included."},
    {"type": "P2P", "category": "services", "crop": "Soil Testing + Report", "grade": "", "qty": "Per sample", "price": "₹250", "seller_name": "AgriLab Moga", "village": "Moga", "description": "12-parameter NPK + micronutrient test, 3-day report."},
]


# ═══════════════════════════════════════════════════════════════
# Routes — Auth / Profile
# ═══════════════════════════════════════════════════════════════
@api.get("/")
async def root():
    return {"name": "Kissan AI API", "status": "ok", "time": now_iso()}

@api.post("/auth/send-otp")
async def send_otp(req: OTPRequest):
    # Demo mode — always succeeds. Real Twilio would send SMS here.
    if not re.match(r"^\d{10}$", req.phone):
        raise HTTPException(400, "Phone must be 10 digits")
    return {"success": True, "message": "OTP sent", "demo_otp": "123456"}

@api.post("/auth/verify-otp")
async def verify_otp(req: OTPVerify):
    if req.otp != "123456":
        raise HTTPException(401, "Invalid OTP")
    existing = await db.profiles.find_one({"phone": req.phone}, {"_id": 0})
    return {"success": True, "is_new_user": existing is None, "profile": existing}

@api.post("/profiles")
async def upsert_profile(p: ProfileIn):
    data = p.dict()
    data["id"] = data.get("id") or str(uuid.uuid4())
    data["updated_at"] = now_iso()
    existing = await db.profiles.find_one({"phone": p.phone}, {"_id": 0})
    if existing:
        data["id"] = existing["id"]
        data["created_at"] = existing.get("created_at", now_iso())
    else:
        data["created_at"] = now_iso()
    await db.profiles.update_one(
        {"phone": p.phone},
        {"$set": data},
        upsert=True,
    )
    return data

@api.get("/profiles/{user_id}")
async def get_profile(user_id: str):
    doc = await db.profiles.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Profile not found")
    return doc


# ═══════════════════════════════════════════════════════════════
# Smart tasks (Gemini)
# ═══════════════════════════════════════════════════════════════
@api.post("/smart-tasks")
async def smart_tasks(payload: SmartTasksIn):
    crops_str = ", ".join(payload.crops) if payload.crops else "wheat, paddy"
    prompt = (
        "You are an agricultural AI assistant for Indian farmers. "
        f"Farmer profile: crops=[{crops_str}], state={payload.state}, farmSize={payload.farm_size} acres. "
        f"Today's weather: temp={payload.temp}°C, humidity={payload.humidity}%, "
        f"wind={payload.wind_speed}km/h, rain probability={payload.rain_prob}%, soil temp={payload.soil_temp}°C. "
        "Generate exactly 5 smart, actionable farming tasks for today. "
        "Respond ONLY with a JSON array of objects with keys: icon (one emoji), text (max 70 chars), "
        "priority (one of: alert, warn, good, info). No markdown."
    )
    try:
        text = await call_gemini_text(prompt, want_json=True, max_tokens=500, temperature=0.5)
        data = extract_json(text)
        if isinstance(data, list) and len(data) > 0:
            return {"source": "gemini", "tasks": data[:5]}
    except Exception as e:
        logger.warning(f"Gemini smart-tasks failed: {e}")
    return {"source": "fallback", "tasks": FALLBACK_TASKS}


# ═══════════════════════════════════════════════════════════════
# Crop scan (Gemini Vision)
# ═══════════════════════════════════════════════════════════════
SCAN_PROMPT_TEMPLATE = (
    "You are an expert agricultural plant pathologist AI trained on Indian crops. "
    "Analyze this crop/plant image carefully and identify any diseases, pests, or nutrient deficiencies.\n\n"
    "IMPORTANT: Write ALL text fields (disease name note, organic, chemical, prevention, steps) in {lang_name}. "
    "Be DETAILED — at least 3 sentences per treatment section with dosage, frequency and local Indian product names.\n\n"
    "Respond ONLY with valid JSON (no markdown code blocks, no extra text):\n"
    "{{\n"
    '  "crop": "crop name in English",\n'
    '  "disease": "full disease name with scientific name in parentheses if applicable",\n'
    '  "confidence": 87,\n'
    '  "severity": "mild",\n'
    '  "organic": "detailed organic/biological treatment in {lang_name} with dosage",\n'
    '  "chemical": "detailed chemical treatment in {lang_name} with product names + dosage",\n'
    '  "prevention": "4-5 prevention tips in {lang_name}",\n'
    '  "steps": ["step 1 in {lang_name}", "step 2 in {lang_name}", "step 3 in {lang_name}", "step 4 in {lang_name}"],\n'
    '  "yield_impact": "expected yield loss % if untreated, in {lang_name}",\n'
    '  "is_healthy": false\n'
    "}}\n\n"
    "Rules:\n"
    "- severity must be exactly one of: mild, moderate, severe\n"
    "- confidence is integer 0-100\n"
    "- If plant looks healthy, set is_healthy=true and disease=\"Healthy Plant\"\n"
    "- All advice relevant to Indian farming conditions and products\n"
    "- steps array must have 4 concrete chronological actions"
)

# Demo nearby agri-input dealers — generated per village with Google Maps query
def nearby_products(village: str, disease: str, language: str = "pa") -> Dict[str, Any]:
    v = village or "Ludhiana"
    dealers = [
        {"name": "Kisan Agri Store", "type": "Seeds & Fertilizers", "distance_km": 1.2, "phone": "+919876543301", "rating": 4.6},
        {"name": "Punjab Farm Solutions", "type": "Pesticides & Biologicals", "distance_km": 2.8, "phone": "+919876543302", "rating": 4.4},
        {"name": "IFFCO Kisan Seva Kendra", "type": "Fertilizer / Input Store", "distance_km": 3.5, "phone": "+919876543303", "rating": 4.8},
        {"name": "Krishi Vigyan Kendra (KVK)", "type": "Advisory + Bio-inputs", "distance_km": 4.7, "phone": "+919876543304", "rating": 4.9},
        {"name": "Shakti Agrotech", "type": "Sprayers & Chemicals", "distance_km": 5.3, "phone": "+919876543305", "rating": 4.3},
    ]
    for d in dealers:
        d["village"] = v
        d["maps_query"] = f"https://www.google.com/maps/search/?api=1&query={d['name'].replace(' ', '+')}+{v.replace(' ', '+')}"
    search_url = f"https://www.google.com/maps/search/?api=1&query=agri+input+store+near+{v.replace(' ', '+')}"
    return {"dealers": dealers, "search_all_url": search_url}


@api.post("/scan")
async def crop_scan(payload: ScanIn):
    lang = payload.language or "pa"
    lang_name = {"en": "English", "hi": "Hindi", "pa": "Punjabi"}.get(lang, "Punjabi")
    prompt = SCAN_PROMPT_TEMPLATE.format(lang_name=lang_name)
    img = payload.image_base64
    if "," in img:
        img = img.split(",", 1)[1]
    try:
        text = await call_gemini_vision(prompt, img, payload.mime_type or "image/jpeg")
        result = extract_json(text)
        source = "gemini"
    except Exception as e:
        logger.warning(f"Gemini vision failed, using demo: {e}")
        result = random.choice(DEMO_SCANS).copy()
        # Enrich demo with steps & yield_impact in Punjabi/Hindi/English
        demo_steps = {
            "pa": ["ਪ੍ਰਭਾਵਿਤ ਪੱਤੇ ਪਛਾਣੋ ਅਤੇ ਹਟਾਓ।", "ਸਪਰੇਅ ਟੈਂਕ ਤਿਆਰ ਕਰੋ — ਸਹੀ ਖੁਰਾਕ।",
                   "ਸਵੇਰੇ ਜਾਂ ਸ਼ਾਮ ਨੂੰ ਸਪਰੇਅ ਕਰੋ, ਹਵਾ ਦੀ ਰਫ਼ਤਾਰ < 10 km/h।",
                   "7-15 ਦਿਨਾਂ ਬਾਅਦ ਨਤੀਜਾ ਚੈੱਕ ਕਰੋ ਅਤੇ ਲੋੜ ਪੈਣ ’ਤੇ ਦੁਹਰਾਓ।"],
            "hi": ["प्रभावित पत्तियों को पहचानें और हटाएँ।", "स्प्रे टैंक तैयार करें — सही खुराक।",
                   "सुबह या शाम को स्प्रे करें, हवा < 10 km/h।",
                   "7-15 दिन बाद परिणाम जाँचें और ज़रूरत पड़ने पर दोहराएँ।"],
            "en": ["Identify and remove affected leaves.", "Prepare spray tank with correct dosage.",
                   "Spray in early morning or evening when wind < 10 km/h.",
                   "Inspect after 7–15 days and repeat if needed."],
        }
        yield_impact = {
            "pa": "ਜੇ ਇਲਾਜ ਨਾ ਹੋਵੇ ਤਾਂ ਉਪਜ 15-30% ਤੱਕ ਘਟ ਸਕਦੀ ਹੈ।",
            "hi": "बिना इलाज के उपज में 15-30% तक की हानि हो सकती है।",
            "en": "Without treatment, yield loss could be 15-30%.",
        }
        result["steps"] = demo_steps.get(lang, demo_steps["pa"])
        result["yield_impact"] = yield_impact.get(lang, yield_impact["pa"])
        # Enrich demo with new detailed fields
        demo_symptoms = {
            "pa": "ਪੱਤਿਆਂ ਉੱਤੇ ਭੂਰੇ ਧੱਬੇ, ਪੀਲੀ ਹਾਸ਼ੀਆ, ਅਤੇ ਹਲਕੀ ਰੌਲੀ ਦੇਖੀ ਜਾਂਦੀ ਹੈ। ਨਵੀਂ ਪੱਤੀਆਂ ਵੀ ਪ੍ਰਭਾਵਿਤ ਹੋ ਰਹੀਆਂ ਹਨ।",
            "hi": "पत्तियों पर भूरे धब्बे, पीली किनारी और हल्की सड़न दिखती है। नई पत्तियाँ भी प्रभावित हो रही हैं।",
            "en": "Brown spots on leaves, yellow halo, and early rot. New leaves are also getting affected.",
        }
        demo_causes = {
            "pa": "ਜ਼ਿਆਦਾ ਨਮੀ (75%+), ਠੰਡੀਆਂ ਰਾਤਾਂ ਅਤੇ ਘੱਟ ਹਵਾਦਾਰੀ ਨਾਲ ਫ਼ੰਗਸ ਤੇਜ਼ੀ ਨਾਲ ਫੈਲਦੀ ਹੈ। ਨਾਈਟ੍ਰੋਜਨ ਦੀ ਘਾਟ ਵੀ ਕਾਰਨ ਹੋ ਸਕਦੀ ਹੈ।",
            "hi": "उच्च आर्द्रता (75%+), ठंडी रातें और कम हवा का संचार फंगस को बढ़ाते हैं। नाइट्रोजन की कमी भी कारण हो सकती है।",
            "en": "High humidity (75%+), cool nights and poor air flow accelerate fungus spread. Nitrogen deficiency can be a contributor.",
        }
        demo_econ = {
            "pa": "ਬਿਨਾਂ ਇਲਾਜ ਦੇ ਨੁਕਸਾਨ ਲਗਭਗ ₹8,000-₹14,000 ਪ੍ਰਤੀ ਏਕੜ ਹੋ ਸਕਦਾ ਹੈ।",
            "hi": "बिना इलाज के नुक़सान ₹8,000-₹14,000 प्रति एकड़ हो सकता है।",
            "en": "Untreated loss can be ₹8,000-₹14,000 per acre.",
        }
        demo_products = ["Tata Rallis Blitox-50 (Copper Oxychloride)", "Bayer Nativo 75 WG", "Dhanuka M-45 (Mancozeb 75% WP)"]
        result.setdefault("symptoms", demo_symptoms.get(lang, demo_symptoms["pa"]))
        result.setdefault("causes", demo_causes.get(lang, demo_causes["pa"]))
        result.setdefault("economic_impact", demo_econ.get(lang, demo_econ["pa"]))
        result.setdefault("product_alternatives", demo_products)
        source = "fallback"

    record = {
        "id": str(uuid.uuid4()),
        "user_id": payload.user_id,
        "crop": result.get("crop", "Unknown"),
        "disease": result.get("disease", "Unknown"),
        "confidence": int(result.get("confidence", 80)),
        "severity": result.get("severity", "mild"),
        "symptoms": result.get("symptoms", ""),
        "causes": result.get("causes", ""),
        "organic": result.get("organic", ""),
        "chemical": result.get("chemical", ""),
        "product_alternatives": result.get("product_alternatives", []),
        "prevention": result.get("prevention", ""),
        "steps": result.get("steps", []),
        "yield_impact": result.get("yield_impact", ""),
        "economic_impact": result.get("economic_impact", ""),
        "is_healthy": bool(result.get("is_healthy", False)),
        "language": lang,
        "created_at": now_iso(),
        "source": source,
    }
    await db.crop_scans.insert_one(record.copy())
    # Attach nearby products (stored separately — not in DB to avoid bloat)
    record["nearby"] = nearby_products(payload.village, record["disease"], lang)
    return clean(record)

@api.get("/scans/{user_id}")
async def list_scans(user_id: str, limit: int = 20):
    cur = db.crop_scans.find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).limit(limit)
    return await cur.to_list(limit)


# ═══════════════════════════════════════════════════════════════
# Voice assistant (Gemini text)
# ═══════════════════════════════════════════════════════════════
@api.post("/voice")
async def voice_assistant(q: VoiceQuery):
    lang_name = {"en": "English", "hi": "Hindi", "pa": "Punjabi"}.get(q.language or "en", "English")
    crops_str = ", ".join(q.crops) if q.crops else "wheat, paddy"
    sys = (
        f"You are Kissan Sathi, an expert agricultural AI assistant for Indian farmers. "
        f"The farmer's profile: role={q.role}, crops={crops_str}, location={q.state}, farm size={q.farm_size} acres. "
        f"Current weather: temperature={q.temp}°C, humidity={q.humidity}%. "
        f"Answer in {lang_name} language. Keep answers short (2-4 sentences), practical, and relevant to Indian farming. "
        f"If asked about prices, mention that they can check the Mandi page. "
        f"If asked about diseases, suggest they scan with the Crop Doctor."
    )
    prompt = f"System: {sys}\nUser: {q.text}\nAssistant:"
    try:
        answer = await call_gemini_text(prompt, want_json=False, max_tokens=350, temperature=0.7)
        return {"source": "gemini", "answer": answer.strip()}
    except Exception as e:
        logger.warning(f"Gemini voice failed: {e}")
        fallback = {
            "en": "I couldn't reach the AI service right now. Please try again in a moment, or check the Mandi page for prices and the Crop Doctor for disease diagnosis.",
            "hi": "अभी एआई सेवा उपलब्ध नहीं है। कृपया थोड़ी देर बाद पुनः प्रयास करें। कीमतों के लिए मंडी पेज और बीमारी की पहचान के लिए क्रॉप डॉक्टर देखें।",
            "pa": "ਹੁਣੇ AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ।",
        }
        return {"source": "fallback", "answer": fallback.get(q.language or "en", fallback["en"])}


# ═══════════════════════════════════════════════════════════════
# Mandi prices (data.gov.in + fallback seed)
# ═══════════════════════════════════════════════════════════════
def make_trend(modal: int) -> List[int]:
    pts = []
    v = modal * 0.98
    for _ in range(7):
        v = v * (1 + random.uniform(-0.02, 0.025))
        pts.append(int(v))
    pts[-1] = modal
    return pts

def demo_prices(crop_id: str) -> List[Dict[str, Any]]:
    base = BASE_PRICES.get(crop_id, 2500)
    records = []
    today = datetime.now().strftime("%d/%m/%Y")
    for market, state in DEMO_MARKETS:
        variance = random.uniform(-0.075, 0.075)
        modal = int(base * (1 + variance))
        minp = int(modal * 0.96)
        maxp = int(modal * 1.04)
        records.append({
            "state": state, "district": market, "market": market,
            "commodity": COMMODITY_MAP.get(crop_id, crop_id.title()),
            "variety": "Other", "grade": "FAQ", "arrival_date": today,
            "min_price": minp, "modal_price": modal, "max_price": maxp,
            "trend": make_trend(modal),
            "change_pct": round(variance * 100, 1),
        })
    records.sort(key=lambda r: r["modal_price"], reverse=True)
    return records

@api.get("/mandi/{crop_id}")
async def mandi_prices(crop_id: str, state: Optional[str] = None):
    crop_id = crop_id.lower()
    commodity = COMMODITY_MAP.get(crop_id)
    if not commodity:
        raise HTTPException(400, f"Unknown crop: {crop_id}")

    if MANDI_API_KEY:
        try:
            params = {
                "api-key": MANDI_API_KEY, "format": "json", "limit": 50,
                "filters[commodity]": commodity,
            }
            if state:
                params["filters[state]"] = state
            async with httpx.AsyncClient(timeout=15.0) as hc:
                r = await hc.get(MANDI_URL, params=params)
                if r.status_code == 200:
                    data = r.json()
                    raw = data.get("records", [])
                    if raw:
                        seen = set()
                        rows = []
                        for rec in raw:
                            key = f"{rec.get('state')}|{rec.get('market')}"
                            if key in seen:
                                continue
                            seen.add(key)
                            try:
                                modal = int(rec.get("modal_price", 0))
                                minp = int(rec.get("min_price", 0))
                                maxp = int(rec.get("max_price", 0))
                            except (ValueError, TypeError):
                                continue
                            if modal <= 0:
                                continue
                            rows.append({
                                "state": rec.get("state", ""),
                                "district": rec.get("district", ""),
                                "market": rec.get("market", ""),
                                "commodity": rec.get("commodity", commodity),
                                "variety": rec.get("variety", ""),
                                "grade": rec.get("grade", ""),
                                "arrival_date": rec.get("arrival_date", ""),
                                "min_price": minp, "modal_price": modal, "max_price": maxp,
                                "trend": make_trend(modal),
                                "change_pct": round(random.uniform(-3, 3), 1),
                            })
                        rows.sort(key=lambda r: r["modal_price"], reverse=True)
                        if rows:
                            return {"source": "live", "commodity": commodity, "crop_id": crop_id, "records": rows[:30]}
        except Exception as e:
            logger.warning(f"Mandi API failed for {crop_id}: {e}")

    return {"source": "demo", "commodity": commodity, "crop_id": crop_id, "records": demo_prices(crop_id)}


# ═══════════════════════════════════════════════════════════════
# Drone bookings + pilots
# ═══════════════════════════════════════════════════════════════
@api.get("/pilots")
async def get_pilots():
    db_pilots = await db.profiles.find({"role": "pilot"}, {"_id": 0}).to_list(50)
    result = [{
        "id": p.get("id"), "name": p.get("name"),
        "area": p.get("village", ""),
        "radius_km": p.get("service_radius_km", 30),
        "drone_model": p.get("drone_model", "Unknown"),
        "price_per_acre": p.get("price_per_acre", 400),
        "rating": p.get("rating", 4.5),
        "jobs_completed": p.get("jobs_completed", 0),
        "accept_rate": 90,
        "online": True,
    } for p in db_pilots]
    # Always append seed pilots so list is healthy
    result.extend(SEED_PILOTS)
    # De-dup by name
    seen = set()
    out = []
    for p in result:
        if p["name"] in seen:
            continue
        seen.add(p["name"])
        out.append(p)
    return out

@api.post("/bookings")
async def create_booking(b: BookingIn):
    rec = b.dict()
    rec["id"] = str(uuid.uuid4())
    rec["status"] = "pending"
    rec["created_at"] = now_iso()
    await db.drone_bookings.insert_one(rec.copy())
    return clean(rec)

@api.get("/bookings/{user_id}")
async def user_bookings(user_id: str):
    cur = db.drone_bookings.find({"farmer_id": user_id}, {"_id": 0}).sort("created_at", -1).limit(50)
    return await cur.to_list(50)


# ═══════════════════════════════════════════════════════════════
# Schemes
# ═══════════════════════════════════════════════════════════════
@api.get("/schemes")
async def schemes(state: Optional[str] = None, land: Optional[float] = None,
                  crops: Optional[str] = None, category: Optional[str] = None,
                  level: Optional[str] = None, district: Optional[str] = None):
    user_crops = set((crops or "").split(",")) if crops else set()
    out = []
    for s in SEED_SCHEMES:
        if level and level != "all" and s.get("level", "central") != level:
            continue
        if state and "all" not in s["states"] and state not in s["states"]:
            continue
        if district and s.get("districts") and "all" not in s["districts"] and district not in s["districts"]:
            continue
        if land is not None and land > s["max_land_acres"]:
            continue
        if user_crops and "all" not in s["crops"]:
            if not (user_crops & set(s["crops"])):
                continue
        if category and category != "all" and s["category"] != category:
            continue
        out.append(s)
    out.sort(key=lambda x: x["benefit_value"], reverse=True)
    return out


# ═══════════════════════════════════════════════════════════════
# Best Crops by Region (state + district)
# ═══════════════════════════════════════════════════════════════
BEST_CROPS_DATA: Dict[str, Dict[str, List[Dict[str, Any]]]] = {
    "Punjab": {
        "_default": [
            {"crop": "Wheat (HD-3086)", "emoji": "🌾", "score": 95, "season": "Rabi (Nov-Apr)", "msp": "₹2,275/qtl", "yield": "22-24 qtl/acre", "why": "Ideal 18-22°C winters + loamy soil. Strong PAU variety with rust resistance."},
            {"crop": "Basmati Paddy 1121", "emoji": "🌾", "score": 90, "season": "Kharif (Jun-Oct)", "msp": "₹4,200/qtl", "yield": "20 qtl/acre", "why": "Premium long-grain, high export demand. Lower water use vs PUSA."},
            {"crop": "Maize (PMH-1)", "emoji": "🌽", "score": 85, "season": "Kharif/Rabi", "msp": "₹2,225/qtl", "yield": "25 qtl/acre", "why": "Crop diversification bonus ₹17,500/ha. Uses 70% less water than paddy."},
            {"crop": "Cotton (Bt)", "emoji": "🧵", "score": 78, "season": "Kharif", "msp": "₹7,521/qtl", "yield": "10 qtl/acre", "why": "Good for Malwa belt. Bollworm-resistant Bt hybrids."},
            {"crop": "Potato", "emoji": "🥔", "score": 80, "season": "Rabi", "msp": "Market", "yield": "100 qtl/acre", "why": "Cold storage available at Jalandhar, Doraha."},
        ],
        "Ludhiana": [
            {"crop": "Basmati 1121 + Wheat Rotation", "emoji": "🌾", "score": 96, "season": "Rabi+Kharif", "msp": "₹4,200 + ₹2,275", "yield": "20+22 qtl/acre", "why": "Perfect Ludhiana loam + KVK advisory + PAU support make this rotation ₹1.5L/acre profitable."},
            {"crop": "Potato (Kufri Pukhraj)", "emoji": "🥔", "score": 88, "season": "Rabi", "msp": "Market", "yield": "120 qtl/acre", "why": "Ludhiana cold storage capacity 4 lakh tonnes. Huge processing demand."},
            {"crop": "Mushroom (Button)", "emoji": "🍄", "score": 85, "season": "Year-round", "msp": "Market", "yield": "8-10 kg/sqm", "why": "Ludhiana ICAR-DMR support. Space-efficient, ₹35K profit in 90 days from 200 sqft."},
            {"crop": "Maize (PMH-1)", "emoji": "🌽", "score": 82, "season": "Kharif", "msp": "₹2,225/qtl", "yield": "25 qtl/acre", "why": "Diversification bonus + sweet corn market nearby."},
        ],
        "Moga": [
            {"crop": "Basmati Paddy 1121", "emoji": "🌾", "score": 94, "season": "Kharif", "msp": "₹4,200/qtl", "yield": "22 qtl/acre", "why": "Moga's fine alluvial + irrigation channels produce export-grade basmati."},
            {"crop": "Wheat (PBW-725)", "emoji": "🌾", "score": 92, "season": "Rabi", "msp": "₹2,275/qtl", "yield": "23 qtl/acre", "why": "Moga climate perfect for late-sown PBW-725 — rust resistant."},
            {"crop": "Guava (Allahabad Safeda)", "emoji": "🍈", "score": 80, "season": "Year-round", "msp": "Market", "yield": "100 qtl/acre/yr", "why": "Moga Horticulture Mission gives ₹50,000/acre setup subsidy."},
        ],
        "Bathinda": [
            {"crop": "Cotton (Bt hybrids)", "emoji": "🧵", "score": 91, "season": "Kharif", "msp": "₹7,521/qtl", "yield": "11 qtl/acre", "why": "Malwa belt + cotton gins + low humidity minimise pink bollworm."},
            {"crop": "Kinnow Mandarin", "emoji": "🍊", "score": 88, "season": "Perennial", "msp": "Market", "yield": "150 qtl/acre/yr", "why": "Bathinda-Abohar belt is India's kinnow capital. Packhouses ready."},
            {"crop": "Mustard", "emoji": "🌼", "score": 82, "season": "Rabi", "msp": "₹5,650/qtl", "yield": "8 qtl/acre", "why": "Low rainfall + cool winters + oilseed mills nearby."},
        ],
    },
    "Haryana": {
        "_default": [
            {"crop": "Wheat (HD-2967)", "emoji": "🌾", "score": 94, "season": "Rabi", "msp": "₹2,275/qtl", "yield": "22 qtl/acre", "why": "Haryana's fertile IGP soil + mechanised farming produces top yields."},
            {"crop": "Bajra (HHB-67 Improved)", "emoji": "🌾", "score": 86, "season": "Kharif", "msp": "₹2,500/qtl", "yield": "14 qtl/acre", "why": "Hisar PAU-hybrid, drought-tolerant, covers 60% less water."},
            {"crop": "Mustard (RH-725)", "emoji": "🌼", "score": 88, "season": "Rabi", "msp": "₹5,650/qtl", "yield": "9 qtl/acre", "why": "Loamy + cool winters + MSP procurement + HAU variety."},
        ],
        "Karnal": [
            {"crop": "Basmati Paddy (CSR-30)", "emoji": "🌾", "score": 95, "season": "Kharif", "msp": "₹4,200/qtl", "yield": "24 qtl/acre", "why": "Karnal's alluvial + IARI-Regional Station plus export house access."},
            {"crop": "Mushroom", "emoji": "🍄", "score": 92, "season": "Year-round", "msp": "Market", "yield": "10 kg/sqm", "why": "Karnal Directorate of Mushroom Research (ICAR-DMR) gives 40% subsidy + training."},
            {"crop": "Wheat (HD-3086)", "emoji": "🌾", "score": 90, "season": "Rabi", "msp": "₹2,275/qtl", "yield": "23 qtl/acre", "why": "HD-3086 rust-resistant, ideal for Karnal agro-climate."},
        ],
    },
    "Maharashtra": {
        "_default": [
            {"crop": "Sugarcane (Co-86032)", "emoji": "🎋", "score": 92, "season": "Perennial", "msp": "₹340/qtl (FRP)", "yield": "400 qtl/acre", "why": "Sugar belt + cooperative mills give reliable offtake."},
            {"crop": "Soybean (JS-335)", "emoji": "🫘", "score": 88, "season": "Kharif", "msp": "₹4,600/qtl", "yield": "8 qtl/acre", "why": "Vidarbha/Marathwada black cotton soil + processing units at Nagpur."},
            {"crop": "Cotton (Bt)", "emoji": "🧵", "score": 85, "season": "Kharif", "msp": "₹7,521/qtl", "yield": "10 qtl/acre", "why": "Yavatmal-Akola belt has ginning mills."},
            {"crop": "Grapes", "emoji": "🍇", "score": 82, "season": "Perennial", "msp": "Market", "yield": "250 qtl/acre", "why": "Nashik-Sangli belt — export-grade Thompson Seedless."},
        ],
    },
    "Karnataka": {
        "_default": [
            {"crop": "Ragi (Finger Millet)", "emoji": "🌾", "score": 92, "season": "Kharif", "msp": "₹4,290/qtl", "yield": "8 qtl/acre", "why": "Drought-tolerant staple + Karnataka MSP + growing health-food market."},
            {"crop": "Coffee (Arabica/Robusta)", "emoji": "☕", "score": 90, "season": "Perennial", "msp": "Market", "yield": "4 qtl/acre", "why": "Chikmagalur-Coorg belt — ideal altitude + rainfall + export market."},
            {"crop": "Pomegranate", "emoji": "🍎", "score": 85, "season": "Perennial", "msp": "Market", "yield": "80 qtl/acre/yr", "why": "Bagalkot-Bijapur dry belt. Tolerates saline water."},
        ],
    },
    "Uttar Pradesh": {
        "_default": [
            {"crop": "Sugarcane (Co-0238)", "emoji": "🎋", "score": 94, "season": "Perennial", "msp": "₹340/qtl (SAP ₹370)", "yield": "420 qtl/acre", "why": "UP produces 50% of India's sugar. Mill SAP is higher than FRP."},
            {"crop": "Wheat (HD-3086)", "emoji": "🌾", "score": 90, "season": "Rabi", "msp": "₹2,275/qtl", "yield": "20 qtl/acre", "why": "West UP alluvial plains + Rabi irrigation."},
            {"crop": "Potato", "emoji": "🥔", "score": 88, "season": "Rabi", "msp": "Market", "yield": "110 qtl/acre", "why": "Agra-Farrukhabad belt — India's cold-storage capital."},
            {"crop": "Mango (Dussehri)", "emoji": "🥭", "score": 85, "season": "Perennial", "msp": "Market", "yield": "60 qtl/acre/yr", "why": "Lucknow-Malihabad belt is India's mango heritage zone."},
        ],
    },
}

STATE_DISTRICTS: Dict[str, List[str]] = {
    "Punjab": ["Ludhiana", "Moga", "Patiala", "Amritsar", "Bathinda", "Jalandhar", "Hoshiarpur", "Ferozepur"],
    "Haryana": ["Karnal", "Kurukshetra", "Hisar", "Panipat", "Ambala", "Faridabad", "Rohtak"],
    "Maharashtra": ["Pune", "Nagpur", "Nashik", "Aurangabad", "Kolhapur", "Sangli", "Solapur"],
    "Karnataka": ["Bangalore Rural", "Mysuru", "Tumkur", "Hassan", "Chikmagalur", "Bagalkot", "Bijapur"],
    "Uttar Pradesh": ["Lucknow", "Agra", "Varanasi", "Meerut", "Kanpur", "Farrukhabad"],
    "Gujarat": ["Ahmedabad", "Rajkot", "Surat", "Vadodara", "Junagadh"],
    "Madhya Pradesh": ["Indore", "Bhopal", "Jabalpur", "Ujjain", "Gwalior"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Bikaner", "Sri Ganganagar"],
    "Bihar": ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga"],
    "West Bengal": ["Kolkata", "Howrah", "Bardhaman", "Nadia", "Murshidabad"],
}


@api.get("/regions/states")
async def get_states():
    return list(STATE_DISTRICTS.keys())


@api.get("/regions/districts/{state}")
async def get_districts(state: str):
    return STATE_DISTRICTS.get(state, [])


@api.get("/best-crops")
async def best_crops(state: str, district: Optional[str] = None, language: str = "pa"):
    """Return top 4-5 recommended crops for a state+district with reasoning."""
    data = BEST_CROPS_DATA.get(state, {})
    if not data:
        # Fallback generic list for unsupported states
        return {
            "state": state, "district": district or "", "source": "generic",
            "crops": [
                {"crop": "Wheat", "emoji": "🌾", "score": 80, "season": "Rabi", "msp": "₹2,275/qtl", "yield": "18-22 qtl/acre", "why": "National staple with MSP + procurement."},
                {"crop": "Paddy", "emoji": "🌾", "score": 78, "season": "Kharif", "msp": "₹2,300/qtl", "yield": "18-20 qtl/acre", "why": "Widely grown where water is available."},
                {"crop": "Pulses (Tur/Moong)", "emoji": "🫘", "score": 75, "season": "Kharif", "msp": "₹7,000+/qtl", "yield": "5-6 qtl/acre", "why": "Rising demand + soil-nitrogen fixer."},
                {"crop": "Mustard", "emoji": "🌼", "score": 72, "season": "Rabi", "msp": "₹5,650/qtl", "yield": "7-9 qtl/acre", "why": "Oilseed MSP + low water needs."},
            ],
        }
    # Pick district-specific crops if available, else default
    crops = data.get(district, []) if district else []
    if not crops:
        crops = data.get("_default", [])
    return {
        "state": state,
        "district": district or "",
        "source": "curated",
        "crops": crops,
    }


# ═══════════════════════════════════════════════════════════════
# Community posts
# ═══════════════════════════════════════════════════════════════
async def seed_if_empty(collection_name: str, docs: List[Dict[str, Any]]):
    col = db[collection_name]
    count = await col.count_documents({})
    if count == 0 and docs:
        for d in docs:
            d2 = d.copy()
            d2["id"] = str(uuid.uuid4())
            d2["created_at"] = now_iso()
            await col.insert_one(d2)

@api.get("/posts")
async def list_posts():
    await seed_if_empty("community_posts", SEED_POSTS)
    cur = db.community_posts.find({}, {"_id": 0}).sort("created_at", -1).limit(50)
    return await cur.to_list(50)

@api.post("/posts")
async def create_post(p: PostIn):
    rec = p.dict()
    rec["id"] = str(uuid.uuid4())
    rec["likes"] = 0
    rec["comments"] = 0
    rec["created_at"] = now_iso()
    await db.community_posts.insert_one(rec.copy())
    return clean(rec)

@api.post("/posts/{post_id}/like")
async def like_post(post_id: str):
    result = await db.community_posts.find_one_and_update(
        {"id": post_id}, {"$inc": {"likes": 1}}, return_document=True
    )
    if not result:
        raise HTTPException(404, "Post not found")
    return clean(result)


# ═══════════════════════════════════════════════════════════════
# Marketplace listings
# ═══════════════════════════════════════════════════════════════
@api.get("/listings")
async def list_listings():
    await seed_if_empty("marketplace_listings", [
        {**d, "seller_id": "seed", "active": True} for d in SEED_LISTINGS
    ])
    cur = db.marketplace_listings.find({"active": True}, {"_id": 0}).sort("created_at", -1).limit(100)
    return await cur.to_list(100)

@api.post("/listings")
async def create_listing(listing: ListingIn):
    rec = listing.dict()
    rec["id"] = str(uuid.uuid4())
    rec["active"] = True
    rec["created_at"] = now_iso()
    await db.marketplace_listings.insert_one(rec.copy())
    return clean(rec)

@api.delete("/listings/{listing_id}")
async def delete_listing(listing_id: str):
    await db.marketplace_listings.update_one({"id": listing_id}, {"$set": {"active": False}})
    return {"success": True}


# ═══════════════════════════════════════════════════════════════
# Voice command — intent routing via Gemini
# ═══════════════════════════════════════════════════════════════
VALID_ROUTES = {
    "home": "/(tabs)/home", "market": "/(tabs)/market", "scan": "/(tabs)/scan",
    "community": "/(tabs)/community", "profile": "/(tabs)/profile",
    "drone": "/drone-booking", "schemes": "/schemes",
    "learning": "/learning", "explore": "/explore", "chat": "/chat",
    "voice": "/voice",
}

@api.post("/voice-command")
async def voice_command(q: VoiceCommandIn):
    lang = q.language or "pa"
    lang_name = {"en": "English", "hi": "Hindi", "pa": "Punjabi"}.get(lang, "Punjabi")
    prompt = (
        "You are Kissan Sathi intent router. Classify the user's command into one of:\n"
        f"Available routes: {', '.join(VALID_ROUTES.keys())}.\n"
        "If the user wants to OPEN a feature/screen, return action='navigate' and route=one of the above.\n"
        "If the user asks a farming question, return action='answer' with a short helpful answer "
        f"({lang_name}, 2-4 sentences).\n"
        "Respond ONLY with valid JSON: {\"action\": \"navigate|answer\", \"route\": \"<key>\", \"answer\": \"...\"}\n\n"
        f"Farmer profile: role={q.role}, crops={', '.join(q.crops or [])}, state={q.state}.\n"
        f"User said: \"{q.text}\""
    )
    try:
        text = await call_gemini_text(prompt, want_json=True, max_tokens=400, temperature=0.3)
        data = extract_json(text)
        action = data.get("action", "answer")
        route = data.get("route", "")
        if action == "navigate" and route in VALID_ROUTES:
            return {"source": "gemini", "action": "navigate", "route": VALID_ROUTES[route], "answer": data.get("answer", "")}
        return {"source": "gemini", "action": "answer", "route": "", "answer": data.get("answer", text)}
    except Exception as e:
        logger.warning(f"Voice command failed: {e}")
        # Simple keyword fallback
        t = q.text.lower()
        mapping = [
            (["market", "mandi", "price", "ਮੰਡੀ", "मंडी", "भाव", "ਭਾਅ"], "market"),
            (["scan", "disease", "crop doctor", "ਸਕੈਨ", "स्कैन", "बीमारी", "ਬਿਮਾਰੀ"], "scan"),
            (["drone", "ਡਰੋਨ", "ड्रोन"], "drone"),
            (["scheme", "yojana", "subsidy", "ਯੋਜਨਾ", "योजना", "सब्सिडी"], "schemes"),
            (["learn", "course", "tutorial", "ਸਿੱਖ", "सिख", "कोर्स"], "learning"),
            (["explore", "international", "foreign", "ਖੋਜ", "खोज"], "explore"),
            (["chat", "message", "ਸੁਨੇਹਾ", "ਚੈਟ", "संदेश", "चैट"], "chat"),
            (["community", "post", "ਸਮੁਦਾਏ", "समुदाय"], "community"),
            (["profile", "setting", "ਪ੍ਰੋਫ਼ਾਈਲ", "प्रोफ़ाइल"], "profile"),
        ]
        for words, route_key in mapping:
            if any(w in t for w in words):
                return {"source": "fallback", "action": "navigate", "route": VALID_ROUTES[route_key], "answer": ""}
        fallback_ans = {
            "pa": "ਮੈਨੂੰ ਸਮਝ ਨਹੀਂ ਆਇਆ। ਤੁਸੀਂ ਕਹਿ ਸਕਦੇ ਹੋ: 'ਮੰਡੀ ਖੋਲ੍ਹੋ', 'ਫ਼ਸਲ ਸਕੈਨ ਕਰੋ', 'ਸਿੱਖੋ', 'ਖੋਜ ਕਰੋ'",
            "hi": "समझ नहीं आया। आप कह सकते हैं: 'मंडी खोलें', 'फ़सल स्कैन', 'सिखाओ', 'खोजें'",
            "en": "I didn't catch that. Try: 'open market', 'scan crop', 'learning', 'explore'",
        }
        return {"source": "fallback", "action": "answer", "route": "", "answer": fallback_ans.get(lang, fallback_ans["pa"])}


# ═══════════════════════════════════════════════════════════════
# Learning Hub
# ═══════════════════════════════════════════════════════════════
LEARNING_TOPICS = [
    {"id": "organic-paddy", "title": "Organic Paddy Farming", "icon": "🌾", "lessons": 6, "level": "Beginner"},
    {"id": "drip-irrigation", "title": "Drip Irrigation Setup", "icon": "💧", "lessons": 5, "level": "Intermediate"},
    {"id": "wheat-yield", "title": "Maximize Wheat Yield", "icon": "🌿", "lessons": 7, "level": "Intermediate"},
    {"id": "cotton-pest", "title": "Cotton IPM & Pests", "icon": "🐛", "lessons": 8, "level": "Advanced"},
    {"id": "soil-health", "title": "Soil Health Card", "icon": "🧪", "lessons": 4, "level": "Beginner"},
    {"id": "drone-spray", "title": "Drone Spraying Basics", "icon": "🚁", "lessons": 5, "level": "Intermediate"},
    {"id": "dairy", "title": "Dairy Farming 101", "icon": "🐄", "lessons": 6, "level": "Beginner"},
    {"id": "mushroom", "title": "Mushroom Farming", "icon": "🍄", "lessons": 5, "level": "Beginner"},
    {"id": "beekeeping", "title": "Beekeeping for Income", "icon": "🐝", "lessons": 6, "level": "Intermediate"},
    {"id": "post-harvest", "title": "Post-Harvest Handling", "icon": "📦", "lessons": 4, "level": "Beginner"},
    {"id": "seed-treatment", "title": "Seed Treatment & Storage", "icon": "🌱", "lessons": 4, "level": "Beginner"},
    {"id": "finance", "title": "Farm Finance & KCC Loans", "icon": "💰", "lessons": 5, "level": "Beginner"},
]

@api.get("/learning/courses")
async def learning_courses():
    return LEARNING_TOPICS

@api.post("/learning/course-content")
async def learning_content(p: LearningContentIn):
    lang = p.language or "pa"
    lang_name = {"en": "English", "hi": "Hindi", "pa": "Punjabi"}.get(lang, "Punjabi")
    prompt = (
        f"You are an expert agricultural educator teaching Indian farmers.\n"
        f"Create a comprehensive mini-course on \"{p.title}\" in {lang_name} language.\n"
        "Respond ONLY with valid JSON:\n"
        "{\n"
        '  "title": "course title in the target language",\n'
        '  "summary": "2-3 sentence overview in the target language",\n'
        '  "lessons": [\n'
        '    {"title": "lesson 1 title", "content": "detailed 4-6 sentence lesson body with specific tips, steps, products and dosages"},\n'
        '    {"title": "lesson 2 title", "content": "..."},\n'
        '    ... exactly 6 lessons\n'
        "  ],\n"
        '  "key_tips": ["tip 1", "tip 2", "tip 3", "tip 4"]\n'
        "}\n\n"
        f"Keep everything practical for Indian farming, available products, Indian units (acre, quintal, ₹).\n"
        f"Target farmer state: {p.state}. Farmer crops: {', '.join(p.crops or []) or 'mixed'}."
    )
    try:
        text = await call_gemini_text(prompt, want_json=True, max_tokens=1800, temperature=0.5)
        return {"source": "gemini", **extract_json(text)}
    except Exception as e:
        logger.warning(f"learning content failed: {e}")
        # Language-specific fallback
        packs = {
            "pa": {
                "title": p.title, "summary": "ਇਸ ਕੋਰਸ ਵਿੱਚ ਤੁਸੀਂ ਆਧੁਨਿਕ ਖੇਤੀ ਦੇ ਬੁਨਿਆਦੀ ਸਿਧਾਂਤ ਸਿੱਖੋਗੇ ਜੋ ਭਾਰਤੀ ਕਿਸਾਨਾਂ ਲਈ ਢੁਕਵੇਂ ਹਨ।",
                "lessons": [
                    {"title": "ਪਰਿਚੈ ਅਤੇ ਮਹੱਤਵ", "content": "ਇਸ ਲੈਸਨ ਵਿੱਚ ਤੁਸੀਂ ਵਿਸ਼ੇ ਦੀ ਬੁਨਿਆਦ ਅਤੇ ਇਸ ਦੇ ਲਾਭ ਸਿੱਖੋਗੇ। ਭਾਰਤੀ ਹਾਲਾਤਾਂ ਵਿੱਚ ਇਹ ਵਿਧੀ ਕਿਵੇਂ ਸਹਾਈ ਹੁੰਦੀ ਹੈ।"},
                    {"title": "ਤਿਆਰੀ", "content": "ਖੇਤ ਦੀ ਤਿਆਰੀ, ਮਿੱਟੀ ਦੀ ਜਾਂਚ ਅਤੇ ਜ਼ਰੂਰੀ ਸਾਮਾਨ ਦੀ ਸੂਚੀ। ਬਜਟ ਅਤੇ ਸਹੂਲਤ ਅਨੁਸਾਰ ਸ਼ੁਰੂਆਤ।"},
                    {"title": "ਅਭਿਆਸ", "content": "ਕਦਮ-ਬਾਈ-ਕਦਮ ਅਮਲ, ਸਹੀ ਖੁਰਾਕ ਅਤੇ ਸਮਾਂ। ਆਮ ਗ਼ਲਤੀਆਂ ਤੋਂ ਬਚਣਾ।"},
                    {"title": "ਨਿਗਰਾਨੀ", "content": "ਨਤੀਜੇ ਚੈੱਕ ਕਰਨਾ, ਜ਼ਰੂਰਤ ਅਨੁਸਾਰ ਬਦਲਾਅ। ਰੋਜ਼ਾਨਾ ਨਿਗਰਾਨੀ ਦੇ ਨੁਕਤੇ।"},
                    {"title": "ਸਮੱਸਿਆ ਹੱਲ", "content": "ਆਮ ਸਮੱਸਿਆਵਾਂ ਅਤੇ ਉਹਨਾਂ ਦੇ ਹੱਲ। ਮਾਹਰਾਂ ਨਾਲ ਸੰਪਰਕ ਕਦੋਂ ਕਰੋ।"},
                    {"title": "ਉੱਨਤ ਟਿਪਸ", "content": "ਉਪਜ ਵਧਾਉਣ ਅਤੇ ਲਾਗਤ ਘਟਾਉਣ ਦੇ ਅਡਵਾਂਸਡ ਤਰੀਕੇ। ਪ੍ਰਯੋਗ ਕਰੋ ਅਤੇ ਨਤੀਜੇ ਸਾਂਝੇ ਕਰੋ।"},
                ],
                "key_tips": ["ਰੋਜ਼ਾਨਾ ਖੇਤ ਦਾ ਦੌਰਾ", "ਮਿੱਟੀ ਦੀ ਜਾਂਚ ਹਰ 6 ਮਹੀਨੇ", "ਪ੍ਰਮਾਣਿਤ ਬੀਜ ਹੀ ਵਰਤੋ", "ਰਿਕਾਰਡ ਰੱਖੋ"],
            },
            "hi": {
                "title": p.title, "summary": "इस कोर्स में आप आधुनिक कृषि के मूल सिद्धांत सीखेंगे जो भारतीय किसानों के लिए उपयुक्त हैं।",
                "lessons": [
                    {"title": "परिचय और महत्व", "content": "इस पाठ में आप विषय की मूल बातें और इसके लाभ सीखेंगे।"},
                    {"title": "तैयारी", "content": "खेत की तैयारी, मिट्टी परीक्षण और आवश्यक सामग्री की सूची।"},
                    {"title": "अभ्यास", "content": "चरण-दर-चरण प्रक्रिया, सही मात्रा और समय।"},
                    {"title": "निगरानी", "content": "परिणाम जाँचना, आवश्यकतानुसार बदलाव।"},
                    {"title": "समस्या-समाधान", "content": "सामान्य समस्याएँ और उनके समाधान।"},
                    {"title": "उन्नत टिप्स", "content": "उपज बढ़ाने और लागत घटाने के उन्नत तरीके।"},
                ],
                "key_tips": ["रोज़ खेत का निरीक्षण", "हर 6 महीने मिट्टी जाँच", "प्रमाणित बीज ही उपयोग करें", "रिकॉर्ड रखें"],
            },
            "en": {
                "title": p.title, "summary": "In this course you'll learn fundamentals of modern farming tailored for Indian conditions.",
                "lessons": [
                    {"title": "Intro & importance", "content": "You'll learn the basics of the topic and its practical benefits for Indian farming."},
                    {"title": "Preparation", "content": "Field preparation, soil testing and required inputs list."},
                    {"title": "Practice", "content": "Step-by-step implementation, correct dosage and timing."},
                    {"title": "Monitoring", "content": "Checking results and adapting as needed."},
                    {"title": "Troubleshooting", "content": "Common issues and their fixes; when to contact experts."},
                    {"title": "Advanced tips", "content": "Advanced techniques to increase yield and cut costs."},
                ],
                "key_tips": ["Daily field inspection", "Soil test every 6 months", "Only use certified seeds", "Keep records"],
            },
        }
        return {"source": "fallback", **packs.get(lang, packs["pa"])}


# ═══════════════════════════════════════════════════════════════
# Explore International Methods
# ═══════════════════════════════════════════════════════════════
EXPLORE_METHODS = [
    {"id": "israel-drip", "title": "Israeli Drip Irrigation", "country": "Israel", "flag": "🇮🇱", "tagline": "Save 60% water, boost yield 30%"},
    {"id": "japan-sri", "title": "Japanese SRI Rice System", "country": "Japan", "flag": "🇯🇵", "tagline": "50% less water, 20% higher paddy yield"},
    {"id": "netherlands-greenhouse", "title": "Dutch Vertical Greenhouse", "country": "Netherlands", "flag": "🇳🇱", "tagline": "Year-round crops in small spaces"},
    {"id": "kenya-drought", "title": "Kenya Drought-Resistant Crops", "country": "Kenya", "flag": "🇰🇪", "tagline": "Farming with less than 400mm rain"},
    {"id": "usa-precision", "title": "USA Precision Agriculture", "country": "USA", "flag": "🇺🇸", "tagline": "GPS + sensors cut input cost 25%"},
    {"id": "china-aquaponics", "title": "China Rice-Fish Integration", "country": "China", "flag": "🇨🇳", "tagline": "Two harvests from one paddy field"},
    {"id": "brazil-notill", "title": "Brazilian No-Till Farming", "country": "Brazil", "flag": "🇧🇷", "tagline": "Zero plowing — 40% fuel savings"},
    {"id": "australia-dryland", "title": "Australian Dryland Wheat", "country": "Australia", "flag": "🇦🇺", "tagline": "Wheat with just 300mm rain"},
    {"id": "denmark-organic", "title": "Denmark 100% Organic", "country": "Denmark", "flag": "🇩🇰", "tagline": "Chemical-free at scale"},
    {"id": "vietnam-rice", "title": "Vietnam 3-Reductions Method", "country": "Vietnam", "flag": "🇻🇳", "tagline": "Less seed, water, fertilizer — same yield"},
]

@api.get("/explore/methods")
async def explore_methods():
    return EXPLORE_METHODS

@api.post("/explore/method-content")
async def explore_content(p: ExploreContentIn):
    lang = p.language or "pa"
    lang_name = {"en": "English", "hi": "Hindi", "pa": "Punjabi"}.get(lang, "Punjabi")
    prompt = (
        f"You are an agricultural educator. Explain the \"{p.title}\" farming method from {p.country} "
        f"to an Indian farmer in {lang_name} language.\n"
        "Respond ONLY with valid JSON:\n"
        "{\n"
        '  "title": "method title in target language",\n'
        '  "country": "country name",\n'
        '  "overview": "3-4 sentence overview in target language",\n'
        '  "how_it_works": "detailed 5-7 sentence explanation of how the method works",\n'
        '  "india_adoption": "3-4 sentences on how Indian farmers can adopt this — realistic tips, costs, subsidies",\n'
        '  "benefits": ["benefit 1", "benefit 2", "benefit 3", "benefit 4"],\n'
        '  "challenges": ["challenge 1", "challenge 2", "challenge 3"]\n'
        "}\n"
        "All text in target language except JSON keys."
    )
    try:
        text = await call_gemini_text(prompt, want_json=True, max_tokens=1500, temperature=0.5)
        return {"source": "gemini", **extract_json(text)}
    except Exception as e:
        logger.warning(f"explore content failed: {e}")
        packs = {
            "pa": {
                "title": p.title, "country": p.country,
                "overview": f"{p.country} ਦੀ ਇਹ ਵਿਧੀ ਦੁਨੀਆ ਭਰ ਵਿੱਚ ਮਸ਼ਹੂਰ ਹੈ ਅਤੇ ਭਾਰਤੀ ਕਿਸਾਨ ਇਸ ਤੋਂ ਬਹੁਤ ਕੁਝ ਸਿੱਖ ਸਕਦੇ ਹਨ।",
                "how_it_works": "ਇਸ ਵਿਧੀ ਵਿੱਚ ਆਧੁਨਿਕ ਤਕਨਾਲੋਜੀ ਅਤੇ ਵਿਗਿਆਨਕ ਅਧਿਐਨ ਨੂੰ ਮਿਲਾ ਕੇ ਵਰਤਿਆ ਜਾਂਦਾ ਹੈ। ਘੱਟ ਸਰੋਤਾਂ ਨਾਲ ਵੱਧ ਉਪਜ ਪ੍ਰਾਪਤ ਕੀਤੀ ਜਾਂਦੀ ਹੈ।",
                "india_adoption": "ਭਾਰਤ ਵਿੱਚ ਇਸ ਨੂੰ ਅਪਣਾਉਣ ਲਈ PM-KUSUM ਅਤੇ ਹੋਰ ਸਰਕਾਰੀ ਯੋਜਨਾਵਾਂ ਦਾ ਲਾਭ ਲਿਆ ਜਾ ਸਕਦਾ ਹੈ। KVK ਨਾਲ ਸੰਪਰਕ ਕਰੋ।",
                "benefits": ["ਵੱਧ ਉਪਜ", "ਘੱਟ ਲਾਗਤ", "ਪਾਣੀ ਦੀ ਬਚਤ", "ਟਿਕਾਊ ਖੇਤੀ"],
                "challenges": ["ਸ਼ੁਰੂਆਤੀ ਲਾਗਤ ਜ਼ਿਆਦਾ", "ਤਕਨੀਕੀ ਸਿਖਲਾਈ ਦੀ ਲੋੜ", "ਸਥਾਨਕ ਅਨੁਕੂਲਨ"],
            },
            "hi": {
                "title": p.title, "country": p.country,
                "overview": f"{p.country} की यह विधि विश्व में प्रसिद्ध है और भारतीय किसान इससे बहुत कुछ सीख सकते हैं।",
                "how_it_works": "इस विधि में आधुनिक तकनीक और वैज्ञानिक अनुसंधान का उपयोग होता है, जिससे कम संसाधनों में अधिक उपज मिलती है।",
                "india_adoption": "भारत में अपनाने के लिए सरकारी योजनाओं जैसे PM-KUSUM का लाभ लें और निकटतम KVK से संपर्क करें।",
                "benefits": ["अधिक उपज", "कम लागत", "पानी की बचत", "सतत कृषि"],
                "challenges": ["शुरुआती लागत अधिक", "तकनीकी प्रशिक्षण आवश्यक", "स्थानीय अनुकूलन"],
            },
            "en": {
                "title": p.title, "country": p.country,
                "overview": f"This method from {p.country} is world-renowned and Indian farmers can learn a lot from it.",
                "how_it_works": "The method combines modern technology with scientific research to achieve higher yields with fewer resources.",
                "india_adoption": "Indian farmers can adopt via PM-KUSUM and similar subsidies. Connect with your nearest KVK for training.",
                "benefits": ["Higher yields", "Lower costs", "Water savings", "Sustainable"],
                "challenges": ["High initial cost", "Needs technical training", "Local adaptation"],
            },
        }
        return {"source": "fallback", **packs.get(lang, packs["pa"])}


# ═══════════════════════════════════════════════════════════════
# Private Chat + Saved Contacts
# ═══════════════════════════════════════════════════════════════
def pair_key(a: str, b: str) -> str:
    return "|".join(sorted([a, b]))

@api.post("/chat/send")
async def chat_send(m: ChatSendIn):
    rec = {
        "id": str(uuid.uuid4()),
        "from_id": m.from_id, "from_name": m.from_name,
        "to_id": m.to_id, "to_name": m.to_name or "",
        "text": m.text, "thread_key": pair_key(m.from_id, m.to_id),
        "created_at": now_iso(), "read": False,
    }
    await db.chat_messages.insert_one(rec.copy())
    return clean(rec)

@api.get("/chat/thread/{user_a}/{user_b}")
async def chat_thread(user_a: str, user_b: str, limit: int = 100):
    key = pair_key(user_a, user_b)
    cur = db.chat_messages.find({"thread_key": key}, {"_id": 0}).sort("created_at", 1).limit(limit)
    return await cur.to_list(limit)

@api.get("/chat/conversations/{user_id}")
async def chat_conversations(user_id: str):
    """List unique conversation partners with the last message."""
    cur = db.chat_messages.find(
        {"$or": [{"from_id": user_id}, {"to_id": user_id}]},
        {"_id": 0},
    ).sort("created_at", -1)
    msgs = await cur.to_list(500)
    seen = {}
    for m in msgs:
        other_id = m["to_id"] if m["from_id"] == user_id else m["from_id"]
        other_name = m["to_name"] if m["from_id"] == user_id else m["from_name"]
        if other_id not in seen:
            seen[other_id] = {"other_id": other_id, "other_name": other_name, "last_text": m["text"], "last_time": m["created_at"]}
    return list(seen.values())

@api.get("/chat/contacts/{owner_id}")
async def chat_contacts(owner_id: str):
    cur = db.chat_contacts.find({"owner_id": owner_id}, {"_id": 0}).sort("created_at", -1)
    return await cur.to_list(200)

@api.post("/chat/contacts")
async def chat_contact_add(c: ContactIn):
    rec = c.dict()
    rec["id"] = str(uuid.uuid4())
    rec["created_at"] = now_iso()
    # Upsert by (owner_id, phone)
    await db.chat_contacts.update_one(
        {"owner_id": c.owner_id, "phone": c.phone, "country_code": c.country_code or "+91"},
        {"$set": rec}, upsert=True,
    )
    return rec

@api.delete("/chat/contacts/{contact_id}")
async def chat_contact_delete(contact_id: str):
    await db.chat_contacts.delete_one({"id": contact_id})
    return {"success": True}


# ═══════════════════════════════════════════════════════════════
# App wiring
# ═══════════════════════════════════════════════════════════════
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

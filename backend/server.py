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
    crop: str
    grade: Optional[str] = ""
    qty: str
    price: str
    description: Optional[str] = ""
    village: Optional[str] = ""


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
    {"id": "pm-kisan", "name": "PM-KISAN Samman Nidhi", "benefit": "₹6,000/year direct transfer", "benefit_value": 6000, "category": "credit", "states": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-31", "docs": ["Aadhaar", "Bank account", "Land records"], "description": "Income support of ₹6,000 per year in 3 equal installments to all landholding farmer families.", "portal": "https://pmkisan.gov.in"},
    {"id": "pmfby", "name": "PM Fasal Bima Yojana", "benefit": "Crop insurance up to ₹2,00,000/ha", "benefit_value": 200000, "category": "insurance", "states": ["all"], "max_land_acres": 999, "crops": ["wheat", "paddy", "cotton", "sugarcane", "maize", "mustard"], "deadline": "2026-07-31", "docs": ["Aadhaar", "Bank passbook", "Sowing certificate"], "description": "Comprehensive crop insurance against natural calamities, pests and diseases.", "portal": "https://pmfby.gov.in"},
    {"id": "kcc", "name": "Kisan Credit Card", "benefit": "Loan up to ₹3,00,000 @ 4% interest", "benefit_value": 300000, "category": "credit", "states": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-12-31", "docs": ["Aadhaar", "PAN", "Land records", "Passport photo"], "description": "Short-term credit for crop production at concessional interest.", "portal": "https://www.myscheme.gov.in/schemes/kcc"},
    {"id": "drone-subsidy", "name": "Sub-Mission on Agricultural Mechanization (Drone)", "benefit": "50% subsidy on drone purchase (max ₹5L)", "benefit_value": 500000, "category": "equipment", "states": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-09-30", "docs": ["Aadhaar", "Pilot certificate", "FPO/CHC registration"], "description": "Subsidy for purchase of agricultural drones by FPOs, CHCs, and individuals.", "portal": "https://agrimachinery.nic.in"},
    {"id": "solar-pump", "name": "PM-KUSUM Solar Pump", "benefit": "60% subsidy on solar pump", "benefit_value": 250000, "category": "subsidy", "states": ["all"], "max_land_acres": 999, "crops": ["all"], "deadline": "2026-08-15", "docs": ["Aadhaar", "Land records", "Electricity bill"], "description": "Install solar-powered irrigation pumps with up to 60% subsidy.", "portal": "https://mnre.gov.in/solar/kusum"},
    {"id": "punjab-paddy-msp", "name": "Punjab Paddy MSP Procurement", "benefit": "MSP @ ₹2,300/qtl", "benefit_value": 2300, "category": "market", "states": ["Punjab"], "max_land_acres": 999, "crops": ["paddy"], "deadline": "2026-11-30", "docs": ["Aadhaar", "J-form", "Land records"], "description": "Guaranteed MSP procurement of paddy by Punjab Mandi Board.", "portal": "https://mandiboard.punjab.gov.in"},
    {"id": "marginal-input", "name": "Marginal Farmer Input Subsidy", "benefit": "₹4,000 input voucher", "benefit_value": 4000, "category": "subsidy", "states": ["all"], "max_land_acres": 2.5, "crops": ["all"], "deadline": "2026-06-30", "docs": ["Aadhaar", "Land records (≤2.5 acres)"], "description": "Input subsidy voucher for seeds, fertilizers and pesticides for marginal farmers.", "portal": "https://www.myscheme.gov.in"},
    {"id": "stubble-bio", "name": "Punjab Bio-Decomposer Subsidy", "benefit": "Free bio-decomposer + ₹2,500/acre", "benefit_value": 2500, "category": "subsidy", "states": ["Punjab", "Haryana"], "max_land_acres": 999, "crops": ["paddy"], "deadline": "2026-10-15", "docs": ["Aadhaar", "Land records", "Pollution dept registration"], "description": "Incentive for not burning paddy stubble; free PUSA bio-decomposer.", "portal": "https://ppcb.punjab.gov.in"},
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
    {"type": "B2B", "crop": "Wheat", "grade": "FAQ", "qty": "120 qtl", "price": "₹2,310/qtl", "seller_name": "Baldev Singh", "village": "Moga", "description": "Fresh harvest, clean grain, ready for pickup."},
    {"type": "P2P", "crop": "Tractor Rental — Sonalika 60HP", "grade": "", "qty": "Per day", "price": "₹1,200/day", "seller_name": "Manjit Singh", "village": "Patiala", "description": "Well-maintained tractor with driver optional."},
    {"type": "B2B", "crop": "Basmati Paddy 1121", "grade": "Premium", "qty": "80 qtl", "price": "₹4,200/qtl", "seller_name": "Gurdeep Kaur", "village": "Amritsar", "description": "Premium long-grain basmati, moisture tested."},
    {"type": "P2P", "crop": "Combine Harvester", "grade": "", "qty": "Per acre", "price": "₹2,000/acre", "seller_name": "Sukhwinder", "village": "Bathinda", "description": "John Deere combine available for Oct season."},
    {"type": "B2B", "crop": "Mustard", "grade": "FAQ", "qty": "45 qtl", "price": "₹5,750/qtl", "seller_name": "Harjit Singh", "village": "Ludhiana", "description": "Clean mustard seed, oil content 38%+."},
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
SCAN_PROMPT = (
    "You are an expert agricultural plant pathologist AI trained on Indian crops. "
    "Analyze this crop/plant image carefully and identify any diseases, pests, or nutrient deficiencies.\n\n"
    "Respond ONLY with valid JSON (no markdown code blocks, no extra text):\n"
    "{\n"
    '  "crop": "crop name in English",\n'
    '  "disease": "full disease name with scientific name in parentheses if applicable",\n'
    '  "confidence": 87,\n'
    '  "severity": "mild",\n'
    '  "organic": "specific organic/biological treatment with dosage relevant to Indian farming",\n'
    '  "chemical": "specific chemical treatment with product name and dosage",\n'
    '  "prevention": "3-4 bullet-style prevention tips",\n'
    '  "is_healthy": false\n'
    "}\n\n"
    "Rules:\n"
    "- severity must be exactly one of: mild, moderate, severe\n"
    "- confidence is integer 0-100\n"
    "- If the plant looks healthy, set is_healthy=true and disease=\"Healthy Plant\"\n"
    "- All advice must be relevant to Indian farming conditions and available products"
)

@api.post("/scan")
async def crop_scan(payload: ScanIn):
    # Strip data:image/...;base64, prefix if present
    img = payload.image_base64
    if "," in img:
        img = img.split(",", 1)[1]
    try:
        text = await call_gemini_vision(SCAN_PROMPT, img, payload.mime_type or "image/jpeg")
        result = extract_json(text)
        source = "gemini"
    except Exception as e:
        logger.warning(f"Gemini vision failed, using demo: {e}")
        result = random.choice(DEMO_SCANS).copy()
        source = "fallback"

    record = {
        "id": str(uuid.uuid4()),
        "user_id": payload.user_id,
        "crop": result.get("crop", "Unknown"),
        "disease": result.get("disease", "Unknown"),
        "confidence": int(result.get("confidence", 80)),
        "severity": result.get("severity", "mild"),
        "organic": result.get("organic", ""),
        "chemical": result.get("chemical", ""),
        "prevention": result.get("prevention", ""),
        "is_healthy": bool(result.get("is_healthy", False)),
        "created_at": now_iso(),
        "source": source,
    }
    await db.crop_scans.insert_one(record.copy())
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
                  crops: Optional[str] = None, category: Optional[str] = None):
    user_crops = set((crops or "").split(",")) if crops else set()
    out = []
    for s in SEED_SCHEMES:
        if state and "all" not in s["states"] and state not in s["states"]:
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

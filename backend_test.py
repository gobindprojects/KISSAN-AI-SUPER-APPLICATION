"""Kissan AI backend test suite — iteration 3.
Tests the public EXPO_PUBLIC_BACKEND_URL for new regions / best-crops /
schemes-with-level / richer-scan endpoints, plus regression smoke.
"""
import os
import sys
import json
import requests
from pathlib import Path

FRONTEND_ENV = Path(__file__).parent / "frontend" / ".env"
BASE = None
for line in FRONTEND_ENV.read_text().splitlines():
    if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
        BASE = line.split("=", 1)[1].strip().strip('"').strip("'")
        break
if not BASE:
    print("ERROR: EXPO_PUBLIC_BACKEND_URL not found in frontend/.env")
    sys.exit(1)

API = BASE.rstrip("/") + "/api"
print(f"\n🎯 Target API: {API}\n")

PASS = []
FAIL = []

def check(name, cond, detail=""):
    if cond:
        PASS.append(name)
        print(f"  ✅ {name}")
    else:
        FAIL.append(f"{name} — {detail}")
        print(f"  ❌ {name} — {detail}")

def get(path, **kwargs):
    return requests.get(API + path, timeout=60, **kwargs)

def post(path, payload):
    return requests.post(API + path, json=payload, timeout=90)

# ─── 1. Regions ───
print("─── 1. Regions ───")
try:
    r = get("/regions/states")
    states = r.json()
    check("GET /regions/states 200", r.status_code == 200, f"status={r.status_code}")
    check("states ≥10", isinstance(states, list) and len(states) >= 10,
          f"len={len(states) if isinstance(states, list) else 'n/a'}")
    expected = ["Punjab", "Haryana", "Maharashtra", "Karnataka", "Uttar Pradesh"]
    missing = [s for s in expected if s not in states]
    check("states contain Punjab/Haryana/Maharashtra/Karnataka/UP", not missing, f"missing={missing}")
except Exception as e:
    FAIL.append(f"/regions/states — {e}")

try:
    r = get("/regions/districts/Punjab")
    districts = r.json()
    check("GET /regions/districts/Punjab 200", r.status_code == 200, f"status={r.status_code}")
    check("Punjab districts ≥5", isinstance(districts, list) and len(districts) >= 5,
          f"len={len(districts) if isinstance(districts, list) else 'n/a'}")
    exp = ["Ludhiana", "Moga", "Patiala", "Bathinda"]
    missing = [d for d in exp if d not in districts]
    check("Punjab districts contain Ludhiana/Moga/Patiala/Bathinda", not missing, f"missing={missing}")
except Exception as e:
    FAIL.append(f"/regions/districts/Punjab — {e}")

# ─── 2. Best Crops ───
print("\n─── 2. Best Crops ───")
try:
    r = get("/best-crops", params={"state": "Punjab", "district": "Ludhiana", "language": "pa"})
    bc = r.json()
    check("GET /best-crops Punjab/Ludhiana 200", r.status_code == 200, f"status={r.status_code}")
    check("response has state/district/source/crops",
          all(k in bc for k in ("state", "district", "source", "crops")),
          f"keys={list(bc.keys())}")
    crops = bc.get("crops", [])
    check("Ludhiana crops ≥4", len(crops) >= 4, f"len={len(crops)}")
    required_fields = {"crop", "emoji", "score", "season", "msp", "yield", "why"}
    for idx, c in enumerate(crops):
        missing = required_fields - set(c.keys())
        check(f"crop[{idx}] has all fields", not missing, f"missing={missing}")
        if "score" in c:
            check(f"crop[{idx}] score is int", isinstance(c["score"], int),
                  f"type={type(c['score']).__name__}")
    if crops:
        first = crops[0]
        check("first crop is 'Basmati 1121 + Wheat Rotation'",
              first.get("crop") == "Basmati 1121 + Wheat Rotation",
              f"got={first.get('crop')}")
        check("first crop score == 96", first.get("score") == 96, f"got={first.get('score')}")
except Exception as e:
    FAIL.append(f"/best-crops Punjab/Ludhiana — {e}")

try:
    r = get("/best-crops", params={"state": "Haryana", "district": "Karnal"})
    bc = r.json()
    crops = bc.get("crops", [])
    check("Haryana/Karnal crops ≥3", len(crops) >= 3, f"len={len(crops)}")
    text = json.dumps(crops).lower()
    check("Karnal mentions Mushroom", "mushroom" in text, "not mentioned")
except Exception as e:
    FAIL.append(f"/best-crops Karnal — {e}")

try:
    r = get("/best-crops", params={"state": "NonExistentState"})
    bc = r.json()
    check("NonExistentState returns source=generic", bc.get("source") == "generic",
          f"source={bc.get('source')}")
    check("NonExistentState has 4 fallback crops", len(bc.get("crops", [])) == 4,
          f"len={len(bc.get('crops', []))}")
except Exception as e:
    FAIL.append(f"/best-crops NonExistent — {e}")

# ─── 3. Schemes level filter ───
print("\n─── 3. Schemes ───")
try:
    r = get("/schemes", params={"level": "central"})
    s = r.json()
    check("schemes level=central returns exactly 8", len(s) == 8, f"len={len(s)}")
    check("every central scheme has level field", all("level" in x for x in s), "missing level field")
    check("all central schemes level=='central'",
          all(x.get("level") == "central" for x in s), "non-central found")
except Exception as e:
    FAIL.append(f"/schemes level=central — {e}")

try:
    r = get("/schemes", params={"level": "state", "state": "Punjab"})
    s = r.json()
    check("schemes level=state Punjab returns ≥2", len(s) >= 2, f"len={len(s)}")
    names = " | ".join(x.get("name", "") for x in s)
    check("includes 'Punjab Paddy MSP'", "Punjab Paddy MSP" in names, f"names={names}")
    check("includes 'Diversification'", "Diversification" in names, f"names={names}")
except Exception as e:
    FAIL.append(f"/schemes level=state — {e}")

try:
    r = get("/schemes", params={"level": "district", "state": "Punjab", "district": "Ludhiana"})
    s = r.json()
    check("schemes level=district Punjab/Ludhiana returns ≥2", len(s) >= 2, f"len={len(s)}")
    names = " | ".join(x.get("name", "") for x in s)
    has_any = any(k in names for k in ["Bio-Decomposer", "Bio-decomposer",
                                        "Dairy Boost", "Marginal Input"])
    check("includes Bio-decomposer/Dairy Boost/Marginal Input", has_any, f"names={names}")
except Exception as e:
    FAIL.append(f"/schemes level=district — {e}")

try:
    r = get("/schemes", params={"level": "all"})
    s = r.json()
    check("schemes level=all returns combined list (≥15)", len(s) >= 15, f"len={len(s)}")
    check("every scheme in level=all has level field",
          all("level" in x for x in s), "missing level field")
except Exception as e:
    FAIL.append(f"/schemes level=all — {e}")

try:
    r = get("/schemes")
    s = r.json()
    check("schemes (no filter) returns combined list (≥15)", len(s) >= 15, f"len={len(s)}")
    check("every scheme in default response has level field",
          all("level" in x for x in s), "missing level field")
except Exception as e:
    FAIL.append(f"/schemes (no filter) — {e}")

# ─── 4. Scan richer schema ───
print("\n─── 4. Scan richer schema ───")
try:
    tiny_png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
    r = post("/scan", {
        "user_id": "test-user-kissan",
        "image_base64": tiny_png_b64,
        "language": "pa",
    })
    check("POST /scan 200", r.status_code == 200,
          f"status={r.status_code}, body={r.text[:200]}")
    if r.status_code == 200:
        sc = r.json()
        required = ["crop", "disease", "confidence", "severity", "symptoms", "causes",
                    "organic", "chemical", "product_alternatives", "prevention", "steps",
                    "yield_impact", "economic_impact", "is_healthy", "language",
                    "created_at", "source"]
        missing = [f for f in required if f not in sc]
        check("scan response has all required fields", not missing, f"missing={missing}")
        check("scan product_alternatives is list", isinstance(sc.get("product_alternatives"), list),
              f"type={type(sc.get('product_alternatives')).__name__}")
        check("scan steps is list", isinstance(sc.get("steps"), list),
              f"type={type(sc.get('steps')).__name__}")
        check("scan source in gemini/fallback", sc.get("source") in ("gemini", "fallback"),
              f"source={sc.get('source')}")
        check("scan language == pa", sc.get("language") == "pa",
              f"lang={sc.get('language')}")
        if sc.get("source") == "fallback":
            check("fallback symptoms non-empty", bool(sc.get("symptoms")), "empty")
            check("fallback causes non-empty", bool(sc.get("causes")), "empty")
            check("fallback economic_impact non-empty", bool(sc.get("economic_impact")), "empty")
            check("fallback product_alternatives non-empty",
                  len(sc.get("product_alternatives", [])) > 0, "empty list")
except Exception as e:
    FAIL.append(f"/scan richer schema — {e}")

# ─── 5. Regression smoke ───
print("\n─── 5. Regression smoke ───")
try:
    r = get("/")
    check("GET /api/ 200",
          r.status_code == 200 and r.json().get("status") == "ok",
          f"status={r.status_code}")
except Exception as e:
    FAIL.append(f"GET / — {e}")

try:
    r = get("/listings")
    data = r.json()
    check("GET /listings ≥12", isinstance(data, list) and len(data) >= 12,
          f"len={len(data) if isinstance(data, list) else 'n/a'}")
    check("every listing has category field",
          all("category" in x for x in data), "missing category")
except Exception as e:
    FAIL.append(f"/listings — {e}")

try:
    r = get("/mandi/wheat")
    check("GET /mandi/wheat 200", r.status_code == 200, f"status={r.status_code}")
except Exception as e:
    FAIL.append(f"/mandi/wheat — {e}")

try:
    r = get("/learning/courses")
    data = r.json()
    check("GET /learning/courses ≥10", len(data) >= 10, f"len={len(data)}")
except Exception as e:
    FAIL.append(f"/learning/courses — {e}")

try:
    r = get("/explore/methods")
    data = r.json()
    check("GET /explore/methods ≥10", len(data) >= 10, f"len={len(data)}")
except Exception as e:
    FAIL.append(f"/explore/methods — {e}")

try:
    r = post("/voice-command", {"text": "open schemes", "language": "en"})
    data = r.json()
    check("POST /voice-command 'open schemes' action=navigate",
          data.get("action") == "navigate", f"data={data}")
except Exception as e:
    FAIL.append(f"/voice-command — {e}")

try:
    owner_id = "test-owner-kissan-ai"
    r = post("/chat/contacts", {
        "owner_id": owner_id,
        "name": "Ravinder Singh",
        "phone": "9988776655",
        "country_code": "+91",
        "role": "buyer",
        "village": "Ludhiana",
    })
    check("POST /chat/contacts 200", r.status_code == 200,
          f"status={r.status_code}, body={r.text[:200]}")
    r = get(f"/chat/contacts/{owner_id}")
    data = r.json()
    check("GET /chat/contacts/{owner} returns list",
          isinstance(data, list) and len(data) >= 1,
          f"len={len(data) if isinstance(data, list) else 'n/a'}")
except Exception as e:
    FAIL.append(f"/chat/contacts — {e}")

# ─── Summary ───
print("\n" + "=" * 60)
print(f"RESULTS: {len(PASS)} passed, {len(FAIL)} failed")
print("=" * 60)
if FAIL:
    print("\nFAILURES:")
    for f in FAIL:
        print(f"  ❌ {f}")
    sys.exit(1)
else:
    print("\n✅ All checks passed.")
    sys.exit(0)

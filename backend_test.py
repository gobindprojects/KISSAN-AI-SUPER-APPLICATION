"""Kissan AI Backend Test Suite
Tests all new/updated endpoints per the review request.
"""
import os
import sys
import json
import uuid
import requests
from pathlib import Path

# Read backend URL from frontend/.env
ENV_PATH = Path(__file__).parent / "frontend" / ".env"
BACKEND_URL = None
for line in ENV_PATH.read_text().splitlines():
    if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
        BACKEND_URL = line.split("=", 1)[1].strip().strip('"').strip("'")
        break

if not BACKEND_URL:
    print("ERROR: EXPO_PUBLIC_BACKEND_URL not found in frontend/.env")
    sys.exit(1)

API = f"{BACKEND_URL}/api"
print(f"Using API base: {API}")

results = []  # (name, passed, info)


def record(name, passed, info=""):
    status = "PASS" if passed else "FAIL"
    print(f"[{status}] {name} — {info}")
    results.append((name, passed, info))


def jp(r):
    try:
        return r.json()
    except Exception:
        return {"raw": r.text[:300]}


def test_health():
    r = requests.get(f"{API}/", timeout=20)
    ok = r.status_code == 200 and jp(r).get("status") == "ok"
    record("GET /api/ health", ok, f"status={r.status_code} body={jp(r)}")


# ─── Marketplace ─────────────────────────────────────────────
def test_listings_get():
    r = requests.get(f"{API}/listings", timeout=20)
    ok = r.status_code == 200
    data = jp(r) if ok else []
    cat_ok = False
    cats_found = set()
    if ok and isinstance(data, list):
        for item in data:
            if "category" in item:
                cats_found.add(item.get("category"))
        expected = {"crops", "tools", "livestock", "inputs", "services"}
        cat_ok = len(data) >= 12 and expected.issubset(cats_found)
    record(
        "GET /api/listings (≥12 with all 5 categories)",
        ok and cat_ok,
        f"status={r.status_code} count={len(data) if isinstance(data, list) else 0} categories={cats_found}",
    )
    return data


def test_listings_post():
    payload = {
        "seller_id": "test",
        "seller_name": "Test",
        "type": "P2P",
        "category": "tools",
        "crop": "Test Drone",
        "qty": "per day",
        "price": "₹500",
        "description": "test",
        "grade": "",
        "village": "Moga",
    }
    r = requests.post(f"{API}/listings", json=payload, timeout=20)
    body = jp(r)
    ok = r.status_code == 200 and body.get("category") == "tools" and body.get("crop") == "Test Drone"
    record(
        "POST /api/listings with category='tools'",
        ok,
        f"status={r.status_code} category={body.get('category')}",
    )
    return body.get("id")


# ─── Chat Contacts ───────────────────────────────────────────
def test_chat_contacts_flow():
    owner_id = "u1_testrun_" + uuid.uuid4().hex[:6]
    add_payload = {
        "owner_id": owner_id,
        "name": "John Intl",
        "phone": "4567890123",
        "country_code": "+1",
        "role": "buyer",
        "village": "NY",
    }
    r1 = requests.post(f"{API}/chat/contacts", json=add_payload, timeout=20)
    b1 = jp(r1)
    ok1 = r1.status_code == 200 and b1.get("name") == "John Intl" and b1.get("country_code") == "+1"
    record("POST /api/chat/contacts (upsert)", ok1, f"status={r1.status_code} id={b1.get('id')}")

    r2 = requests.get(f"{API}/chat/contacts/{owner_id}", timeout=20)
    b2 = jp(r2)
    ok2 = r2.status_code == 200 and isinstance(b2, list) and any(c.get("name") == "John Intl" for c in b2)
    contact_id = next((c.get("id") for c in (b2 or []) if c.get("name") == "John Intl"), None)
    record("GET /api/chat/contacts/{owner_id}", ok2, f"status={r2.status_code} count={len(b2) if isinstance(b2, list) else 0}")

    # Test upsert idempotency: call again, expect same set size (or updated record)
    r1b = requests.post(f"{API}/chat/contacts", json=add_payload, timeout=20)
    ok_upsert = r1b.status_code == 200
    r2b = requests.get(f"{API}/chat/contacts/{owner_id}", timeout=20)
    b2b = jp(r2b)
    ok_no_dup = isinstance(b2b, list) and sum(1 for c in b2b if c.get("phone") == "4567890123") == 1
    record("Upsert is idempotent (no duplicate contact)", ok_upsert and ok_no_dup, f"count_same={len(b2b) if isinstance(b2b, list) else '?'}")

    if contact_id:
        r3 = requests.delete(f"{API}/chat/contacts/{contact_id}", timeout=20)
        b3 = jp(r3)
        ok3 = r3.status_code == 200 and b3.get("success") is True
        r4 = requests.get(f"{API}/chat/contacts/{owner_id}", timeout=20)
        b4 = jp(r4)
        gone = not any(c.get("id") == contact_id for c in (b4 or []))
        record("DELETE /api/chat/contacts/{id}", ok3 and gone, f"status={r3.status_code} gone={gone}")
    else:
        record("DELETE /api/chat/contacts/{id}", False, "no contact_id")


# ─── Chat Messaging ──────────────────────────────────────────
def test_chat_messaging():
    u1 = "u1_" + uuid.uuid4().hex[:6]
    u2 = "u2_" + uuid.uuid4().hex[:6]
    payload = {"from_id": u1, "from_name": "A", "to_id": u2, "to_name": "B", "text": "hello"}
    r = requests.post(f"{API}/chat/send", json=payload, timeout=20)
    b = jp(r)
    ok = r.status_code == 200 and b.get("text") == "hello" and b.get("thread_key")
    record("POST /api/chat/send", ok, f"status={r.status_code} id={b.get('id')}")

    # send one more
    requests.post(f"{API}/chat/send", json={"from_id": u2, "from_name": "B", "to_id": u1, "to_name": "A", "text": "hi back"}, timeout=20)

    r2 = requests.get(f"{API}/chat/thread/{u1}/{u2}", timeout=20)
    b2 = jp(r2)
    ok2 = r2.status_code == 200 and isinstance(b2, list) and len(b2) >= 2
    record("GET /api/chat/thread/{a}/{b}", ok2, f"status={r2.status_code} count={len(b2) if isinstance(b2, list) else 0}")

    r3 = requests.get(f"{API}/chat/conversations/{u1}", timeout=20)
    b3 = jp(r3)
    ok3 = r3.status_code == 200 and isinstance(b3, list) and any(c.get("other_id") == u2 for c in b3)
    record("GET /api/chat/conversations/{u}", ok3, f"status={r3.status_code} count={len(b3) if isinstance(b3, list) else 0}")


# ─── Voice Command ───────────────────────────────────────────
def test_voice_command():
    # Punjabi: mandi
    p1 = {"text": "ਮੰਡੀ ਖੋਲ੍ਹੋ", "language": "pa"}
    r1 = requests.post(f"{API}/voice-command", json=p1, timeout=60)
    b1 = jp(r1)
    ok1 = (
        r1.status_code == 200
        and b1.get("action") == "navigate"
        and "/market" in (b1.get("route") or "")
    )
    record("POST /api/voice-command (pa mandi → /market)", ok1, f"action={b1.get('action')} route={b1.get('route')} src={b1.get('source')}")

    # English: scan
    p2 = {"text": "open scan", "language": "en"}
    r2 = requests.post(f"{API}/voice-command", json=p2, timeout=60)
    b2 = jp(r2)
    ok2 = (
        r2.status_code == 200
        and b2.get("action") == "navigate"
        and "/scan" in (b2.get("route") or "")
    )
    record("POST /api/voice-command (en scan → /scan)", ok2, f"action={b2.get('action')} route={b2.get('route')} src={b2.get('source')}")


# ─── Learning ────────────────────────────────────────────────
def test_learning():
    r = requests.get(f"{API}/learning/courses", timeout=20)
    b = jp(r)
    ok = r.status_code == 200 and isinstance(b, list) and len(b) >= 10
    record("GET /api/learning/courses (≥10)", ok, f"status={r.status_code} count={len(b) if isinstance(b, list) else 0}")

    payload = {"topic_id": "organic-paddy", "title": "Organic Paddy Farming", "language": "pa"}
    r2 = requests.post(f"{API}/learning/course-content", json=payload, timeout=90)
    b2 = jp(r2)
    lessons_ok = isinstance(b2.get("lessons"), list) and len(b2.get("lessons")) >= 1
    tips_ok = isinstance(b2.get("key_tips"), list) and len(b2.get("key_tips")) >= 1
    ok2 = r2.status_code == 200 and lessons_ok and tips_ok
    record(
        "POST /api/learning/course-content (lessons + key_tips)",
        ok2,
        f"status={r2.status_code} src={b2.get('source')} lessons={len(b2.get('lessons') or [])} tips={len(b2.get('key_tips') or [])}",
    )


# ─── Explore ─────────────────────────────────────────────────
def test_explore():
    r = requests.get(f"{API}/explore/methods", timeout=20)
    b = jp(r)
    ok = r.status_code == 200 and isinstance(b, list) and len(b) >= 10
    record("GET /api/explore/methods (≥10)", ok, f"status={r.status_code} count={len(b) if isinstance(b, list) else 0}")

    payload = {
        "method_id": "israel-drip",
        "title": "Israeli Drip Irrigation",
        "country": "Israel",
        "language": "pa",
    }
    r2 = requests.post(f"{API}/explore/method-content", json=payload, timeout=90)
    b2 = jp(r2)
    keys = {"overview", "how_it_works", "india_adoption", "benefits", "challenges"}
    ok2 = r2.status_code == 200 and keys.issubset(set(b2.keys()))
    record(
        "POST /api/explore/method-content (all keys present)",
        ok2,
        f"status={r2.status_code} src={b2.get('source')} keys={sorted(set(b2.keys()) & keys)}",
    )


# ─── Regression Smoke ────────────────────────────────────────
def test_regression():
    # Mandi
    r = requests.get(f"{API}/mandi/wheat", timeout=30)
    b = jp(r)
    ok = r.status_code == 200 and isinstance(b.get("records"), list) and len(b["records"]) > 0
    record("GET /api/mandi/wheat (records>0)", ok, f"status={r.status_code} src={b.get('source')} n={len(b.get('records') or [])}")

    # OTP
    r2 = requests.post(f"{API}/auth/send-otp", json={"phone": "9876543210"}, timeout=20)
    ok2 = r2.status_code == 200 and jp(r2).get("success") is True
    record("POST /api/auth/send-otp", ok2, f"status={r2.status_code}")

    r3 = requests.post(f"{API}/auth/verify-otp", json={"phone": "9876543210", "otp": "123456"}, timeout=20)
    ok3 = r3.status_code == 200 and jp(r3).get("success") is True
    record("POST /api/auth/verify-otp", ok3, f"status={r3.status_code}")

    # Posts
    r4 = requests.get(f"{API}/posts", timeout=20)
    b4 = jp(r4)
    ok4 = r4.status_code == 200 and isinstance(b4, list) and len(b4) > 0
    record("GET /api/posts", ok4, f"status={r4.status_code} n={len(b4) if isinstance(b4, list) else 0}")

    # Schemes
    r5 = requests.get(f"{API}/schemes", timeout=20)
    b5 = jp(r5)
    ok5 = r5.status_code == 200 and isinstance(b5, list) and len(b5) > 0
    record("GET /api/schemes", ok5, f"status={r5.status_code} n={len(b5) if isinstance(b5, list) else 0}")

    # Pilots
    r6 = requests.get(f"{API}/pilots", timeout=20)
    b6 = jp(r6)
    ok6 = r6.status_code == 200 and isinstance(b6, list) and len(b6) > 0
    record("GET /api/pilots", ok6, f"status={r6.status_code} n={len(b6) if isinstance(b6, list) else 0}")


def main():
    test_health()
    test_listings_get()
    test_listings_post()
    test_chat_contacts_flow()
    test_chat_messaging()
    test_voice_command()
    test_learning()
    test_explore()
    test_regression()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print("\n" + "=" * 60)
    print(f"SUMMARY: {passed}/{total} tests passed")
    print("=" * 60)
    for name, ok, info in results:
        if not ok:
            print(f"  FAIL: {name} — {info}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()

"""Kissan AI backend regression tests"""
import os
import pytest
import requests
import uuid

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://smart-farming-hub-17.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ─── Health ──────────────────────────────────────────────────
class TestHealth:
    def test_root(self, s):
        r = s.get(f"{API}/")
        assert r.status_code == 200
        j = r.json()
        assert j.get("status") == "ok"


# ─── Auth ────────────────────────────────────────────────────
class TestAuth:
    def test_send_otp_valid(self, s):
        r = s.post(f"{API}/auth/send-otp", json={"phone": "9876543210"})
        assert r.status_code == 200
        assert r.json().get("success") is True

    def test_send_otp_invalid(self, s):
        r = s.post(f"{API}/auth/send-otp", json={"phone": "abc"})
        assert r.status_code == 400

    def test_verify_otp_ok(self, s):
        r = s.post(f"{API}/auth/verify-otp", json={"phone": "9876543210", "otp": "123456"})
        assert r.status_code == 200
        assert r.json().get("success") is True

    def test_verify_otp_bad(self, s):
        r = s.post(f"{API}/auth/verify-otp", json={"phone": "9876543210", "otp": "000000"})
        assert r.status_code == 401


# ─── Profiles ────────────────────────────────────────────────
class TestProfile:
    def test_upsert_and_get(self, s):
        phone = f"99999{uuid.uuid4().int % 100000:05d}"
        payload = {
            "phone": phone, "name": "TEST_User", "village": "TestVillage",
            "state": "Punjab", "farm_size": 5, "crops": ["wheat"], "role": "farmer",
        }
        r = s.post(f"{API}/profiles", json=payload)
        assert r.status_code == 200
        created = r.json()
        assert created["phone"] == phone
        assert "id" in created
        uid = created["id"]
        g = s.get(f"{API}/profiles/{uid}")
        assert g.status_code == 200
        assert g.json()["name"] == "TEST_User"
        assert "_id" not in g.json()


# ─── Smart tasks ─────────────────────────────────────────────
class TestSmartTasks:
    def test_smart_tasks(self, s):
        r = s.post(f"{API}/smart-tasks", json={"crops": ["wheat"], "state": "Punjab", "farm_size": 5})
        assert r.status_code == 200
        j = r.json()
        assert j["source"] in ("gemini", "fallback")
        assert isinstance(j["tasks"], list) and len(j["tasks"]) > 0
        t = j["tasks"][0]
        assert "icon" in t and "text" in t and "priority" in t


# ─── Scan ────────────────────────────────────────────────────
class TestScan:
    def test_scan_fallback(self, s):
        # 1x1 jpeg base64
        tiny_b64 = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAr/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AP/Z"
        r = s.post(f"{API}/scan", json={"user_id": "test_user_1", "image_base64": tiny_b64})
        assert r.status_code == 200
        j = r.json()
        assert j["source"] in ("gemini", "fallback")
        assert "crop" in j and "disease" in j and "confidence" in j
        assert "_id" not in j

    def test_list_scans(self, s):
        r = s.get(f"{API}/scans/test_user_1")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ─── Voice ───────────────────────────────────────────────────
class TestVoice:
    def test_voice(self, s):
        r = s.post(f"{API}/voice", json={"text": "When should I irrigate paddy?", "language": "en"})
        assert r.status_code == 200
        j = r.json()
        assert j["source"] in ("gemini", "fallback")
        assert isinstance(j["answer"], str) and len(j["answer"]) > 0


# ─── Mandi ───────────────────────────────────────────────────
class TestMandi:
    def test_wheat(self, s):
        r = s.get(f"{API}/mandi/wheat")
        assert r.status_code == 200
        j = r.json()
        assert j["source"] in ("live", "demo")
        assert isinstance(j["records"], list) and len(j["records"]) > 0
        rec = j["records"][0]
        for k in ("market", "modal_price", "min_price", "max_price", "trend", "change_pct"):
            assert k in rec

    def test_unknown_crop(self, s):
        r = s.get(f"{API}/mandi/unicorn_fruit")
        assert r.status_code == 400


# ─── Pilots / Bookings ───────────────────────────────────────
class TestDrone:
    def test_pilots(self, s):
        r = s.get(f"{API}/pilots")
        assert r.status_code == 200
        assert len(r.json()) >= 5

    def test_booking_flow(self, s):
        payload = {
            "farmer_id": "TEST_farmer_1", "pilot_id": "p1", "pilot_name": "Harjinder Singh",
            "drone_model": "DJI Agras T40", "acres": 4, "chemical": "Urea",
            "village": "Moga", "price_per_acre": 400, "scheduled_date": "2026-05-01",
        }
        r = s.post(f"{API}/bookings", json=payload)
        assert r.status_code == 200
        b = r.json()
        assert b["status"] == "pending"
        assert "_id" not in b
        r2 = s.get(f"{API}/bookings/TEST_farmer_1")
        assert r2.status_code == 200
        ids = [x["id"] for x in r2.json()]
        assert b["id"] in ids


# ─── Schemes ─────────────────────────────────────────────────
class TestSchemes:
    def test_all_schemes_sorted(self, s):
        r = s.get(f"{API}/schemes")
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 5
        vals = [x["benefit_value"] for x in data]
        assert vals == sorted(vals, reverse=True)

    def test_filter_punjab_paddy(self, s):
        r = s.get(f"{API}/schemes", params={"state": "Punjab", "crops": "paddy"})
        assert r.status_code == 200
        names = [x["id"] for x in r.json()]
        assert "punjab-paddy-msp" in names

    def test_marginal_land_filter(self, s):
        r = s.get(f"{API}/schemes", params={"land": 20})
        assert r.status_code == 200
        ids = [x["id"] for x in r.json()]
        # Marginal input requires <=2.5 acres so should be excluded at 20
        assert "marginal-input" not in ids


# ─── Posts ───────────────────────────────────────────────────
class TestPosts:
    def test_list_posts(self, s):
        r = s.get(f"{API}/posts")
        assert r.status_code == 200
        assert len(r.json()) >= 1

    def test_create_and_like(self, s):
        payload = {
            "author_id": "TEST_u1", "author_name": "TEST_Author", "village": "Testville",
            "text": "TEST_post_content", "type": "story", "verified": False,
        }
        r = s.post(f"{API}/posts", json=payload)
        assert r.status_code == 200
        post = r.json()
        assert post["likes"] == 0
        # Like
        r2 = s.post(f"{API}/posts/{post['id']}/like")
        assert r2.status_code == 200
        assert r2.json()["likes"] == 1


# ─── Listings ────────────────────────────────────────────────
class TestListings:
    def test_list_and_create(self, s):
        payload = {
            "seller_id": "TEST_seller1", "seller_name": "TEST_Seller", "type": "B2B",
            "crop": "TEST_Crop", "grade": "FAQ", "qty": "10 qtl", "price": "₹2000/qtl",
            "description": "TEST_desc", "village": "Testville",
        }
        r = s.post(f"{API}/listings", json=payload)
        assert r.status_code == 200
        created = r.json()
        assert created["crop"] == "TEST_Crop"
        # verify listed
        r2 = s.get(f"{API}/listings")
        assert r2.status_code == 200
        ids = [x.get("id") for x in r2.json()]
        assert created["id"] in ids

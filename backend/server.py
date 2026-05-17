from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# ---------- DB ----------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"

app = FastAPI(title="GB عالم الثقة API")
api = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------- Models ----------
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str  # customer | mechanic
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    phone: Optional[str] = None
    created_at: str

class AuthResponse(BaseModel):
    token: str
    user: UserOut

class MechanicShopCreate(BaseModel):
    shop_name: str
    specialty: str
    city: str
    address: Optional[str] = ""
    bio: Optional[str] = ""
    avatar_base64: Optional[str] = ""
    lat: Optional[float] = None
    lng: Optional[float] = None

class MechanicShopOut(BaseModel):
    id: str
    user_id: str
    owner_name: str
    phone: Optional[str] = None
    shop_name: str
    specialty: str
    city: str
    address: str
    bio: str
    avatar_base64: str
    rating: float
    reviews_count: int
    lat: Optional[float] = None
    lng: Optional[float] = None
    certified: bool = False
    subscription_plan: Optional[str] = None  # monthly | semi
    subscription_status: Optional[str] = None  # pending | approved | rejected
    blue_verified: bool = False
    subscription_expires_at: Optional[str] = None
    created_at: str

class SubscribeBody(BaseModel):
    plan: str  # monthly | semi
    receipt_base64: Optional[str] = None
    note: Optional[str] = None

class PaymentOut(BaseModel):
    id: str
    mechanic_id: str
    mechanic_name: str
    mechanic_phone: str
    plan: str
    amount: float
    currency: str
    status: str  # pending | approved | rejected
    receipt_base64: Optional[str] = None
    note: Optional[str] = None
    created_at: str
    approved_at: Optional[str] = None

class NotificationOut(BaseModel):
    id: str
    user_id: str
    type: str  # subscription_approved | subscription_rejected | info
    title: str
    body: str
    is_read: bool
    created_at: str

class GearCreate(BaseModel):
    title: str
    description: str
    price: float
    category: str
    image_base64: str
    stock: int = 1

class GearOut(BaseModel):
    id: str
    mechanic_id: Optional[str]
    seller_name: str
    title: str
    description: str
    price: float
    category: str
    image_base64: str
    stock: int
    created_at: str

class ReviewCreate(BaseModel):
    rating: int  # 1-5
    comment: str

class ReviewOut(BaseModel):
    id: str
    mechanic_id: str
    user_id: str
    user_name: str
    rating: int
    comment: str
    created_at: str

class OrderCreate(BaseModel):
    gear_id: str
    quantity: int = 1
    address: str
    phone: str

class OrderOut(BaseModel):
    id: str
    gear_id: str
    gear_title: str
    buyer_id: str
    buyer_name: str
    quantity: int
    total: float
    address: str
    phone: str
    status: str
    created_at: str

class SupportCreate(BaseModel):
    subject: str
    message: str

class SupportOut(BaseModel):
    id: str
    user_id: str
    user_name: str
    user_email: str
    user_role: str
    subject: str
    message: str
    is_read: bool
    created_at: str

# ---------- Helpers ----------
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def serialize_user(u: dict) -> dict:
    return {
        "id": u["id"],
        "name": u["name"],
        "email": u["email"],
        "role": u["role"],
        "phone": u.get("phone"),
        "created_at": u["created_at"],
    }

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> dict:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=401, detail="غير مصرح")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="انتهت صلاحية الجلسة")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="رمز غير صالح")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="المستخدم غير موجود")
    return user

async def require_mechanic(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "mechanic":
        raise HTTPException(status_code=403, detail="هذا الإجراء مخصص للميكانيكيين فقط")
    return user

async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="صلاحية الأدمن مطلوبة")
    return user

# ---------- Auth ----------
@api.post("/auth/register", response_model=AuthResponse)
async def register(body: UserCreate):
    if body.role not in ("customer", "mechanic"):
        raise HTTPException(status_code=400, detail="الدور غير صالح")
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="البريد الإلكتروني مسجل مسبقًا")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "name": body.name,
        "email": email,
        "password_hash": hash_password(body.password),
        "role": body.role,
        "phone": body.phone or "",
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = create_token(uid, email, body.role)
    return {"token": token, "user": serialize_user(doc)}

@api.post("/auth/login", response_model=AuthResponse)
async def login(body: UserLogin):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="بيانات الدخول غير صحيحة")
    token = create_token(user["id"], email, user["role"])
    return {"token": token, "user": serialize_user(user)}

@api.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return serialize_user(user)

# ---------- Mechanics ----------
async def mechanic_doc_with_rating(doc: dict) -> dict:
    reviews = await db.reviews.find({"mechanic_id": doc["id"]}, {"_id": 0}).to_list(1000)
    count = len(reviews)
    rating = round(sum(r["rating"] for r in reviews) / count, 1) if count else 0.0
    doc["rating"] = rating
    doc["reviews_count"] = count
    return doc

@api.get("/mechanics", response_model=List[MechanicShopOut])
async def list_mechanics(q: Optional[str] = None, city: Optional[str] = None):
    query = {}
    if q:
        query["$or"] = [
            {"shop_name": {"$regex": q, "$options": "i"}},
            {"specialty": {"$regex": q, "$options": "i"}},
        ]
    if city:
        query["city"] = city
    docs = await db.mechanics.find(query, {"_id": 0}).to_list(500)
    return [await mechanic_doc_with_rating(d) for d in docs]

@api.get("/mechanics/{mech_id}", response_model=MechanicShopOut)
async def get_mechanic(mech_id: str):
    doc = await db.mechanics.find_one({"id": mech_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="الميكانيكي غير موجود")
    return await mechanic_doc_with_rating(doc)

@api.post("/mechanics/shop", response_model=MechanicShopOut)
async def upsert_shop(body: MechanicShopCreate, user: dict = Depends(require_mechanic)):
    existing = await db.mechanics.find_one({"user_id": user["id"]}, {"_id": 0})
    if existing:
        update = {
            "shop_name": body.shop_name,
            "specialty": body.specialty,
            "city": body.city,
            "address": body.address or "",
            "bio": body.bio or "",
            "lat": body.lat,
            "lng": body.lng,
        }
        if body.avatar_base64:
            update["avatar_base64"] = body.avatar_base64
        await db.mechanics.update_one({"id": existing["id"]}, {"$set": update})
        doc = await db.mechanics.find_one({"id": existing["id"]}, {"_id": 0})
    else:
        mid = str(uuid.uuid4())
        doc = {
            "id": mid,
            "user_id": user["id"],
            "owner_name": user["name"],
            "phone": user.get("phone", ""),
            "shop_name": body.shop_name,
            "specialty": body.specialty,
            "city": body.city,
            "address": body.address or "",
            "bio": body.bio or "",
            "avatar_base64": body.avatar_base64 or "",
            "lat": body.lat,
            "lng": body.lng,
            "created_at": now_iso(),
        }
        await db.mechanics.insert_one(doc)
        doc.pop("_id", None)
    return await mechanic_doc_with_rating(doc)

@api.get("/mechanics/me/shop", response_model=Optional[MechanicShopOut])
async def my_shop(user: dict = Depends(require_mechanic)):
    doc = await db.mechanics.find_one({"user_id": user["id"]}, {"_id": 0})
    if not doc:
        return None
    return await mechanic_doc_with_rating(doc)

# ---------- Blue Badge Subscription ----------
PLAN_PRICES = {"monthly": 2.0, "semi": 10.0}
PLAN_MONTHS = {"monthly": 1, "semi": 6}
DEFAULT_ZAINCASH = os.environ.get("ZAINCASH_NUMBER", "07700000000")

# ---------- App Settings (admin-managed, DB-stored) ----------
SETTINGS_ID = "app_settings"

async def get_settings() -> dict:
    doc = await db.settings.find_one({"id": SETTINGS_ID}, {"_id": 0})
    if not doc:
        doc = {
            "id": SETTINGS_ID,
            "zaincash_number": DEFAULT_ZAINCASH,
            "payment_note": "أرسل المبلغ عبر زين كاش، ثم أرفق وصل التحويل.",
            "support_email": "admin@gb.com",
            "updated_at": now_iso(),
        }
        await db.settings.insert_one(doc)
        doc.pop("_id", None)
    return doc

@api.get("/admin/settings")
async def admin_get_settings(user: dict = Depends(require_admin)):
    return await get_settings()

@api.patch("/admin/settings")
async def admin_update_settings(body: dict, user: dict = Depends(require_admin)):
    allowed_fields = {"zaincash_number", "payment_note", "support_email"}
    updates: dict = {}
    for k, v in (body or {}).items():
        if k in allowed_fields and isinstance(v, str):
            updates[k] = v.strip()
    if not updates:
        raise HTTPException(status_code=400, detail="لا توجد حقول صالحة للتحديث")
    # zaincash sanity: digits/space/+ only, 6-15 chars
    if "zaincash_number" in updates:
        n = updates["zaincash_number"]
        digits = "".join(c for c in n if c.isdigit())
        if len(digits) < 6 or len(digits) > 15:
            raise HTTPException(status_code=400, detail="رقم زين كاش غير صالح")
    updates["updated_at"] = now_iso()
    await get_settings()  # ensure exists
    await db.settings.update_one({"id": SETTINGS_ID}, {"$set": updates})
    return await get_settings()

async def notify_user(user_id: str, ntype: str, title: str, body: str) -> None:
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "type": ntype,
        "title": title,
        "body": body,
        "is_read": False,
        "created_at": now_iso(),
    })

@api.post("/mechanics/subscribe", response_model=MechanicShopOut)
async def subscribe_blue(body: SubscribeBody, user: dict = Depends(require_mechanic)):
    if body.plan not in PLAN_PRICES:
        raise HTTPException(status_code=400, detail="خطة غير صالحة")
    shop = await db.mechanics.find_one({"user_id": user["id"]}, {"_id": 0})
    if not shop:
        raise HTTPException(status_code=400, detail="يجب تسجيل الورشة أولاً")
    # Create a payment record tied to this subscription attempt
    pay_id = str(uuid.uuid4())
    payment = {
        "id": pay_id,
        "mechanic_id": shop["id"],
        "mechanic_user_id": user["id"],
        "mechanic_name": shop.get("shop_name", user.get("name", "")),
        "mechanic_phone": user.get("phone", ""),
        "plan": body.plan,
        "amount": PLAN_PRICES[body.plan],
        "currency": "USD",
        "status": "pending",
        "receipt_base64": body.receipt_base64 or "",
        "note": body.note or "",
        "created_at": now_iso(),
        "approved_at": None,
    }
    await db.payments.insert_one(payment)
    await db.mechanics.update_one(
        {"id": shop["id"]},
        {"$set": {
            "subscription_plan": body.plan,
            "subscription_status": "pending",
            "subscription_requested_at": now_iso(),
            "last_payment_id": pay_id,
        }}
    )
    doc = await db.mechanics.find_one({"id": shop["id"]}, {"_id": 0})
    return await mechanic_doc_with_rating(doc)

@api.get("/payments/info")
async def payment_info(user: dict = Depends(get_current_user)):
    return {
        "zaincash_number": ZAINCASH_NUMBER,
        "plans": [
            {"id": "monthly", "title": "شهري", "price": 2.0, "currency": "USD"},
            {"id": "semi", "title": "6 أشهر", "price": 10.0, "currency": "USD"},
        ],
    }

@api.get("/admin/subscriptions", response_model=List[MechanicShopOut])
async def admin_list_subscriptions(user: dict = Depends(require_admin), status: Optional[str] = None):
    q: dict = {"subscription_plan": {"$ne": None}}
    if status:
        q["subscription_status"] = status
    docs = await db.mechanics.find(q, {"_id": 0}).sort("subscription_requested_at", -1).to_list(500)
    return [await mechanic_doc_with_rating(d) for d in docs]

@api.patch("/admin/subscriptions/{mech_id}/approve")
async def admin_approve_sub(mech_id: str, user: dict = Depends(require_admin)):
    shop = await db.mechanics.find_one({"id": mech_id}, {"_id": 0})
    if not shop:
        raise HTTPException(status_code=404, detail="غير موجود")
    months = PLAN_MONTHS.get(shop.get("subscription_plan") or "monthly", 1)
    expires = (datetime.now(timezone.utc) + timedelta(days=30 * months)).isoformat()
    await db.mechanics.update_one(
        {"id": mech_id},
        {"$set": {
            "subscription_status": "approved",
            "blue_verified": True,
            "subscription_approved_at": now_iso(),
            "subscription_expires_at": expires,
        }}
    )
    # Approve latest pending payment for this mechanic
    last_pay_id = shop.get("last_payment_id")
    if last_pay_id:
        await db.payments.update_one(
            {"id": last_pay_id},
            {"$set": {"status": "approved", "approved_at": now_iso(), "approved_by": user["id"]}}
        )
    plan_label = "6 أشهر" if shop.get("subscription_plan") == "semi" else "شهري"
    await notify_user(
        shop["user_id"],
        "subscription_approved",
        "✅ تم تفعيل العلامة الزرقاء",
        f"تم قبول اشتراكك ({plan_label}). حسابك الآن موثّق ومميّز بالعلامة الزرقاء.",
    )
    return {"ok": True}

@api.patch("/admin/subscriptions/{mech_id}/reject")
async def admin_reject_sub(mech_id: str, user: dict = Depends(require_admin)):
    shop = await db.mechanics.find_one({"id": mech_id}, {"_id": 0})
    if not shop:
        raise HTTPException(status_code=404, detail="غير موجود")
    await db.mechanics.update_one(
        {"id": mech_id},
        {"$set": {"subscription_status": "rejected", "blue_verified": False}}
    )
    last_pay_id = shop.get("last_payment_id")
    if last_pay_id:
        await db.payments.update_one(
            {"id": last_pay_id},
            {"$set": {"status": "rejected", "approved_at": now_iso(), "approved_by": user["id"]}}
        )
    await notify_user(
        shop["user_id"],
        "subscription_rejected",
        "❌ تم رفض الاشتراك",
        "للأسف تم رفض طلب الاشتراك بالعلامة الزرقاء. تواصل مع الدعم الفني لمعرفة السبب.",
    )
    return {"ok": True}

@api.patch("/admin/mechanics/{mech_id}/certified")
async def admin_toggle_certified(mech_id: str, user: dict = Depends(require_admin)):
    shop = await db.mechanics.find_one({"id": mech_id}, {"_id": 0})
    if not shop:
        raise HTTPException(status_code=404, detail="غير موجود")
    new_val = not bool(shop.get("certified"))
    await db.mechanics.update_one({"id": mech_id}, {"$set": {"certified": new_val}})
    return {"ok": True, "certified": new_val}

# ---------- Gears ----------
@api.get("/gears", response_model=List[GearOut])
async def list_gears(q: Optional[str] = None, category: Optional[str] = None, mechanic_id: Optional[str] = None):
    query = {}
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]
    if category:
        query["category"] = category
    if mechanic_id:
        query["mechanic_id"] = mechanic_id
    docs = await db.gears.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

@api.get("/gears/{gid}", response_model=GearOut)
async def get_gear(gid: str):
    doc = await db.gears.find_one({"id": gid}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="القطعة غير موجودة")
    return doc

@api.post("/gears", response_model=GearOut)
async def create_gear(body: GearCreate, user: dict = Depends(require_mechanic)):
    shop = await db.mechanics.find_one({"user_id": user["id"]}, {"_id": 0})
    if not shop:
        raise HTTPException(status_code=400, detail="يجب تسجيل المحل أولاً")
    gid = str(uuid.uuid4())
    doc = {
        "id": gid,
        "mechanic_id": shop["id"],
        "seller_name": shop["shop_name"],
        "title": body.title,
        "description": body.description,
        "price": body.price,
        "category": body.category,
        "image_base64": body.image_base64,
        "stock": body.stock,
        "created_at": now_iso(),
    }
    await db.gears.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/gears/{gid}")
async def delete_gear(gid: str, user: dict = Depends(require_mechanic)):
    shop = await db.mechanics.find_one({"user_id": user["id"]}, {"_id": 0})
    gear = await db.gears.find_one({"id": gid}, {"_id": 0})
    if not gear or not shop or gear["mechanic_id"] != shop["id"]:
        raise HTTPException(status_code=403, detail="غير مسموح")
    await db.gears.delete_one({"id": gid})
    return {"ok": True}

@api.get("/gears/mine/list", response_model=List[GearOut])
async def my_gears(user: dict = Depends(require_mechanic)):
    shop = await db.mechanics.find_one({"user_id": user["id"]}, {"_id": 0})
    if not shop:
        return []
    docs = await db.gears.find({"mechanic_id": shop["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

# ---------- Reviews ----------
@api.get("/mechanics/{mech_id}/reviews", response_model=List[ReviewOut])
async def list_reviews(mech_id: str):
    docs = await db.reviews.find({"mechanic_id": mech_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

@api.post("/mechanics/{mech_id}/reviews", response_model=ReviewOut)
async def create_review(mech_id: str, body: ReviewCreate, user: dict = Depends(get_current_user)):
    if body.rating < 1 or body.rating > 5:
        raise HTTPException(status_code=400, detail="التقييم يجب أن يكون بين 1 و 5")
    mech = await db.mechanics.find_one({"id": mech_id}, {"_id": 0})
    if not mech:
        raise HTTPException(status_code=404, detail="الميكانيكي غير موجود")
    rid = str(uuid.uuid4())
    doc = {
        "id": rid,
        "mechanic_id": mech_id,
        "user_id": user["id"],
        "user_name": user["name"],
        "rating": body.rating,
        "comment": body.comment,
        "created_at": now_iso(),
    }
    await db.reviews.insert_one(doc)
    doc.pop("_id", None)
    return doc

# ---------- Orders ----------
@api.post("/orders", response_model=OrderOut)
async def create_order(body: OrderCreate, user: dict = Depends(get_current_user)):
    gear = await db.gears.find_one({"id": body.gear_id}, {"_id": 0})
    if not gear:
        raise HTTPException(status_code=404, detail="القطعة غير موجودة")
    oid = str(uuid.uuid4())
    doc = {
        "id": oid,
        "gear_id": gear["id"],
        "gear_title": gear["title"],
        "buyer_id": user["id"],
        "buyer_name": user["name"],
        "quantity": body.quantity,
        "total": gear["price"] * body.quantity,
        "address": body.address,
        "phone": body.phone,
        "status": "pending",
        "created_at": now_iso(),
    }
    await db.orders.insert_one(doc)
    doc.pop("_id", None)
    return doc

# ---------- Notifications ----------
@api.get("/notifications/mine", response_model=List[NotificationOut])
async def my_notifications(user: dict = Depends(get_current_user)):
    docs = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs

@api.get("/notifications/unread-count")
async def notifications_unread_count(user: dict = Depends(get_current_user)):
    cnt = await db.notifications.count_documents({"user_id": user["id"], "is_read": False})
    return {"count": cnt}

@api.patch("/notifications/{nid}/read")
async def mark_notification_read(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": nid, "user_id": user["id"]}, {"$set": {"is_read": True}})
    return {"ok": True}

@api.patch("/notifications/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"], "is_read": False}, {"$set": {"is_read": True}})
    return {"ok": True}

# ---------- Payments (admin + user) ----------
@api.get("/payments/mine", response_model=List[PaymentOut])
async def my_payments(user: dict = Depends(require_mechanic)):
    docs = await db.payments.find({"mechanic_user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    # remove base64 in list view to keep response small — detail via /payments/{id}
    for d in docs:
        d["receipt_base64"] = "(available)" if d.get("receipt_base64") else ""
    return docs

@api.get("/admin/payments", response_model=List[PaymentOut])
async def admin_list_payments(user: dict = Depends(require_admin), status: Optional[str] = None):
    q: dict = {}
    if status:
        q["status"] = status
    docs = await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

@api.get("/admin/payments/{pid}", response_model=PaymentOut)
async def admin_get_payment(pid: str, user: dict = Depends(require_admin)):
    doc = await db.payments.find_one({"id": pid}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="غير موجود")
    return doc

# ---------- Admin: Users & Content Management ----------
@api.get("/admin/users")
async def admin_list_users(user: dict = Depends(require_admin), role: Optional[str] = None, q: Optional[str] = None):
    query: dict = {}
    if role:
        query["role"] = role
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
            {"phone": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(1000)
    return docs

@api.patch("/admin/users/{uid}/ban")
async def admin_ban_user(uid: str, user: dict = Depends(require_admin)):
    target = await db.users.find_one({"id": uid}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    if target.get("role") == "admin":
        raise HTTPException(status_code=400, detail="لا يمكن حظر حساب الأدمن")
    new_val = not bool(target.get("banned"))
    await db.users.update_one({"id": uid}, {"$set": {"banned": new_val}})
    return {"ok": True, "banned": new_val}

@api.delete("/admin/users/{uid}")
async def admin_delete_user(uid: str, user: dict = Depends(require_admin)):
    target = await db.users.find_one({"id": uid}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="غير موجود")
    if target.get("role") == "admin":
        raise HTTPException(status_code=400, detail="لا يمكن حذف حساب الأدمن")
    await db.users.delete_one({"id": uid})
    # Clean up related data
    await db.mechanics.delete_many({"user_id": uid})
    await db.gears.delete_many({"mechanic_user_id": uid})
    await db.notifications.delete_many({"user_id": uid})
    await db.support.delete_many({"user_id": uid})
    return {"ok": True}

@api.get("/admin/orders")
async def admin_list_orders(user: dict = Depends(require_admin), status: Optional[str] = None):
    q: dict = {}
    if status:
        q["status"] = status
    docs = await db.orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs

@api.patch("/admin/orders/{oid}/status")
async def admin_update_order_status(oid: str, body: dict, user: dict = Depends(require_admin)):
    new_status = body.get("status")
    if new_status not in ("pending", "confirmed", "delivered", "cancelled"):
        raise HTTPException(status_code=400, detail="حالة غير صالحة")
    r = await db.orders.update_one({"id": oid}, {"$set": {"status": new_status}})
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")
    return {"ok": True}

@api.delete("/admin/gears/{gid}")
async def admin_delete_gear(gid: str, user: dict = Depends(require_admin)):
    await db.gears.delete_one({"id": gid})
    return {"ok": True}

@api.delete("/admin/mechanics/{mid}")
async def admin_delete_mechanic_shop(mid: str, user: dict = Depends(require_admin)):
    await db.mechanics.delete_one({"id": mid})
    await db.gears.delete_many({"mechanic_id": mid})
    return {"ok": True}

@api.get("/admin/mechanics")
async def admin_list_mechanics(user: dict = Depends(require_admin)):
    docs = await db.mechanics.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [await mechanic_doc_with_rating(d) for d in docs]

@api.get("/orders/mine", response_model=List[OrderOut])
async def my_orders(user: dict = Depends(get_current_user)):
    docs = await db.orders.find({"buyer_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

# ---------- Support (user) ----------
@api.post("/support", response_model=SupportOut)
async def submit_support(body: SupportCreate, user: dict = Depends(get_current_user)):
    if not body.message.strip():
        raise HTTPException(status_code=400, detail="الرسالة فارغة")
    sid = str(uuid.uuid4())
    doc = {
        "id": sid,
        "user_id": user["id"],
        "user_name": user.get("name", ""),
        "user_email": user.get("email", ""),
        "user_role": user.get("role", ""),
        "subject": body.subject or "بدون عنوان",
        "message": body.message.strip(),
        "is_read": False,
        "created_at": now_iso(),
    }
    await db.support.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/support/mine", response_model=List[SupportOut])
async def my_support(user: dict = Depends(get_current_user)):
    docs = await db.support.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs

# ---------- Admin ----------
@api.get("/admin/support", response_model=List[SupportOut])
async def admin_list_support(user: dict = Depends(require_admin), only_unread: Optional[bool] = False):
    q = {"is_read": False} if only_unread else {}
    docs = await db.support.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs

@api.patch("/admin/support/{sid}/read")
async def admin_mark_read(sid: str, user: dict = Depends(require_admin)):
    r = await db.support.update_one({"id": sid}, {"$set": {"is_read": True}})
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="الرسالة غير موجودة")
    return {"ok": True}

@api.delete("/admin/support/{sid}")
async def admin_delete_support(sid: str, user: dict = Depends(require_admin)):
    await db.support.delete_one({"id": sid})
    return {"ok": True}

@api.get("/admin/stats")
async def admin_stats(user: dict = Depends(require_admin)):
    users_total = await db.users.count_documents({})
    customers = await db.users.count_documents({"role": "customer"})
    mechanics = await db.users.count_documents({"role": "mechanic"})
    shops = await db.mechanics.count_documents({})
    gears = await db.gears.count_documents({})
    orders = await db.orders.count_documents({})
    support_unread = await db.support.count_documents({"is_read": False})
    return {
        "users_total": users_total,
        "customers": customers,
        "mechanics": mechanics,
        "shops": shops,
        "gears": gears,
        "orders": orders,
        "support_unread": support_unread,
    }

# ---------- Health / Seed ----------
@api.get("/")
async def root():
    return {"message": "GB عالم الثقة API", "status": "ok"}

SEED_MECHANICS = [
    {
        "email": "ahmed.mech@demo.com",
        "password": "demo1234",
        "name": "أحمد الخالدي",
        "phone": "+966500000001",
        "shop_name": "ورشة الخالدي للسيارات",
        "specialty": "ميكانيكا عامة ومحركات",
        "city": "الرياض",
        "address": "حي العليا، شارع الملك فهد",
        "bio": "خبرة أكثر من 15 سنة في إصلاح جميع أنواع المحركات.",
        "avatar": "https://images.pexels.com/photos/8985916/pexels-photo-8985916.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "lat": 24.7136, "lng": 46.6753,
    },
    {
        "email": "salem.mech@demo.com",
        "password": "demo1234",
        "name": "سالم العتيبي",
        "phone": "+966500000002",
        "shop_name": "مركز النخبة للصيانة",
        "specialty": "كهرباء وتكييف السيارات",
        "city": "جدة",
        "address": "شارع التحلية",
        "bio": "متخصصون في تشخيص وإصلاح كهرباء السيارات الحديثة.",
        "avatar": "https://images.pexels.com/photos/7018501/pexels-photo-7018501.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "lat": 21.5433, "lng": 39.1728,
    },
    {
        "email": "faisal.mech@demo.com",
        "password": "demo1234",
        "name": "فيصل الدوسري",
        "phone": "+966500000003",
        "shop_name": "ورشة الفيصل للكوشوكات",
        "specialty": "إطارات وميزان وفرامل",
        "city": "الدمام",
        "address": "طريق الملك عبدالله",
        "bio": "خدمة سريعة واحترافية لكل ما يخص الإطارات والفرامل.",
        "avatar": "https://images.pexels.com/photos/10490609/pexels-photo-10490609.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "lat": 26.4207, "lng": 50.0888,
    },
]

SEED_GEARS = [
    {
        "title": "فلتر زيت أصلي",
        "description": "فلتر زيت عالي الجودة مناسب لمعظم السيارات اليابانية.",
        "price": 45.0,
        "category": "فلاتر",
        "image": "https://images.pexels.com/photos/1409999/pexels-photo-1409999.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "stock": 20,
    },
    {
        "title": "بطارية 70 أمبير",
        "description": "بطارية سيارة 70 أمبير بضمان سنتين، تشغيل قوي في جميع الأجواء.",
        "price": 420.0,
        "category": "بطاريات",
        "image": "https://images.pexels.com/photos/2027045/pexels-photo-2027045.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "stock": 10,
    },
    {
        "title": "طقم فحمات فرامل أمامية",
        "description": "فحمات فرامل سيراميك عالية الأداء مع تشتت حراري ممتاز.",
        "price": 180.0,
        "category": "فرامل",
        "image": "https://images.pexels.com/photos/1409999/pexels-photo-1409999.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "stock": 15,
    },
    {
        "title": "زيت محرك 5W-30 (4 لتر)",
        "description": "زيت سينثتك بالكامل 5W-30 يحافظ على المحرك في أفضل حالاته.",
        "price": 150.0,
        "category": "زيوت",
        "image": "https://images.pexels.com/photos/2027045/pexels-photo-2027045.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "stock": 30,
    },
    {
        "title": "شمعات احتراق إيريديوم",
        "description": "طقم 4 شمعات إيريديوم لعمر طويل وأداء أفضل للمحرك.",
        "price": 220.0,
        "category": "محرك",
        "image": "https://images.pexels.com/photos/1409999/pexels-photo-1409999.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "stock": 12,
    },
    {
        "title": "مساحات زجاج أمامي",
        "description": "مساحات سيليكون ناعمة ومقاومة للحرارة، تركيب سهل.",
        "price": 85.0,
        "category": "إكسسوارات",
        "image": "https://images.pexels.com/photos/2027045/pexels-photo-2027045.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "stock": 25,
    },
]

async def fetch_base64(url: str) -> str:
    try:
        import httpx, base64
        async with httpx.AsyncClient(timeout=15) as c:
            r = await c.get(url)
            if r.status_code == 200:
                return f"data:image/jpeg;base64,{base64.b64encode(r.content).decode()}"
    except Exception as e:
        logger.warning(f"image fetch failed: {e}")
    return ""

async def seed_data():
    await db.users.create_index("email", unique=True)

    # Owner/Admin account
    admin_email = "admin@gb.com"
    if not await db.users.find_one({"email": admin_email}):
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "name": "مالك GB عالم الثقة",
            "email": admin_email,
            "password_hash": hash_password("gbAdmin2026"),
            "role": "admin",
            "phone": "",
            "created_at": now_iso(),
        })

    # demo customer
    demo_cust_email = "customer@demo.com"
    if not await db.users.find_one({"email": demo_cust_email}):
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "name": "عميل تجريبي",
            "email": demo_cust_email,
            "password_hash": hash_password("demo1234"),
            "role": "customer",
            "phone": "+966511111111",
            "created_at": now_iso(),
        })

    for m in SEED_MECHANICS:
        existing = await db.users.find_one({"email": m["email"]})
        if existing:
            user_id = existing["id"]
        else:
            user_id = str(uuid.uuid4())
            await db.users.insert_one({
                "id": user_id,
                "name": m["name"],
                "email": m["email"],
                "password_hash": hash_password(m["password"]),
                "role": "mechanic",
                "phone": m["phone"],
                "created_at": now_iso(),
            })
        shop = await db.mechanics.find_one({"user_id": user_id})
        if not shop:
            avatar_b64 = await fetch_base64(m["avatar"])
            mid = str(uuid.uuid4())
            await db.mechanics.insert_one({
                "id": mid,
                "user_id": user_id,
                "owner_name": m["name"],
                "phone": m["phone"],
                "shop_name": m["shop_name"],
                "specialty": m["specialty"],
                "city": m["city"],
                "address": m["address"],
                "bio": m["bio"],
                "avatar_base64": avatar_b64,
                "lat": m.get("lat"),
                "lng": m.get("lng"),
                "created_at": now_iso(),
            })
        else:
            # backfill lat/lng if missing
            if shop.get("lat") is None or shop.get("lng") is None:
                await db.mechanics.update_one(
                    {"id": shop["id"]},
                    {"$set": {"lat": m.get("lat"), "lng": m.get("lng")}},
                )

    # Seed gears — attach to first mechanic
    gears_count = await db.gears.count_documents({})
    if gears_count == 0:
        first_shop = await db.mechanics.find_one({}, {"_id": 0})
        for i, g in enumerate(SEED_GEARS):
            image_b64 = await fetch_base64(g["image"])
            # distribute among shops
            shops = await db.mechanics.find({}, {"_id": 0}).to_list(10)
            shop = shops[i % len(shops)] if shops else first_shop
            await db.gears.insert_one({
                "id": str(uuid.uuid4()),
                "mechanic_id": shop["id"] if shop else None,
                "seller_name": shop["shop_name"] if shop else "متجر GB",
                "title": g["title"],
                "description": g["description"],
                "price": g["price"],
                "category": g["category"],
                "image_base64": image_b64,
                "stock": g["stock"],
                "created_at": now_iso(),
            })

    # seed reviews
    reviews_count = await db.reviews.count_documents({})
    if reviews_count == 0:
        mechs = await db.mechanics.find({}, {"_id": 0}).to_list(10)
        sample_reviews = [
            (5, "خدمة ممتازة وسعر مناسب، أنصح بالتعامل."),
            (4, "شغل نظيف وسريع، شكراً."),
            (5, "فني محترف ويشرح المشكلة بوضوح."),
        ]
        for mech in mechs:
            for rating, comment in sample_reviews:
                await db.reviews.insert_one({
                    "id": str(uuid.uuid4()),
                    "mechanic_id": mech["id"],
                    "user_id": "seed",
                    "user_name": "مستخدم موثّق",
                    "rating": rating,
                    "comment": comment,
                    "created_at": now_iso(),
                })
    logger.info("Seed complete")

@app.on_event("startup")
async def on_start():
    await seed_data()

app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

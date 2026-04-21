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

@api.get("/orders/mine", response_model=List[OrderOut])
async def my_orders(user: dict = Depends(get_current_user)):
    docs = await db.orders.find({"buyer_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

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
                "created_at": now_iso(),
            })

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

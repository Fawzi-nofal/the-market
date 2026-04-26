CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ── Categories ──────────────────────────────────────────────
CREATE TABLE categories (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id  UUID REFERENCES categories(id),
  slug       VARCHAR(100) UNIQUE NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE
);

-- ── Products ────────────────────────────────────────────────
CREATE TABLE products (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sku                 VARCHAR(100) UNIQUE NOT NULL,
  barcode             VARCHAR(50),
  category_id         UUID REFERENCES categories(id),
  price_ils           NUMERIC(10,2) NOT NULL,
  price_usd           NUMERIC(10,2),
  stock_qty           INT NOT NULL DEFAULT 0,
  low_stock_threshold INT NOT NULL DEFAULT 10,
  is_organic          BOOLEAN NOT NULL DEFAULT FALSE,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  image_url           TEXT,
  weight_grams        INT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_active   ON products(is_active);

-- ── Translations ────────────────────────────────────────────
CREATE TABLE translations (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('product','category')),
  entity_id   UUID NOT NULL,
  lang        CHAR(2) NOT NULL CHECK (lang IN ('en','he','ar')),
  field       VARCHAR(50) NOT NULL CHECK (field IN ('name','description')),
  value       TEXT NOT NULL,
  UNIQUE (entity_type, entity_id, lang, field)
);
CREATE INDEX idx_translations_lookup ON translations(entity_id, lang);
CREATE INDEX idx_translations_search ON translations USING gin(value gin_trgm_ops);

-- ── Users ───────────────────────────────────────────────────
CREATE TABLE users (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email            VARCHAR(255) UNIQUE NOT NULL,
  password_hash    TEXT NOT NULL,
  phone            VARCHAR(20),
  first_name       VARCHAR(100),
  last_name        VARCHAR(100),
  role             VARCHAR(20) NOT NULL DEFAULT 'customer'
                   CHECK (role IN ('customer','super_admin','inventory','support')),
  preferred_lang   CHAR(2) NOT NULL DEFAULT 'en'
                   CHECK (preferred_lang IN ('en','he','ar')),
  loyalty_points   INT NOT NULL DEFAULT 0,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_email ON users(email);

-- ── User Addresses ──────────────────────────────────────────
CREATE TABLE user_addresses (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label        VARCHAR(50),
  address_line TEXT NOT NULL,
  city         VARCHAR(100),
  lat          NUMERIC(9,6),
  lng          NUMERIC(9,6),
  is_default   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Refresh Tokens ──────────────────────────────────────────
CREATE TABLE refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Coupons ─────────────────────────────────────────────────
CREATE TABLE coupons (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code          VARCHAR(32) UNIQUE NOT NULL,
  type          VARCHAR(10) NOT NULL CHECK (type IN ('percent','fixed','bogo')),
  value         NUMERIC(5,2),
  min_order_ils NUMERIC(10,2) NOT NULL DEFAULT 0,
  usage_limit   INT,
  used_count    INT NOT NULL DEFAULT 0,
  expires_at    TIMESTAMPTZ,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Orders ──────────────────────────────────────────────────
CREATE TABLE orders (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES users(id),
  address_id          UUID REFERENCES user_addresses(id),
  coupon_id           UUID REFERENCES coupons(id),
  status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','paid','packing','shipped','delivered','cancelled')),
  subtotal_ils        NUMERIC(10,2) NOT NULL,
  discount_ils        NUMERIC(10,2) NOT NULL DEFAULT 0,
  delivery_fee_ils    NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_ils           NUMERIC(10,2) NOT NULL,
  currency            CHAR(3) NOT NULL DEFAULT 'ILS',
  delivery_slot_start TIMESTAMPTZ,
  delivery_slot_end   TIMESTAMPTZ,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_user    ON orders(user_id);
CREATE INDEX idx_orders_status  ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at DESC);

-- ── Order Items ─────────────────────────────────────────────
CREATE TABLE order_items (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id   UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  quantity   INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- ── Wishlists ───────────────────────────────────────────────
CREATE TABLE wishlists (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

-- ── updated_at trigger ──────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER orders_updated_at   BEFORE UPDATE ON orders   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER users_updated_at    BEFORE UPDATE ON users    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ════════════════════════════════════════════════════════════
-- SEED DATA
-- ════════════════════════════════════════════════════════════

INSERT INTO categories (id, slug, sort_order) VALUES
  ('11111111-0000-0000-0000-000000000001', 'dairy-eggs',  1),
  ('11111111-0000-0000-0000-000000000002', 'bakery',      2),
  ('11111111-0000-0000-0000-000000000003', 'dry-food',    3),
  ('11111111-0000-0000-0000-000000000004', 'beverages',   4),
  ('11111111-0000-0000-0000-000000000005', 'snacks',      5),
  ('11111111-0000-0000-0000-000000000006', 'frozen',      6),
  ('11111111-0000-0000-0000-000000000007', 'cleaning',    7),
  ('11111111-0000-0000-0000-000000000008', 'sales',       8),
  ('11111111-0000-0000-0000-000000000009', 'new',         9),
  ('11111111-0000-0000-0000-000000000010', 'bestsellers', 10);

INSERT INTO translations (entity_type, entity_id, lang, field, value) VALUES
  ('category','11111111-0000-0000-0000-000000000001','en','name','Dairy & Eggs'),
  ('category','11111111-0000-0000-0000-000000000001','he','name','מוצרי חלב וביצים'),
  ('category','11111111-0000-0000-0000-000000000001','ar','name','ألبان وبيض'),
  ('category','11111111-0000-0000-0000-000000000002','en','name','Bread & Bakery'),
  ('category','11111111-0000-0000-0000-000000000002','he','name','לחם ומאפים'),
  ('category','11111111-0000-0000-0000-000000000002','ar','name','خبز ومخبوزات'),
  ('category','11111111-0000-0000-0000-000000000003','en','name','Dry Food'),
  ('category','11111111-0000-0000-0000-000000000003','he','name','מזון יבש'),
  ('category','11111111-0000-0000-0000-000000000003','ar','name','طعام جاف'),
  ('category','11111111-0000-0000-0000-000000000004','en','name','Beverages'),
  ('category','11111111-0000-0000-0000-000000000004','he','name','שתייה'),
  ('category','11111111-0000-0000-0000-000000000004','ar','name','مشروبات'),
  ('category','11111111-0000-0000-0000-000000000005','en','name','Snacks & Sweets'),
  ('category','11111111-0000-0000-0000-000000000005','he','name','חטיפים ומתוקים'),
  ('category','11111111-0000-0000-0000-000000000005','ar','name','وجبات خفيفة وحلويات'),
  ('category','11111111-0000-0000-0000-000000000006','en','name','Frozen'),
  ('category','11111111-0000-0000-0000-000000000006','he','name','קפואים'),
  ('category','11111111-0000-0000-0000-000000000006','ar','name','مجمدات'),
  ('category','11111111-0000-0000-0000-000000000007','en','name','Cleaning & Hygiene'),
  ('category','11111111-0000-0000-0000-000000000007','he','name','ניקיון וטואלטיקה'),
  ('category','11111111-0000-0000-0000-000000000007','ar','name','نظافة وعناية'),
  ('category','11111111-0000-0000-0000-000000000008','en','name','🔥 Sales'),
  ('category','11111111-0000-0000-0000-000000000008','he','name','🔥 מבצעים'),
  ('category','11111111-0000-0000-0000-000000000008','ar','name','🔥 عروض'),
  ('category','11111111-0000-0000-0000-000000000009','en','name','🆕 New'),
  ('category','11111111-0000-0000-0000-000000000009','he','name','🆕 חדש'),
  ('category','11111111-0000-0000-0000-000000000009','ar','name','🆕 جديد'),
  ('category','11111111-0000-0000-0000-000000000010','en','name','🏆 Best Sellers'),
  ('category','11111111-0000-0000-0000-000000000010','he','name','🏆 הנמכרים ביותר'),
  ('category','11111111-0000-0000-0000-000000000010','ar','name','🏆 الأكثر مبيعاً');

INSERT INTO products (id, sku, category_id, price_ils, price_usd, stock_qty, low_stock_threshold, is_organic) VALUES
  ('22222222-0000-0000-0000-000000000001','AVO-001','11111111-0000-0000-0000-000000000008',14.90,4.10,45,10,true),
  ('22222222-0000-0000-0000-000000000002','STR-002','11111111-0000-0000-0000-000000000008',18.50,5.10,8,15,false),
  ('22222222-0000-0000-0000-000000000003','MLK-003','11111111-0000-0000-0000-000000000001',8.90,2.45,120,20,false),
  ('22222222-0000-0000-0000-000000000004','BRD-004','11111111-0000-0000-0000-000000000002',22.00,6.05,5,10,false),
  ('22222222-0000-0000-0000-000000000005','GDA-005','11111111-0000-0000-0000-000000000001',32.90,9.05,62,15,false),
  ('22222222-0000-0000-0000-000000000006','BRC-006','11111111-0000-0000-0000-000000000009',12.50,3.44,0,10,true),
  ('22222222-0000-0000-0000-000000000007','GRP-007','11111111-0000-0000-0000-000000000010',16.90,4.65,33,10,false),
  ('22222222-0000-0000-0000-000000000008','CAR-008','11111111-0000-0000-0000-000000000010',7.90,2.17,88,20,true),
  ('22222222-0000-0000-0000-000000000009','EGG-009','11111111-0000-0000-0000-000000000001',19.90,5.48,54,15,false),
  ('22222222-0000-0000-0000-000000000010','OJU-010','11111111-0000-0000-0000-000000000004',11.50,3.16,40,10,false),
  ('22222222-0000-0000-0000-000000000011','TOM-011','11111111-0000-0000-0000-000000000009',9.90,2.72,70,20,true),
  ('22222222-0000-0000-0000-000000000012','CHK-012','11111111-0000-0000-0000-000000000010',45.00,12.38,22,8,false);

INSERT INTO translations (entity_type, entity_id, lang, field, value) VALUES
  ('product','22222222-0000-0000-0000-000000000001','en','name','Avocado Pack'),
  ('product','22222222-0000-0000-0000-000000000001','he','name','אבוקדו'),
  ('product','22222222-0000-0000-0000-000000000001','ar','name','أفوكادو'),
  ('product','22222222-0000-0000-0000-000000000001','en','description','Fresh ripe avocados, perfect for salads and guacamole'),
  ('product','22222222-0000-0000-0000-000000000001','he','description','אבוקדו טרי ובשל, מושלם לסלטים וגואקמולה'),
  ('product','22222222-0000-0000-0000-000000000001','ar','description','أفوكادو طازج ناضج، مثالي للسلطات والجواكامولي'),

  ('product','22222222-0000-0000-0000-000000000002','en','name','Strawberries 250g'),
  ('product','22222222-0000-0000-0000-000000000002','he','name','תותים 250 גרם'),
  ('product','22222222-0000-0000-0000-000000000002','ar','name','فراولة 250 جرام'),
  ('product','22222222-0000-0000-0000-000000000002','en','description','Sweet fresh strawberries, picked daily'),
  ('product','22222222-0000-0000-0000-000000000002','he','description','תותים טריים ומתוקים, נקטפים מדי יום'),
  ('product','22222222-0000-0000-0000-000000000002','ar','description','فراولة طازجة حلوة، تُقطف يومياً'),

  ('product','22222222-0000-0000-0000-000000000003','en','name','Whole Milk 3%'),
  ('product','22222222-0000-0000-0000-000000000003','he','name','חלב מלא 3%'),
  ('product','22222222-0000-0000-0000-000000000003','ar','name','حليب كامل 3٪'),
  ('product','22222222-0000-0000-0000-000000000003','en','description','Fresh whole milk, 1 liter'),
  ('product','22222222-0000-0000-0000-000000000003','he','description','חלב מלא טרי, ליטר אחד'),
  ('product','22222222-0000-0000-0000-000000000003','ar','description','حليب طازج كامل الدسم، لتر واحد'),

  ('product','22222222-0000-0000-0000-000000000004','en','name','Sourdough Bread'),
  ('product','22222222-0000-0000-0000-000000000004','he','name','לחם מחמצת'),
  ('product','22222222-0000-0000-0000-000000000004','ar','name','خبز العجين المخمر'),
  ('product','22222222-0000-0000-0000-000000000004','en','description','Artisan sourdough, baked fresh daily'),
  ('product','22222222-0000-0000-0000-000000000004','he','description','לחם מחמצת אומן, נאפה טרי מדי יום'),
  ('product','22222222-0000-0000-0000-000000000004','ar','description','خبز عجين مخمر حرفي، يُخبز طازجاً يومياً'),

  ('product','22222222-0000-0000-0000-000000000005','en','name','Gouda Cheese 200g'),
  ('product','22222222-0000-0000-0000-000000000005','he','name','גאודה 200 גרם'),
  ('product','22222222-0000-0000-0000-000000000005','ar','name','جبنة جودة 200 جرام'),
  ('product','22222222-0000-0000-0000-000000000005','en','description','Mild and creamy Dutch-style gouda'),
  ('product','22222222-0000-0000-0000-000000000005','he','description','גאודה הולנדית עדינה וקרמית'),
  ('product','22222222-0000-0000-0000-000000000005','ar','description','جودة هولندية ناعمة وكريمية'),

  ('product','22222222-0000-0000-0000-000000000006','en','name','Broccoli'),
  ('product','22222222-0000-0000-0000-000000000006','he','name','ברוקולי'),
  ('product','22222222-0000-0000-0000-000000000006','ar','name','بروكلي'),
  ('product','22222222-0000-0000-0000-000000000006','en','description','Organic broccoli, rich in vitamins'),
  ('product','22222222-0000-0000-0000-000000000006','he','description','ברוקולי אורגני, עשיר בוויטמינים'),
  ('product','22222222-0000-0000-0000-000000000006','ar','description','بروكلي عضوي غني بالفيتامينات'),

  ('product','22222222-0000-0000-0000-000000000007','en','name','Red Grapes'),
  ('product','22222222-0000-0000-0000-000000000007','he','name','ענבים אדומים'),
  ('product','22222222-0000-0000-0000-000000000007','ar','name','عنب أحمر'),
  ('product','22222222-0000-0000-0000-000000000007','en','description','Sweet red grapes, seedless'),
  ('product','22222222-0000-0000-0000-000000000007','he','description','ענבים אדומים מתוקים, ללא גרעינים'),


  ('product','22222222-0000-0000-0000-000000000008','en','name','Carrots 1kg'),
  ('product','22222222-0000-0000-0000-000000000008','he','name','גזר 1 ק"ג'),
  ('product','22222222-0000-0000-0000-000000000008','ar','name','جزر 1 كجم'),
  ('product','22222222-0000-0000-0000-000000000008','en','description','Organic fresh carrots, 1 kilogram'),
  ('product','22222222-0000-0000-0000-000000000008','he','description','גזר אורגני טרי, קילוגרם אחד'),
  ('product','22222222-0000-0000-0000-000000000008','ar','description','جزر طازج عضوي، كيلوغرام واحد'),

  ('product','22222222-0000-0000-0000-000000000009','en','name','Eggs x12'),
  ('product','22222222-0000-0000-0000-000000000009','he','name','ביצים x12'),
  ('product','22222222-0000-0000-0000-000000000009','ar','name','بيض x12'),
  ('product','22222222-0000-0000-0000-000000000009','en','description','Fresh free-range eggs, pack of 12'),
  ('product','22222222-0000-0000-0000-000000000009','he','description','ביצי חופש טריות, מארז 12'),
  ('product','22222222-0000-0000-0000-000000000009','ar','description','بيض طازج من دجاج حر، عبوة 12'),

  ('product','22222222-0000-0000-0000-000000000010','en','name','Orange Juice 1L'),
  ('product','22222222-0000-0000-0000-000000000010','he','name','מיץ תפוזים 1 ליטר'),
  ('product','22222222-0000-0000-0000-000000000010','ar','name','عصير برتقال 1 لتر'),
  ('product','22222222-0000-0000-0000-000000000010','en','description','Freshly squeezed orange juice, no added sugar'),
  ('product','22222222-0000-0000-0000-000000000010','he','description','מיץ תפוזים סחוט טרי, ללא תוספת סוכר'),
  ('product','22222222-0000-0000-0000-000000000010','ar','description','عصير برتقال طازج معصور، بدون سكر مضاف'),

  ('product','22222222-0000-0000-0000-000000000011','en','name','Tomatoes 500g'),
  ('product','22222222-0000-0000-0000-000000000011','he','name','עגבניות 500 גרם'),
  ('product','22222222-0000-0000-0000-000000000011','ar','name','طماطم 500 جرام'),
  ('product','22222222-0000-0000-0000-000000000011','en','description','Organic vine tomatoes, 500g pack'),
  ('product','22222222-0000-0000-0000-000000000011','he','description','עגבניות שרי אורגניות על הגפן, 500 גרם'),
  ('product','22222222-0000-0000-0000-000000000011','ar','description','طماطم عضوية على الكرمة، عبوة 500 جرام'),

  ('product','22222222-0000-0000-0000-000000000012','en','name','Chicken Breast 1kg'),
  ('product','22222222-0000-0000-0000-000000000012','he','name','חזה עוף 1 ק"ג'),
  ('product','22222222-0000-0000-0000-000000000012','ar','name','صدر دجاج 1 كجم'),
  ('product','22222222-0000-0000-0000-000000000012','en','description','Fresh boneless chicken breast, 1kg'),
  ('product','22222222-0000-0000-0000-000000000012','he','description','חזה עוף טרי ללא עצמות, קילוגרם'),
  ('product','22222222-0000-0000-0000-000000000012','ar','description','صدر دجاج طازج بدون عظام، 1 كجم');

INSERT INTO coupons (code, type, value, min_order_ils, usage_limit, expires_at) VALUES
  ('SAVE10',  'percent', 10, 0,   100, NOW() + INTERVAL '90 days'),
  ('FRESH',   'fixed',   15, 50,  50,  NOW() + INTERVAL '30 days'),
  ('WELCOME', 'percent', 20, 0,   500, NOW() + INTERVAL '180 days');

-- Admin user: password = Admin1234!
-- ── Admin user (password = Admin1234!) ───────────────────────
INSERT INTO users (email, password_hash, first_name, last_name, role) VALUES
  ('admin@market.com',
   '$2b$12$zP9uguWdeHORaSkzN5GIROTStWrXhk.CdsGuj8z3TWQZWfp3QBpqG',
   'Super', 'Admin', 'super_admin'),
  ('customer@market.com',
   '$2b$12$zP9uguWdeHORaSkzN5GIROTStWrXhk.CdsGuj8z3TWQZWfp3QBpqG',
   'לקוח', 'דמו', 'customer');
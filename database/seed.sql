-- =============================================================================
-- ShopKart E-Commerce Platform - Development-Only Seed Data
-- =============================================================================
-- WARNING:
--   1. All data below is strictly for LOCAL DEVELOPMENT & TESTING only.
--   2. No real personal information, real emails, or production secrets are used.
--   3. Password hashes below are 60-char development-only BCrypt hashes
--      (e.g., dev placeholder hash representing "DevOnly#2026!").
--      Never reuse development passwords or hashes in staging/production.
-- =============================================================================

USE shopkart_db;

SET NAMES utf8mb4;

-- =============================================================================
-- 1. ROLES
-- =============================================================================
INSERT INTO roles (id, name, description) VALUES
  (1, 'ROLE_CUSTOMER', 'Standard storefront customer account'),
  (2, 'ROLE_ADMIN',    'Store administrator with catalog, order, and inventory access');

-- =============================================================================
-- 2. USERS (1 Dev Admin + 6 Dev Customers)
-- =============================================================================
INSERT INTO users (id, role_id, full_name, email, password_hash, phone, status, created_at) VALUES
  (1, 2, 'ShopKart Admin',  'admin@shopkart-demo.example',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (415) 555-0100', 'ACTIVE',   '2026-01-01 08:00:00'),
  (2, 1, 'Aarav Mehta',     'aarav.mehta@example.com',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (415) 555-0142', 'ACTIVE',   '2026-03-14 09:30:00'),
  (3, 1, 'Elena Rostova',   'elena.rostova@example.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (212) 555-0198', 'ACTIVE',   '2026-04-22 11:15:00'),
  (4, 1, 'Marcus Vance',    'marcus.vance@example.com',     '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (512) 555-0167', 'ACTIVE',   '2026-06-08 15:00:00'),
  (5, 1, 'Priya Nair',      'priya.nair@example.com',       '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (206) 555-0124', 'ACTIVE',   '2026-01-19 08:45:00'),
  (6, 1, 'Daniel Brooks',   'daniel.brooks@example.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (312) 555-0181', 'INACTIVE', '2026-08-03 13:10:00'),
  (7, 1, 'Sofia Alvarez',   'sofia.alvarez@example.com',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+1 (305) 555-0155', 'ACTIVE',   '2026-05-11 12:00:00');

-- =============================================================================
-- 3. ADDRESSES
-- =============================================================================
INSERT INTO addresses (id, user_id, recipient_name, phone, street, city, state, postal_code, country, is_default) VALUES
  (1, 2, 'Aarav Mehta',   '+1 (415) 555-0142', '742 Market Street, Apt 5B',    'San Francisco', 'CA', '94103', 'United States', TRUE),
  (2, 2, 'Aarav Mehta',   '+1 (415) 555-0142', '540 Howard Street, Floor 3',   'San Francisco', 'CA', '94105', 'United States', FALSE),
  (3, 3, 'Elena Rostova', '+1 (212) 555-0198', '218 Mercer Street, Suite 3A',  'New York',      'NY', '10012', 'United States', TRUE),
  (4, 4, 'Marcus Vance',  '+1 (512) 555-0167', '1408 South Congress Ave',      'Austin',        'TX', '78704', 'United States', TRUE),
  (5, 5, 'Priya Nair',    '+1 (206) 555-0124', '510 Pine Street, Floor 4',     'Seattle',       'WA', '98101', 'United States', TRUE),
  (6, 6, 'Daniel Brooks', '+1 (312) 555-0181', '900 N Michigan Ave',           'Chicago',       'IL', '60611', 'United States', TRUE),
  (7, 7, 'Sofia Alvarez', '+1 (305) 555-0155', '3301 NE 1st Ave',              'Miami',         'FL', '33137', 'United States', TRUE);

-- =============================================================================
-- 4. CATEGORIES
-- =============================================================================
INSERT INTO categories (id, name, slug, description, image_url, is_active) VALUES
  (1, 'Electronics',     'electronics',     'Headphones, laptops, smartwatches, and everyday tech.',     'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=800&q=80', TRUE),
  (2, 'Fashion',         'fashion',         'Tailored apparel, outerwear, and minimalist footwear.',     'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=800&q=80', TRUE),
  (3, 'Books',           'books',           'Design monographs, engineering classics, and fiction.',     'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80', TRUE),
  (4, 'Home Appliances', 'home-appliances', 'Espresso makers, air purifiers, and smart home living.',  'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80', TRUE),
  (5, 'Sports',          'sports',          'Training gear, running essentials, and outdoor equipment.', 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80', TRUE),
  (6, 'Accessories',     'accessories',     'Leather bags, watches, desk organizers, and travel carry.', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80', TRUE);

-- =============================================================================
-- 5. PRODUCTS (18 Catalog Items Aligned With Phase 1)
-- =============================================================================
INSERT INTO products (id, category_id, sku, name, slug, brand, short_description, description, price, original_price, specifications, is_featured, is_trending, is_active) VALUES
  (1,  1, 'SK-EL-1001', 'Aura Studio Wireless ANC Headphones',         'aura-studio-wireless-anc-headphones',      'Aura Audio',        'Active noise cancelling over-ear headphones with 40-hour battery.',        'Engineered with custom 40mm acoustic drivers and adaptive hybrid active noise cancellation, the Aura Studio headphones deliver rich studio-grade sound whether you are commuting, focusing at your desk, or flying cross-country.', 249.00, 329.00, '[{"label":"Driver Size","value":"40mm Dynamic Neodymium"},{"label":"Battery Life","value":"Up to 40 hours (ANC On)"},{"label":"Connectivity","value":"Bluetooth 5.3 + USB-C Audio"},{"label":"Weight","value":"254g"}]', TRUE,  TRUE,  TRUE),
  (2,  1, 'SK-EL-1002', 'ChronoFit Pro AMOLED Smartwatch',              'chronofit-pro-amoled-smartwatch',           'ChronoFit',         'Sapphire glass fitness and notification watch with 14-day battery.',       'Built inside a brushed titanium bezel, ChronoFit Pro tracks heart rate variability, sleep stages, GPS routes, and daily recovery with a crisp 1.43-inch AMOLED display.', 199.00, 249.00, '[{"label":"Display","value":"1.43\\" AMOLED (466x466)"},{"label":"Water Resistance","value":"5 ATM"},{"label":"Sensors","value":"Optical HR, SpO2, Dual-band GPS"},{"label":"Battery","value":"14 Days Typical Use"}]', TRUE,  FALSE, TRUE),
  (3,  1, 'SK-EL-1003', 'KeyCraft 75% Aluminum Mechanical Keyboard',    'keycraft-75-mechanical-keyboard',           'KeyCraft',          'Gasket-mounted CNC aluminum wireless mechanical keyboard.',                'Designed for tactile precision and quiet acoustics, KeyCraft 75% combines hot-swappable switches, PBT double-shot keycaps, and tri-mode wireless connectivity for Mac and Windows.', 159.00, 189.00, '[{"label":"Layout","value":"75% Compact (84 Keys)"},{"label":"Case Material","value":"Anodized 6063 Aluminum"},{"label":"Connectivity","value":"2.4GHz / Bluetooth 5.1 / USB-C"},{"label":"Hot-Swappable","value":"Yes (3-pin & 5-pin)"}]', FALSE, TRUE,  TRUE),
  (4,  1, 'SK-EL-1004', 'Lumina 4K Ultra-Sharp Portable Monitor',       'lumina-4k-portable-monitor',                'Lumina',            '15.6-inch USB-C IPS display with magnetic folio stand.',                    'Expand your workspace anywhere with 100% DCI-P3 color accuracy and single-cable USB-C power and video delivery.', 349.00, 399.00, '[{"label":"Panel","value":"15.6\\" 4K UHD IPS"},{"label":"Color Gamut","value":"100% DCI-P3"},{"label":"Ports","value":"2x USB-C, 1x Mini HDMI"},{"label":"Thickness","value":"5.8mm"}]', FALSE, FALSE, TRUE),
  (5,  2, 'SK-FA-2001', 'Nordic Wool Tailored Overcoat',                'nordic-wool-tailored-overcoat',             'Vespera',           'Structured Italian wool-blend coat for crisp seasonal layering.',          'Cut with a clean modern silhouette, the Nordic Overcoat pairs breathable brushed wool with a satin interior lining for effortless comfort over knitwear or tailoring.', 229.00, 289.00, '[{"label":"Fabric","value":"80% Virgin Wool, 20% Recycled Polyamide"},{"label":"Fit","value":"Tailored Regular"},{"label":"Care","value":"Dry Clean Only"}]', TRUE,  TRUE,  TRUE),
  (6,  2, 'SK-FA-2002', 'CloudStride Minimalist Leather Sneakers',      'cloudstride-minimalist-leather-sneakers',   'CloudStride',       'Full-grain calfskin everyday sneakers with cushioned footbed.',            'Handcrafted from supple full-grain leather with a natural rubber cup sole, CloudStride elevates casual denim and tailored trousers alike.', 138.00, 165.00, '[{"label":"Upper","value":"Full-Grain Italian Leather"},{"label":"Outsole","value":"Stitched Natural Rubber"},{"label":"Insole","value":"Dual-Density Memory Foam"}]', TRUE,  FALSE, TRUE),
  (7,  2, 'SK-FA-2003', 'Merino Ribbed Crewneck Sweater',               'merino-ribbed-crewneck-sweater',            'Vespera',           'Ultra-soft extra-fine merino knit for year-round warmth.',                 'Spun from 100% extra-fine Australian merino wool, naturally temperature-regulating and resistant to pilling.', 94.00,  NULL,   '[{"label":"Material","value":"100% Extra-Fine Merino Wool"},{"label":"Gauge","value":"7-Gauge Fisherman Rib"},{"label":"Origin","value":"Ethically Sourced Yarn"}]', FALSE, TRUE,  TRUE),
  (8,  4, 'SK-HA-3001', 'BaristaPro Precision Espresso Machine',        'baristapro-precision-espresso-machine',     'BaristaPro',        'PID temperature-controlled stainless steel espresso maker.',               'Pull cafe-quality shots at home in under 30 seconds. Features a 15-bar Italian pump, commercial 58mm portafilter, and micro-foam steam wand.', 479.00, 549.00, '[{"label":"Pump Pressure","value":"15 Bar Italian ULKA"},{"label":"Boiler","value":"PID Thermoblock System"},{"label":"Water Tank","value":"2.0L Removable"}]', TRUE,  TRUE,  TRUE),
  (9,  4, 'SK-HA-3002', 'PureAir H13 Smart HEPA Purifier',              'pureair-h13-smart-hepa-purifier',           'PureAir',           'Whisper-quiet 360-degree air purifier for rooms up to 650 sq ft.',         'Captures 99.97% of airborne dust, pollen, and pet dander with real-time laser PM2.5 sensing and an auto night mode.', 189.00, 229.00, '[{"label":"Coverage","value":"Up to 650 sq ft"},{"label":"Filter Grade","value":"True HEPA H13 + Activated Carbon"},{"label":"Noise Level","value":"21 dB (Sleep Mode)"}]', FALSE, TRUE,  TRUE),
  (10, 4, 'SK-HA-3003', 'AeroLight Cordless Stick Vacuum',              'aerolight-cordless-stick-vacuum',           'AeroLight',         'Lightweight 180AW suction cordless vacuum with LED floor head.',           'Effortlessly transitions from hardwood to deep carpet with 60-minute fade-free runtime and a 5-stage sealed filtration system.', 299.00, 359.00, '[{"label":"Runtime","value":"Up to 60 Minutes"},{"label":"Weight","value":"2.4 kg"},{"label":"Bin Capacity","value":"0.75L One-Click Empty"}]', FALSE, FALSE, TRUE),
  (11, 5, 'SK-SP-4001', 'CarbonPace Marathon Running Shoes',            'carbonpace-marathon-running-shoes',         'CarbonPace',        'Nitrogen-infused responsive foam runners built for race day.',             'Engineered mesh breathability meets high-rebound midsole cushioning to propel every stride on road and track.', 164.00, 195.00, '[{"label":"Weight","value":"218g (Men US 9)"},{"label":"Heel Drop","value":"8mm"},{"label":"Upper","value":"Monofilament Engineered Mesh"}]', TRUE,  TRUE,  TRUE),
  (12, 5, 'SK-SP-4002', 'Align Studio Cork & Natural Rubber Yoga Mat',  'align-studio-cork-yoga-mat',                'Align',             '5mm high-density non-slip cork mat with carrying strap.',                  'Antimicrobial natural cork grips even firmer during high-heat sessions while cushioned tree rubber protects joints.', 78.00,  NULL,   '[{"label":"Dimensions","value":"183cm x 66cm x 5mm"},{"label":"Material","value":"Portuguese Cork + Tree Rubber"}]', FALSE, FALSE, TRUE),
  (13, 5, 'SK-SP-4003', 'IronCore Adjustable Dumbbell Set (5-50 lb)',    'ironcore-adjustable-dumbbell-set',          'IronCore',          'Space-saving dial-select steel dumbbells for home strength.',              'Replace 10 pairs of dumbbells with one compact rack. Precision locking plates switch weights cleanly in 2 seconds.', 279.00, 329.00, '[{"label":"Weight Range","value":"5 to 50 lbs (2.5 lb increments)"},{"label":"Handle","value":"Knurled Chrome Steel"}]', FALSE, TRUE,  TRUE),
  (14, 6, 'SK-AC-5001', 'Heritage Full-Grain Leather Weekend Duffel',   'heritage-leather-weekend-duffel',           'Nomad Craft',       'Cabin-approved vegetable-tanned leather travel bag.',                      'Crafted to develop a rich patina over years of travel, with a padded 16-inch laptop sleeve, solid brass hardware, and detachable shoulder strap.', 265.00, 315.00, '[{"label":"Capacity","value":"40 Liters (Carry-On Compliant)"},{"label":"Material","value":"Full-Grain Vegetable-Tanned Leather"}]', TRUE,  FALSE, TRUE),
  (15, 6, 'SK-AC-5002', 'Solstice Automatic Minimalist Watch',          'solstice-automatic-minimalist-watch',       'Solstice',          '40mm brushed steel dress watch with sapphire crystal.',                    'Powered by a sweeping Japanese automatic movement with a 42-hour power reserve and quick-release Italian leather strap.', 310.00, 360.00, '[{"label":"Case Diameter","value":"40mm (316L Stainless Steel)"},{"label":"Crystal","value":"Anti-Reflective Sapphire"}]', TRUE,  TRUE,  TRUE),
  (16, 6, 'SK-AC-5003', 'Polarized Acetate Sunglasses',                 'polarized-acetate-sunglasses',              'Solstice',          'Hand-polished Mazzucchelli acetate frames with UV400 lenses.',            'Lightweight keyhole-bridge silhouette paired with scratch-resistant polarized CR-39 lenses for glare-free clarity.', 118.00, NULL,   '[{"label":"Frame","value":"Plant-Based Cellulose Acetate"},{"label":"Lenses","value":"Polarized UV400 CR-39"}]', FALSE, FALSE, TRUE),
  (17, 3, 'SK-BK-6001', 'Designing Modern Systems (Hardcover Edition)', 'designing-modern-systems-hardcover',        'Atelier Press',     'Comprehensive visual guide to architecture, grids, and digital craft.',    'Spanning 360 full-color archival pages, this hardcover monograph explores typography, component systems, and enduring product design.', 48.00,  58.00,  '[{"label":"Format","value":"Clothbound Hardcover, 360 Pages"},{"label":"Publisher","value":"Atelier Press"}]', FALSE, TRUE,  TRUE),
  (18, 3, 'SK-BK-6002', 'Clean Software Architecture & Craft',          'clean-software-architecture-craft',         'Foundry Technical', 'Practical patterns for scalable APIs, domain modeling, and testing.',      'Written for practicing engineers, this updated edition covers modular monoliths, hexagonal services, and resilient relational schemas.', 42.00,  NULL,   '[{"label":"Format","value":"Paperback, 412 Pages"},{"label":"Language","value":"English"}]', FALSE, FALSE, TRUE);

-- =============================================================================
-- 6. PRODUCT IMAGES
-- =============================================================================
INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary) VALUES
  (1,  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80', 'Aura Studio Headphones front view',    0, TRUE),
  (1,  'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80', 'Aura Studio Headphones side detail',   1, FALSE),
  (2,  'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80', 'ChronoFit Pro AMOLED Smartwatch',      0, TRUE),
  (2,  'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=900&q=80', 'ChronoFit Pro wrist view',             1, FALSE),
  (3,  'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80', 'KeyCraft 75% Keyboard top view',       0, TRUE),
  (3,  'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?auto=format&fit=crop&w=900&q=80', 'KeyCraft mechanical switches detail',  1, FALSE),
  (4,  'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=900&q=80', 'Lumina 4K Portable Monitor',           0, TRUE),
  (5,  'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=80', 'Nordic Wool Overcoat',                 0, TRUE),
  (5,  'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80', 'Nordic Wool Overcoat lapel',           1, FALSE),
  (6,  'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=80', 'CloudStride Leather Sneakers',         0, TRUE),
  (6,  'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=900&q=80', 'CloudStride Sneakers profile',         1, FALSE),
  (7,  'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=80', 'Merino Ribbed Crewneck Sweater',       0, TRUE),
  (8,  'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=900&q=80', 'BaristaPro Espresso Machine',          0, TRUE),
  (8,  'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?auto=format&fit=crop&w=900&q=80', 'Espresso extraction shot',             1, FALSE),
  (9,  'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=900&q=80', 'PureAir H13 Smart HEPA Purifier',      0, TRUE),
  (10, 'https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=900&q=80', 'AeroLight Cordless Stick Vacuum',      0, TRUE),
  (11, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80', 'CarbonPace Marathon Running Shoes',    0, TRUE),
  (11, 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=900&q=80', 'CarbonPace sole detail',               1, FALSE),
  (12, 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=80', 'Align Cork Yoga Mat',                  0, TRUE),
  (13, 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=80', 'IronCore Adjustable Dumbbell Set',     0, TRUE),
  (14, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80', 'Heritage Leather Weekend Duffel',      0, TRUE),
  (14, 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80', 'Heritage Duffel carry detail',         1, FALSE),
  (15, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80', 'Solstice Automatic Minimalist Watch',  0, TRUE),
  (15, 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=80', 'Solstice Watch dial close-up',         1, FALSE),
  (16, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=80', 'Polarized Acetate Sunglasses',         0, TRUE),
  (17, 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=900&q=80', 'Designing Modern Systems Hardcover',   0, TRUE),
  (18, 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=900&q=80', 'Clean Software Architecture Book',     0, TRUE);

-- =============================================================================
-- 7. INVENTORY & INITIAL STOCK MOVEMENTS
-- =============================================================================
INSERT INTO inventory (product_id, quantity_on_hand, reserved_quantity, low_stock_threshold, version) VALUES
  (1,  34, 0, 10, 0),
  (2,  19, 0, 10, 0),
  (3,  7,  0, 10, 0), -- Low stock
  (4,  0,  0, 8,  0), -- Out of stock
  (5,  22, 0, 8,  0),
  (6,  42, 0, 12, 0),
  (7,  6,  0, 10, 0), -- Low stock
  (8,  15, 0, 8,  0),
  (9,  28, 0, 10, 0),
  (10, 4,  0, 8,  0), -- Low stock
  (11, 25, 0, 10, 0),
  (12, 38, 0, 10, 0),
  (13, 9,  0, 10, 0), -- Low stock
  (14, 16, 0, 8,  0),
  (15, 11, 0, 8,  0),
  (16, 30, 0, 10, 0),
  (17, 44, 0, 12, 0),
  (18, 52, 0, 12, 0);

INSERT INTO stock_movements (product_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, note, created_by) VALUES
  (1,  'RESTOCK',         35, 35, 'INITIAL_SEED', NULL, 'Initial catalog stock load', 1),
  (1,  'ORDER_PLACED',    -1, 34, 'ORDER',        1,    'Deducted for order SK-2026-8412', 2),
  (3,  'RESTOCK',         8,  8,  'INITIAL_SEED', NULL, 'Initial catalog stock load', 1),
  (3,  'ORDER_PLACED',    -1, 7,  'ORDER',        6,    'Deducted for order SK-2026-8405', 4),
  (3,  'ORDER_CANCELLED', 1,  8,  'ORDER',        6,    'Restored upon order SK-2026-8405 cancellation', 1),
  (3,  'MANUAL_ADJUSTMENT', -1, 7, 'ADMIN_ADJUSTMENT', NULL, 'Damaged unit removed during QA audit', 1),
  (8,  'RESTOCK',         16, 16, 'INITIAL_SEED', NULL, 'Initial catalog stock load', 1),
  (8,  'ORDER_PLACED',    -1, 15, 'ORDER',        2,    'Deducted for order SK-2026-8419', 2);

-- =============================================================================
-- 8. CARTS & WISHLISTS (Sample Active Shopping State)
-- =============================================================================
INSERT INTO carts (id, user_id) VALUES
  (1, 2),
  (2, 3);

INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
  (1, 2,  1),
  (1, 14, 1),
  (2, 9,  1);

INSERT INTO wishlists (id, user_id) VALUES
  (1, 2),
  (2, 5);

INSERT INTO wishlist_items (wishlist_id, product_id) VALUES
  (1, 1),
  (1, 15),
  (2, 8);

-- =============================================================================
-- 9. ORDERS, ORDER ITEMS & PAYMENTS (Aligned With Phase 1 Demo Orders)
-- =============================================================================
INSERT INTO orders (
  id, order_number, user_id, shipping_address_id,
  shipping_recipient_name, shipping_phone, shipping_street, shipping_city, shipping_state, shipping_postal_code, shipping_country,
  subtotal, shipping_fee, tax_amount, total_amount, status, estimated_delivery, created_at
) VALUES
  (1, 'SK-2026-8412', 2, 1, 'Aarav Mehta',   '+1 (415) 555-0142', '742 Market Street, Apt 5B',   'San Francisco', 'CA', '94103', 'United States', 297.00, 0.00, 23.76, 320.76, 'SHIPPED',    'Dec 10, 2026',           '2026-12-03 14:20:00'),
  (2, 'SK-2026-8419', 2, 1, 'Aarav Mehta',   '+1 (415) 555-0142', '742 Market Street, Apt 5B',   'San Francisco', 'CA', '94103', 'United States', 479.00, 0.00, 38.32, 517.32, 'DELIVERED',  'Delivered Nov 22, 2026', '2026-11-18 11:05:00'),
  (3, 'SK-2026-8431', 5, 5, 'Priya Nair',    '+1 (206) 555-0124', '510 Pine Street, Floor 4',    'Seattle',       'WA', '98101', 'United States', 310.00, 0.00, 24.80, 334.80, 'PROCESSING', 'Dec 12, 2026',           '2026-12-06 09:10:00'),
  (4, 'SK-2026-8438', 7, 7, 'Sofia Alvarez', '+1 (305) 555-0155', '3301 NE 1st Ave',             'Miami',         'FL', '33137', 'United States', 367.00, 0.00, 29.36, 396.36, 'PENDING',    'Dec 14, 2026',           '2026-12-07 11:50:00'),
  (5, 'SK-2026-8442', 3, 3, 'Elena Rostova', '+1 (212) 555-0198', '218 Mercer Street, Suite 3A', 'New York',      'NY', '10012', 'United States', 164.00, 0.00, 13.12, 177.12, 'DELIVERED',  'Delivered Dec 4, 2026',  '2026-12-01 17:45:00'),
  (6, 'SK-2026-8405', 4, 4, 'Marcus Vance',  '+1 (512) 555-0167', '1408 South Congress Ave',     'Austin',        'TX', '78704', 'United States', 159.00, 0.00, 12.72, 171.72, 'CANCELLED',  NULL,                     '2026-11-29 10:12:00');

INSERT INTO order_items (order_id, product_id, product_name, sku, product_image_url, unit_price, quantity, line_total) VALUES
  (1, 1,  'Aura Studio Wireless ANC Headphones',         'SK-EL-1001', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80', 249.00, 1, 249.00),
  (1, 17, 'Designing Modern Systems (Hardcover Edition)', 'SK-BK-6001', 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=900&q=80', 48.00,  1, 48.00),
  (2, 8,  'BaristaPro Precision Espresso Machine',        'SK-HA-3001', 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=900&q=80', 479.00, 1, 479.00),
  (3, 15, 'Solstice Automatic Minimalist Watch',          'SK-AC-5002', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80', 310.00, 1, 310.00),
  (4, 5,  'Nordic Wool Tailored Overcoat',                'SK-FA-2001', 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=80', 229.00, 1, 229.00),
  (4, 6,  'CloudStride Minimalist Leather Sneakers',      'SK-FA-2002', 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=80', 138.00, 1, 138.00),
  (5, 11, 'CarbonPace Marathon Running Shoes',            'SK-SP-4001', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80', 164.00, 1, 164.00),
  (6, 3,  'KeyCraft 75% Aluminum Mechanical Keyboard',    'SK-EL-1003', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80', 159.00, 1, 159.00);

INSERT INTO payments (order_id, payment_method, provider, provider_reference, amount, currency, status, paid_at) VALUES
  (1, 'CARD', 'DEMO_GATEWAY', 'demo_pay_8412_card', 320.76, 'USD', 'CAPTURED', '2026-12-03 14:20:05'),
  (2, 'CARD', 'DEMO_GATEWAY', 'demo_pay_8419_card', 517.32, 'USD', 'CAPTURED', '2026-11-18 11:05:10'),
  (3, 'UPI',  'DEMO_GATEWAY', 'demo_pay_8431_upi',  334.80, 'USD', 'CAPTURED', '2026-12-06 09:10:08'),
  (4, 'CARD', 'DEMO_GATEWAY', 'demo_pay_8438_card', 396.36, 'USD', 'PENDING',  NULL),
  (5, 'COD',  'OFFLINE_COD',  'demo_cod_8442',      177.12, 'USD', 'CAPTURED', '2026-12-04 15:00:00'),
  (6, 'CARD', 'DEMO_GATEWAY', 'demo_pay_8405_card', 171.72, 'USD', 'REFUNDED', '2026-11-29 10:12:12');

-- =============================================================================
-- 10. PRODUCT REVIEWS
-- =============================================================================
INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase) VALUES
  (1,  2, 5, 'Crisp studio sound and comfort',    'ANC blocks office chatter completely and the earcups stay comfortable on long flights.', TRUE),
  (8,  2, 5, 'Cafe-quality shots every morning',  'Heats up quickly with consistent temperature control and solid stainless portafilter.', TRUE),
  (11, 3, 5, 'Lightweight and responsive',        'Took these on a half marathon out of the box with zero hotspots.', TRUE),
  (15, 5, 5, 'Clean minimalist dial',             'Sapphire crystal and sweeping automatic seconds hand look far above this price point.', TRUE),
  (17, 2, 5, 'Essential design reference',        'High-quality print and well-structured grid and component system diagrams.', TRUE),
  (5,  7, 4, 'Warm tailored silhouette',          'Drape and wool weight feel premium; sleeves run slightly long for petite frames.', FALSE);

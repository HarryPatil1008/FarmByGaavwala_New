-- ============================================================
--  Farm By Gaavwala — Seed Data
-- ============================================================

-- ---- Categories ----
INSERT INTO categories (name, slug, emoji, description) VALUES
  ('Banana Chips',        'banana-chips',        '🍌', 'Crispy, hand-sliced banana chips from Kerala''s finest Nendran bananas.'),
  ('Pickles & Chutneys',  'pickles-chutneys',    '🫙', 'Traditional sun-dried pickles and chutneys made with grandma''s secret recipes.'),
  ('Honey & Sweeteners',  'honey-sweeteners',    '🍯', 'Raw, unprocessed honey and natural sweeteners straight from forest hives.'),
  ('Rice & Grains',       'rice-grains',         '🌾', 'Heritage heirloom rice varieties and stone-milled grains grown without chemicals.'),
  ('Spices & Masalas',    'spices-masalas',      '🌶️', 'Sun-dried, slow-roasted spice blends ground fresh from farm-sourced ingredients.'),
  ('Oils & Ghee',         'oils-ghee',           '🫒', 'Cold-pressed oils and A2 cow ghee made using traditional wooden churns.'),
  ('Dry Fruits & Nuts',   'dry-fruits-nuts',     '🥜', 'Naturally sun-dried seasonal fruits and premium nuts from Indian orchards.'),
  ('Traditional Sweets',  'traditional-sweets',  '🍮', 'Artisanal Indian sweets made without preservatives using local jaggery and ghee.')
ON CONFLICT (slug) DO UPDATE
  SET name=EXCLUDED.name, emoji=EXCLUDED.emoji, description=EXCLUDED.description;

-- ---- Products ----
-- We reference categories by slug using a subquery so IDs don't need to be known.

INSERT INTO products (name, slug, description, price, original_price, stock, category_id, emoji, badge, featured, rating, review_count) VALUES

-- Banana Chips
('Classic Salted Banana Chips',   'classic-salted-banana-chips', 'Thin-sliced Nendran banana chips fried in pure coconut oil with a light sprinkle of sea salt. Irresistibly crispy.',                           149, 180, 250, (SELECT id FROM categories WHERE slug='banana-chips'), '🍌', 'Bestseller',        true,  47, 284),
('Spicy Masala Banana Chips',     'spicy-masala-banana-chips',   'Kerala-style banana chips tossed in a blend of red chilli, cumin, and coriander. Perfectly spiced for the adventurous palate.',               159, 190, 180, (SELECT id FROM categories WHERE slug='banana-chips'), '🌶️', 'Spicy Fav',         true,  46, 192),
('Jaggery Coated Banana Chips',   'jaggery-banana-chips',        'Sweet and crunchy banana chips glazed with pure sugarcane jaggery. A traditional Kerala snack loved by all ages.',                            169, NULL, 120, (SELECT id FROM categories WHERE slug='banana-chips'), '🍫', NULL,                false, 45,  98),
('Pepper Banana Chips',           'pepper-banana-chips',         'Banana chips generously coated with freshly cracked black pepper — a bold, warming flavour with every bite.',                                  155, 175,  90, (SELECT id FROM categories WHERE slug='banana-chips'), '🫙', NULL,                false, 44,  63),
('Garlic Banana Chips',           'garlic-banana-chips',         'Thin, crispy banana chips tempered with real garlic and curry leaves. A savoury delight inspired by Kerala tadka.',                           165, NULL,  70, (SELECT id FROM categories WHERE slug='banana-chips'), '🧄', NULL,                false, 43,  45),

-- Pickles & Chutneys
('Raw Mango Avakaya Pickle',      'raw-mango-avakaya-pickle',    'Andhra-style raw mango pickle with mustard, red chilli, and sesame oil. Aged for 30 days for deep flavour.',                                   249, 299, 150, (SELECT id FROM categories WHERE slug='pickles-chutneys'), '🥭', 'Heritage Recipe',   true,  48, 341),
('Mixed Vegetable Pickle',        'mixed-vegetable-pickle',      'A colourful medley of cauliflower, carrot, and green chilli pickled in mustard oil with aromatic spices.',                                     199, NULL, 120, (SELECT id FROM categories WHERE slug='pickles-chutneys'), '🥕', NULL,                true,  45, 178),
('Lemon & Green Chilli Pickle',   'lemon-chilli-pickle',         'Tangy, fiery lemon pieces preserved with green chillies and a hint of asafoetida. Ready in 24 hours.',                                        179, 210, 200, (SELECT id FROM categories WHERE slug='pickles-chutneys'), '🍋', NULL,                false, 46, 134),
('Garlic Pickle',                 'garlic-pickle',               'Whole garlic cloves pickled in tamarind, chilli, and sesame oil. A potent, deeply savoury condiment.',                                        219, NULL,  80, (SELECT id FROM categories WHERE slug='pickles-chutneys'), '🧄', 'Fan Favourite',     false, 47,  89),
('Tomato Chutney',                'tomato-chutney',              'Slow-cooked sun-ripened tomatoes with roasted spices. Perfect with idli, dosa, or plain rice.',                                               149, NULL, 110, (SELECT id FROM categories WHERE slug='pickles-chutneys'), '🍅', NULL,                false, 44,  67),

-- Honey & Sweeteners
('Wild Forest Honey',             'wild-forest-honey',           'Raw, unfiltered honey collected from wild beehives in the Nilgiris forest. Dark, rich, and powerfully aromatic.',                             499, 599,  60, (SELECT id FROM categories WHERE slug='honey-sweeteners'), '🍯', '100% Raw',          true,  49, 512),
('Acacia Flower Honey',           'acacia-flower-honey',         'Light-coloured, delicately floral honey from acacia blossoms. Mildly sweet with a clean finish.',                                             399, NULL,  85, (SELECT id FROM categories WHERE slug='honey-sweeteners'), '🌸', NULL,                true,  47, 234),
('Litchi Honey',                  'litchi-honey',                'Premium honey sourced from litchi orchards in Bihar. Fruity, floral, and naturally crystallising.',                                           449, 520,  50, (SELECT id FROM categories WHERE slug='honey-sweeteners'), '🍈', NULL,                false, 46, 147),
('Organic Palm Jaggery',          'organic-palm-jaggery',        'Hand-made palm jaggery from Tamil Nadu''s coastal palms. Rich in minerals, deeply caramelised taste.',                                        189, NULL, 200, (SELECT id FROM categories WHERE slug='honey-sweeteners'), '🌴', 'Traditional',       true,  45, 198),
('Coconut Sugar',                 'coconut-sugar',               'Low-GI natural sugar made from coconut flower nectar. A healthier substitute for refined sugar.',                                             229, 269, 140, (SELECT id FROM categories WHERE slug='honey-sweeteners'), '🥥', NULL,                false, 44, 112),

-- Rice & Grains
('Karuppu Kavuni Rice',           'karuppu-kavuni-rice',         'Ancient black rice from Tamil Nadu with a nutty flavour and high antioxidant content. Perfect for pongal and kheer.',                         299, 349, 100, (SELECT id FROM categories WHERE slug='rice-grains'), '🌑', 'Heritage Grain',    true,  48, 289),
('Kerala Red Rice (Rosematta)',   'kerala-red-rice',             'Traditional parboiled red rice from Kerala, high in fibre and naturally earthy. Best with fish curry.',                                        179, NULL, 300, (SELECT id FROM categories WHERE slug='rice-grains'), '🌾', NULL,                true,  46, 321),
('Navara Rice',                   'navara-rice',                 'A medicinal Ayurvedic rice variety used for centuries. Uniquely fragrant and light on digestion.',                                            349, 420,  60, (SELECT id FROM categories WHERE slug='rice-grains'), '🌿', 'Ayurvedic',         false, 47, 156),
('Organic Barnyard Millet',       'barnyard-millet',             'Gluten-free, high-fibre millet from rain-fed farms. Ideal for upma, khichdi, or porridge.',                                                  149, NULL, 220, (SELECT id FROM categories WHERE slug='rice-grains'), '🌻', NULL,                false, 44,  98),
('Stone-Milled Ragi Flour',       'ragi-flour',                  'Freshly stone-milled finger millet flour from Karnataka farms. Rich in calcium and naturally cooling.',                                        129, 149, 280, (SELECT id FROM categories WHERE slug='rice-grains'), '🫓', NULL,                false, 45, 187),

-- Spices & Masalas
('Chettinad Masala Blend',        'chettinad-masala',            'An aromatic, deeply layered spice blend from Chettinad — kalpasi, marathi mokku, and stone flower ground fresh.',                             199, 240, 120, (SELECT id FROM categories WHERE slug='spices-masalas'), '🌶️', 'Authentic',         true,  48, 376),
('Kerala Garam Masala',           'kerala-garam-masala',         'Southern-style garam masala with fennel, cloves, and star anise. Warm, sweet, and aromatic.',                                                179, NULL, 150, (SELECT id FROM categories WHERE slug='spices-masalas'), '🫙', NULL,                true,  47, 223),
('Pure Turmeric Powder',          'turmeric-powder',             'High-curcumin turmeric from Erode, Tamil Nadu — sun-dried and stone-ground without any fillers.',                                             129, NULL, 300, (SELECT id FROM categories WHERE slug='spices-masalas'), '🟡', '5% Curcumin',       false, 46, 412),
('Cardamom Pods (Green)',         'green-cardamom',              'Plump, intensely fragrant green cardamom from Idukki''s highlands. Hand-picked and shade-dried.',                                             349, 420,  70, (SELECT id FROM categories WHERE slug='spices-masalas'), '🌱', NULL,                false, 48, 198),
('Guntur Red Chilli Powder',      'guntur-chilli-powder',        'Fiery, deeply red chilli powder from Andhra''s Guntur — the hottest chilli-growing belt in India.',                                           159, NULL, 180, (SELECT id FROM categories WHERE slug='spices-masalas'), '🌶️', 'Extra Hot',         false, 45, 134),

-- Oils & Ghee
('Cold-Pressed Groundnut Oil',    'cold-pressed-groundnut-oil',  'Extracted using a traditional wooden ghani at low temperature. Retains natural flavour and full nutrition.',                                  399, 469,  80, (SELECT id FROM categories WHERE slug='oils-ghee'), '🥜', 'Cold Pressed',      true,  48, 432),
('A2 Gir Cow Ghee',               'a2-gir-cow-ghee',             'Made using Vedic bilona method from pure A2 milk of Gir cows. Granular texture, nutty aroma, and rich golden colour.',                       899, 1099, 40, (SELECT id FROM categories WHERE slug='oils-ghee'), '🐄', 'Bilona Method',     true,  50, 678),
('Virgin Coconut Oil',            'virgin-coconut-oil',          'First-press coconut oil from Kerala''s coastal coconut groves. Raw, unrefined, and naturally fragrant.',                                      329, NULL, 110, (SELECT id FROM categories WHERE slug='oils-ghee'), '🥥', NULL,                true,  47, 289),
('Cold-Pressed Sesame Oil',       'cold-pressed-sesame-oil',     'Traditional til oil with a deep, toasty aroma. Essential in South Indian cooking and Ayurvedic practices.',                                   349, 399,  90, (SELECT id FROM categories WHERE slug='oils-ghee'), '🫒', NULL,                false, 46, 176),
('Mustard Oil (Kachi Ghani)',      'mustard-oil-kachi-ghani',     'Pungent, robust mustard oil cold-pressed from premium black mustard seeds from Rajasthan.',                                                  259, NULL, 130, (SELECT id FROM categories WHERE slug='oils-ghee'), '🌻', NULL,                false, 45, 134),

-- Dry Fruits & Nuts
('Kashmiri Walnuts (In-Shell)',    'kashmiri-walnuts',            'Freshly harvested in-shell walnuts from the orchards of Kashmir. Naturally sweet with thin papery skin.',                                     549, 649,  60, (SELECT id FROM categories WHERE slug='dry-fruits-nuts'), '🪨', 'Fresh Harvest',     true,  47, 312),
('Dates (Medjool)',                'medjool-dates',               'Large, fleshy Medjool dates with a rich caramel-like sweetness. Naturally sun-dried without added sugar.',                                   399, NULL, 100, (SELECT id FROM categories WHERE slug='dry-fruits-nuts'), '🌴', NULL,                true,  46, 243),
('Organic Raisins (Black)',        'organic-black-raisins',       'Plump black raisins from Sangli vineyards, sun-dried without sulphur or added sugar.',                                                       199, 239, 150, (SELECT id FROM categories WHERE slug='dry-fruits-nuts'), '🍇', NULL,                false, 45, 178),
('Roasted Cashews',                'roasted-cashews',             'Premium W240 cashews dry-roasted with a pinch of Himalayan pink salt. Crunchy, buttery, and addictive.',                                     449, NULL,  80, (SELECT id FROM categories WHERE slug='dry-fruits-nuts'), '🥜', 'Premium Grade',     false, 46, 198),
('Dried Amla (Indian Gooseberry)','dried-amla',                  'Tangy, Vitamin C-rich dried amla pieces from Pratapgarh. A traditional immunity booster.',                                                   149, 179, 200, (SELECT id FROM categories WHERE slug='dry-fruits-nuts'), '🫐', 'Immunity Boost',    false, 44,  89),

-- Traditional Sweets
('Til Chikki (Sesame Brittle)',    'til-chikki',                  'Classic winter chikki made with jaggery and white sesame. Crunchy, caramelised, and utterly comforting.',                                   129, NULL, 180, (SELECT id FROM categories WHERE slug='traditional-sweets'), '🍬', 'Winter Special',    true,  46, 234),
('Peanut Chikki',                  'peanut-chikki',               'Crunchy peanuts set in pure sugarcane jaggery. A timeless roadside sweet now made hygienically at home.',                                    99, 119, 240, (SELECT id FROM categories WHERE slug='traditional-sweets'), '🥜', NULL,                true,  45, 312),
('Coconut Ladoo',                  'coconut-ladoo',               'Fresh coconut ladoos made with desiccated coconut, jaggery, and a touch of cardamom. No maida, no preservatives.',                           249, NULL,  60, (SELECT id FROM categories WHERE slug='traditional-sweets'), '🥥', 'Handmade',          false, 47, 156),
('Besan Halwa',                    'besan-halwa',                 'Rich roasted gram flour halwa slow-cooked in desi ghee with saffron and dry fruits. Melts in the mouth.',                                    299, 349,  45, (SELECT id FROM categories WHERE slug='traditional-sweets'), '🍮', NULL,                false, 48,  98),
('Amla Candy',                     'amla-candy',                  'Spiced, slightly sweet amla candy made with the choicest gooseberries. A healthy treat for the whole family.',                               119, NULL, 200, (SELECT id FROM categories WHERE slug='traditional-sweets'), '🫐', 'Sugar-Free Option', false, 44,  67)

ON CONFLICT (slug) DO UPDATE
  SET name=EXCLUDED.name,
      description=EXCLUDED.description,
      price=EXCLUDED.price,
      original_price=EXCLUDED.original_price,
      stock=EXCLUDED.stock,
      category_id=EXCLUDED.category_id,
      emoji=EXCLUDED.emoji,
      badge=EXCLUDED.badge,
      featured=EXCLUDED.featured,
      rating=EXCLUDED.rating,
      review_count=EXCLUDED.review_count;

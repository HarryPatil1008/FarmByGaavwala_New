import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { categoriesTable, productsTable } from "../lib/db/src/schema";
import { eq } from "drizzle-orm";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

const categories = [
  { name: "Banana Chips", slug: "banana-chips", emoji: "🍌", description: "Crispy, hand-sliced banana chips from Kerala's finest Nendran bananas." },
  { name: "Pickles & Chutneys", slug: "pickles-chutneys", emoji: "🫙", description: "Traditional sun-dried pickles and chutneys made with grandma's secret recipes." },
  { name: "Honey & Sweeteners", slug: "honey-sweeteners", emoji: "🍯", description: "Raw, unprocessed honey and natural sweeteners straight from forest hives." },
  { name: "Rice & Grains", slug: "rice-grains", emoji: "🌾", description: "Heritage heirloom rice varieties and stone-milled grains grown without chemicals." },
  { name: "Spices & Masalas", slug: "spices-masalas", emoji: "🌶️", description: "Sun-dried, slow-roasted spice blends ground fresh from farm-sourced ingredients." },
  { name: "Oils & Ghee", slug: "oils-ghee", emoji: "🫒", description: "Cold-pressed oils and A2 cow ghee made using traditional wooden churns." },
  { name: "Dry Fruits & Nuts", slug: "dry-fruits-nuts", emoji: "🥜", description: "Naturally sun-dried seasonal fruits and premium nuts from Indian orchards." },
  { name: "Traditional Sweets", slug: "traditional-sweets", emoji: "🍮", description: "Artisanal Indian sweets made without preservatives using local jaggery and ghee." },
];

const productsByCategorySlug: Record<string, {
  name: string; slug: string; description: string; price: number; originalPrice?: number;
  stock: number; emoji: string; badge?: string; featured: boolean; rating: number; reviewCount: number;
}[]> = {
  "banana-chips": [
    { name: "Classic Salted Banana Chips", slug: "classic-salted-banana-chips", description: "Thin-sliced Nendran banana chips fried in pure coconut oil with a light sprinkle of sea salt. Irresistibly crispy.", price: 149, originalPrice: 180, stock: 250, emoji: "🍌", badge: "Bestseller", featured: true, rating: 47, reviewCount: 284 },
    { name: "Spicy Masala Banana Chips", slug: "spicy-masala-banana-chips", description: "Kerala-style banana chips tossed in a blend of red chilli, cumin, and coriander. Perfectly spiced for the adventurous palate.", price: 159, originalPrice: 190, stock: 180, emoji: "🌶️", badge: "Spicy Fav", featured: true, rating: 46, reviewCount: 192 },
    { name: "Jaggery Coated Banana Chips", slug: "jaggery-banana-chips", description: "Sweet and crunchy banana chips glazed with pure sugarcane jaggery. A traditional Kerala snack loved by all ages.", price: 169, stock: 120, emoji: "🍫", featured: false, rating: 45, reviewCount: 98 },
    { name: "Pepper Banana Chips", slug: "pepper-banana-chips", description: "Banana chips generously coated with freshly cracked black pepper — a bold, warming flavour with every bite.", price: 155, originalPrice: 175, stock: 90, emoji: "🫙", featured: false, rating: 44, reviewCount: 63 },
    { name: "Garlic Banana Chips", slug: "garlic-banana-chips", description: "Thin, crispy banana chips tempered with real garlic and curry leaves. A savoury delight inspired by Kerala tadka.", price: 165, stock: 70, emoji: "🧄", featured: false, rating: 43, reviewCount: 45 },
  ],
  "pickles-chutneys": [
    { name: "Raw Mango Avakaya Pickle", slug: "raw-mango-avakaya-pickle", description: "Andhra-style raw mango pickle with mustard, red chilli, and sesame oil. Aged for 30 days for deep flavour.", price: 249, originalPrice: 299, stock: 150, emoji: "🥭", badge: "Heritage Recipe", featured: true, rating: 48, reviewCount: 341 },
    { name: "Mixed Vegetable Pickle", slug: "mixed-vegetable-pickle", description: "A colourful medley of cauliflower, carrot, and green chilli pickled in mustard oil with aromatic spices.", price: 199, stock: 120, emoji: "🥕", featured: true, rating: 45, reviewCount: 178 },
    { name: "Lemon & Green Chilli Pickle", slug: "lemon-chilli-pickle", description: "Tangy, fiery lemon pieces preserved with green chillies and a hint of asafoetida. Ready in 24 hours.", price: 179, originalPrice: 210, stock: 200, emoji: "🍋", featured: false, rating: 46, reviewCount: 134 },
    { name: "Garlic Pickle", slug: "garlic-pickle", description: "Whole garlic cloves pickled in tamarind, chilli, and sesame oil. A potent, deeply savoury condiment.", price: 219, stock: 80, emoji: "🧄", badge: "Fan Favourite", featured: false, rating: 47, reviewCount: 89 },
    { name: "Tomato Chutney", slug: "tomato-chutney", description: "Slow-cooked sun-ripened tomatoes with roasted spices. Perfect with idli, dosa, or plain rice.", price: 149, stock: 110, emoji: "🍅", featured: false, rating: 44, reviewCount: 67 },
  ],
  "honey-sweeteners": [
    { name: "Wild Forest Honey", slug: "wild-forest-honey", description: "Raw, unfiltered honey collected from wild beehives in the Nilgiris forest. Dark, rich, and powerfully aromatic.", price: 499, originalPrice: 599, stock: 60, emoji: "🍯", badge: "100% Raw", featured: true, rating: 49, reviewCount: 512 },
    { name: "Acacia Flower Honey", slug: "acacia-flower-honey", description: "Light-coloured, delicately floral honey from acacia blossoms. Mildly sweet with a clean finish.", price: 399, stock: 85, emoji: "🌸", featured: true, rating: 47, reviewCount: 234 },
    { name: "Litchi Honey", slug: "litchi-honey", description: "Premium honey sourced from litchi orchards in Bihar. Fruity, floral, and naturally crystallising.", price: 449, originalPrice: 520, stock: 50, emoji: "🍈", featured: false, rating: 46, reviewCount: 147 },
    { name: "Organic Palm Jaggery", slug: "organic-palm-jaggery", description: "Hand-made palm jaggery from Tamil Nadu's coastal palms. Rich in minerals, deeply caramelised taste.", price: 189, stock: 200, emoji: "🌴", badge: "Traditional", featured: true, rating: 45, reviewCount: 198 },
    { name: "Coconut Sugar", slug: "coconut-sugar", description: "Low-GI natural sugar made from coconut flower nectar. A healthier substitute for refined sugar.", price: 229, originalPrice: 269, stock: 140, emoji: "🥥", featured: false, rating: 44, reviewCount: 112 },
  ],
  "rice-grains": [
    { name: "Karuppu Kavuni Rice", slug: "karuppu-kavuni-rice", description: "Ancient black rice from Tamil Nadu with a nutty flavour and high antioxidant content. Perfect for pongal and kheer.", price: 299, originalPrice: 349, stock: 100, emoji: "🌑", badge: "Heritage Grain", featured: true, rating: 48, reviewCount: 289 },
    { name: "Kerala Red Rice (Rosematta)", slug: "kerala-red-rice", description: "Traditional parboiled red rice from Kerala, high in fibre and naturally earthy. Best with fish curry.", price: 179, stock: 300, emoji: "🌾", featured: true, rating: 46, reviewCount: 321 },
    { name: "Navara Rice", slug: "navara-rice", description: "A medicinal Ayurvedic rice variety used for centuries. Uniquely fragrant and light on digestion.", price: 349, originalPrice: 420, stock: 60, emoji: "🌿", badge: "Ayurvedic", featured: false, rating: 47, reviewCount: 156 },
    { name: "Organic Barnyard Millet", slug: "barnyard-millet", description: "Gluten-free, high-fibre millet from rain-fed farms. Ideal for upma, khichdi, or porridge.", price: 149, stock: 220, emoji: "🌻", featured: false, rating: 44, reviewCount: 98 },
    { name: "Stone-Milled Ragi Flour", slug: "ragi-flour", description: "Freshly stone-milled finger millet flour from Karnataka farms. Rich in calcium and naturally cooling.", price: 129, originalPrice: 149, stock: 280, emoji: "🫓", featured: false, rating: 45, reviewCount: 187 },
  ],
  "spices-masalas": [
    { name: "Chettinad Masala Blend", slug: "chettinad-masala", description: "An aromatic, deeply layered spice blend from Chettinad — kalpasi, marathi mokku, and stone flower ground fresh.", price: 199, originalPrice: 240, stock: 120, emoji: "🌶️", badge: "Authentic", featured: true, rating: 48, reviewCount: 376 },
    { name: "Kerala Garam Masala", slug: "kerala-garam-masala", description: "Southern-style garam masala with fennel, cloves, and star anise. Warm, sweet, and aromatic.", price: 179, stock: 150, emoji: "🫙", featured: true, rating: 47, reviewCount: 223 },
    { name: "Pure Turmeric Powder", slug: "turmeric-powder", description: "High-curcumin turmeric from Erode, Tamil Nadu — sun-dried and stone-ground without any fillers.", price: 129, stock: 300, emoji: "🟡", badge: "5% Curcumin", featured: false, rating: 46, reviewCount: 412 },
    { name: "Cardamom Pods (Green)", slug: "green-cardamom", description: "Plump, intensely fragrant green cardamom from Idukki's highlands. Hand-picked and shade-dried.", price: 349, originalPrice: 420, stock: 70, emoji: "🌱", featured: false, rating: 48, reviewCount: 198 },
    { name: "Guntur Red Chilli Powder", slug: "guntur-chilli-powder", description: "Fiery, deeply red chilli powder from Andhra's Guntur — the hottest chilli-growing belt in India.", price: 159, stock: 180, emoji: "🌶️", badge: "Extra Hot", featured: false, rating: 45, reviewCount: 134 },
  ],
  "oils-ghee": [
    { name: "Cold-Pressed Groundnut Oil", slug: "cold-pressed-groundnut-oil", description: "Extracted using a traditional wooden ghani at low temperature. Retains natural flavour and full nutrition.", price: 399, originalPrice: 469, stock: 80, emoji: "🥜", badge: "Cold Pressed", featured: true, rating: 48, reviewCount: 432 },
    { name: "A2 Gir Cow Ghee", slug: "a2-gir-cow-ghee", description: "Made using Vedic bilona method from pure A2 milk of Gir cows. Granular texture, nutty aroma, and rich golden colour.", price: 899, originalPrice: 1099, stock: 40, emoji: "🐄", badge: "Bilona Method", featured: true, rating: 50, reviewCount: 678 },
    { name: "Virgin Coconut Oil", slug: "virgin-coconut-oil", description: "First-press coconut oil from Kerala's coastal coconut groves. Raw, unrefined, and naturally fragrant.", price: 329, stock: 110, emoji: "🥥", featured: true, rating: 47, reviewCount: 289 },
    { name: "Cold-Pressed Sesame Oil (Gingelly)", slug: "cold-pressed-sesame-oil", description: "Traditional til oil with a deep, toasty aroma. Essential in South Indian cooking and Ayurvedic practices.", price: 349, originalPrice: 399, stock: 90, emoji: "🫒", featured: false, rating: 46, reviewCount: 176 },
    { name: "Mustard Oil (Kachi Ghani)", slug: "mustard-oil-kachi-ghani", description: "Pungent, robust mustard oil cold-pressed from premium black mustard seeds from Rajasthan.", price: 259, stock: 130, emoji: "🌻", featured: false, rating: 45, reviewCount: 134 },
  ],
  "dry-fruits-nuts": [
    { name: "Kashmiri Walnuts (In-Shell)", slug: "kashmiri-walnuts", description: "Freshly harvested in-shell walnuts from the orchards of Kashmir. Naturally sweet with thin papery skin.", price: 549, originalPrice: 649, stock: 60, emoji: "🪨", badge: "Fresh Harvest", featured: true, rating: 47, reviewCount: 312 },
    { name: "Dates (Medjool)", slug: "medjool-dates", description: "Large, fleshy Medjool dates with a rich caramel-like sweetness. Naturally sun-dried without sugar.", price: 399, stock: 100, emoji: "🌴", featured: true, rating: 46, reviewCount: 243 },
    { name: "Organic Raisins (Black)", slug: "organic-black-raisins", description: "Plump black raisins from Sangli vineyards, sun-dried without sulphur or added sugar.", price: 199, originalPrice: 239, stock: 150, emoji: "🍇", featured: false, rating: 45, reviewCount: 178 },
    { name: "Roasted Cashews", slug: "roasted-cashews", description: "Premium W240 cashews dry-roasted with a pinch of Himalayan pink salt. Crunchy, buttery, and addictive.", price: 449, stock: 80, emoji: "🥜", badge: "Premium Grade", featured: false, rating: 46, reviewCount: 198 },
    { name: "Dried Amla (Indian Gooseberry)", slug: "dried-amla", description: "Tangy, Vitamin C-rich dried amla pieces from Pratapgarh. A traditional immunity booster.", price: 149, originalPrice: 179, stock: 200, emoji: "🫐", badge: "Immunity Boost", featured: false, rating: 44, reviewCount: 89 },
  ],
  "traditional-sweets": [
    { name: "Til Chikki (Sesame Brittle)", slug: "til-chikki", description: "Classic winter chikki made with jaggery and white sesame. Crunchy, caramelised, and utterly comforting.", price: 129, stock: 180, emoji: "🍬", badge: "Winter Special", featured: true, rating: 46, reviewCount: 234 },
    { name: "Peanut Chikki", slug: "peanut-chikki", description: "Crunchy peanuts set in pure sugarcane jaggery. A timeless roadside sweet now made hygienically at home.", price: 99, originalPrice: 119, stock: 240, emoji: "🥜", featured: true, rating: 45, reviewCount: 312 },
    { name: "Coconut Ladoo", slug: "coconut-ladoo", description: "Fresh coconut ladoos made with desiccated coconut, jaggery, and a touch of cardamom. No maida, no preservatives.", price: 249, stock: 60, emoji: "🥥", badge: "Handmade", featured: false, rating: 47, reviewCount: 156 },
    { name: "Besan Halwa", slug: "besan-halwa", description: "Rich roasted gram flour halwa slow-cooked in desi ghee with saffron and dry fruits. Melts in the mouth.", price: 299, originalPrice: 349, stock: 45, emoji: "🍮", featured: false, rating: 48, reviewCount: 98 },
    { name: "Amla Candy", slug: "amla-candy", description: "Spiced, slightly sweet amla candy made with the choicest gooseberries. A healthy treat for the whole family.", price: 119, stock: 200, emoji: "🫐", badge: "Sugar-Free Option", featured: false, rating: 44, reviewCount: 67 },
  ],
};

async function seed() {
  console.log("🌱 Seeding database…");

  for (const cat of categories) {
    const existing = await db.select({ id: categoriesTable.id }).from(categoriesTable).where(eq(categoriesTable.slug, cat.slug)).limit(1);
    let catId: number;
    if (existing.length > 0) {
      catId = existing[0].id;
      await db.update(categoriesTable).set({ name: cat.name, emoji: cat.emoji, description: cat.description }).where(eq(categoriesTable.id, catId));
      console.log(`  ↺ Category: ${cat.name}`);
    } else {
      const [inserted] = await db.insert(categoriesTable).values(cat).returning({ id: categoriesTable.id });
      catId = inserted.id;
      console.log(`  ✚ Category: ${cat.name}`);
    }

    const prods = productsByCategorySlug[cat.slug] ?? [];
    for (const prod of prods) {
      const existingProd = await db.select({ id: productsTable.id }).from(productsTable).where(eq(productsTable.slug, prod.slug)).limit(1);
      if (existingProd.length > 0) {
        await db.update(productsTable).set({ ...prod, categoryId: catId }).where(eq(productsTable.id, existingProd[0].id));
        console.log(`    ↺ Product: ${prod.name}`);
      } else {
        await db.insert(productsTable).values({ ...prod, categoryId: catId });
        console.log(`    ✚ Product: ${prod.name}`);
      }
    }
  }

  console.log("\n✅ Seeding complete!");
  await pool.end();
}

seed().catch((err) => { console.error(err); process.exit(1); });

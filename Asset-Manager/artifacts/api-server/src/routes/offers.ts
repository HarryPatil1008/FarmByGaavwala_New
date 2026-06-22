import { Router } from "express";
import { eq, and, gte, lte, or, isNull, desc, sql } from "drizzle-orm";
import { z } from "zod/v4";
import {
  db,
  offersTable,
  offerProductsTable,
  announcementsTable,
  productsTable,
} from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";

const router = Router();

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function isOfferLive(o: { active: boolean; startsAt: Date | null; endsAt: Date | null }) {
  const now = new Date();
  if (!o.active) return false;
  // Compare only the date portion so an offer added with today's date is always live
  if (o.startsAt) {
    const startDay = new Date(o.startsAt.getFullYear(), o.startsAt.getMonth(), o.startsAt.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (startDay > today) return false;
  }
  if (o.endsAt && o.endsAt < now) return false;
  return true;
}

async function enrichOffer(offer: typeof offersTable.$inferSelect) {
  const offerProducts = await db
    .select({
      id: offerProductsTable.id,
      offerId: offerProductsTable.offerId,
      productId: offerProductsTable.productId,
      quantity: offerProductsTable.quantity,
      role: offerProductsTable.role,
      sortOrder: offerProductsTable.sortOrder,
      productName: productsTable.name,
      productEmoji: productsTable.emoji,
      productImage: productsTable.images,
      productPrice: productsTable.price,
      productSlug: productsTable.slug,
      productStock: productsTable.stock,
    })
    .from(offerProductsTable)
    .leftJoin(productsTable, eq(offerProductsTable.productId, productsTable.id))
    .where(eq(offerProductsTable.offerId, offer.id))
    .orderBy(offerProductsTable.sortOrder);

  const live = isOfferLive(offer);
  const savings = offer.originalPrice && offer.offerPrice
    ? offer.originalPrice - offer.offerPrice : null;
  const discountPct = offer.discountPercent ?? (savings && offer.originalPrice
    ? Math.round((savings / offer.originalPrice) * 100) : null);

  return {
    ...offer,
    startsAt: offer.startsAt?.toISOString() ?? null,
    endsAt: offer.endsAt?.toISOString() ?? null,
    createdAt: offer.createdAt.toISOString(),
    live,
    savings,
    discountPercent: discountPct,
    products: offerProducts.map((p) => ({
      id: p.id,
      productId: p.productId,
      quantity: p.quantity,
      role: p.role,
      sortOrder: p.sortOrder,
      name: p.productName ?? "",
      emoji: p.productEmoji ?? null,
      image: (p.productImage as string[] | null)?.[0] ?? null,
      price: p.productPrice ?? 0,
      slug: p.productSlug ?? "",
      stock: p.productStock ?? 0,
    })),
  };
}

// ─── PUBLIC ENDPOINTS ─────────────────────────────────────────────────────────

router.get("/offers/active", async (_req, res): Promise<void> => {
  try {
    const now = new Date();
    const offers = await db
      .select()
      .from(offersTable)
      .where(
        and(
          eq(offersTable.active, true),
          // Use date-only comparison for starts_at so an offer added with today's date
          // is immediately live regardless of what time it was set to
          or(isNull(offersTable.startsAt), sql`${offersTable.startsAt}::date <= CURRENT_DATE`),
          or(isNull(offersTable.endsAt), gte(offersTable.endsAt, now))
        )
      )
      .orderBy(offersTable.sortOrder, desc(offersTable.createdAt));

    const enriched = await Promise.all(offers.map(enrichOffer));
    res.json(enriched);
  } catch (err) {
    console.error("offers/active error:", err);
    res.json([]);
  }
});

router.get("/offers/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const [offer] = await db.select().from(offersTable).where(eq(offersTable.id, id)).limit(1);
  if (!offer) { res.status(404).json({ error: "Offer not found" }); return; }
  res.json(await enrichOffer(offer));
});

// Announcements (public)
router.get("/announcements", async (_req, res): Promise<void> => {
  try {
    const now = new Date();
    const rows = await db
      .select()
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.active, true),
          or(isNull(announcementsTable.startsAt), lte(announcementsTable.startsAt, now)),
          or(isNull(announcementsTable.endsAt), gte(announcementsTable.endsAt, now))
        )
      )
      .orderBy(announcementsTable.sortOrder);
    res.json(rows.map((r) => ({ ...r, startsAt: r.startsAt?.toISOString() ?? null, endsAt: r.endsAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() })));
  } catch { res.json([]); }
});

// ─── ADMIN ENDPOINTS ──────────────────────────────────────────────────────────

const offerSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  image: z.string().optional().nullable(),
  offerType: z.enum(["combo", "bxgy", "mix_match", "fixed_bundle", "category"]).default("combo"),
  offerPrice: z.number().int().min(0).optional().nullable(),
  originalPrice: z.number().int().min(0).optional().nullable(),
  discountPercent: z.number().int().min(0).max(100).optional().nullable(),
  minQty: z.number().int().min(1).optional().nullable(),
  bundleSize: z.number().int().min(1).optional().nullable(),
  eligibleCategoryIds: z.array(z.number()).optional().nullable(),
  buyQty: z.number().int().min(1).optional().nullable(),
  getQty: z.number().int().min(1).optional().nullable(),
  announcementText: z.string().optional().nullable(),
  active: z.boolean().default(true),
  featured: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
});

router.get("/admin/offers", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const offers = await db.select().from(offersTable).orderBy(offersTable.sortOrder, desc(offersTable.createdAt));
  const enriched = await Promise.all(offers.map(enrichOffer));
  res.json(enriched);
});

router.post("/admin/offers", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = offerSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error }); return; }
  const { startsAt, endsAt, ...rest } = parsed.data;
  const [offer] = await db.insert(offersTable).values({
    ...rest,
    eligibleCategoryIds: rest.eligibleCategoryIds ?? [],
    startsAt: startsAt ? new Date(startsAt) : null,
    endsAt: endsAt ? new Date(endsAt) : null,
  }).returning();
  res.status(201).json(await enrichOffer(offer));
});

router.put("/admin/offers/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = offerSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { startsAt, endsAt, ...rest } = parsed.data;
  const updateData: Record<string, unknown> = { ...rest };
  if (startsAt !== undefined) updateData.startsAt = startsAt ? new Date(startsAt) : null;
  if (endsAt !== undefined) updateData.endsAt = endsAt ? new Date(endsAt) : null;
  const [offer] = await db.update(offersTable).set(updateData).where(eq(offersTable.id, id)).returning();
  if (!offer) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichOffer(offer));
});

router.delete("/admin/offers/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(offersTable).where(eq(offersTable.id, id));
  res.status(204).send();
});

// ── Offer Products ────────────────────────────────────────────────────────────

router.put("/admin/offers/:id/products", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const schema = z.array(z.object({ productId: z.number().int(), quantity: z.number().int().min(1).default(1), role: z.string().default("included"), sortOrder: z.number().int().default(0) }));
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  await db.delete(offerProductsTable).where(eq(offerProductsTable.offerId, id));
  if (parsed.data.length > 0) {
    await db.insert(offerProductsTable).values(parsed.data.map((p) => ({ ...p, offerId: id })));
  }
  const [offer] = await db.select().from(offersTable).where(eq(offersTable.id, id)).limit(1);
  res.json(await enrichOffer(offer));
});

// ── Announcements Admin ───────────────────────────────────────────────────────

router.get("/admin/announcements", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(announcementsTable).orderBy(announcementsTable.sortOrder);
  res.json(rows.map((r) => ({ ...r, startsAt: r.startsAt?.toISOString() ?? null, endsAt: r.endsAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() })));
});

const announcementSchema = z.object({
  message: z.string().min(1),
  emoji: z.string().optional().nullable(),
  link: z.string().optional().nullable(),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
});

router.post("/admin/announcements", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = announcementSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { startsAt, endsAt, ...rest } = parsed.data;
  const [row] = await db.insert(announcementsTable).values({ ...rest, startsAt: startsAt ? new Date(startsAt) : null, endsAt: endsAt ? new Date(endsAt) : null }).returning();
  res.status(201).json({ ...row, createdAt: row.createdAt.toISOString() });
});

router.put("/admin/announcements/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = announcementSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { startsAt, endsAt, ...rest } = parsed.data;
  const updateData: Record<string, unknown> = { ...rest };
  if (startsAt !== undefined) updateData.startsAt = startsAt ? new Date(startsAt) : null;
  if (endsAt !== undefined) updateData.endsAt = endsAt ? new Date(endsAt) : null;
  const [row] = await db.update(announcementsTable).set(updateData).where(eq(announcementsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...row, createdAt: row.createdAt.toISOString() });
});

router.delete("/admin/announcements/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(announcementsTable).where(eq(announcementsTable.id, id));
  res.status(204).send();
});

// ── Offer Stats ───────────────────────────────────────────────────────────────

router.get("/admin/offer-stats", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const [{ totalOffers }] = await db.select({ totalOffers: sql<number>`COUNT(*)::int` }).from(offersTable);
  const now = new Date();
  const [{ activeOffers }] = await db.select({ activeOffers: sql<number>`COUNT(*)::int` }).from(offersTable)
    .where(and(
      eq(offersTable.active, true),
      or(isNull(offersTable.startsAt), lte(offersTable.startsAt, now)),
      or(isNull(offersTable.endsAt), gte(offersTable.endsAt, now))
    ));
  const [{ featuredOffers }] = await db.select({ featuredOffers: sql<number>`COUNT(*)::int` }).from(offersTable).where(eq(offersTable.featured, true));
  res.json({ totalOffers, activeOffers, featuredOffers });
});

export default router;

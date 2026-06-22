import { Router } from "express";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, couponsTable, couponUsagesTable, productsTable, cartTable, cartItemsTable } from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";

const router = Router();

// ─── PUBLIC: active coupon codes for announcement bar ────────────────────────

router.get("/coupons/public", async (_req, res): Promise<void> => {
  const now = new Date();
  const coupons = await db
    .select({
      code: couponsTable.code,
      name: couponsTable.name,
      discountType: couponsTable.discountType,
      discountValue: couponsTable.discountValue,
      minOrderAmount: couponsTable.minOrderAmount,
      maxDiscountAmount: couponsTable.maxDiscountAmount,
      expiresAt: couponsTable.expiresAt,
    })
    .from(couponsTable)
    .where(eq(couponsTable.active, true));

  const active = coupons.filter(
    (c) => !c.expiresAt || new Date(c.expiresAt) > now
  );
  res.json(active);
});

// ─── ADMIN CRUD ──────────────────────────────────────────────────────────────

router.get("/admin/coupons", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const coupons = await db.select().from(couponsTable).orderBy(couponsTable.createdAt);
  const usageStats = await db.execute<{ coupon_id: number; total_discount: number; order_count: number }>(
    sql`SELECT coupon_id, SUM(discount_amount) as total_discount, COUNT(*) as order_count FROM coupon_usages GROUP BY coupon_id`
  );
  const statsMap = new Map(usageStats.rows.map((r) => [r.coupon_id, r]));
  const now = new Date();
  res.json(coupons.map((c) => {
    const stats = statsMap.get(c.id);
    return {
      ...c,
      totalDiscountGiven: stats ? Number(stats.total_discount) : 0,
      orderCount: stats ? Number(stats.order_count) : 0,
      isExpired: c.expiresAt ? new Date(c.expiresAt) < now : false,
      remainingUsage: c.usageLimit != null ? Math.max(0, c.usageLimit - c.usedCount) : null,
    };
  }));
});

const couponSchema = z.object({
  code: z.string().min(1).max(50).transform((s) => s.toUpperCase().trim()),
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.number().int().positive(),
  minOrderAmount: z.number().int().min(0).default(0),
  maxDiscountAmount: z.number().int().positive().optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  perUserLimit: z.number().int().positive().default(1),
  applicableProductIds: z.array(z.number()).optional().default([]),
  applicableCategoryIds: z.array(z.number()).optional().default([]),
  excludedProductIds: z.array(z.number()).optional().default([]),
  excludedCategoryIds: z.array(z.number()).optional().default([]),
  active: z.boolean().default(true),
  expiresAt: z.string().optional().nullable(),
});

router.post("/admin/coupons", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = couponSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() }); return; }
  const { expiresAt, ...rest } = parsed.data;
  const existing = await db.select({ id: couponsTable.id }).from(couponsTable).where(eq(couponsTable.code, rest.code)).limit(1);
  if (existing.length) { res.status(409).json({ error: "Coupon code already exists" }); return; }
  const [coupon] = await db.insert(couponsTable).values({
    ...rest,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
  }).returning();
  res.status(201).json(coupon);
});

router.put("/admin/coupons/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  const parsed = couponSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { expiresAt, ...rest } = parsed.data;
  const update: Record<string, unknown> = { ...rest };
  if (expiresAt !== undefined) update.expiresAt = expiresAt ? new Date(expiresAt) : null;
  const [coupon] = await db.update(couponsTable).set(update).where(eq(couponsTable.id, id)).returning();
  if (!coupon) { res.status(404).json({ error: "Coupon not found" }); return; }
  res.json(coupon);
});

router.patch("/admin/coupons/:id/toggle", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  const [existing] = await db.select().from(couponsTable).where(eq(couponsTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Coupon not found" }); return; }
  const [coupon] = await db.update(couponsTable).set({ active: !existing.active }).where(eq(couponsTable.id, id)).returning();
  res.json(coupon);
});

router.delete("/admin/coupons/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  await db.delete(couponUsagesTable).where(eq(couponUsagesTable.couponId, id));
  await db.delete(couponsTable).where(eq(couponsTable.id, id));
  res.json({ success: true });
});

router.get("/admin/coupons/:id/usages", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  const usages = await db.execute<{ id: number; user_id: number; order_id: number; discount_amount: number; created_at: string; user_name: string; user_email: string }>(
    sql`SELECT cu.*, u.name as user_name, u.email as user_email FROM coupon_usages cu LEFT JOIN users u ON cu.user_id = u.id WHERE cu.coupon_id = ${id} ORDER BY cu.created_at DESC LIMIT 100`
  );
  res.json(usages.rows);
});

// ─── PUBLIC: VALIDATE COUPON ─────────────────────────────────────────────────

export async function validateCoupon(couponCode: string, userId: number, cartTotal: number): Promise<{
  valid: true; coupon: typeof couponsTable.$inferSelect; discountAmount: number;
} | { valid: false; error: string }> {
  const code = couponCode.toUpperCase().trim();
  const [coupon] = await db.select().from(couponsTable).where(and(eq(couponsTable.code, code), eq(couponsTable.active, true))).limit(1);
  if (!coupon) return { valid: false, error: "Invalid coupon code" };
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return { valid: false, error: "This coupon has expired" };
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) return { valid: false, error: "Coupon usage limit reached" };
  if (cartTotal < coupon.minOrderAmount) return { valid: false, error: `Minimum order amount of ₹${coupon.minOrderAmount} required` };

  const userUsages = await db.select().from(couponUsagesTable).where(and(eq(couponUsagesTable.couponId, coupon.id), eq(couponUsagesTable.userId, userId)));
  if (userUsages.length >= coupon.perUserLimit) return { valid: false, error: `You can only use this coupon ${coupon.perUserLimit} time${coupon.perUserLimit > 1 ? "s" : ""}` };

  let discountAmount: number;
  if (coupon.discountType === "percentage") {
    discountAmount = Math.floor((cartTotal * coupon.discountValue) / 100);
    if (coupon.maxDiscountAmount != null) discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
  } else {
    discountAmount = Math.min(coupon.discountValue, cartTotal);
  }

  return { valid: true, coupon, discountAmount };
}

router.post("/coupons/validate", authenticate, async (req, res): Promise<void> => {
  const { code } = req.body;
  if (!code || typeof code !== "string") { res.status(400).json({ error: "Coupon code required" }); return; }

  const [cart] = await db.select().from(cartTable).where(eq(cartTable.userId, req.user!.userId)).limit(1);
  let cartTotal = 0;
  if (cart) {
    const items = await db.execute<{ total: number }>(
      sql`SELECT SUM(p.price * ci.quantity) as total FROM cart_items ci JOIN products p ON ci.product_id = p.id WHERE ci.cart_id = ${cart.id}`
    );
    cartTotal = Number(items.rows[0]?.total ?? 0);
  }

  const result = await validateCoupon(code, req.user!.userId, cartTotal);
  if (!result.valid) { res.status(400).json({ error: result.error }); return; }
  res.json({
    valid: true,
    code: result.coupon.code,
    name: result.coupon.name,
    discountType: result.coupon.discountType,
    discountValue: result.coupon.discountValue,
    discountAmount: result.discountAmount,
    cartTotal,
    finalTotal: Math.max(0, cartTotal - result.discountAmount),
  });
});

export default router;

import { Router } from "express";
import { eq, sql, lt, gt, desc, and, inArray, avg, count } from "drizzle-orm";
import { z } from "zod";
import { db, productsTable, ordersTable, usersTable, categoriesTable, orderItemsTable, cartTable, cartItemsTable, wishlistTable, reviewsTable, reviewVotesTable, reviewRepliesTable, reviewReportsTable, questionsTable, questionAnswersTable, inventoryHistoryTable, storeSettingsTable, SETTING_DEFAULTS } from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";
import { formatProduct } from "./products.js";
import { buildOrderResponse } from "./orders.js";
import multer from "multer";
import type { Request } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createWriteStream } from "fs";
import { pipeline } from "stream/promises";
import { Readable } from "stream";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, "../../farm-by-gaavwala/public/uploads");
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

const router = Router();

function formatUser(u: typeof usersTable.$inferSelect & { orderCount?: number; totalSpent?: number }) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone ?? null,
    role: u.role,
    blocked: u.blocked,
    orderCount: u.orderCount ?? 0,
    totalSpent: u.totalSpent ?? 0,
    createdAt: u.createdAt.toISOString(),
  };
}

function formatCategory(c: typeof categoriesTable.$inferSelect & { productCount?: number }) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? null,
    emoji: c.emoji ?? null,
    productCount: c.productCount ?? 0,
    createdAt: c.createdAt.toISOString(),
  };
}

router.get("/admin/dashboard", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const [{ count: totalOrders }] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable);
  const [{ count: totalUsers }] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  const [{ count: totalProducts }] = await db.select({ count: sql<number>`count(*)::int` }).from(productsTable);
  const [{ sum }] = await db.select({ sum: sql<number>`coalesce(sum(total),0)::int` }).from(ordersTable).where(eq(ordersTable.paymentStatus, "paid"));
  const [{ count: pendingOrders }] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable).where(eq(ordersTable.status, "pending"));
  const [{ count: lowStockCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(productsTable).where(lt(productsTable.stock, 10));
  const recent = await db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt)).limit(5);
  res.json({
    totalOrders: totalOrders ?? 0,
    totalRevenue: sum ?? 0,
    totalUsers: totalUsers ?? 0,
    totalProducts: totalProducts ?? 0,
    pendingOrders: pendingOrders ?? 0,
    lowStockCount: lowStockCount ?? 0,
    recentOrders: await Promise.all(recent.map(buildOrderResponse)),
  });
});

router.get("/admin/products", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  res.json((await db.select().from(productsTable).orderBy(desc(productsTable.createdAt))).map(formatProduct));
});

const sizeVariantSchema = z.object({
  price: z.number().int().min(0),
  stock: z.number().int().min(0),
});

const productInputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional(),
  price: z.number().int().min(0),
  originalPrice: z.number().int().optional(),
  stock: z.number().int().min(0),
  sizes: z.record(z.string(), sizeVariantSchema).optional(),
  categoryId: z.number().int().optional(),
  images: z.array(z.string()).optional(),
  badge: z.string().optional(),
  emoji: z.string().optional(),
  featured: z.boolean().optional(),
  active: z.boolean().optional(),
  shelfLifeDays: z.number().int().min(1).optional().nullable(),
});

// router.post("/admin/products", authenticate, requireAdmin, async (req, res): Promise<void> => {
//   const parsed = productInputSchema.safeParse(req.body);
//   if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
//   const [product] = await db.insert(productsTable).values(parsed.data).returning();
//   res.status(201).json(formatProduct(product));
// });

router.post(
  "/admin/products",
  authenticate,
  requireAdmin,
  async (req, res): Promise<void> => {
    try {
      const parsed = productInputSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: "Invalid data", details: parsed.error });
        return;
      }

      const slugBase = parsed.data.name
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
      const slug = `${slugBase}-${Date.now()}`;

      const images: string[] = Array.isArray(parsed.data.images) ? parsed.data.images : [];

      const insertData = { ...parsed.data, slug, images, active: parsed.data.active ?? true, featured: parsed.data.featured ?? false };
      if (insertData.sizes && typeof insertData.sizes === "object") {
        const sizeMap = insertData.sizes as Record<string, { price: number; stock: number }>;
        insertData.stock = Object.values(sizeMap).reduce((sum, sv) => sum + (sv.stock ?? 0), 0);
      }

      const [product] = await db
        .insert(productsTable)
        .values(insertData)
        .returning();

      res.json(product);
    } catch (err: any) {
      console.error("PRODUCT INSERT ERROR:", err);
      res.status(500).json({
        error: "Failed to create product",
        message: err.message,
      });
    }
  }
);

router.put("/admin/products/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const [existing] = await db.select({ id: productsTable.id }).from(productsTable).where(eq(productsTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Product not found" }); return; }
  const parsed = productInputSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const updateData = { ...parsed.data };
  if (updateData.sizes && typeof updateData.sizes === "object") {
    const sizeMap = updateData.sizes as Record<string, { price: number; stock: number }>;
    updateData.stock = Object.values(sizeMap).reduce((sum, sv) => sum + (sv.stock ?? 0), 0);
  }
  const [updated] = await db.update(productsTable).set(updateData).where(eq(productsTable.id, id)).returning();
  res.json(formatProduct(updated));
});

router.delete("/admin/products/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(productsTable).where(eq(productsTable.id, id));
  res.status(204).send();
});

router.get("/admin/chart-data", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const DAYS   = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

  // Monthly paid revenue for the current calendar year
  const monthlyRows = await db.execute(sql`
    SELECT EXTRACT(MONTH FROM created_at)::int AS m,
           COALESCE(SUM(total), 0)::int        AS revenue
    FROM   orders
    WHERE  payment_status = 'paid'
      AND  EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW())
    GROUP  BY m
  `);
  const monthMap = new Map<number, number>(
    (monthlyRows.rows as { m: number; revenue: number }[]).map((r) => [r.m, r.revenue])
  );
  const revenueData = MONTHS.map((month, i) => ({ month, revenue: monthMap.get(i + 1) ?? 0 }));

  // Daily order counts for the current ISO week (Mon–Sun)
  const weeklyRows = await db.execute(sql`
    SELECT EXTRACT(ISODOW FROM created_at)::int AS dow,
           COUNT(*)::int                         AS orders
    FROM   orders
    WHERE  created_at >= DATE_TRUNC('week', NOW())
      AND  created_at <  DATE_TRUNC('week', NOW()) + INTERVAL '7 days'
    GROUP  BY dow
  `);
  const dayMap = new Map<number, number>(
    (weeklyRows.rows as { dow: number; orders: number }[]).map((r) => [r.dow, r.orders])
  );
  // ISODOW: 1=Mon … 7=Sun
  const weeklyData = DAYS.map((day, i) => ({ day, orders: dayMap.get(i + 1) ?? 0 }));

  res.json({ revenueData, weeklyData });
});

router.get("/admin/top-products", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      productId: orderItemsTable.productId,
      name: productsTable.name,
      emoji: productsTable.emoji,
      totalQty: sql<number>`coalesce(sum(${orderItemsTable.quantity}),0)::int`,
      totalRevenue: sql<number>`coalesce(sum(${orderItemsTable.quantity} * ${orderItemsTable.price}),0)::int`,
    })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
    .where(eq(ordersTable.status, "delivered"))
    .groupBy(orderItemsTable.productId, productsTable.name, productsTable.emoji)
    .orderBy(desc(sql`sum(${orderItemsTable.quantity} * ${orderItemsTable.price})`))
    .limit(8);

  // per-size breakdown for the same products
  const productIds = rows.map((r) => r.productId);
  type SizeRow = { product_id: number; size: string; qty: number; revenue: number };
  let sizeRows: SizeRow[] = [];
  if (productIds.length > 0) {
    const sr = await db.execute(sql`
      SELECT oi.product_id, oi.size,
             SUM(oi.quantity)::int              AS qty,
             SUM(oi.quantity * oi.price)::int   AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status = 'delivered'
        AND oi.product_id = ANY(ARRAY[${sql.raw(productIds.join(","))}]::int[])
      GROUP BY oi.product_id, oi.size
      ORDER BY oi.product_id, oi.size
    `);
    sizeRows = sr.rows as SizeRow[];
  }

  res.json(rows.map((r) => ({
    name: r.name,
    emoji: r.emoji ?? "🌿",
    revenue: r.totalRevenue,
    qty: r.totalQty,
    sizeBreakdown: sizeRows
      .filter((s) => s.product_id === r.productId)
      .map((s) => ({ size: s.size, qty: s.qty, revenue: s.revenue })),
  })));
});

router.get("/admin/orders", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const orders = await db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt));
  res.json(await Promise.all(orders.map(buildOrderResponse)));
});

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;

router.put("/admin/orders/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }

  const [current] = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
  if (!current) { res.status(404).json({ error: "Order not found" }); return; }

  if (current.status === "delivered") {
    res.status(409).json({ error: "Order is already delivered and locked. Stock was already deducted." });
    return;
  }

  const { status, paymentStatus } = req.body as { status?: string; paymentStatus?: string };
  const updates: Record<string, unknown> = {};
  if (status !== undefined) {
    if (!(ORDER_STATUSES as readonly string[]).includes(status)) { res.status(400).json({ error: "Invalid status" }); return; }
    updates.status = status;
  }
  if (paymentStatus !== undefined) {
    if (!["pending", "paid", "failed", "refunded"].includes(paymentStatus)) { res.status(400).json({ error: "Invalid paymentStatus" }); return; }
    updates.paymentStatus = paymentStatus;
  }
  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "Nothing to update" }); return; }

  const updated = await db.transaction(async (tx) => {
    const [result] = await tx.update(ordersTable).set(updates).where(eq(ordersTable.id, id)).returning();
    return result;
  });

  if (!updated) { res.status(404).json({ error: "Order not found" }); return; }
  res.json(await buildOrderResponse(updated));
});

router.get("/admin/users", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  const orderStats = await db
    .select({
      userId: ordersTable.userId,
      orderCount: sql<number>`count(*)::int`,
      totalSpent: sql<number>`coalesce(sum(total),0)::int`,
    })
    .from(ordersTable)
    .groupBy(ordersTable.userId);

  const statsMap = new Map(orderStats.map((s) => [s.userId, s]));
  res.json(users.map((u) => formatUser({ ...u, orderCount: statsMap.get(u.id)?.orderCount ?? 0, totalSpent: statsMap.get(u.id)?.totalSpent ?? 0 })));
});

router.delete("/admin/users/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [existing] = await db.select({ id: usersTable.id, role: usersTable.role }).from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "User not found" }); return; }
  if (existing.role === "admin") { res.status(403).json({ error: "Cannot delete admin accounts" }); return; }
  // cascade: wishlist → cart items → cart → order items → orders → user
  const userCarts = await db.select({ id: cartTable.id }).from(cartTable).where(eq(cartTable.userId, id));
  for (const cart of userCarts) {
    await db.delete(cartItemsTable).where(eq(cartItemsTable.cartId, cart.id));
  }
  await db.delete(cartTable).where(eq(cartTable.userId, id));
  await db.delete(wishlistTable).where(eq(wishlistTable.userId, id));
  const userOrders = await db.select({ id: ordersTable.id }).from(ordersTable).where(eq(ordersTable.userId, id));
  for (const order of userOrders) {
    await db.delete(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
  }
  await db.delete(ordersTable).where(eq(ordersTable.userId, id));
  await db.delete(usersTable).where(eq(usersTable.id, id));
  res.status(204).send();
});

router.patch("/admin/users/:id/block", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = z.object({ blocked: z.boolean() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [updated] = await db.update(usersTable).set({ blocked: parsed.data.blocked }).where(eq(usersTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "User not found" }); return; }
  res.json(formatUser(updated));
});

router.get("/admin/categories", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const cats = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  const counts = await db
    .select({ categoryId: productsTable.categoryId, count: sql<number>`count(*)::int` })
    .from(productsTable)
    .groupBy(productsTable.categoryId);
  const countMap = new Map(counts.map((c) => [c.categoryId, c.count]));
  res.json(cats.map((c) => formatCategory({ ...c, productCount: countMap.get(c.id) ?? 0 })));
});

const categorySchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional(),
  emoji: z.string().optional(),
});

router.post("/admin/categories", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [cat] = await db.insert(categoriesTable).values(parsed.data).returning();
  res.status(201).json(formatCategory(cat));
});

router.put("/admin/categories/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = categorySchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [updated] = await db.update(categoriesTable).set(parsed.data).where(eq(categoriesTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Category not found" }); return; }
  res.json(formatCategory(updated));
});

router.delete("/admin/categories/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(categoriesTable).where(eq(categoriesTable.id, id));
  res.status(204).send();
});

router.get("/admin/stats/monthly", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.execute(sql`
    SELECT
      TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YY') AS month,
      COALESCE(SUM(total), 0)::int AS revenue,
      COUNT(*)::int AS orders
    FROM orders
    WHERE created_at >= NOW() - INTERVAL '6 months'
    GROUP BY DATE_TRUNC('month', created_at)
    ORDER BY DATE_TRUNC('month', created_at)
  `);
  res.json(rows.rows);
});

const LOW_STOCK_THRESHOLD = 10;

router.get("/admin/inventory", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const lowOnly = req.query.lowStock === "true";
  let query = db.select().from(productsTable).orderBy(productsTable.stock);
  const products = lowOnly
    ? await db.select().from(productsTable).where(lt(productsTable.stock, LOW_STOCK_THRESHOLD)).orderBy(productsTable.stock)
    : await query;
  res.json(products.map(formatProduct));
});

router.get("/admin/inventory/alerts", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const [outOfStock, lowStock] = await Promise.all([
    db.select().from(productsTable).where(eq(productsTable.stock, 0)).orderBy(productsTable.name),
    db.select().from(productsTable).where(and(gt(productsTable.stock, 0), lt(productsTable.stock, LOW_STOCK_THRESHOLD))).orderBy(productsTable.stock),
  ]);
  res.json({
    outOfStock: outOfStock.map(formatProduct),
    lowStock: lowStock.map(formatProduct),
    threshold: LOW_STOCK_THRESHOLD,
  });
});

router.patch("/admin/inventory/bulk", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const schema = z.object({
    updates: z.array(z.object({
      productId: z.number().int().positive(),
      stock: z.number().int().min(0),
    })).min(1).max(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() }); return; }

  const results = await db.transaction(async (tx) => {
    const updated = [];
    for (const { productId, stock } of parsed.data.updates) {
      const [product] = await tx.update(productsTable).set({ stock }).where(eq(productsTable.id, productId)).returning();
      if (product) updated.push(formatProduct(product));
    }
    return updated;
  });

  res.json({ updated: results, count: results.length });
});

// ─── Per-Size Inventory Actions ──────────────────────────────────────────────

const VALID_SIZES = ["100g", "200g", "500g", "1000g"] as const;
type ValidSize = typeof VALID_SIZES[number];

const sizeActionSchema = z.object({
  size: z.enum(VALID_SIZES),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
});

router.post("/admin/inventory/:productId/restock", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const productId = parseInt(String(req.params.productId));
  if (isNaN(productId)) { res.status(400).json({ error: "Invalid productId" }); return; }
  const parsed = sizeActionSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() }); return; }
  const { size, quantity, notes } = parsed.data;

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId)).limit(1);
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }

  const sizes = (product.sizes as Record<string, { price: number; stock: number }>) ?? {};
  const beforeStock = sizes[size]?.stock ?? 0;
  const afterStock = beforeStock + quantity;
  const updatedSizes = { ...sizes, [size]: { price: sizes[size]?.price ?? 0, stock: afterStock } };
  const newTotal = (Object.values(updatedSizes) as { price: number; stock: number }[]).reduce((s, v) => s + v.stock, 0);

  const [updated] = await db.update(productsTable).set({ sizes: updatedSizes, stock: newTotal }).where(eq(productsTable.id, productId)).returning();
  await db.insert(inventoryHistoryTable).values({ productId, productName: product.name, size, action: "restock", quantity, beforeStock, afterStock, notes: notes ?? null, adminUserId: req.user!.userId, adminEmail: req.user!.email });
  res.json(formatProduct(updated));
});

router.post("/admin/inventory/:productId/deduct", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const productId = parseInt(String(req.params.productId));
  if (isNaN(productId)) { res.status(400).json({ error: "Invalid productId" }); return; }
  const parsed = sizeActionSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() }); return; }
  const { size, quantity, notes } = parsed.data;

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId)).limit(1);
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }

  const sizes = (product.sizes as Record<string, { price: number; stock: number }>) ?? {};
  const beforeStock = sizes[size]?.stock ?? 0;
  if (quantity > beforeStock) { res.status(400).json({ error: `Cannot deduct ${quantity} from ${size} — only ${beforeStock} in stock` }); return; }
  const afterStock = Math.max(0, beforeStock - quantity);
  const updatedSizes = { ...sizes, [size]: { price: sizes[size]?.price ?? 0, stock: afterStock } };
  const newTotal = (Object.values(updatedSizes) as { price: number; stock: number }[]).reduce((s, v) => s + v.stock, 0);

  const [updated] = await db.update(productsTable).set({ sizes: updatedSizes, stock: newTotal }).where(eq(productsTable.id, productId)).returning();
  await db.insert(inventoryHistoryTable).values({ productId, productName: product.name, size, action: "deduct", quantity, beforeStock, afterStock, notes: notes ?? null, adminUserId: req.user!.userId, adminEmail: req.user!.email });
  res.json(formatProduct(updated));
});

router.get("/admin/inventory/history", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const productId = req.query.productId ? parseInt(String(req.query.productId)) : null;
  const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit ?? "100"))));
  const offset = Math.max(0, parseInt(String(req.query.offset ?? "0")));

  const rows = productId && !isNaN(productId)
    ? await db.select().from(inventoryHistoryTable).where(eq(inventoryHistoryTable.productId, productId)).orderBy(desc(inventoryHistoryTable.createdAt)).limit(limit).offset(offset)
    : await db.select().from(inventoryHistoryTable).orderBy(desc(inventoryHistoryTable.createdAt)).limit(limit).offset(offset);

  res.json(rows);
});

router.get("/admin/inventory/variant-report", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const products = await db.select({ id: productsTable.id, name: productsTable.name, emoji: productsTable.emoji, sizes: productsTable.sizes }).from(productsTable).orderBy(productsTable.name);

  const salesResult = await db.execute(sql`
    SELECT oi.product_id, oi.size,
           COALESCE(SUM(oi.quantity), 0)::int            AS qty_sold,
           COALESCE(SUM(oi.quantity * oi.price), 0)::int AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.status != 'cancelled'
    GROUP BY oi.product_id, oi.size
  `);
  type SRow = { product_id: number; size: string; qty_sold: number; revenue: number };
  const salesMap = new Map<string, { qtySold: number; revenue: number }>();
  for (const r of salesResult.rows as SRow[]) {
    salesMap.set(`${r.product_id}-${r.size}`, { qtySold: r.qty_sold, revenue: r.revenue });
  }

  const report = [];
  for (const p of products) {
    const sizes = (p.sizes as Record<string, { price: number; stock: number }>) ?? {};
    for (const sz of VALID_SIZES) {
      const sv = sizes[sz];
      if (!sv) continue;
      const sales = salesMap.get(`${p.id}-${sz}`) ?? { qtySold: 0, revenue: 0 };
      report.push({ productId: p.id, productName: p.name, emoji: p.emoji ?? "🌿", size: sz, currentStock: sv.stock, price: sv.price, qtySold: sales.qtySold, revenue: sales.revenue });
    }
  }
  res.json(report);
});

router.post("/admin/upload-file", authenticate, requireAdmin, upload.single("image"), (req, res): void => {
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  res.json({ localUrl: `/uploads/${req.file.filename}` });
});

router.post("/admin/upload-image", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const { url } = req.body as { url?: string };
  if (!url || typeof url !== "string" || !url.startsWith("http")) {
    res.status(400).json({ error: "Valid image URL required" });
    return;
  }
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; FarmByGaavwala/1.0)" },
    });
    if (!response.ok) throw new Error(`Fetch failed: ${response.status}`);
    const contentType = response.headers.get("content-type") ?? "image/jpeg";
    const extMap: Record<string, string> = {
      "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/png": ".png",
      "image/webp": ".webp", "image/gif": ".gif", "image/svg+xml": ".svg",
      "image/avif": ".avif",
    };
    let ext = extMap[contentType.split(";")[0].trim()] ?? ".jpg";
    const urlExt = path.extname(new URL(url).pathname).toLowerCase();
    if ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif"].includes(urlExt)) ext = urlExt === ".jpeg" ? ".jpg" : urlExt;
    const filename = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    const dest = path.join(UPLOADS_DIR, filename);
    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(dest, buffer);
    res.json({ localUrl: `/uploads/${filename}` });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "Failed to download image", details: msg });
  }
});

// ─── Admin Review Management ──────────────────────────────────────────────────

router.get("/admin/reviews", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const { status: statusFilter, page = "1", limit = "20", productId: productIdFilter } = req.query as Record<string, string>;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (pageNum - 1) * limitNum;

  const conditions: any[] = [];
  if (statusFilter && statusFilter !== "all") conditions.push(eq(reviewsTable.status, statusFilter));
  if (productIdFilter) conditions.push(eq(reviewsTable.productId, parseInt(productIdFilter)));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: reviewsTable.id,
      productId: reviewsTable.productId,
      userId: reviewsTable.userId,
      rating: reviewsTable.rating,
      title: reviewsTable.title,
      comment: reviewsTable.comment,
      status: reviewsTable.status,
      verifiedPurchase: reviewsTable.verifiedPurchase,
      mediaUrls: reviewsTable.mediaUrls,
      createdAt: reviewsTable.createdAt,
      updatedAt: reviewsTable.updatedAt,
      userName: usersTable.name,
      productName: productsTable.name,
    })
    .from(reviewsTable)
    .innerJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
    .innerJoin(productsTable, eq(reviewsTable.productId, productsTable.id))
    .where(whereClause)
    .orderBy(desc(reviewsTable.createdAt))
    .limit(limitNum)
    .offset(offset);

  const [totalRow] = await db
    .select({ cnt: count(reviewsTable.id) })
    .from(reviewsTable)
    .where(whereClause);

  // Get report counts
  const reviewIds = rows.map((r) => r.id);
  const reportCounts = reviewIds.length > 0
    ? await db
        .select({ reviewId: reviewReportsTable.reviewId, cnt: count(reviewReportsTable.id) })
        .from(reviewReportsTable)
        .where(inArray(reviewReportsTable.reviewId, reviewIds))
        .groupBy(reviewReportsTable.reviewId)
    : [];
  const reportMap = new Map(reportCounts.map((r) => [r.reviewId, Number(r.cnt)]));

  // Get replies
  const allReplies = reviewIds.length > 0
    ? await db
        .select({
          id: reviewRepliesTable.id,
          reviewId: reviewRepliesTable.reviewId,
          reply: reviewRepliesTable.reply,
          createdAt: reviewRepliesTable.createdAt,
          adminName: usersTable.name,
        })
        .from(reviewRepliesTable)
        .innerJoin(usersTable, eq(reviewRepliesTable.adminId, usersTable.id))
        .where(inArray(reviewRepliesTable.reviewId, reviewIds))
    : [];
  const repliesMap = new Map<number, typeof allReplies>();
  for (const r of allReplies) {
    if (!repliesMap.has(r.reviewId)) repliesMap.set(r.reviewId, []);
    repliesMap.get(r.reviewId)!.push(r);
  }

  res.json({
    reviews: rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      productName: r.productName,
      userId: r.userId,
      userName: r.userName,
      rating: r.rating,
      title: r.title ?? null,
      comment: r.comment ?? null,
      status: r.status,
      verifiedPurchase: r.verifiedPurchase,
      mediaUrls: r.mediaUrls ?? [],
      reportCount: reportMap.get(r.id) ?? 0,
      replies: (repliesMap.get(r.id) ?? []).map((rep) => ({
        id: rep.id,
        reply: rep.reply,
        adminName: rep.adminName,
        createdAt: rep.createdAt.toISOString(),
      })),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
    total: Number(totalRow?.cnt ?? 0),
    page: pageNum,
    limit: limitNum,
  });
});

router.patch("/admin/reviews/:reviewId/status", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const reviewId = parseInt(req.params.reviewId);
  if (isNaN(reviewId)) { res.status(400).json({ error: "Invalid review ID" }); return; }

  const parsed = z.object({ status: z.enum(["approved", "rejected", "hidden", "pending"]) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "status must be approved, rejected, hidden, or pending" }); return; }

  const [existing] = await db.select().from(reviewsTable).where(eq(reviewsTable.id, reviewId)).limit(1);
  if (!existing) { res.status(404).json({ error: "Review not found" }); return; }

  const [updated] = await db
    .update(reviewsTable)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(reviewsTable.id, reviewId))
    .returning();

  // Recompute product rating after status change
  const [stats] = await db
    .select({ avgRating: avg(reviewsTable.rating), total: count(reviewsTable.id) })
    .from(reviewsTable)
    .where(and(eq(reviewsTable.productId, existing.productId), eq(reviewsTable.status, "approved")));
  const avgRaw = stats?.avgRating ? parseFloat(String(stats.avgRating)) : 0;
  await db
    .update(productsTable)
    .set({ rating: Math.round(avgRaw * 10), reviewCount: Number(stats?.total ?? 0) })
    .where(eq(productsTable.id, existing.productId));

  res.json({ id: updated.id, status: updated.status });
});

router.delete("/admin/reviews/:reviewId", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const reviewId = parseInt(req.params.reviewId);
  if (isNaN(reviewId)) { res.status(400).json({ error: "Invalid review ID" }); return; }

  const [existing] = await db.select().from(reviewsTable).where(eq(reviewsTable.id, reviewId)).limit(1);
  if (!existing) { res.status(404).json({ error: "Review not found" }); return; }

  await db.delete(reviewVotesTable).where(eq(reviewVotesTable.reviewId, reviewId));
  await db.delete(reviewRepliesTable).where(eq(reviewRepliesTable.reviewId, reviewId));
  await db.delete(reviewReportsTable).where(eq(reviewReportsTable.reviewId, reviewId));
  await db.delete(reviewsTable).where(eq(reviewsTable.id, reviewId));

  // Recompute product rating
  const [stats] = await db
    .select({ avgRating: avg(reviewsTable.rating), total: count(reviewsTable.id) })
    .from(reviewsTable)
    .where(and(eq(reviewsTable.productId, existing.productId), eq(reviewsTable.status, "approved")));
  const avgRaw = stats?.avgRating ? parseFloat(String(stats.avgRating)) : 0;
  await db
    .update(productsTable)
    .set({ rating: Math.round(avgRaw * 10), reviewCount: Number(stats?.total ?? 0) })
    .where(eq(productsTable.id, existing.productId));

  res.status(204).send();
});

router.get("/admin/reviews/analytics", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  // Overall stats
  const [overall] = await db
    .select({
      totalReviews: count(reviewsTable.id),
      avgRating: avg(reviewsTable.rating),
    })
    .from(reviewsTable)
    .where(eq(reviewsTable.status, "approved"));

  // Rating distribution
  const distribution = await db
    .select({ rating: reviewsTable.rating, cnt: count(reviewsTable.id) })
    .from(reviewsTable)
    .where(eq(reviewsTable.status, "approved"))
    .groupBy(reviewsTable.rating);

  // Reviews by day for last 30 days
  const dailyRows = await db.execute(sql`
    SELECT DATE(created_at) AS day, COUNT(*)::int AS cnt
    FROM reviews
    WHERE created_at >= NOW() - INTERVAL '30 days'
      AND status = 'approved'
    GROUP BY DATE(created_at)
    ORDER BY day
  `);

  // Per-product avg rating and count
  const perProduct = await db
    .select({
      productId: reviewsTable.productId,
      productName: productsTable.name,
      avgRating: avg(reviewsTable.rating),
      totalReviews: count(reviewsTable.id),
    })
    .from(reviewsTable)
    .innerJoin(productsTable, eq(reviewsTable.productId, productsTable.id))
    .where(eq(reviewsTable.status, "approved"))
    .groupBy(reviewsTable.productId, productsTable.name)
    .orderBy(desc(count(reviewsTable.id)));

  const productStats = perProduct.map((p) => ({
    productId: p.productId,
    productName: p.productName,
    avgRating: p.avgRating ? parseFloat(parseFloat(String(p.avgRating)).toFixed(1)) : 0,
    totalReviews: Number(p.totalReviews),
  }));

  const mostReviewed = [...productStats].sort((a, b) => b.totalReviews - a.totalReviews).slice(0, 5);
  const lowestRated = [...productStats].filter((p) => p.totalReviews > 0).sort((a, b) => a.avgRating - b.avgRating).slice(0, 5);

  res.json({
    totalReviews: Number(overall?.totalReviews ?? 0),
    averageRating: overall?.avgRating ? parseFloat(parseFloat(String(overall.avgRating)).toFixed(1)) : 0,
    ratingDistribution: [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: Number(distribution.find((d) => d.rating === star)?.cnt ?? 0),
    })),
    dailyGrowth: (dailyRows.rows as { day: string; cnt: number }[]).map((r) => ({
      day: r.day,
      count: r.cnt,
    })),
    mostReviewed,
    lowestRated,
    productStats,
  });
});

// ─── GET /api/admin/questions ─────────────────────────────────────────────────
router.get("/admin/questions", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const questions = await db
    .select({
      id: questionsTable.id,
      question: questionsTable.question,
      createdAt: questionsTable.createdAt,
      userId: questionsTable.userId,
      productId: questionsTable.productId,
      userName: usersTable.name,
      productName: productsTable.name,
    })
    .from(questionsTable)
    .innerJoin(usersTable, eq(questionsTable.userId, usersTable.id))
    .leftJoin(productsTable, eq(questionsTable.productId, productsTable.id))
    .orderBy(desc(questionsTable.createdAt))
    .limit(100);

  const questionIds = questions.map((q) => q.id);
  const answers = questionIds.length > 0
    ? await db
        .select({
          id: questionAnswersTable.id,
          questionId: questionAnswersTable.questionId,
          answer: questionAnswersTable.answer,
          isAdmin: questionAnswersTable.isAdmin,
          createdAt: questionAnswersTable.createdAt,
          userName: usersTable.name,
        })
        .from(questionAnswersTable)
        .innerJoin(usersTable, eq(questionAnswersTable.userId, usersTable.id))
        .where(inArray(questionAnswersTable.questionId, questionIds))
        .orderBy(desc(questionAnswersTable.isAdmin), questionAnswersTable.createdAt)
    : [];

  const answersMap = new Map<number, typeof answers>();
  for (const a of answers) {
    if (!answersMap.has(a.questionId)) answersMap.set(a.questionId, []);
    answersMap.get(a.questionId)!.push(a);
  }

  res.json(
    questions.map((q) => ({
      id: q.id,
      question: q.question,
      userId: q.userId,
      productId: q.productId,
      productName: q.productName ?? null,
      userName: q.userName,
      createdAt: q.createdAt.toISOString(),
      answers: (answersMap.get(q.id) ?? []).map((a) => ({
        id: a.id,
        answer: a.answer,
        isAdmin: a.isAdmin,
        userName: a.userName,
        createdAt: a.createdAt.toISOString(),
      })),
    })),
  );
});

// ══════════════════════════════════════════════════════════════
// SALES REPORT
// ══════════════════════════════════════════════════════════════
router.get("/admin/sales-report", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const type = (req.query.type as string) || "month";
  // Validate date strings — only allow YYYY-MM-DD format to prevent injection
  const isValidDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const startDate = isValidDate(req.query.startDate) ? req.query.startDate : undefined;
  const endDate   = isValidDate(req.query.endDate)   ? req.query.endDate   : undefined;

  // Drizzle sql`` template properly binds parameters as $1, $2 placeholders
  const startCond = startDate ? sql`AND o.created_at >= ${startDate}::date`                            : sql``;
  const endCond   = endDate   ? sql`AND o.created_at <  (${endDate}::date + interval '1 day')` : sql``;

  // ── SUMMARY (subquery-aggregated qty avoids double-counting multi-item orders) ──
  const summaryRes = await db.execute(sql`
    SELECT
      COUNT(o.id)::int                                                                    AS "totalOrders",
      COALESCE(SUM(oi_agg.qty), 0)::int                                                   AS "totalQuantity",
      COALESCE(SUM(o.total), 0)::int                                                      AS "totalSales",
      COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total ELSE 0 END),0)::int     AS "revenue"
    FROM orders o
    LEFT JOIN (SELECT order_id, SUM(quantity)::int AS qty FROM order_items GROUP BY order_id) oi_agg
           ON oi_agg.order_id = o.id
    WHERE 1=1 ${startCond} ${endCond}
  `);
  const summary = (summaryRes.rows?.[0] ?? { totalOrders: 0, totalQuantity: 0, totalSales: 0, revenue: 0 }) as Record<string, unknown>;

  let rows: Record<string, unknown>[] = [];

  if (type === "date") {
    const r = await db.execute(sql`
      SELECT
        to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY')         AS period,
        COUNT(o.id)::int                                                          AS orders,
        COALESCE(SUM(oi_agg.qty), 0)::int                                         AS quantity,
        COALESCE(SUM(o.total), 0)::int                                            AS total,
        COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total ELSE 0 END),0)::int AS revenue
      FROM orders o
      LEFT JOIN (SELECT order_id, SUM(quantity)::int AS qty FROM order_items GROUP BY order_id) oi_agg
             ON oi_agg.order_id = o.id
      WHERE 1=1 ${startCond} ${endCond}
      GROUP BY to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY'),
               DATE_TRUNC('day', o.created_at AT TIME ZONE 'Asia/Kolkata')
      ORDER BY DATE_TRUNC('day', o.created_at AT TIME ZONE 'Asia/Kolkata') DESC
    `);
    rows = (r.rows ?? []) as Record<string, unknown>[];
  } else if (type === "month") {
    const r = await db.execute(sql`
      SELECT
        to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'Mon YYYY')            AS period,
        COUNT(o.id)::int                                                          AS orders,
        COALESCE(SUM(oi_agg.qty), 0)::int                                         AS quantity,
        COALESCE(SUM(o.total), 0)::int                                            AS total,
        COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total ELSE 0 END),0)::int AS revenue
      FROM orders o
      LEFT JOIN (SELECT order_id, SUM(quantity)::int AS qty FROM order_items GROUP BY order_id) oi_agg
             ON oi_agg.order_id = o.id
      WHERE 1=1 ${startCond} ${endCond}
      GROUP BY to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'Mon YYYY'),
               DATE_TRUNC('month', o.created_at AT TIME ZONE 'Asia/Kolkata')
      ORDER BY DATE_TRUNC('month', o.created_at AT TIME ZONE 'Asia/Kolkata') DESC
    `);
    rows = (r.rows ?? []) as Record<string, unknown>[];
  } else if (type === "year") {
    const r = await db.execute(sql`
      SELECT
        to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY')                AS period,
        COUNT(o.id)::int                                                          AS orders,
        COALESCE(SUM(oi_agg.qty), 0)::int                                         AS quantity,
        COALESCE(SUM(o.total), 0)::int                                            AS total,
        COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total ELSE 0 END),0)::int AS revenue
      FROM orders o
      LEFT JOIN (SELECT order_id, SUM(quantity)::int AS qty FROM order_items GROUP BY order_id) oi_agg
             ON oi_agg.order_id = o.id
      WHERE 1=1 ${startCond} ${endCond}
      GROUP BY to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY')
      ORDER BY to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY') DESC
    `);
    rows = (r.rows ?? []) as Record<string, unknown>[];
  } else if (type === "product") {
    const r = await db.execute(sql`
      SELECT
        COALESCE(oi.name, 'Unknown')                                              AS period,
        COALESCE(oi.emoji, '')                                                    AS emoji,
        COUNT(DISTINCT o.id)::int                                                  AS orders,
        SUM(oi.quantity)::int                                                      AS quantity,
        SUM(oi.quantity * oi.price)::int                                           AS total,
        SUM(CASE WHEN o.payment_status='paid' THEN oi.quantity*oi.price ELSE 0 END)::int AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE 1=1 ${startCond} ${endCond}
      GROUP BY oi.product_id, oi.name, oi.emoji
      ORDER BY SUM(oi.quantity * oi.price) DESC
    `);
    rows = (r.rows ?? []) as Record<string, unknown>[];
  } else if (type === "category") {
    const r = await db.execute(sql`
      SELECT
        COALESCE(c.name, 'Uncategorized')                                         AS period,
        COALESCE(c.emoji, '📦')                                                   AS emoji,
        COUNT(DISTINCT o.id)::int                                                  AS orders,
        SUM(oi.quantity)::int                                                      AS quantity,
        SUM(oi.quantity * oi.price)::int                                           AS total,
        SUM(CASE WHEN o.payment_status='paid' THEN oi.quantity*oi.price ELSE 0 END)::int AS revenue
      FROM order_items oi
      JOIN orders o          ON o.id  = oi.order_id
      JOIN products p        ON p.id  = oi.product_id
      LEFT JOIN categories c ON c.id  = p.category_id
      WHERE 1=1 ${startCond} ${endCond}
      GROUP BY p.category_id, c.name, c.emoji
      ORDER BY SUM(oi.quantity * oi.price) DESC
    `);
    rows = (r.rows ?? []) as Record<string, unknown>[];
  }

  res.json({ summary, rows });
});

// ══════════════════════════════════════════════════════════════
// YEAR-OVER-YEAR COMPARISON
// ══════════════════════════════════════════════════════════════
router.get("/admin/sales-report/yoy", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const rawResult = await db.execute(sql`
    SELECT
      EXTRACT(YEAR  FROM o.created_at AT TIME ZONE 'Asia/Kolkata')::int  AS yr,
      EXTRACT(MONTH FROM o.created_at AT TIME ZONE 'Asia/Kolkata')::int  AS mo,
      to_char(o.created_at AT TIME ZONE 'Asia/Kolkata', 'Mon')           AS month_name,
      COUNT(o.id)::int                                                    AS orders,
      COALESCE(SUM(oi_agg.qty), 0)::int                                   AS quantity,
      COALESCE(SUM(o.total), 0)::int                                      AS total,
      COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total ELSE 0 END), 0)::int AS revenue
    FROM orders o
    LEFT JOIN (SELECT order_id, SUM(quantity)::int AS qty FROM order_items GROUP BY order_id) oi_agg
           ON oi_agg.order_id = o.id
    GROUP BY yr, mo, month_name
    ORDER BY yr, mo
  `);

  type RawRow = { yr: number; mo: number; month_name: string; orders: number; quantity: number; total: number; revenue: number };
  const rows = (rawResult.rows ?? []) as RawRow[];

  // Find distinct years (sorted)
  const yearsSet = new Set(rows.map((r) => r.yr));
  const years = Array.from(yearsSet).sort();

  const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  // Build one entry per calendar month (Jan–Dec)
  const data = MONTH_NAMES.map((month, i) => {
    const mo = i + 1;
    const entry: Record<string, unknown> = { month, monthNum: mo };
    for (const yr of years) {
      const found = rows.find((r) => r.yr === yr && r.mo === mo);
      entry[`${yr}_orders`]   = found?.orders   ?? 0;
      entry[`${yr}_qty`]      = found?.quantity  ?? 0;
      entry[`${yr}_total`]    = found?.total     ?? 0;
      entry[`${yr}_revenue`]  = found?.revenue   ?? 0;
    }
    return entry;
  });

  // Year-level totals for the summary cards
  const yearTotals: Record<number, { orders: number; total: number; revenue: number }> = {};
  for (const yr of years) {
    const yRows = rows.filter((r) => r.yr === yr);
    yearTotals[yr] = {
      orders:  yRows.reduce((s, r) => s + r.orders, 0),
      total:   yRows.reduce((s, r) => s + r.total,  0),
      revenue: yRows.reduce((s, r) => s + r.revenue, 0),
    };
  }

  res.json({ years, data, yearTotals });
});

router.get("/admin/reports/variants", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const SIZES = ["100g", "200g", "500g", "1000g"];

  const salesRows = await db.execute(sql`
    SELECT oi.size,
           SUM(oi.quantity)::int              AS total_qty,
           SUM(oi.price * oi.quantity)::int   AS total_revenue,
           COUNT(DISTINCT oi.order_id)::int   AS order_count
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.payment_status = 'paid'
    GROUP BY oi.size
  `);

  const stockRows = await db.execute(sql`
    SELECT key AS size,
           SUM((value->>'stock')::int)::int AS remaining_stock,
           COUNT(*)::int                    AS product_count
    FROM products,
         jsonb_each(sizes::jsonb) AS j(key, value)
    WHERE sizes IS NOT NULL
    GROUP BY key
  `);

  const rawMonthlyRows = await db.execute(sql`
    SELECT oi.size,
           EXTRACT(YEAR  FROM o.created_at)::int AS yr,
           EXTRACT(MONTH FROM o.created_at)::int AS mo,
           SUM(oi.quantity)::int              AS qty,
           SUM(oi.price * oi.quantity)::int   AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.payment_status = 'paid'
    GROUP BY oi.size, yr, mo
    ORDER BY yr DESC, mo DESC
  `);

  const rawDateRows = await db.execute(sql`
    SELECT oi.size,
           DATE(o.created_at)::text             AS date,
           SUM(oi.quantity)::int                AS qty,
           SUM(oi.price * oi.quantity)::int     AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.payment_status = 'paid'
      AND o.created_at >= NOW() - INTERVAL '90 days'
    GROUP BY oi.size, date
    ORDER BY date DESC
  `);

  type SalesRow = { size: string; total_qty: number; total_revenue: number; order_count: number };
  type StockRow = { size: string; remaining_stock: number; product_count: number };
  type MonthlyRaw = { size: string; yr: number; mo: number; qty: number; revenue: number };
  type DateRaw    = { size: string; date: string; qty: number; revenue: number };

  const salesMap = new Map((salesRows.rows as SalesRow[]).map((r) => [r.size, r]));
  const stockMap = new Map((stockRows.rows as StockRow[]).map((r) => [r.size, r]));
  const rawMonthly = rawMonthlyRows.rows as MonthlyRaw[];
  const rawDates   = rawDateRows.rows   as DateRaw[];

  const variants = SIZES.map((size) => {
    const s = salesMap.get(size);
    const st = stockMap.get(size);
    return {
      size,
      totalQty: s?.total_qty ?? 0,
      totalRevenue: s?.total_revenue ?? 0,
      orderCount: s?.order_count ?? 0,
      remainingStock: st?.remaining_stock ?? 0,
      productCount: st?.product_count ?? 0,
    };
  });

  const topVariant = [...variants].sort((a, b) => b.totalQty - a.totalQty)[0] ?? null;

  const MONTH_NAMES_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  // Month-wise pivot: { label, yr, mo, "100g_qty", "100g_revenue", ... }
  const monthKeys = [...new Set(rawMonthly.map((r) => `${r.yr}-${String(r.mo).padStart(2,"0")}`))]
    .sort().reverse().slice(0, 24);
  const monthData = monthKeys.map((key) => {
    const [yr, mo] = key.split("-").map(Number);
    const entry: Record<string, unknown> = { label: `${MONTH_NAMES_SHORT[mo - 1]} ${yr}`, yr, mo };
    for (const size of SIZES) {
      const row = rawMonthly.find((r) => r.yr === yr && r.mo === mo && r.size === size);
      entry[`${size}_qty`]     = row?.qty     ?? 0;
      entry[`${size}_revenue`] = row?.revenue ?? 0;
    }
    return entry;
  });

  // Year-wise pivot: { year, "100g_qty", "100g_revenue", totalQty, totalRevenue }
  const yearKeys = [...new Set(rawMonthly.map((r) => r.yr))].sort((a,b) => b - a);
  const yearData = yearKeys.map((yr) => {
    const entry: Record<string, unknown> = { year: yr, totalQty: 0, totalRevenue: 0 };
    for (const size of SIZES) {
      const rows = rawMonthly.filter((r) => r.yr === yr && r.size === size);
      const qty     = rows.reduce((s, r) => s + r.qty, 0);
      const revenue = rows.reduce((s, r) => s + r.revenue, 0);
      entry[`${size}_qty`]     = qty;
      entry[`${size}_revenue`] = revenue;
      (entry.totalQty     as number) + qty;
      (entry.totalRevenue as number) + revenue;
    }
    entry.totalQty     = SIZES.reduce((s, sz) => s + (entry[`${sz}_qty`] as number), 0);
    entry.totalRevenue = SIZES.reduce((s, sz) => s + (entry[`${sz}_revenue`] as number), 0);
    return entry;
  });

  // Date-wise pivot (last 90 days): { date, "100g_qty", ... }
  const dateKeys = [...new Set(rawDates.map((r) => r.date))].sort().reverse().slice(0, 90);
  const dateData = dateKeys.map((date) => {
    const entry: Record<string, unknown> = { date };
    for (const size of SIZES) {
      const row = rawDates.find((r) => r.date === date && r.size === size);
      entry[`${size}_qty`]     = row?.qty     ?? 0;
      entry[`${size}_revenue`] = row?.revenue ?? 0;
    }
    return entry;
  });

  res.json({ variants, topVariant, monthData, yearData, dateData });
});

// ── Public Store Settings ─────────────────────────────────────────────────────
router.get("/settings", async (_req, res): Promise<void> => {
  const rows = await db.select().from(storeSettingsTable);
  const settings: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    if (row.value !== null) settings[row.key] = row.value;
  }
  res.setHeader("Cache-Control", "public, max-age=60");
  res.json(settings);
});

// ── Admin: Get/Save Settings ──────────────────────────────────────────────────
router.get("/admin/settings", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(storeSettingsTable);
  const settings: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    if (row.value !== null) settings[row.key] = row.value;
  }
  res.json(settings);
});

router.put("/admin/settings", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const updates = req.body as Record<string, string>;
  if (!updates || typeof updates !== "object") { res.status(400).json({ error: "Invalid body" }); return; }

  for (const [key, value] of Object.entries(updates)) {
    if (!(key in SETTING_DEFAULTS)) continue;
    await db
      .insert(storeSettingsTable)
      .values({ key, value: String(value) })
      .onConflictDoUpdate({ target: storeSettingsTable.key, set: { value: String(value), updatedAt: new Date() } });
  }

  const rows = await db.select().from(storeSettingsTable);
  const settings: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    if (row.value !== null) settings[row.key] = row.value;
  }
  res.json(settings);
});

export default router;



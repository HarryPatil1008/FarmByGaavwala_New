import { Router } from "express";
import { eq, desc, sql, lt, and, gte, lte, asc } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  vendorsTable,
  rawMaterialsTable,
  rawMaterialPurchasesTable,
  inventoryBatchesTable,
  productsTable,
} from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";

const router = Router();

// ── helpers ──────────────────────────────────────────────────────────────────

function nextBatchNumber(existing: string[]): string {
  const year = new Date().getFullYear();
  const prefix = `FGW-${year}-`;
  const nums = existing
    .filter((b) => b.startsWith(prefix))
    .map((b) => parseInt(b.slice(prefix.length), 10))
    .filter((n) => !isNaN(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

// ── VENDORS ───────────────────────────────────────────────────────────────────

router.get("/admin/vendors", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const vendors = await db.select().from(vendorsTable).orderBy(desc(vendorsTable.createdAt));
  const purchaseTotals = await db.execute(sql`
    SELECT vendor_id, COUNT(*)::int AS purchase_count,
           COALESCE(SUM(final_amount),0)::int AS total_spent
    FROM raw_material_purchases
    WHERE vendor_id IS NOT NULL
    GROUP BY vendor_id
  `);
  const totalsMap: Record<number, { purchase_count: number; total_spent: number }> = {};
  for (const r of purchaseTotals.rows as { vendor_id: number; purchase_count: number; total_spent: number }[]) {
    totalsMap[r.vendor_id] = { purchase_count: r.purchase_count, total_spent: r.total_spent };
  }
  res.json(vendors.map((v) => ({
    ...v,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
    purchaseCount: totalsMap[v.id]?.purchase_count ?? 0,
    totalSpent: totalsMap[v.id]?.total_spent ?? 0,
  })));
});

const vendorSchema = z.object({
  name: z.string().min(1),
  companyName: z.string().optional().nullable(),
  contactPerson: z.string().optional().nullable(),
  mobile: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  gstNumber: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  pincode: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

router.post("/admin/vendors", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = vendorSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [v] = await db.insert(vendorsTable).values(parsed.data).returning();
  res.status(201).json({ ...v, createdAt: v.createdAt.toISOString(), updatedAt: v.updatedAt.toISOString() });
});

router.put("/admin/vendors/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = vendorSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [v] = await db.update(vendorsTable).set(parsed.data).where(eq(vendorsTable.id, id)).returning();
  if (!v) { res.status(404).json({ error: "Vendor not found" }); return; }
  res.json({ ...v, createdAt: v.createdAt.toISOString(), updatedAt: v.updatedAt.toISOString() });
});

router.delete("/admin/vendors/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(vendorsTable).where(eq(vendorsTable.id, id));
  res.status(204).send();
});

router.get("/admin/vendors/:id/purchases", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const purchases = await db
    .select({
      id: rawMaterialPurchasesTable.id,
      invoiceNumber: rawMaterialPurchasesTable.invoiceNumber,
      purchaseDate: rawMaterialPurchasesTable.purchaseDate,
      quantityPurchased: rawMaterialPurchasesTable.quantityPurchased,
      unitPrice: rawMaterialPurchasesTable.unitPrice,
      finalAmount: rawMaterialPurchasesTable.finalAmount,
      materialName: rawMaterialsTable.name,
      unit: rawMaterialsTable.unit,
    })
    .from(rawMaterialPurchasesTable)
    .leftJoin(rawMaterialsTable, eq(rawMaterialPurchasesTable.materialId, rawMaterialsTable.id))
    .where(eq(rawMaterialPurchasesTable.vendorId, id))
    .orderBy(desc(rawMaterialPurchasesTable.purchaseDate));
  res.json(purchases.map((p) => ({
    ...p,
    purchaseDate: p.purchaseDate ? new Date(p.purchaseDate).toISOString() : null,
  })));
});

// ── RAW MATERIALS ─────────────────────────────────────────────────────────────

router.get("/admin/raw-materials", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const materials = await db
    .select({
      id: rawMaterialsTable.id,
      name: rawMaterialsTable.name,
      category: rawMaterialsTable.category,
      unit: rawMaterialsTable.unit,
      currentStock: rawMaterialsTable.currentStock,
      minStockLevel: rawMaterialsTable.minStockLevel,
      vendorId: rawMaterialsTable.vendorId,
      costPrice: rawMaterialsTable.costPrice,
      notes: rawMaterialsTable.notes,
      createdAt: rawMaterialsTable.createdAt,
      vendorName: vendorsTable.name,
    })
    .from(rawMaterialsTable)
    .leftJoin(vendorsTable, eq(rawMaterialsTable.vendorId, vendorsTable.id))
    .orderBy(asc(rawMaterialsTable.name));
  res.json(materials.map((m) => ({
    ...m,
    createdAt: m.createdAt.toISOString(),
    stockStatus: m.currentStock === 0 ? "out" : m.currentStock <= m.minStockLevel ? "low" : "ok",
  })));
});

const rawMaterialSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional().nullable(),
  unit: z.string().min(1),
  currentStock: z.number().int().min(0).optional(),
  minStockLevel: z.number().int().min(0).optional(),
  vendorId: z.number().int().optional().nullable(),
  costPrice: z.number().int().min(0).optional(),
  notes: z.string().optional().nullable(),
});

router.post("/admin/raw-materials", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = rawMaterialSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [m] = await db.insert(rawMaterialsTable).values(parsed.data).returning();
  res.status(201).json({ ...m, createdAt: m.createdAt.toISOString() });
});

router.put("/admin/raw-materials/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = rawMaterialSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [m] = await db.update(rawMaterialsTable).set(parsed.data).where(eq(rawMaterialsTable.id, id)).returning();
  if (!m) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...m, createdAt: m.createdAt.toISOString() });
});

router.delete("/admin/raw-materials/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(rawMaterialsTable).where(eq(rawMaterialsTable.id, id));
  res.status(204).send();
});

// ── RAW MATERIAL PURCHASES ────────────────────────────────────────────────────

router.get("/admin/raw-material-purchases", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const { materialId, vendorId, from, to } = req.query;
  const conditions = [];
  if (materialId) conditions.push(eq(rawMaterialPurchasesTable.materialId, parseInt(String(materialId))));
  if (vendorId) conditions.push(eq(rawMaterialPurchasesTable.vendorId, parseInt(String(vendorId))));
  if (from) conditions.push(gte(rawMaterialPurchasesTable.purchaseDate, new Date(String(from))));
  if (to) conditions.push(lte(rawMaterialPurchasesTable.purchaseDate, new Date(String(to))));

  const purchases = await db
    .select({
      id: rawMaterialPurchasesTable.id,
      materialId: rawMaterialPurchasesTable.materialId,
      vendorId: rawMaterialPurchasesTable.vendorId,
      invoiceNumber: rawMaterialPurchasesTable.invoiceNumber,
      purchaseDate: rawMaterialPurchasesTable.purchaseDate,
      quantityPurchased: rawMaterialPurchasesTable.quantityPurchased,
      unitPrice: rawMaterialPurchasesTable.unitPrice,
      totalAmount: rawMaterialPurchasesTable.totalAmount,
      gstAmount: rawMaterialPurchasesTable.gstAmount,
      finalAmount: rawMaterialPurchasesTable.finalAmount,
      notes: rawMaterialPurchasesTable.notes,
      createdAt: rawMaterialPurchasesTable.createdAt,
      materialName: rawMaterialsTable.name,
      unit: rawMaterialsTable.unit,
      vendorName: vendorsTable.name,
    })
    .from(rawMaterialPurchasesTable)
    .leftJoin(rawMaterialsTable, eq(rawMaterialPurchasesTable.materialId, rawMaterialsTable.id))
    .leftJoin(vendorsTable, eq(rawMaterialPurchasesTable.vendorId, vendorsTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(rawMaterialPurchasesTable.purchaseDate));

  res.json(purchases.map((p) => ({
    ...p,
    purchaseDate: new Date(p.purchaseDate).toISOString(),
    createdAt: new Date(p.createdAt).toISOString(),
  })));
});

const purchaseSchema = z.object({
  materialId: z.number().int(),
  vendorId: z.number().int().optional().nullable(),
  invoiceNumber: z.string().optional().nullable(),
  purchaseDate: z.string(),
  quantityPurchased: z.number().int().min(1),
  unitPrice: z.number().int().min(0),
  totalAmount: z.number().int().min(0),
  gstAmount: z.number().int().min(0).optional(),
  finalAmount: z.number().int().min(0),
  notes: z.string().optional().nullable(),
});

router.post("/admin/raw-material-purchases", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = purchaseSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error }); return; }
  const { materialId, quantityPurchased, ...rest } = parsed.data;

  const [purchase] = await db.insert(rawMaterialPurchasesTable).values({
    materialId,
    quantityPurchased,
    ...rest,
    purchaseDate: new Date(rest.purchaseDate),
    gstAmount: rest.gstAmount ?? 0,
  }).returning();

  // auto-increase raw material stock
  await db.update(rawMaterialsTable)
    .set({ currentStock: sql`current_stock + ${quantityPurchased}` })
    .where(eq(rawMaterialsTable.id, materialId));

  res.status(201).json({ ...purchase, purchaseDate: new Date(purchase.purchaseDate).toISOString(), createdAt: new Date(purchase.createdAt).toISOString() });
});

router.put("/admin/raw-material-purchases/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = purchaseSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const [p] = await db.update(rawMaterialPurchasesTable)
    .set({ ...parsed.data, ...(parsed.data.purchaseDate ? { purchaseDate: new Date(parsed.data.purchaseDate) } : {}) })
    .where(eq(rawMaterialPurchasesTable.id, id)).returning();
  if (!p) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...p, purchaseDate: new Date(p.purchaseDate).toISOString(), createdAt: new Date(p.createdAt).toISOString() });
});

router.delete("/admin/raw-material-purchases/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const [existing] = await db.select().from(rawMaterialPurchasesTable).where(eq(rawMaterialPurchasesTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  // reverse stock
  await db.update(rawMaterialsTable)
    .set({ currentStock: sql`GREATEST(0, current_stock - ${existing.quantityPurchased})` })
    .where(eq(rawMaterialsTable.id, existing.materialId));
  await db.delete(rawMaterialPurchasesTable).where(eq(rawMaterialPurchasesTable.id, id));
  res.status(204).send();
});

// ── INVENTORY BATCHES ─────────────────────────────────────────────────────────

router.get("/admin/inventory-batches", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const { productId, search } = req.query;
  const conditions = [];
  if (productId) conditions.push(eq(inventoryBatchesTable.productId, parseInt(String(productId))));

  const batches = await db
    .select({
      id: inventoryBatchesTable.id,
      batchNumber: inventoryBatchesTable.batchNumber,
      productId: inventoryBatchesTable.productId,
      manufacturingDate: inventoryBatchesTable.manufacturingDate,
      expiryDate: inventoryBatchesTable.expiryDate,
      quantity: inventoryBatchesTable.quantity,
      currentStock: inventoryBatchesTable.currentStock,
      flavor: inventoryBatchesTable.flavor,
      notes: inventoryBatchesTable.notes,
      createdAt: inventoryBatchesTable.createdAt,
      productName: productsTable.name,
      productEmoji: productsTable.emoji,
    })
    .from(inventoryBatchesTable)
    .leftJoin(productsTable, eq(inventoryBatchesTable.productId, productsTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(inventoryBatchesTable.createdAt));

  const now = Date.now();
  const filtered = search
    ? batches.filter((b) => b.batchNumber.toLowerCase().includes(String(search).toLowerCase()))
    : batches;

  res.json(filtered.map((b) => {
    const mfgMs = new Date(b.manufacturingDate).getTime();
    const batchAgeDays = Math.floor((now - mfgMs) / 86400000);
    let expiryStatus: "ok" | "expiring_soon" | "expired" = "ok";
    let daysUntilExpiry: number | null = null;
    if (b.expiryDate) {
      const expMs = new Date(b.expiryDate).getTime();
      daysUntilExpiry = Math.ceil((expMs - now) / 86400000);
      if (daysUntilExpiry <= 0) expiryStatus = "expired";
      else if (daysUntilExpiry <= 30) expiryStatus = "expiring_soon";
    }
    return {
      ...b,
      manufacturingDate: new Date(b.manufacturingDate).toISOString(),
      expiryDate: b.expiryDate ? new Date(b.expiryDate).toISOString() : null,
      createdAt: new Date(b.createdAt).toISOString(),
      batchAgeDays,
      daysUntilExpiry,
      expiryStatus,
    };
  }));
});

router.get("/admin/inventory-batches/next-batch-number", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const existing = await db.select({ batchNumber: inventoryBatchesTable.batchNumber }).from(inventoryBatchesTable);
  res.json({ batchNumber: nextBatchNumber(existing.map((e) => e.batchNumber)) });
});

const batchSchema = z.object({
  batchNumber: z.string().min(1),
  productId: z.number().int(),
  manufacturingDate: z.string(),
  expiryDate: z.string().optional().nullable(),
  quantity: z.number().int().min(1),
  size: z.enum(["100g", "200g", "500g", "1000g"]).optional().default("100g"),
  flavor: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

router.post("/admin/inventory-batches", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const parsed = batchSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input", details: parsed.error }); return; }
  const { quantity, productId, manufacturingDate, expiryDate, size, ...rest } = parsed.data;

  const [batch] = await db.insert(inventoryBatchesTable).values({
    ...rest,
    productId,
    quantity,
    currentStock: quantity,
    size: size ?? "100g",
    manufacturingDate: new Date(manufacturingDate),
    expiryDate: expiryDate ? new Date(expiryDate) : null,
  }).returning();

  // sync total stock = sum of all batch currentStock
  await db.update(productsTable)
    .set({ stock: sql`(SELECT COALESCE(SUM(current_stock),0) FROM inventory_batches WHERE product_id = ${productId})` })
    .where(eq(productsTable.id, productId));

  // sync per-size stock = sum of all batches for that size
  const batchSize = size ?? "100g";
  await db.execute(sql`
    UPDATE products
    SET sizes = jsonb_set(
      sizes,
      ${`{${batchSize},stock}`}::text[],
      to_jsonb((SELECT COALESCE(SUM(current_stock),0)::int FROM inventory_batches WHERE product_id = ${productId} AND size = ${batchSize}))
    )
    WHERE id = ${productId}
  `);

  res.status(201).json({ ...batch, manufacturingDate: batch.manufacturingDate.toISOString(), expiryDate: batch.expiryDate ? batch.expiryDate.toISOString() : null, createdAt: batch.createdAt.toISOString() });
});

router.put("/admin/inventory-batches/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = batchSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.manufacturingDate) updateData.manufacturingDate = new Date(parsed.data.manufacturingDate);
  if (parsed.data.expiryDate) updateData.expiryDate = new Date(parsed.data.expiryDate);
  if (parsed.data.quantity !== undefined) updateData.currentStock = parsed.data.quantity;

  const [batch] = await db.update(inventoryBatchesTable).set(updateData).where(eq(inventoryBatchesTable.id, id)).returning();
  if (!batch) { res.status(404).json({ error: "Not found" }); return; }

  // re-sync product stock
  await db.update(productsTable)
    .set({ stock: sql`(SELECT COALESCE(SUM(current_stock),0) FROM inventory_batches WHERE product_id = ${batch.productId})` })
    .where(eq(productsTable.id, batch.productId));

  res.json({ ...batch, manufacturingDate: batch.manufacturingDate.toISOString(), expiryDate: batch.expiryDate ? batch.expiryDate.toISOString() : null, createdAt: batch.createdAt.toISOString() });
});

router.delete("/admin/inventory-batches/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const [existing] = await db.select().from(inventoryBatchesTable).where(eq(inventoryBatchesTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(inventoryBatchesTable).where(eq(inventoryBatchesTable.id, id));
  // re-sync stock
  await db.update(productsTable)
    .set({ stock: sql`(SELECT COALESCE(SUM(current_stock),0) FROM inventory_batches WHERE product_id = ${existing.productId})` })
    .where(eq(productsTable.id, existing.productId));
  res.status(204).send();
});

// ── MANUFACTURING DASHBOARD STATS ─────────────────────────────────────────────

router.get("/admin/manufacturing-stats", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const now = new Date();
  const thirtyDaysOut = new Date(now.getTime() + 30 * 86400000);

  const [{ totalVendors }] = await db.select({ totalVendors: sql<number>`COUNT(*)::int` }).from(vendorsTable);
  const [{ totalMaterials }] = await db.select({ totalMaterials: sql<number>`COUNT(*)::int` }).from(rawMaterialsTable);
  const [{ lowStockMaterials }] = await db.select({ lowStockMaterials: sql<number>`COUNT(*)::int` }).from(rawMaterialsTable).where(sql`current_stock <= min_stock_level AND current_stock > 0`);
  const [{ outOfStockMaterials }] = await db.select({ outOfStockMaterials: sql<number>`COUNT(*)::int` }).from(rawMaterialsTable).where(eq(rawMaterialsTable.currentStock, 0));
  const [{ expiringSoon }] = await db.select({ expiringSoon: sql<number>`COUNT(*)::int` }).from(inventoryBatchesTable).where(sql`expiry_date IS NOT NULL AND expiry_date > NOW() AND expiry_date <= ${thirtyDaysOut} AND current_stock > 0`);
  const [{ expiredBatches }] = await db.select({ expiredBatches: sql<number>`COUNT(*)::int` }).from(inventoryBatchesTable).where(sql`expiry_date IS NOT NULL AND expiry_date <= NOW() AND current_stock > 0`);
  const [{ totalPurchaseCost }] = await db.select({ totalPurchaseCost: sql<number>`COALESCE(SUM(final_amount),0)::int` }).from(rawMaterialPurchasesTable);
  const recentPurchases = await db
    .select({
      id: rawMaterialPurchasesTable.id,
      invoiceNumber: rawMaterialPurchasesTable.invoiceNumber,
      purchaseDate: rawMaterialPurchasesTable.purchaseDate,
      finalAmount: rawMaterialPurchasesTable.finalAmount,
      materialName: rawMaterialsTable.name,
      vendorName: vendorsTable.name,
    })
    .from(rawMaterialPurchasesTable)
    .leftJoin(rawMaterialsTable, eq(rawMaterialPurchasesTable.materialId, rawMaterialsTable.id))
    .leftJoin(vendorsTable, eq(rawMaterialPurchasesTable.vendorId, vendorsTable.id))
    .orderBy(desc(rawMaterialPurchasesTable.purchaseDate))
    .limit(5);

  res.json({
    totalVendors: totalVendors ?? 0,
    totalMaterials: totalMaterials ?? 0,
    lowStockMaterials: lowStockMaterials ?? 0,
    outOfStockMaterials: outOfStockMaterials ?? 0,
    expiringSoon: expiringSoon ?? 0,
    expiredBatches: expiredBatches ?? 0,
    totalPurchaseCost: totalPurchaseCost ?? 0,
    recentPurchases: recentPurchases.map((p) => ({
      ...p,
      purchaseDate: new Date(p.purchaseDate).toISOString(),
    })),
  });
});

export default router;

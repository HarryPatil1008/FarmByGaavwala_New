import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { eq, ilike, desc } from "drizzle-orm";
import {
  db,
  productsTable,
  categoriesTable,
  couponsTable,
  vendorsTable,
  rawMaterialsTable,
  rawMaterialPurchasesTable,
  inventoryBatchesTable,
  ordersTable,
  orderItemsTable,
  reviewsTable,
  usersTable,
} from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  try { return new Date(d).toISOString().slice(0, 10); } catch { return ""; }
}

function sendExcel(res: ReturnType<Router["get"]> extends (...a: any[]) => infer R ? never : any, rows: Record<string, unknown>[], sheetName: string, filename: string, format: string) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  if (format === "csv") {
    const csv = XLSX.utils.sheet_to_csv(ws);
    (res as any).setHeader("Content-Type", "text/csv");
    (res as any).setHeader("Content-Disposition", `attachment; filename=${filename}.csv`);
    (res as any).send(csv);
  } else {
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    (res as any).setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    (res as any).setHeader("Content-Disposition", `attachment; filename=${filename}.xlsx`);
    (res as any).send(buf);
  }
}

// ═══════════════════════════════════════════════════════════════
//  PRODUCTS  — export / import-template / import
// ═══════════════════════════════════════════════════════════════

router.get("/admin/products/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();
  const products = await db.select({
    id: productsTable.id,
    name: productsTable.name,
    slug: productsTable.slug,
    categoryId: productsTable.categoryId,
    description: productsTable.description,
    price: productsTable.price,
    originalPrice: productsTable.originalPrice,
    stock: productsTable.stock,
    images: productsTable.images,
    featured: productsTable.featured,
    active: productsTable.active,
    emoji: productsTable.emoji,
    badge: productsTable.badge,
  }).from(productsTable).orderBy(productsTable.id);

  const categories = await db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const rows = products.map((p) => ({
    ID: p.id,
    Name: p.name,
    Slug: p.slug,
    Category: p.categoryId ? (catMap.get(p.categoryId) ?? "") : "",
    Description: p.description ?? "",
    "Price (₹)": p.price,
    "Original Price (₹)": p.originalPrice ?? "",
    "Stock Qty": p.stock,
    "Image URL": (p.images ?? [])[0] ?? "",
    "Featured (yes/no)": p.featured ? "yes" : "no",
    "Active (yes/no)": p.active ? "yes" : "no",
    Emoji: p.emoji ?? "",
    Badge: p.badge ?? "",
  }));

  sendExcel(res as any, rows, "Products", "products", format);
});

router.get("/admin/products/import-template", authenticate, requireAdmin, (_req, res): void => {
  const sample = [{
    Name: "Sample Product",
    Category: "Banana Chips",
    Description: "Fresh natural product from Indian farms",
    "Price (₹)": 299,
    "Original Price (₹)": 399,
    "Stock Qty": 100,
    "Image URL": "",
    "Featured (yes/no)": "no",
    "Active (yes/no)": "yes",
    Emoji: "🌿",
    Badge: "New",
  }];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, "Products");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  (res as any).setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  (res as any).setHeader("Content-Disposition", "attachment; filename=products-import-template.xlsx");
  (res as any).send(buf);
});

router.post("/admin/products/import", authenticate, requireAdmin, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  const ext = req.file.originalname.split(".").pop()?.toLowerCase();
  if (!["xlsx", "csv", "xls"].includes(ext ?? "")) { res.status(400).json({ error: "Unsupported format. Use .xlsx or .csv" }); return; }

  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
  } catch { res.status(400).json({ error: "Failed to parse file." }); return; }

  if (rows.length === 0) { res.status(400).json({ error: "File is empty" }); return; }
  if (rows.length > 500) { res.status(400).json({ error: "Maximum 500 rows per import" }); return; }

  const updateExisting = req.query.update === "true";
  const categories = await db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable);
  const catMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));

  let imported = 0, updated = 0, failed = 0;
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    try {
      const name = String(row["Name"] ?? "").trim();
      if (!name) { failed++; errors.push({ row: rowNum, error: "Name is required" }); continue; }
      const price = Number(row["Price (₹)"] ?? row["Price"] ?? 0);
      if (!price || isNaN(price) || price <= 0) { failed++; errors.push({ row: rowNum, error: `Invalid price: ${row["Price (₹)"]}` }); continue; }
      const categoryName = String(row["Category"] ?? "").trim().toLowerCase();
      const categoryId = categoryName ? (catMap.get(categoryName) ?? null) : null;
      const originalPrice = row["Original Price (₹)"] ? Number(row["Original Price (₹)"]) : null;
      const stock = Number(row["Stock Qty"] ?? row["Stock"] ?? 100);
      const featured = String(row["Featured (yes/no)"] ?? "no").toLowerCase() === "yes";
      const active = String(row["Active (yes/no)"] ?? "yes").toLowerCase() !== "no";
      const imageUrl = String(row["Image URL"] ?? "").trim();
      const emoji = String(row["Emoji"] ?? "").trim() || null;
      const badge = String(row["Badge"] ?? "").trim() || null;
      const description = String(row["Description"] ?? "").trim() || null;
      const slug = slugify(name);
      const images = imageUrl ? [imageUrl] : [];
      const existing = await db.select({ id: productsTable.id }).from(productsTable).where(ilike(productsTable.name, name)).limit(1);
      if (existing.length > 0) {
        if (updateExisting) {
          await db.update(productsTable).set({ name, price, description, originalPrice, stock, categoryId, featured, active, emoji, badge, images }).where(eq(productsTable.id, existing[0].id));
          updated++;
        } else { failed++; errors.push({ row: rowNum, error: `"${name}" already exists (enable "Update existing" to overwrite)` }); }
      } else {
        const uniqueSlug = slug + "-" + Date.now().toString(36) + i;
        await db.insert(productsTable).values({ name, slug: uniqueSlug, price, description, originalPrice, stock, categoryId: categoryId ?? null, featured, active, emoji, badge, images });
        imported++;
      }
    } catch (err) {
      failed++;
      errors.push({ row: rowNum, error: err instanceof Error ? err.message : "Unknown error" });
    }
  }
  res.json({ total: rows.length, imported, updated, failed, errors: errors.slice(0, 50) });
});

// ═══════════════════════════════════════════════════════════════
//  ORDERS  — export only
// ═══════════════════════════════════════════════════════════════

router.get("/admin/orders/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();

  const orders = await db.select().from(ordersTable).orderBy(desc(ordersTable.id));
  const items = await db.select().from(orderItemsTable);

  const itemsByOrder = new Map<number, typeof items>();
  for (const item of items) {
    if (!itemsByOrder.has(item.orderId)) itemsByOrder.set(item.orderId, []);
    itemsByOrder.get(item.orderId)!.push(item);
  }

  const rows = orders.map((o) => {
    const addr = (o.shippingAddress ?? {}) as Record<string, string>;
    const orderItems = itemsByOrder.get(o.id) ?? [];
    return {
      "Order ID": o.id,
      "Order Date": fmtDate(o.createdAt),
      Status: o.status,
      "Customer Name": addr.name ?? "",
      "Customer Phone": addr.phone ?? "",
      City: addr.city ?? "",
      State: addr.state ?? "",
      Pincode: addr.pincode ?? "",
      "Full Address": addr.address ?? "",
      "Payment Method": o.paymentMethod,
      "Payment Status": o.paymentStatus,
      Subtotal: o.subtotal,
      Total: o.total,
      "Items": orderItems.map((i) => `${i.name} x${i.quantity}`).join("; "),
      "Item Count": orderItems.reduce((s, i) => s + i.quantity, 0),
    };
  });

  sendExcel(res as any, rows, "Orders", "orders", format);
});

// ═══════════════════════════════════════════════════════════════
//  COUPONS  — export / import-template / import
// ═══════════════════════════════════════════════════════════════

router.get("/admin/coupons/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();
  const coupons = await db.select().from(couponsTable).orderBy(couponsTable.id);

  const rows = coupons.map((c) => ({
    ID: c.id,
    Code: c.code,
    Name: c.name,
    Description: c.description ?? "",
    "Discount Type (percent/flat)": c.discountType,
    "Discount Value": c.discountValue,
    "Min Order (₹)": c.minOrderAmount,
    "Max Discount (₹)": c.maxDiscountAmount ?? "",
    "Usage Limit": c.usageLimit ?? "",
    "Per User Limit": c.perUserLimit,
    "Used Count": c.usedCount,
    "Active (yes/no)": c.active ? "yes" : "no",
    "Expires At": fmtDate(c.expiresAt),
    "Created At": fmtDate(c.createdAt),
  }));

  sendExcel(res as any, rows, "Coupons", "coupons", format);
});

router.get("/admin/coupons/import-template", authenticate, requireAdmin, (_req, res): void => {
  const sample = [
    {
      Code: "SUMMER20",
      Name: "Summer Sale 20% Off",
      Description: "Get 20% off on all products this summer",
      "Discount Type (percent/flat)": "percent",
      "Discount Value": 20,
      "Min Order (₹)": 200,
      "Max Discount (₹)": 100,
      "Usage Limit": 500,
      "Per User Limit": 1,
      "Active (yes/no)": "yes",
      "Expires At": "2026-12-31",
    },
    {
      Code: "FLAT50",
      Name: "Flat ₹50 Off",
      Description: "Flat fifty rupees off on orders above ₹300",
      "Discount Type (percent/flat)": "flat",
      "Discount Value": 50,
      "Min Order (₹)": 300,
      "Max Discount (₹)": "",
      "Usage Limit": 200,
      "Per User Limit": 2,
      "Active (yes/no)": "yes",
      "Expires At": "",
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, "Coupons");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  (res as any).setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  (res as any).setHeader("Content-Disposition", "attachment; filename=coupons-import-template.xlsx");
  (res as any).send(buf);
});

router.post("/admin/coupons/import", authenticate, requireAdmin, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  } catch { res.status(400).json({ error: "Failed to parse file." }); return; }
  if (rows.length === 0) { res.status(400).json({ error: "File is empty" }); return; }
  if (rows.length > 500) { res.status(400).json({ error: "Maximum 500 rows per import" }); return; }

  const updateExisting = req.query.update === "true";
  let imported = 0, updated = 0, failed = 0;
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    try {
      const code = String(row["Code"] ?? "").trim().toUpperCase();
      if (!code) { failed++; errors.push({ row: rowNum, error: "Code is required" }); continue; }
      const discountValue = Number(row["Discount Value"] ?? 0);
      if (!discountValue || isNaN(discountValue) || discountValue <= 0) { failed++; errors.push({ row: rowNum, error: "Invalid Discount Value" }); continue; }

      const rawType = String(row["Discount Type (percent/flat)"] ?? "percent").toLowerCase();
      const discountType = rawType === "flat" || rawType === "fixed" ? "flat" : "percent";
      const name = String(row["Name"] ?? code).trim();
      const description = String(row["Description"] ?? "").trim() || null;
      const minOrderAmount = Number(row["Min Order (₹)"] ?? 0) || 0;
      const maxDiscountAmount = row["Max Discount (₹)"] ? Number(row["Max Discount (₹)"]) || null : null;
      const usageLimit = row["Usage Limit"] ? Number(row["Usage Limit"]) || null : null;
      const perUserLimit = Number(row["Per User Limit"] ?? 1) || 1;
      const active = String(row["Active (yes/no)"] ?? "yes").toLowerCase() !== "no";
      const expiresAtStr = String(row["Expires At"] ?? "").trim();
      const expiresAt = expiresAtStr ? new Date(expiresAtStr) : null;

      const existing = await db.select({ id: couponsTable.id }).from(couponsTable).where(eq(couponsTable.code, code)).limit(1);
      if (existing.length > 0) {
        if (updateExisting) {
          await db.update(couponsTable).set({ name, description, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, perUserLimit, active, expiresAt }).where(eq(couponsTable.id, existing[0].id));
          updated++;
        } else { failed++; errors.push({ row: rowNum, error: `Code "${code}" already exists (enable "Update existing" to overwrite)` }); }
      } else {
        await db.insert(couponsTable).values({ code, name, description, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, perUserLimit, active, expiresAt });
        imported++;
      }
    } catch (err) {
      failed++;
      errors.push({ row: rowNum, error: err instanceof Error ? err.message : "Unknown error" });
    }
  }
  res.json({ total: rows.length, imported, updated, failed, errors: errors.slice(0, 50) });
});

// ═══════════════════════════════════════════════════════════════
//  VENDORS  — export / import-template / import
// ═══════════════════════════════════════════════════════════════

router.get("/admin/vendors/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();
  const vendors = await db.select().from(vendorsTable).orderBy(vendorsTable.id);

  const rows = vendors.map((v) => ({
    ID: v.id,
    Name: v.name,
    "Company Name": v.companyName ?? "",
    "Contact Person": v.contactPerson ?? "",
    Mobile: v.mobile ?? "",
    Email: v.email ?? "",
    "GST Number": v.gstNumber ?? "",
    Address: v.address ?? "",
    City: v.city ?? "",
    State: v.state ?? "",
    Pincode: v.pincode ?? "",
    Notes: v.notes ?? "",
    "Created At": fmtDate(v.createdAt),
  }));

  sendExcel(res as any, rows, "Vendors", "vendors", format);
});

router.get("/admin/vendors/import-template", authenticate, requireAdmin, (_req, res): void => {
  const sample = [
    {
      Name: "Sample Vendor",
      "Company Name": "Sample Vendor Pvt Ltd",
      "Contact Person": "Ramesh Kumar",
      Mobile: "9876543210",
      Email: "ramesh@samplevendor.com",
      "GST Number": "29AABCS1234F1Z5",
      Address: "12, Industrial Area, Phase 1",
      City: "Bangalore",
      State: "Karnataka",
      Pincode: "560001",
      Notes: "Primary supplier for raw bananas",
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, "Vendors");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  (res as any).setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  (res as any).setHeader("Content-Disposition", "attachment; filename=vendors-import-template.xlsx");
  (res as any).send(buf);
});

router.post("/admin/vendors/import", authenticate, requireAdmin, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  } catch { res.status(400).json({ error: "Failed to parse file." }); return; }
  if (rows.length === 0) { res.status(400).json({ error: "File is empty" }); return; }
  if (rows.length > 500) { res.status(400).json({ error: "Maximum 500 rows" }); return; }

  const updateExisting = req.query.update === "true";
  let imported = 0, updated = 0, failed = 0;
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    try {
      const name = String(row["Name"] ?? "").trim();
      if (!name) { failed++; errors.push({ row: rowNum, error: "Name is required" }); continue; }
      const companyName = String(row["Company Name"] ?? "").trim() || null;
      const contactPerson = String(row["Contact Person"] ?? "").trim() || null;
      const mobile = String(row["Mobile"] ?? "").trim() || null;
      const email = String(row["Email"] ?? "").trim() || null;
      const gstNumber = String(row["GST Number"] ?? "").trim() || null;
      const address = String(row["Address"] ?? "").trim() || null;
      const city = String(row["City"] ?? "").trim() || null;
      const state = String(row["State"] ?? "").trim() || null;
      const pincode = String(row["Pincode"] ?? "").trim() || null;
      const notes = String(row["Notes"] ?? "").trim() || null;

      const existing = await db.select({ id: vendorsTable.id }).from(vendorsTable).where(ilike(vendorsTable.name, name)).limit(1);
      if (existing.length > 0) {
        if (updateExisting) {
          await db.update(vendorsTable).set({ companyName, contactPerson, mobile, email, gstNumber, address, city, state, pincode, notes }).where(eq(vendorsTable.id, existing[0].id));
          updated++;
        } else { failed++; errors.push({ row: rowNum, error: `"${name}" already exists` }); }
      } else {
        await db.insert(vendorsTable).values({ name, companyName, contactPerson, mobile, email, gstNumber, address, city, state, pincode, notes });
        imported++;
      }
    } catch (err) {
      failed++;
      errors.push({ row: rowNum, error: err instanceof Error ? err.message : "Unknown error" });
    }
  }
  res.json({ total: rows.length, imported, updated, failed, errors: errors.slice(0, 50) });
});

// ═══════════════════════════════════════════════════════════════
//  RAW MATERIALS  — export / import-template / import
// ═══════════════════════════════════════════════════════════════

router.get("/admin/raw-materials/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();
  const materials = await db.select().from(rawMaterialsTable).orderBy(rawMaterialsTable.id);
  const vendors = await db.select({ id: vendorsTable.id, name: vendorsTable.name }).from(vendorsTable);
  const vendorMap = new Map(vendors.map((v) => [v.id, v.name]));

  const rows = materials.map((m) => ({
    ID: m.id,
    Name: m.name,
    Category: m.category ?? "",
    Unit: m.unit,
    "Current Stock": m.currentStock,
    "Min Stock Level": m.minStockLevel,
    "Vendor Name": m.vendorId ? (vendorMap.get(m.vendorId) ?? "") : "",
    "Cost Price (₹)": m.costPrice,
    Notes: m.notes ?? "",
    "Created At": fmtDate(m.createdAt),
  }));

  sendExcel(res as any, rows, "Raw Materials", "raw-materials", format);
});

router.get("/admin/raw-materials/import-template", authenticate, requireAdmin, (_req, res): void => {
  const sample = [
    {
      Name: "Raw Green Banana",
      Category: "Produce",
      Unit: "kg",
      "Current Stock": 500,
      "Min Stock Level": 100,
      "Vendor Name": "Kerala Fresh Farms",
      "Cost Price (₹)": 22,
      Notes: "Grade A raw bananas for chips",
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, "Raw Materials");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  (res as any).setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  (res as any).setHeader("Content-Disposition", "attachment; filename=raw-materials-import-template.xlsx");
  (res as any).send(buf);
});

router.post("/admin/raw-materials/import", authenticate, requireAdmin, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  } catch { res.status(400).json({ error: "Failed to parse file." }); return; }
  if (rows.length === 0) { res.status(400).json({ error: "File is empty" }); return; }
  if (rows.length > 500) { res.status(400).json({ error: "Maximum 500 rows" }); return; }

  const updateExisting = req.query.update === "true";
  const vendors = await db.select({ id: vendorsTable.id, name: vendorsTable.name }).from(vendorsTable);
  const vendorMap = new Map(vendors.map((v) => [v.name.toLowerCase(), v.id]));

  let imported = 0, updated = 0, failed = 0;
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    try {
      const name = String(row["Name"] ?? "").trim();
      if (!name) { failed++; errors.push({ row: rowNum, error: "Name is required" }); continue; }
      const category = String(row["Category"] ?? "").trim() || null;
      const unit = String(row["Unit"] ?? "kg").trim() || "kg";
      const currentStock = Number(row["Current Stock"] ?? 0) || 0;
      const minStockLevel = Number(row["Min Stock Level"] ?? 0) || 0;
      const costPrice = Number(row["Cost Price (₹)"] ?? 0) || 0;
      const notes = String(row["Notes"] ?? "").trim() || null;
      const vendorName = String(row["Vendor Name"] ?? "").trim().toLowerCase();
      const vendorId = vendorName ? (vendorMap.get(vendorName) ?? null) : null;

      const existing = await db.select({ id: rawMaterialsTable.id }).from(rawMaterialsTable).where(ilike(rawMaterialsTable.name, name)).limit(1);
      if (existing.length > 0) {
        if (updateExisting) {
          await db.update(rawMaterialsTable).set({ category, unit, currentStock, minStockLevel, costPrice, notes, vendorId }).where(eq(rawMaterialsTable.id, existing[0].id));
          updated++;
        } else { failed++; errors.push({ row: rowNum, error: `"${name}" already exists` }); }
      } else {
        await db.insert(rawMaterialsTable).values({ name, category, unit, currentStock, minStockLevel, costPrice, notes, vendorId });
        imported++;
      }
    } catch (err) {
      failed++;
      errors.push({ row: rowNum, error: err instanceof Error ? err.message : "Unknown error" });
    }
  }
  res.json({ total: rows.length, imported, updated, failed, errors: errors.slice(0, 50) });
});

// ═══════════════════════════════════════════════════════════════
//  INVENTORY BATCHES  — export only
// ═══════════════════════════════════════════════════════════════

router.get("/admin/inventory/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();
  const batches = await db.select().from(inventoryBatchesTable).orderBy(inventoryBatchesTable.id);
  const products = await db.select({ id: productsTable.id, name: productsTable.name }).from(productsTable);
  const prodMap = new Map(products.map((p) => [p.id, p.name]));

  const rows = batches.map((b) => ({
    ID: b.id,
    "Batch Number": b.batchNumber,
    "Product Name": prodMap.get(b.productId) ?? `Product #${b.productId}`,
    "Product ID": b.productId,
    Flavor: b.flavor ?? "",
    "Manufacturing Date": fmtDate(b.manufacturingDate),
    "Expiry Date": fmtDate(b.expiryDate),
    "Initial Quantity": b.quantity,
    "Current Stock": b.currentStock,
    Notes: b.notes ?? "",
  }));

  sendExcel(res as any, rows, "Inventory Batches", "inventory-batches", format);
});

// ═══════════════════════════════════════════════════════════════
//  REVIEWS  — export only
// ═══════════════════════════════════════════════════════════════

router.get("/admin/reviews/export", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const format = String(req.query.format ?? "xlsx").toLowerCase();
  const reviews = await db.select().from(reviewsTable).orderBy(desc(reviewsTable.id));
  const products = await db.select({ id: productsTable.id, name: productsTable.name }).from(productsTable);
  const prodMap = new Map(products.map((p) => [p.id, p.name]));
  const users = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email }).from(usersTable);
  const userMap = new Map(users.map((u) => [u.id, `${u.name} (${u.email})`]));

  const rows = reviews.map((r) => ({
    ID: r.id,
    "Product Name": prodMap.get(r.productId) ?? `Product #${r.productId}`,
    Reviewer: userMap.get(r.userId) ?? `User #${r.userId}`,
    Rating: r.rating,
    Title: r.title ?? "",
    Comment: r.comment ?? "",
    Status: r.status,
    "Verified Purchase": r.verifiedPurchase ? "yes" : "no",
    "Date": fmtDate(r.createdAt),
  }));

  sendExcel(res as any, rows, "Reviews", "reviews", format);
});

export default router;
